-- Step 119h, release 4 (the plan of 2026-12-12, section T and "the guiding chat"): the chat beside a document remembers
-- the conversation, works on one step or one section, asks one short question at a time, and writes a draft the member
-- adds to the document with one click ("Add to playbook"), with "Undo".
-- Additive: one switch (off), one setting (proposed), three tables and their functions. With the switch off the chat
-- answers exactly as before and nothing here is read or written.

insert into feature_switches (key, label, gate) values
  ('guided_document_chat', 'Ask Dela AI beside a document remembers the conversation, works on one step or section, asks one question at a time and writes a draft to add with one click (step 119h)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

-- The same row, word for word, as config/decisions.json writes it into 0003
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.chat.memory_messages', '12'::jsonb, 'Earlier messages of a document''s chat that Dela AI is given with each new message', 'UX Phase 4: approved version, AI helpers, appearance', 'messages', 'R', 'Claude 2026-12-12 (step 119h, the guiding chat), waiting for Stacey', 'More messages let Dela AI remember more of the chat and make each answer cost more to produce. 0 gives it no earlier messages. The free questions in this chat use the three settings of the conversation in Ask Dela AI (ai.conversation.*).') on conflict (key) do nothing;

-- One chat for each member and document. "Start over" closes it and the next message opens a new one.
create table if not exists document_chats (
  id uuid primary key default gen_random_uuid(),
  playbook_id uuid not null references playbooks(id) on delete cascade,
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index if not exists document_chats_open on document_chats (playbook_id, person_id) where closed_at is null;

-- What was said. meta holds what the page needs to show the message again (the kind of answer, the question and its
-- buttons, the draft, the part of the document it was about).
create table if not exists document_chat_messages (
  id bigserial primary key,
  chat_id uuid not null references document_chats(id) on delete cascade,
  at timestamptz not null default now(),
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  meta jsonb not null default '{}',
  request_id text not null,
  unique (chat_id, request_id, role)
);
create index if not exists document_chat_messages_chat on document_chat_messages (chat_id, id desc);

-- A draft Dela AI wrote for one part of the document. "patch" is the new wording and where it goes; "before" is that
-- part as it was when the draft was written (a draft is refused when the part has changed since). "undo" holds the part
-- before and after it was added, so "Undo" can put it back once.
create table if not exists document_chat_drafts (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references document_chats(id) on delete cascade,
  playbook_id uuid not null references playbooks(id) on delete cascade,
  person_id uuid not null references people(id),
  request_id text not null,
  base_version int not null,
  focus jsonb not null default '{}',
  patch jsonb not null,
  before jsonb not null,
  note text not null default '',
  assumed jsonb not null default '[]',
  confirm jsonb not null default '[]',
  removes_review boolean not null default false,
  status text not null default 'open' check (status in ('open', 'applied', 'undone', 'replaced', 'stale')),
  created_at timestamptz not null default now(),
  applied_version int,
  applied_at timestamptz,
  undo jsonb,
  undo_token uuid,
  undone_version int,
  undone_at timestamptz,
  unique (chat_id, request_id)
);
create index if not exists document_chat_drafts_playbook on document_chat_drafts (playbook_id, person_id);

do $$
declare t text;
begin
  foreach t in array array['document_chats', 'document_chat_messages', 'document_chat_drafts'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from public, anon, authenticated', t);
  end loop;
end $$;

-- The member's open chat about a document they may open; made when there is none
create or replace function dela_doc_chat_open(p_person uuid, p_side text, p_id uuid) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_role text; v_chat uuid;
begin
  select * into x from playbooks where id = p_id;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select id into v_chat from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null;
  if v_chat is null then
    insert into document_chats (playbook_id, person_id, side) values (p_id, p_person, p_side)
    on conflict (playbook_id, person_id) where closed_at is null do nothing returning id into v_chat;
    if v_chat is null then select id into v_chat from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null; end if;
  end if;
  return jsonb_build_object('ok', true, 'chat_id', v_chat, 'role', v_role);
end $$;
revoke all on function dela_doc_chat_open(uuid, text, uuid) from public, anon, authenticated;

-- The last p_limit messages of the member's open chat, oldest first, and where each draft stands. Makes nothing.
create or replace function dela_doc_chat_get(p_person uuid, p_id uuid, p_limit int) returns jsonb
language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_chat uuid;
begin
  select * into x from playbooks where id = p_id;
  if x.id is null or dela_pb_role(p_person, x.org_id) is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select id into v_chat from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null;
  return jsonb_build_object('ok', true, 'chat_id', v_chat,
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'at', m.at, 'role', m.role, 'content', m.content, 'meta', m.meta) order by m.id)
      from (select * from document_chat_messages where chat_id = v_chat order by id desc limit greatest(coalesce(p_limit, 0), 0)) m), '[]'),
    'drafts', coalesce((select jsonb_object_agg(d.id, jsonb_build_object('status', d.status, 'applied_version', d.applied_version, 'undone_version', d.undone_version, 'undo_token', d.undo_token, 'note', d.note))
      from document_chat_drafts d where d.chat_id = v_chat), '{}'));
end $$;
revoke all on function dela_doc_chat_get(uuid, uuid, int) from public, anon, authenticated;

-- Dela AI's stored answer to one request of the member's own chat (null when there is none): the same request sent
-- twice gets the same answer and no second AI call
create or replace function dela_doc_chat_reply(p_person uuid, p_chat uuid, p_request text) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', m.id, 'content', m.content, 'meta', m.meta)
  from document_chat_messages m join document_chats c on c.id = m.chat_id
  where m.chat_id = p_chat and c.person_id = p_person and m.role = 'assistant' and m.request_id = left(coalesce(p_request, ''), 80)
$$;
revoke all on function dela_doc_chat_reply(uuid, uuid, text) from public, anon, authenticated;

-- One message of the member's own chat. The same request and role is kept once.
create or replace function dela_doc_chat_add(p_person uuid, p_chat uuid, p_role text, p_content text, p_meta jsonb, p_request text) returns bigint
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id bigint;
begin
  if p_role not in ('user', 'assistant') or coalesce(p_request, '') = '' then return null; end if;
  if not exists (select 1 from document_chats where id = p_chat and person_id = p_person and closed_at is null) then return null; end if;
  insert into document_chat_messages (chat_id, role, content, meta, request_id)
  values (p_chat, p_role, left(coalesce(p_content, ''), 8000), coalesce(p_meta, '{}'), left(p_request, 80))
  on conflict (chat_id, request_id, role) do nothing returning id into v_id;
  if v_id is null then select id into v_id from document_chat_messages where chat_id = p_chat and request_id = left(p_request, 80) and role = p_role; end if;
  update document_chats set updated_at = now() where id = p_chat;
  return v_id;
end $$;
revoke all on function dela_doc_chat_add(uuid, uuid, text, text, jsonb, text) from public, anon, authenticated;

-- "Start over": the member's open chat is closed. Its drafts that were not added can no longer be added.
create or replace function dela_doc_chat_close(p_person uuid, p_id uuid) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_chat uuid;
begin
  select id into v_chat from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null for update;
  if v_chat is null then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  update document_chats set closed_at = now(), updated_at = now() where id = v_chat;
  update document_chat_drafts set status = 'replaced' where chat_id = v_chat and status = 'open';
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_doc_chat_close(uuid, uuid) from public, anon, authenticated;

-- A new draft. p: person_id, chat_id, request_id, base_version, focus, patch, before, note, assumed, confirm,
-- removes_review, replaces (the draft the member asked to change, which can then no longer be added).
create or replace function dela_doc_chat_draft_add(p jsonb) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_person uuid := (p->>'person_id')::uuid; c document_chats; x playbooks; v_id uuid;
begin
  select * into c from document_chats where id = (p->>'chat_id')::uuid and person_id = v_person and closed_at is null;
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into x from playbooks where id = c.playbook_id;
  if dela_pb_rank(dela_pb_role(v_person, x.org_id)) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if jsonb_typeof(p->'patch') <> 'object' or p->'before' is null or coalesce(p->>'request_id', '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into document_chat_drafts (chat_id, playbook_id, person_id, request_id, base_version, focus, patch, before, note, assumed, confirm, removes_review)
  values (c.id, c.playbook_id, v_person, left(p->>'request_id', 80), coalesce((p->>'base_version')::int, x.current_version), coalesce(p->'focus', '{}'), p->'patch', p->'before',
    left(coalesce(p->>'note', ''), 300), coalesce(p->'assumed', '[]'), coalesce(p->'confirm', '[]'), coalesce((p->>'removes_review')::boolean, false))
  on conflict (chat_id, request_id) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from document_chat_drafts where chat_id = c.id and request_id = left(p->>'request_id', 80);
    return jsonb_build_object('ok', true, 'duplicate', true, 'draft_id', v_id);
  end if;
  if coalesce(p->>'replaces', '') <> '' then
    update document_chat_drafts set status = 'replaced' where id = (p->>'replaces')::uuid and chat_id = c.id and status = 'open';
  end if;
  return jsonb_build_object('ok', true, 'draft_id', v_id);
end $$;
revoke all on function dela_doc_chat_draft_add(jsonb) from public, anon, authenticated;

-- One draft, for the member who was given it and may still open the document (null otherwise)
create or replace function dela_doc_chat_draft(p_person uuid, p_draft uuid) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select case when dela_pb_role(p_person, x.org_id) is null then null else jsonb_build_object('id', d.id, 'chat_id', d.chat_id, 'playbook_id', d.playbook_id, 'base_version', d.base_version,
    'focus', d.focus, 'patch', d.patch, 'before', d.before, 'note', d.note, 'assumed', d.assumed, 'confirm', d.confirm, 'removes_review', d.removes_review, 'status', d.status,
    'applied_version', d.applied_version, 'undo', d.undo, 'undo_token', d.undo_token, 'undone_version', d.undone_version) end
  from document_chat_drafts d join playbooks x on x.id = d.playbook_id where d.id = p_draft and d.person_id = p_person
$$;
revoke all on function dela_doc_chat_draft(uuid, uuid) from public, anon, authenticated;

-- The part of the document changed after the draft was written: the draft can no longer be added
create or replace function dela_doc_chat_draft_stale(p_person uuid, p_draft uuid) returns void
language sql set search_path = public, extensions, pg_temp as $$
  update document_chat_drafts set status = 'stale' where id = p_draft and person_id = p_person and status = 'open'
$$;
revoke all on function dela_doc_chat_draft_stale(uuid, uuid) from public, anon, authenticated;

-- "Add to playbook". The api builds the new document and passes it in p_body; this saves it as ONE new version through
-- dela_pb_save (the same save every edit uses) and marks the draft as added, in one step. The right to edit is checked
-- here, at this moment. A draft that was already added does nothing the second time.
create or replace function dela_doc_chat_draft_apply(p_person uuid, p_draft uuid, p_base int, p_body jsonb, p_meta jsonb, p_note text, p_undo jsonb) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare d document_chat_drafts; x playbooks; v_role text; r jsonb; v_token uuid;
begin
  select * into d from document_chat_drafts where id = p_draft and person_id = p_person for update;
  if d.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into x from playbooks where id = d.playbook_id;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if d.status = 'applied' then return jsonb_build_object('ok', true, 'duplicate', true, 'version', d.applied_version, 'undo_token', d.undo_token); end if;
  if d.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'draft_closed', 'status', d.status); end if;
  if d.removes_review and dela_pb_rank(v_role) < 4 then return jsonb_build_object('ok', false, 'reason', 'administrator_only'); end if;
  r := dela_pb_save(jsonb_build_object('person_id', p_person, 'id', x.id, 'base_version', p_base, 'body', p_body, 'title', p_meta->>'title',
    'completeness', p_meta->'completeness', 'missing', p_meta->'missing', 'practice_area', p_meta->>'practice_area',
    'note', left(coalesce(nullif(p_note, ''), 'A change written with Dela AI'), 300), 'action', 'ai_change'));
  if not (r->>'ok')::boolean then return r; end if;
  v_token := gen_random_uuid();
  update document_chat_drafts set status = 'applied', applied_version = (r->>'version')::int, applied_at = now(), undo = p_undo, undo_token = v_token where id = d.id;
  return jsonb_build_object('ok', true, 'version', r->'version', 'undo_token', v_token);
end $$;
revoke all on function dela_doc_chat_draft_apply(uuid, uuid, int, jsonb, jsonb, text, jsonb) from public, anon, authenticated;

-- "Undo": the part goes back to what it was, as ONE new version, once. The api builds the document and passes it in.
create or replace function dela_doc_chat_draft_undo(p_person uuid, p_draft uuid, p_token uuid, p_base int, p_body jsonb, p_meta jsonb) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare d document_chat_drafts; x playbooks; v_role text; r jsonb;
begin
  select * into d from document_chat_drafts where id = p_draft and person_id = p_person for update;
  if d.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into x from playbooks where id = d.playbook_id;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if d.status = 'undone' then return jsonb_build_object('ok', true, 'duplicate', true, 'version', d.undone_version); end if;
  if d.status <> 'applied' then return jsonb_build_object('ok', false, 'reason', 'not_applied', 'status', d.status); end if;
  if p_token is null or d.undo_token is distinct from p_token then return jsonb_build_object('ok', false, 'reason', 'bad_token'); end if;
  r := dela_pb_save(jsonb_build_object('person_id', p_person, 'id', x.id, 'base_version', p_base, 'body', p_body, 'title', p_meta->>'title',
    'completeness', p_meta->'completeness', 'missing', p_meta->'missing', 'practice_area', p_meta->>'practice_area',
    'note', left('Undid: ' || coalesce(nullif(d.note, ''), 'a change written with Dela AI'), 300), 'action', 'edited'));
  if not (r->>'ok')::boolean then return r; end if;
  update document_chat_drafts set status = 'undone', undone_version = (r->>'version')::int, undone_at = now() where id = d.id;
  return jsonb_build_object('ok', true, 'version', r->'version');
end $$;
revoke all on function dela_doc_chat_draft_undo(uuid, uuid, uuid, int, jsonb, jsonb) from public, anon, authenticated;

-- Free questions. The same limits and the same record as the conversation in Ask Dela AI (migration 0280): the two
-- settings ai.conversation.free_questions_per_chat and ..._per_month, and one row in ai_free_questions for each free
-- question, so the month's count is one count over both kinds of chat. Claimed in one step under a lock on the member.
create or replace function dela_doc_chat_free_claim(p_person uuid, p_side text, p_chat uuid, p_request text) returns boolean
language plpgsql set search_path = public, extensions, pg_temp as $$
declare
  v_chat int := greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_chat', 0), 0), 0);
  v_month int := greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_month', 0), 0), 0);
begin
  if p_person is null or p_chat is null or coalesce(p_request, '') = '' or v_chat = 0 or v_month = 0 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_free_question:' || p_person::text, 0));
  if not exists (select 1 from document_chats where id = p_chat and person_id = p_person and side = p_side and closed_at is null) then return false; end if;
  if exists (select 1 from ai_free_questions where chat_id = p_chat and request_id = left(p_request, 80)) then return true; end if;
  if (select count(*) from ai_free_questions where chat_id = p_chat) >= v_chat then return false; end if;
  if (select count(*) from ai_free_questions where person_id = p_person and side = p_side and at >= date_trunc('month', now())) >= v_month then return false; end if;
  insert into ai_free_questions (person_id, side, chat_id, request_id) values (p_person, p_side, p_chat, left(p_request, 80));
  return true;
end $$;
revoke all on function dela_doc_chat_free_claim(uuid, text, uuid, text) from public, anon, authenticated;

-- How many more free questions this chat may ask right now (0 when either limit is reached)
create or replace function dela_doc_chat_free_left(p_person uuid, p_side text, p_chat uuid) returns int
language sql stable set search_path = public, extensions, pg_temp as $$
  select greatest(least(
    greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_chat', 0), 0), 0) - (select count(*) from ai_free_questions where chat_id = p_chat)::int,
    greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_month', 0), 0), 0) - (select count(*) from ai_free_questions where person_id = p_person and side = p_side and at >= date_trunc('month', now()))::int), 0)
$$;
revoke all on function dela_doc_chat_free_left(uuid, text, uuid) from public, anon, authenticated;
