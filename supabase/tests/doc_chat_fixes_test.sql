-- Step 125 tests (migration 0410, docs/briefs/step-125-doc-chat-fixes.md): the chat beside a document. Free questions
-- count only the month (Stacey 2026-12-13: no limit of 8 in one chat), the pictures a member attaches to a message,
-- the switch doc_chat_pictures (ships off) and the three new settings. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare
  own uuid; ed uuid; other uuid; org uuid; org2 uuid; pb uuid; pb2 uuid; chat uuid; i int; r jsonb;
  f_ok uuid; f_held uuid; f_pdf uuid; f_ed uuid; f_pb2 uuid; im_ok uuid; im_held uuid; im_pdf uuid; im_ed uuid; im_pb2 uuid; g uuid;
  body jsonb := '{"schema": 2, "type": "sop", "title": "Book a consult", "purpose": "Book the consult."}';
begin
  -- The switch ships off, the settings are proposed numbers, and the functions are closed to the browser
  perform t_ok((select state from feature_switches where key = 'doc_chat_pictures') = 'off', 'the switch doc_chat_pictures ships off');
  perform t_ok((select count(*) from settings where key in ('documents.chat.max_parts', 'documents.chat.also_max', 'documents.chat.images_per_message') and status = 'R' and jsonb_typeof(value) = 'number') = 3, 'the three settings exist as proposed numbers');
  perform t_ok((select value from settings where key = 'documents.chat.max_parts') = '4'::jsonb and (select value from settings where key = 'documents.chat.also_max') = '3'::jsonb and (select value from settings where key = 'documents.chat.images_per_message') = '3'::jsonb, 'with the values in config/decisions.json');
  perform t_ok(exists (select 1 from decision_log where decision_id = 'ai.conversation.free_questions_per_chat' and version = 'step-125'), 'Stacey''s answer on free questions is in the decision log');
  perform t_ok(not has_function_privilege('anon', 'dela_doc_chat_pictures(uuid, uuid, uuid[])', 'execute') and not has_function_privilege('authenticated', 'dela_doc_chat_pictures(uuid, uuid, uuid[])', 'execute'), 'the pictures lookup is closed to anon and authenticated');

  insert into people (bd_member_id, display_name) values (1250101, 'Pia Owner') returning id into own;
  insert into people (bd_member_id, display_name) values (1250102, 'Pat Editor') returning id into ed;
  insert into people (bd_member_id, display_name) values (1250103, 'Pol Other') returning id into other;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney'); org2 := dela_side_org(other, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own);
  insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type) values (org, 'Book a consult', 'cf-' || gen_random_uuid(), own, 100, 'sop') returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, body, own);
  insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type) values (org, 'Another document', 'cf-' || gen_random_uuid(), own, 100, 'sop') returning id into pb2;

  -- 1. Free questions: twelve in one chat, past the old limit of 8, while the month has them
  update settings set value = '8' where key = 'ai.conversation.free_questions_per_chat';
  update settings set value = '12' where key = 'ai.conversation.free_questions_per_month';
  chat := (dela_doc_chat_open(own, 'attorney', pb)->>'chat_id')::uuid;
  for i in 1..12 loop
    perform t_ok(dela_doc_chat_free_claim(own, 'attorney', chat, 'cf' || i), 'free question ' || i || ' in one chat is claimed (no limit of 8 per chat)');
  end loop;
  perform t_ok(not dela_doc_chat_free_claim(own, 'attorney', chat, 'cf13') and dela_doc_chat_free_left(own, 'attorney', chat) = 0, 'the month''s limit still holds');
  perform t_ok(dela_doc_chat_free_left(own, 'freelancer', chat) = 12, 'the other side counts on its own');
  update settings set value = '60' where key = 'ai.conversation.free_questions_per_month';

  -- 2. Pictures: only this member's own, checked, PNG or JPG pictures of this document
  g := gen_random_uuid();
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g, 1, true, 'Inbox.png', 'png', 1000, 'cf/' || g || '/1', 'ready', own, 'attorney', 'cf-f1', now()) returning id into f_ok;
  g := gen_random_uuid();
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g, 1, true, 'Client.jpg', 'jpg', 1000, 'cf/' || g || '/1', 'held', own, 'attorney', 'cf-f2', now()) returning id into f_held;
  g := gen_random_uuid();
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g, 1, true, 'Notes.pdf', 'pdf', 1000, 'cf/' || g || '/1', 'ready', own, 'attorney', 'cf-f3', now()) returning id into f_pdf;
  g := gen_random_uuid();
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g, 1, true, 'Editor.jpg', 'jpg', 1000, 'cf/' || g || '/1', 'ready', ed, 'attorney', 'cf-f4', now()) returning id into f_ed;
  g := gen_random_uuid();
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g, 1, true, 'Other doc.png', 'png', 1000, 'cf/' || g || '/1', 'ready', own, 'attorney', 'cf-f5', now()) returning id into f_pb2;
  insert into doc_images (org_id, playbook_id, file_id, caption, created_by, request_id) values (org, pb, f_ok, 'The inbox', own, 'cf-i1') returning id into im_ok;
  insert into doc_images (org_id, playbook_id, file_id, caption, created_by, request_id) values (org, pb, f_held, '', own, 'cf-i2') returning id into im_held;
  insert into doc_images (org_id, playbook_id, file_id, caption, created_by, request_id) values (org, pb, f_pdf, '', own, 'cf-i3') returning id into im_pdf;
  insert into doc_images (org_id, playbook_id, file_id, caption, created_by, request_id) values (org, pb, f_ed, '', ed, 'cf-i4') returning id into im_ed;
  insert into doc_images (org_id, playbook_id, file_id, caption, created_by, request_id) values (org, pb2, f_pb2, '', own, 'cf-i5') returning id into im_pb2;
  r := dela_doc_chat_pictures(own, pb, array[im_ok, im_held, im_pdf, im_ed, im_pb2]);
  perform t_ok(jsonb_array_length(r) = 1 and r->0->>'id' = im_ok::text and r->0->>'caption' = 'The inbox' and r->0->>'ext' = 'png' and (r->0->>'size')::int = 1000 and r->0->>'path' like 'cf/%',
    'only the member''s own ready PNG or JPG picture of this document comes back, with its path, type and size');
  perform t_ok(jsonb_array_length(dela_doc_chat_pictures(ed, pb, array[im_ok])) = 0, 'another member of the firm cannot send the owner''s picture');
  perform t_ok(jsonb_array_length(dela_doc_chat_pictures(ed, pb, array[im_ed])) = 1, 'the editor sends their own');
  perform t_ok(jsonb_array_length(dela_doc_chat_pictures(other, pb, array[im_ok])) = 0, 'another firm gets nothing');
  perform t_ok(dela_doc_chat_pictures(own, pb, '{}'::uuid[]) = '[]'::jsonb, 'no ids gives an empty list');

  -- 3. Fix (AI review of step 125): the settings for the free questions line and for pictures, and the note on the old setting
  perform t_ok((select value from settings where key = 'documents.chat.free_left_show') = '10'::jsonb, 'the free questions line shows from the setting (10)');
  perform t_ok((select value from settings where key = 'documents.chat.pictures_free') = 'false'::jsonb, 'a message with pictures is not a free question (setting ships off)');
  perform t_ok((select note from settings where key = 'ai.conversation.free_questions_per_chat') like '%Not used by the chat beside a document since step 125%', 'the per-chat setting says the chat beside a document does not use it');
  perform t_ok(not has_function_privilege('anon', 'dela_doc_chat_pictures_drop(uuid, uuid, uuid[])', 'execute'), 'the picture removal is closed to the browser');

  -- 4. Fix (AI review of step 125, data 1): a chat picture that is not kept is removed with its file; one a step uses,
  -- another member's, and one of another document stay
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 2, body || jsonb_build_object('steps', jsonb_build_array(jsonb_build_object('text', 'Open the inbox.', 'images', jsonb_build_array(jsonb_build_object('id', im_pdf))))), own);
  r := dela_doc_chat_pictures_drop(own, pb, array[im_ok, im_held, im_pdf, im_ed, im_pb2]);
  perform t_ok((r->>'ok')::boolean and (r->>'dropped')::int = 2 and jsonb_array_length(r->'paths') = 2, 'two pictures are removed (the ready one and the held one): ' || r::text);
  perform t_ok(not exists (select 1 from doc_images where id in (im_ok, im_held)) and (select count(*) from files where id in (f_ok, f_held) and status = 'deleted') = 2, 'their image records are gone and their files are marked deleted');
  perform t_ok(exists (select 1 from doc_images where id = im_pdf), 'a picture a step of a version uses is kept');
  perform t_ok(exists (select 1 from doc_images where id = im_ed) and exists (select 1 from doc_images where id = im_pb2), 'another member''s picture and a picture of another document are kept');
  perform t_ok((dela_doc_chat_pictures_drop(own, pb, array[im_ok])->>'dropped')::int = 0, 'removing again changes nothing');
end $$;

select 'doc chat fixes tests passed' as result;
