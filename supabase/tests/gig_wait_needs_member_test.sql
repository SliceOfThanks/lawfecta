-- QA review 2026-11-30, finding S1 (migration 0196): a gig that waits to go live, whose license (attorney) or agency
-- check (business details, the owner's LinkedIn check) is decided "Not verified", "More needed" or "Ask for a change",
-- keeps waiting, says the check needs the member first, and the member gets one notice. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare
  att uuid; own uuid; staff uuid; org uuid; aorg uuid; pb uuid; apb uuid; gig uuid; agig uuid; lic uuid; lic2 uuid; li uuid; li2 uuid; r jsonb;
begin
  update feature_switches set state = 'everyone' where key in ('profiles', 'attorney_verification', 'flex_gigs', 'guided_onboarding', 'agency_team', 'agency_hiring', 'freelancer_verification');
  update settings set value = 'true' where key = 'verify.freelancer_linkedin';
  insert into people (bd_member_id, display_name, email) values (9991, 'Ida Attorney', 'ida-s1@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9992, 'Oma Owner', 'oma-s1@login.invalid') returning id into own;
  insert into people (bd_member_id, display_name, email) values (9993, 'Sam Support', 'sam-s1@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'support');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(own, 'freelancer', 'fl_business', 'staff_grant');
  org := dela_side_org(att, 'attorney');

  -- ---------- The attorney: the license is "More needed", then "Not verified" ----------
  perform dela_profile_save(att, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Ida", "last_name": "Attorney", "practice_areas": ["Tax"], "jurisdictions": ["TX"]}'::jsonb, 'missing', '[]'::jsonb, 'version', 0));
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Run a conflict check', 'ts1-pb', att) returning id into pb;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (org, att, pb, 1, 'Conflict checks', '{"task": "Run the conflict check for each new matter."}', 50000, 80000, 'ts1-g1') returning id into gig;
  insert into licenses (person_id, request_id, bar_key, country, region, bar_number, name_on_record, method, status)
    values (att, 'ts1-lic', 'TX:97100001', 'US', 'TX', '97-100001', 'Ida Attorney', 'video', 'pending') returning id into lic;
  r := dela_gig_wait(att, gig, true);
  perform t_ok((r->>'waiting')::boolean, 'with the license with the Team, the gig waits: ' || r::text);
  perform t_ok(dela_gig_go_live_get(att, gig)->>'blocked' = '' and dela_gig_waiting_blocked_ids(att) = '[]'::jsonb, 'while the Team checks, nothing needs the attorney');
  update licenses set status = 'needs_more', decided_at = now() where id = lic;
  perform t_ok((select state from gig_go_live where gig_id = gig) = 'waiting' and (select status from gigs where id = gig) = 'draft', '"More needed": the gig keeps waiting');
  perform t_ok(dela_gig_go_live_get(att, gig)->>'blocked' = 'license', 'the gig page is told the license needs the attorney first');
  perform t_ok(dela_gig_waiting_blocked_ids(att) = jsonb_build_array(gig), 'the Projects list is told too');
  perform t_ok((select count(*) from notifications where person_id = att and channel = 'in_app' and title = 'Your gig is waiting for your license'
    and link = '/dela?tab=home&next=license&side=attorney' and body like '%Conflict checks%') = 1, 'one notice, naming the gig and linking to the license check');
  update licenses set status = 'needs_more' where id = lic;
  perform t_ok((select count(*) from notifications where person_id = att and channel = 'in_app' and title = 'Your gig is waiting for your license') = 1, 'saving the same decision again sends nothing more');
  update licenses set status = 'not_verified', decided_at = now() where id = lic;
  perform t_ok(dela_gig_go_live_get(att, gig)->>'blocked' = 'license' and (select count(*) from notifications where person_id = att and channel = 'in_app' and title = 'Your gig is waiting for your license') = 2, '"Not verified" is a new decision: one more notice');
  -- A new license sent: with the Team again, so the page says it goes live by itself
  insert into licenses (person_id, request_id, bar_key, country, region, bar_number, name_on_record, method, status)
    values (att, 'ts1-lic2', 'TX:97100002', 'US', 'TX', '97-100002', 'Ida Attorney', 'video', 'pending') returning id into lic2;
  perform t_ok(dela_gig_go_live_get(att, gig)->>'blocked' = '' and dela_gig_waiting_blocked_ids(att) = '[]'::jsonb, 'a new license with the Team: the gig waits for the Team again');
  update licenses set status = 'verified', decided_at = now() where id = lic2;
  perform t_ok((select status from gigs where id = gig) = 'open', 'the new license is verified and the gig goes live');

  -- ---------- The agency: "Ask for a change", then the owner's LinkedIn check "Not verified" ----------
  aorg := dela_start_agency_prepare(own);
  insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values (aorg, 'Intake', 'approved', 1, 1, 100, 'ts1-apb', own) returning id into apb;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (aorg, own, apb, 1, 'Intake help', '{"task": "Collect each intake form the same day."}', 50000, 80000, 'ts1-ag1') returning id into agig;
  perform dela_agency_business_save(own, 'Oma Support LLC', 'TX');
  insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (own, 'freelancer', '{"first_name": "Oma"}', '{}', 100, now())
    on conflict (person_id, side) do update set missing = '{}', availability_confirmed_at = now();
  insert into linkedin_checks (person_id, url, status) values (own, 'https://www.linkedin.com/in/oma-owner-9992', 'pending') returning id into li;
  r := dela_gig_wait_agency(own, agig, true);
  perform t_ok((r->>'waiting')::boolean, 'the agency''s gig waits for its checks: ' || r::text);
  perform t_ok(dela_gig_go_live_get(own, agig)->>'blocked' = '', 'while the Team checks, nothing needs the owner');
  r := dela_admin_agency_check(staff, aorg, false, 'The state record shows another name');
  perform t_ok((r->>'ok')::boolean and dela_gig_go_live_get(own, agig)->>'blocked' = 'business' and dela_gig_waiting_blocked_ids(own) = jsonb_build_array(agig), '"Ask for a change": the gig waits for the owner first');
  perform t_ok((select count(*) from notifications where person_id = own and side = 'freelancer' and channel = 'in_app' and title = 'Your gig is waiting for your agency''s checks'
    and link = '/dela?tab=agency' and body like '%Intake help%') = 1, 'one notice for the owner, linking to the Agency page');
  perform dela_agency_business_save(own, 'Oma Legal Support LLC', 'TX');
  perform t_ok(dela_gig_go_live_get(own, agig)->>'blocked' = '', 'new details saved: back with the Team');
  update linkedin_checks set status = 'not_verified', decided_at = now() where id = li;
  perform t_ok(dela_gig_go_live_get(own, agig)->>'blocked' = 'linkedin' and (select state from gig_go_live where gig_id = agig) = 'waiting', 'the owner''s LinkedIn check is not verified: the gig waits for the owner');
  perform t_ok((select count(*) from notifications where person_id = own and channel = 'in_app' and title = 'Your gig is waiting for your agency''s checks'
    and link = '/dela?tab=home&next=linkedin&side=freelancer') = 1, 'one notice, linking to the LinkedIn check');
  insert into linkedin_checks (person_id, url, status) values (own, 'https://www.linkedin.com/in/oma-owner-9992-b', 'pending') returning id into li2;
  perform t_ok(dela_gig_go_live_get(own, agig)->>'blocked' = '', 'a new LinkedIn check sent: back with the Team');
  -- A freelancer with no waiting gig gets no such notice
  perform t_ok(not exists (select 1 from notifications where person_id = staff and title like 'Your gig is waiting%'), 'nobody else is told');
end $$;

rollback;
select 'gig wait needs member tests passed' as result;
