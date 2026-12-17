-- Step 135 (Stacey 2026-12-17): with the document standard on, the database saves a document only in the current
-- format (migration 0680). Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare own uuid; org uuid; r jsonb; pb uuid; old_pb uuid; v_lib text; v_std text; n int;
  older jsonb := '{"title": "Older", "steps": [{"text": "Call the client"}]}';
  cur jsonb := '{"schema": 2, "type": "sop", "title": "Current", "steps": []}';
begin
  select state into v_lib from feature_switches where key = 'playbook_library';
  select state into v_std from feature_switches where key = 'document_standard';
  insert into people (bd_member_id, display_name) values (1351001, 'Lock Admin') returning id into own;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  update feature_switches set state = 'everyone' where key = 'playbook_library';

  -- Every function that writes a version carries the guard or only ever writes the current format. A new writer
  -- added later fails here until it is put behind the guard too.
  perform t_ok((select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public'
      and p.prosrc ilike '%insert into playbook_versions%' and p.proname not in ('dela_pb_create', 'dela_pb_save', 'dela_doc_convert_done')) = 0,
    'only dela_pb_create, dela_pb_save and dela_doc_convert_done write a version');
  perform t_ok((select count(*) from pg_proc where proname in ('dela_pb_create', 'dela_pb_save') and prosrc like '%dela_doc_older_refused(v_person, p->''body'')%') = 2,
    'dela_pb_create and dela_pb_save both carry the guard');
  perform t_ok(not has_function_privilege('anon', 'dela_doc_older_refused(uuid, jsonb)', 'execute')
    and not has_function_privilege('authenticated', 'dela_doc_older_refused(uuid, jsonb)', 'execute'), 'the guard is not open to the public');

  -- The switch off (not the case on the site): the older path still answers as before
  update feature_switches set state = 'off' where key = 'document_standard';
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'lock-old', 'title', 'Older', 'body', older));
  perform t_ok((r->>'ok')::boolean, 'switch off: an older-format document is still created: ' || r::text);
  old_pb := (r->>'id')::uuid;

  -- The switch on, as on the site
  update feature_switches set state = 'everyone' where key = 'document_standard';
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
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', old_pb, 'base_version', 1, 'title', 'Older', 'body', older || '{"outcome": "x"}'::jsonb));
  perform t_ok(r->>'reason' = 'older_format', 'an older document takes no new older-format version: ' || r::text);
  -- Restoring goes through dela_pb_save: an older version cannot come back as the current one
  r := dela_pb_restore_version(own, old_pb, 1, '{}'::jsonb);
  perform t_ok(r->>'reason' = 'older_format', 'restoring an older-format version is refused: ' || r::text);
  -- Every version saved while the switch was on is in the current format
  perform t_ok(not exists (select 1 from playbook_versions v join playbooks p on p.id = v.playbook_id where p.org_id = org and p.id <> old_pb and coalesce(v.body->>'schema', '') <> '2'),
    'no older-format version was saved with the switch on');

  update feature_switches set state = v_std where key = 'document_standard';
  update feature_switches set state = v_lib where key = 'playbook_library';
end $$;
select 'current format lock tests passed' as result;
