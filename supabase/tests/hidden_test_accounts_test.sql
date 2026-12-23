-- Step 111 tests (docs/briefs/step-111-hidden-test-accounts.md): test accounts are not shown in Talent and are never
-- recommended to members; test accounts see only each other and the admins; the admins see everyone. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  ra uuid; rf uuid; ta uuid; tf uuid; adm uuid; vw uuid; org uuid; pb uuid; real_gig uuid; test_gig uuid; r jsonb; v_before jsonb; p uuid; n int;
  ids text[];
begin
  select jsonb_object_agg(key, state) into v_before from feature_switches;
  update feature_switches set state = 'everyone' where key in ('profiles', 'flex_gigs', 'talent_search', 'public_gigs', 'gig_alerts');

  insert into people (bd_member_id, display_name, email) values (99111, 'Rita Real Attorney', 'rita111@login.invalid') returning id into ra;
  insert into people (bd_member_id, display_name, email) values (99112, 'Finn Real Freelancer', 'finn111@login.invalid') returning id into rf;
  insert into people (bd_member_id, display_name, email) values (99113, 'Tara Test Attorney', 'tara111@login.invalid') returning id into ta;
  insert into people (bd_member_id, display_name, email) values (99114, 'Ted Test Freelancer', 'ted111@login.invalid') returning id into tf;
  insert into people (bd_member_id, display_name, email) values (99115, 'Ann Admin', 'ann111@login.invalid') returning id into adm;
  insert into people (bd_member_id, display_name, email) values (99116, 'Val Viewer', 'val111@login.invalid') returning id into vw;
  insert into staff_roles (person_id, role) values (adm, 'owner');
  perform dela_ensure_side(ra, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(ta, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(vw, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(adm, 'attorney', 'att_pro', 'staff_grant');
  foreach p in array array[rf, tf, adm] loop
    perform dela_ensure_side(p, 'freelancer', 'fl_pro', 'staff_grant');
    insert into member_profiles (person_id, side, body, missing, score, availability, availability_confirmed_at)
      values (p, 'freelancer', '{"first_name": "F", "headline": "Intake help", "skills": ["Intake"], "software": ["Clio"]}', '{}', 100, 'available', now())
      on conflict (person_id, side) do update set body = excluded.body, missing = '{}', availability = 'available', availability_confirmed_at = now();
    update side_profiles set readiness_state = 'match_ready', status = 'active' where person_id = p and side = 'freelancer';
  end loop;

  -- ---------- 1. Marking ----------
  r := dela_test_account_add('TARA111@login.invalid', null, 'att_pro', 'step 111 test');
  perform t_ok((r->>'ok')::boolean, 'an account is marked by email: ' || r::text);
  perform t_ok((dela_test_account_add('tara111@login.invalid', null, null)->>'duplicate')::boolean, 'marking twice is one entry');
  perform t_ok((dela_test_account_add(null, 99114, 'fl_pro', 'step 111 test')->>'ok')::boolean, 'an account is marked by website member id');
  perform t_ok((dela_test_account_add(null, null, null)->>'reason') = 'email_or_member_needed', 'an empty entry is refused');
  perform t_ok((dela_test_account_add('x111@login.invalid', null, 'no_such_plan')->>'reason') = 'bad_plan', 'an unknown plan is refused');
  perform t_ok(dela_test_account(ta) and dela_test_account(tf) and not dela_test_account(ra) and not dela_test_account(rf), 'only the marked accounts are test accounts');
  perform t_ok((select bd_member_id from test_accounts where email = 'tara111@login.invalid' and removed_at is null) = 99113, 'the email entry belongs to the first website account from then on');
  perform t_ok(dela_test_member(ta) and dela_test_member(tf) and not dela_test_member(ra), 'a test account is a test member (no payments, checks passed), with no end date');
  perform t_ok(exists (select 1 from access_list where bd_member_id = 99113 and revoked_at is null), 'a test account is on the Access list');
  -- A new account on the website's hidden plan, which Dela AI does not list: marked first, it gets its workspace at sign-in
  perform dela_test_account_add('nina111@login.invalid', null, 'fl_business', 'step 111 test');
  insert into people (bd_member_id, display_name, email) values (99117, 'Nina New', 'Nina111@login.invalid') returning id into p;
  perform t_ok((select plan_code from side_profiles where person_id = p and side = 'freelancer') = 'fl_business' and dela_may_open(p),
    'a marked account gets its workspace, its plan and access the moment it arrives');
  perform t_ok(exists (select 1 from audit_log where action = 'test_account_marked'), 'marking is in the audit log');
  perform t_ok((dela_test_viewer_set(99116, true, 'Michelle')->>'ok')::boolean, 'a viewer is added');
  perform t_ok(dela_test_viewer(vw) and dela_test_viewer(adm) and not dela_test_viewer(ra),
    'the admins: the Lawfecta Team and the viewer list');
  perform t_ok((dela_test_viewer_set(99999999, true)->>'reason') = 'not_found', 'an unknown member cannot be made a viewer');

  -- ---------- 2. Who sees whom ----------
  perform t_ok(not dela_can_see(ra, tf) and not dela_can_see(rf, ta), 'a member does not see a test account');
  perform t_ok(dela_can_see(ta, tf) and dela_can_see(tf, ta), 'test accounts see each other');
  perform t_ok(not dela_can_see(ta, rf) and not dela_can_see(tf, ra), 'a test account does not see members');
  perform t_ok(dela_can_see(adm, tf) and dela_can_see(vw, tf) and dela_can_see(tf, adm) and dela_can_see(tf, vw), 'admins see test accounts and are seen by them');
  perform t_ok(dela_can_see(ra, rf) and dela_can_see(adm, rf), 'members see members as before');

  -- ---------- 3. Talent ----------
  r := dela_talent_search(ra, '{"limit": 50}');
  select array_agg(x->>'person_id') into ids from jsonb_array_elements(r->'people') x;
  perform t_ok(rf::text = any(ids) and adm::text = any(ids) and not (tf::text = any(ids)), 'a member''s Talent has no test account: ' || r::text);
  perform t_ok((r->>'total')::int = cardinality(ids), 'the count leaves the test account out too');
  r := dela_talent_search(ta, '{"limit": 50}');
  select array_agg(x->>'person_id') into ids from jsonb_array_elements(r->'people') x;
  perform t_ok(tf::text = any(ids) and adm::text = any(ids) and not (rf::text = any(ids)), 'a test attorney''s Talent has the test freelancer and the admin only: ' || r::text);
  r := dela_talent_search(adm, '{"limit": 50}');
  select array_agg(x->>'person_id') into ids from jsonb_array_elements(r->'people') x;
  perform t_ok(tf::text = any(ids) and rf::text = any(ids), 'an admin''s Talent has everyone');
  r := dela_talent_search(vw, '{"limit": 50}');
  select array_agg(x->>'person_id') into ids from jsonb_array_elements(r->'people') x;
  perform t_ok(tf::text = any(ids) and rf::text = any(ids), 'a listed viewer''s Talent has everyone');

  -- ---------- 4. Recommendations: a gig's matches ----------
  org := dela_side_org(ra, 'attorney');
  insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values (org, 'SOP', 'approved', 1, 1, 100, 't111-pb', ra) returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, '{"title": "SOP", "steps": [{"text": "a"}]}', ra);
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (org, ra, pb, 1, 'Real gig 111', '{"task": "x", "tools": ["Clio"], "skills": ["Intake"]}', 30000, 90000, 'open', now(), now() + interval '14 days', 't111-g1', 'public') returning id into real_gig;
  org := dela_side_org(ta, 'attorney');
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (org, ta, pb, 1, 'Test gig 111', '{"task": "x", "tools": ["Clio"], "skills": ["Intake"]}', 30000, 90000, 'open', now(), now() + interval '14 days', 't111-g2', 'public') returning id into test_gig;
  perform dela_gig_match_refresh(real_gig);
  perform dela_gig_match_refresh(test_gig);
  perform t_ok(exists (select 1 from gig_matches where gig_id = real_gig and person_id = rf) and not exists (select 1 from gig_matches where gig_id = real_gig and person_id = tf),
    'a member''s gig recommends members, never a test freelancer');
  perform t_ok(exists (select 1 from gig_matches where gig_id = test_gig and person_id = tf) and not exists (select 1 from gig_matches where gig_id = test_gig and person_id = rf),
    'a test gig recommends the test freelancer, never a member');
  perform t_ok(exists (select 1 from gig_matches where gig_id = real_gig and person_id = adm) and exists (select 1 from gig_matches where gig_id = test_gig and person_id = adm),
    'the admin can be matched to both');
  -- A match stored before the account was marked is not shown either
  insert into gig_matches (gig_id, person_id, fit, tier, boost, reasons) values (real_gig, tf, 90, 2, 0, array['old']);
  r := dela_gig_matches(ra, real_gig, false);
  perform t_ok((r->>'ok')::boolean and not exists (select 1 from jsonb_array_elements(r->'matches') x where x->>'person_id' = tf::text)
    and exists (select 1 from jsonb_array_elements(r->'matches') x where x->>'person_id' = rf::text), 'the attorney''s list of matches leaves the old test match out: ' || r::text);

  -- ---------- 5. Recommendations: the freelancer's Work ----------
  insert into gig_matches (gig_id, person_id, fit, tier, boost, reasons) values (test_gig, rf, 90, 2, 0, array['old']);
  r := dela_work(rf);
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'matches') x where x->>'id' = test_gig::text)
    and not exists (select 1 from jsonb_array_elements(r->'open_gigs') x where x->>'id' = test_gig::text), 'a member is never shown a test gig on Work: ' || r::text);
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'matches') x where x->>'id' = real_gig::text), 'a member still sees the member''s gig: ' || r::text);
  r := dela_work(tf);
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'matches') x where x->>'id' = real_gig::text)
    and not exists (select 1 from jsonb_array_elements(r->'open_gigs') x where x->>'id' = real_gig::text), 'a test freelancer is never shown a member''s gig on Work: ' || r::text);
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'matches') x where x->>'id' = test_gig::text), 'a test freelancer sees the test gig: ' || r::text);

  -- ---------- 6. The gig alert ----------
  r := dela_gig_alerts_send(jsonb_build_object('gig_id', test_gig));
  perform t_ok(not exists (select 1 from gig_alerts_sent where gig_id = test_gig and person_id = rf), 'no alert about a test gig reaches a member');

  -- ---------- 7. Unmarking brings the account back ----------
  perform dela_test_account_remove((select id from test_accounts where bd_member_id = 99114 and removed_at is null));
  perform t_ok(not dela_test_account(tf) and dela_can_see(ra, tf), 'unmarked, the account is a member again');
  perform t_ok((dela_test_account_remove(-1)->>'duplicate')::boolean, 'removing nothing is harmless');

  update feature_switches f set state = v_before->>f.key where f.key in ('profiles', 'flex_gigs', 'talent_search', 'public_gigs', 'gig_alerts');
end $$;
rollback;
select 'hidden test accounts tests passed' as result;
