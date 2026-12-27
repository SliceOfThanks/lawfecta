-- Step 119h, release 4, after the AI review of the guiding chat (docs/briefs: the guiding chat). Additive: functions
-- are added or replaced, nothing is removed or renamed, and what the earlier api reads from them is still there.
--   1. The two sides stay apart: a chat is opened only on the side the document's Library belongs to, and the functions
--      say which side a chat and a draft were made on, so the api can refuse the other side.
--   2. "Clear it" removes what was said: the member's messages and drafts about that document are deleted.

-- The member's open chat about a document they may open, on the side its Library belongs to; made when there is none.
-- A chat left open on the other side is closed first, so what was said there is not carried over.
create or replace function dela_doc_chat_open(p_person uuid, p_side text, p_id uuid) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_role text; v_chat uuid; v_side text;
begin
  select * into x from playbooks where id = p_id;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if not dela_lib_side_ok(p_side, x.org_id) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select id, side into v_chat, v_side from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null for update;
  if v_chat is not null and v_side <> p_side then
    update document_chats set closed_at = now(), updated_at = now() where id = v_chat;
    update document_chat_drafts set status = 'replaced' where chat_id = v_chat and status = 'open';
    v_chat := null;
  end if;
  if v_chat is null then
    insert into document_chats (playbook_id, person_id, side) values (p_id, p_person, p_side)
    on conflict (playbook_id, person_id) where closed_at is null do nothing returning id into v_chat;
    if v_chat is null then select id into v_chat from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null and side = p_side; end if;
    if v_chat is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  end if;
  return jsonb_build_object('ok', true, 'chat_id', v_chat, 'role', v_role, 'side', p_side);
end $$;
revoke all on function dela_doc_chat_open(uuid, text, uuid) from public, anon, authenticated;

-- The last p_limit messages of the member's open chat, oldest first, and where each draft stands. Makes nothing.
-- New here: "side", the side the chat was opened on (null when there is no open chat).
create or replace function dela_doc_chat_get(p_person uuid, p_id uuid, p_limit int) returns jsonb
language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_chat uuid; v_side text;
begin
  select * into x from playbooks where id = p_id;
  if x.id is null or dela_pb_role(p_person, x.org_id) is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select id, side into v_chat, v_side from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null;
  return jsonb_build_object('ok', true, 'chat_id', v_chat, 'side', v_side,
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'at', m.at, 'role', m.role, 'content', m.content, 'meta', m.meta) order by m.id)
      from (select * from document_chat_messages where chat_id = v_chat order by id desc limit greatest(coalesce(p_limit, 0), 0)) m), '[]'),
    'drafts', coalesce((select jsonb_object_agg(d.id, jsonb_build_object('status', d.status, 'applied_version', d.applied_version, 'undone_version', d.undone_version, 'undo_token', d.undo_token, 'note', d.note))
      from document_chat_drafts d where d.chat_id = v_chat), '{}'));
end $$;
revoke all on function dela_doc_chat_get(uuid, uuid, int) from public, anon, authenticated;

-- One draft, for the member who was given it and may still open the document (null otherwise).
-- New here: "side", the side of the chat it was written in, and "org_id", the Library the document is in.
create or replace function dela_doc_chat_draft(p_person uuid, p_draft uuid) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select case when dela_pb_role(p_person, x.org_id) is null then null else jsonb_build_object('id', d.id, 'chat_id', d.chat_id, 'playbook_id', d.playbook_id, 'base_version', d.base_version,
    'focus', d.focus, 'patch', d.patch, 'before', d.before, 'note', d.note, 'assumed', d.assumed, 'confirm', d.confirm, 'removes_review', d.removes_review, 'status', d.status,
    'applied_version', d.applied_version, 'undo', d.undo, 'undo_token', d.undo_token, 'undone_version', d.undone_version, 'side', c.side, 'org_id', x.org_id) end
  from document_chat_drafts d join playbooks x on x.id = d.playbook_id join document_chats c on c.id = d.chat_id where d.id = p_draft and d.person_id = p_person
$$;
revoke all on function dela_doc_chat_draft(uuid, uuid) from public, anon, authenticated;

-- "Clear it": everything the member said about this document in the chat, and everything Dela AI answered, is deleted:
-- the messages and the drafts of the open chat and of every chat cleared earlier. The open chat is closed. The row of
-- each chat stays, with no words in it, because the month's free questions are counted against it (ai_free_questions).
-- A change that was already added stays in the document as its own version (under "Versions"); only its "Undo" in the
-- chat goes away with the chat. Doing it twice removes nothing more. It answers as dela_doc_chat_close did.
create or replace function dela_doc_chat_clear(p_person uuid, p_id uuid) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_open uuid; v_msgs int := 0; v_drafts int := 0;
begin
  if p_person is null or p_id is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform 1 from document_chats where playbook_id = p_id and person_id = p_person order by id for update;
  select id into v_open from document_chats where playbook_id = p_id and person_id = p_person and closed_at is null;
  with gone as (delete from document_chat_messages m using document_chats c where c.id = m.chat_id and c.playbook_id = p_id and c.person_id = p_person returning 1)
  select count(*) into v_msgs from gone;
  with gone as (delete from document_chat_drafts d using document_chats c where c.id = d.chat_id and c.playbook_id = p_id and c.person_id = p_person returning 1)
  select count(*) into v_drafts from gone;
  if v_open is not null then update document_chats set closed_at = now(), updated_at = now() where id = v_open; end if;
  if v_open is null and v_msgs = 0 and v_drafts = 0 then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_doc_chat_clear(uuid, uuid) from public, anon, authenticated;
