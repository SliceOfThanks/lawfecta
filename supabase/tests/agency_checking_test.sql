-- Fixes from the ChatGPT check of step 96c, 2026-11-30 (docs/tests/reports/check-96c-report-2026-11-30.md), in the database.
--   1. A changed LinkedIn address is sent for a new check (dela_linkedin_follow); the same address sends nothing.
--   2. Within the reach of proposals_while_checking, an agency owner whose own check is with the Team can be named on
--      the agency's proposal; the proposal is sent during the check; the attorney sees it and cannot choose it until
--      every named person has passed; a check that does not pass is told. Outside the reach nothing changes.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  own uuid; mate uuid; nov uuid; att uuid; rev uuid; tst uuid; org uuid; aorg uuid; pb uuid; gig uuid; gig2 uuid; gig3 uuid; inv uuid; li uuid; li2 uuid; pr uuid; pr2 uuid; r jsonb; t jsonb; n int;
begin
  update feature_switches set state = 'everyone' where key in ('profiles', 'agency_team', 'agency_hiring', 'flex_gigs', 'freelancer_verification', 'public_gigs', 'guided_onboarding');
  update feature_switches set state = 'off' where key = 'proposals_while_checking';
  update settings set value = 'true' where key = 'verify.freelancer_linkedin';
  insert into people (bd_member_id, display_name, email) values (9921, 'Ona Owner', 'ona96f@login.invalid') returning id into own;
  insert into people (bd_member_id, display_name, email) values (9922, 'Max Mate', 'max96f@login.invalid') returning id into mate;
  insert into people (bd_member_id, display_name, email) values (9923, 'Nia Novice', 'nia96f@login.invalid') returning id into nov;
  insert into people (bd_member_id, display_name, email) values (9924, 'Ada Attorney', 'ada96f@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9925, 'Rex Reviewer', 'rex96f@login.invalid') returning id into rev;
  insert into people (bd_member_id, display_name, email) values (9926, 'Tom Test', 'tom96f@login.invalid') returning id into tst;
  insert into staff_roles (person_id, role) values (rev, 'owner');
  perform dela_ensure_side(own, 'freelancer', 'fl_business', 'staff_grant');
  perform dela_ensure_side(mate, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(nov, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(tst, 'freelancer', 'fl_plus', 'staff_grant');
  insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values
    (own, 'freelancer', '{"first_name": "Ona", "linkedin": "https://www.linkedin.com/in/ona-owner-old"}', '{}', 100, now()),
    (mate, 'freelancer', '{"first_name": "Max"}', '{}', 100, now()),
    (nov, 'freelancer', '{"first_name": "Nia"}', '{}', 100, now()),
    (tst, 'freelancer', '{"first_name": "Tom", "linkedin": "https://www.linkedin.com/in/tom-test-old"}', '{}', 100, now());

  -- ---------- 1. A changed LinkedIn address ----------
  perform t_ok((dela_linkedin_follow(own)->>'sent')::boolean is false, 'no check yet: the profile save sends nothing (the member''s own button does)');
  r := dela_linkedin_submit(own, 'https://www.linkedin.com/in/ona-owner-old');
  select id into li from linkedin_checks where person_id = own and status = 'pending';
  perform t_ok(li is not null, 'the old check waits: ' || r::text);
  r := dela_linkedin_follow(own);
  perform t_ok((r->>'sent')::boolean is false and r->>'status' = 'pending', 'the same address: nothing new is sent: ' || r::text);
  update member_profiles set body = body || '{"linkedin": "linkedin.com/in/ona-owner-old/"}' where person_id = own and side = 'freelancer';
  perform t_ok((dela_linkedin_follow(own)->>'sent')::boolean is false, 'the same address written another way is the same address');
  update member_profiles set body = body || '{"linkedin": "https://www.linkedin.com/in/ona-owner-new"}' where person_id = own and side = 'freelancer';
  r := dela_linkedin_follow(own);
  perform t_ok((r->>'sent')::boolean and r->>'status' = 'pending', 'a new address is sent for a new check: ' || r::text);
  perform t_ok((select status from linkedin_checks where id = li) = 'withdrawn', 'the old check is withdrawn');
  perform t_ok((select url from linkedin_checks where person_id = own and status = 'pending') = 'https://www.linkedin.com/in/ona-owner-new', 'the waiting check is for the new address');
  perform t_ok((dela_linkedin_follow(own)->>'sent')::boolean is false and (select count(*) from linkedin_checks where person_id = own) = 2, 'a second save sends nothing more');
  -- needs_more follows too
  update linkedin_checks set status = 'needs_more' where person_id = own and status = 'pending';
  update member_profiles set body = body || '{"linkedin": "https://www.linkedin.com/in/ona-owner-third"}' where person_id = own and side = 'freelancer';
  perform t_ok((dela_linkedin_follow(own)->>'sent')::boolean, 'a check that needs more follows a new address too');
  -- A test account: the new check passes at once
  perform dela_test_member_set('tom96f@login.invalid', 'fl_plus', 1, 'fix 96c test');
  -- An older check from before the account was listed (as on the site): made without the test pass
  perform set_config('session_replication_role', 'replica', true);
  insert into linkedin_checks (person_id, url, status) values (tst, 'https://www.linkedin.com/in/tom-test-old', 'pending');
  perform set_config('session_replication_role', 'origin', true);
  update member_profiles set body = body || '{"linkedin": "https://www.linkedin.com/in/tom-test-new"}' where person_id = tst and side = 'freelancer';
  r := dela_linkedin_follow(tst);
  perform t_ok((r->>'sent')::boolean and r->>'status' = 'verified', 'a listed test account''s new check passes at once: ' || r::text);
  -- A passed check is left alone
  update member_profiles set body = body || '{"linkedin": "https://www.linkedin.com/in/tom-test-other"}' where person_id = tst and side = 'freelancer';
  perform t_ok((dela_linkedin_follow(tst)->>'sent')::boolean is false and (select count(*) from linkedin_checks where person_id = tst and status = 'verified') = 1, 'a passed check is not replaced by a profile save');

  -- ---------- 2. An agency proposal while a check is with the Team ----------
  -- Back to one waiting check for the owner
  update linkedin_checks set status = 'withdrawn' where person_id = own;
  insert into linkedin_checks (person_id, url, status) values (own, 'https://www.linkedin.com/in/ona-owner-new', 'pending') returning id into li;
  perform dela_profile_refresh(own, 'freelancer');
  org := dela_start_agency_prepare(own);
  perform t_ok(org is not null, 'the owner has an agency');
  update organizations set seat_limit_override = 5 where id = org;
  perform dela_agency_invite(own, 'max96f@login.invalid', 'member');
  select id into inv from agency_invites where person_id = mate and status = 'sent';
  perform dela_agency_invite_answer(mate, inv, true);
  perform dela_agency_invite(own, 'nia96f@login.invalid', 'member');
  select id into inv from agency_invites where person_id = nov and status = 'sent';
  perform dela_agency_invite_answer(nov, inv, true);
  insert into linkedin_checks (person_id, url, status) values (mate, 'https://www.linkedin.com/in/max-mate-96f', 'verified');
  insert into linkedin_checks (person_id, url, status) values (nov, 'https://www.linkedin.com/in/nia-novice-96f', 'pending') returning id into li2;
  perform dela_profile_refresh(own, 'freelancer'); perform dela_profile_refresh(mate, 'freelancer'); perform dela_profile_refresh(nov, 'freelancer');
  -- The attorney's open public gigs
  insert into member_profiles (person_id, side, body, missing, score) values (att, 'attorney', '{"first_name": "Ada"}', '{}', 100) on conflict do nothing;
  insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values (att, 'f96c-l', 'TX', 'F96C', 'F96C', 'Ada Attorney', 'video', 'verified');
  perform dela_profile_refresh(att, 'attorney');
  aorg := dela_side_org(att, 'attorney');
  insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values (aorg, 'SOP', 'approved', 1, 1, 100, 'f96c-pb', att) returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, '{"title": "SOP", "steps": [{"text": "a"}]}', att);
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (aorg, att, pb, 1, 'Gig one', '{"task": "x"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'f96c-g1', 'public') returning id into gig;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (aorg, att, pb, 1, 'Gig two', '{"task": "x"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'f96c-g2', 'public') returning id into gig2;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (aorg, att, pb, 1, 'Gig three', '{"task": "x"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'f96c-g3', 'public') returning id into gig3;

  -- Outside the reach: only verified members can be named, as before
  t := dela_proposal_options(own, gig)->'agencies'->0->'team';
  perform t_ok(jsonb_array_length(t) = 1 and t->0->>'person_id' = mate::text, 'switch off: only the verified member can be named: ' || t::text);
  r := dela_proposal_send_agency(mate, gig, jsonb_build_object('price_cents', 50000, 'included', 'All', 'schedule', '5 days', 'agency_org', org, 'team', jsonb_build_array(jsonb_build_object('person_id', own))), false);
  perform t_ok(r->>'reason' = 'agency_managers_only', 'a member who is not a manager cannot send for the agency');

  -- Within the reach: the owner and the member whose check waits can be named, marked as checking
  update feature_switches set state = 'everyone' where key = 'proposals_while_checking';
  t := dela_proposal_options(own, gig)->'agencies'->0;
  perform t_ok(jsonb_array_length(t->'team') = 3 and (t->>'checking_on')::boolean, 'within the reach: three people can be named: ' || t::text);
  perform t_ok((select bool_and(((x->>'checking')::boolean) = (x->>'person_id' in (own::text, nov::text))) from jsonb_array_elements(t->'team') x), 'the owner and the waiting member are marked as checking: ' || (t->'team')::text);
  perform t_ok(jsonb_array_length(dela_agency_pickable(org)) = 1, 'who may work on an engagement stays the verified members only');
  r := dela_proposal_send_agency(own, gig, jsonb_build_object('price_cents', 50000, 'included', 'All of it', 'schedule', '5 days', 'request_id', 'f96c-p1', 'agency_org', org,
    'team', jsonb_build_array(jsonb_build_object('person_id', own, 'role', 'Lead'))), false);
  perform t_ok((r->>'ok')::boolean and (r->>'checking')::boolean and (r->>'agency')::boolean, 'the owner names themselves and sends during the check: ' || r::text);
  pr := (r->>'id')::uuid;
  r := dela_proposal_send_agency(own, gig, jsonb_build_object('price_cents', 50000, 'included', 'All of it', 'schedule', '5 days', 'request_id', 'f96c-p1', 'agency_org', org,
    'team', jsonb_build_array(jsonb_build_object('person_id', own, 'role', 'Lead'))), false);
  perform t_ok((r->>'duplicate')::boolean and (select count(*) from proposals where gig_id = gig) = 1, 'sent twice: one proposal');
  perform t_ok((select sent_while_checking and agency_org = org from proposals where id = pr), 'the proposal is the agency''s and remembers the check');
  perform t_ok(exists (select 1 from notifications where person_id = att and dedupe_key like 'gigprop:' || pr || '%' and body like '%LinkedIn check is in progress%'), 'the attorney''s notice says the check is in progress');
  r := dela_gig_proposals(att, gig);
  perform t_ok(r->'proposals'->0->>'check' = 'in_progress', 'the attorney sees the check in progress: ' || (r->'proposals')::text);
  perform t_ok(dela_proposals_agency(att, gig)->pr::text->'team'->0->>'check' = 'in_progress', 'and beside the person''s name');
  perform t_ok(dela_proposal_select(att, pr)->>'reason' = 'team_check_in_progress', 'the attorney cannot choose it yet');

  -- A verified owner names a member whose check waits: the proposal waits for that member
  r := dela_proposal_send_agency(own, gig2, jsonb_build_object('price_cents', 40000, 'included', 'All of it', 'schedule', '4 days', 'request_id', 'f96c-p2', 'agency_org', org,
    'team', jsonb_build_array(jsonb_build_object('person_id', mate), jsonb_build_object('person_id', nov))), false);
  perform t_ok((r->>'ok')::boolean and (r->>'checking')::boolean, 'a member whose check waits makes the proposal wait too: ' || r::text);
  pr2 := (r->>'id')::uuid;
  -- Someone outside the team, or a member with no check at all, is refused at the moment of sending
  update linkedin_checks set status = 'withdrawn' where person_id = nov;
  perform dela_profile_refresh(nov, 'freelancer');
  r := dela_proposal_send_agency(own, gig3, jsonb_build_object('price_cents', 40000, 'included', 'All', 'schedule', '4 days', 'request_id', 'f96c-p3', 'agency_org', org,
    'team', jsonb_build_array(jsonb_build_object('person_id', nov))), false);
  perform t_ok(r->>'reason' = 'team_member_not_ready', 'a member with no waiting check cannot be named: ' || r::text);
  r := dela_proposal_send_agency(own, gig3, jsonb_build_object('price_cents', 40000, 'included', 'All', 'schedule', '4 days', 'request_id', 'f96c-p3', 'agency_org', org,
    'team', jsonb_build_array(jsonb_build_object('person_id', att))), false);
  perform t_ok(r->>'reason' = 'team_member_not_ready', 'someone outside the team cannot be named');
  update linkedin_checks set status = 'pending' where id = li2;
  perform dela_profile_refresh(nov, 'freelancer');

  -- The owner's check passes: the first proposal can be chosen; the second still waits for Nia
  r := dela_admin_linkedin_decide(rev, li, 'verified', true, true, '');
  perform t_ok(coalesce((r->>'ok')::boolean, true), 'the Team passes the owner''s check: ' || r::text);
  select count(*) into n from notifications where person_id = att and dedupe_key = 'propchk:' || pr || ':' || own || ':verified:in_app' and body like 'You can choose the agency''s proposal%';
  perform t_ok(n = 1, 'the attorney is told once that the proposal can be chosen');
  perform t_ok(exists (select 1 from notifications where person_id = att and dedupe_key = 'propchk:' || pr2 || ':' || own || ':verified:in_app' and body like '%still waits for another LinkedIn check%'), 'the second proposal (the owner sent it) says it still waits for another check');
  perform t_ok(dela_gig_proposals(att, gig)->'proposals'->0->>'check' is null, 'no badge once every check has passed');
  perform t_ok(dela_gig_proposals(att, gig2)->'proposals'->0->>'check' = 'in_progress', 'the second proposal still shows the check in progress');
  perform t_ok(dela_proposal_select(att, pr2)->>'reason' = 'team_check_in_progress', 'and cannot be chosen');
  r := dela_proposal_select(att, pr);
  perform t_ok((r->>'ok')::boolean, 'the attorney chooses the first proposal: ' || r::text);
  perform t_ok((dela_proposal_select(att, pr)->>'duplicate')::boolean, 'choosing twice changes nothing');
  -- Nia's check does not pass: the attorney is told, and the proposal cannot be chosen
  r := dela_admin_linkedin_decide(rev, li2, 'not_verified', false, false, 'The name does not match.');
  perform t_ok(exists (select 1 from notifications where person_id = att and dedupe_key = 'propchk:' || pr2 || ':' || nov || ':not_verified:in_app' and title = 'Nia''s LinkedIn check did not pass'), 'the attorney is told the check did not pass');
  perform t_ok(dela_gig_proposals(att, gig2)->'proposals'->0->>'check' = 'not_passed', 'the badge says not passed');
  perform t_ok(dela_proposal_select(att, pr2)->>'reason' = 'team_check_not_passed', 'and it cannot be chosen');
  perform t_ok(dela_proposal_select(own, pr2)->>'reason' = 'not_found', 'the agency cannot choose its own proposal');
end $$;
rollback;
select 'agency checking tests passed' as result;
