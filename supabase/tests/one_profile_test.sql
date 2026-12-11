-- Step 115 tests (docs/briefs/step-115-one-profile.md): which workspace updates a person's directory listing, and
-- sending the saved profiles that never reached their listing. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare fa uuid; fb uuid; aa uuid; two uuid; fake uuid; r jsonb; n int;
begin
  update feature_switches set state = 'everyone' where key in ('profiles', 'bd_profile_sync');
  insert into people (bd_member_id, display_name, email) values (99301, 'Fay Never Sent', 'fay113@login.invalid') returning id into fa;
  insert into people (bd_member_id, display_name, email) values (99302, 'Fox Already Sent', 'fox113@login.invalid') returning id into fb;
  insert into people (bd_member_id, display_name, email) values (99303, 'Ada Attorney', 'ada113@login.invalid') returning id into aa;
  insert into people (bd_member_id, display_name, email) values (99304, 'Tom Two Sides', 'tom113@login.invalid') returning id into two;
  insert into people (bd_member_id, display_name, email) values (998000113, 'Sam Sample', 'sam113@login.invalid') returning id into fake;
  perform dela_ensure_side(fa, 'freelancer', 'fl_free', 'bd');
  perform dela_ensure_side(fb, 'freelancer', 'fl_free', 'bd');
  perform dela_ensure_side(aa, 'attorney', 'att_free', 'bd');
  perform dela_ensure_side(two, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(two, 'freelancer', 'fl_free', 'bd');
  perform dela_ensure_side(fake, 'freelancer', 'fl_free', 'staff_grant');
  insert into member_profiles (person_id, side, body, directory, bd_state) values
    (fa, 'freelancer', '{"first_name":"Fay"}', false, 'none'),
    (fb, 'freelancer', '{"first_name":"Fox"}', true, 'done'),
    (aa, 'attorney', '{"first_name":"Ada"}', false, 'none'),
    (two, 'attorney', '{"first_name":"Tom"}', false, 'none'),
    (two, 'freelancer', '{"first_name":"Tom"}', false, 'none'),
    (fake, 'freelancer', '{"first_name":"Sam"}', false, 'none');

  -- One workspace: that one. Two: the one the website plan belongs to. Nobody known: the side asked about.
  perform t_ok(dela_profile_listing_side(fa, 'freelancer') = 'freelancer' and dela_profile_listing_side(aa, 'attorney') = 'attorney', 'one workspace updates its own listing');
  perform t_ok(dela_profile_listing_side(two, 'attorney') = 'freelancer' and dela_profile_listing_side(two, 'freelancer') = 'freelancer', 'with both workspaces, the one the website plan belongs to updates the listing');
  perform t_ok(dela_profile_listing_side(gen_random_uuid(), 'attorney') = 'attorney', 'a person with no workspace yet: the side asked about');
  -- Both workspaces from the same source (the owner's case): the one whose profile is on the listing, else the one with a profile, else the first
  update side_profiles set plan_source = 'staff_grant' where person_id = two;
  delete from member_profiles where person_id = two and side = 'attorney';
  perform t_ok(dela_profile_listing_side(two, 'attorney') = 'freelancer', 'same source: the workspace that has a saved profile updates the listing');
  insert into member_profiles (person_id, side, body, directory, bd_state) values (two, 'attorney', '{"first_name":"Tom"}', true, 'done');
  perform t_ok(dela_profile_listing_side(two, 'freelancer') = 'attorney', 'same source, both saved: the workspace whose profile is already on the listing keeps it');
  update member_profiles set bd_state = 'none', directory = false where person_id = two;
  perform t_ok(dela_profile_listing_side(two, 'freelancer') = 'attorney', 'same source, neither sent: the workspace the person had first');
  update side_profiles set plan_source = 'bd' where person_id = two and side = 'freelancer';
  perform t_ok(dela_profile_listing_side(two, 'attorney') = 'freelancer', 'the website plan decides before anything else');

  select count(*) into n from jobs where kind = 'bd_profile_push' and person_id in (fa, fb, aa, two, fake);
  perform t_ok(n = 0, 'no listing job before the run');
  r := dela_profile_bd_backfill('freelancer');
  perform t_ok((r->>'queued')::int >= 2 and r->'website_members' @> '[99301, 99304]' and not r->'website_members' @> '[99302]' and not r->'website_members' @> '[998000113]',
    'the run sends the never-sent freelancer profiles of real website members, not one already sent and not a sample person: ' || r::text);
  perform t_ok((select directory and bd_state = 'waiting' from member_profiles where person_id = fa and side = 'freelancer'), 'a sent profile is marked for the listing and waits for the worker');
  perform t_ok((select bd_state = 'done' from member_profiles where person_id = fb), 'a profile already on its listing is left alone');
  perform t_ok((select not directory and bd_state = 'none' from member_profiles where person_id = fake), 'a sample person with no website account is left alone');
  select count(*) into n from jobs where kind = 'bd_profile_push' and person_id in (fa, two);
  perform t_ok(n = 2, 'one listing job for each profile sent');
  -- Again: nothing new
  r := dela_profile_bd_backfill('freelancer');
  perform t_ok(not r->'website_members' @> '[99301]', 'a second run does not send the same profile again');
  select count(*) into n from jobs where kind = 'bd_profile_push' and person_id in (fa, two);
  perform t_ok(n = 2, 'a second run adds no job');
  -- The attorney side: the single attorney is sent; the two-workspace person's attorney profile is not (the freelancer one owns the listing)
  r := dela_profile_bd_backfill('attorney');
  perform t_ok(r->'website_members' @> '[99303]' and not r->'website_members' @> '[99304]', 'attorney profiles are sent the same way, except where the other workspace owns the listing: ' || r::text);
  perform t_ok((dela_profile_bd_backfill('agency')->>'reason') = 'bad_request', 'an unknown side is refused');
  -- With the switch off for a person nothing is sent
  update feature_switches set state = 'off' where key = 'bd_profile_sync';
  update member_profiles set bd_state = 'none', directory = false where person_id = fa;
  r := dela_profile_bd_backfill('freelancer');
  perform t_ok((r->>'queued')::int = 0, 'nothing is sent while the listing switch is off');
end $$;

rollback;
select 'one profile tests passed' as result;
