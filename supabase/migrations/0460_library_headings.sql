-- Step 127: headings in the Library (docs/briefs/step-127-library-headings.md, Stacey 2026-12-14).
-- An editor makes a heading and puts playbooks under it in the order they are done (step 1, step 2, step 3), so
-- everyone sees they are one process. A playbook sits under one heading at a time. Grouping changes nothing about the
-- playbook itself: no new version, no change of area or status; one audit line per change.
-- Additive and safe to run twice: one switch, one setting, two tables, new functions. With the switch off nothing
-- members see changes.

insert into feature_switches (key, label, gate) values
  ('library_headings', 'Headings in the Library: group documents into one ordered process (step 127)', 'Stacey reviews it on the site (step 127)')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('library.heading_max_steps', '50', 'Most documents under one Library heading', 'Library', 'documents', 'O', 'Claude 2026-12-14 (step 127 brief, acceleration mode)',
   'A heading is one process in order. A longer list is refused with a plain message.')
on conflict (key) do nothing;

-- ---------- Tables ----------

create table if not exists library_headings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  area_key text references library_area_catalog(key),
  title text not null check (length(title) between 1 and 80),
  description text not null default '' check (length(description) <= 280),
  sort int not null default 0,
  request_id text,
  created_by uuid not null references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index if not exists library_headings_request on library_headings (org_id, request_id) where request_id is not null;
create index if not exists library_headings_org on library_headings (org_id) where removed_at is null;

create table if not exists library_heading_items (
  heading_id uuid not null references library_headings(id),
  -- A draft that is deleted for good (dela_pb_draft_purge) leaves its heading with it
  playbook_id uuid not null references playbooks(id) on delete cascade,
  position int not null,
  added_by uuid references people(id),
  added_at timestamptz not null default now(),
  primary key (heading_id, playbook_id)
);
-- One heading at a time for a playbook
create unique index if not exists library_heading_items_one on library_heading_items (playbook_id);

alter table library_headings enable row level security;
alter table library_heading_items enable row level security;
revoke all on library_headings from anon, authenticated;
revoke all on library_heading_items from anon, authenticated;

-- ---------- Functions ----------

-- The firm's headings for the Library list: each with its steps in order. A step is a playbook this person may see in the
-- list (the same rule as dela_pb_list: not deleted; the trash for the Library administrator only).
create or replace function dela_lib_headings(p_person uuid, p_side text, p_org uuid) returns jsonb language plpgsql stable as $$
declare v_role text := dela_pb_role(p_person, p_org);
begin
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'title', h.title, 'description', h.description, 'area_key', h.area_key,
      'sort', h.sort, 'updated_at', h.updated_at,
      'items', (select coalesce(jsonb_agg(i.playbook_id order by i.position), '[]') from library_heading_items i join playbooks p on p.id = i.playbook_id
                where i.heading_id = h.id and p.status <> 'deleted' and (p.status <> 'trash' or dela_pb_rank(v_role) >= 4)))
    order by h.sort, h.created_at), '[]')
    from library_headings h where h.org_id = p_org and h.removed_at is null);
end $$;

-- Who may change headings here: an editor or above in this Library, on the side the Library belongs to, switch on
create or replace function dela_lib_heading_gate(p_person uuid, p_side text, p_org uuid) returns text language plpgsql stable as $$
declare v_role text;
begin
  -- Headings live inside the new Library (library_areas): with it off, nothing about them can be changed either
  if not dela_switch_on('library_headings', p_person) or not dela_switch_on('library_areas', p_person) then return 'headings_off'; end if;
  v_role := dela_pb_role(p_person, p_org);
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return 'not_found'; end if;
  if dela_pb_rank(v_role) < 3 then return 'not_allowed'; end if;
  return null;
end $$;

-- Make a heading (p_id null) or rename it and change its description. A new heading goes last in the firm's order.
-- request_id makes a double click save once. A rename is guarded by the heading's last change time (p_expected).
create or replace function dela_lib_heading_save(p_person uuid, p_side text, p_org uuid, p_id uuid, p_title text, p_description text,
  p_area text, p_expected timestamptz, p_request_id text) returns jsonb language plpgsql as $$
declare v_why text; x library_headings; v_title text := btrim(coalesce(p_title, '')); v_desc text := btrim(coalesce(p_description, ''));
  v_area text := nullif(btrim(coalesce(p_area, '')), '');
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if length(v_title) < 1 then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(v_title) > 80 then return jsonb_build_object('ok', false, 'reason', 'title_too_long'); end if;
  if length(v_desc) > 280 then return jsonb_build_object('ok', false, 'reason', 'description_too_long'); end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  if p_id is null then
    if v_area is not null and not dela_lib_area_enabled(p_org, v_area) then return jsonb_build_object('ok', false, 'reason', 'area_not_enabled'); end if;
    if nullif(p_request_id, '') is not null then
      select * into x from library_headings where org_id = p_org and request_id = p_request_id;
      if x.id is not null and x.removed_at is not null then
        return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org));
      end if;
      if x.id is not null then
        return jsonb_build_object('ok', true, 'changed', false, 'id', x.id, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
      end if;
    end if;
    insert into library_headings (org_id, area_key, title, description, sort, request_id, created_by)
    values (p_org, v_area, v_title, v_desc,
      coalesce((select max(sort) + 1 from library_headings where org_id = p_org and removed_at is null), 0), nullif(p_request_id, ''), p_person)
    returning * into x;
    perform dela_audit('member', p_person, 'library_heading_created', 'library_heading', x.id::text, jsonb_build_object('title', x.title, 'area_key', x.area_key));
    return jsonb_build_object('ok', true, 'changed', true, 'id', x.id, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  select * into x from library_headings where id = p_id and org_id = p_org for update;
  if x.id is null or x.removed_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if x.title = v_title and x.description = v_desc then
    return jsonb_build_object('ok', true, 'changed', false, 'id', x.id, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  if p_expected is distinct from x.updated_at then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  update library_headings set title = v_title, description = v_desc, updated_at = clock_timestamp() where id = x.id returning * into x;
  perform dela_audit('member', p_person, 'library_heading_renamed', 'library_heading', x.id::text, jsonb_build_object('title', x.title));
  return jsonb_build_object('ok', true, 'changed', true, 'id', x.id, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- Remove a heading. Its playbooks stay, no longer under a heading. Nothing is deleted. A second click changes nothing.
create or replace function dela_lib_heading_remove(p_person uuid, p_side text, p_org uuid, p_id uuid, p_expected timestamptz) returns jsonb language plpgsql as $$
declare v_why text; x library_headings; n int; v_order uuid[];
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  select * into x from library_headings where id = p_id and org_id = p_org for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if x.removed_at is not null then return jsonb_build_object('ok', true, 'changed', false, 'headings', dela_lib_headings(p_person, p_side, p_org)); end if;
  if p_expected is distinct from x.updated_at then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  -- The log keeps the steps in order, so a heading removed by mistake can be made again
  select coalesce(array_agg(playbook_id order by position), '{}') into v_order from library_heading_items where heading_id = x.id;
  delete from library_heading_items where heading_id = x.id;
  get diagnostics n = row_count;
  update library_headings set removed_at = clock_timestamp(), updated_at = clock_timestamp() where id = x.id;
  perform dela_audit('member', p_person, 'library_heading_removed', 'library_heading', x.id::text, jsonb_build_object('title', x.title, 'steps', n, 'order', to_jsonb(v_order)));
  return jsonb_build_object('ok', true, 'changed', true, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- The steps of one heading, in order: the whole list as the page shows it after a drag, a "Move up" or "Add to a
-- heading". A playbook taken from another heading leaves it in the same change. Guarded by the heading's last change time.
create or replace function dela_lib_heading_items_set(p_person uuid, p_side text, p_org uuid, p_id uuid, p_items uuid[], p_expected timestamptz) returns jsonb language plpgsql as $$
declare v_why text; x library_headings; v_items uuid[] := coalesce(p_items, '{}'); v_old uuid[]; v_max int; v_moved int; v_admin boolean; v_others uuid[];
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  -- The Trash is the Library administrator's: below that, a playbook in the Trash is neither seen nor placed
  v_admin := dela_pb_rank(dela_pb_role(p_person, p_org)) >= 4;
  if array_position(v_items, null) is not null or cardinality(v_items) <> (select count(distinct u) from unnest(v_items) u) then
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  -- The limit is Stacey's setting; without it nothing is saved (no number in code)
  v_max := (dela_setting('library.heading_max_steps') #>> '{}')::int;
  if v_max is null then return jsonb_build_object('ok', false, 'reason', 'settings_missing'); end if;
  if cardinality(v_items) > v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_steps', 'max', v_max); end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  select * into x from library_headings where id = p_id and org_id = p_org for update;
  if x.id is null or x.removed_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org)); end if;
  -- Every step is a playbook of this firm that is not deleted
  if exists (select 1 from unnest(v_items) u left join playbooks p on p.id = u
             where p.id is null or p.org_id <> p_org or p.status = 'deleted' or (p.status = 'trash' and not v_admin)) then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  select coalesce(array_agg(playbook_id order by position), '{}') into v_old from library_heading_items where heading_id = x.id;
  -- Steps this person cannot see (in the Trash, for anyone below administrator) keep their place at the end, so a
  -- restored playbook is still under its heading
  if not v_admin then
    v_items := v_items || coalesce((select array_agg(i.playbook_id order by i.position) from library_heading_items i join playbooks p on p.id = i.playbook_id
      where i.heading_id = x.id and p.status = 'trash'), '{}');
    if cardinality(v_items) > v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_steps', 'max', v_max); end if;
  end if;
  if v_old = v_items then
    return jsonb_build_object('ok', true, 'changed', false, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  if p_expected is distinct from x.updated_at then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  -- Taken from another heading: that heading changes too, and its steps are numbered again
  select coalesce(array_agg(distinct i.heading_id), '{}') into v_others from library_heading_items i where i.playbook_id = any(v_items) and i.heading_id <> x.id;
  update library_headings h set updated_at = clock_timestamp() where h.id = any(v_others);
  delete from library_heading_items where playbook_id = any(v_items) and heading_id <> x.id;
  get diagnostics v_moved = row_count;
  update library_heading_items i set position = s.rn from
    (select heading_id, playbook_id, row_number() over (partition by heading_id order by position) as rn from library_heading_items where heading_id = any(v_others)) s
    where i.heading_id = s.heading_id and i.playbook_id = s.playbook_id;
  delete from library_heading_items where heading_id = x.id;
  insert into library_heading_items (heading_id, playbook_id, position, added_by)
    select x.id, u, o::int, p_person from unnest(v_items) with ordinality as t(u, o);
  update library_headings set updated_at = clock_timestamp() where id = x.id returning * into x;
  perform dela_audit('member', p_person, 'library_heading_steps_set', 'library_heading', x.id::text,
    jsonb_build_object('steps', to_jsonb(v_items), 'before', to_jsonb(v_old), 'taken_from_other_headings', v_moved));
  return jsonb_build_object('ok', true, 'changed', true, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- "Take out of heading" for playbooks that may sit under different headings. A playbook under no heading is left alone.
create or replace function dela_lib_heading_take_out(p_person uuid, p_side text, p_org uuid, p_playbooks uuid[]) returns jsonb language plpgsql as $$
declare v_why text; r record; n int := 0; v_admin boolean;
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  v_admin := dela_pb_rank(dela_pb_role(p_person, p_org)) >= 4;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  -- A playbook in the Trash stays under its heading unless the Library administrator takes it out
  for r in select i.heading_id, array_agg(i.playbook_id) as ids from library_heading_items i join library_headings h on h.id = i.heading_id
           join playbooks p on p.id = i.playbook_id
           where h.org_id = p_org and i.playbook_id = any(coalesce(p_playbooks, '{}')) and (p.status <> 'trash' or v_admin) group by i.heading_id loop
    delete from library_heading_items where heading_id = r.heading_id and playbook_id = any(r.ids);
    -- Close the gaps so the steps stay numbered 1, 2, 3
    update library_heading_items i set position = s.rn from
      (select playbook_id, row_number() over (order by position) as rn from library_heading_items where heading_id = r.heading_id) s
      where i.heading_id = r.heading_id and i.playbook_id = s.playbook_id;
    update library_headings set updated_at = clock_timestamp() where id = r.heading_id;
    perform dela_audit('member', p_person, 'library_heading_steps_taken_out', 'library_heading', r.heading_id::text, jsonb_build_object('playbooks', to_jsonb(r.ids)));
    n := n + cardinality(r.ids);
  end loop;
  return jsonb_build_object('ok', true, 'changed', n > 0, 'taken_out', n, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- The order of the firm's headings (the full list of the headings being reordered; others keep their place after them)
create or replace function dela_lib_heading_order(p_person uuid, p_side text, p_org uuid, p_ids uuid[]) returns jsonb language plpgsql as $$
declare v_why text; v_ids uuid[] := coalesce(p_ids, '{}'); v_same boolean;
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if array_position(v_ids, null) is not null or cardinality(v_ids) <> (select count(distinct u) from unnest(v_ids) u) then
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  if exists (select 1 from unnest(v_ids) u left join library_headings h on h.id = u and h.org_id = p_org and h.removed_at is null where h.id is null) then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  select coalesce(bool_and(h.sort = t.o - 1), true) into v_same from unnest(v_ids) with ordinality as t(u, o) join library_headings h on h.id = t.u;
  if v_same then return jsonb_build_object('ok', true, 'changed', false, 'headings', dela_lib_headings(p_person, p_side, p_org)); end if;
  -- The order is not a change to a heading's own name or steps, so nobody's open change on a heading is refused for it
  update library_headings h set sort = t.o - 1 from unnest(v_ids) with ordinality as t(u, o) where h.id = t.u and h.sort <> t.o - 1;
  update library_headings h set sort = cardinality(v_ids) + s.rn - 1 from
    (select id, row_number() over (order by sort, created_at) as rn from library_headings where org_id = p_org and removed_at is null and not (id = any(v_ids))) s
    where h.id = s.id;
  perform dela_audit('member', p_person, 'library_headings_ordered', 'organization', p_org::text, jsonb_build_object('order', to_jsonb(v_ids)));
  return jsonb_build_object('ok', true, 'changed', true, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- ---------- Grants ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('dela_lib_headings', 'dela_lib_heading_gate', 'dela_lib_heading_save', 'dela_lib_heading_remove',
             'dela_lib_heading_items_set', 'dela_lib_heading_take_out', 'dela_lib_heading_order') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;

-- The Library guide points to the new guide (the seed file 0234 carries the same wording for a new database;
-- an article the Team already changed keeps its own words wherever the old sentence is gone).
create or replace function dela_help_127_library_link() returns boolean language plpgsql set search_path = public, extensions, pg_temp as $help127$
begin
  update help_articles set body = replace(replace(body,
      E'- See [Choose your firm''s Library areas](help:choose-your-library-areas) to turn on more areas.\n',
      E'- See [Choose your firm''s Library areas](help:choose-your-library-areas) to turn on more areas.\n- When a process takes several playbooks, editors can put them under one heading, numbered in order. See [Group playbooks under a heading](help:group-playbooks-under-a-heading).\n'),
      E'- [Who can see and edit your Library](help:library-roles)',
      E'- [Who can see and edit your Library](help:library-roles)\n- [Group playbooks under a heading](help:group-playbooks-under-a-heading)'),
    version = version + 1, updated_at = now()
  where slug = 'find-your-way-around-the-library'
    and position('help:group-playbooks-under-a-heading' in body) = 0
    and position('](help:choose-your-library-areas) to turn on more areas.' in body) > 0;
  if not found then return false; end if;
  insert into help_article_versions (slug, version, snapshot, action)
  select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'find-your-way-around-the-library' on conflict do nothing;
  return true;
end $help127$;
revoke all on function dela_help_127_library_link() from public, anon, authenticated;
select dela_help_127_library_link();
