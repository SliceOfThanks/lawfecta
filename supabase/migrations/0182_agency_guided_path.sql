-- Step 96c: the guided path for a new agency owner (docs/briefs/step-96c-agency-path.md; plan
-- docs/briefs/step-96-fast-onboarding.md, "Agency: 6 screens, about 4 minutes").
-- Six screens: the agency, what it does, its services, the owner, the team, and the agency as attorneys see it. One box
-- drafts both profiles (the agency's and the owner's own freelancer profile), so nothing is typed twice. The business
-- details and the client details are asked in place at the first gig the agency posts or its first agency proposal.
-- It rides on the switch of step 96a (guided_onboarding, through dela_start_on), so it reaches the Lawfecta Team and the
-- listed test accounts while that switch is at "staff", and nobody else. It also needs the agency switch (agency_team)
-- and an active agency (the owner on Freelancer Business).
-- The path keeps its own row in start_progress with side 'agency', beside the owner's freelancer and attorney rows.
-- Also here: a gig the agency posts before its checks are done waits "ready to go live" and goes live by itself once
-- the Lawfecta Team has checked the business details and the owner's LinkedIn check has passed.
-- Additive: a wider check on start_progress.side, new functions and triggers. dela_start_get, dela_start_set,
-- dela_gig_go_live_run and dela_admin_start_funnel keep their signatures and every field they returned.

alter table start_progress drop constraint if exists start_progress_side_check;
alter table start_progress add constraint start_progress_side_check check (side in ('attorney', 'freelancer', 'agency'));

-- ---------- Who gets the agency path ----------
-- The agency this person owns, while the agency switch reaches them and the agency is active. Null for a team member,
-- a freelancer without an agency, an agency whose owner left Freelancer Business, and every attorney.
create or replace function dela_start_agency_org(p_person uuid) returns uuid language sql stable set search_path = public, extensions, pg_temp as $$
  select o.id from organizations o
  where o.id = dela_side_org(p_person, 'freelancer') and o.kind = 'agency' and o.owner_person_id = p_person
    and dela_agency_role(p_person, o.id) = 'owner' and dela_agency_active(o.id) and dela_switch_on('agency_team', p_person)
$$;
revoke all on function dela_start_agency_org(uuid) from public, anon, authenticated;

-- The freelancer side of a member the path reaches: a Freelancer Business account becomes its agency here (as the
-- Agency page does), so a new agency owner is offered the agency path at once. Returns the agency, or null.
create or replace function dela_start_agency_prepare(p_person uuid) returns uuid language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if not dela_start_on(p_person) or not dela_switch_on('agency_team', p_person) then return null; end if;
  if dela_side_tier(p_person, 'freelancer') = 'business' then perform dela_agency_ensure(p_person); end if;
  return dela_start_agency_org(p_person);
end $$;
revoke all on function dela_start_agency_prepare(uuid) from public, anon, authenticated;

-- What the agency path shows from the agency itself: its name, the business details as they stand, the seats and
-- the profile's missing parts. Only for the owner.
create or replace function dela_start_agency_facts(p_person uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_start_agency_org(p_person); o organizations; ap agency_profiles;
begin
  if v_org is null then return null; end if;
  select * into o from organizations where id = v_org;
  select * into ap from agency_profiles where org_id = v_org;
  return jsonb_build_object('org_id', o.id, 'name', coalesce(nullif(o.business_name, ''), o.name), 'display_name', o.name,
    'business_name', o.business_name, 'business_state', o.business_state, 'business_sent', o.business_state <> '',
    'business_checked', o.business_checked_at is not null, 'seats', dela_agency_seats(o.id),
    'profile_missing', to_jsonb(coalesce(ap.missing, dela_agency_profile_missing('{}'))),
    'invited', (select count(*) from agency_invites i where i.org_id = o.id),
    'client_details', (select jsonb_build_object('signatory_name', coalesce(f.body->>'signatory_name', ''), 'billing_address', coalesce(f.body->>'billing_address', ''), 'service_email', coalesce(f.body->>'service_email', ''))
      from firm_profiles f where f.org_id = o.id));
end $$;
revoke all on function dela_start_agency_facts(uuid) from public, anon, authenticated;

-- Screen 1: the agency's name as attorneys see it until the business check, and its home state (kept on the path).
-- Once the business details have been sent for the check, the name is the checked one and is not changed here.
create or replace function dela_start_agency_name(p_person uuid, p_name text, p_state text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid; o organizations; v_name text := left(btrim(coalesce(p_name, '')), 160); v_state text := upper(btrim(coalesce(p_state, '')));
begin
  if not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  v_org := dela_start_agency_org(p_person);
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'agency_owner_only'); end if;
  if v_state <> '' and v_state !~ '^[A-Z]{2}$' then return jsonb_build_object('ok', false, 'reason', 'bad_state'); end if;
  perform pg_advisory_xact_lock(hashtextextended('agencyname:' || v_org::text, 0));
  select * into o from organizations where id = v_org for update;
  if length(v_name) >= 2 and o.business_state = '' and o.business_checked_at is null and o.name is distinct from v_name then
    -- Never sent for the check: the typed name is the one attorneys see (a name copied from the profile is cleared)
    update organizations set name = v_name, business_name = '' where id = v_org;
    perform dela_audit('member', p_person, 'agency_named', 'organization', v_org::text, '{}');
  end if;
  insert into start_progress (person_id, side) values (p_person, 'agency') on conflict (person_id, side) do nothing;
  update start_progress set draft = coalesce(draft, '{}'::jsonb) || jsonb_build_object('agency_state', v_state), updated_at = now()
  where person_id = p_person and side = 'agency' and (draft->>'agency_state') is distinct from v_state;
  return jsonb_build_object('ok', true, 'agency', dela_start_agency_facts(p_person));
end $$;
revoke all on function dela_start_agency_name(uuid, text, text) from public, anon, authenticated;

-- ---------- The path, now for three sides ----------
create or replace function dela_start_get(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r start_progress; v_ag boolean := p_side = 'agency';
  v_on boolean := p_side in ('freelancer', 'attorney', 'agency') and dela_start_on(p_person) and dela_switch_on('profiles', p_person)
    and (p_side <> 'agency' or dela_start_agency_org(p_person) is not null);
  v_free int := dela_int_setting('onboarding.free_drafts', 1);
begin
  select * into r from start_progress where person_id = p_person and side = p_side;
  return jsonb_build_object('ok', true, 'on', v_on, 'side', p_side, 'steps', case when v_ag then 6 else 5 end, 'step', coalesce(r.step, 1), 'max_step', coalesce(r.max_step, 1),
    'started', r.person_id is not null, 'done', r.done_at is not null, 'dismissed', r.dismissed_at is not null, 'draft', r.draft,
    'free_drafts_left', greatest(v_free - coalesce(r.drafts, 0), 0),
    'skipped', coalesce(r.draft->'skipped', '[]'),
    'doc', case when p_side = 'attorney' and r.doc_id is not null then (select jsonb_build_object('id', pb.id, 'title', pb.title, 'status', pb.status, 'doc_type', pb.doc_type)
      from playbooks pb where pb.id = r.doc_id and pb.status not in ('trash', 'deleted')) end,
    'free_docs_left', case when p_side = 'attorney' then greatest(v_free - coalesce(r.doc_drafts, 0), 0) end,
    'tools', case when p_side = 'attorney' and v_on then dela_firm_tools_list(p_person) end,
    'agency', case when v_ag and v_on then dela_start_agency_facts(p_person) end);
end $$;
revoke all on function dela_start_get(uuid, text) from public, anon, authenticated;

-- One call for every change on the path. New for agencies: six screens, and screens 2 to 5 may be skipped.
create or replace function dela_start_set(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_ag boolean := p_side = 'agency';
  v_step int := case when (p->>'step') ~ '^[0-9]+$' then least(greatest((p->>'step')::int, 1), case when p_side = 'agency' then 6 else 5 end) end;
  v_skip int := case when (p->>'skip') ~ '^[0-9]$' and (p->>'skip')::int between 2 and case when p_side = 'agency' then 5 else 4 end then (p->>'skip')::int end;
  v_unskip int := case when (p->>'unskip') ~ '^[0-9]$' and (p->>'unskip')::int between 2 and case when p_side = 'agency' then 5 else 4 end then (p->>'unskip')::int end;
  v_doc uuid := case when coalesce(p->>'doc_id', '') ~ '^[0-9a-f-]{36}$' then (p->>'doc_id')::uuid end;
  v_size text := case when p->>'size' in ('solo', '2-5', '6-20', '21+') then p->>'size' end;
  r start_progress; v_sk jsonb; v_done boolean := coalesce((p->>'done')::boolean, false);
begin
  if p_side not in ('freelancer', 'attorney', 'agency') or not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  -- The agency path is the owner's, checked at this moment (a team member, or an owner who left Freelancer Business, is refused)
  if v_ag and dela_start_agency_org(p_person) is null then return jsonb_build_object('ok', false, 'reason', 'agency_owner_only'); end if;
  if p_side <> 'attorney' and (v_doc is not null or v_size is not null) then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if p_side = 'freelancer' and v_skip is not null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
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
    -- The agency path keeps its own facts beside the draft (the home state, the skipped screens): a new draft never drops them
    draft = case when p ? 'draft' then case when v_ag then (coalesce(draft, '{}'::jsonb) - 'agency' - 'owner' - 'questions') || (p->'draft') else p->'draft' end else draft end,
    drafts = drafts + case when coalesce((p->>'count_draft')::boolean, false) then 1 else 0 end,
    doc_drafts = doc_drafts + case when coalesce((p->>'count_doc')::boolean, false) then 1 else 0 end,
    doc_id = coalesce(v_doc, doc_id),
    -- The agency's first value: its profile, complete, as attorneys will read it
    first_value_at = case when v_doc is not null then coalesce(first_value_at, now())
      when v_ag and v_done and coalesce((select cardinality(ap.missing) from agency_profiles ap where ap.org_id = dela_start_agency_org(p_person)), 1) = 0 then coalesce(first_value_at, now())
      else first_value_at end,
    done_at = case when v_done then coalesce(done_at, now()) else done_at end,
    dismissed_at = case when coalesce((p->>'reopen')::boolean, false) then null when coalesce((p->>'dismissed')::boolean, false) then coalesce(dismissed_at, now()) else dismissed_at end,
    updated_at = now()
  where person_id = p_person and side = p_side;
  -- The size and the skipped screens live beside the profile draft, never in place of it
  if p_side in ('attorney', 'agency') and (v_size is not null or v_skip is not null or v_unskip is not null) then
    update start_progress set draft = coalesce(draft, '{}'::jsonb) || jsonb_build_object('skipped', v_sk) || case when v_size is not null then jsonb_build_object('size', v_size) else '{}'::jsonb end
    where person_id = p_person and side = p_side;
  end if;
  return dela_start_get(p_person, p_side);
end $$;
revoke all on function dela_start_set(uuid, text, jsonb) from public, anon, authenticated;

-- ---------- A gig the agency posts before its checks are done ----------
-- "Post the gig" refused only because the Lawfecta Team has not checked the business details yet, or the owner's
-- LinkedIn check has not passed yet: the gig waits and goes live by itself. Anything else that would stop the post (no
-- business details sent, no check asked for, the agency inactive, the budget, the task, the deadline) is said instead.
create or replace function dela_gig_wait_agency(p_person uuid, p_gig uuid, p_on boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare g gigs; o organizations; e jsonb; w gig_go_live; v_needs jsonb; v_li text;
begin
  if not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  if not dela_gig_manager(p_person, p_gig) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into g from gigs where id = p_gig for update;
  select * into o from organizations where id = g.org_id;
  if o.kind <> 'agency' then return jsonb_build_object('ok', false, 'reason', 'agencies_only'); end if;
  -- Only the owner posts for the agency
  if dela_agency_role(p_person, o.id) <> 'owner' then return jsonb_build_object('ok', false, 'reason', 'agency_owner_only'); end if;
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
  v_needs := coalesce(e->'needs', '[]');
  if v_needs ? 'agency_managers_only' then return jsonb_build_object('ok', false, 'reason', 'agency_owner_only'); end if;
  if v_needs ? 'agency_inactive' then return jsonb_build_object('ok', false, 'reason', 'agency_inactive'); end if;
  if v_needs ? 'business_check_needed' and o.business_state = '' then return jsonb_build_object('ok', false, 'reason', 'business_details_needed'); end if;
  if v_needs ? 'owner_not_verified' then
    select status into v_li from linkedin_checks where person_id = o.owner_person_id and status <> 'withdrawn' order by created_at desc limit 1;
    if coalesce(e->>'readiness', '') = 'incomplete' then return jsonb_build_object('ok', false, 'reason', 'profile_incomplete', 'readiness', e->>'readiness'); end if;
    if coalesce(v_li, '') not in ('pending', 'needs_more') then return jsonb_build_object('ok', false, 'reason', 'owner_check_needed', 'verification', e->>'verification'); end if;
  end if;
  if g.budget_min_cents < dela_int_setting('gig.min_budget_cents', 25000) then return jsonb_build_object('ok', false, 'reason', 'budget_too_low', 'min_cents', dela_int_setting('gig.min_budget_cents', 25000)); end if;
  if g.budget_max_cents > dela_int_setting('gig.max_budget_cents', 10000000) then return jsonb_build_object('ok', false, 'reason', 'budget_too_high'); end if;
  if coalesce(g.public->>'task', '') = '' then return jsonb_build_object('ok', false, 'reason', 'gig_needs_task'); end if;
  if g.deadline is not null and g.deadline < (now() at time zone dela_setting_text('quota.timezone', 'America/Los_Angeles'))::date then return jsonb_build_object('ok', false, 'reason', 'deadline_past'); end if;
  insert into gig_go_live (gig_id, person_id) values (p_gig, p_person)
  on conflict (gig_id) do update set state = 'waiting', person_id = excluded.person_id, asked_at = now(), last_reason = '', updated_at = now();
  perform dela_gig_event(p_gig, 'go_live_waiting', 'member', p_person, jsonb_build_object('agency', true));
  return jsonb_build_object('ok', true, 'waiting', true, 'needs', v_needs);
end $$;
revoke all on function dela_gig_wait_agency(uuid, uuid, boolean) from public, anon, authenticated;

-- The same run as step 96b, with the notice on the side the gig belongs to: an agency's gig is told on the owner's
-- freelancer side, with words about the agency's checks rather than a license.
create or replace function dela_gig_go_live_run(p_person uuid) returns int language plpgsql set search_path = public, extensions, pg_temp as $$
declare w gig_go_live; g gigs; r jsonb; n int := 0; v_ag boolean; v_side text;
begin
  for w in select * from gig_go_live where person_id = p_person and state = 'waiting' order by asked_at loop
    select * into g from gigs where id = w.gig_id;
    if g.id is null or g.status <> 'draft' or not dela_gig_manager(p_person, w.gig_id) then
      update gig_go_live set state = case when g.status = 'open' then 'live' else 'stopped' end, last_reason = case when g.status = 'open' then '' else 'gig_not_draft' end, updated_at = now() where gig_id = w.gig_id;
      continue;
    end if;
    if not coalesce((dela_client_eligibility(p_person, g.org_id)->>'can_post')::boolean, false) then continue; end if;
    v_ag := dela_is_agency(g.org_id);
    v_side := case when v_ag then 'freelancer' else 'attorney' end;
    begin
      r := dela_gig_publish(p_person, w.gig_id);
    exception when others then
      r := jsonb_build_object('ok', false, 'reason', 'server_error');
      raise warning 'gig go live % failed: %', w.gig_id, sqlerrm;
    end;
    if coalesce((r->>'ok')::boolean, false) then
      update gig_go_live set state = 'live', live_at = now(), tries = tries + 1, last_reason = '', updated_at = now() where gig_id = w.gig_id;
      perform dela_gig_event(w.gig_id, 'went_live_by_itself', 'system', null, jsonb_build_object('closes_at', r->'closes_at'));
      perform dela_notify(jsonb_build_object('person_id', p_person, 'side', v_side, 'kind', 'gig_live', 'email', true,
        'title', 'Your gig is live', 'body', '"' || g.title || '" is open to freelancers now that ' || case when v_ag then 'your agency''s checks are done' else 'your license is verified' end || '. DELA is finding freelancers who fit.',
        'link', '/dela?tab=projects&gig=' || w.gig_id::text, 'dedupe_key', 'golive:' || w.gig_id::text));
      n := n + 1;
    else
      update gig_go_live set state = 'failed', tries = tries + 1, last_reason = left(coalesce(r->>'reason', ''), 60), updated_at = now() where gig_id = w.gig_id;
      perform dela_notify(jsonb_build_object('person_id', p_person, 'side', v_side, 'kind', 'gig_live', 'email', true,
        'title', 'Your gig needs one more look before it goes live', 'body', case when v_ag then 'Your agency''s checks are done' else 'Your license is verified' end || ', but "' || g.title || '" could not be posted by itself. Open it and click "Post the gig".',
        'link', '/dela?tab=projects&gig=' || w.gig_id::text, 'dedupe_key', 'golivefail:' || w.gig_id::text || ':' || (w.tries + 1)));
    end if;
  end loop;
  return n;
end $$;
revoke all on function dela_gig_go_live_run(uuid) from public, anon, authenticated;

-- The Team's business check, or the owner's LinkedIn check passing, lets the agency's waiting gigs go live. Each runs
-- through dela_gig_go_live_try, which never stops the check itself.
create or replace function dela_gig_go_live_on_business() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.kind = 'agency' and new.business_checked_at is not null and old.business_checked_at is null then perform dela_gig_go_live_try(new.owner_person_id); end if;
  return null;
end $$;
revoke all on function dela_gig_go_live_on_business() from public, anon, authenticated;
drop trigger if exists organizations_gig_go_live on organizations;
create trigger organizations_gig_go_live after update of business_checked_at on organizations for each row execute function dela_gig_go_live_on_business();

create or replace function dela_gig_go_live_on_linkedin() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.status = 'verified' then perform dela_gig_go_live_try(new.person_id); end if;
  return null;
end $$;
revoke all on function dela_gig_go_live_on_linkedin() from public, anon, authenticated;
drop trigger if exists linkedin_checks_gig_go_live on linkedin_checks;
create trigger linkedin_checks_gig_go_live after insert or update of status on linkedin_checks for each row execute function dela_gig_go_live_on_linkedin();

-- ---------- The counts for the admin area, three sides ----------
create or replace function dela_admin_start_funnel(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'finance', 'growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'guided_onboarding'),
    'sides', (select coalesce(jsonb_object_agg(x.side, x.j), '{}') from (
      select s.side, jsonb_build_object(
        'started', count(*),
        'reached', case when s.side = 'agency'
          then jsonb_build_array(count(*) filter (where s.max_step >= 2), count(*) filter (where s.max_step >= 3), count(*) filter (where s.max_step >= 4), count(*) filter (where s.max_step >= 5), count(*) filter (where s.max_step >= 6))
          else jsonb_build_array(count(*) filter (where s.max_step >= 2), count(*) filter (where s.max_step >= 3), count(*) filter (where s.max_step >= 4), count(*) filter (where s.max_step >= 5)) end,
        'drafted', count(*) filter (where s.drafts > 0),
        'finished', count(*) filter (where s.done_at is not null),
        'put_away', count(*) filter (where s.dismissed_at is not null and s.done_at is null),
        -- Attorneys only: the tools saved, the first document, the license and the gigs that waited for it
        'tools_saved', count(*) filter (where s.side = 'attorney' and exists (select 1 from firm_tools t where t.org_id = dela_side_org(s.person_id, 'attorney') and t.status = 'active')),
        'first_document', count(*) filter (where s.side = 'attorney' and s.doc_id is not null),
        'license_sent', count(*) filter (where s.side = 'attorney' and exists (select 1 from licenses l where l.person_id = s.person_id and l.status <> 'withdrawn')),
        'license_verified', count(*) filter (where s.side = 'attorney' and exists (select 1 from licenses l where l.person_id = s.person_id and l.status = 'verified')),
        'gig_waited', count(*) filter (where s.side in ('attorney', 'agency') and exists (select 1 from gig_go_live w join gigs g on g.id = w.gig_id where w.person_id = s.person_id
          and dela_is_agency(g.org_id) = (s.side = 'agency'))),
        'gig_live_by_itself', count(*) filter (where s.side in ('attorney', 'agency') and exists (select 1 from gig_go_live w join gigs g on g.id = w.gig_id where w.person_id = s.person_id and w.state = 'live'
          and dela_is_agency(g.org_id) = (s.side = 'agency'))),
        -- Agencies only: the agency profile complete (the first value), the owner's check, the team, the business check, a proposal
        'agency_profile_done', count(*) filter (where s.side = 'agency' and s.first_value_at is not null),
        'owner_check_sent', count(*) filter (where s.side = 'agency' and exists (select 1 from linkedin_checks c where c.person_id = s.person_id and c.status <> 'withdrawn')),
        'owner_check_passed', count(*) filter (where s.side = 'agency' and exists (select 1 from linkedin_checks c where c.person_id = s.person_id and c.status = 'verified')),
        'team_invited', count(*) filter (where s.side = 'agency' and exists (select 1 from agency_invites i join organizations o on o.id = i.org_id where o.owner_person_id = s.person_id and o.kind = 'agency')),
        'business_sent', count(*) filter (where s.side = 'agency' and exists (select 1 from organizations o where o.owner_person_id = s.person_id and o.kind = 'agency' and o.business_state <> '')),
        'business_checked', count(*) filter (where s.side = 'agency' and exists (select 1 from organizations o where o.owner_person_id = s.person_id and o.kind = 'agency' and o.business_checked_at is not null)),
        'agency_proposal', count(*) filter (where s.side = 'agency' and exists (select 1 from proposals pp join organizations o on o.id = pp.agency_org where o.owner_person_id = s.person_id and pp.status not in ('draft', 'withdrawn')))) j
      from start_progress s group by s.side) x));
end $$;
revoke all on function dela_admin_start_funnel(uuid) from public, anon, authenticated;
