-- Step 147 (docs/briefs/step-147-community-vault.md; docs/briefs/community-hub-plan.md, "One vault page, two possible
-- sources"): the Member Vault in Community. Two vaults that never mix: one for attorneys, one for freelancers and
-- agencies. A member gets only the vault of the workspace they are in; the Lawfecta Team can look at both.
-- Each vault has a source the Team sets on the admin page "Member Vault", with no release:
--   baseline   an address taken from the Baseline embed code, on a host from the setting community.vault_hosts
--   site_page  a page of the Lawfecta website (for the website plugin that takes Baseline's place later); only a
--              path is kept, the host is always the one of site.url; behind the setting community.vault_site_page
-- Behind the switch community_vault, off, and the new Community (community_hub). With it off nothing changes.
-- Additive: one switch, four settings, one table with two rows, and functions. Nothing is removed or renamed.

insert into feature_switches (key, label, gate) values ('community_vault', 'Member Vault in Community: one vault for attorneys, one for freelancers and agencies (step 147). Needs the new Community (community_hub) on.', 'Stacey''s agent check of step 147, then her word')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('community.vault_hosts', '["baseline.is", "*.baseline.is"]'::jsonb, 'Hosts a Member Vault embed may come from', 'Community', 'hosts', 'C', 'Claude 2026-12-24 (step 147)', 'A list of host names. "*.name" allows every host that ends with ".name". An embed code from any other host is refused. To confirm when Stacey sends the two Baseline embed codes.'),
  ('community.vault_site_page', 'false'::jsonb, 'A Member Vault may show a page of the Lawfecta website (for the website plugin that takes Baseline''s place later)', 'Community', 'on or off', 'C', 'Claude 2026-12-24 (step 147)', 'Off until the website plugin is ready. While off, no vault can be switched to "Lawfecta website page".'),
  ('community.vault_height_px', '900'::jsonb, 'Height of the Member Vault frame on a computer screen', 'Community', 'pixels', 'C', 'Claude 2026-12-24 (step 147)', 'Between 400 and 3000. On a phone the frame is never taller than the screen.'),
  ('community.vault_wait_seconds', '12'::jsonb, 'Seconds the Member Vault waits for its content before it offers "Try again" and "Open in a new tab"', 'Community', 'seconds', 'C', 'Claude 2026-12-24 (step 147)', 'Between 3 and 60.')
on conflict (key) do nothing;

-- One row for each vault. Both sources are kept side by side, so moving a vault from one to the other and back loses
-- nothing. embed_data holds the data- attributes of a script embed (names and plain values only).
create table if not exists community_vaults (
  audience text primary key check (audience in ('attorney', 'freelancer')),
  enabled boolean not null default false,
  source_type text not null default 'baseline' check (source_type in ('baseline', 'site_page')),
  embed_kind text not null default 'frame' check (embed_kind in ('frame', 'script')),
  embed_url text not null default '',
  embed_data jsonb not null default '{}'::jsonb,
  site_path text not null default '',
  updated_by uuid references people(id),
  updated_at timestamptz not null default now()
);
alter table community_vaults enable row level security;
insert into community_vaults (audience) values ('attorney'), ('freelancer') on conflict (audience) do nothing;

create or replace function dela_vault_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_hub_on(p_person) and dela_switch_on('community_vault', p_person)
$$;

-- The host names of the setting, lower case, only entries that look like a host or "*.host"
create or replace function dela_vault_hosts() returns text[] language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(array_agg(lower(btrim(x))), '{}') from jsonb_array_elements_text(
      case when jsonb_typeof(dela_setting('community.vault_hosts')) = 'array' then dela_setting('community.vault_hosts') else '[]'::jsonb end) x
   where lower(btrim(x)) ~ '^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
$$;

create or replace function dela_vault_host_ok(p_host text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(p_host, '') <> '' and exists (select 1 from unnest(dela_vault_hosts()) e
    where e = lower(p_host) or (left(e, 2) = '*.' and right(lower(p_host), length(e) - 1) = substr(e, 2) and length(p_host) > length(e) - 1))
$$;

-- The host of an address that is a plain https address and nothing else: no name or password in front, no port, no
-- space, quote, angle bracket or backslash anywhere. Anything else gives ''.
create or replace function dela_vault_url_host(p_url text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select case when length(coalesce(p_url, '')) between 12 and 600 and p_url ~ '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(/[^[:space:][:cntrl:]"''<>\\`]*)?$'
    then substring(p_url from '^https://([a-z0-9.-]+)') else '' end
$$;

-- For the audit record: the address without what follows "?" or "#", because that part can hold a key
create or replace function dela_vault_url_short(p_url text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select left(split_part(split_part(coalesce(p_url, ''), '?', 1), '#', 1), 200)
$$;

-- A page of the website: a path such as /member-vault-attorneys. Letters, digits, "/", "-", "_", "." and "~" only.
create or replace function dela_vault_path_ok(p_path text) returns boolean language sql immutable set search_path = public, extensions, pg_temp as $$
  select coalesce(p_path, '') ~ '^/[A-Za-z0-9][A-Za-z0-9/_.~-]{0,198}$' and position('//' in p_path) = 0 and position('..' in p_path) = 0
$$;

-- The website's own host, from site.url. '' when that setting is not a plain https address.
create or replace function dela_vault_site_host() returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_vault_url_host(rtrim(dela_setting_text('site.url', ''), '/'))
$$;

create or replace function dela_vault_site_page_on() returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(dela_setting('community.vault_site_page') = 'true'::jsonb, false)
$$;

create or replace function dela_vault_data_ok(p jsonb) returns boolean language sql immutable set search_path = public, extensions, pg_temp as $$
  select jsonb_typeof(coalesce(p, '{}'::jsonb)) = 'object' and (select count(*) from jsonb_object_keys(coalesce(p, '{}'::jsonb))) <= 8
    and not exists (select 1 from jsonb_each(coalesce(p, '{}'::jsonb)) e
      where e.key !~ '^data-[a-z0-9-]{1,40}$' or jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^[A-Za-z0-9_.:/ -]{0,200}$')
$$;

-- What a vault shows right now, or null. The rules are asked again every time, so a host taken off the list or the
-- website setting turned off stops a source at once, without anyone touching the vault.
create or replace function dela_vault_source(v community_vaults) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case
    when v.source_type = 'baseline' and v.embed_url <> '' and dela_vault_host_ok(dela_vault_url_host(v.embed_url)) and dela_vault_data_ok(v.embed_data)
      then jsonb_build_object('type', 'baseline', 'kind', v.embed_kind, 'url', v.embed_url, 'data', case when v.embed_kind = 'script' then v.embed_data else '{}'::jsonb end)
    when v.source_type = 'site_page' and dela_vault_site_page_on() and dela_vault_path_ok(v.site_path) and dela_vault_site_host() <> ''
      then jsonb_build_object('type', 'site_page', 'kind', 'frame', 'url', 'https://' || dela_vault_site_host() || v.site_path, 'data', '{}'::jsonb)
    end
$$;

-- The member's vault. The audience is the workspace the member is in, never a choice of the browser: p_preview is
-- honoured only for the Lawfecta Team, and anyone else who asks for the other vault gets "not found".
-- The Team also sees a source that is not turned on yet, marked live = false, to check it before members do.
create or replace function dela_vault_get(p_person uuid, p_side text, p_preview text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_team boolean; v_aud text := p_side; v_pre text := coalesce(p_preview, ''); v community_vaults; v_src jsonb; v_live boolean; v_show boolean;
begin
  if not dela_vault_on(p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  if p_side not in ('attorney', 'freelancer') or not exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed') then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  v_team := dela_is_staff(p_person);
  if v_pre <> '' and v_pre <> p_side then
    if not v_team or v_pre not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    v_aud := v_pre;
  end if;
  select * into v from community_vaults where audience = v_aud;
  v_src := dela_vault_source(v);
  v_live := coalesce(v.enabled, false) and v_src is not null;
  v_show := v_live or (v_team and v_src is not null);
  return jsonb_build_object('ok', true, 'on', true, 'audience', v_aud, 'team', v_team, 'live', v_live, 'state', case when v_show then 'ready' else 'soon' end,
    'source', case when v_show then v_src end,
    'height_px', least(greatest(dela_int_setting('community.vault_height_px', 900), 400), 3000),
    'wait_seconds', least(greatest(dela_int_setting('community.vault_wait_seconds', 12), 3), 60));
end $$;

-- The admin page "Member Vault": both vaults as they are kept, and the rules a source is held to
create or replace function dela_admin_vaults(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  return jsonb_build_object('ok', true,
    'vaults', (select jsonb_agg(jsonb_build_object('audience', v.audience, 'enabled', v.enabled, 'source_type', v.source_type, 'embed_kind', v.embed_kind, 'embed_url', v.embed_url,
        'embed_host', dela_vault_url_host(v.embed_url), 'embed_host_ok', v.embed_url = '' or dela_vault_host_ok(dela_vault_url_host(v.embed_url)),
        'site_path', v.site_path, 'ready', dela_vault_source(v) is not null, 'shown', v.enabled and dela_vault_source(v) is not null,
        'updated_at', v.updated_at, 'updated_by', (select display_name from people where id = v.updated_by)) order by v.audience)
      from community_vaults v),
    'hosts', to_jsonb(dela_vault_hosts()), 'site_page_on', dela_vault_site_page_on(), 'site_host', dela_vault_site_host(),
    'switch', (select state from feature_switches where key = 'community_vault'), 'hub_switch', (select state from feature_switches where key = 'community_hub'));
end $$;

-- The Team changes one vault. p: audience, and any of: enabled, source_type, embed_url (with embed_kind and
-- embed_data; '' takes the address away), site_path ('' takes it away). The api hands over only the address it took
-- out of the pasted code; this function holds it to the rules again and is the one that decides.
-- Every change is written to the audit record, with the address cut at "?" (what follows can hold a key).
create or replace function dela_admin_vault_save(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v community_vaults; n community_vaults; v_url text; v_path text; v_changed text[] := '{}';
begin
  perform dela_require_staff(p_actor, array['support']);
  select * into v from community_vaults where audience = coalesce(p->>'audience', '') for update;
  if v.audience is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  n := v;
  if p ? 'embed_url' then
    v_url := btrim(coalesce(p->>'embed_url', ''));
    if v_url = '' then
      n.embed_url := ''; n.embed_kind := 'frame'; n.embed_data := '{}'::jsonb;
    else
      if dela_vault_url_host(v_url) = '' then return jsonb_build_object('ok', false, 'reason', 'bad_address'); end if;
      if not dela_vault_host_ok(dela_vault_url_host(v_url)) then return jsonb_build_object('ok', false, 'reason', 'host_not_allowed', 'host', dela_vault_url_host(v_url)); end if;
      n.embed_url := v_url;
      n.embed_kind := case when p->>'embed_kind' = 'script' then 'script' else 'frame' end;
      n.embed_data := case when n.embed_kind = 'script' and jsonb_typeof(p->'embed_data') = 'object' then p->'embed_data' else '{}'::jsonb end;
      if not dela_vault_data_ok(n.embed_data) then return jsonb_build_object('ok', false, 'reason', 'bad_address'); end if;
    end if;
  end if;
  if p ? 'site_path' then
    v_path := btrim(coalesce(p->>'site_path', ''));
    if v_path <> '' and not dela_vault_path_ok(v_path) then return jsonb_build_object('ok', false, 'reason', 'bad_path'); end if;
    n.site_path := v_path;
  end if;
  if p ? 'source_type' then
    if coalesce(p->>'source_type', '') not in ('baseline', 'site_page') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    if p->>'source_type' = 'site_page' and v.source_type <> 'site_page' and not dela_vault_site_page_on() then return jsonb_build_object('ok', false, 'reason', 'site_page_off'); end if;
    n.source_type := p->>'source_type';
  end if;
  if p ? 'enabled' then
    if jsonb_typeof(p->'enabled') <> 'boolean' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    n.enabled := (p->>'enabled')::boolean;
  end if;
  -- A vault that is on always has a source that works: turning one on without it, or taking the source from one
  -- that is on, is refused. The Team turns the vault off first; members then see "coming soon", never a broken frame.
  if n.enabled and dela_vault_source(n) is null then return jsonb_build_object('ok', false, 'reason', 'no_source'); end if;

  if n.enabled is distinct from v.enabled then v_changed := array_append(v_changed, 'enabled'); end if;
  if n.source_type is distinct from v.source_type then v_changed := array_append(v_changed, 'source_type'); end if;
  if n.embed_url is distinct from v.embed_url or n.embed_kind is distinct from v.embed_kind or n.embed_data is distinct from v.embed_data then v_changed := array_append(v_changed, 'embed'); end if;
  if n.site_path is distinct from v.site_path then v_changed := array_append(v_changed, 'site_path'); end if;
  if cardinality(v_changed) = 0 then return jsonb_build_object('ok', true, 'changed', '[]'::jsonb, 'ready', dela_vault_source(v) is not null); end if;

  update community_vaults set enabled = n.enabled, source_type = n.source_type, embed_kind = n.embed_kind, embed_url = n.embed_url, embed_data = n.embed_data, site_path = n.site_path,
    updated_by = p_actor, updated_at = now() where audience = v.audience;
  perform dela_audit('staff', p_actor, 'community_vault_saved', 'community_vault', v.audience, jsonb_build_object('changed', to_jsonb(v_changed),
    'enabled', jsonb_build_object('from', v.enabled, 'to', n.enabled), 'source_type', jsonb_build_object('from', v.source_type, 'to', n.source_type),
    'embed', jsonb_build_object('from', dela_vault_url_short(v.embed_url), 'to', dela_vault_url_short(n.embed_url), 'kind', n.embed_kind),
    'site_path', jsonb_build_object('from', v.site_path, 'to', n.site_path)));
  return jsonb_build_object('ok', true, 'changed', to_jsonb(v_changed), 'ready', dela_vault_source(n) is not null);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_vault_on(uuid)', 'dela_vault_hosts()', 'dela_vault_host_ok(text)', 'dela_vault_url_host(text)', 'dela_vault_url_short(text)', 'dela_vault_path_ok(text)', 'dela_vault_site_host()',
    'dela_vault_site_page_on()', 'dela_vault_data_ok(jsonb)', 'dela_vault_source(community_vaults)', 'dela_vault_get(uuid, text, text)', 'dela_admin_vaults(uuid)', 'dela_admin_vault_save(uuid, jsonb)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
