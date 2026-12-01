-- The Tech catalog follows a Google Sheet (brief docs/briefs/catalog-sheet.md, acceleration mode).
-- The Lawfecta Team keeps the catalog in a Google Sheet. Its "Tools" tab is published to the web as CSV and the owner
-- saves that link on the Tech catalog page. DELA reads it every catalog.sheet_sync_minutes and on "Read the sheet now",
-- through the same checks (lib/catalog/csv.ts readCatalog) and the same preview and confirm as an uploaded file
-- (dela_catalog_preview, dela_catalog_confirm): every change is a new catalog version named "Google Sheet", with its
-- audit line. A sheet with problems changes nothing; a read that removes more than catalog.sheet_max_removals tools
-- waits for "Confirm and replace the catalog".
-- Members' tools that are not in the catalog become suggestions (no member or firm name, only a count), listed on the
-- Tech catalog page and sent to the sheet's "Suggested by members" tab through an Apps Script.
-- Additive: settings, two tables, new functions. No existing function changes.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('catalog.sheet_csv_url', '""'::jsonb, 'Published CSV link of the Tech catalog Google Sheet''s "Tools" tab (empty: DELA does not read a sheet)', 'Tech catalog', '', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)',
    'Saved by the owner on the Tech catalog page. Only a docs.google.com spreadsheet link published as CSV is accepted. Not a secret: the catalog is public product information.'),
  ('catalog.sheet_sync_minutes', '60'::jsonb, 'How often DELA reads the Tech catalog Google Sheet', 'Tech catalog', 'minutes', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)', '"Read the sheet now" on the Tech catalog page reads it at once.'),
  ('catalog.sheet_max_removals', '3'::jsonb, 'Most tools one read of the Google Sheet may remove before it waits for the Team to confirm', 'Tech catalog', 'tools', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)',
    'A deleted row or a sorting mistake in the sheet never empties the catalog: a read that removes more waits for "Confirm and replace the catalog".'),
  ('catalog.sheet_script_url', '""'::jsonb, 'Web address of the Apps Script that writes members'' suggested tools on the sheet''s "Suggested by members" tab (empty: not sent)', 'Tech catalog', '', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)',
    'Only a script.google.com web app address is accepted. The suggestions are also listed on the Tech catalog page.'),
  ('catalog.sheet_max_kb', '1024'::jsonb, 'Largest Tech catalog sheet DELA reads', 'Tech catalog', 'KB', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)', 'The same as the largest CSV upload. A larger sheet is not read and nothing changes.'),
  ('catalog.sheet_fetch_seconds', '20'::jsonb, 'Longest DELA waits for Google to send the Tech catalog sheet', 'Tech catalog', 'seconds', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)', ''),
  ('catalog.suggest_batch', '50'::jsonb, 'Most suggested tools DELA sends to the sheet in one go', 'Tech catalog', 'suggestions', 'R', 'Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode)', 'The rest go with the next read.')
on conflict (key) do nothing;

-- The last read of the sheet (one row). Not history: every change is a catalog version and an audit line.
create table if not exists catalog_sheet_state (
  id boolean primary key default true check (id),
  -- The catalog versions a read makes are recorded as made by the person who saved the link
  saved_by uuid references people(id),
  saved_at timestamptz,
  read_at timestamptz,
  result text not null default '' check (result in ('', 'no_change', 'updated', 'waiting', 'cancelled', 'problems', 'unreachable')),
  detail jsonb not null default '{}',
  sheet_sha text not null default '',
  version_id uuid references tech_catalog_versions(id),
  waiting_version uuid references tech_catalog_versions(id),
  -- The Team is told once per distinct problem, until a read works again
  notice_key text not null default '',
  suggest_at timestamptz,
  suggest_result text not null default '',
  suggest_detail jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table catalog_sheet_state enable row level security;
revoke all on catalog_sheet_state from anon, authenticated;
insert into catalog_sheet_state (id) values (true) on conflict (id) do nothing;

-- Tools members added that are not in the catalog. Keyed by the name's letters and digits ("Practice Panther" and
-- "practicepanther" are one). No member, person or firm is kept here: only how many firms use it.
create table if not exists catalog_suggestions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (length(key) between 1 and 80),
  name text not null check (length(name) between 1 and 60),
  website text not null default '',
  help_url text not null default '',
  firms int not null default 0 check (firms >= 0),
  first_seen timestamptz not null,
  last_seen timestamptz not null,
  looks_like text not null default '',
  state text not null default 'open' check (state in ('open', 'in_catalog', 'gone')),
  sent_sig text not null default '',
  sent_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table catalog_suggestions enable row level security;
revoke all on catalog_suggestions from anon, authenticated;

-- A tool name's letters and digits, lower case; a web address's host without "www."
create or replace function dela_tool_key(p text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select left(regexp_replace(lower(coalesce(p, '')), '[^[:alnum:]]', '', 'g'), 80)
$$;
create or replace function dela_tool_host(p text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select regexp_replace(lower(coalesce(substring(coalesce(p, '') from '^[A-Za-z]+://([^/:?#]+)'), '')), '^www[.]', '')
$$;

-- For the api: the saved links and the last read
create or replace function dela_catalog_sheet_get() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select to_jsonb(s) || jsonb_build_object('url', dela_setting_text('catalog.sheet_csv_url', ''), 'script_url', dela_setting_text('catalog.sheet_script_url', ''))
  from catalog_sheet_state s where s.id
$$;

-- The owner saves one of the two links (the api checks its form first). Saved like any setting, with its history.
create or replace function dela_catalog_sheet_save(p_actor uuid, p_key text, p_url text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r jsonb;
begin
  perform dela_require_staff(p_actor, '{}');
  if p_key not in ('catalog.sheet_csv_url', 'catalog.sheet_script_url') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if dela_setting_text(p_key, '') = coalesce(p_url, '') then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  r := dela_admin_set_setting(p_actor, p_key, to_jsonb(coalesce(p_url, '')), 'C',
    case when p_key = 'catalog.sheet_csv_url' then 'Google Sheet link saved on the Tech catalog page' else 'Apps Script web address saved on the Tech catalog page' end);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if p_key = 'catalog.sheet_csv_url' then
    -- A new link is read in full at the next read; the person who saved it is named on the versions it makes
    update catalog_sheet_state set saved_by = p_actor, saved_at = now(), sheet_sha = '', notice_key = '', updated_at = now() where id;
  else
    -- Every suggestion goes to the new script
    update catalog_suggestions set sent_sig = '' where sent_sig <> '';
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- A read that could not be used: problems in the sheet, or a link that did not answer. Nothing changes. Returns
-- notify = true the first time this problem is seen, so the Team gets one notice, not one every hour.
create or replace function dela_catalog_sheet_fail(p_actor uuid, p_result text, p_detail jsonb, p_key text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare st catalog_sheet_state; v_new boolean;
begin
  if p_actor is not null then perform dela_require_staff(p_actor, array['support']); end if;
  if p_result not in ('problems', 'unreachable') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into st from catalog_sheet_state where id for update;
  v_new := st.notice_key is distinct from left(coalesce(p_key, ''), 200);
  update catalog_sheet_state set read_at = now(), result = p_result, detail = coalesce(p_detail, '{}'), notice_key = left(coalesce(p_key, ''), 200), updated_at = now() where id;
  if v_new then
    perform dela_audit(case when p_actor is null then 'system' else 'staff' end, p_actor, 'catalog_sheet_not_read', 'tech_catalog', 'Google Sheet',
      jsonb_build_object('result', p_result, 'detail', coalesce(p_detail, '{}')));
  end if;
  return jsonb_build_object('ok', true, 'notify', v_new);
end $$;

-- One notice to the owners and the support team, kept once per key
create or replace function dela_catalog_sheet_notice(p_key text, p_title text, p_body text) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare o uuid;
begin
  for o in select distinct person_id from staff_roles where revoked_at is null and role in ('owner', 'support') loop
    perform dela_notify(jsonb_build_object('person_id', o, 'kind', 'catalog_sheet', 'in_app', true, 'email', true,
      'title', left(p_title, 200), 'body', left(p_body, 2000), 'link', '/dela-admin?tab=catalog', 'dedupe_key', 'catsheet:' || md5(coalesce(p_key, '')) || ':' || o));
  end loop;
end $$;

-- A read that passed the checks. The same preview and confirm as an uploaded file, made in the name of the person
-- who saved the link (or who clicked "Read the sheet now"). p_actor is null when the hourly job reads.
create or replace function dela_catalog_sheet_apply(p_actor uuid, p_sha text, p_rows jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare st catalog_sheet_state; v_actor uuid; v_active uuid; v_active_sha text; r jsonb; v_ver uuid; v_detail jsonb; v_cats jsonb;
  v_added int; v_changed int; v_removed int; v_rows int := jsonb_array_length(coalesce(p_rows, '[]'));
begin
  if p_actor is not null then perform dela_require_staff(p_actor, array['support']); end if;
  select * into st from catalog_sheet_state where id for update;
  -- Every version a read makes is in the name of the person who saved the link, so a waiting read is one version
  v_actor := coalesce(st.saved_by, p_actor);
  if v_actor is null then return jsonb_build_object('ok', false, 'reason', 'no_saved_by'); end if;
  if not exists (select 1 from staff_roles where person_id = v_actor and revoked_at is null and role in ('owner', 'support')) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  select id, sha256 into v_active, v_active_sha from tech_catalog_versions where state = 'active';

  -- The same sheet as the catalog in use: nothing to do (an hourly read of an unchanged sheet makes no version)
  if v_active is not null and (v_active_sha = p_sha or (st.sheet_sha = p_sha and st.version_id = v_active and st.result in ('no_change', 'updated'))) then
    if st.waiting_version is not null then update tech_catalog_versions set state = 'discarded' where id = st.waiting_version and state = 'preview'; end if;
    update catalog_sheet_state set read_at = now(), result = 'no_change', detail = jsonb_build_object('rows', v_rows), sheet_sha = p_sha, version_id = v_active,
      waiting_version = null, notice_key = '', updated_at = now() where id;
    return jsonb_build_object('ok', true, 'outcome', 'no_change', 'rows', v_rows);
  end if;
  -- The Team cancelled this very sheet: it stays cancelled until the sheet changes
  if st.result = 'cancelled' and st.sheet_sha = p_sha then
    update catalog_sheet_state set read_at = now(), updated_at = now() where id;
    return jsonb_build_object('ok', true, 'outcome', 'cancelled', 'rows', v_rows);
  end if;

  r := dela_catalog_preview(v_actor, 'Google Sheet', p_sha, p_rows);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  v_ver := (r->>'version_id')::uuid;
  v_added := (r->>'added')::int; v_changed := (r->>'changed')::int; v_removed := (r->>'removed')::int;
  -- A category not used in the catalog before is accepted, and said
  select coalesce(jsonb_agg(distinct n.category order by n.category), '[]') into v_cats from tech_catalog_tools n
    where n.version_id = v_ver and v_active is not null and not exists (select 1 from tech_catalog_tools o where o.version_id = v_active and o.category = n.category);
  v_detail := jsonb_build_object('rows', v_rows, 'added', v_added, 'changed', v_changed, 'removed', v_removed, 'first', v_active is null,
    'added_names', r->'added_names', 'removed_names', r->'removed_names', 'new_categories', v_cats, 'version_id', v_ver,
    -- Each changed tool with the new value of each changed column
    'changed_tools', (select coalesce(jsonb_agg(jsonb_build_object('name', n.name, 'fields',
        (select coalesce(jsonb_object_agg(k, n.data->k), '{}') from jsonb_object_keys(n.data) k where n.data->k is distinct from o.data->k)) order by n.name), '[]')
      from tech_catalog_tools n join tech_catalog_tools o on o.tool_id = n.tool_id and o.version_id = v_active where n.version_id = v_ver and o.data <> n.data));

  if v_added + v_changed + v_removed = 0 and v_active is not null then
    update tech_catalog_versions set state = 'discarded' where id in (v_ver, st.waiting_version) and state = 'preview';
    update catalog_sheet_state set read_at = now(), result = 'no_change', detail = jsonb_build_object('rows', v_rows), sheet_sha = p_sha, version_id = v_active,
      waiting_version = null, notice_key = '', updated_at = now() where id;
    return jsonb_build_object('ok', true, 'outcome', 'no_change', 'rows', v_rows);
  end if;

  if v_active is not null and v_removed > dela_int_setting('catalog.sheet_max_removals', 3) then
    if st.waiting_version is not null and st.waiting_version <> v_ver then update tech_catalog_versions set state = 'discarded' where id = st.waiting_version and state = 'preview'; end if;
    update catalog_sheet_state set read_at = now(), result = 'waiting', detail = v_detail, sheet_sha = p_sha, waiting_version = v_ver, notice_key = 'wait:' || v_ver, updated_at = now() where id;
    if st.waiting_version is distinct from v_ver then
      perform dela_audit(case when p_actor is null then 'system' else 'staff' end, p_actor, 'catalog_sheet_waiting', 'tech_catalog', v_ver::text,
        jsonb_build_object('source', 'Google Sheet', 'rows', v_rows, 'added', v_added, 'changed', v_changed, 'removed', v_removed));
    end if;
    return jsonb_build_object('ok', true, 'outcome', 'waiting', 'notify', st.waiting_version is distinct from v_ver, 'detail', v_detail);
  end if;

  r := dela_catalog_confirm(v_actor, v_ver);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  update catalog_sheet_state set read_at = now(), result = 'updated', detail = v_detail, sheet_sha = p_sha, version_id = v_ver, waiting_version = null, notice_key = '', updated_at = now() where id;
  perform dela_audit(case when p_actor is null then 'system' else 'staff' end, p_actor, 'catalog_sheet_read', 'tech_catalog', v_ver::text,
    jsonb_build_object('source', 'Google Sheet', 'url', dela_setting_text('catalog.sheet_csv_url', ''), 'rows', v_rows, 'added', v_added, 'changed', v_changed, 'removed', v_removed, 'new_categories', v_cats));
  return jsonb_build_object('ok', true, 'outcome', 'updated', 'detail', v_detail);
end $$;

-- "Confirm and replace the catalog" on a read that waits: checked again now (it must still be the waiting one)
create or replace function dela_catalog_sheet_confirm(p_actor uuid, p_version uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare st catalog_sheet_state; r jsonb;
begin
  perform dela_require_staff(p_actor, array['support']);
  select * into st from catalog_sheet_state where id for update;
  if st.version_id = p_version and st.waiting_version is null and st.result = 'updated' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  if st.waiting_version is distinct from p_version then return jsonb_build_object('ok', false, 'reason', 'not_waiting'); end if;
  r := dela_catalog_confirm(p_actor, p_version);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  update catalog_sheet_state set result = 'updated', version_id = p_version, waiting_version = null, notice_key = '', updated_at = now() where id;
  perform dela_audit('staff', p_actor, 'catalog_sheet_confirmed', 'tech_catalog', p_version::text, jsonb_build_object('source', 'Google Sheet', 'removed', st.detail->'removed_names'));
  return jsonb_build_object('ok', true);
end $$;

-- "Cancel": the catalog stays as it was until the sheet changes
create or replace function dela_catalog_sheet_cancel(p_actor uuid, p_version uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare st catalog_sheet_state;
begin
  perform dela_require_staff(p_actor, array['support']);
  select * into st from catalog_sheet_state where id for update;
  if st.result = 'cancelled' and st.waiting_version is null then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  if st.waiting_version is distinct from p_version then return jsonb_build_object('ok', false, 'reason', 'not_waiting'); end if;
  update tech_catalog_versions set state = 'discarded' where id = p_version and state = 'preview';
  update catalog_sheet_state set result = 'cancelled', waiting_version = null, updated_at = now() where id;
  perform dela_audit('staff', p_actor, 'catalog_sheet_cancelled', 'tech_catalog', p_version::text, jsonb_build_object('source', 'Google Sheet', 'removed', st.detail->'removed_names'));
  return jsonb_build_object('ok', true);
end $$;

-- "Download the current catalog": the tools of the version in use, as they were read
create or replace function dela_catalog_export(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  return jsonb_build_object('ok', true, 'tools', (select coalesce(jsonb_agg(t.data order by t.category, t.name), '[]')
    from tech_catalog_tools t join tech_catalog_versions v on v.id = t.version_id where v.state = 'active'));
end $$;

-- Members' tools that are not in the catalog, worked out again from firm_tools. A tool is in the catalog when its name
-- (letters and digits) or its website's host is a catalog tool's. "Looks like" flags a likely duplicate: one name starts
-- with the other, the name is a catalog tool's vendor, or the website is on the same domain.
create or replace function dela_catalog_suggestions_refresh() returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_active uuid; n_open int;
begin
  select id into v_active from tech_catalog_versions where state = 'active';
  create temporary table if not exists pg_temp.catsug (k text, name text, url text, help text, firms int, first_seen timestamptz, last_seen timestamptz, in_cat boolean, looks text) on commit drop;
  delete from pg_temp.catsug;
  insert into pg_temp.catsug
  with cat as (
    select t.name, dela_tool_key(t.name) k, dela_tool_host(t.data->>'website') host, dela_tool_key(t.data->>'vendor') vk from tech_catalog_tools t where t.version_id = v_active
  ), agg as (
    select dela_tool_key(f.name) k, mode() within group (order by f.name) as name,
      coalesce(mode() within group (order by f.url) filter (where f.url <> ''), '') url,
      coalesce(mode() within group (order by f.help_url) filter (where f.help_url <> ''), '') help,
      count(distinct f.org_id)::int firms, min(f.created_at) first_seen, max(f.created_at) last_seen
    from firm_tools f where f.status = 'active' and dela_tool_key(f.name) <> '' group by 1
  )
  select a.k, a.name, a.url,
    coalesce((select h.help_url from tool_help_sources h where lower(h.name) = lower(a.name) and h.state = 'confirmed' limit 1), a.help),
    a.firms, a.first_seen, a.last_seen,
    exists (select 1 from cat c where c.k = a.k or (dela_tool_host(a.url) <> '' and c.host = dela_tool_host(a.url))),
    coalesce((select c.name from cat c where (length(a.k) >= 4 and length(c.k) >= 4 and (c.k like a.k || '%' or a.k like c.k || '%'))
        or (c.vk <> '' and c.vk = a.k)
        or (dela_tool_host(a.url) <> '' and substring(c.host from '([^.]+[.][^.]+)$') = substring(dela_tool_host(a.url) from '([^.]+[.][^.]+)$'))
      order by c.name limit 1), '')
  from agg a;
  insert into catalog_suggestions (key, name, website, help_url, firms, first_seen, last_seen, looks_like, state)
    select k, left(name, 60), left(url, 500), left(help, 500), firms, first_seen, last_seen, looks, 'open' from pg_temp.catsug where not in_cat
  on conflict (key) do update set name = excluded.name, website = excluded.website, help_url = excluded.help_url, firms = excluded.firms,
    first_seen = least(catalog_suggestions.first_seen, excluded.first_seen), last_seen = excluded.last_seen, looks_like = excluded.looks_like, state = 'open', updated_at = now()
  where (catalog_suggestions.name, catalog_suggestions.website, catalog_suggestions.help_url, catalog_suggestions.firms, catalog_suggestions.last_seen, catalog_suggestions.looks_like, catalog_suggestions.state)
    is distinct from (excluded.name, excluded.website, excluded.help_url, excluded.firms, excluded.last_seen, excluded.looks_like, 'open');
  -- No longer suggested: now in the catalog, or no firm has it any more
  update catalog_suggestions s set state = case when exists (select 1 from pg_temp.catsug c where c.k = s.key and c.in_cat) then 'in_catalog' else 'gone' end,
    firms = coalesce((select c.firms from pg_temp.catsug c where c.k = s.key), 0), updated_at = now()
  where s.state = 'open' and not exists (select 1 from pg_temp.catsug c where c.k = s.key and not c.in_cat);
  select count(*) into n_open from catalog_suggestions where state = 'open';
  return jsonb_build_object('ok', true, 'open', n_open);
end $$;

-- The fingerprint of what the sheet shows for a suggestion: sent again when it changes
create or replace function dela_catalog_suggestion_sig(s catalog_suggestions) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select md5(concat_ws('|', s.name, s.website, s.help_url, s.firms, s.first_seen::date, s.last_seen::date, s.looks_like, s.state))
$$;

-- New or changed suggestions for the sheet (no member, person or firm)
create or replace function dela_catalog_suggestions_pending(p_limit int) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(x order by x->>'first_seen'), '[]') from (
    select jsonb_build_object('id', s.id, 'name', s.name, 'website', s.website, 'help_link', s.help_url, 'firms', s.firms,
      'first_seen', to_char(s.first_seen at time zone dela_tz(), 'YYYY-MM-DD'), 'last_seen', to_char(s.last_seen at time zone dela_tz(), 'YYYY-MM-DD'),
      'looks_like', s.looks_like, 'state', s.state, 'sig', dela_catalog_suggestion_sig(s)) x
    from catalog_suggestions s where s.sent_sig <> dela_catalog_suggestion_sig(s) and (s.state = 'open' or s.sent_sig <> '')
    order by s.first_seen limit greatest(coalesce(p_limit, 50), 1)) q
$$;

-- The script took them: marked with the fingerprint that was sent (a later change is sent again)
create or replace function dela_catalog_suggestions_sent(p_items jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  update catalog_suggestions s set sent_sig = i->>'sig', sent_at = now()
  from jsonb_array_elements(coalesce(p_items, '[]')) i where s.id = (i->>'id')::uuid;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'sent', n);
end $$;

-- What happened the last time DELA tried to send suggestions
create or replace function dela_catalog_suggest_status(p_result text, p_detail jsonb) returns void language sql set search_path = public, extensions, pg_temp as $$
  update catalog_sheet_state set suggest_at = now(), suggest_result = left(coalesce(p_result, ''), 40), suggest_detail = coalesce(p_detail, '{}'), updated_at = now() where id
$$;

-- The admin card: the links, the last read, and the open suggestions
create or replace function dela_admin_catalog_sheet(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare st catalog_sheet_state;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  select * into st from catalog_sheet_state where id;
  return jsonb_build_object('ok', true,
    'url', dela_setting_text('catalog.sheet_csv_url', ''), 'script_url', dela_setting_text('catalog.sheet_script_url', ''),
    'sync_minutes', dela_int_setting('catalog.sheet_sync_minutes', 60), 'max_removals', dela_int_setting('catalog.sheet_max_removals', 3),
    'saved_by', (select display_name from people where id = st.saved_by), 'saved_at', st.saved_at,
    'read_at', st.read_at, 'result', st.result, 'detail', st.detail, 'waiting_version', st.waiting_version,
    'suggest_at', st.suggest_at, 'suggest_result', st.suggest_result, 'suggest_detail', st.suggest_detail,
    'suggestions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'website', s.website, 'help_url', s.help_url, 'firms', s.firms,
        'first_seen', s.first_seen, 'last_seen', s.last_seen, 'looks_like', s.looks_like, 'sent', s.sent_sig = dela_catalog_suggestion_sig(s)) order by s.firms desc, lower(s.name)), '[]')
      from catalog_suggestions s where s.state = 'open'));
end $$;

-- The hourly read joins the worker's minute: one job per period of catalog.sheet_sync_minutes, while a link is saved
create or replace function dela_maybe_queue_catalog_sheet() returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_min int := greatest(dela_int_setting('catalog.sheet_sync_minutes', 60), 5);
begin
  if dela_setting_text('catalog.sheet_csv_url', '') = '' and dela_setting_text('catalog.sheet_script_url', '') = '' then return; end if;
  perform dela_job_enqueue('catalog_sheet_sync', '{}', now(), 'catalog_sheet:' || floor(extract(epoch from now()) / (v_min * 60))::bigint);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'dela_catalog_sheet%' or p.proname like 'dela_catalog_suggest%' or p.proname in ('dela_catalog_export', 'dela_admin_catalog_sheet', 'dela_maybe_queue_catalog_sheet', 'dela_tool_key', 'dela_tool_host')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
