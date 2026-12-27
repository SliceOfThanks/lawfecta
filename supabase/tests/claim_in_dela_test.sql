-- Step 101 tests (docs/briefs/step-101-claim-in-dela.md): claiming a listing on the Dela AI claim page.
-- The switch (off, then the access list, then everyone); team links (owner makes, growth reads, a new link replaces
-- the old); codes (wrong, too many tries, expired, used once, too soon); the claim (person, side, trial grant, profile
-- from the listing, attorney never in Talent, pipeline "Claimed"); a second claim and two clicks; "already a member";
-- the password step once; "Remove me"; the trial reminder and its end back to Free. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare owner_id uuid; grower uuid; other uuid; r jsonb; p_fl uuid; p_at uuid; fields jsonb;
begin
  update plans set bd_plan_id = null;
  update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code;
  insert into people (bd_member_id, display_name, email) values (99301, 'Owen Owner', 'owen101@login.invalid') returning id into owner_id;
  insert into staff_roles (person_id, role) values (owner_id, 'owner');
  insert into people (bd_member_id, display_name, email) values (99302, 'Gail Growth', 'gail101@login.invalid') returning id into grower;
  insert into staff_roles (person_id, role) values (grower, 'growth');
  insert into people (bd_member_id, display_name, email) values (99303, 'Already Here', 'taken101@example.com') returning id into other;
  perform dela_ensure_side(other, 'freelancer', 'fl_free', 'bd');
  -- Two listings Dela AI created, and one older listing it did not
  insert into claim_batches (id, status, request_id) values ('00000000-0000-0000-0000-000000000101', 'done', 'claim-test-101');
  insert into claim_listings (batch_id, row_no, kind, first_name, last_name, company, city, state, website, email, source_url, status, bd_member_id)
  values ('00000000-0000-0000-0000-000000000101', 1, 'freelancer', 'Fran', 'Lance', '', 'Austin', 'TX', '', 'fran101@example.com', 'https://example.com/a', 'created', 91001),
         ('00000000-0000-0000-0000-000000000101', 2, 'attorney', 'Ada', 'Torney', 'Torney Law', 'Dallas', 'TX', 'https://torney.example', 'ada101@example.com', 'https://example.com/b', 'created', 91002),
         ('00000000-0000-0000-0000-000000000101', 3, 'agency', '', '', 'Help Agency', 'Waco', 'TX', '', 'agency101@example.com', 'https://example.com/c', 'created', 91003);

  -- ---------- 1. The switch ----------
  perform t_ok((select state from feature_switches where key = 'claim_in_dela') = 'off', 'the migration creates the switch off');
  perform t_ok((dela_claim_open('', 91001))->>'reason' = 'claims_off', 'switched off: the page says so');
  update feature_switches set state = 'list' where key = 'claim_in_dela';
  perform t_ok((dela_claim_open('', 91001))->>'reason' = 'claims_off', 'on the access list setting: a listing not on the list is refused');
  insert into access_list (bd_member_id, channel, note) values (91001, 'access', 'claim test');
  perform t_ok((dela_claim_open('', 91001))->>'ok' = 'true', 'a listing on the access list opens while the switch is on the list');
  update feature_switches set state = 'everyone' where key = 'claim_in_dela';

  -- ---------- 2. Links ----------
  -- Step 82d (Stacey 2026-12-01): growth makes links while claim.growth_manages is Yes; with No, only an owner
  update settings set value = 'false' where key = 'claim.growth_manages';
  begin perform dela_claim_link_make(grower, 91002, 'hash-g'); raise exception 'growth made a link'; exception when others then perform t_ok(sqlerrm = 'forbidden', 'with claim.growth_manages No, only an owner makes links'); end;
  update settings set value = 'true' where key = 'claim.growth_manages';
  perform t_ok((dela_claim_link_make(grower, 91002, 'hash-g'))->>'ok' = 'true', 'with it Yes, growth makes a link');
  perform t_ok((dela_claim_link_make(owner_id, 91002, 'hash-a1'))->>'ok' = 'true', 'the owner makes a link');
  perform t_ok((dela_claim_link_make(owner_id, 91002, 'hash-a2'))->>'ok' = 'true', 'a second link for the same listing');
  perform t_ok((dela_claim_open('hash-a1', null))->>'reason' = 'removed', 'the older link died when a new one was made');
  r := dela_claim_open('hash-a2', null);
  perform t_ok(r->>'ok' = 'true' and (r->>'bd_member_id')::bigint = 91002 and r->>'via' = 'link' and r->>'kind' = 'attorney', 'the new link opens its listing');
  perform t_ok((select opened_at is not null from claim_links where code_hash = 'hash-a2'), 'opening is recorded');
  perform t_ok((dela_claim_open('nope', null))->>'reason' = 'link_not_valid', 'an unknown link');
  perform t_ok(jsonb_array_length((dela_claim_links(grower))->'links') >= 1, 'growth can read the links');
  perform t_ok((dela_claim_open('', 99303))->>'reason' = 'claimed', 'a member who already has Dela AI cannot be claimed');

  -- ---------- 3. Codes ----------
  perform t_ok((dela_claim_code_new(91001, 'claim', 'fran101@example.com', 'c1'))->>'ok' = 'true', 'a code goes out');
  perform t_ok((dela_claim_code_new(91001, 'claim', 'fran101@example.com', 'c2'))->>'reason' = 'too_soon', 'a second code a moment later is refused');
  perform t_ok((dela_claim_code_check(91001, 'claim', 'bad'))->>'reason' = 'code_wrong', 'a wrong code');
  perform t_ok((dela_claim_code_check(91001, 'remove', 'c1'))->>'reason' = 'no_code', 'a claim code does not remove');
  perform t_ok((dela_claim_code_check(91001, 'claim', 'c1'))->>'ok' = 'true', 'the right code');
  -- Five wrong tries lock the listing
  perform dela_claim_code_new(91003, 'claim', 'agency101@example.com', 'ag1');
  for i in 1..4 loop perform dela_claim_code_check(91003, 'claim', 'x'); end loop;
  perform t_ok((dela_claim_code_check(91003, 'claim', 'x'))->>'reason' = 'too_many_tries', 'the fifth wrong code locks');
  perform t_ok((dela_claim_code_check(91003, 'claim', 'ag1'))->>'reason' = 'too_many_tries', 'even the right code waits during the lock');
  perform t_ok((dela_claim_code_new(91003, 'claim', 'agency101@example.com', 'ag2'))->>'reason' = 'too_many_tries', 'no new code during the lock');
  delete from claim_locks where bd_member_id = 91003;
  update claim_codes set sent_at = now() - interval '2 minutes' where bd_member_id = 91003;
  perform t_ok((dela_claim_code_new(91003, 'claim', 'agency101@example.com', 'ag3'))->>'ok' = 'true', 'after the wait a new code goes out');
  -- An expired code
  update claim_codes set expires_at = now() - interval '1 second' where bd_member_id = 91003 and code_hash = 'ag3';
  perform t_ok((dela_claim_code_check(91003, 'claim', 'ag3'))->>'reason' = 'code_expired', 'an expired code');

  -- ---------- 4. The claim (freelancer) ----------
  -- Step 101 final pass: the team prepared this listing; a draft is never used, the approved one is
  -- Step 82d: with claim.growth_manages No only an owner prepares; with Yes growth does too. With claim.prepared_live_at_once No a
  -- prepared listing is a draft until approved (checked here); with Yes it shows at once (checked in growth_claims_test.sql).
  update settings set value = 'false' where key = 'claim.growth_manages';
  begin perform dela_claim_prepare_save(grower, '[]', 'p0'); raise exception 'growth saved'; exception when others then perform t_ok(sqlerrm = 'forbidden', 'with claim.growth_manages No, only an owner prepares listings'); end;
  update settings set value = 'true' where key = 'claim.growth_manages';
  perform t_ok((dela_claim_prepare_save(grower, '[]', 'p0'))->>'ok' = 'true', 'with it Yes, growth prepares listings');
  update settings set value = 'false' where key = 'claim.prepared_live_at_once';
  perform t_ok((dela_claim_prepare_save(owner_id, '[{"bd_member_id":91001,"body":{"summary":"Prepared summary.","services":[{"title":"Prepared service","for_whom":"Firms","price_from_cents":5000,"price_to_cents":null,"unit":"hour"}],"promotions":[{"title":"Prepared promo","text":"Ten percent off","code":"","ends":""}]}}]', 'prep-1'))->>'ok' = 'true', 'the owner saves a prepared listing as a draft');
  perform t_ok(dela_claim_prepared_of(91001, false) is null and (dela_claim_prepared_of(91001, true))->>'status' = 'draft', 'a draft is not shown, only previewed');
  perform t_ok((dela_claim_prepared_set(owner_id, 91001, true))->>'ok' = 'true', 'the owner approves it');
  perform t_ok((dela_claim_prepared_of(91001, false))->'body'->>'summary' = 'Prepared summary.', 'an approved listing is shown');
  perform t_ok(jsonb_array_length((dela_claim_prepared_list(grower))->'rows') >= 1, 'growth reads the list');
  update settings set value = 'true' where key = 'claim.prepared_live_at_once';
  fields := '{"first_name":"Fran","last_name":"Lance","headline":"Litigation paralegal","summary":"Ten years of litigation support.","city":"Austin","state":"TX","categories":[]}';
  r := dela_claim_finish(fields || jsonb_build_object('bd_member_id', 91001, 'code_hash', 'c1', 'request_id', 'req-fl-1', 'kind', 'freelancer', 'via', 'page', 'email', 'fran101@example.com', 'set_hash', 'set-fl'));
  perform t_ok(r->>'ok' = 'true' and r->>'trial_plan' = 'fl_pro' and (r->>'trial_days')::int = dela_int_setting('trial.days', 7), 'the freelancer claims and gets the Pro trial: ' || r::text);
  select id into p_fl from people where bd_member_id = 91001;
  perform t_ok((select plan_code = 'fl_pro' and plan_source = 'staff_grant' from side_profiles where person_id = p_fl and side = 'freelancer'), 'the trial is a Dela AI plan grant');
  perform t_ok((select body->>'headline' = 'Litigation paralegal' and directory = false from member_profiles where person_id = p_fl and side = 'freelancer'), 'the profile is filled from the listing and never written back');
  perform t_ok((select body->>'summary' = 'Prepared summary.' and body->'services'->0->>'title' = 'Prepared service' from member_profiles where person_id = p_fl and side = 'freelancer'), 'approved prepared sections become the profile, over the listing');
  perform t_ok((dela_claim_posts_of(p_fl))->'promotions'->0->>'title' = 'Prepared promo', 'prepared promotions wait for the member');
  perform t_ok(((dela_claim_posts_done(p_fl))->>'changed')::int = 1, 'the member says they added them');
  perform t_ok(dela_claim_posts_of(p_fl) is null, 'then they no longer wait');
  perform t_ok((dela_claim_finish(fields || jsonb_build_object('bd_member_id', 91001, 'code_hash', 'c1', 'request_id', 'req-fl-1', 'kind', 'freelancer')))->>'duplicate' = 'true', 'the same request twice is kept once');
  perform t_ok((dela_claim_finish(fields || jsonb_build_object('bd_member_id', 91001, 'code_hash', 'c1', 'request_id', 'req-fl-2', 'kind', 'freelancer')))->>'reason' = 'claimed', 'a second claim is refused');
  perform t_ok((dela_claim_open('', 91001))->>'reason' = 'claimed', 'the page then says it is claimed');
  -- A sign-in on the website's free plan does not take the trial away
  perform dela_ensure_side(p_fl, 'freelancer', 'fl_free', 'bd');
  perform t_ok((select plan_code from side_profiles where person_id = p_fl and side = 'freelancer') = 'fl_pro', 'a later sign-in keeps the trial');

  -- ---------- 5. The password step ----------
  perform t_ok((dela_claim_password('set-fl', false))->>'ok' = 'true', 'the password step is open after the claim');
  perform t_ok((dela_claim_password('set-fl', true))->>'ok' = 'true', 'it is used once');
  perform t_ok((dela_claim_password('set-fl', true))->>'reason' = 'password_link', 'not twice');
  perform t_ok((dela_claim_password('', false))->>'reason' = 'password_link', 'an empty step is refused');

  -- ---------- 6. The attorney: claimed in the pipeline, never in Talent ----------
  insert into pipeline_attorneys (bd_member_id) values (91002) on conflict do nothing;
  perform dela_claim_code_new(91002, 'claim', 'ada101@example.com', 'a1');
  r := dela_claim_finish('{"first_name":"Ada","last_name":"Torney","company":"Torney Law","website":"https://torney.example","city":"Dallas","state":"TX"}'::jsonb
    || jsonb_build_object('bd_member_id', 91002, 'code_hash', 'a1', 'request_id', 'req-at-1', 'kind', 'attorney', 'via', 'link', 'email', 'ada101@example.com'));
  perform t_ok(r->>'trial_plan' = 'att_pro', 'the attorney gets the Attorney Pro trial');
  select id into p_at from people where bd_member_id = 91002;
  perform t_ok((select body->>'firm_name' = 'Torney Law' and body->>'website' = 'https://torney.example' from member_profiles where person_id = p_at and side = 'attorney'), 'the attorney profile takes the firm and website');
  perform t_ok((select claimed_at is not null from claim_links where code_hash = 'hash-a2'), 'the link is marked claimed');
  perform t_ok((select t.stage from dela_pipeline_table() t where t.bd_member_id = 91002) = 'claimed', 'the pipeline shows Claimed');
  perform t_ok(not dela_talent_shown(p_at), 'an attorney never shows in Talent');

  -- ---------- 7. The agency, and an email that already belongs to a member ----------
  update claim_listings set email = 'taken101@example.com' where bd_member_id = 91003;
  update claim_codes set sent_at = now() - interval '2 minutes' where bd_member_id = 91003;
  perform dela_claim_code_new(91003, 'claim', 'taken101@example.com', 'ag4');
  perform t_ok((dela_claim_finish(jsonb_build_object('bd_member_id', 91003, 'code_hash', 'ag4', 'request_id', 'req-ag-1', 'kind', 'agency', 'email', 'taken101@example.com', 'company', 'Help Agency')))->>'reason' = 'already_member',
    'an email that belongs to another member is refused');
  perform t_ok((dela_claim_finish(jsonb_build_object('bd_member_id', 91003, 'code_hash', 'ag4', 'request_id', 'req-ag-2', 'kind', 'agency', 'email', 'agency101@example.com', 'company', 'Help Agency')))->>'trial_plan' = 'fl_business',
    'an agency gets the Agency Business trial');

  -- ---------- 8. Remove me ----------
  insert into claim_listings (batch_id, row_no, kind, first_name, last_name, city, state, email, source_url, status, bd_member_id)
  values ('00000000-0000-0000-0000-000000000101', 4, 'freelancer', 'Rita', 'Remove', 'Austin', 'TX', 'rita101@example.com', 'https://example.com/d', 'created', 91004);
  perform dela_claim_link_make(owner_id, 91004, 'hash-r');
  perform dela_claim_code_new(91004, 'remove', 'rita101@example.com', 'r1');
  perform t_ok((dela_claim_public_removed(91004, 'wrong', '{}'))->>'reason' = 'code_expired', 'removing needs the code');
  perform t_ok((dela_claim_public_removed(91004, 'r1', '{}'))->>'ok' = 'true', 'removed with the code');
  perform t_ok((select status from claim_listings where bd_member_id = 91004) = 'removed', 'the listing is marked removed');
  perform t_ok(exists (select 1 from claim_removed where email = 'rita101@example.com'), 'the person is remembered and not listed again');
  perform t_ok((dela_claim_open('hash-r', null))->>'reason' = 'removed', 'its link is dead');

  -- ---------- 8b. The member sees their trial (ChatGPT check 101) ----------
  r := dela_claim_trial_of(p_fl, 'freelancer');
  perform t_ok(r->>'plan_name' = 'Pro' and (r->>'ends_at')::timestamptz > now() and r->>'free_name' is not null, 'the open trial for the member app: ' || coalesce(r::text, 'null'));
  perform t_ok(dela_claim_trial_of(p_fl, 'attorney') is null, 'nothing on the other side');

  -- ---------- 9. The trial ends ----------
  update claims set trial_ends_at = now() + interval '1 day' where bd_member_id = 91001;
  perform dela_claim_trials_end();
  perform t_ok((select trial_reminded_at is not null from claims where bd_member_id = 91001), 'a reminder before the end');
  perform t_ok(exists (select 1 from notifications where person_id = p_fl and dedupe_key like 'claim_trial_soon:%'), 'the reminder is a notice');
  update claims set trial_ends_at = now() - interval '1 minute' where bd_member_id in (91001, 91002);
  -- The attorney bought Plus during the trial: their plan is left alone
  update side_profiles set plan_code = 'att_plus', plan_source = 'bd' where person_id = p_at and side = 'attorney';
  perform t_ok(((dela_claim_trials_end())->>'ended')::int = 2, 'both trials end');
  perform t_ok((select plan_code = 'fl_free' and plan_source = 'bd' from side_profiles where person_id = p_fl and side = 'freelancer'), 'the freelancer is back on Free');
  perform t_ok((select plan_code from side_profiles where person_id = p_at and side = 'attorney') = 'att_plus', 'a plan bought during the trial is kept');
  perform t_ok(((dela_claim_trials_end())->>'ended')::int = 0, 'ending runs once');
  perform t_ok(dela_claim_trial_of(p_fl, 'freelancer') is null, 'an ended trial is not shown');

  -- ---------- 10. Signed in on the website before claiming (ChatGPT check 101, 2026-11-30) ----------
  -- Signing in on a claim plan makes a person with no workspace. That is not a claim: the listing stays claimable,
  -- and the claim uses that person.
  insert into claim_listings (batch_id, row_no, kind, first_name, last_name, city, state, email, source_url, status, bd_member_id)
  values ('00000000-0000-0000-0000-000000000101', 5, 'freelancer', 'Sid', 'Signin', 'Austin', 'TX', 'sid101@example.com', 'https://example.com/e', 'created', 91005);
  insert into people (bd_member_id, display_name, email) values (91005, 'Sid Signin', 'sid101@example.com');
  perform t_ok((dela_claim_open('', 91005))->>'ok' = 'true', 'a member who only signed in can still claim');
  perform t_ok((dela_claim_precheck(91005, 'sid101@example.com'))->>'ok' = 'true', 'the precheck agrees');
  perform t_ok((dela_claim_link_make(owner_id, 91005, 'hash-s'))->>'ok' = 'true', 'the team can make a link for them');
  perform dela_claim_code_new(91005, 'claim', 'sid101@example.com', 's1');
  r := dela_claim_finish(jsonb_build_object('bd_member_id', 91005, 'code_hash', 's1', 'request_id', 'req-s-1', 'kind', 'freelancer', 'email', 'sid101@example.com', 'first_name', 'Sid', 'last_name', 'Signin'));
  perform t_ok(r->>'ok' = 'true' and r->>'person_id' = (select id::text from people where bd_member_id = 91005), 'the claim uses the person the sign-in made: ' || r::text);
  perform t_ok((select plan_code from side_profiles sp join people p on p.id = sp.person_id where p.bd_member_id = 91005) = 'fl_pro', 'and gives the trial');
  perform t_ok((dela_claim_open('', 91005))->>'reason' = 'claimed', 'then it is claimed');

  -- ---------- 9b. Public profiles: only a member who shows in Talent gets a profile; samples never ----------
  perform t_ok((dela_public_profile(424242))->>'mode' = 'card', 'nobody behind a member number: a card');
  perform t_ok((dela_public_profile(91001))->>'mode' = 'card', 'a member not in Talent: a card');

  -- ---------- 10. Rate limit ----------
  for i in 1..dela_int_setting('claim.calls_per_minute', 20) loop perform dela_claim_hit('ip-test'); end loop;
  perform t_ok(not dela_claim_hit('ip-test'), 'too many requests from one address are refused');
end $$;
rollback;
select 'claim in dela tests passed' as result;
