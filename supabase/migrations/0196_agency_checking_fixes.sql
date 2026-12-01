-- Fixes from the ChatGPT check of step 96c, 2026-11-30 (docs/tests/reports/check-96c-report-2026-11-30.md).
--   1. A changed LinkedIn address is sent for a new check. The owner had an older check waiting for another address,
--      typed a new address on screen 4 and finished: the path saw "a check is waiting" and sent nothing.
--      dela_linkedin_follow(person) sends a new check when the address on the freelancer profile differs from the
--      address of the waiting (pending or needs_more) check; the same address sends nothing. The server calls it when
--      the member saves on purpose (the profile's Save button, the last screen of the freelancer and agency paths),
--      never on the path's saves while typing.
--   2. An agency owner whose own LinkedIn check is with the Team can name themselves on an agency proposal. Within the
--      reach of proposals_while_checking (the agency owner's), a team member whose only missing piece is a pending
--      LinkedIn check can be picked under "Who will do this work" (marked "checking"); the proposal is sent with
--      sent_while_checking; the attorney sees "LinkedIn check in progress" and cannot choose it until every picked
--      person's check has passed; a check that does not pass is told to the attorney as for a freelancer's own proposal.
--      Outside the reach nothing changes: only verified members can be picked.
-- Additive: new functions; dela_proposal_options, dela_proposal_send_agency, dela_proposals_agency and the trigger
-- function dela_proposal_check_done are replaced with the same signatures; dela_proposal_send_as, dela_gig_proposals and
-- dela_proposal_select are changed in place. dela_agency_pickable (used for who works on an engagement) is unchanged.

-- ---------- 1. A changed LinkedIn address ----------
create or replace function dela_linkedin_same(p_a text, p_b text) returns boolean language sql immutable set search_path = public, extensions, pg_temp as $$
  select lower(regexp_replace(rtrim(btrim(coalesce(p_a, '')), '/'), '^(https?://)?(www[.])?', ''))
       = lower(regexp_replace(rtrim(btrim(coalesce(p_b, '')), '/'), '^(https?://)?(www[.])?', ''))
$$;
revoke all on function dela_linkedin_same(text, text) from public, anon, authenticated;

create or replace function dela_linkedin_follow(p_person uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_url text; c linkedin_checks; r jsonb;
begin
  select btrim(coalesce(body->>'linkedin', '')) into v_url from member_profiles where person_id = p_person and side = 'freelancer';
  if coalesce(v_url, '') = '' then return jsonb_build_object('ok', true, 'sent', false); end if;
  if v_url !~* '^https?://' then v_url := 'https://' || v_url; end if;
  v_url := regexp_replace(v_url, '^http://', 'https://', 'i');
  select * into c from linkedin_checks where person_id = p_person and status <> 'withdrawn' order by created_at desc limit 1;
  -- Only a check that is still open follows the profile: a passed check, a refused one or none is left to the member's own button
  if c.id is null or c.status not in ('pending', 'needs_more') then return jsonb_build_object('ok', true, 'sent', false); end if;
  if dela_linkedin_same(c.url, v_url) then return jsonb_build_object('ok', true, 'sent', false, 'status', c.status); end if;
  r := dela_linkedin_submit(p_person, v_url);
  return r || jsonb_build_object('sent', coalesce((r->>'ok')::boolean, false) and not coalesce((r->>'duplicate')::boolean, false),
    'status', (select status from linkedin_checks where person_id = p_person and status <> 'withdrawn' order by created_at desc limit 1));
end $$;
revoke all on function dela_linkedin_follow(uuid) from public, anon, authenticated;

-- ---------- 2. Agency proposals while a check is with the Team ----------
-- Who may be named on an agency proposal: the verified members (as dela_agency_pickable), and, within the reach of
-- proposals_while_checking for the agency's owner, a member whose only missing piece is a pending LinkedIn check
create or replace function dela_agency_pickable_send(p_org uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('person_id', pe.id, 'name', dela_freelancer_name(pe.id), 'role', case when pe.id = o.owner_person_id then 'owner' else m.member_role end,
      'checking', coalesce(sp.readiness_state, '') = 'verification_pending') order by dela_freelancer_name(pe.id)), '[]')
  from organizations o join org_members m on m.org_id = o.id and m.status = 'active' join people pe on pe.id = m.person_id
    left join side_profiles sp on sp.person_id = pe.id and sp.side = 'freelancer'
  where o.id = p_org and (coalesce(sp.readiness_state, '') in ('match_ready', 'availability_stale', 'unavailable')
    or (sp.readiness_state = 'verification_pending' and dela_li_checking(pe.id) and dela_checking_send_on(o.owner_person_id)))
$$;
revoke all on function dela_agency_pickable_send(uuid) from public, anon, authenticated;

create or replace function dela_proposal_options(p_person uuid, p_gig uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('agencies', coalesce((select jsonb_agg(jsonb_build_object('org_id', o.id, 'name', coalesce(nullif(o.business_name, ''), o.name),
      'team', dela_agency_pickable_send(o.id), 'checking_on', dela_checking_send_on(o.owner_person_id), 'allowance', dela_proposal_allowance(o.owner_person_id),
      'already', (select p.status from proposals p where p.gig_id = p_gig and p.agency_org = o.id and p.status not in ('draft', 'withdrawn') limit 1)))
    from organizations o where o.kind = 'agency' and dela_agency_role(p_person, o.id) in ('owner', 'manager') and dela_agency_active(o.id)), '[]'),
    'solo', not exists (select 1 from organizations o where o.id = dela_side_org(p_person, 'freelancer') and o.kind = 'agency'))
$$;

-- dela_proposal_send_as: a proposal also counts as sent during a check when the agency names someone whose check is
-- with the Team (dela_proposal_send_agency says so for this one send), so the attorney's email says it too
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_proposal_send_as(uuid,uuid,uuid,jsonb,boolean)'::regprocedure) into v_src;
  if position('dela.send_checking' in v_src) > 0 then return; end if;
  v_new := replace(v_src, 'sent_while_checking = (dela_profile_state(p_person, ''freelancer'')->>''readiness'' = ''verification_pending''),',
    'sent_while_checking = (dela_profile_state(p_person, ''freelancer'')->>''readiness'' = ''verification_pending'' or coalesce(current_setting(''dela.send_checking'', true), '''') = ''on''),');
  if v_new = v_src then raise exception 'dela_proposal_send_as: the text to change was not found'; end if;
  execute v_new;
end $$;

create or replace function dela_proposal_send_agency(p_person uuid, p_gig uuid, p jsonb, p_held boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := nullif(p->>'agency_org', '')::uuid; snd jsonb; v_team jsonb := coalesce(p->'team', '[]'); x jsonb; v_ok jsonb; r jsonb; pr proposals; v_i int := 0;
  v_checking boolean := false;
begin
  -- The owner's own proposals are always the agency's
  if v_org is null and exists (select 1 from organizations o where o.id = dela_side_org(p_person, 'freelancer') and o.kind = 'agency' and dela_agency_active(o.id)) then
    v_org := dela_side_org(p_person, 'freelancer');
  end if;
  if v_org is null then return dela_proposal_send(p_person, p_gig, p, p_held); end if;
  snd := dela_proposal_sender(p_person, v_org);
  if not (snd->>'agency')::boolean then return jsonb_build_object('ok', false, 'reason', 'agency_managers_only'); end if;
  if exists (select 1 from proposals pp where pp.gig_id = p_gig and pp.agency_org = v_org and pp.freelancer_id <> p_person and pp.status not in ('draft', 'withdrawn')) then
    return jsonb_build_object('ok', false, 'reason', 'agency_already_proposed');
  end if;
  if jsonb_typeof(v_team) <> 'array' or jsonb_array_length(v_team) = 0 then return jsonb_build_object('ok', false, 'reason', 'pick_team'); end if;
  -- Who may be named is read again now, at the moment of sending
  v_ok := dela_agency_pickable_send(v_org);
  for x in select * from jsonb_array_elements(v_team) loop
    if not exists (select 1 from jsonb_array_elements(v_ok) y where y->>'person_id' = x->>'person_id') then return jsonb_build_object('ok', false, 'reason', 'team_member_not_ready'); end if;
    if exists (select 1 from jsonb_array_elements(v_ok) y where y->>'person_id' = x->>'person_id' and coalesce((y->>'checking')::boolean, false)) then v_checking := true; end if;
  end loop;
  -- The shared allowance: the agency owner's
  perform set_config('dela.send_checking', case when v_checking then 'on' else '' end, true);
  r := dela_proposal_send_as(p_person, (snd->>'quota_person')::uuid, p_gig, p, p_held);
  perform set_config('dela.send_checking', '', true);
  if not coalesce((r->>'ok')::boolean, false) or coalesce((r->>'duplicate')::boolean, false) then return r; end if;
  update proposals set agency_org = v_org where id = (r->>'id')::uuid returning * into pr;
  delete from proposal_team where proposal_id = pr.id;
  for x in select * from jsonb_array_elements(v_team) loop
    v_i := v_i + 1;
    insert into proposal_team (proposal_id, person_id, role_text, position) values (pr.id, (x->>'person_id')::uuid, left(btrim(coalesce(x->>'role', '')), 80), v_i) on conflict do nothing;
  end loop;
  return r || jsonb_build_object('agency', true, 'checking', pr.sent_while_checking, 'allowance', dela_proposal_allowance((snd->>'quota_person')::uuid));
end $$;

-- Where the checks of a proposal stand, for the attorney: the sender's own check, and on an agency proposal sent
-- during a check, the check of everyone it names. not_passed first (it cannot be chosen), then in_progress, else null.
create or replace function dela_proposal_check_for(p_prop uuid) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select case when bool_or(c = 'not_passed') then 'not_passed' when bool_or(c = 'in_progress') then 'in_progress' end
  from (
    select dela_proposal_check(pr.freelancer_id, pr.sent_while_checking) c from proposals pr where pr.id = p_prop
    union all
    select dela_proposal_check(t.person_id, true) from proposals pr join proposal_team t on t.proposal_id = pr.id
    where pr.id = p_prop and pr.agency_org is not null and pr.sent_while_checking
  ) x
$$;
revoke all on function dela_proposal_check_for(uuid) from public, anon, authenticated;

-- dela_gig_proposals: the "check" of a proposal covers everyone an agency proposal names
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_gig_proposals(uuid,uuid)'::regprocedure) into v_src;
  if position('dela_proposal_check_for' in v_src) > 0 then return; end if;
  v_new := replace(v_src, '''check'', dela_proposal_check(p.freelancer_id, p.sent_while_checking),', '''check'', dela_proposal_check_for(p.id),');
  if v_new = v_src then raise exception 'dela_gig_proposals: the text to change was not found'; end if;
  execute v_new;
end $$;

-- dela_proposal_select: an agency proposal sent during a check waits until everyone it names has passed
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_proposal_select(uuid,uuid)'::regprocedure) into v_src;
  if position('team_check_in_progress' in v_src) > 0 then return; end if;
  v_new := replace(v_src, '  v_why := dela_freelancer_eligible(pr.freelancer_id, g.id);',
    '  if pr.agency_org is not null and pr.sent_while_checking then
    v_why := coalesce(dela_proposal_check_for(pr.id), '''');
    if v_why = ''in_progress'' then return jsonb_build_object(''ok'', false, ''reason'', ''team_check_in_progress''); end if;
    if v_why = ''not_passed'' then return jsonb_build_object(''ok'', false, ''reason'', ''team_check_not_passed''); end if;
  end if;
  v_why := dela_freelancer_eligible(pr.freelancer_id, g.id);');
  if v_new = v_src then raise exception 'dela_proposal_select: the text to change was not found'; end if;
  execute v_new;
end $$;

-- The people an agency proposal names, for the attorney: each with where their check stands when it was sent during one
create or replace function dela_proposals_agency(p_person uuid, p_gig uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when not dela_gig_manager(p_person, p_gig) then '{}'::jsonb else coalesce((select jsonb_object_agg(p.id::text, jsonb_build_object(
      'agency', jsonb_build_object('org_id', o.id, 'name', coalesce(nullif(o.business_name, ''), o.name), 'reviews', dela_review_summary(o.owner_person_id, 'freelancer'), 'profile', dela_agency_public(o.id)),
      'team', (select coalesce(jsonb_agg(jsonb_build_object('person_id', pe.id, 'name', coalesce(nullif(trim(coalesce(mp.body->>'first_name', '') || ' ' || coalesce(mp.body->>'last_name', '')), ''), pe.display_name),
          'role', t.role_text, 'photo_file', mp.body->>'photo_file', 'headline', mp.body->>'headline', 'reviews', dela_review_summary(pe.id, 'freelancer'),
          'check', case when p.sent_while_checking then dela_proposal_check(pe.id, true) end) order by t.position), '[]')
        from proposal_team t join people pe on pe.id = t.person_id left join member_profiles mp on mp.person_id = pe.id and mp.side = 'freelancer' where t.proposal_id = p.id)))
    from proposals p join organizations o on o.id = p.agency_org where p.gig_id = p_gig and p.agency_org is not null), '{}'::jsonb) end
$$;

-- When a check is decided, the client of each proposal sent during it is told: a freelancer's own proposal as before,
-- and an agency proposal that names the person (once per proposal, person and answer)
create or replace function dela_proposal_check_done() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record; v_left text;
begin
  if new.status not in ('verified', 'not_verified') or old.status is not distinct from new.status then return null; end if;
  for r in select pr.id, pr.agency_org, g.id gig_id, g.title, g.created_by, coalesce(o.kind, '') org_kind,
      coalesce(nullif(btrim(mp.body->>'first_name'), ''), case when pr.agency_org is not null then 'A person on the agency''s team' else 'The freelancer' end) fname
    from proposals pr join gigs g on g.id = pr.gig_id left join organizations o on o.id = g.org_id
      left join member_profiles mp on mp.person_id = new.person_id and mp.side = 'freelancer'
    where pr.sent_while_checking and pr.status = 'sent'
      and (pr.freelancer_id = new.person_id or (pr.agency_org is not null and exists (select 1 from proposal_team t where t.proposal_id = pr.id and t.person_id = new.person_id))) loop
    if r.agency_org is null then
      perform dela_notify(jsonb_build_object('person_id', r.created_by, 'side', case when r.org_kind = 'agency' then 'freelancer' else 'attorney' end, 'kind', 'gig_proposal',
        'title', case when new.status = 'verified' then r.fname || '''s LinkedIn check passed' else r.fname || '''s LinkedIn check did not pass' end,
        'body', case when new.status = 'verified' then 'You can choose their proposal for "' || r.title || '" now.'
          else 'Their proposal for "' || r.title || '" cannot be chosen unless a new check passes.' end,
        'link', '/dela?tab=projects&gig=' || r.gig_id::text, 'dedupe_key', 'propchk:' || r.id::text || ':' || new.status));
    else
      v_left := dela_proposal_check_for(r.id);
      perform dela_notify(jsonb_build_object('person_id', r.created_by, 'side', case when r.org_kind = 'agency' then 'freelancer' else 'attorney' end, 'kind', 'gig_proposal',
        'title', case when new.status = 'verified' then r.fname || '''s LinkedIn check passed' else r.fname || '''s LinkedIn check did not pass' end,
        'body', case when new.status <> 'verified' or v_left = 'not_passed' then 'The agency''s proposal for "' || r.title || '" cannot be chosen unless a new check passes.'
          when v_left = 'in_progress' then 'The agency''s proposal for "' || r.title || '" still waits for another LinkedIn check. DELA tells you when it is done.'
          else 'You can choose the agency''s proposal for "' || r.title || '" now.' end,
        'link', '/dela?tab=projects&gig=' || r.gig_id::text, 'dedupe_key', 'propchk:' || r.id::text || ':' || new.person_id::text || ':' || new.status));
    end if;
  end loop;
  return null;
end $$;
revoke all on function dela_proposal_check_done() from public, anon, authenticated;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('dela_linkedin_same', 'dela_linkedin_follow', 'dela_agency_pickable_send', 'dela_proposal_options',
             'dela_proposal_send_agency', 'dela_proposal_check_for', 'dela_proposals_agency', 'dela_proposal_send_as', 'dela_gig_proposals', 'dela_proposal_select') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
