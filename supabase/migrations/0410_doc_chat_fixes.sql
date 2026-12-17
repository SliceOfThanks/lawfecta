-- Step 125 (docs/briefs/step-125-doc-chat-fixes.md, Stacey 2026-12-13): the chat beside a document.
-- 1. Free questions: no limit of 8 in one chat. Questions from Dela AI are free until the month's limit
--    (ai.conversation.free_questions_per_month) is used (Stacey 2026-12-13: "Keep asking, clear note"). The per-chat
--    setting stays for the conversation in Ask Dela AI (step 118a), which this does not change.
-- 2. Pictures in the chat: switch doc_chat_pictures (starts off) and the lookup of the pictures a member attached.
-- 3. Three new settings: parts in one draft, other parts suggested after a draft, pictures in one message.
-- Additive and safe to run twice.

-- 1. Free questions by the month only
create or replace function dela_doc_chat_free_claim(p_person uuid, p_side text, p_chat uuid, p_request text) returns boolean
language plpgsql set search_path = public, extensions, pg_temp as $$
declare
  v_month int := greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_month', 0), 0), 0);
begin
  if p_person is null or p_chat is null or coalesce(p_request, '') = '' or v_month = 0 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_free_question:' || p_person::text, 0));
  if not exists (select 1 from document_chats where id = p_chat and person_id = p_person and side = p_side and closed_at is null) then return false; end if;
  if exists (select 1 from ai_free_questions where chat_id = p_chat and request_id = left(p_request, 80)) then return true; end if;
  if (select count(*) from ai_free_questions where person_id = p_person and side = p_side and at >= date_trunc('month', now())) >= v_month then return false; end if;
  insert into ai_free_questions (person_id, side, chat_id, request_id) values (p_person, p_side, p_chat, left(p_request, 80));
  return true;
end $$;
revoke all on function dela_doc_chat_free_claim(uuid, text, uuid, text) from public, anon, authenticated;

-- How many more free questions this member has this month on this side (the chat no longer has its own limit)
create or replace function dela_doc_chat_free_left(p_person uuid, p_side text, p_chat uuid) returns int
language sql stable set search_path = public, extensions, pg_temp as $$
  select greatest(
    greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_month', 0), 0), 0) - (select count(*) from ai_free_questions where person_id = p_person and side = p_side and at >= date_trunc('month', now()))::int, 0)
$$;
revoke all on function dela_doc_chat_free_left(uuid, text, uuid) from public, anon, authenticated;

-- 2. Pictures in the chat
insert into feature_switches (key, label, gate) values
  ('doc_chat_pictures', 'Ask Dela AI beside a document: "Add a picture" in the chat (step 125)', 'Stacey 2026-12-13: release when tests pass')
on conflict (key) do nothing;

-- The pictures a member attached to one message: pictures of this document that this member uploaded and that passed
-- DELA's client information check (a held picture is not sent to Dela AI). Ids that do not qualify are left out, so
-- the caller can see that one is missing.
create or replace function dela_doc_chat_pictures(p_person uuid, p_playbook uuid, p_ids uuid[]) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', di.id, 'caption', di.caption, 'path', f.storage_path, 'ext', f.ext, 'size', f.size_bytes) order by array_position(p_ids, di.id)), '[]'::jsonb)
  from doc_images di join files f on f.id = di.file_id
  where di.id = any(p_ids) and di.playbook_id = p_playbook and di.created_by = p_person and f.status = 'ready' and f.ext in ('png', 'jpg')
$$;
revoke all on function dela_doc_chat_pictures(uuid, uuid, uuid[]) from public, anon, authenticated;

-- 2b. Fix (AI review of step 125, data 1): a picture added for the chat that is not kept is removed for good, with its
-- file: one the client information check held, one the member took off the message ("x"), and on "Clear it" every
-- picture of that chat. Only the member's own pictures of that document, and never one a step of any version or
-- working copy in the firm uses, or one with a review record (those records are append-only). Returns the storage
-- paths for the api to remove.
create or replace function dela_doc_chat_pictures_drop(p_person uuid, p_playbook uuid, p_ids uuid[]) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid; v_paths jsonb := '[]'::jsonb; v_n int := 0; r record;
begin
  if p_person is null or p_playbook is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select org_id into v_org from playbooks where id = p_playbook;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  for r in select di.id, di.file_id, f.storage_path from doc_images di join files f on f.id = di.file_id
    where di.id = any(coalesce(p_ids, '{}')) and di.playbook_id = p_playbook and di.created_by = p_person and f.status <> 'deleted'
      and not exists (select 1 from doc_image_checks c where c.image_id = di.id)
      and not exists (select 1 from playbook_versions v join playbooks pb on pb.id = v.playbook_id where pb.org_id = v_org and strpos(v.body::text, di.id::text) > 0)
      and not exists (select 1 from playbook_working w join playbooks pb on pb.id = w.playbook_id where pb.org_id = v_org and strpos(w.body::text, di.id::text) > 0)
      and not exists (select 1 from document_chat_drafts d join document_chats c on c.id = d.chat_id where c.playbook_id = p_playbook and d.status = 'open' and strpos(d.patch::text, di.id::text) > 0)
  loop
    update files set status = 'deleted', deleted_at = now(), updated_at = now() where id = r.file_id;
    delete from doc_images where id = r.id;
    v_paths := v_paths || to_jsonb(r.storage_path);
    v_n := v_n + 1;
    perform dela_audit('member', p_person, 'doc_chat_picture_dropped', 'doc_image', r.id::text, jsonb_build_object('playbook_id', p_playbook));
  end loop;
  return jsonb_build_object('ok', true, 'dropped', v_n, 'paths', v_paths);
end $$;
revoke all on function dela_doc_chat_pictures_drop(uuid, uuid, uuid[]) from public, anon, authenticated;

-- 3. Settings
insert into settings (key, value, label, section, unit, status, source, note) values
  ('documents.chat.max_parts', '4'::jsonb, 'Parts of a document (steps or sections) one draft from Dela AI may change', 'UX Phase 4: approved version, AI helpers, appearance', 'parts', 'R', 'Claude 2026-12-13 (step 125), acceleration mode',
    'A plain answer such as "the receptionist does every step and the attorney approves" changes the owner, the roles and the steps. All parts are added as one version and undone together.'),
  ('documents.chat.also_max', '3'::jsonb, 'Other parts Dela AI may suggest working on next after a draft', 'UX Phase 4: approved version, AI helpers, appearance', 'parts', 'R', 'Claude 2026-12-13 (step 125), acceleration mode',
    'Shown under the draft as "Work on ... next" buttons. A button opens the chat on that part, and Dela AI speaks first. 0 shows none.'),
  ('documents.chat.images_per_message', '3'::jsonb, 'Pictures a member may attach to one message in the chat beside a document', 'UX Phase 4: approved version, AI helpers, appearance', 'pictures', 'R', 'Claude 2026-12-13 (step 125), acceleration mode',
    'Each picture goes through the same upload and client information check as a picture in a step. Pictures make an answer cost more to produce.'),
  ('documents.chat.free_left_show', '10'::jsonb, 'The chat beside a document says how many free questions are left once this many or fewer are left this month', 'UX Phase 4: approved version, AI helpers, appearance', 'questions', 'R', 'Claude 2026-12-13 (step 125), acceleration mode',
    'Above this number the chat says nothing about free questions. At 0 it says Dela AI now writes a draft from what the member told it.'),
  ('documents.chat.pictures_free', 'false'::jsonb, 'A message with pictures may be a free question from Dela AI', 'UX Phase 4: approved version, AI helpers, appearance', 'yes or no', 'R', 'Claude 2026-12-13 (step 125), acceleration mode',
    'Off: when a message has pictures, a short question from Dela AI uses 1 Dela AI action on Lawfecta''s key, because a picture costs much more to read. A draft that cannot be used stays free either way.')
on conflict (key) do nothing;

-- Fix (AI review of step 125, data 4): the old seed does not run again, so the note on the per-chat setting is updated here
update settings set note = 'Used only by the conversation in Ask Dela AI. Not used by the chat beside a document since step 125 (Stacey 2026-12-13): there, questions are free until the month''s limit is used.'
where key = 'ai.conversation.free_questions_per_chat';

insert into decision_log (decision_id, status, approved_at, version, value, note)
select 'ai.conversation.free_questions_per_chat', 'C', now(), 'step-125', '{"document_chat": "not used"}'::jsonb,
  'Stacey 2026-12-13 (step 125): the chat beside a document has no limit of free questions per chat; questions are free until the month''s limit is used. The conversation in Ask Dela AI keeps the setting.'
where not exists (select 1 from decision_log where decision_id = 'ai.conversation.free_questions_per_chat' and version = 'step-125');
