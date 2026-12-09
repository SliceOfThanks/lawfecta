-- Step 109a: the new Library, navigation and areas (docs/briefs/step-109a-library-areas.md, plan
-- docs/briefs/step-109-library-plan.md, Stacey's handoff docs/reviews/library-2026-12-08/handoff.txt, acceleration mode).
-- Lawfecta's catalog of eight firm areas; a firm turns on the ones it uses (four start on). Each playbook has one primary
-- area, a file may have one. Changing an area is a detail of the record: no new version, one audit line.
-- With the switch library_areas on for the approver, a playbook is approved only with an enabled area (reason needs_area).
-- Additive and safe to run twice: one switch, two tables, new columns, a backfill from the old categories, new functions,
-- and one line added to dela_pb_status by the 0225 pattern (pg_get_functiondef, replace, raise if the text is gone,
-- execute; the pinned search path is kept). With the switch off nothing members see changes.

insert into feature_switches (key, label, gate) values
  ('library_areas', 'The new Library: browse by area and status, one search, Library areas (step 109a)', 'Stacey reviews it on the test site (step 109a)')
on conflict (key) do nothing;

-- ---------- Tables ----------

-- Lawfecta's areas. The key never changes, so names and links stay reliable.
create table if not exists library_area_catalog (
  key text primary key check (key ~ '^[a-z_]{1,40}$'),
  label text not null check (length(label) between 1 and 80),
  description text not null default '',
  examples text not null default '',
  sort int not null,
  default_enabled boolean not null default false
);

-- A firm's choice. A firm with no row for an area uses the catalog's starting state.
create table if not exists library_org_areas (
  org_id uuid not null references organizations(id),
  area_key text not null references library_area_catalog(key),
  enabled boolean not null,
  retired_at timestamptz,
  updated_by uuid references people(id),
  updated_at timestamptz not null default now(),
  primary key (org_id, area_key)
);

alter table library_area_catalog enable row level security;
alter table library_org_areas enable row level security;
revoke all on library_area_catalog from anon, authenticated;
revoke all on library_org_areas from anon, authenticated;

insert into library_area_catalog (key, label, description, examples, sort, default_enabled) values
  ('client_intake', 'Client intake', 'From the first inquiry to a signed client.', 'Inquiry follow-up, initial intake, conflict-screening workflow, consultation scheduling.', 10, true),
  ('matter_management', 'Matter management', 'Running a matter from opening to closing.', 'Open a matter, organize documents, route deadlines for review, close a matter.', 20, true),
  ('billing', 'Billing', 'Time, invoices and getting paid.', 'Time-entry cleanup, invoice preparation, billing review, collections follow-up.', 30, true),
  ('firm_operations', 'Firm operations', 'The everyday running of the office.', 'Shared inbox, vendors, purchasing, administrative routines and recurring office work.', 40, true),
  ('people_training', 'People and training', 'Bringing people in, training them and handing work over.', 'Staff onboarding, training plans, role handoffs and offboarding.', 50, false),
  ('technology_security', 'Technology and security', 'Tools, access and devices, and what to do when something goes wrong.', 'Tool setup, access requests, device onboarding and incident routing.', 60, false),
  ('marketing', 'Marketing and business development', 'Bringing in new work and keeping in touch.', 'Content review, referral follow-up, newsletter production and event preparation.', 70, false),
  ('risk_compliance', 'Risk and compliance', 'Checks that keep the firm within its rules.', 'Internal policy checks, escalation paths and periodic verification routines.', 80, false)
on conflict (key) do nothing;

-- ---------- Columns ----------

alter table playbooks add column if not exists area_key text references library_area_catalog(key);
alter table playbooks add column if not exists area_method text check (area_method in ('manual', 'ai', 'migrated', 'carried'));
alter table playbooks add column if not exists area_from text;
alter table playbooks add column if not exists area_set_at timestamptz;
alter table files add column if not exists area_key text references library_area_catalog(key);
create index if not exists playbooks_area on playbooks (org_id, area_key);

-- ---------- Backfill from the seven old categories ----------

-- Client intake and Client onboarding to Client intake; Matter management, Documents and filing and Closing a matter to
-- Matter management; Billing to Billing; Firm administration to Firm operations. The old name is kept in area_from.
-- Only records never given an area (area_method is null), so a draft an editor cleared is not filled again.
create or replace function dela_lib_area_backfill() returns int language plpgsql as $$
declare n int;
begin
  update playbooks p set area_key = m.area, area_method = 'migrated', area_from = m.label, area_set_at = now()
  from (values ('INT', 'client_intake', 'Client intake'), ('ENG', 'client_intake', 'Client onboarding'),
               ('MAT', 'matter_management', 'Matter management'), ('DOC', 'matter_management', 'Documents and filing'),
               ('CLS', 'matter_management', 'Closing a matter'), ('BIL', 'billing', 'Billing'), ('ADM', 'firm_operations', 'Firm administration'))
    as m(lifecycle, area, label)
  where p.lifecycle = m.lifecycle and p.area_key is null and p.area_method is null;
  get diagnostics n = row_count;
  return n;
end $$;
do $$ begin perform dela_lib_area_backfill(); end $$;

-- ---------- Functions ----------

-- Is this area turned on for the firm? (a row, otherwise the catalog's starting state; no area is never enabled)
create or replace function dela_lib_area_enabled(p_org uuid, p_key text) returns boolean language sql stable as $$
  select coalesce((select coalesce(oa.enabled, c.default_enabled) from library_area_catalog c
    left join library_org_areas oa on oa.org_id = p_org and oa.area_key = c.key where c.key = p_key), false)
$$;

-- A file's area: the newest version in its group that has one, so a new upload keeps the area
create or replace function dela_file_area_of(p_group uuid) returns text language sql stable as $$
  select g.area_key from files g where g.group_id = p_group and g.area_key is not null and g.status <> 'deleted' order by g.version desc limit 1
$$;

-- The side a library belongs to: an agency's Library is reached from the freelancer side, a firm's from the attorney side
create or replace function dela_lib_side_ok(p_side text, p_org uuid) returns boolean language sql stable as $$
  select case when p_side = 'attorney' then not dela_is_agency(p_org) when p_side = 'freelancer' then dela_is_agency(p_org) else false end
$$;

-- The firm's areas for the Library: enabled ones, and ones turned off that records still use. Counts of records only
-- for the Library administrator (the list itself uses the permission-filtered rows). A turned-off area shows to a
-- person only when a record that person may open uses it: held and trashed files count for the administrator alone.
create or replace function dela_lib_areas(p_person uuid, p_side text, p_org uuid) returns jsonb language plpgsql stable as $$
declare v_role text := dela_pb_role(p_person, p_org); v_admin boolean;
begin
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return '[]'::jsonb; end if;
  v_admin := dela_pb_rank(v_role) >= 4;
  return (with a as (
      select c.*, coalesce(oa.enabled, c.default_enabled) as en, oa.retired_at
      from library_area_catalog c left join library_org_areas oa on oa.org_id = p_org and oa.area_key = c.key),
    u as (select area_key as k, count(*) as n from playbooks where org_id = p_org and area_key is not null and status <> 'deleted'
          and (status <> 'trash' or v_admin) group by area_key),
    fu as (select dela_file_area_of(group_id) as k, count(distinct group_id) as n from files where org_id = p_org and is_current
          and (status in ('checking', 'ready') or (v_admin and status in ('held', 'trash'))) group by 1)
    select coalesce(jsonb_agg(jsonb_build_object('key', a.key, 'label', a.label, 'description', a.description, 'examples', a.examples, 'sort', a.sort,
        'enabled', a.en, 'retired', not a.en and a.retired_at is not null)
        || case when v_admin then jsonb_build_object('playbooks', coalesce(u.n, 0), 'files', coalesce(fu.n, 0)) else '{}'::jsonb end order by a.sort), '[]')
    from a left join u on u.k = a.key left join fu on fu.k = a.key
    where a.en or coalesce(u.n, 0) > 0 or coalesce(fu.n, 0) > 0);
end $$;

-- Library settings, "Areas": every area of the catalog with its state for this firm, for the Library administrator only
create or replace function dela_lib_area_catalog(p_person uuid, p_side text, p_org uuid) returns jsonb language plpgsql stable as $$
declare v_role text := dela_pb_role(p_person, p_org);
begin
  if v_role is null or not dela_lib_side_ok(p_side, p_org) or dela_pb_rank(v_role) < 4 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('key', c.key, 'label', c.label, 'description', c.description, 'examples', c.examples, 'sort', c.sort,
      'enabled', dela_lib_area_enabled(p_org, c.key),
      'retired', not dela_lib_area_enabled(p_org, c.key) and exists (select 1 from library_org_areas oa where oa.org_id = p_org and oa.area_key = c.key and oa.retired_at is not null),
      'playbooks', (select count(*) from playbooks p where p.org_id = p_org and p.area_key = c.key and p.status <> 'deleted'),
      'files', (select count(distinct f.group_id) from files f where f.org_id = p_org and f.is_current and f.status in ('checking', 'ready', 'held', 'trash') and dela_file_area_of(f.group_id) = c.key))
    order by c.sort), '[]') from library_area_catalog c);
end $$;

-- Library settings, "Areas": the administrator turns an area on or off. The last enabled area stays on.
create or replace function dela_lib_area_set(p_person uuid, p_side text, p_org uuid, p_key text, p_enabled boolean) returns jsonb language plpgsql as $$
declare v_role text; v_now boolean; v_pb int; v_files int;
begin
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  v_role := dela_pb_role(p_person, p_org);
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 4 then return jsonb_build_object('ok', false, 'reason', 'administrator_only'); end if;
  if p_enabled is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if not exists (select 1 from library_area_catalog where key = p_key) then return jsonb_build_object('ok', false, 'reason', 'bad_area'); end if;
  -- One change at a time per firm decides which area is the last one on
  perform pg_advisory_xact_lock(hashtextextended('library_areas:' || p_org::text, 0));
  v_now := dela_lib_area_enabled(p_org, p_key);
  select count(*) into v_pb from playbooks where org_id = p_org and area_key = p_key and status <> 'deleted';
  select count(distinct group_id) into v_files from files where org_id = p_org and is_current and status in ('checking', 'ready', 'held', 'trash') and dela_file_area_of(group_id) = p_key;
  if v_now = p_enabled then
    return jsonb_build_object('ok', true, 'changed', false, 'key', p_key, 'enabled', p_enabled, 'playbooks', v_pb, 'files', v_files);
  end if;
  if not p_enabled and not exists (select 1 from library_area_catalog c where c.key <> p_key and dela_lib_area_enabled(p_org, c.key)) then
    return jsonb_build_object('ok', false, 'reason', 'last_area');
  end if;
  insert into library_org_areas (org_id, area_key, enabled, retired_at, updated_by, updated_at)
  values (p_org, p_key, p_enabled, case when p_enabled then null else now() end, p_person, now())
  on conflict (org_id, area_key) do update set enabled = excluded.enabled, retired_at = excluded.retired_at, updated_by = excluded.updated_by, updated_at = now();
  perform dela_audit('member', p_person, 'library_area_set', 'organization', p_org::text, jsonb_build_object('area_key', p_key, 'enabled', p_enabled));
  return jsonb_build_object('ok', true, 'changed', true, 'key', p_key, 'enabled', p_enabled, 'playbooks', v_pb, 'files', v_files);
end $$;

-- A playbook's area. Edit access; the area must be enabled; guarded by the playbook's last change time (expected), so a
-- change made from an older page is refused and the saved value comes back. No new version. A choice a person made is
-- never replaced by DELA's suggestion (method ai). An empty key clears the area only on a draft never approved.
create or replace function dela_pb_area_set(p_person uuid, p_side text, p_playbook uuid, p_key text, p_expected timestamptz, p_method text default 'manual')
returns jsonb language plpgsql as $$
declare x playbooks; v_role text; v_old text; v_key text := nullif(btrim(coalesce(p_key, '')), ''); v_method text := coalesce(nullif(p_method, ''), 'manual');
begin
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  if v_method not in ('manual', 'ai', 'carried') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into x from playbooks where id = p_playbook for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if x.status = 'trash' then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  if v_key is not null and not exists (select 1 from library_area_catalog where key = v_key) then return jsonb_build_object('ok', false, 'reason', 'bad_area'); end if;
  -- A carried area (the one chosen on "New playbook") never replaces an area the playbook already has. Checked here, under
  -- the row lock, so a choice made by hand in the same moment is kept.
  if v_method = 'carried' and x.area_key is not null then
    return jsonb_build_object('ok', true, 'changed', false, 'kept', true, 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  -- Saved already (a double click, or the same choice again)
  if x.area_key is not distinct from v_key and (v_method = 'ai' or x.area_method is not distinct from v_method) then
    return jsonb_build_object('ok', true, 'changed', false, 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  if v_method = 'ai' and x.area_method = 'manual' then
    return jsonb_build_object('ok', false, 'reason', 'manual_kept', 'area_key', x.area_key, 'updated_at', x.updated_at);
  end if;
  if (p_expected is null and v_method = 'manual') or (p_expected is not null and p_expected is distinct from x.updated_at) then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  if v_key is null then
    if x.approved_version is not null or x.status not in ('draft', 'in_review') then return jsonb_build_object('ok', false, 'reason', 'needs_area', 'area_key', x.area_key); end if;
  elsif not dela_lib_area_enabled(x.org_id, v_key) then
    return jsonb_build_object('ok', false, 'reason', 'area_not_enabled', 'area_key', x.area_key);
  end if;
  v_old := x.area_key;
  -- clock_timestamp: two changes in one transaction still get different change times
  update playbooks set area_key = v_key, area_method = v_method, area_set_at = clock_timestamp(), updated_at = clock_timestamp() where id = x.id returning * into x;
  perform dela_pb_log(x.id, p_person, 'area_set', x.current_version, jsonb_build_object('from', v_old, 'to', v_key, 'method', v_method));
  perform dela_audit('member', p_person, 'playbook_area_set', 'playbook', x.id::text, jsonb_build_object('from', v_old, 'to', v_key, 'method', v_method));
  return jsonb_build_object('ok', true, 'changed', true, 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
end $$;

-- A file's area (optional). The same access as rename and move: a member of the firm the file belongs to. Every
-- version of the file carries it; an empty key clears it.
create or replace function dela_file_area_set(p_person uuid, p_side text, p_file uuid, p_key text) returns jsonb language plpgsql as $$
declare f files; v_org uuid := dela_side_org(p_person, p_side); v_key text := nullif(btrim(coalesce(p_key, '')), ''); v_old text;
begin
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  if v_org is null or not dela_file_member(p_person, p_side, v_org) then return jsonb_build_object('ok', false, 'reason', 'no_side'); end if;
  select * into f from files where id = p_file and org_id = v_org and status <> 'deleted' for update;
  if f.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_key is not null and not exists (select 1 from library_area_catalog where key = v_key) then return jsonb_build_object('ok', false, 'reason', 'bad_area'); end if;
  v_old := dela_file_area_of(f.group_id);
  if v_old is not distinct from v_key and not exists (select 1 from files where group_id = f.group_id and status <> 'deleted' and area_key is distinct from v_key) then
    return jsonb_build_object('ok', true, 'changed', false, 'area_key', v_key);
  end if;
  if v_key is not null and not dela_lib_area_enabled(v_org, v_key) then return jsonb_build_object('ok', false, 'reason', 'area_not_enabled', 'area_key', v_old); end if;
  update files set area_key = v_key, updated_at = now() where group_id = f.group_id and status <> 'deleted';
  perform dela_audit('member', p_person, 'file_area_set', 'file', f.id::text, jsonb_build_object('from', v_old, 'to', v_key));
  return jsonb_build_object('ok', true, 'changed', true, 'area_key', v_key);
end $$;

-- Each playbook's area for the Library list: the same rows dela_pb_list returns to this person
create or replace function dela_pb_area_rows(p_person uuid, p_org uuid) returns jsonb language plpgsql stable as $$
declare v_role text := dela_pb_role(p_person, p_org);
begin
  if v_role is null then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'area_key', p.area_key, 'area_method', p.area_method, 'area_from', p.area_from)), '[]')
    from playbooks p where p.org_id = p_org and p.status <> 'deleted' and (p.status <> 'trash' or dela_pb_rank(v_role) >= 4));
end $$;

-- Each file's area for the Files list (the newest version in the file's group that has one, so a new upload keeps it)
create or replace function dela_file_areas(p_person uuid, p_side text) returns jsonb language plpgsql stable as $$
declare v_org uuid := dela_side_org(p_person, p_side);
begin
  if v_org is null or not dela_file_member(p_person, p_side, v_org) then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'area_key', dela_file_area_of(f.group_id))), '[]')
    from files f where f.org_id = v_org and f.status <> 'deleted');
end $$;

-- ---------- Approval needs an enabled area (switch on for the approver) ----------
do $mig$
declare v_src text; v_new text;
  v_find text := '    if x.status not in (''draft'', ''in_review'') then return jsonb_build_object(''ok'', true, ''duplicate'', true); end if;';
begin
  v_src := pg_get_functiondef('dela_pb_status(uuid,uuid,text)'::regprocedure);
  if position('needs_area' in v_src) > 0 then return; end if; -- already applied
  v_new := replace(v_src, v_find, v_find || '
    -- Step 109a: an approved playbook has an enabled area (the switch library_areas on for the approver)
    if dela_switch_on(''library_areas'', p_person) and not dela_lib_area_enabled(x.org_id, x.area_key) then
      return jsonb_build_object(''ok'', false, ''reason'', ''needs_area'', ''area_key'', x.area_key);
    end if;');
  if v_new = v_src then raise exception 'dela_pb_status changed; update 0232'; end if;
  execute v_new;
end $mig$;

-- ---------- Grants ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('dela_lib_area_backfill', 'dela_lib_area_enabled', 'dela_file_area_of', 'dela_lib_side_ok', 'dela_lib_areas',
             'dela_lib_area_catalog', 'dela_lib_area_set', 'dela_pb_area_set', 'dela_file_area_set', 'dela_pb_area_rows', 'dela_file_areas', 'dela_pb_status') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
