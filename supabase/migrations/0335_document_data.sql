-- Step 119h, the data under the document page (the plan of 2026-12-12, sections R and V to AA): roles with a member category,
-- time rules, related documents, triggers that point at another document, and a person of the firm beside a role.
-- Additive: two settings and four functions. Nothing older changes, and no table changes: the new fields live in the
-- document body beside the older ones, which keep saying the same in words.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('documents.time_rules.recheck_months', '[6,12]', 'Choices for "Check this rule again every" under Timing', 'Library', 'months', 'R',
   'Plan of 2026-12-12 (section W), waiting for Stacey''s yes',
   'The numbers of months offered for a document''s time rules. "No reminder" is always offered. A value that is not on this list is not saved.'),
  ('documents.role_titles', '{}', 'Job titles for the member categories in the role picker', 'Library', '', 'O',
   'Plan of 2026-12-12 (section Y), waiting for Stacey''s list',
   'A category name and the job title its role gets, for example {"Paralegal Services":"Paralegal"}. A category that is not listed keeps its own name.')
on conflict (key) do nothing;

-- Facts about the Library documents another document points at. Only documents this person may open come back (the
-- rule of dela_pb_get: a role in that Library, not deleted, and in the trash only for the administrator), so a
-- document of another firm is never named. The steps and items come back as saved, for their ids.
create or replace function dela_doc_refs(p_person uuid, p_ids uuid[]) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'org_id', p.org_id, 'title', p.title, 'doc_id', p.doc_id, 'doc_type', p.doc_type, 'status', p.status,
      'type', v.body->>'type', 'steps', coalesce(v.body->'steps', '[]'::jsonb), 'items', coalesce(v.body->'items', '[]'::jsonb)) order by p.title, p.id), '[]'::jsonb)
  from playbooks p
  join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version
  cross join lateral (select dela_pb_role(p_person, p.org_id) as role) r
  where p.id = any (coalesce(p_ids, '{}'::uuid[])) and r.role is not null and p.status <> 'deleted' and (p.status <> 'trash' or dela_pb_rank(r.role) >= 4)
$$;
revoke all on function dela_doc_refs(uuid, uuid[]) from public, anon, authenticated;

-- The other documents of the same Library that point at this one, worked out on every read (nothing is written into
-- this document): their related documents that name it, and their triggers that name it or one of its steps. Read
-- from each document's current version. Archived, trashed and deleted documents are left out. Not found when this
-- person may not open the document.
create or replace function dela_doc_linked_from(p_person uuid, p_id uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare t playbooks; v_role text;
begin
  select * into t from playbooks where id = p_id;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, t.org_id);
  if v_role is null or t.status = 'deleted' or (t.status = 'trash' and dela_pb_rank(v_role) < 4) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'docs', (
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'doc_id', x.doc_id, 'doc_type', x.doc_type, 'status', x.status, 'links', x.links, 'triggers', x.triggers) order by x.title, x.id), '[]'::jsonb)
    from (
      select p.id, p.title, p.doc_id, p.doc_type, p.status,
        (select coalesce(jsonb_agg(jsonb_build_object('kind', coalesce(l->>'kind', 'with'))), '[]'::jsonb)
           from jsonb_array_elements(case when jsonb_typeof(v.body->'related_links') = 'array' then v.body->'related_links' else '[]'::jsonb end) l where l->>'doc' = p_id::text) as links,
        (select coalesce(jsonb_agg(jsonb_build_object('step', coalesce(g->>'step', ''))), '[]'::jsonb)
           from jsonb_array_elements(case when jsonb_typeof(v.body->'triggers') = 'array' then v.body->'triggers' else '[]'::jsonb end) g where g->>'kind' = 'document' and g->>'doc' = p_id::text) as triggers
      from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.current_version
      where p.org_id = t.org_id and p.id <> t.id and p.status not in ('deleted', 'trash', 'archived')) x
    where jsonb_array_length(x.links) > 0 or jsonb_array_length(x.triggers) > 0));
end $$;
revoke all on function dela_doc_linked_from(uuid, uuid) from public, anon, authenticated;

-- The active people of one firm, for the "People in your firm" group of the role picker: the owner and the active
-- members, each with the roles the firm profile gives them. Only for someone with a role in that firm's Library, and
-- only people of that firm. "team" is true when the firm has more than one person; with one person no list comes back.
create or replace function dela_doc_members(p_person uuid, p_org uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_members jsonb;
begin
  if p_org is null or dela_pb_role(p_person, p_org) is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('person_id', x.person_id, 'name', pe.display_name, 'member_role', x.r,
      'roles', (select coalesce(jsonb_agg(fr.value->>'name'), '[]'::jsonb) from firm_profiles f, jsonb_array_elements(coalesce(f.body->'documents'->'roles', '[]'::jsonb)) fr
                where f.org_id = p_org and fr.value->>'person_id' = x.person_id::text)) order by (x.r = 'owner') desc, pe.display_name, x.person_id), '[]'::jsonb)
    into v_members
  from (select o.owner_person_id as person_id, 'owner' as r from organizations o where o.id = p_org
        union select m.person_id, m.member_role from org_members m where m.org_id = p_org and m.status = 'active'
          and m.person_id <> (select owner_person_id from organizations where id = p_org)) x
  join people pe on pe.id = x.person_id;
  -- active_ids: the people ids alone, for the check "Every person named is on the firm's team" (also with one person)
  if jsonb_array_length(v_members) < 2 then
    return jsonb_build_object('ok', true, 'team', false, 'members', '[]'::jsonb, 'active_ids', (select coalesce(jsonb_agg(m->>'person_id'), '[]'::jsonb) from jsonb_array_elements(v_members) m));
  end if;
  return jsonb_build_object('ok', true, 'team', true, 'members', v_members, 'active_ids', (select coalesce(jsonb_agg(m->>'person_id'), '[]'::jsonb) from jsonb_array_elements(v_members) m));
end $$;
revoke all on function dela_doc_members(uuid, uuid) from public, anon, authenticated;

-- "Save this role for the firm": adds one role to the firm profile for documents, under the firm profile's own rule
-- (the owner or a manager; checked here, when it runs). p_org is the firm whose Library the document is in; left out,
-- it is the person's own firm for that side, as dela_doc_firm_save_side reads it. A role the profile already has (whatever its capitals) is not
-- added twice. The profile holds up to 30 roles, as dela_doc_firm_save allows. A firm that has not saved its profile
-- yet is told to do that first, so its starting roles are not replaced by this one role.
create or replace function dela_doc_firm_role_add(p_person uuid, p_side text, p_org uuid, p_name text, p_kind text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := coalesce(p_org, dela_client_org(p_person, p_side)); v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 60); v_roles jsonb; f firm_profiles;
begin
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  -- Someone with no place in that firm learns nothing about it
  if dela_firm_role(p_person, v_org) = '' or not dela_lib_side_ok(p_side, v_org) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if v_name = '' then return jsonb_build_object('ok', false, 'reason', 'name_needed'); end if;
  select * into f from firm_profiles where org_id = v_org for update;
  if f.org_id is null or not (f.body ? 'documents') then return jsonb_build_object('ok', false, 'reason', 'firm_profile_first'); end if;
  v_roles := case when jsonb_typeof(f.body->'documents'->'roles') = 'array' then f.body->'documents'->'roles' else '[]'::jsonb end;
  if exists (select 1 from jsonb_array_elements(v_roles) r where lower(r->>'name') = lower(v_name)) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'roles', v_roles);
  end if;
  if jsonb_array_length(v_roles) >= 30 then return jsonb_build_object('ok', false, 'reason', 'too_many_roles', 'max', 30); end if;
  v_roles := v_roles || jsonb_build_object('name', v_name, 'kind', case when p_kind in ('attorney', 'staff', 'freelancer') then p_kind else 'staff' end, 'person_id', '', 'email', '');
  update firm_profiles set body = jsonb_set(body, '{documents,roles}', v_roles), updated_by = p_person, updated_at = now() where org_id = v_org;
  return jsonb_build_object('ok', true, 'duplicate', false, 'roles', v_roles);
end $$;
revoke all on function dela_doc_firm_role_add(uuid, text, uuid, text, text) from public, anon, authenticated;
