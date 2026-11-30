-- Fix (step 100, ChatGPT check 2026-11-30): the admin card "Verified on the website" counted a member as "In Talent"
-- when the website's mark counted, even when their DELA workspace was closed or they were not taking work, so the card
-- said 7 while Talent showed 4. "In Talent" now uses Talent's own rule (dela_talent_shown); an attorney counts when they
-- may post (dela_attorney_eligibility). The list says why someone does not count. Additive: two functions replaced.

-- Why a verified member does not count, in a few plain words ('' when they count)
create or replace function dela_website_verified_why(p_bd bigint) returns text language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v bd_verified; sp side_profiles; mp member_profiles;
begin
  select * into v from bd_verified where bd_member_id = p_bd;
  if v.bd_member_id is null or not v.verified then return 'Not marked Verified on the website'; end if;
  if not v.active then return 'Not Active on the website'; end if;
  if v.person_id is null then return 'Not in DELA'; end if;
  if v.side = 'freelancer' and dela_talent_shown(v.person_id) then return ''; end if;
  if v.side = 'attorney' and coalesce((dela_attorney_eligibility(v.person_id)->>'can_post')::boolean, false) then return ''; end if;
  select * into sp from side_profiles where person_id = v.person_id and side = v.side;
  if sp.id is null then return 'No DELA workspace'; end if;
  if sp.status <> 'active' then return 'Workspace ' || sp.status || ' in DELA'; end if;
  if dela_has_hold(v.person_id) then return 'On hold in DELA'; end if;
  select * into mp from member_profiles where person_id = v.person_id and side = v.side;
  if v.side = 'freelancer' and mp.availability = 'unavailable' then return 'Marked "Not taking new work"'; end if;
  if not dela_website_verified(v.person_id, v.side) then return 'Plan does not count (a claim listing or a plan DELA does not know)'; end if;
  return 'Does not count yet';
end $$;
revoke all on function dela_website_verified_why(bigint) from public, anon, authenticated;

create or replace function dela_website_verified_end(p_ok boolean, p_read int, p_problem text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  update bd_verified_state set status = case when p_ok then 'done' else 'failed' end, finished_at = now(), problem = left(coalesce(p_problem, ''), 300),
    read_count = case when p_ok then coalesce(p_read, 0) else read_count end,
    shown = (select count(*) from bd_verified v where v.verified and v.side = 'freelancer' and v.person_id is not null and dela_talent_shown(v.person_id)),
    attorneys = (select count(*) from bd_verified v where v.verified and v.side = 'attorney' and v.person_id is not null and dela_website_verified_why(v.bd_member_id) = ''),
    skipped = (select count(*) from bd_verified v where v.verified and dela_website_verified_why(v.bd_member_id) <> '')
  where id = 1;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_website_verified_end(boolean, int, text) from public, anon, authenticated;

create or replace function dela_website_verified_view(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare st bd_verified_state;
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  select * into st from bd_verified_state where id = 1;
  return jsonb_build_object('ok', true, 'switch', (select state from feature_switches where key = 'website_verified'), 'status', st.status, 'started_at', st.started_at, 'finished_at', st.finished_at,
    'read_count', st.read_count, 'shown', st.shown, 'attorneys', st.attorneys, 'skipped', st.skipped, 'problem', st.problem,
    'members', (select coalesce(jsonb_agg(x order by x->>'name'), '[]') from (
      select jsonb_build_object('bd_member_id', v.bd_member_id, 'name', coalesce(pe.display_name, 'Member ' || v.bd_member_id), 'side', v.side, 'bd_plan_id', v.bd_plan_id,
        'verified', v.verified, 'active', v.active, 'counts', dela_website_verified_why(v.bd_member_id) = '', 'why', dela_website_verified_why(v.bd_member_id),
        'readiness', (select sp.readiness_state from side_profiles sp where sp.person_id = v.person_id and sp.side = v.side),
        'signed_in', exists (select 1 from sessions s where s.person_id = v.person_id), 'read_at', v.read_at) x
      from bd_verified v left join people pe on pe.id = v.person_id where v.verified order by v.read_at desc limit 500) t));
end $$;
revoke all on function dela_website_verified_view(uuid) from public, anon, authenticated;

-- The card's numbers are worked out again now, by the new rule
select dela_website_verified_end(true, (select read_count from bd_verified_state where id = 1), (select problem from bd_verified_state where id = 1))
where exists (select 1 from bd_verified_state where id = 1 and status = 'done');
