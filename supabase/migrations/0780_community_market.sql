-- Step 146 (docs/briefs/step-146-community-market.md): Community release 2, Marketplace and Resources.
-- Marketplace, for attorneys: Member Services and Member Promotions inside Community. The data is the data of step 83
-- (the Services and Promotions pages under Talent), read through the same list functions, so both ways in show the same.
-- Resources, for every member: a catalog only the Lawfecta Team publishes to. A resource is a link or a file. A file
-- is kept in private storage and reaches a member only as a link that lasts a few minutes, made after the database
-- agreed that this member may have it.
-- Behind the switch community_market, off. Everything here also needs community_hub (step 144). With the new switch
-- off no function here answers and nothing on the site changes.
-- Additive: one switch, four settings, one table, one column, and functions. Nothing is removed, renamed or replaced.

insert into feature_switches (key, label, gate) values ('community_market', 'Community: Marketplace for attorneys (Member Services, Member Promotions) and Resources & templates for every member (step 146)', 'Stacey''s agent check of step 146, then her word. Needs community_hub on.')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('community.resource_max_kb', '20480'::jsonb, 'Largest file the Lawfecta Team may add as a Community resource', 'Community', 'KB', 'C', 'Claude 2026-12-24 (step 146)', 'Between 100 and 51200 (50 MB).'),
  ('community.resource_link_minutes', '5'::jsonb, 'Minutes a download link to a Community resource works', 'Community', 'minutes', 'C', 'Claude 2026-12-24 (step 146)', 'Between 1 and 60. A new link is made each time a member clicks "Download resource".'),
  ('community.resources_on_overview', '2'::jsonb, 'Resources shown under "Recommended resources" on the Community Overview', 'Community', 'resources', 'C', 'Claude 2026-12-24 (step 146)', 'Between 0 and 6. 0 takes the card off the Overview.'),
  ('community.partner_areas', '{"attorneys": {"on": false, "name": "Partners", "plans": [], "tabs": []}, "freelancers": {"on": false, "name": "Collab Partners", "plans": [], "tabs": []}}'::jsonb,
    'Partner areas in Community, one for each audience (2027 roadmap, no screen reads it yet)', 'Community', '', 'C', 'Claude 2026-12-24 (step 146), from Stacey 2026-12-23 on partners',
    'Groundwork only. For each audience: is the area on, its name, the website membership plans whose members post there, and the tabs it shows. Nothing is built on it until Stacey starts the partner release.')
on conflict (key) do nothing;

-- The catalog. Who published a resource (source, owner) and who it is for (audience, access) are kept on every row,
-- so a partner area is later a filter on what is here, never a change to the table.
--   source: lawfecta (the Team, the only one used now), member, partner.
--   audience: attorneys, freelancers (freelancers and agencies), both, agency_owners (kept for later, not offered yet).
--   access: everyone, team (the Lawfecta Team only), plan and product (kept for later, with access_ref naming the
--   plans or the website digital product; not offered yet).
create table if not exists community_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 3 and 120),
  summary text not null default '' check (length(summary) <= 400),
  category text not null check (length(btrim(category)) between 2 and 40),
  format text not null default 'guide' check (format in ('checklist', 'template', 'guide', 'workbook', 'video', 'lead_magnet', 'other')),
  kind text not null check (kind in ('link', 'file')),
  url text not null default '',
  file text not null default '',
  file_name text not null default '',
  file_ext text not null default '',
  file_bytes int not null default 0,
  audience text not null default 'both' check (audience in ('attorneys', 'freelancers', 'both', 'agency_owners')),
  access text not null default 'everyone' check (access in ('everyone', 'team', 'plan', 'product')),
  access_ref jsonb not null default '{}',
  source text not null default 'lawfecta' check (source in ('lawfecta', 'member', 'partner')),
  owner_person uuid references people(id),
  owner_bd_member_id bigint,
  sort int not null default 100,
  hidden boolean not null default false,
  opens int not null default 0,
  created_by uuid references people(id),
  updated_by uuid references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table community_resources enable row level security;
create index if not exists community_resources_order on community_resources (sort, lower(title));
create index if not exists community_resources_source on community_resources (source, audience);

-- A website post knows who published it too. Every post read today comes from a member; the partner release sets
-- 'partner' from the member's website plan (setting community.partner_areas) when it copies the posts.
alter table bd_posts add column if not exists source text not null default 'member';
alter table bd_posts drop constraint if exists bd_posts_source_check;
alter table bd_posts add constraint bd_posts_source_check check (source in ('lawfecta', 'member', 'partner'));

create or replace function dela_market_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_hub_on(p_person) and dela_switch_on('community_market', p_person)
$$;

-- Marketplace: attorneys only, and only where the Services and Promotions pages of step 83 are open to them
create or replace function dela_market_may(p_person uuid, p_side text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_market_on(p_person) and dela_master_may(p_person, p_side, 'services')
$$;

-- Member Services or Member Promotions: the list of step 83, each row marked with who published it and whose it is
create or replace function dela_market_list(p_person uuid, p_side text, p_kind text, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r jsonb;
begin
  if p_kind not in ('services', 'promotions') or not dela_market_may(p_person, p_side) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  r := case when p_kind = 'services' then dela_services_list(p_person, p_side, p) else dela_promotions_list(p_person, p_side, p) end;
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  return jsonb_set(r, array[p_kind], (select coalesce(jsonb_agg(x.v || jsonb_build_object('owner', x.v->'person_id',
      'source', case when p_kind = 'promotions' then coalesce((select b.source from bd_posts b where b.post_id = nullif(x.v->>'post_id', '')::bigint), 'member') else 'member' end) order by x.o), '[]')
    from jsonb_array_elements(r->p_kind) with ordinality x(v, o)));
end $$;

-- Resources: every member of the new Community whose workspace is open
create or replace function dela_resources_may(p_person uuid, p_side text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_market_on(p_person) and p_side in ('attorney', 'freelancer')
    and exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed')
$$;

create or replace function dela_resource_formats() returns table (key text, name text, n int) language sql immutable set search_path = public, extensions, pg_temp as $$
  select * from (values ('checklist', 'Checklist', 1), ('template', 'Template', 2), ('guide', 'Guide', 3), ('workbook', 'Workbook', 4), ('video', 'Video', 5), ('lead_magnet', 'Lead magnet', 6), ('other', 'Other', 7)) v(key, name, n)
$$;

-- The one access rule for a resource, asked for every list and every download:
--   'none': not for this member, as if it were not there (hidden, unfinished, another audience, Lawfecta Team only)
--   'locked': it shows, with what opens it, and cannot be opened (a plan or a product the member does not have)
--   'open': the member may open it
create or replace function dela_resource_access(p_person uuid, p_side text, r community_resources) returns text language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_team boolean := dela_is_staff(p_person); v_for boolean; v_plan boolean;
begin
  if r.id is null or r.hidden then return 'none'; end if;
  if (r.kind = 'file' and r.file = '') or (r.kind = 'link' and r.url = '') then return 'none'; end if;
  if v_team then return 'open'; end if;
  v_for := (r.audience = 'both') or (r.audience = 'attorneys' and p_side = 'attorney') or (r.audience = 'freelancers' and p_side = 'freelancer')
    or (r.audience = 'agency_owners' and p_side = 'freelancer' and dela_hub_agency_owner(p_person));
  if not v_for then return 'none'; end if;
  if r.access = 'everyone' then return 'open'; end if;
  if r.access = 'team' then return 'none'; end if;
  if r.access = 'plan' then
    v_plan := jsonb_typeof(r.access_ref->'plans') = 'array' and exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed'
      and sp.plan_code in (select jsonb_array_elements_text(r.access_ref->'plans')));
    if v_plan then return 'open'; end if;
    return 'locked';
  end if;
  -- 'product': buyers of a website digital product. Purchases are not read yet (release 3), so it stays locked.
  return 'locked';
end $$;

-- The catalog a member sees. p: q (words in the title, the description or the category; plain text, never a
-- pattern), category, offset, limit.
create or replace function dela_market_resources(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_cat text := left(btrim(coalesce(p->>'category', '')), 40); v_pat text;
  v_off int := greatest(coalesce(nullif(p->>'offset', '')::int, 0), 0); v_limit int := least(greatest(coalesce(nullif(p->>'limit', '')::int, dela_int_setting('master.page_size', 12)), 1), 50);
  v_team boolean := dela_is_staff(p_person); r jsonb;
begin
  if not dela_resources_may(p_person, p_side) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  with mine as (
    select c.*, dela_resource_access(p_person, p_side, c) acc from community_resources c
  ), seen as (
    select * from mine where acc <> 'none'
  ), f as (
    select * from seen s where (v_cat = '' or lower(s.category) = lower(v_cat)) and (v_q = '' or s.title ilike v_pat or s.summary ilike v_pat or s.category ilike v_pat)
  ), o as (
    select f.*, row_number() over (order by f.sort, lower(f.title), f.id) n from f
  )
  select jsonb_build_object('total', (select count(*) from f),
    'categories', (select coalesce(jsonb_agg(x.c order by lower(x.c)), '[]') from (select min(category) c from seen group by lower(category)) x),
    'resources', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'title', o.title, 'summary', o.summary, 'category', o.category, 'format', o.format,
        'format_name', (select d.name from dela_resource_formats() d where d.key = o.format), 'kind', o.kind, 'ext', o.file_ext, 'kb', case when o.kind = 'file' then greatest(1, o.file_bytes / 1024) end,
        'audience', o.audience, 'source', o.source, 'locked', o.acc = 'locked', 'team_only', case when v_team then o.access = 'team' end) order by o.n), '[]')
      from o where o.n > v_off and o.n <= v_off + v_limit)) into r;
  return jsonb_build_object('ok', true, 'q', v_q, 'category', v_cat, 'offset', v_off, 'limit', v_limit, 'on_overview', least(greatest(dela_int_setting('community.resources_on_overview', 2), 0), 6)) || r;
end $$;

-- A member opens one resource. The answer for a file is its place in storage, which only the api sees: the api turns
-- it into a link that lasts community.resource_link_minutes and sends the member that link alone.
create or replace function dela_market_resource_open(p_person uuid, p_side text, p_id uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c community_resources; v_acc text;
begin
  if not dela_resources_may(p_person, p_side) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  select * into c from community_resources where id = p_id;
  v_acc := dela_resource_access(p_person, p_side, c);
  if c.id is null or v_acc = 'none' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_acc <> 'open' then return jsonb_build_object('ok', false, 'reason', 'locked'); end if;
  update community_resources set opens = opens + 1 where id = c.id;
  perform dela_audit('member', p_person, 'community_resource_opened', 'community_resource', c.id::text, jsonb_build_object('kind', c.kind, 'side', p_side));
  if c.kind = 'link' then return jsonb_build_object('ok', true, 'kind', 'link', 'url', c.url); end if;
  return jsonb_build_object('ok', true, 'kind', 'file', 'path', 'resources/' || c.id || '/' || c.file, 'name', c.file_name,
    'minutes', least(greatest(dela_int_setting('community.resource_link_minutes', 5), 1), 60));
end $$;

-- ---------- The Lawfecta Team's page "Resources" ----------
create or replace function dela_admin_resources(p_actor uuid, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_state text := coalesce(p->>'state', ''); v_aud text := coalesce(p->>'audience', ''); v_pat text;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return jsonb_build_object('ok', true,
    'max_kb', least(greatest(dela_int_setting('community.resource_max_kb', 20480), 100), 51200),
    'link_minutes', least(greatest(dela_int_setting('community.resource_link_minutes', 5), 1), 60),
    'switch_on', (select state <> 'off' from feature_switches where key = 'community_market'),
    'formats', (select jsonb_agg(jsonb_build_object('key', d.key, 'name', d.name) order by d.n) from dela_resource_formats() d),
    'categories', (select coalesce(jsonb_agg(x.c order by lower(x.c)), '[]') from (select min(category) c from community_resources group by lower(category)) x),
    'stats', jsonb_build_object('shown', (select count(*) from community_resources c where not c.hidden and c.access = 'everyone' and ((c.kind = 'file' and c.file <> '') or (c.kind = 'link' and c.url <> ''))),
      'hidden', (select count(*) from community_resources where hidden), 'team', (select count(*) from community_resources where access = 'team' and not hidden),
      'no_file', (select count(*) from community_resources where kind = 'file' and file = ''), 'opens', (select coalesce(sum(opens), 0) from community_resources)),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'summary', c.summary, 'category', c.category, 'format', c.format,
        'format_name', (select d.name from dela_resource_formats() d where d.key = c.format), 'kind', c.kind, 'url', c.url, 'has_file', c.file <> '', 'file_name', c.file_name,
        'kb', case when c.file <> '' then greatest(1, c.file_bytes / 1024) end, 'audience', c.audience, 'access', c.access, 'source', c.source, 'sort', c.sort, 'hidden', c.hidden,
        'opens', c.opens, 'updated_at', c.updated_at) order by c.sort, lower(c.title), c.id), '[]')
      from community_resources c
      where (v_q = '' or c.title ilike v_pat or c.summary ilike v_pat or c.category ilike v_pat)
        and (v_aud = '' or c.audience = v_aud)
        and case v_state when 'shown' then not c.hidden when 'hidden' then c.hidden when 'team' then c.access = 'team' when 'no_file' then c.kind = 'file' and c.file = '' else true end));
end $$;

-- Add a resource or change one. p: id (empty = a new one), title, summary, category, format, kind, url, audience,
-- access, sort, hidden. Only the keys sent are changed on an existing resource. When a file resource becomes a link,
-- its file's place in storage comes back as old_path for the api to delete.
create or replace function dela_admin_resource_save(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; c community_resources; v_old text := '';
  v_title text; v_summary text; v_cat text; v_format text; v_kind text; v_url text; v_aud text; v_access text; v_sort int; v_hidden boolean;
  clean constant text := '\s+';
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_id is not null then
    select * into c from community_resources where id = v_id for update;
    if c.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  end if;
  v_title := case when p ? 'title' then btrim(regexp_replace(coalesce(p->>'title', ''), clean, ' ', 'g')) else c.title end;
  v_summary := case when p ? 'summary' then btrim(regexp_replace(coalesce(p->>'summary', ''), clean, ' ', 'g')) else coalesce(c.summary, '') end;
  v_cat := case when p ? 'category' then btrim(regexp_replace(coalesce(p->>'category', ''), clean, ' ', 'g')) else c.category end;
  v_format := case when p ? 'format' then coalesce(p->>'format', '') else coalesce(c.format, 'guide') end;
  v_kind := case when p ? 'kind' then coalesce(p->>'kind', '') else c.kind end;
  v_url := case when p ? 'url' then btrim(coalesce(p->>'url', '')) else coalesce(c.url, '') end;
  v_aud := case when p ? 'audience' then coalesce(p->>'audience', '') else coalesce(c.audience, 'both') end;
  v_access := case when p ? 'access' then coalesce(p->>'access', '') else coalesce(c.access, 'everyone') end;
  v_sort := coalesce(case when p ? 'sort' then nullif(p->>'sort', '')::int end, c.sort, (select coalesce(max(sort), 0) + 10 from community_resources));
  v_hidden := coalesce(case when p ? 'hidden' then (p->>'hidden')::boolean end, c.hidden, false);
  if v_title is null or length(v_title) < 3 or length(v_title) > 120 then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(v_summary) > 400 then return jsonb_build_object('ok', false, 'reason', 'summary_too_long'); end if;
  if v_cat is null or length(v_cat) < 2 or length(v_cat) > 40 then return jsonb_build_object('ok', false, 'reason', 'category_needed'); end if;
  if not exists (select 1 from dela_resource_formats() d where d.key = v_format) then return jsonb_build_object('ok', false, 'reason', 'format_needed'); end if;
  if v_kind is null or v_kind not in ('link', 'file') then return jsonb_build_object('ok', false, 'reason', 'kind_needed'); end if;
  if v_kind = 'link' and (length(v_url) > 500 or v_url !~ '^https://[^[:space:]"<>]{4,}$') then return jsonb_build_object('ok', false, 'reason', 'link_needed'); end if;
  -- Only these three audiences and these two access rules are offered now; the others wait for their own release
  if v_aud not in ('attorneys', 'freelancers', 'both') then return jsonb_build_object('ok', false, 'reason', 'audience_needed'); end if;
  if v_access not in ('everyone', 'team') then return jsonb_build_object('ok', false, 'reason', 'access_not_available'); end if;
  if v_sort < 0 or v_sort > 100000 then return jsonb_build_object('ok', false, 'reason', 'order_needed'); end if;
  -- One spelling for a category: the one already in use
  v_cat := coalesce((select min(category) from community_resources where lower(category) = lower(v_cat) and id is distinct from v_id), v_cat);
  if v_id is null then
    insert into community_resources (title, summary, category, format, kind, url, audience, access, sort, hidden, source, created_by, updated_by)
      values (v_title, v_summary, v_cat, v_format, v_kind, case when v_kind = 'link' then v_url else '' end, v_aud, v_access, v_sort, v_hidden, 'lawfecta', p_actor, p_actor) returning id into v_id;
  else
    if c.kind = 'file' and v_kind = 'link' and c.file <> '' then v_old := 'resources/' || c.id || '/' || c.file; end if;
    update community_resources set title = v_title, summary = v_summary, category = v_cat, format = v_format, kind = v_kind, url = case when v_kind = 'link' then v_url else '' end,
      file = case when v_kind = 'link' then '' else file end, file_name = case when v_kind = 'link' then '' else file_name end,
      file_ext = case when v_kind = 'link' then '' else file_ext end, file_bytes = case when v_kind = 'link' then 0 else file_bytes end,
      audience = v_aud, access = v_access, sort = v_sort, hidden = v_hidden, updated_by = p_actor, updated_at = now() where id = v_id;
  end if;
  perform dela_audit('staff', p_actor, 'community_resource_saved', 'community_resource', v_id::text, jsonb_build_object('title', v_title, 'kind', v_kind, 'audience', v_aud, 'access', v_access, 'hidden', v_hidden));
  return jsonb_build_object('ok', true, 'id', v_id) || case when v_old <> '' then jsonb_build_object('old_path', v_old) else '{}'::jsonb end;
end $$;

-- The api has stored a file the Team sent (checked there: its type by its contents, its size, no sensitive data).
-- The resource now points at it; the earlier file's place comes back for the api to delete.
create or replace function dela_admin_resource_file(p_actor uuid, p_id uuid, p_file text, p_name text, p_ext text, p_bytes int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c community_resources;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  select * into c from community_resources where id = p_id for update;
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if c.kind <> 'file' then return jsonb_build_object('ok', false, 'reason', 'not_a_file'); end if;
  if p_file !~ '^[0-9a-f-]{36}\.[a-z0-9]{2,5}$' or coalesce(p_bytes, 0) <= 0 or btrim(coalesce(p_name, '')) = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  update community_resources set file = p_file, file_name = left(btrim(p_name), 140), file_ext = p_ext, file_bytes = p_bytes, updated_by = p_actor, updated_at = now() where id = c.id;
  perform dela_audit('staff', p_actor, 'community_resource_file', 'community_resource', c.id::text, jsonb_build_object('name', left(btrim(p_name), 140), 'bytes', p_bytes));
  return jsonb_build_object('ok', true, 'id', c.id, 'path', 'resources/' || c.id || '/' || p_file) || case when c.file <> '' then jsonb_build_object('old_path', 'resources/' || c.id || '/' || c.file) else '{}'::jsonb end;
end $$;

-- The Team opens a resource from the admin page, hidden or not
create or replace function dela_admin_resource_link(p_actor uuid, p_id uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare c community_resources;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  select * into c from community_resources where id = p_id;
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if c.kind = 'link' then return jsonb_build_object('ok', true, 'kind', 'link', 'url', c.url); end if;
  if c.file = '' then return jsonb_build_object('ok', false, 'reason', 'no_file'); end if;
  return jsonb_build_object('ok', true, 'kind', 'file', 'path', 'resources/' || c.id || '/' || c.file, 'name', c.file_name,
    'minutes', least(greatest(dela_int_setting('community.resource_link_minutes', 5), 1), 60));
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_market_on(uuid)', 'dela_market_may(uuid, text)', 'dela_market_list(uuid, text, text, jsonb)', 'dela_resources_may(uuid, text)', 'dela_resource_formats()',
    'dela_resource_access(uuid, text, community_resources)', 'dela_market_resources(uuid, text, jsonb)', 'dela_market_resource_open(uuid, text, uuid)', 'dela_admin_resources(uuid, jsonb)',
    'dela_admin_resource_save(uuid, jsonb)', 'dela_admin_resource_file(uuid, uuid, text, text, text, int)', 'dela_admin_resource_link(uuid, uuid)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
