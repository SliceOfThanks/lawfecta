-- Step 109a tests: Library areas (catalog, firm choices, backfill, playbook and file areas, the approval gate).
-- Run with tools/dbtest.sh. Leaves the switches library_areas and playbook_library as it found them, and no agency behind.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare
  v_lib text; own uuid; ed uuid; vw uuid; other uuid; org uuid; org2 uuid; r jsonb; pb uuid; pb2 uuid; pb3 uuid; ag uuid; org3 uuid; f1 uuid; g1 uuid; f2 uuid; t timestamptz; k text; n int;
begin
  select state into v_lib from feature_switches where key = 'playbook_library';
  perform t_ok((select count(*) from library_area_catalog) = 12, 'twelve areas in the catalog (step 113)');
  perform t_ok((select count(*) from library_area_catalog where default_enabled) = 12, 'all twelve start enabled');
  perform t_ok((select string_agg(key, ',' order by sort) from library_area_catalog) = 'client_intake,matter_management,legal_research_drafting,billing,firm_operations,people_training,marketing,technology_security,discovery_litigation,filings_deadlines,transactions_closings,risk_compliance', 'the twelve in Stacey''s order, the eight older keys kept');
  perform t_ok((select string_agg(label, '|' order by sort) from library_area_catalog) = 'Client intake & engagement|Matter management|Legal research & drafting|Billing & finance|Firm operations|HR & training|Marketing & business development|IT & systems|Discovery & litigation|Filings & deadlines|Transactions & closings|Risk & compliance', 'the twelve names as the screens show them');
  perform t_ok(not exists (select 1 from library_area_catalog where description = '' or examples = ''), 'every area has a definition and examples for Dela AI');
  perform t_ok((select state from feature_switches where key = 'library_areas') = 'off', 'the switch starts off');

  insert into people (bd_member_id, display_name) values (1090901, 'Ana Admin') returning id into own;
  insert into people (bd_member_id, display_name) values (1090902, 'Ed Editor') returning id into ed;
  insert into people (bd_member_id, display_name) values (1090903, 'Vera Viewer') returning id into vw;
  insert into people (bd_member_id, display_name) values (1090904, 'Otto Other') returning id into other;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(vw, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  org2 := dela_side_org(other, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, vw, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own), (org, vw, 'viewer', own);
  perform t_ok(dela_pb_role(ed, org) = 'editor' and dela_pb_role(vw, org) = 'viewer', 'roles set up');

  -- ---------- Backfill from the old categories ----------
  insert into playbooks (org_id, title, request_id, created_by, lifecycle) select org, 'Old ' || l, 'la-' || l, own, l
    from unnest(array['INT', 'ENG', 'MAT', 'DOC', 'CLS', 'BIL', 'ADM', '']) l;
  n := dela_lib_area_backfill();
  perform t_ok(n = 7, 'seven old categories mapped (got ' || n || ')');
  perform t_ok((select string_agg(lifecycle || '>' || coalesce(area_key, '-') || '>' || coalesce(area_from, '-'), ',' order by lifecycle) from playbooks where org_id = org and request_id like 'la-%')
    = '>->-,ADM>firm_operations>Firm administration,BIL>billing>Billing,CLS>matter_management>Closing a matter,DOC>matter_management>Documents and filing,ENG>client_intake>Client onboarding,INT>client_intake>Client intake,MAT>matter_management>Matter management',
    'the mapping and the old names');
  perform t_ok((select bool_and(area_method = 'migrated') from playbooks where org_id = org and request_id like 'la-%' and lifecycle <> ''), 'method migrated');
  perform t_ok(dela_lib_area_backfill() = 0, 'running it again changes nothing');

  -- ---------- Switch off: nothing can be set ----------
  perform t_ok(dela_lib_area_set(own, 'attorney', org, 'marketing', true)->>'reason' = 'areas_off', 'switch off: areas cannot be changed');
  update feature_switches set state = 'everyone' where key in ('library_areas', 'playbook_library');

  -- ---------- The firm's areas ----------
  r := dela_lib_areas(own, 'attorney', org);
  perform t_ok(jsonb_array_length(r) = 12 and r->0->>'key' = 'client_intake' and (r->0->>'enabled')::boolean and r->0 ? 'playbooks', 'twelve areas, with counts for the administrator');
  perform t_ok((r->0->>'playbooks')::int = 2, 'two playbooks in Client intake');
  perform t_ok(not (dela_lib_areas(vw, 'attorney', org)->0 ? 'playbooks'), 'a reader sees no counts');
  perform t_ok(dela_lib_areas(other, 'attorney', org) = '[]'::jsonb, 'another firm sees nothing');
  perform t_ok(dela_lib_areas(own, 'freelancer', org) = '[]'::jsonb, 'not from the other side');

  perform t_ok(dela_lib_area_set(ed, 'attorney', org, 'marketing', true)->>'reason' = 'administrator_only', 'an editor cannot change the areas');
  perform t_ok(dela_lib_area_set(other, 'attorney', org, 'marketing', true)->>'reason' = 'not_found', 'another firm cannot');
  perform t_ok(dela_lib_area_set(own, 'attorney', org, 'astrology', true)->>'reason' = 'bad_area', 'unknown area refused');
  perform t_ok(dela_lib_area_enabled(org, 'people_training') and dela_lib_area_enabled(org, 'discovery_litigation'), 'a firm with nothing saved has every area on');
  r := dela_lib_area_set(own, 'attorney', org, 'people_training', false);
  perform t_ok((r->>'ok')::boolean and (r->>'changed')::boolean, 'the administrator turns off HR & training');
  r := dela_lib_area_set(own, 'attorney', org, 'people_training', false);
  perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean, 'a double click saves once');
  perform t_ok(jsonb_array_length(dela_lib_areas(own, 'attorney', org)) = 11 and not dela_lib_area_enabled(org, 'people_training'), 'eleven areas now: the firm''s own choice wins over the starting list');
  perform t_ok((select count(*) from audit_log where action = 'library_area_set' and object_id = org::text) = 1, 'one audit line');
  perform t_ok(dela_lib_area_enabled(org2, 'people_training'), 'the other firm is unchanged');
  perform dela_lib_area_set(own, 'attorney', org, 'people_training', true);

  -- Retire Billing: still listed while a playbook uses it, with the count
  r := dela_lib_area_set(own, 'attorney', org, 'billing', false);
  perform t_ok((r->>'changed')::boolean and (r->>'playbooks')::int = 1, 'turning off reports the playbooks that still use it');
  perform t_ok((select (e->>'retired')::boolean and not (e->>'enabled')::boolean from jsonb_array_elements(dela_lib_areas(vw, 'attorney', org)) e where e->>'key' = 'billing'), 'still listed as retired while used');
  -- Down to one enabled area, then the last one stays on
  foreach k in array array['client_intake', 'matter_management', 'firm_operations', 'legal_research_drafting', 'marketing', 'technology_security', 'discovery_litigation', 'filings_deadlines', 'transactions_closings', 'risk_compliance'] loop perform dela_lib_area_set(own, 'attorney', org, k, false); end loop;
  perform t_ok(dela_lib_area_set(own, 'attorney', org, 'people_training', false)->>'reason' = 'last_area', 'the last enabled area cannot be turned off');
  foreach k in array array['client_intake', 'matter_management', 'firm_operations', 'billing', 'legal_research_drafting', 'technology_security', 'discovery_litigation', 'filings_deadlines', 'transactions_closings', 'risk_compliance'] loop perform dela_lib_area_set(own, 'attorney', org, k, true); end loop;

  -- ---------- A playbook's area ----------
  insert into playbooks (org_id, title, request_id, created_by, completeness) values (org, 'Open a matter', 'la-new', own, 100) returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, '{"title":"Open a matter"}', own);
  select updated_at into t from playbooks where id = pb;
  perform t_ok(dela_pb_area_set(vw, 'attorney', pb, 'matter_management', t)->>'reason' = 'not_allowed', 'a reader cannot set the area');
  perform t_ok(dela_pb_area_set(other, 'attorney', pb, 'matter_management', t)->>'reason' = 'not_found', 'another firm cannot (cross-firm)');
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb, 'marketing', t)->>'reason' = 'area_not_enabled', 'an area the firm has not enabled is refused');
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb, 'nope', t)->>'reason' = 'bad_area', 'an unknown area is refused');
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb, 'billing', t - interval '1 second')->>'reason' = 'stale', 'a change from an older page is refused');
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb, 'billing', null)->>'reason' = 'stale', 'a manual change needs the last change time');
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb, 'matter_management', t, 'migrated')->>'reason' = 'bad_request', 'migrated is only for the backfill');
  n := (select current_version from playbooks where id = pb);
  r := dela_pb_area_set(ed, 'attorney', pb, 'matter_management', t);
  perform t_ok((r->>'ok')::boolean and (r->>'changed')::boolean and r->>'area_key' = 'matter_management' and r->>'area_method' = 'manual', 'an editor sets the area');
  perform t_ok((select current_version from playbooks where id = pb) = n and (select count(*) from playbook_versions where playbook_id = pb) = 1, 'no new version');
  perform t_ok((select detail->>'to' from playbook_activity where playbook_id = pb and action = 'area_set') = 'matter_management', 'activity line');
  perform t_ok((select count(*) from audit_log where action = 'playbook_area_set' and object_id = pb::text) = 1, 'audit line');
  r := dela_pb_area_set(ed, 'attorney', pb, 'matter_management', t);
  perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean, 'a double click is not stale');
  r := dela_pb_area_set(ed, 'attorney', pb, 'billing', t);
  perform t_ok(r->>'reason' = 'stale' and r->>'area_key' = 'matter_management', 'stale returns the saved area');
  r := dela_pb_area_set(ed, 'attorney', pb, 'billing', null, 'ai');
  perform t_ok(r->>'reason' = 'manual_kept' and r->>'area_key' = 'matter_management', 'Dela AI never replaces a person''s choice');
  -- Fix (AI review 2026-12-09): a carried area (from "New playbook") never replaces an area the playbook has, also with
  -- no change time, and the database itself refuses it (the check runs under the row lock)
  r := dela_pb_area_set(ed, 'attorney', pb, 'billing', null, 'carried');
  perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean and (r->>'kept')::boolean and r->>'area_key' = 'matter_management' and r->>'area_method' = 'manual',
    'a carried area never replaces a choice made by hand: ' || r::text);
  perform t_ok((select area_key = 'matter_management' and area_method = 'manual' from playbooks where id = pb), 'the manual area is still saved');
  -- Every action re-checks permission when it runs: an editor whose Library role was removed is refused
  update library_roles set removed_at = now() where org_id = org and person_id = ed;
  select updated_at into t from playbooks where id = pb;
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb, 'billing', t)->>'reason' = 'not_found', 'an editor whose role was removed can no longer change an area');
  update library_roles set removed_at = null where org_id = org and person_id = ed;
  -- A draft never approved may be left without an area
  select updated_at into t from playbooks where id = pb;
  perform t_ok((dela_pb_area_set(ed, 'attorney', pb, '', t)->>'ok')::boolean, 'a new draft can be cleared');
  perform t_ok((select area_key is null from playbooks where id = pb), 'cleared');

  -- ---------- Approval ----------
  update feature_switches set state = 'off' where key = 'library_areas';
  insert into playbooks (org_id, title, request_id, created_by, completeness) values (org, 'Close a matter', 'la-new2', own, 100) returning id into pb2;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb2, 1, '{"title":"Close a matter"}', own);
  perform t_ok((dela_pb_status(own, pb2, 'approve')->>'ok')::boolean, 'switch off: approval without an area works as before');
  update feature_switches set state = 'everyone' where key = 'library_areas';
  r := dela_pb_status(own, pb, 'approve');
  perform t_ok(r->>'reason' = 'needs_area', 'switch on: no approval without an area');
  perform t_ok((select status from playbooks where id = pb) = 'draft', 'still a draft');
  select updated_at into t from playbooks where id = pb;
  perform dela_pb_area_set(own, 'attorney', pb, 'people_training', t);
  perform dela_lib_area_set(own, 'attorney', org, 'people_training', false);
  perform t_ok(dela_pb_status(own, pb, 'approve')->>'reason' = 'needs_area', 'an area turned off does not count');
  perform dela_lib_area_set(own, 'attorney', org, 'people_training', true);
  perform t_ok((dela_pb_status(own, pb, 'approve')->>'ok')::boolean, 'approved with an enabled area');
  select updated_at into t from playbooks where id = pb;
  perform t_ok(dela_pb_area_set(own, 'attorney', pb, '', t)->>'reason' = 'needs_area', 'an approved playbook cannot lose its area');
  r := dela_pb_area_set(own, 'attorney', pb, 'billing', t);
  perform t_ok((r->>'ok')::boolean and (select status from playbooks where id = pb) = 'approved', 'an approved playbook moves area and stays approved');

  -- Trash: only the administrator sees it, and it is not changed
  insert into playbooks (org_id, title, request_id, created_by, status) values (org, 'Binned', 'la-trash', own, 'trash') returning id into pb3;
  perform t_ok(dela_pb_area_set(ed, 'attorney', pb3, 'billing', now())->>'reason' = 'not_found', 'an editor does not see the trash');
  perform t_ok(dela_pb_area_set(own, 'attorney', pb3, 'billing', now())->>'reason' = 'not_now', 'nothing changes in the trash');

  -- The list rows follow dela_pb_list
  perform t_ok(jsonb_array_length(dela_pb_area_rows(ed, org)) = jsonb_array_length(dela_pb_list(ed, org)->'playbooks'), 'area rows match the list (editor)');
  perform t_ok(jsonb_array_length(dela_pb_area_rows(own, org)) = jsonb_array_length(dela_pb_list(own, org)->'playbooks'), 'area rows match the list (administrator)');
  perform t_ok(dela_pb_area_rows(other, org) = '[]'::jsonb, 'another firm gets no rows');

  -- ---------- A file's area ----------
  g1 := gen_random_uuid();
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g1, 1, true, 'Intake form.pdf', 'pdf', 100, 'la/' || g1 || '/1', 'ready', own, 'attorney', 'la-f1', now()) returning id into f1;
  perform t_ok(dela_file_area_set(other, 'attorney', f1, 'client_intake')->>'reason' = 'not_found', 'another firm cannot set a file''s area');
  perform t_ok(dela_file_area_set(own, 'attorney', f1, 'marketing')->>'reason' = 'area_not_enabled', 'only enabled areas');
  perform t_ok(dela_file_area_set(own, 'attorney', f1, 'zzz')->>'reason' = 'bad_area', 'unknown area');
  r := dela_file_area_set(own, 'attorney', f1, 'client_intake');
  perform t_ok((r->>'ok')::boolean and (r->>'changed')::boolean, 'the file gets an area');
  perform t_ok(not (dela_file_area_set(own, 'attorney', f1, 'client_intake')->>'changed')::boolean, 'twice saves once');
  update files set is_current = false where id = f1;
  insert into files (org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, uploaded_by, side, request_id, no_client_info_ticked_at)
  values (org, g1, 2, true, 'Intake form.pdf', 'pdf', 120, 'la/' || g1 || '/2', 'ready', own, 'attorney', 'la-f2', now()) returning id into f2;
  perform t_ok((select e->>'area_key' from jsonb_array_elements(dela_file_areas(own, 'attorney')) e where e->>'id' = f2::text) = 'client_intake', 'a new version keeps the area');
  perform t_ok((select (e->>'files')::int from jsonb_array_elements(dela_lib_areas(own, 'attorney', org)) e where e->>'key' = 'client_intake') = 1, 'the administrator sees one file in the area');
  perform t_ok((dela_file_area_set(own, 'attorney', f2, '')->>'changed')::boolean, 'a file''s area can be cleared');
  perform t_ok(dela_file_areas(other, 'attorney') = '[]'::jsonb or not exists (select 1 from jsonb_array_elements(dela_file_areas(other, 'attorney')) e where e->>'id' in (f1::text, f2::text)), 'another firm does not see these files');

  -- Fix (AI review 2026-12-09): a turned-off area shows to a reader only when a record the reader may open uses it.
  -- A held or trashed file keeps the area listed for the administrator alone.
  perform dela_lib_area_set(own, 'attorney', org, 'people_training', true);
  perform dela_file_area_set(own, 'attorney', f2, 'people_training');
  update files set status = 'held' where id = f2;
  perform dela_lib_area_set(own, 'attorney', org, 'people_training', false);
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_lib_areas(own, 'attorney', org)) e where e->>'key' = 'people_training'), 'the administrator still sees the turned-off area a held file uses');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_lib_areas(vw, 'attorney', org)) e where e->>'key' = 'people_training'), 'a reader does not see an area used only by a held file');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_lib_areas(ed, 'attorney', org)) e where e->>'key' = 'people_training'), 'nor does an editor');
  update files set status = 'trash' where id = f2;
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_lib_areas(vw, 'attorney', org)) e where e->>'key' = 'people_training'), 'nor one used only by a file in the Trash');
  update files set status = 'ready' where id = f2;
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_lib_areas(vw, 'attorney', org)) e where e->>'key' = 'people_training' and (e->>'retired')::boolean), 'a reader sees it once a file they may open uses it');

  -- ---------- An agency's Library (reached from the freelancer side) ----------
  -- Everything in this block is rolled back at its end (the exception block), so no agency is left for other suites
  begin
    update feature_switches set state = 'everyone' where key = 'agency_hiring';
    insert into people (bd_member_id, display_name) values (1090905, 'Gia Agency') returning id into ag;
    perform dela_ensure_side(ag, 'freelancer', 'fl_business', 'staff_grant');
    insert into organizations (kind, name, owner_person_id) values ('agency', 'Gia Agency LLC', ag) returning id into org3;
    perform t_ok(dela_pb_role(ag, org3) = 'administrator' and dela_is_agency(org3), 'the agency owner administers the agency''s Library');
    perform t_ok(jsonb_array_length(dela_lib_areas(ag, 'freelancer', org3)) = 12, 'the agency owner lists the twelve starting areas from the freelancer side');
    perform t_ok(dela_lib_areas(ag, 'attorney', org3) = '[]'::jsonb, 'and nothing from the attorney side');
    perform t_ok((dela_lib_area_set(ag, 'freelancer', org3, 'marketing', false)->>'changed')::boolean and (dela_lib_area_set(ag, 'freelancer', org3, 'marketing', true)->>'changed')::boolean, 'the agency owner turns an area off and on');
    perform t_ok(dela_lib_area_set(ag, 'attorney', org3, 'risk_compliance', true)->>'reason' = 'not_found', 'the attorney side of the same person is refused');
    insert into playbooks (org_id, title, request_id, created_by, completeness) values (org3, 'Agency onboarding', 'la-ag', ag, 100) returning id into pb3;
    insert into playbook_versions (playbook_id, version, body, created_by) values (pb3, 1, '{"title":"Agency onboarding"}', ag);
    select updated_at into t from playbooks where id = pb3;
    perform t_ok(dela_pb_area_set(ag, 'attorney', pb3, 'marketing', t)->>'reason' = 'not_found', 'the attorney side cannot set an agency playbook''s area');
    r := dela_pb_area_set(ag, 'freelancer', pb3, 'marketing', t);
    perform t_ok((r->>'changed')::boolean and r->>'area_key' = 'marketing', 'the agency owner sets a playbook''s area');
    perform t_ok(dela_lib_areas(own, 'attorney', org3) = '[]'::jsonb and dela_pb_area_set(own, 'attorney', pb3, 'billing', (r->>'updated_at')::timestamptz)->>'reason' = 'not_found', 'an attorney of another firm sees and changes nothing there');
    raise exception using errcode = 'LA001', message = 'roll back the agency block';
  exception when sqlstate 'LA001' then null;
  end;
  perform t_ok(not exists (select 1 from organizations where name = 'Gia Agency LLC'), 'the agency block left nothing behind');

  -- Step 113 (AI review issue 43): a playbook and a file are saved into the new areas and read back
  select updated_at into t from playbooks where id = pb2;
  r := dela_pb_area_set(own, 'attorney', pb2, 'discovery_litigation', t);
  perform t_ok((r->>'ok')::boolean and r->>'area_key' = 'discovery_litigation' and (select area_key from playbooks where id = pb2) = 'discovery_litigation', 'a playbook is filed under Discovery & litigation');
  r := dela_file_area_set(own, 'attorney', f1, 'transactions_closings');
  perform t_ok((r->>'changed')::boolean and (select area_key from files where id = f1) = 'transactions_closings', 'a file is filed under Transactions & closings: ' || r::text);
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_lib_areas(vw, 'attorney', org)) e where e->>'key' = 'filings_deadlines' and (e->>'enabled')::boolean), 'a reader is offered the new areas');

  -- Library settings: the whole catalog for the administrator only
  perform t_ok(jsonb_array_length(dela_lib_area_catalog(own, 'attorney', org)) = 12, 'the administrator gets all twelve areas');
  perform t_ok(dela_lib_area_catalog(ed, 'attorney', org) = '[]'::jsonb and dela_lib_area_catalog(vw, 'attorney', org) = '[]'::jsonb, 'an editor and a reader get no catalog');
  perform t_ok(dela_lib_area_catalog(other, 'attorney', org) = '[]'::jsonb, 'another firm gets no catalog');

  -- The documents suite lists only the newest conversions: leave no older-format playbook of this test for the worker
  update playbooks set doc_type = 'sop' where org_id in (org, org2) and doc_type is null;

  -- Leave the switches as they were found
  update feature_switches set state = 'off' where key = 'library_areas';
  update feature_switches set state = v_lib where key = 'playbook_library';
end $$;
select 'library areas tests passed' as result;
