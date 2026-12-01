-- QA review 2026-11-30, finding S5 (migration 0197): "NAME's LinkedIn check passed. You can choose their proposal
-- now." goes out only when the proposal can be chosen. A freelancer whose availability ran out during the check: the
-- attorney reads that they must confirm it first, and the freelancer is asked to. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare
  fl uuid; fl2 uuid; att uuid; rev uuid; org uuid; pb uuid; gig uuid; li uuid; pr uuid; pr2 uuid; r jsonb; b text;
begin
  update feature_switches set state = 'everyone' where key in ('profiles', 'flex_gigs', 'freelancer_verification', 'public_gigs', 'proposals_while_checking');
  update settings set value = 'true' where key = 'verify.freelancer_linkedin';
  insert into people (bd_member_id, display_name, email) values (9994, 'Cora Check', 'cora-s5@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9995, 'Dex Check', 'dex-s5@login.invalid') returning id into fl2;
  insert into people (bd_member_id, display_name, email) values (9996, 'Eve Attorney', 'eve-s5@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9997, 'Ron Reviewer', 'ron-s5@login.invalid') returning id into rev;
  insert into staff_roles (person_id, role) values (rev, 'owner');
  perform dela_ensure_side(fl, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  insert into member_profiles (person_id, side, body, missing, score) values (fl, 'freelancer', '{"first_name": "Cora"}', '{}', 100), (fl2, 'freelancer', '{"first_name": "Dex"}', '{}', 100)
    on conflict (person_id, side) do update set body = excluded.body, missing = '{}';
  perform dela_linkedin_submit(fl, 'https://www.linkedin.com/in/cora-s5');
  perform dela_linkedin_submit(fl2, 'https://www.linkedin.com/in/dex-s5');
  perform dela_profile_availability(fl, 'available');
  perform dela_profile_availability(fl2, 'available');
  perform dela_profile_refresh(fl, 'freelancer');
  perform dela_profile_refresh(fl2, 'freelancer');

  insert into member_profiles (person_id, side, body, missing, score) values (att, 'attorney', '{"first_name": "Eve"}', '{}', 100) on conflict do nothing;
  insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values (att, 's5-l', 'TX', 'S5L', 'S5L', 'Eve Attorney', 'video', 'verified');
  perform dela_profile_refresh(att, 'attorney');
  org := dela_side_org(att, 'attorney');
  insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by) values (org, 'SOP', 'approved', 1, 1, 100, 's5-pb', att) returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, '{"title": "SOP", "steps": [{"text": "a"}]}', att);
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility)
    values (org, att, pb, 1, 'Gig for S5', '{"task": "x"}', 30000, 90000, 'open', now(), now() + interval '14 days', 's5-g', 'public') returning id into gig;

  r := dela_proposal_send(fl, gig, '{"price_cents": 50000, "included": "All of it", "schedule": "5 days", "request_id": "s5-p1"}'::jsonb, false);
  perform t_ok((r->>'ok')::boolean and (r->>'checking')::boolean, 'Cora sends while her check is with the Team: ' || r::text);
  pr := (r->>'id')::uuid;
  r := dela_proposal_send(fl2, gig, '{"price_cents": 60000, "included": "All of it", "schedule": "5 days", "request_id": "s5-p2"}'::jsonb, false);
  perform t_ok((r->>'ok')::boolean and (r->>'checking')::boolean, 'Dex too: ' || r::text);
  pr2 := (r->>'id')::uuid;

  -- Cora's availability runs out during the check, then the Team passes it
  update member_profiles set availability_confirmed_at = now() - interval '60 days' where person_id = fl and side = 'freelancer';
  perform dela_profile_refresh(fl, 'freelancer');
  select id into li from linkedin_checks where person_id = fl and status = 'pending';
  r := dela_admin_linkedin_decide(rev, li, 'verified', true, true, '');
  perform t_ok(coalesce((r->>'ok')::boolean, true), 'the Team passes Cora''s check: ' || r::text);
  select body into b from notifications where person_id = att and dedupe_key = 'propchk:' || pr || ':verified:in_app';
  perform t_ok(b is not null and b not like '%You can choose%' and b like '%must confirm they are available for new work before you can choose their proposal for "Gig for S5"%',
    'the attorney is told Cora must confirm her availability first, not that they can choose: ' || coalesce(b, 'no notice'));
  perform t_ok(dela_proposal_select(att, pr)->>'reason' = 'freelancer_not_available', 'and indeed Choose would refuse');
  perform t_ok((select count(*) from notifications where person_id = fl and side = 'freelancer' and channel = 'in_app' and dedupe_key = 'propavail:' || pr || ':in_app'
    and title = 'Confirm that you are available for new work' and link = '/dela?tab=home&next=availability&side=freelancer') = 1, 'Cora is asked to confirm, with a link to the button');

  -- Dex's availability is current: "You can choose their proposal now", and it is true
  select id into li from linkedin_checks where person_id = fl2 and status = 'pending';
  perform dela_admin_linkedin_decide(rev, li, 'verified', true, true, '');
  select body into b from notifications where person_id = att and dedupe_key = 'propchk:' || pr2 || ':verified:in_app';
  perform t_ok(b = 'You can choose their proposal for "Gig for S5" now.', 'Dex is ready: the attorney can choose now: ' || coalesce(b, 'no notice'));
  perform t_ok(not exists (select 1 from notifications where person_id = fl2 and dedupe_key like 'propavail:%'), 'Dex is not asked anything');
  perform t_ok((dela_proposal_select(att, pr2)->>'ok')::boolean, 'and the attorney chooses Dex''s proposal');
end $$;

rollback;
select 'check passed can choose tests passed' as result;
