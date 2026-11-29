-- Step 96d tests (docs/briefs/step-96d-nudges.md): the one next thing, the reminder emails that name it, and proposals
-- sent while the LinkedIn check is with the Lawfecta Team (decision 1), in the database.
-- Both switches are created off; at "staff" they reach the Team and the listed test accounts only. The next thing
-- follows the order of the plan; the reminder names it, links to it, stops when nothing is left and comes once per
-- day; a freelancer waiting only for the check opens a public gig and sends; choosing waits for the check; the
-- attorney is told when it is decided. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  fl uuid; out1 uuid; tst uuid; att uuid; rev uuid; org uuid; pb uuid; gig uuid; li uuid; pr uuid; r jsonb; nx jsonb; n int;
  v_before jsonb;
begin
  perform t_ok((select state from feature_switches where key = 'onboarding_nudges') is not null, 'the switch onboarding_nudges exists');
  perform t_ok((select state from feature_switches where key = 'proposals_while_checking') is not null, 'the switch proposals_while_checking exists');
  select jsonb_object_agg(key, state) into v_before from feature_switches;
  update feature_switches set state = 'everyone' where key in ('profiles', 'flex_gigs', 'freelancer_verification', 'public_gigs');
  update feature_switches set state = 'off' where key in ('onboarding_nudges', 'proposals_while_checking', 'guided_onboarding');
  update settings set value = 'true' where key = 'verify.freelancer_linkedin';
  update settings set value = '[2, 7]'::jsonb where key = 'onboarding.reminder_days';
  insert into people (bd_member_id, display_name, email) values (9941, 'Nell Nudge', 'nell96d@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9942, 'Oz Outside', 'oz96d@login.invalid') returning id into out1;
  insert into people (bd_member_id, display_name, email) values (9943, 'Tia Test', 'tia96d@login.invalid') returning id into tst;
  insert into people (bd_member_id, display_name, email) values (9944, 'Abe Attorney', 'abe96d@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9945, 'Rae Reviewer', 'rae96d@login.invalid') returning id into rev;
  insert into staff_roles (person_id, role) values (fl, 'support'), (rev, 'owner');
  perform dela_ensure_side(fl, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(out1, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(tst, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_test_member_set('tia96d@login.invalid', 'fl_plus', 1, '96d test');

  -- Off: nothing for anyone
  perform t_ok(dela_next_thing(fl, 'freelancer') is null, 'off: no next thing for the Team');
  perform t_ok(not dela_nudges_on(fl) and not dela_checking_send_on(fl), 'off: neither switch reaches the Team');
  -- At "staff": the Team and the listed test accounts only
  update feature_switches set state = 'staff' where key in ('onboarding_nudges', 'proposals_while_checking');
  perform t_ok(dela_nudges_on(fl) and dela_nudges_on(tst) and not dela_nudges_on(out1), 'staff: the Team and a test account, nobody else');
  perform t_ok(dela_checking_send_on(fl) and not dela_checking_send_on(out1), 'decision 1 has the same reach');
  perform t_ok(dela_next_thing(out1, 'freelancer') is null, 'someone outside the reach gets nothing');
  perform t_ok(dela_next_thing(fl, 'attorney') is null, 'a side the person does not have gets nothing');
  perform t_ok(dela_next_thing(fl, 'admin') is null, 'an unknown side gets nothing');

  -- The order: a missing detail, the check, availability, the wait, the photo
  nx := dela_next_thing(fl, 'freelancer');
  perform t_ok(nx->>'key' = 'field-first_name' and (nx->>'left')::int = 12 and nx->>'link' = '/dela?tab=home&next=field-first_name&side=freelancer', 'first, the first missing detail: ' || nx::text);
  insert into member_profiles (person_id, side, body, missing, score) values (fl, 'freelancer', jsonb_build_object('first_name', 'Nell', 'linkedin', 'https://www.linkedin.com/in/nell-96d'), '{}', 100)
    on conflict (person_id, side) do update set body = excluded.body, missing = '{}';
  perform dela_profile_refresh(fl, 'freelancer');
  update member_profiles set missing = '{}' where person_id = fl and side = 'freelancer';
  perform dela_profile_refresh(fl, 'freelancer');
  nx := dela_next_thing(fl, 'freelancer');
  perform t_ok(nx->>'kind' = 'linkedin' and nx->>'url' = 'https://www.linkedin.com/in/nell-96d' and (nx->>'email')::boolean, 'then the check, with the address from the profile: ' || nx::text);
  perform t_ok(nx->>'gain' like '%within 2 business days.', 'the expected time comes from verify.target_business_days');
  r := dela_linkedin_submit(fl, 'https://www.linkedin.com/in/nell-96d');
  perform t_ok((r->>'ok')::boolean, 'the check is sent: ' || r::text);
  perform t_ok(dela_next_thing(fl, 'freelancer')->>'kind' = 'availability', 'then availability');
  perform dela_profile_availability(fl, 'available');
  nx := dela_next_thing(fl, 'freelancer');
  perform t_ok(nx->>'kind' = 'waiting' and not (nx->>'email')::boolean and nx->>'gain' like '%You can send proposals now.', 'then the wait, never emailed, saying proposals are open: ' || nx::text);
  perform t_ok(dela_fl_checking_ready(fl) and not dela_fl_checking_ready(out1), 'only the check is missing');

  -- An attorney's open public gig
  insert into member_profiles (person_id, side, body, missing, score) values (att, 'attorney', '{"first_name": "Abe"}', '{}', 100) on conflict do nothing;
  insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values (att, 'n96d-l', 'TX', 'N96D', 'N96D', 'Abe Attorney', 'video', 'verified');
  perform dela_profile_refresh(att, 'attorney');
  org := dela_side_org(att, 'attorney');
  insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values (org, 'SOP', 'approved', 1, 1, 100, 'n96d-pb', att) returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, '{"title": "SOP", "steps": [{"text": "a"}]}', att);
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (org, att, pb, 1, 'Gig for 96d', '{"task": "x"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'n96d-g', 'public') returning id into gig;

  -- Decision 1: the strict rule is unchanged; the sending rule lets the check be pending
  perform t_ok(dela_freelancer_eligible(fl, gig) = 'not_match_ready', 'the strict rule (used to choose) is unchanged');
  perform t_ok(dela_freelancer_eligible_send(fl, gig) = '' and dela_gig_access(fl, gig) = 'public', 'within the reach, the waiting freelancer opens the gig and may send');
  update feature_switches set state = 'off' where key = 'proposals_while_checking';
  perform t_ok(dela_freelancer_eligible_send(fl, gig) = 'not_match_ready' and dela_gig_access(fl, gig) = '', 'switch off: as before');
  update feature_switches set state = 'staff' where key = 'proposals_while_checking';
  r := dela_proposal_send(fl, gig, '{"price_cents": 50000, "included": "All of it", "schedule": "5 days", "request_id": "n96d-p"}'::jsonb, false);
  perform t_ok((r->>'ok')::boolean and (r->>'checking')::boolean, 'sent while the check is pending: ' || r::text);
  pr := (r->>'id')::uuid;
  r := dela_proposal_send(fl, gig, '{"price_cents": 50000, "included": "All of it", "schedule": "5 days", "request_id": "n96d-p"}'::jsonb, false);
  perform t_ok((r->>'duplicate')::boolean, 'sent twice: one proposal');
  perform t_ok((select sent_while_checking from proposals where id = pr), 'the proposal remembers it went out during the check');
  r := dela_gig_proposals(att, gig);
  perform t_ok(r->'proposals'->0->>'check' = 'in_progress', 'the attorney sees the check in progress: ' || (r->'proposals')::text);
  perform t_ok(dela_proposal_select(att, pr)->>'reason' = 'check_in_progress', 'and cannot choose yet');
  perform t_ok(dela_proposal_select(out1, pr)->>'reason' = 'not_found', 'someone else cannot choose it at all');
  -- The Team passes the check: the attorney is told once, and chooses
  select id into li from linkedin_checks where person_id = fl and status = 'pending';
  r := dela_admin_linkedin_decide(rev, li, 'verified', true, true, '');
  perform t_ok(coalesce((r->>'ok')::boolean, true), 'the Team passes it: ' || r::text);
  select count(*) into n from notifications where person_id = att and dedupe_key = 'propchk:' || pr || ':verified:in_app';
  perform t_ok(n = 1, 'the attorney gets one notice that the check passed');
  perform t_ok(dela_gig_proposals(att, gig)->'proposals'->0->>'check' is null, 'no badge once it has passed');
  r := dela_proposal_select(att, pr);
  perform t_ok((r->>'ok')::boolean, 'now the attorney chooses it: ' || r::text);
  perform t_ok(dela_next_thing(fl, 'freelancer')->>'kind' = 'photo', 'a passed check is not nudged; the optional photo is next');
  update member_profiles set body = body || '{"avatar": "a1.png"}' where person_id = fl and side = 'freelancer';
  perform t_ok(dela_next_thing(fl, 'freelancer') is null, 'nothing left: no card');

  -- The reminder: names the next thing, links to it, once per day, nothing when nothing is actionable
  update side_profiles set created_at = now() - interval '2 days 1 hour' where person_id in (fl, tst, out1) and side = 'freelancer';
  perform dela_guide_daily();
  perform dela_guide_daily();
  select count(*) into n from notifications where person_id = tst and kind = 'guide_reminder' and channel = 'email';
  perform t_ok(n = 1, 'the test account gets one day 2 email, even if the job runs twice');
  perform t_ok((select title from notifications where person_id = tst and kind = 'guide_reminder' and channel = 'email') = 'One thing left: Add your first name', 'it names the one thing');
  perform t_ok((select link from notifications where person_id = tst and kind = 'guide_reminder' and channel = 'email') = '/dela?tab=home&next=field-first_name&side=freelancer', 'and links straight to it');
  perform t_ok(not exists (select 1 from notifications where person_id = tst and kind = 'guide_reminder' and body like '%The button opens%'), 'the words fit the notice and the email (no "The button")');
  perform t_ok(not exists (select 1 from notifications where person_id = fl and kind = 'guide_reminder'), 'nothing left: no email');
  perform t_ok(not exists (select 1 from notifications where person_id = out1 and kind = 'guide_reminder' and title like 'One thing left%'), 'outside the reach: never the new email');

  update feature_switches f set state = v_before->>f.key where f.key in ('profiles', 'flex_gigs', 'freelancer_verification', 'public_gigs', 'onboarding_nudges', 'proposals_while_checking', 'guided_onboarding');
end $$;
rollback;
select 'nudges tests passed' as result;
