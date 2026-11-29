-- Step 96b: the guided path for a new attorney (docs/briefs/step-96b-attorney-path.md; plan docs/briefs/step-96-fast-onboarding.md).
-- Five screens: the firm, the practice, the tools the firm runs on, one task off the desk, and the first document.
-- It rides on the switch of step 96a (guided_onboarding, through dela_start_on), so it reaches the Lawfecta Team and
-- the listed test accounts while that switch is at "staff", and nobody else.
-- Also here:
--   * the firm's tools, picked from the Tech catalog or pasted as a website (kept for release 96b-2, which reads their
--     help pages; nothing is fetched here);
--   * one source for firm facts: the practice areas and states on the attorney's profile are the ones in the firm
--     profile for documents;
--   * a gig saved before the license check waits "ready to go live" and goes live by itself once the license is verified.
-- Additive: new columns, tables, functions and triggers. dela_start_get, dela_start_set and dela_admin_start_funnel keep
-- their signatures and every field they returned; they gain the attorney side and new fields.

alter table start_progress add column if not exists doc_id uuid references playbooks(id);
alter table start_progress add column if not exists doc_drafts int not null default 0;
alter table start_progress add column if not exists first_value_at timestamptz;

-- ---------- The tools a firm runs on ----------
create table if not exists firm_tools (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  name text not null check (length(name) between 1 and 60),
  url text not null default '' check (url = '' or url like 'https://%'),
  source text not null check (source in ('catalog', 'pasted')),
  status text not null default 'active' check (status in ('active', 'removed')),
  -- For release 96b-2 (DELA reads the tool's public help pages and keeps a short note): empty until then
  help_url text not null default '',
  read_state text not null default 'not_read' check (read_state in ('not_read', 'reading', 'done', 'needs_you')),
  learned jsonb,
  added_by uuid references people(id),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index if not exists firm_tools_one_active on firm_tools (org_id, lower(name)) where status = 'active';
alter table firm_tools enable row level security;
revoke all on firm_tools from anon, authenticated;

create or replace function dela_firm_tools_list(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'url', t.url, 'source', t.source, 'read_state', t.read_state) order by lower(t.name)), '[]')
  from firm_tools t where t.org_id = dela_side_org(p_person, 'attorney') and t.status = 'active'
$$;
revoke all on function dela_firm_tools_list(uuid) from public, anon, authenticated;

-- The whole list the attorney chose, sent at once (a second send of the same list changes nothing). The api has
-- cleaned it: catalog names in the catalog's spelling, a pasted tool with a checked https address.
create or replace function dela_firm_tools_set(p_person uuid, p_tools jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); t jsonb; v_names text[] := '{}'; v_added int := 0; v_removed int := 0; n int;
begin
  if not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if jsonb_typeof(p_tools) <> 'array' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtextextended('firmtools:' || v_org::text, 0));
  for t in select x from jsonb_array_elements(p_tools) x loop
    if coalesce(btrim(t->>'name'), '') = '' or t->>'source' not in ('catalog', 'pasted') then continue; end if;
    if t->>'source' = 'pasted' and coalesce(t->>'url', '') not like 'https://%' then return jsonb_build_object('ok', false, 'reason', 'https_only', 'name', t->>'name'); end if;
    v_names := v_names || lower(btrim(t->>'name'));
    insert into firm_tools (org_id, name, url, source, added_by)
    values (v_org, left(btrim(t->>'name'), 60), case when t->>'source' = 'pasted' then left(t->>'url', 500) else '' end, t->>'source', p_person)
    on conflict (org_id, lower(name)) where status = 'active' do nothing;
    get diagnostics n = row_count;
    v_added := v_added + n;
  end loop;
  update firm_tools set status = 'removed', removed_at = now() where org_id = v_org and status = 'active' and not (lower(name) = any (v_names));
  get diagnostics v_removed = row_count;
  if v_added + v_removed > 0 then
    perform dela_audit('member', p_person, 'firm_tools_saved', 'organization', v_org::text, jsonb_build_object('added', v_added, 'removed', v_removed));
  end if;
  return jsonb_build_object('ok', true, 'added', v_added, 'removed', v_removed, 'tools', dela_firm_tools_list(p_person));
end $$;
revoke all on function dela_firm_tools_set(uuid, jsonb) from public, anon, authenticated;

-- ---------- The path for both sides ----------
create or replace function dela_start_get(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r start_progress; v_on boolean := p_side in ('freelancer', 'attorney') and dela_start_on(p_person) and dela_switch_on('profiles', p_person);
  v_free int := dela_int_setting('onboarding.free_drafts', 1);
begin
  select * into r from start_progress where person_id = p_person and side = p_side;
  return jsonb_build_object('ok', true, 'on', v_on, 'side', p_side, 'steps', 5, 'step', coalesce(r.step, 1), 'max_step', coalesce(r.max_step, 1),
    'started', r.person_id is not null, 'done', r.done_at is not null, 'dismissed', r.dismissed_at is not null, 'draft', r.draft,
    'free_drafts_left', greatest(v_free - coalesce(r.drafts, 0), 0),
    'skipped', coalesce(r.draft->'skipped', '[]'),
    'doc', case when p_side = 'attorney' and r.doc_id is not null then (select jsonb_build_object('id', pb.id, 'title', pb.title, 'status', pb.status, 'doc_type', pb.doc_type)
      from playbooks pb where pb.id = r.doc_id and pb.status not in ('trash', 'deleted')) end,
    'free_docs_left', case when p_side = 'attorney' then greatest(v_free - coalesce(r.doc_drafts, 0), 0) end,
    'tools', case when p_side = 'attorney' and v_on then dela_firm_tools_list(p_person) end);
end $$;
revoke all on function dela_start_get(uuid, text) from public, anon, authenticated;

-- One call for every change on the path. New for attorneys: the firm size chosen (kept until the firm profile for
-- documents is saved), a screen skipped (Home names it later) or done after all, and the first document.
create or replace function dela_start_set(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_step int := case when (p->>'step') ~ '^[0-9]+$' then least(greatest((p->>'step')::int, 1), 5) end;
  v_skip int := case when (p->>'skip') ~ '^[2-4]$' then (p->>'skip')::int end;
  v_unskip int := case when (p->>'unskip') ~ '^[2-4]$' then (p->>'unskip')::int end;
  v_doc uuid := case when coalesce(p->>'doc_id', '') ~ '^[0-9a-f-]{36}$' then (p->>'doc_id')::uuid end;
  v_size text := case when p->>'size' in ('solo', '2-5', '6-20', '21+') then p->>'size' end;
  r start_progress; v_sk jsonb;
begin
  if p_side not in ('freelancer', 'attorney') or not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  if p_side = 'freelancer' and (v_skip is not null or v_doc is not null or v_size is not null) then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  -- The document must be in the attorney's own Library: a member cannot attach another firm's document to their path
  if v_doc is not null and not exists (select 1 from playbooks pb where pb.id = v_doc and pb.org_id = dela_side_org(p_person, 'attorney')) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  insert into start_progress (person_id, side) values (p_person, p_side) on conflict (person_id, side) do nothing;
  select * into r from start_progress where person_id = p_person and side = p_side for update;
  v_sk := coalesce(r.draft->'skipped', '[]');
  if v_skip is not null and not v_sk @> to_jsonb(v_skip) then v_sk := v_sk || to_jsonb(v_skip); end if;
  if v_unskip is not null then v_sk := coalesce((select jsonb_agg(x) from jsonb_array_elements(v_sk) x where x <> to_jsonb(v_unskip)), '[]'); end if;
  update start_progress set
    step = coalesce(v_step, step),
    max_step = greatest(max_step, coalesce(v_step, 1)),
    draft = case when p ? 'draft' then p->'draft' else draft end,
    drafts = drafts + case when coalesce((p->>'count_draft')::boolean, false) then 1 else 0 end,
    doc_drafts = doc_drafts + case when coalesce((p->>'count_doc')::boolean, false) then 1 else 0 end,
    doc_id = coalesce(v_doc, doc_id),
    first_value_at = case when v_doc is not null then coalesce(first_value_at, now()) else first_value_at end,
    done_at = case when coalesce((p->>'done')::boolean, false) then coalesce(done_at, now()) else done_at end,
    dismissed_at = case when coalesce((p->>'reopen')::boolean, false) then null when coalesce((p->>'dismissed')::boolean, false) then coalesce(dismissed_at, now()) else dismissed_at end,
    updated_at = now()
  where person_id = p_person and side = p_side;
  -- The size and the skipped screens live beside the profile draft, never in place of it
  if p_side = 'attorney' and (v_size is not null or v_skip is not null or v_unskip is not null) then
    update start_progress set draft = coalesce(draft, '{}'::jsonb) || jsonb_build_object('skipped', v_sk) || case when v_size is not null then jsonb_build_object('size', v_size) else '{}'::jsonb end
    where person_id = p_person and side = p_side;
  end if;
  return dela_start_get(p_person, p_side);
end $$;
revoke all on function dela_start_set(uuid, text, jsonb) from public, anon, authenticated;

-- ---------- One source for firm facts ----------
-- The practice areas and where the attorney is licensed are asked once. While the path reaches the firm's owner, a
-- saved profile writes them into the firm profile for documents (once that has been saved), and the api writes a
-- change made in the Library's firm profile back to the owner's profile.
create or replace function dela_firm_facts(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_client_org(p_person, p_side); o organizations; mp member_profiles;
begin
  select * into o from organizations where id = v_org;
  if o.id is null or o.kind = 'agency' then return jsonb_build_object('on', false); end if;
  select * into mp from member_profiles where person_id = o.owner_person_id and side = 'attorney';
  return jsonb_build_object('on', dela_start_on(o.owner_person_id), 'owner', o.owner_person_id = p_person,
    'practice_areas', coalesce(mp.body->'practice_areas', '[]'), 'jurisdictions', coalesce(mp.body->'jurisdictions', '[]'));
end $$;
revoke all on function dela_firm_facts(uuid, text) from public, anon, authenticated;

create or replace function dela_firm_facts_to_docs() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid;
begin
  if new.side <> 'attorney' or not dela_start_on(new.person_id) then return null; end if;
  if tg_op = 'UPDATE' and old.body->'practice_areas' is not distinct from new.body->'practice_areas' and old.body->'jurisdictions' is not distinct from new.body->'jurisdictions' then return null; end if;
  select id into v_org from organizations where owner_person_id = new.person_id and kind <> 'agency' and id = dela_side_org(new.person_id, 'attorney');
  if v_org is null then return null; end if;
  update firm_profiles set body = jsonb_set(jsonb_set(body, '{documents,practice_areas}', coalesce(new.body->'practice_areas', '[]')),
      '{documents,jurisdictions}', to_jsonb(left(coalesce((select string_agg(x, ', ') from jsonb_array_elements_text(coalesce(new.body->'jurisdictions', '[]')) x), ''), 500))),
    updated_at = now()
  where org_id = v_org and body ? 'documents'
    and (body->'documents'->'practice_areas', body->'documents'->>'jurisdictions') is distinct from
        (coalesce(new.body->'practice_areas', '[]'), left(coalesce((select string_agg(x, ', ') from jsonb_array_elements_text(coalesce(new.body->'jurisdictions', '[]')) x), ''), 500));
  return null;
end $$;
revoke all on function dela_firm_facts_to_docs() from public, anon, authenticated;
drop trigger if exists member_profiles_firm_facts on member_profiles;
create trigger member_profiles_firm_facts after insert or update of body on member_profiles for each row execute function dela_firm_facts_to_docs();

-- ---------- A gig that goes live by itself once the license is verified ----------
create table if not exists gig_go_live (
  gig_id uuid primary key references gigs(id),
  person_id uuid not null references people(id),
  state text not null default 'waiting' check (state in ('waiting', 'live', 'stopped', 'failed')),
  asked_at timestamptz not null default now(),
  tries int not null default 0,
  last_reason text not null default '',
  live_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists gig_go_live_waiting on gig_go_live (person_id) where state = 'waiting';
alter table gig_go_live enable row level security;
revoke all on gig_go_live from anon, authenticated;

-- "Post the gig" before the license check: the gig is kept as a draft that waits. p_on false stops the wait.
-- The gig itself is checked as Post would check it, so it never waits for something else that would stop it.
create or replace function dela_gig_wait(p_person uuid, p_gig uuid, p_on boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare g gigs; e jsonb; w gig_go_live;
begin
  if not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  if not dela_gig_manager(p_person, p_gig) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into g from gigs where id = p_gig for update;
  if (select kind from organizations where id = g.org_id) = 'agency' then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  select * into w from gig_go_live where gig_id = p_gig;
  if not coalesce(p_on, true) then
    update gig_go_live set state = 'stopped', updated_at = now() where gig_id = p_gig and state = 'waiting';
    if found then perform dela_gig_event(p_gig, 'go_live_stopped', 'member', p_person, '{}'); end if;
    return jsonb_build_object('ok', true, 'waiting', false);
  end if;
  if g.status = 'open' then return jsonb_build_object('ok', true, 'waiting', false, 'live', true); end if;
  if g.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'gig_closed'); end if;
  if w.state = 'waiting' then return jsonb_build_object('ok', true, 'waiting', true, 'duplicate', true); end if;
  e := dela_client_eligibility(p_person, g.org_id);
  if coalesce((e->>'can_post')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'can_post_now'); end if;
  if coalesce(e->>'readiness', '') <> 'verification_pending' then return jsonb_build_object('ok', false, 'reason', 'profile_incomplete', 'readiness', e->>'readiness'); end if;
  if coalesce(e->>'verification', '') <> 'pending' then return jsonb_build_object('ok', false, 'reason', 'license_needed', 'verification', e->>'verification'); end if;
  if g.budget_min_cents < dela_int_setting('gig.min_budget_cents', 25000) then return jsonb_build_object('ok', false, 'reason', 'budget_too_low', 'min_cents', dela_int_setting('gig.min_budget_cents', 25000)); end if;
  if g.budget_max_cents > dela_int_setting('gig.max_budget_cents', 10000000) then return jsonb_build_object('ok', false, 'reason', 'budget_too_high'); end if;
  if coalesce(g.public->>'task', '') = '' then return jsonb_build_object('ok', false, 'reason', 'gig_needs_task'); end if;
  if g.deadline is not null and g.deadline < (now() at time zone dela_setting_text('quota.timezone', 'America/Los_Angeles'))::date then return jsonb_build_object('ok', false, 'reason', 'deadline_past'); end if;
  insert into gig_go_live (gig_id, person_id) values (p_gig, p_person)
  on conflict (gig_id) do update set state = 'waiting', person_id = excluded.person_id, asked_at = now(), last_reason = '', updated_at = now();
  perform dela_gig_event(p_gig, 'go_live_waiting', 'member', p_person, '{}');
  return jsonb_build_object('ok', true, 'waiting', true);
end $$;
revoke all on function dela_gig_wait(uuid, uuid, boolean) from public, anon, authenticated;

create or replace function dela_gig_go_live_get(p_person uuid, p_gig uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when not dela_gig_manager(p_person, p_gig) then null else
    (select jsonb_build_object('state', w.state, 'asked_at', w.asked_at, 'live_at', w.live_at, 'last_reason', w.last_reason) from gig_go_live w where w.gig_id = p_gig) end
$$;
revoke all on function dela_gig_go_live_get(uuid, uuid) from public, anon, authenticated;

create or replace function dela_gig_waiting_ids(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(w.gig_id), '[]') from gig_go_live w join gigs g on g.id = w.gig_id where w.state = 'waiting' and g.status = 'draft' and dela_gig_manager(p_person, w.gig_id)
$$;
revoke all on function dela_gig_waiting_ids(uuid) from public, anon, authenticated;

-- Try every waiting gig of this attorney. Each one is posted through the same Post as the button (which checks the
-- manager, the license, the budget and the open-gig allowance again at this moment). Returns how many went live.
create or replace function dela_gig_go_live_run(p_person uuid) returns int language plpgsql set search_path = public, extensions, pg_temp as $$
declare w gig_go_live; g gigs; r jsonb; n int := 0;
begin
  for w in select * from gig_go_live where person_id = p_person and state = 'waiting' order by asked_at loop
    select * into g from gigs where id = w.gig_id;
    if g.id is null or g.status <> 'draft' or not dela_gig_manager(p_person, w.gig_id) then
      update gig_go_live set state = case when g.status = 'open' then 'live' else 'stopped' end, last_reason = case when g.status = 'open' then '' else 'gig_not_draft' end, updated_at = now() where gig_id = w.gig_id;
      continue;
    end if;
    if not coalesce((dela_client_eligibility(p_person, g.org_id)->>'can_post')::boolean, false) then continue; end if;
    begin
      r := dela_gig_publish(p_person, w.gig_id);
    exception when others then
      r := jsonb_build_object('ok', false, 'reason', 'server_error');
      raise warning 'gig go live % failed: %', w.gig_id, sqlerrm;
    end;
    if coalesce((r->>'ok')::boolean, false) then
      update gig_go_live set state = 'live', live_at = now(), tries = tries + 1, last_reason = '', updated_at = now() where gig_id = w.gig_id;
      perform dela_gig_event(w.gig_id, 'went_live_by_itself', 'system', null, jsonb_build_object('closes_at', r->'closes_at'));
      perform dela_notify(jsonb_build_object('person_id', p_person, 'side', 'attorney', 'kind', 'gig_live', 'email', true,
        'title', 'Your gig is live', 'body', '"' || g.title || '" is open to freelancers now that your license is verified. DELA is finding freelancers who fit.',
        'link', '/dela?tab=projects&gig=' || w.gig_id::text, 'dedupe_key', 'golive:' || w.gig_id::text));
      n := n + 1;
    else
      update gig_go_live set state = 'failed', tries = tries + 1, last_reason = left(coalesce(r->>'reason', ''), 60), updated_at = now() where gig_id = w.gig_id;
      perform dela_notify(jsonb_build_object('person_id', p_person, 'side', 'attorney', 'kind', 'gig_live', 'email', true,
        'title', 'Your gig needs one more look before it goes live', 'body', 'Your license is verified, but "' || g.title || '" could not be posted by itself. Open it and click "Post the gig".',
        'link', '/dela?tab=projects&gig=' || w.gig_id::text, 'dedupe_key', 'golivefail:' || w.gig_id::text || ':' || (w.tries + 1)));
    end if;
  end loop;
  return n;
end $$;
revoke all on function dela_gig_go_live_run(uuid) from public, anon, authenticated;

-- A license that becomes verified (by the Team, or at once for a listed test account), or a profile that becomes
-- complete, lets the attorney's waiting gigs go live. A failure here never stops the license decision itself.
create or replace function dela_gig_go_live_try(p_person uuid) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if not exists (select 1 from gig_go_live where person_id = p_person and state = 'waiting') then return; end if;
  begin
    perform dela_gig_go_live_run(p_person);
  exception when others then
    raise warning 'gig go live for % failed: %', p_person, sqlerrm;
  end;
end $$;
revoke all on function dela_gig_go_live_try(uuid) from public, anon, authenticated;
create or replace function dela_gig_go_live_on_license() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.status = 'verified' then perform dela_gig_go_live_try(new.person_id); end if;
  return null;
end $$;
revoke all on function dela_gig_go_live_on_license() from public, anon, authenticated;
create or replace function dela_gig_go_live_on_profile() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.side = 'attorney' and cardinality(new.missing) = 0 then perform dela_gig_go_live_try(new.person_id); end if;
  return null;
end $$;
revoke all on function dela_gig_go_live_on_profile() from public, anon, authenticated;
drop trigger if exists licenses_gig_go_live on licenses;
create trigger licenses_gig_go_live after insert or update of status on licenses for each row execute function dela_gig_go_live_on_license();
drop trigger if exists member_profiles_gig_go_live on member_profiles;
create trigger member_profiles_gig_go_live after insert or update of missing on member_profiles for each row execute function dela_gig_go_live_on_profile();

-- ---------- The counts for the admin area, both sides ----------
create or replace function dela_admin_start_funnel(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'finance', 'growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'guided_onboarding'),
    'sides', (select coalesce(jsonb_object_agg(x.side, x.j), '{}') from (
      select s.side, jsonb_build_object(
        'started', count(*),
        'reached', jsonb_build_array(count(*) filter (where s.max_step >= 2), count(*) filter (where s.max_step >= 3), count(*) filter (where s.max_step >= 4), count(*) filter (where s.max_step >= 5)),
        'drafted', count(*) filter (where s.drafts > 0),
        'finished', count(*) filter (where s.done_at is not null),
        'put_away', count(*) filter (where s.dismissed_at is not null and s.done_at is null),
        -- Attorneys only: the tools saved, the first document, the license and the gigs that waited for it
        'tools_saved', count(*) filter (where s.side = 'attorney' and exists (select 1 from firm_tools t where t.org_id = dela_side_org(s.person_id, 'attorney') and t.status = 'active')),
        'first_document', count(*) filter (where s.side = 'attorney' and s.doc_id is not null),
        'license_sent', count(*) filter (where s.side = 'attorney' and exists (select 1 from licenses l where l.person_id = s.person_id and l.status <> 'withdrawn')),
        'license_verified', count(*) filter (where s.side = 'attorney' and exists (select 1 from licenses l where l.person_id = s.person_id and l.status = 'verified')),
        'gig_waited', count(*) filter (where s.side = 'attorney' and exists (select 1 from gig_go_live w where w.person_id = s.person_id)),
        'gig_live_by_itself', count(*) filter (where s.side = 'attorney' and exists (select 1 from gig_go_live w where w.person_id = s.person_id and w.state = 'live'))) j
      from start_progress s group by s.side) x));
end $$;
revoke all on function dela_admin_start_funnel(uuid) from public, anon, authenticated;
