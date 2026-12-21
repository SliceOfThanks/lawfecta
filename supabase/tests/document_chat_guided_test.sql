-- Step 119h, release 4 tests (migration 0338): the guiding chat beside a document. The switch and the setting, the three
-- tables, who may reach them, a chat's messages, a draft added once and taken back once, and the free questions.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare
  own uuid; ed uuid; viewer uuid; other uuid; org uuid; org2 uuid; pb uuid; chat uuid; chat2 uuid; d uuid; d2 uuid; tok uuid;
  r jsonb; fn text; t text; n int; body jsonb := '{"schema": 2, "type": "sop", "title": "Close a matter", "purpose": "Close the file."}';
begin
  -- The switch ships off and the setting as proposed
  perform t_ok((select state from feature_switches where key = 'guided_document_chat') = 'off', 'the switch guided_document_chat ships off');
  perform t_ok((select status from settings where key = 'documents.chat.memory_messages') = 'R' and (select jsonb_typeof(value) from settings where key = 'documents.chat.memory_messages') = 'number',
    'the number of remembered messages is a proposed setting');
  -- The tables: row level security on, no policies, nothing for the browser's roles
  foreach t in array array['document_chats', 'document_chat_messages', 'document_chat_drafts'] loop
    perform t_ok((select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), t || ' has row level security on');
    perform t_ok(not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t), t || ' has no policy');
    perform t_ok(not has_table_privilege('anon', 'public.' || t, 'select') and not has_table_privilege('authenticated', 'public.' || t, 'select')
      and not has_table_privilege('anon', 'public.' || t, 'insert') and not has_table_privilege('authenticated', 'public.' || t, 'update'), t || ' is closed to anon and authenticated');
  end loop;
  -- The functions are reached only through the api (service role)
  foreach fn in array array['dela_doc_chat_open(uuid, text, uuid)', 'dela_doc_chat_get(uuid, uuid, int)', 'dela_doc_chat_reply(uuid, uuid, text)', 'dela_doc_chat_add(uuid, uuid, text, text, jsonb, text)',
    'dela_doc_chat_close(uuid, uuid)', 'dela_doc_chat_draft_add(jsonb)', 'dela_doc_chat_draft(uuid, uuid)', 'dela_doc_chat_draft_stale(uuid, uuid)',
    'dela_doc_chat_draft_apply(uuid, uuid, int, jsonb, jsonb, text, jsonb)', 'dela_doc_chat_draft_undo(uuid, uuid, uuid, int, jsonb, jsonb)',
    'dela_doc_chat_free_claim(uuid, text, uuid, text)', 'dela_doc_chat_free_left(uuid, text, uuid)', 'dela_doc_chat_clear(uuid, uuid)',
    -- The daily reminder of migrations 0341 and 0344 (AI review of 0.71): it sends notices and emails, so only the server runs it
    'dela_time_rule_recheck_daily(date)'] loop
    perform t_ok(not has_function_privilege('anon', fn, 'execute') and not has_function_privilege('authenticated', fn, 'execute'), fn || ' is closed to anon and authenticated');
  end loop;

  insert into people (bd_member_id, display_name) values (1193801, 'Gia Owner') returning id into own;
  insert into people (bd_member_id, display_name) values (1193802, 'Gus Editor') returning id into ed;
  insert into people (bd_member_id, display_name) values (1193803, 'Gil Viewer') returning id into viewer;
  insert into people (bd_member_id, display_name) values (1193804, 'Gwen Other') returning id into other;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney'); org2 := dela_side_org(other, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, viewer, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own), (org, viewer, 'viewer', own);
  insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type) values (org, 'Close a matter', 'gc-' || gen_random_uuid(), own, 100, 'sop') returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, body, own);

  -- A chat: one for each member and document, and never for someone of another firm
  perform t_ok((dela_doc_chat_open(other, 'attorney', pb)->>'reason') = 'not_found', 'another firm''s member gets not_found');
  perform t_ok((dela_doc_chat_get(other, pb, 10)->>'reason') = 'not_found', 'and cannot read the chat');
  r := dela_doc_chat_open(ed, 'attorney', pb);
  chat := (r->>'chat_id')::uuid;
  perform t_ok((r->>'ok')::boolean and r->>'role' = 'editor', 'an editor opens a chat');
  perform t_ok((dela_doc_chat_open(ed, 'attorney', pb)->>'chat_id')::uuid = chat, 'opening it again gives the same chat');
  perform t_ok((dela_doc_chat_open(own, 'attorney', pb)->>'chat_id')::uuid <> chat, 'another member of the firm has a chat of their own');
  perform t_ok(dela_doc_chat_get(ed, pb, 10)->'messages' = '[]'::jsonb, 'a new chat has no messages');

  -- Messages: kept once for each request and role, read back oldest first, and only the last ones asked for
  perform dela_doc_chat_add(ed, chat, 'user', 'Make step 2 clearer', '{"focus": {"kind": "step"}}', 'q1');
  perform dela_doc_chat_add(ed, chat, 'assistant', 'Which screen do you open?', '{"kind": "question", "response": {"ok": true}}', 'q1');
  perform dela_doc_chat_add(ed, chat, 'assistant', 'A second answer to the same request', '{}', 'q1');
  perform dela_doc_chat_add(ed, chat, 'user', 'The Trust tab', '{}', 'q2');
  perform t_ok(dela_doc_chat_add(own, chat, 'user', 'Not my chat', '{}', 'q9') is null, 'nobody writes in someone else''s chat');
  r := dela_doc_chat_get(ed, pb, 10);
  perform t_ok(jsonb_array_length(r->'messages') = 3 and r->'messages'->0->>'content' = 'Make step 2 clearer' and r->'messages'->2->>'content' = 'The Trust tab', 'the messages come back in order, each request and role once');
  perform t_ok(jsonb_array_length(dela_doc_chat_get(ed, pb, 2)->'messages') = 2 and dela_doc_chat_get(ed, pb, 2)->'messages'->0->>'role' = 'assistant', 'only the last messages asked for come back');
  perform t_ok(dela_doc_chat_reply(ed, chat, 'q1')->>'content' = 'Which screen do you open?', 'the stored answer to a request is found');
  perform t_ok(dela_doc_chat_reply(own, chat, 'q1') is null and dela_doc_chat_reply(ed, chat, 'nope') is null, 'not by another member, and not for a request that was never answered');

  -- A draft: only someone who may edit gets one
  perform dela_doc_chat_open(viewer, 'attorney', pb);
  perform t_ok((dela_doc_chat_draft_add(jsonb_build_object('person_id', viewer, 'chat_id', (dela_doc_chat_open(viewer, 'attorney', pb)->>'chat_id'), 'request_id', 'v1', 'patch', '{"a": 1}'::jsonb, 'before', '{}'::jsonb))->>'reason') = 'not_allowed',
    'a viewer gets no draft');
  r := dela_doc_chat_draft_add(jsonb_build_object('person_id', ed, 'chat_id', chat, 'request_id', 'q3', 'base_version', 1, 'patch', '{"target": {"kind": "section", "section": "purpose"}}'::jsonb, 'before', '{"purpose": "Close the file."}'::jsonb, 'note', 'Purpose'));
  d := (r->>'draft_id')::uuid;
  perform t_ok((r->>'ok')::boolean and d is not null, 'an editor gets a draft');
  perform t_ok((dela_doc_chat_draft_add(jsonb_build_object('person_id', ed, 'chat_id', chat, 'request_id', 'q3', 'patch', '{"x": 1}'::jsonb, 'before', '{}'::jsonb))->>'draft_id')::uuid = d, 'the same request makes no second draft');
  perform t_ok(dela_doc_chat_draft(own, d) is null and dela_doc_chat_draft(other, d) is null, 'a draft is read only by the member it was written for');
  perform t_ok(dela_doc_chat_draft(ed, d)->>'status' = 'open', 'who reads it as open');

  -- "Add to playbook": one new version, once; the right to edit is checked at that moment
  perform t_ok((dela_doc_chat_draft_apply(own, d, 1, body, '{}', '', '{}')->>'reason') = 'not_found', 'another member cannot add someone''s draft');
  perform t_ok((dela_doc_chat_draft_apply(ed, d, 0, body, '{}', '', '{}')->>'reason') = 'changed', 'a draft built on an older version is refused by the save');
  perform t_ok((select current_version from playbooks where id = pb) = 1 and dela_doc_chat_draft(ed, d)->>'status' = 'open', 'and nothing was saved');
  update library_roles set role = 'viewer' where org_id = org and person_id = ed;
  perform t_ok((dela_doc_chat_draft_apply(ed, d, 1, body, '{}', '', '{}')->>'reason') = 'not_allowed', 'someone who may no longer edit cannot add a draft');
  update library_roles set role = 'editor' where org_id = org and person_id = ed;
  r := dela_doc_chat_draft_apply(ed, d, 1, body || '{"purpose": "Close the file the same way every time."}', '{"title": "Close a matter"}', 'Dela AI: Purpose', '{"before": {"purpose": "Close the file."}, "after": {"purpose": "Close the file the same way every time."}}');
  tok := (r->>'undo_token')::uuid;
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 2 and tok is not null, 'adding a draft saves version 2 and gives an undo token');
  perform t_ok((select action from playbook_activity where playbook_id = pb order by id desc limit 1) = 'ai_change', 'the log says Dela AI changed it');
  r := dela_doc_chat_draft_apply(ed, d, 2, body, '{}', '', '{}');
  perform t_ok((r->>'duplicate')::boolean and (r->>'version')::int = 2 and (select current_version from playbooks where id = pb) = 2, 'adding it again does nothing');

  -- "Undo": the right token, once
  perform t_ok((dela_doc_chat_draft_undo(ed, d, gen_random_uuid(), 2, body, '{}')->>'reason') = 'bad_token', 'a wrong token undoes nothing');
  r := dela_doc_chat_draft_undo(ed, d, tok, 2, body, '{"title": "Close a matter"}');
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 3, 'undo saves version 3');
  r := dela_doc_chat_draft_undo(ed, d, tok, 3, body, '{}');
  perform t_ok((r->>'duplicate')::boolean and (select current_version from playbooks where id = pb) = 3, 'undoing again does nothing');
  perform t_ok((dela_doc_chat_draft_apply(ed, d, 3, body, '{}', '', '{}')->>'reason') = 'draft_closed', 'a draft that was taken back cannot be added again');

  -- A draft whose part changed is marked and can no longer be added; "Change it" closes the draft it replaces
  d2 := (dela_doc_chat_draft_add(jsonb_build_object('person_id', ed, 'chat_id', chat, 'request_id', 'q4', 'patch', '{"a": 1}'::jsonb, 'before', '{}'::jsonb))->>'draft_id')::uuid;
  perform dela_doc_chat_draft_stale(own, d2);
  perform t_ok(dela_doc_chat_draft(ed, d2)->>'status' = 'open', 'another member cannot mark it');
  perform dela_doc_chat_draft_stale(ed, d2);
  perform t_ok((dela_doc_chat_draft_apply(ed, d2, 3, body, '{}', '', '{}')->>'reason') = 'draft_closed' and dela_doc_chat_draft(ed, d2)->>'status' = 'stale', 'a stale draft is refused');
  d2 := (dela_doc_chat_draft_add(jsonb_build_object('person_id', ed, 'chat_id', chat, 'request_id', 'q5', 'patch', '{"a": 1}'::jsonb, 'before', '{}'::jsonb))->>'draft_id')::uuid;
  perform dela_doc_chat_draft_add(jsonb_build_object('person_id', ed, 'chat_id', chat, 'request_id', 'q6', 'patch', '{"a": 2}'::jsonb, 'before', '{}'::jsonb, 'replaces', d2));
  perform t_ok(dela_doc_chat_draft(ed, d2)->>'status' = 'replaced', 'the draft that was changed is closed');

  -- Free questions. Step 125 (Stacey 2026-12-13): the chat beside a document has no limit of its own; questions are
  -- free until the month's limit is used, one count for the month over both kinds of chat
  update settings set value = '2' where key = 'ai.conversation.free_questions_per_chat';
  update settings set value = '3' where key = 'ai.conversation.free_questions_per_month';
  perform t_ok(dela_doc_chat_free_left(ed, 'attorney', chat) = 3, 'the month''s three free questions are left in a new chat');
  perform t_ok(dela_doc_chat_free_claim(ed, 'attorney', chat, 'f1') and dela_doc_chat_free_claim(ed, 'attorney', chat, 'f1'), 'a question is claimed, and the same request keeps its claim');
  perform t_ok((select count(*) from ai_free_questions where chat_id = chat) = 1, 'once');
  perform t_ok(not dela_doc_chat_free_claim(own, 'attorney', chat, 'f2'), 'nobody claims in someone else''s chat');
  perform t_ok(dela_doc_chat_free_claim(ed, 'attorney', chat, 'f2') and dela_doc_chat_free_claim(ed, 'attorney', chat, 'f3'), 'the per-chat setting (2) no longer stops questions in this chat');
  perform t_ok(not dela_doc_chat_free_claim(ed, 'attorney', chat, 'f4') and dela_doc_chat_free_left(ed, 'attorney', chat) = 0, 'the limit for the month holds');
  -- "Start over" opens a new chat: the month's count goes on
  perform t_ok((dela_doc_chat_close(ed, pb)->>'ok')::boolean and (dela_doc_chat_close(ed, pb)->>'duplicate')::boolean, 'a chat is closed once');
  perform t_ok(dela_doc_chat_draft(ed, (dela_doc_chat_draft_add(jsonb_build_object('person_id', ed, 'chat_id', chat, 'request_id', 'q7', 'patch', '{"a": 1}'::jsonb, 'before', '{}'::jsonb))->>'draft_id')::uuid) is null, 'a closed chat takes no draft');
  perform t_ok(dela_doc_chat_add(ed, chat, 'user', 'late', '{}', 'q8') is null and not dela_doc_chat_free_claim(ed, 'attorney', chat, 'f9'), 'and no message or free question');
  chat2 := (dela_doc_chat_open(ed, 'attorney', pb)->>'chat_id')::uuid;
  perform t_ok(chat2 <> chat and dela_doc_chat_get(ed, pb, 10)->'messages' = '[]'::jsonb, 'the next chat starts empty');
  perform t_ok(dela_doc_chat_free_left(ed, 'attorney', chat2) = 0 and not dela_doc_chat_free_claim(ed, 'attorney', chat2, 'f1'), 'a new chat does not start the month again');
  update settings set value = '4' where key = 'ai.conversation.free_questions_per_month';
  perform t_ok(dela_doc_chat_free_left(ed, 'attorney', chat2) = 1 and dela_doc_chat_free_claim(ed, 'attorney', chat2, 'f1') and not dela_doc_chat_free_claim(ed, 'attorney', chat2, 'f2'), 'the limit for the month holds over chats');
  update settings set value = '0' where key = 'ai.conversation.free_questions_per_month';
  perform t_ok(dela_doc_chat_free_left(own, 'attorney', (dela_doc_chat_open(own, 'attorney', pb)->>'chat_id')::uuid) = 0 and not dela_doc_chat_free_claim(own, 'attorney', (dela_doc_chat_open(own, 'attorney', pb)->>'chat_id')::uuid, 'z1'), 'a month limit of 0 gives no free question');
  update settings set value = '8' where key = 'ai.conversation.free_questions_per_chat';
  update settings set value = '60' where key = 'ai.conversation.free_questions_per_month';

  -- A draft that was never approved can still be removed for good: the chat goes with it
  select count(*) into n from document_chats where playbook_id = pb;
  perform t_ok(n = 4, 'four chats on the document (the editor''s two, the owner''s and the viewer''s)');
  perform dela_pb_draft_purge(pb);
  perform t_ok(not exists (select 1 from document_chats where playbook_id = pb) and not exists (select 1 from document_chat_drafts where playbook_id = pb)
    and not exists (select 1 from document_chat_messages where chat_id in (chat, chat2)), 'removing a draft document removes its chats, messages and drafts');
end $$;
select 'document chat guided tests passed' as result;
