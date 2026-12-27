-- Step 135 (Stacey 2026-12-17): with the lock on and the document standard on, the database saves a document only
-- in the current format (migration 0680). Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare own uuid; org uuid; r jsonb; pb uuid; old_pb uuid; old2 uuid; old3 uuid; v_lock text; n int;
  older jsonb := '{"title": "Older", "steps": [{"text": "Call the client"}]}';
  cur jsonb := '{"schema": 2, "type": "sop", "title": "Current", "steps": []}';
begin
  select state into v_lock from feature_switches where key = 'current_format_lock';
  -- Everything below is rolled back at the end: the documents, the person and the switch states. Another test counts
  -- documents across the whole database, so this one leaves nothing behind.
  begin
  insert into people (bd_member_id, display_name) values (1351001, 'Lock Admin') returning id into own;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  update feature_switches set state = 'everyone' where key = 'playbook_library';

  -- The lock is a switch of its own and is created off, so the migration alone changes nothing
  perform t_ok(v_lock = 'off', 'the lock switch is created off: ' || coalesce(v_lock, 'missing'));

  -- Every function that writes a version carries the guard: the two savers and "Move to the current format". A writer
  -- added later (an insert or an update, with or without the schema name) fails here until it is put behind the guard.
  perform t_ok((select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public'
      and p.prosrc ~* '(insert\s+into|update)\s+(public\.)?playbook_versions' and p.prosrc not like '%dela_doc_older_refused(%') = 0,
    'every function that writes a version carries the guard: ' || coalesce((select string_agg(p.proname, ', ') from pg_proc p join pg_namespace s on s.oid = p.pronamespace
      where s.nspname = 'public' and p.prosrc ~* '(insert\s+into|update)\s+(public\.)?playbook_versions' and p.prosrc not like '%dela_doc_older_refused(%'), ''));
  perform t_ok((select count(*) from pg_proc where proname in ('dela_pb_create', 'dela_pb_save') and prosrc like '%dela_doc_older_refused(v_person, p->''body'')%') = 2,
    'dela_pb_create and dela_pb_save both carry the guard');
  perform t_ok((select count(*) from pg_proc where proname = 'dela_doc_convert_done' and prosrc like '%dela_doc_older_refused(x.created_by, p->''body'')%') = 1,
    'dela_doc_convert_done carries the guard');
  perform t_ok(not has_function_privilege('anon', 'dela_doc_older_refused(uuid, jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'dela_doc_older_refused(uuid, jsonb)', 'execute'), 'the guard is not open to the public');

  -- The lock off, the document standard on: the state right after the migration, and the state to go back to an
  -- older version with. The older path still answers as before.
  update feature_switches set state = 'everyone' where key = 'document_standard';
  perform t_ok(not dela_doc_older_refused(own, older), 'lock off: an older-format body is not refused');
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-off-old', 'title', 'Older', 'body', older));
  perform t_ok((r->>'ok')::boolean, 'lock off: an older-format document is still created: ' || r::text);
  old_pb := (r->>'id')::uuid;
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', old_pb, 'base_version', 1, 'title', 'Older', 'body', older || '{"outcome": "x"}'::jsonb));
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 2, 'lock off: an older-format version is still saved: ' || r::text);
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-off-old2', 'title', 'Older two', 'body', older));
  old2 := (r->>'id')::uuid;
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-off-old3', 'title', 'Older three', 'body', older));
  old3 := (r->>'id')::uuid;

  -- The lock on, the document standard off (not the case on the site): the older editor still saves
  update feature_switches set state = 'everyone' where key = 'current_format_lock';
  update feature_switches set state = 'off' where key = 'document_standard';
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', old_pb, 'base_version', 2, 'title', 'Older', 'body', older || '{"outcome": "y"}'::jsonb));
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 3, 'standard off: the lock leaves the older editor alone: ' || r::text);

  -- Both on, as on the site after the release
  update feature_switches set state = 'everyone' where key = 'document_standard';
  perform t_ok(dela_doc_older_refused(own, older) and dela_doc_older_refused(own, '{}'::jsonb) and not dela_doc_older_refused(own, cur), 'both on: only the current format passes');
  select count(*) into n from playbooks where org_id = org;
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-new-older', 'title', 'Older', 'body', older));
  perform t_ok(r = '{"ok": false, "reason": "older_format"}'::jsonb, 'a new document in the older format is refused: ' || r::text);
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-new-empty', 'title', 'Empty', 'body', '{}'::jsonb));
  perform t_ok(r->>'reason' = 'older_format', 'a body with no format is refused: ' || r::text);
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-new-one', 'title', 'One', 'body', '{"schema": 1, "title": "One"}'::jsonb));
  perform t_ok(r->>'reason' = 'older_format', 'another format number is refused: ' || r::text);
  perform t_ok((select count(*) from playbooks where org_id = org) = n, 'a refusal saves nothing');
  perform t_ok(not exists (select 1 from playbooks where org_id = org and request_id like 'lock-new-%'), 'no row is left behind');

  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-cur', 'title', 'Current', 'body', cur));
  perform t_ok((r->>'ok')::boolean and not (r->>'duplicate')::boolean, 'a new document in the current format is created: ' || r::text);
  pb := (r->>'id')::uuid;
  -- Two clicks: the same request answers "duplicate", whatever the body says
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-cur', 'title', 'Current', 'body', older));
  perform t_ok((r->>'duplicate')::boolean and (r->>'id')::uuid = pb, 'a repeated request still answers duplicate: ' || r::text);

  -- A new version: the current format is saved, the older format is refused and nothing changes
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', pb, 'base_version', 1, 'title', 'Current', 'body', cur || '{"purpose": "Why"}'::jsonb));
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 2, 'a current-format version is saved: ' || r::text);
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', pb, 'base_version', 2, 'title', 'Current', 'body', older));
  perform t_ok(r = '{"ok": false, "reason": "older_format"}'::jsonb, 'an older-format version on a current document is refused: ' || r::text);
  perform t_ok((select current_version from playbooks where id = pb) = 2 and (select count(*) from playbook_versions where playbook_id = pb) = 2, 'the refused save left no version');
  -- An older-format document cannot get another older-format version either
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', old_pb, 'base_version', 3, 'title', 'Older', 'body', older || '{"outcome": "z"}'::jsonb));
  perform t_ok(r->>'reason' = 'older_format', 'an older document takes no new older-format version: ' || r::text);
  -- Restoring through the database alone goes through dela_pb_save: an older version cannot come back as the current
  -- one. (The api moves an older version to the current format before it restores it; "Fix step 135" in
  -- playbooks_test.ts proves that with the lock on, and so does documents_test.ts now that tools/dbtest.sh turns the
  -- lock on for every API test.)
  r := dela_pb_restore_version(own, old_pb, 1, '{}'::jsonb);
  perform t_ok(r->>'reason' = 'older_format', 'restoring an older-format version as it is, is refused: ' || r::text);
  perform t_ok((select current_version from playbooks where id = old_pb) = 3, 'the refused restore left no version');

  -- "Move to the current format": a current-format body is saved, anything else is refused and the document stays
  r := dela_doc_convert_done(old2, jsonb_build_object('body', older, 'doc_type', 'sop', 'reason', 'test'));
  perform t_ok(r = '{"ok": false, "reason": "older_format"}'::jsonb, 'a conversion that hands in an older-format body is refused: ' || r::text);
  perform t_ok((select current_version = 1 and doc_type is null and converted_at is null from playbooks where id = old2), 'the refused conversion changed nothing');
  r := dela_doc_convert_done(old3, jsonb_build_object('body', cur || '{"title": "Older three"}'::jsonb, 'doc_type', 'sop', 'reason', 'test'));
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 2, 'a conversion with a current-format body is saved: ' || r::text);
  perform t_ok((select v.body->>'schema' = '2' from playbook_versions v where v.playbook_id = old3 and v.version = 2)
    and (select doc_type = 'sop' and current_version = 2 from playbooks where id = old3), 'the converted version is in the current format');

  -- Every version saved while both switches were on is in the current format
  perform t_ok(not exists (select 1 from playbook_versions v join playbooks p on p.id = v.playbook_id where p.org_id = org and p.id in (pb, old3) and v.version > 1
      and coalesce(v.body->>'schema', '') <> '2'), 'no older-format version was saved with the lock on');

  raise exception using errcode = 'CF135', message = 'roll back the lock test';
  exception when sqlstate 'CF135' then null;
  end;
  perform t_ok(not exists (select 1 from people where bd_member_id = 1351001) and not exists (select 1 from playbooks where request_id like 'lock-%'), 'the test left nothing behind');
  perform t_ok((select state from feature_switches where key = 'current_format_lock') = v_lock, 'the lock switch is as it was found');
end $$;
select 'current format lock tests passed' as result;
