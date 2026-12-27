-- Step 100 tests (docs/briefs/step-100-website-verified-in-talent.md): a member marked Verified on the website.
-- The switch; a freelancer made from the website's list shows in Talent before opening Dela AI; a claim listing and a
-- member not Active never count; a profile the member keeps in Dela AI is not overwritten; the mark taken away drops them;
-- "Not taking new work" wins; a verified attorney may post and never shows in Talent; no email before the first sign-in;
-- the admin card and "Read now" are for the Lawfecta Team. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare viewer uuid; staff uuid; own uuid; p707 uuid; p708 uuid; p706 uuid; r jsonb; rows jsonb; t jsonb;
begin
  update feature_switches set state = 'everyone' where key = 'talent_search';
  -- The live site's plan numbers (test databases carry other ones)
  update plans set bd_plan_id = null;
  update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code;
  update settings set value = '{"agency": 0, "attorney": 15, "freelancer": 6}'::jsonb where key = 'claim.plan_ids';
  insert into people (bd_member_id, display_name, email) values (99101, 'Vic Viewer', 'vic100@login.invalid') returning id into viewer;
  perform dela_ensure_side(viewer, 'attorney', 'att_pro', 'staff_grant');
  insert into people (bd_member_id, display_name, email) values (99102, 'Sam Support', 'sam100@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'support');
  -- A freelancer who keeps their own Dela AI profile already
  insert into people (bd_member_id, display_name, email) values (99103, 'Olga Own', 'olga100@login.invalid') returning id into own;
  perform dela_ensure_side(own, 'freelancer', 'fl_free', 'bd');
  insert into member_profiles (person_id, side, body, missing, availability) values (own, 'freelancer', '{"first_name":"Olga","last_name":"Own","headline":"My own words"}', '{summary}', 'available');

  rows := '[{"bd":707,"plan":8,"verified":true,"active":true,"first_name":"Corrin","last_name":"Swintosky","email":"corrin@example.com","headline":"Paralegal","summary":"Litigation support.","state":"TX","categories":[]},
            {"bd":708,"plan":9,"verified":true,"active":true,"first_name":"Josh","last_name":"Lazar","company":"Lazar Agency","email":"josh@example.com","categories":[]},
            {"bd":709,"plan":6,"verified":true,"active":true,"first_name":"Rashida","last_name":"Forbes","email":"rashida@example.com"},
            {"bd":706,"plan":14,"verified":true,"active":true,"first_name":"Eric","last_name":"Ramos","email":"eric@example.com"},
            {"bd":710,"plan":3,"verified":true,"active":false,"first_name":"Nia","last_name":"Inactive","email":"nia@example.com"},
            {"bd":99103,"plan":3,"verified":true,"active":true,"first_name":"Website","last_name":"Words","headline":"Website headline"}]';

  -- ---------- 1. The switch ----------
  perform t_ok((select state from feature_switches where key = 'website_verified') = 'off', 'the migration creates the switch off');
  perform dela_website_verified_put(rows, true);
  select id into p707 from people where bd_member_id = 707;
  perform t_ok(p707 is not null and not dela_website_verified(p707, 'freelancer'), 'switch off: the mark is read but counts for nothing');
  perform t_ok((select readiness_state from side_profiles where person_id = p707 and side = 'freelancer') <> 'match_ready', 'switch off: not match-ready');
  perform t_ok((dela_website_verified_read_now(staff)->>'reason') = 'switch_off', 'switch off: "Read now" says so');
  update feature_switches set state = 'everyone' where key = 'website_verified';

  -- ---------- 2. Freelancers and agencies show in Talent ----------
  r := dela_website_verified_put(rows, true);
  select id into p708 from people where bd_member_id = 708;
  select id into p706 from people where bd_member_id = 706;
  perform t_ok((select readiness_state from side_profiles where person_id = p707 and side = 'freelancer') = 'match_ready'
    and (select verification_state from side_profiles where person_id = p707 and side = 'freelancer') = 'verified', '707 is verified and match-ready before opening Dela AI');
  perform t_ok(dela_talent_shown(p707) and dela_talent_shown(p708), '707 and 708 show in Talent');
  t := dela_talent_search(viewer, '{}');
  perform t_ok((t->>'ok')::boolean and exists (select 1 from jsonb_array_elements(t->'people') x where x->>'person_id' = p707::text and x->>'availability_confirmed_at' is null),
    'Talent search lists 707, with no availability date (the card says "Availability not confirmed yet")');
  perform t_ok(exists (select 1 from jsonb_array_elements(t->'people') x where x->>'person_id' = p708::text), 'Talent search lists the agency 708');
  perform t_ok((select body->>'headline' from member_profiles where person_id = p707 and side = 'freelancer') = 'Paralegal'
    and not (select directory from member_profiles where person_id = p707 and side = 'freelancer'), 'the profile comes from the website and is never written back to it');
  perform t_ok((r->>'shown')::int = 3 and (r->>'attorneys')::int = 1, 'counts: 3 in Talent (707, 708, 99103), 1 attorney');

  -- ---------- 3. Claim listings, members not Active, the member's own profile ----------
  perform t_ok(not exists (select 1 from people where bd_member_id = 709), 'a claim listing makes nobody in Dela AI');
  perform t_ok(not exists (select 1 from people where bd_member_id = 710), 'a member not Active on the website makes nobody');
  perform t_ok((select body->>'headline' from member_profiles where person_id = own and side = 'freelancer') = 'My own words', 'a profile the member keeps in Dela AI is not overwritten');
  perform t_ok(dela_talent_shown(own), 'and that member shows too');

  -- ---------- 4. Attorneys ----------
  perform t_ok((dela_attorney_eligibility(p706)->>'can_post')::boolean, 'a verified attorney may post gigs');
  perform t_ok(not (dela_attorney_eligibility(p706)->>'can_pay')::boolean, 'paying still needs the firm''s billing details');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_talent_search(viewer, '{}')->'people') x where x->>'person_id' = p706::text)
    and not exists (select 1 from side_profiles where person_id = p706 and side = 'freelancer'), 'an attorney never shows in Talent');

  -- ---------- 5. Quiet until the first sign-in, and no Pro trial ----------
  perform t_ok(dela_move_quiet(p707) and dela_move_made(707), 'no email and no trial for a member made from the website''s list');
  perform t_ok(not dela_move_quiet(own), 'a member who was already in Dela AI is not made quiet');

  -- ---------- 6. "Not taking new work" wins, and the mark taken away ----------
  update member_profiles set availability = 'unavailable' where person_id = p708 and side = 'freelancer';
  perform dela_profile_refresh(p708, 'freelancer');
  perform t_ok(not dela_talent_shown(p708), '"Not taking new work" takes a verified member out of Talent');
  perform dela_website_verified_put('[{"bd":706,"plan":14,"verified":true,"active":true}]', true);
  perform t_ok(not dela_talent_shown(p707) and (select readiness_state from side_profiles where person_id = p707 and side = 'freelancer') <> 'match_ready',
    'a member missing from a complete reading lost the mark and leaves Talent at once');
  perform t_ok((select not verified from bd_verified where bd_member_id = 707), 'the mark is recorded as off');
  perform t_ok(exists (select 1 from audit_log where action = 'website_verified_off' and object_id = p707::text), 'the change is in the audit log');

  -- ---------- 6b. Fix (ChatGPT check 2026-11-30): the card counts only who Talent shows ----------
  perform dela_website_verified_put(rows, true);
  update side_profiles set status = 'closed' where person_id = p707 and side = 'freelancer';
  perform dela_profile_refresh(p707, 'freelancer');
  perform dela_website_verified_end(true, 6, '');
  perform t_ok((select shown from bd_verified_state) = (select count(*) from bd_verified v where v.verified and v.side = 'freelancer' and dela_talent_shown(v.person_id)),
    'the card''s "In Talent" equals the people Talent shows (a closed workspace and "Not taking new work" are not counted)');
  r := dela_website_verified_view(staff);
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'members') m where (m->>'bd_member_id')::bigint = 707 and not (m->>'counts')::boolean and m->>'why' = 'Workspace closed in Dela AI'),
    'the list says a closed workspace does not count, and why');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'members') m where (m->>'bd_member_id')::bigint = 708 and not (m->>'counts')::boolean and m->>'why' = 'Marked "Not taking new work"'),
    'and says so for "Not taking new work"');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'members') m where (m->>'bd_member_id')::bigint = 706 and (m->>'counts')::boolean), 'a verified attorney who may post counts');

  -- ---------- 7. The admin card ----------
  begin perform dela_website_verified_view(viewer); perform t_ok(false, 'a member may not open the card');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'a member may not open the card'); end;
  r := dela_website_verified_view(staff);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'members') >= 1, 'the Lawfecta Team sees the card');
  r := dela_website_verified_read_now(staff);
  perform t_ok((r->>'ok')::boolean and exists (select 1 from jobs where kind = 'website_verified'), '"Read now" queues a reading');
  perform t_ok(dela_website_verified_begin() and not dela_website_verified_begin(), 'one reading at a time');
  perform dela_website_verified_end(true, 1, '');
  perform t_ok((select status from bd_verified_state) = 'done', 'the reading ends');
end $$;
rollback;
select 'website verified tests passed' as result;
