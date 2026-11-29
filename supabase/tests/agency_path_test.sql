-- Step 96c tests (docs/briefs/step-96c-agency-path.md): the guided path for a new agency owner in the database.
-- The path reaches only an agency's owner whom the switch reaches; six screens and screens 2 to 5 skipped; the agency's
-- name before the business check; a team member and a freelancer without an agency refused; a gig that waits for the
-- business check and the owner's LinkedIn check and goes live by itself; a listed test account's gig posts at once;
-- the counts for the admin area. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end, so the agencies made here never show in the suites that follow
-- (the admin Agencies page in the browser tests lists every agency)
begin;

do $$
declare
  own uuid; own2 uuid; mate uuid; solo uuid; att uuid; staff uuid; tst uuid; org uuid; org2 uuid; orgt uuid; pb uuid; pbt uuid; gig uuid; gig2 uuid; gigt uuid; li uuid; inv uuid; r jsonb;
  v_switch text; v_before jsonb; v_li jsonb;
begin
  select state into v_switch from feature_switches where key = 'guided_onboarding';
  select jsonb_object_agg(key, state) into v_before from feature_switches where key in ('profiles', 'agency_team', 'agency_hiring', 'flex_gigs', 'freelancer_verification');
  update feature_switches set state = 'everyone' where key in ('profiles', 'agency_team', 'agency_hiring', 'flex_gigs', 'freelancer_verification');
  -- The owner's LinkedIn check counts here
  select value into v_li from settings where key = 'verify.freelancer_linkedin';
  update settings set value = 'true' where key = 'verify.freelancer_linkedin';
  insert into people (bd_member_id, display_name, email) values (9981, 'Ola Owner', 'ola96c@login.invalid') returning id into own;
  insert into people (bd_member_id, display_name, email) values (9982, 'Pat Other', 'pat96c@login.invalid') returning id into own2;
  insert into people (bd_member_id, display_name, email) values (9983, 'Mo Mate', 'mo96c@login.invalid') returning id into mate;
  insert into people (bd_member_id, display_name, email) values (9984, 'Sol Solo', 'sol96c@login.invalid') returning id into solo;
  insert into people (bd_member_id, display_name, email) values (9985, 'Ava Attorney', 'ava96c@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9986, 'Sid Support', 'sid96c@login.invalid') returning id into staff;
  insert into people (bd_member_id, display_name, email) values (9987, 'Tess Test', 'tess96c@login.invalid') returning id into tst;
  insert into staff_roles (person_id, role) values (staff, 'support');
  perform dela_ensure_side(own, 'freelancer', 'fl_business', 'staff_grant');
  perform dela_ensure_side(own2, 'freelancer', 'fl_business', 'staff_grant');
  perform dela_ensure_side(mate, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(solo, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(tst, 'freelancer', 'fl_business', 'staff_grant');

  -- ---------- 1. The switch off: nothing is offered and nothing can be saved ----------
  update feature_switches set state = 'off' where key = 'guided_onboarding';
  perform t_ok(dela_start_agency_prepare(own) is null, 'switch off: a Freelancer Business account is not turned into an agency by the path');
  perform t_ok((select kind from organizations where id = dela_side_org(own, 'freelancer')) <> 'agency', 'switch off: the account is as it was');
  perform t_ok(dela_start_set(own, 'agency', '{"step": 2}')->>'reason' = 'start_off', 'switch off: no progress is kept');
  perform t_ok(dela_start_agency_name(own, 'Ola Support', 'TX')->>'reason' = 'start_off', 'switch off: the name is not changed');

  -- ---------- 2. On: the owner gets the agency path ----------
  update feature_switches set state = 'everyone' where key = 'guided_onboarding';
  org := dela_start_agency_prepare(own);
  perform t_ok(org is not null and (select kind from organizations where id = org) = 'agency', 'on: a Freelancer Business account becomes its agency');
  perform t_ok(dela_start_agency_prepare(own) = org, 'a second call changes nothing');
  org2 := dela_start_agency_prepare(own2);
  r := dela_start_get(own, 'agency');
  perform t_ok((r->>'on')::boolean and (r->>'steps')::int = 6 and r->'agency'->>'org_id' = org::text and not (r->'agency'->>'business_sent')::boolean, 'the owner is offered six screens with the agency''s facts: ' || r::text);
  perform t_ok(not (dela_start_get(solo, 'agency')->>'on')::boolean and dela_start_agency_prepare(solo) is null, 'a freelancer without an agency has no agency path');
  perform t_ok(not (dela_start_get(att, 'agency')->>'on')::boolean, 'an attorney has no agency path');
  perform t_ok(dela_start_get(solo, 'freelancer')->'agency' = 'null'::jsonb and (dela_start_get(solo, 'freelancer')->>'steps')::int = 5, 'a freelancer''s path is unchanged');

  -- ---------- 3. Screen 1: the name and the home state ----------
  perform t_ok(dela_start_agency_name(own, 'Ola Support', 'Texas')->>'reason' = 'bad_state', 'a state that is not two letters is refused');
  r := dela_start_agency_name(own, 'Ola Support', 'tx');
  perform t_ok((r->>'ok')::boolean and r->'agency'->>'name' = 'Ola Support' and (select draft->>'agency_state' from start_progress where person_id = own and side = 'agency') = 'TX', 'the name and the home state are kept: ' || r::text);
  perform t_ok(dela_start_agency_name(solo, 'Not Mine', 'TX')->>'reason' = 'agency_owner_only', 'a freelancer without an agency cannot name one');

  -- ---------- 4. Six screens, skipped screens, a draft that keeps the home state ----------
  r := dela_start_set(own, 'agency', '{"step": 9}');
  perform t_ok((r->>'step')::int = 6 and (r->>'max_step')::int = 6, 'never past screen 6');
  r := dela_start_set(own, 'agency', '{"step": 2, "skip": 5}');
  perform t_ok(r->'skipped' = '[5]'::jsonb and (r->>'step')::int = 2, 'screen 5 may be skipped: ' || r::text);
  r := dela_start_set(own, 'agency', '{"skip": 6}');
  perform t_ok(r->'skipped' = '[5]'::jsonb, 'screen 6 is the reward and cannot be skipped');
  r := dela_start_set(own, 'agency', '{"draft": {"agency": {"headline": "A team"}, "owner": {}, "questions": []}, "count_draft": true}');
  perform t_ok(r->'draft'->>'agency_state' = 'TX' and r->'draft'->'skipped' = '[5]'::jsonb and r->'draft'->'agency'->>'headline' = 'A team' and (r->>'free_drafts_left')::int = 0,
    'a draft is kept beside the home state and the skipped screens, and the free draft is used: ' || r::text);
  perform t_ok(dela_start_set(own, 'agency', '{"size": "2-5"}')->>'reason' = 'attorneys_only', 'the firm size is the attorney''s');

  -- ---------- 5. A team member is not the owner ----------
  update organizations set seat_limit_override = 3 where id = org;
  r := dela_agency_invite(own, 'mo96c@login.invalid', 'member');
  select id into inv from agency_invites where person_id = mate and status = 'sent';
  perform dela_agency_invite_answer(mate, inv, true);
  perform t_ok(exists (select 1 from org_members where org_id = org and person_id = mate and status = 'active'), 'the team member joined');
  perform t_ok(dela_start_agency_org(mate) is null and dela_start_agency_prepare(mate) is null, 'a team member has no agency path');
  perform t_ok(dela_start_set(mate, 'agency', '{"step": 2}')->>'reason' = 'agency_owner_only' and dela_start_agency_name(mate, 'Taken', 'TX')->>'reason' = 'agency_owner_only', 'a team member cannot move the owner''s path or rename the agency');
  perform t_ok(not exists (select 1 from start_progress where person_id = mate and side = 'agency'), 'and nothing was kept for them');
  perform t_ok((dela_start_get(mate, 'freelancer')->>'on')::boolean, 'they keep their own freelancer path');
  r := dela_start_get(own, 'agency');
  perform t_ok((r->'agency'->'seats'->>'used')::int = 2 and (r->'agency'->>'invited')::int = 1, 'the owner''s path counts the seats and the invitations: ' || (r->'agency')::text);

  -- ---------- 6. A gig that waits for the agency's checks ----------
  insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values (org, 'Intake', 'approved', 1, 1, 100, 't96c-pb', own) returning id into pb;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (org, own, pb, 1, 'Intake help', '{"task": "Collect each intake form the same day."}', 50000, 80000, 't96c-g1') returning id into gig;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (org, own, pb, 1, 'No task', '{}', 50000, 80000, 't96c-g2') returning id into gig2;
  perform t_ok(dela_gig_wait(own, gig, true)->>'reason' = 'attorneys_only', 'the attorney''s wait refuses an agency''s gig');
  perform t_ok(dela_gig_wait_agency(own, gig, true)->>'reason' = 'business_details_needed', 'no business details yet: they are asked first');
  perform dela_agency_business_save(own, 'Ola Support LLC', 'TX');
  perform t_ok(dela_gig_wait_agency(own, gig, true)->>'reason' = 'profile_incomplete', 'the owner''s own profile must be complete first');
  insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (own, 'freelancer', '{"first_name": "Ola"}', '{}', 100, now())
    on conflict (person_id, side) do update set missing = '{}', availability_confirmed_at = now();
  perform t_ok(dela_gig_wait_agency(own, gig, true)->>'reason' = 'owner_check_needed', 'the owner''s LinkedIn check must be asked for');
  insert into linkedin_checks (person_id, url, status) values (own, 'https://www.linkedin.com/in/ola-owner-9981', 'pending') returning id into li;
  perform t_ok(dela_gig_wait_agency(mate, gig, true)->>'reason' = 'not_found', 'a team member cannot make the agency''s gig wait');
  perform t_ok(dela_gig_wait_agency(own2, gig, true)->>'reason' = 'not_found', 'another agency cannot either');
  perform t_ok(dela_gig_wait_agency(own, gig2, true)->>'reason' = 'gig_needs_task', 'a gig Post would refuse cannot wait');
  r := dela_gig_wait_agency(own, gig, true);
  perform t_ok((r->>'waiting')::boolean and r->'needs' ? 'business_check_needed' and r->'needs' ? 'owner_not_verified', 'the gig waits for both checks: ' || r::text);
  perform t_ok((dela_gig_wait_agency(own, gig, true)->>'duplicate')::boolean, 'a second click changes nothing');
  perform t_ok(dela_gig_waiting_ids(own) = jsonb_build_array(gig) and dela_gig_waiting_ids(mate) = '[]'::jsonb, 'the waiting gig is listed for its owner only');
  -- The Team checks the business: the owner's check still waits, so the gig does too
  update organizations set business_checked_at = now(), business_checked_by = staff where id = org;
  perform t_ok((select status from gigs where id = gig) = 'draft' and (select state from gig_go_live where gig_id = gig) = 'waiting', 'one check of two: it keeps waiting');
  update linkedin_checks set status = 'verified', decided_at = now() where id = li;
  perform t_ok((select status from gigs where id = gig) = 'open' and (select state from gig_go_live where gig_id = gig) = 'live', 'both checks passed and the gig is open');
  perform t_ok(exists (select 1 from notifications where person_id = own and side = 'freelancer' and dedupe_key = 'golive:' || gig || ':in_app' and body like '%agency''s checks are done%'), 'the owner is told on their freelancer side, in the agency''s words');
  update linkedin_checks set status = 'verified' where id = li;
  perform t_ok((select count(*) from notifications where person_id = own and channel = 'in_app' and dedupe_key like 'golive:%') = 1, 'a second save of the check posts nothing twice');
  perform t_ok(dela_gig_wait_agency(own, gig2, true)->>'reason' = 'can_post_now', 'an agency that may post is told to post');
  -- After the check, the agency's name stays the checked one
  perform dela_start_agency_name(own, 'Renamed', 'TX');
  perform t_ok((select coalesce(nullif(business_name, ''), name) from organizations where id = org) = 'Ola Support LLC', 'after the business details are sent, the path does not rename the agency');

  -- ---------- 7. A listed test account: both checks pass at once, the gig posts without waiting ----------
  perform dela_test_member_set('tess96c@login.invalid', 'fl_business', 1, 'agency path test');
  orgt := dela_start_agency_prepare(tst);
  insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (tst, 'freelancer', '{"first_name": "Tess"}', '{}', 100, now())
    on conflict (person_id, side) do update set missing = '{}', availability_confirmed_at = now();
  perform dela_linkedin_submit(tst, 'https://www.linkedin.com/in/tess-test-9987');
  perform dela_agency_business_save(tst, 'Tess Support', 'CA');
  perform t_ok((select business_checked_at from organizations where id = orgt) is not null, 'a test account''s business details pass at once');
  perform t_ok(coalesce((dela_client_eligibility(tst, orgt)->>'can_post')::boolean, false), 'and the test agency may post at once: ' || dela_client_eligibility(tst, orgt)::text);

  -- ---------- 8. An owner who leaves Freelancer Business ----------
  update side_profiles set plan_code = 'fl_plus' where person_id = own2 and side = 'freelancer';
  perform t_ok(dela_start_agency_org(own2) is null and dela_start_set(own2, 'agency', '{"step": 2}')->>'reason' = 'agency_owner_only', 'an inactive agency has no agency path');
  update side_profiles set plan_code = 'fl_business' where person_id = own2 and side = 'freelancer';

  -- ---------- 9. The counts for the admin area ----------
  perform dela_start_set(own, 'agency', '{"step": 6, "done": true}');
  r := dela_admin_start_funnel(staff)->'sides'->'agency';
  perform t_ok(jsonb_array_length(r->'reached') = 5 and (r->>'started')::int >= 1 and (r->>'drafted')::int >= 1 and (r->>'finished')::int >= 1 and (r->>'team_invited')::int >= 1
    and (r->>'owner_check_passed')::int >= 1 and (r->>'business_checked')::int >= 1 and (r->>'gig_waited')::int >= 1 and (r->>'gig_live_by_itself')::int >= 1, 'the Team sees the agency counts: ' || r::text);
  perform t_ok((select first_value_at from start_progress where person_id = own and side = 'agency') is null, 'an agency profile that is not complete is not counted as a first value');
  perform t_ok(position(own::text in (dela_admin_start_funnel(staff))::text) = 0, 'counts only, no member ids');

  -- Leave the database as it was for the suites that follow
  delete from test_members where email = 'tess96c@login.invalid';
  update settings set value = v_li where key = 'verify.freelancer_linkedin' and v_li is not null;
  update staff_roles set revoked_at = now() where person_id = staff;
  update feature_switches set state = v_switch where key = 'guided_onboarding';
  update feature_switches f set state = v_before->>f.key where f.key in ('profiles', 'agency_team', 'agency_hiring', 'flex_gigs', 'freelancer_verification');
end $$;
rollback;
select 'agency path tests passed' as result;
