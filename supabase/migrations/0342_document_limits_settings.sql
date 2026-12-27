-- Limits read from settings (AI review, "new limits typed into code"). Six numbers the code held become settings,
-- each with the value the code had, so nothing changes for members: the most roles in a document, the longest role
-- name, the most roles in a firm profile, the most time rules and triggers in a document, and the most milestones in
-- a gig's plan. Additive: six settings, two new functions, and three functions replaced with the same shape (they
-- read their limit from the setting; older code calls them exactly as before). At the end, one fix found by the new
-- tests: a guest of the Library is no longer listed among the firm's people (dela_doc_members, same shape).

-- The same rows, word for word, as config/decisions.json writes them into 0003
insert into settings (key, value, label, section, unit, status, source, note) values ('gig.milestones.max', '8'::jsonb, 'Most milestones in one Flex Gig''s plan', 'Flex Gigs and proposals', 'milestones', 'R', 'Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had', 'Milestones past this number are not saved on a gig. The milestones suggested from a document''s steps are joined so they fit.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.roles.max', '20'::jsonb, 'Most roles in one document', 'Library', 'roles', 'R', 'Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had', 'A document that already holds this many roles takes no more: the role picker says so and asks to remove one first.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.roles.name_max_chars', '60'::jsonb, 'Longest name of a role', 'Library', 'characters', 'R', 'Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had', 'A longer name is cut to this length when it is typed or saved, in a document and in the firm profile.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.firm_roles.max', '30'::jsonb, 'Most roles in a firm profile', 'Library', 'roles', 'R', 'Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had', 'When the firm profile already holds this many roles, "Save this role for the firm" is refused with a plain line that names the number. Saving the firm profile keeps the first roles up to this number.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.time_rules.max', '30'::jsonb, 'Most time rules in one document', 'Library', 'time rules', 'R', 'Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had', 'Time rules past this number are not saved.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.triggers.max', '20'::jsonb, 'Most triggers in one document', 'Library', 'triggers', 'R', 'Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had', 'Triggers past this number are not saved.') on conflict (key) do nothing;

-- One limit as a whole number above zero. A setting that is missing, or that is not such a number, gives null: the
-- caller then refuses or leaves the limit out, and never makes up a number.
create or replace function dela_doc_limit(p_key text) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select case when jsonb_typeof(value) = 'number' and (value #>> '{}') ~ '^[1-9][0-9]{0,6}$' then (value #>> '{}')::int end from settings where key = p_key
$$;
revoke all on function dela_doc_limit(text) from public, anon, authenticated;

-- All six for the api, in one read at the start of a request
create or replace function dela_doc_limits() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('roles', dela_doc_limit('documents.roles.max'), 'role_chars', dela_doc_limit('documents.roles.name_max_chars'),
    'firm_roles', dela_doc_limit('documents.firm_roles.max'), 'time_rules', dela_doc_limit('documents.time_rules.max'),
    'triggers', dela_doc_limit('documents.triggers.max'), 'gig_milestones', dela_doc_limit('gig.milestones.max'))
$$;
revoke all on function dela_doc_limits() from public, anon, authenticated;

-- "Save this role for the firm" (0335), unchanged but for where its two numbers come from: the most roles a firm
-- profile holds (documents.firm_roles.max) and the longest role name (documents.roles.name_max_chars). With a limit
-- missing in Settings the role is not added, and the answer says which kind of thing is missing.
create or replace function dela_doc_firm_role_add(p_person uuid, p_side text, p_org uuid, p_name text, p_kind text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := coalesce(p_org, dela_client_org(p_person, p_side)); v_max int := dela_doc_limit('documents.firm_roles.max'); v_chars int := dela_doc_limit('documents.roles.name_max_chars');
  v_name text; v_roles jsonb; f firm_profiles;
begin
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  -- Someone with no place in that firm learns nothing about it
  if dela_firm_role(p_person, v_org) = '' or not dela_lib_side_ok(p_side, v_org) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if v_max is null or v_chars is null then return jsonb_build_object('ok', false, 'reason', 'limit_not_set'); end if;
  v_name := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), v_chars);
  if v_name = '' then return jsonb_build_object('ok', false, 'reason', 'name_needed'); end if;
  select * into f from firm_profiles where org_id = v_org for update;
  if f.org_id is null or not (f.body ? 'documents') then return jsonb_build_object('ok', false, 'reason', 'firm_profile_first'); end if;
  v_roles := case when jsonb_typeof(f.body->'documents'->'roles') = 'array' then f.body->'documents'->'roles' else '[]'::jsonb end;
  if exists (select 1 from jsonb_array_elements(v_roles) r where lower(r->>'name') = lower(v_name)) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'roles', v_roles);
  end if;
  if jsonb_array_length(v_roles) >= v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_roles', 'max', v_max); end if;
  v_roles := v_roles || jsonb_build_object('name', v_name, 'kind', case when p_kind in ('attorney', 'staff', 'freelancer') then p_kind else 'staff' end, 'person_id', '', 'email', '');
  update firm_profiles set body = jsonb_set(body, '{documents,roles}', v_roles), updated_by = p_person, updated_at = now() where org_id = v_org;
  return jsonb_build_object('ok', true, 'duplicate', false, 'roles', v_roles);
end $$;
revoke all on function dela_doc_firm_role_add(uuid, text, uuid, text, text) from public, anon, authenticated;

-- Saving the firm profile (0032, and its copy for each side from 0045) cut the roles at the same two numbers. Both
-- now read the settings, so "Save this role for the firm" and the firm profile never disagree. Only those two
-- places in each function change; with a limit missing the profile is not saved.
do $$
declare v_fn text; v_src text; v_new text;
begin
  foreach v_fn in array array['dela_doc_firm_save(uuid,jsonb)', 'dela_doc_firm_save_side(uuid,text,jsonb)'] loop
    select pg_get_functiondef(v_fn::regprocedure) into v_src;
    v_new := replace(replace(v_src,
      'for r in select x from jsonb_array_elements(coalesce(p->''roles'', ''[]'')) x limit 30 loop',
      'if dela_doc_limit(''documents.firm_roles.max'') is null or dela_doc_limit(''documents.roles.name_max_chars'') is null then return jsonb_build_object(''ok'', false, ''reason'', ''limit_not_set''); end if;
  for r in select x from jsonb_array_elements(coalesce(p->''roles'', ''[]'')) x limit dela_doc_limit(''documents.firm_roles.max'') loop'),
      'left(trim(r->>''name''), 60)', 'left(trim(r->>''name''), dela_doc_limit(''documents.roles.name_max_chars''))');
    if position('limit dela_doc_limit(''documents.firm_roles.max'') loop' in v_new) = 0 or position('left(trim(r->>''name''), dela_doc_limit(''documents.roles.name_max_chars''))' in v_new) = 0
      or position('limit 30 loop' in v_new) > 0 then raise exception '% changed; update 0342', v_fn; end if;
    execute v_new;
  end loop;
end $$;

-- Fix (found by supabase/functions/api/doc_gaps_test.ts): a guest of the Library was offered as one of the firm's
-- people. 0339 says a guest (library_roles.guest: someone invited to read or comment without a seat) is not named the
-- firm's people and is "not offered as people to pick", but the list of the firm's people (0335) still held every
-- active member of the Library, guests included. So a guest's name showed under "People in your firm", a guest could
-- be put beside a role, and a firm of one attorney with one guest was told it had a team. The list now leaves guests
-- out, and with them the ids that the check "Every person named is on the firm's team" accepts. Same shape as before.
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
          and m.person_id <> (select owner_person_id from organizations where id = p_org)
          -- a guest of the Library is not one of the firm's people
          and not exists (select 1 from library_roles g where g.org_id = p_org and g.person_id = m.person_id and g.removed_at is null and g.guest)) x
  join people pe on pe.id = x.person_id;
  -- active_ids: the people ids alone, for the check "Every person named is on the firm's team" (also with one person)
  if jsonb_array_length(v_members) < 2 then
    return jsonb_build_object('ok', true, 'team', false, 'members', '[]'::jsonb, 'active_ids', (select coalesce(jsonb_agg(m->>'person_id'), '[]'::jsonb) from jsonb_array_elements(v_members) m));
  end if;
  return jsonb_build_object('ok', true, 'team', true, 'members', v_members, 'active_ids', (select coalesce(jsonb_agg(m->>'person_id'), '[]'::jsonb) from jsonb_array_elements(v_members) m));
end $$;
revoke all on function dela_doc_members(uuid, uuid) from public, anon, authenticated;
