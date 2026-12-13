-- Step 119h tests (migration 0335): the facts behind related documents, triggers, people beside a role and
-- "Save this role for the firm". Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

create or replace function t_dd(p_org uuid, p_by uuid, p_title text, p_body jsonb) returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type)
  values (p_org, p_title, 'dd-' || gen_random_uuid(), p_by, 100, 'sop') returning id into v_id;
  insert into playbook_versions (playbook_id, version, body, created_by)
  values (v_id, 1, jsonb_build_object('schema', 2, 'type', 'sop', 'title', p_title) || p_body, p_by);
  return v_id;
end $$;

do $$
declare
  own uuid; ed uuid; mgr uuid; other uuid; solo uuid; org uuid; org2 uuid; org3 uuid;
  a uuid; b uuid; c uuid; x uuid; r jsonb; fn text;
begin
  -- The settings ship as proposed and open, never as approved
  perform t_ok((select value from settings where key = 'documents.time_rules.recheck_months') = '[6,12]'::jsonb
    and (select status from settings where key = 'documents.time_rules.recheck_months') = 'R', 'the recheck choices are a proposed setting');
  perform t_ok((select value from settings where key = 'documents.role_titles') = '{}'::jsonb
    and (select status from settings where key = 'documents.role_titles') = 'O', 'the job titles are an open, empty setting');
  -- The functions are reached only through the api (service role)
  foreach fn in array array['dela_doc_refs(uuid, uuid[])', 'dela_doc_linked_from(uuid, uuid)', 'dela_doc_members(uuid, uuid)', 'dela_doc_firm_role_add(uuid, text, uuid, text, text)'] loop
    perform t_ok(not has_function_privilege('anon', fn, 'execute') and not has_function_privilege('authenticated', fn, 'execute'), fn || ' is closed to anon and authenticated');
  end loop;

  insert into people (bd_member_id, display_name) values (1193501, 'Dee Owner') returning id into own;
  insert into people (bd_member_id, display_name) values (1193502, 'Dan Editor') returning id into ed;
  insert into people (bd_member_id, display_name) values (1193503, 'Dot Manager') returning id into mgr;
  insert into people (bd_member_id, display_name) values (1193504, 'Dov Other') returning id into other;
  insert into people (bd_member_id, display_name) values (1193505, 'Dia Solo') returning id into solo;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(solo, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney'); org2 := dela_side_org(other, 'attorney'); org3 := dela_side_org(solo, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, mgr, 'manager') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own);

  b := t_dd(org, own, 'B, the next one', jsonb_build_object('steps', jsonb_build_array(jsonb_build_object('id', 'st1', 'text', 'Open the file'))));
  c := t_dd(org, own, 'C, archived', '{}'::jsonb);
  update playbooks set status = 'archived' where id = c;
  a := t_dd(org, own, 'A, the first one', jsonb_build_object(
    'related_links', jsonb_build_array(jsonb_build_object('label', 'B', 'url', '', 'kind', 'next', 'doc', b), jsonb_build_object('label', 'old', 'url', 'x')),
    'triggers', jsonb_build_array(jsonb_build_object('id', 'g1', 'kind', 'document', 'doc', b, 'step', 'st1'), jsonb_build_object('id', 'g2', 'kind', 'event', 'text', 'A call'))));
  x := t_dd(org2, other, 'X, another firm', jsonb_build_object('triggers', jsonb_build_array(jsonb_build_object('id', 'g1', 'kind', 'document', 'doc', b, 'step', ''))));

  -- dela_doc_refs: only what this person may open
  r := dela_doc_refs(ed, array[b, c, x]);
  perform t_ok(jsonb_array_length(r) = 2 and not r @> jsonb_build_array(jsonb_build_object('id', x)), 'another firm''s document is never among the facts');
  perform t_ok((select e->>'status' from jsonb_array_elements(r) e where e->>'id' = c::text) = 'archived', 'an archived document comes back with its status');
  perform t_ok((select e->'steps'->0->>'id' from jsonb_array_elements(r) e where e->>'id' = b::text) = 'st1', 'the steps come back with their ids');
  perform t_ok(dela_doc_refs(other, array[a, b, c]) = '[]'::jsonb, 'someone of another firm gets nothing');
  perform t_ok(dela_doc_refs(own, null) = '[]'::jsonb, 'no ids, no facts');
  update playbooks set status = 'trash' where id = c;
  perform t_ok(jsonb_array_length(dela_doc_refs(ed, array[c])) = 0 and jsonb_array_length(dela_doc_refs(own, array[c])) = 1, 'a document in the trash is there for the administrator alone');
  update playbooks set status = 'deleted' where id = c;
  perform t_ok(dela_doc_refs(own, array[c]) = '[]'::jsonb, 'a deleted document is gone for everyone');

  -- dela_doc_linked_from: worked out on read, inside one firm
  r := dela_doc_linked_from(ed, b);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'docs') = 1 and r->'docs'->0->>'id' = a::text, 'B hears that A points at it, and not the other firm''s X');
  perform t_ok(r->'docs'->0->'links' = '[{"kind":"next"}]'::jsonb and r->'docs'->0->'triggers' = '[{"step":"st1"}]'::jsonb, 'with the kind of link and the step of the trigger');
  perform t_ok(dela_doc_linked_from(other, b) = '{"ok":false,"reason":"not_found"}'::jsonb, 'another firm is told not found');
  perform t_ok(dela_doc_linked_from(own, gen_random_uuid())->>'reason' = 'not_found', 'an unknown document is not found');
  update playbooks set status = 'archived' where id = a;
  perform t_ok(jsonb_array_length(dela_doc_linked_from(own, b)->'docs') = 0, 'an archived document no longer counts as pointing here');
  update playbooks set status = 'draft' where id = a;
  perform t_ok((select body from playbook_versions where playbook_id = b and version = 1) ? 'steps'
    and not ((select body from playbook_versions where playbook_id = b and version = 1) ? 'related_links'), 'nothing was written into B');

  -- dela_doc_members: the active people of that firm only
  r := dela_doc_members(ed, org);
  perform t_ok((r->>'team')::boolean and jsonb_array_length(r->'members') = 3 and r->'members'->0->>'member_role' = 'owner', 'the owner first, then the active members');
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'members') m where m->>'person_id' in (other::text, solo::text)), 'nobody of another firm');
  perform t_ok(dela_doc_members(other, org)->>'reason' = 'not_found' and dela_doc_members(own, null)->>'reason' = 'not_found', 'another firm''s person is told not found');
  r := dela_doc_members(solo, org3);
  perform t_ok(not (r->>'team')::boolean and r->'members' = '[]'::jsonb and r->'active_ids' = jsonb_build_array(solo), 'a firm of one has no list of people');
  update org_members set status = 'removed' where org_id = org and person_id = mgr;
  r := dela_doc_members(own, org);
  perform t_ok(not (r->'active_ids') @> jsonb_build_array(mgr) and jsonb_array_length(r->'members') = 2, 'someone who left is no longer listed');
  update org_members set status = 'active' where org_id = org and person_id = mgr;

  -- dela_doc_firm_role_add: the owner or a manager, checked when it runs
  perform t_ok(dela_doc_firm_role_add(own, 'attorney', org, 'Paralegal', 'staff')->>'reason' = 'firm_profile_first', 'a firm without a saved profile is sent there first');
  insert into firm_profiles (org_id, body, updated_by) values (org, '{"documents":{"roles":[{"name":"Attorney","kind":"attorney","person_id":"","email":""}]}}', own)
    on conflict (org_id) do update set body = excluded.body;
  perform t_ok(dela_doc_firm_role_add(ed, 'attorney', org, 'Paralegal', 'staff')->>'reason' = 'owner_or_manager_only', 'a member who is not a manager is refused');
  perform t_ok(dela_doc_firm_role_add(other, 'attorney', org, 'Paralegal', 'staff')->>'reason' = 'not_found', 'another firm is told not found');
  perform t_ok(dela_doc_firm_role_add(own, 'freelancer', org, 'Paralegal', 'staff')->>'reason' = 'not_found', 'the other side is told not found');
  perform t_ok(dela_doc_firm_role_add(own, 'attorney', org, '   ', 'staff')->>'reason' = 'name_needed', 'a role needs a name');
  r := dela_doc_firm_role_add(mgr, 'attorney', org, '  Intake   Specialist ', 'nonsense');
  perform t_ok((r->>'ok')::boolean and not (r->>'duplicate')::boolean and r->'roles'->1->>'name' = 'Intake Specialist' and r->'roles'->1->>'kind' = 'staff', 'a manager adds a role, tidied');
  r := dela_doc_firm_role_add(own, 'attorney', org, 'intake specialist', 'staff');
  perform t_ok((r->>'duplicate')::boolean and jsonb_array_length(r->'roles') = 2, 'the same role is not added twice, whatever its capitals');
  perform t_ok(jsonb_array_length((select body->'documents'->'roles' from firm_profiles where org_id = org)) = 2
    and not exists (select 1 from firm_profiles where org_id = org2 and body::text ilike '%Intake Specialist%'), 'saved in this firm''s profile and nowhere else');
  update firm_profiles set body = jsonb_set(body, '{documents,roles}', (select jsonb_agg(jsonb_build_object('name', 'Role ' || i, 'kind', 'staff')) from generate_series(1, 30) i)) where org_id = org;
  perform t_ok(dela_doc_firm_role_add(own, 'attorney', org, 'One more', 'staff')->>'reason' = 'too_many_roles', 'the profile holds 30 roles');

  -- Leave nothing that other tests could trip over
  delete from firm_profiles where org_id = org;
  update playbooks set status = 'deleted' where id in (a, b, c, x);
end $$;
drop function t_dd(uuid, uuid, text, jsonb);
select 'document data tests passed' as result;
