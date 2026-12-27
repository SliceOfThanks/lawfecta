-- Step 140 tests (docs/briefs/step-140-connect-linkedin.md): "Connect LinkedIn". A sign-in whose name matches passes
-- the LinkedIn check at once, decided by Dela AI; anything else goes to the Lawfecta Team. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  fl uuid; f2 uuid; f3 uuid; f4 uuid; staff uuid; r jsonb; li uuid; n int; i int;
  u1 text := 'https://www.linkedin.com/in/fay-connect'; acct1 text := repeat('a', 64); acct2 text := repeat('b', 64);
  h1 text := repeat('1', 64); h2 text := repeat('2', 64); h3 text := repeat('3', 64); h4 text := repeat('4', 64); h5 text := repeat('5', 64); back text := 'https://www.lawfecta.co/dela';
begin
  insert into people (bd_member_id, display_name, email) values (99201, 'Fay Connect', 'fay112@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99202, 'Gus Other', 'gus112@login.invalid') returning id into f2;
  insert into people (bd_member_id, display_name, email) values (99203, 'Hal Third', 'hal112@login.invalid') returning id into f3;
  insert into people (bd_member_id, display_name, email) values (99204, 'Sam Staff', 'sam112@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'reviewer');
  update feature_switches set state = 'everyone' where key in ('profiles', 'freelancer_verification');
  perform t_ok((select state from feature_switches where key = 'linkedin_connect') = 'off', 'the switch linkedin_connect ships off');
  foreach li in array array[fl, f2, f3] loop
    perform dela_ensure_side(li, 'freelancer', 'fl_free', 'staff_grant');
  end loop;
  perform dela_profile_save(fl, jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Fay","last_name":"Connect"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0));
  perform dela_profile_save(f2, jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Gus","last_name":"Other"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0));
  perform dela_profile_save(f3, jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Hal","last_name":"Third"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0));

  -- ---------- 1. Off until the switch is on ----------
  perform t_ok(dela_linkedin_connect_begin(fl, u1, h1, back)->>'reason' = 'connect_off', 'with the switch off, nothing starts');
  update feature_switches set state = 'everyone' where key = 'linkedin_connect';
  perform t_ok(dela_linkedin_connect_begin(fl, 'https://example.com/fay', h1, back)->>'reason' = 'bad_linkedin', 'only a LinkedIn profile address');
  perform t_ok(dela_linkedin_connect_begin(fl, u1, 'short', back)->>'reason' = 'bad_request', 'a sign-in needs its secret word');

  -- ---------- 2. A matching name passes at once, decided by Dela AI ----------
  perform t_ok((dela_linkedin_connect_begin(fl, u1, h1, back)->>'ok')::boolean, 'the sign-in starts');
  r := dela_linkedin_connect_open(fl, h1);
  perform t_ok((r->>'ok')::boolean and r->>'first_name' = 'Fay' and r->>'last_name' = 'Connect' and r->>'redirect_uri' = back, 'coming back, Dela AI knows the profile name and the return address');
  perform t_ok(dela_linkedin_connect_open(f2, h1)->>'reason' = 'connect_expired', 'another member cannot use this sign-in');
  perform t_ok(dela_linkedin_connect_finish(f2, h1, 'signed_in', acct2, 'Gus Other', '')->>'reason' = 'connect_expired', 'and cannot finish it');
  perform t_ok(dela_linkedin_connect_finish(fl, h1, 'signed_in', 'x', 'Fay Connect', '')->>'reason' = 'bad_request', 'a sign-in without a LinkedIn account is refused');
  r := dela_linkedin_connect_finish(fl, h1, 'signed_in', acct1, 'Fay Connect', '');
  perform t_ok((r->>'ok')::boolean and r->>'outcome' = 'verified' and r->>'status' = 'verified', 'a matching name passes the check');
  select id into li from linkedin_checks where person_id = fl and status = 'verified';
  perform t_ok((select method = 'connect' and name_matches and decided_by is null and li_name = 'Fay Connect' and li_account = acct1 from linkedin_checks where id = li), 'the check records the sign-in, and no staff person decided it');
  perform t_ok(exists (select 1 from verification_events where subject_id = li and actor_type = 'system' and action = 'verified' and detail->>'method' = 'linkedin_sign_in'), 'the history says Dela AI passed it');
  perform t_ok(exists (select 1 from audit_log where object_id = li::text and actor_type = 'system' and action = 'linkedin_verified'), 'and the audit log too');
  perform t_ok((select count(*) from notifications where person_id = fl and title = 'Your LinkedIn profile is checked' and channel = 'email') = 1, 'the member is told once');
  perform t_ok(dela_profile_get(fl, 'freelancer')->'state'->>'verification' = 'verified', 'the profile shows verified');
  perform t_ok(not exists (select 1 from notifications where title = 'A freelancer LinkedIn profile is waiting for a check' and dedupe_key like 'lisub:' || li || '%'), 'the Team is not asked');

  -- ---------- 3. The same answer twice is one check ----------
  r := dela_linkedin_connect_finish(fl, h1, 'signed_in', acct1, 'Fay Connect', '');
  perform t_ok((r->>'duplicate')::boolean and r->>'outcome' = 'verified', 'a second answer returns the first');
  perform t_ok((dela_linkedin_connect_open(fl, h1)->>'done')::boolean, 'and the page knows it is done');
  perform t_ok((select count(*) from linkedin_checks where person_id = fl) = 1, 'one check was made');
  r := dela_linkedin_connect_begin(fl, u1 || '/', h2, back);
  perform t_ok((r->>'duplicate')::boolean and r->>'status' = 'verified', 'a verified address does not start again');

  -- ---------- 4. A name that differs goes to the Team, never refused ----------
  perform dela_linkedin_connect_begin(f2, 'https://www.linkedin.com/in/gus-other', h2, back);
  r := dela_linkedin_connect_finish(f2, h2, 'signed_in', acct2, 'Augustus Different', 'name_differs');
  perform t_ok((r->>'ok')::boolean and r->>'outcome' = 'team' and r->>'status' = 'pending' and r->>'reason' = 'name_differs', 'a different name waits for the Team');
  r := dela_admin_verify(staff);
  perform t_ok((select x->>'method' = 'connect' and x->>'linkedin_name' = 'Augustus Different' and x->>'why' = 'name_differs' from jsonb_array_elements(r->'linkedin') x where x->>'bd_member_id' = '99202'), 'the Team sees the LinkedIn name and why');
  select id into li from linkedin_checks where person_id = f2 and status = 'pending';
  perform t_ok((dela_admin_linkedin_decide(staff, li, 'verified', true, true, '')->>'ok')::boolean, 'and decides it by hand as before');

  -- ---------- 5. One LinkedIn account cannot pass for two members ----------
  perform dela_linkedin_connect_begin(f3, 'https://www.linkedin.com/in/hal-third', h3, back);
  r := dela_linkedin_connect_finish(f3, h3, 'signed_in', acct1, 'Hal Third', '');
  perform t_ok(r->>'outcome' = 'team' and r->>'reason' = 'account_in_use', 'an account that passed for another member goes to the Team');

  -- ---------- 6. Cancelled and expired ----------
  perform dela_linkedin_connect_begin(f3, 'https://www.linkedin.com/in/hal-third', h4, back);
  r := dela_linkedin_connect_finish(f3, h4, 'cancelled', null, null, null);
  perform t_ok(r->>'outcome' = 'cancelled' and (select count(*) from linkedin_checks where person_id = f3) = 1, 'cancelling on LinkedIn changes nothing');
  perform dela_linkedin_connect_begin(f3, 'https://www.linkedin.com/in/hal-third', h5, back);
  update linkedin_connects set expires_at = now() - interval '1 minute' where state_hash = h5;
  perform t_ok(dela_linkedin_connect_open(f3, h5)->>'reason' = 'connect_expired', 'a sign-in that took too long has run out');
  perform t_ok(dela_linkedin_connect_finish(f3, h5, 'signed_in', acct2, 'Hal Third', '')->>'reason' = 'connect_expired', 'and cannot be finished');

  -- ---------- 7. The switch turned off while the member was on LinkedIn ----------
  update linkedin_connects set expires_at = now() + interval '5 minutes' where state_hash = h5;
  update feature_switches set state = 'off' where key = 'linkedin_connect';
  perform t_ok(dela_linkedin_connect_finish(f3, h5, 'signed_in', acct2, 'Hal Third', '')->>'reason' = 'connect_off', 'permission is checked again at the answer');
  update feature_switches set state = 'everyone' where key = 'linkedin_connect';

  -- ---------- 8. The daily limit comes from the setting ----------
  select count(*) into n from linkedin_connects where person_id = f3 and created_at > now() - interval '1 day';
  for i in n + 1 .. dela_int_setting('verify.linkedin_connect_tries_per_day', 5) loop
    perform t_ok((dela_linkedin_connect_begin(f3, 'https://www.linkedin.com/in/hal-third', md5(i::text) || md5('x' || i), back)->>'ok')::boolean, 'a try within the limit starts');
  end loop;
  perform t_ok(dela_linkedin_connect_begin(f3, 'https://www.linkedin.com/in/hal-third', md5('over') || md5('limit'), back)->>'reason' = 'too_many', 'past the limit, no more today');

  -- ---------- 9. The by-hand check still works ----------
  perform t_ok((select method from linkedin_checks where id = (select id from linkedin_checks where person_id = f2 order by created_at desc limit 1)) = 'connect', 'a sign-in check is marked connect');
  r := dela_linkedin_submit(f2, 'https://www.linkedin.com/in/gus-other-new');
  perform t_ok((r->>'ok')::boolean and (select method from linkedin_checks where person_id = f2 and status = 'pending') = 'team', 'a by-hand check is still made, marked team');

  -- ---------- 10. A refused answer stays refused (AI review issue 123) ----------
  perform t_ok(dela_linkedin_connect_finish(f3, h5, 'signed_in', acct2, 'Hal Third', '')->>'reason' = 'connect_off' and dela_linkedin_connect_open(f3, h5)->>'reason' = 'connect_off', 'a refused sign-in answers with its reason again, never as a check for the Team');
  perform t_ok(dela_linkedin_connect_finish(fl, h1, 'signed_in', acct1, 'Fay Connect', 'made_up')->>'duplicate' = 'true', 'an answered sign-in ignores what comes after');

  -- ---------- 11. A verified member keeps "Verified" unless the new sign-in passes ----------
  select id into li from linkedin_checks where person_id = fl and status = 'verified';
  perform dela_linkedin_connect_begin(fl, 'https://www.linkedin.com/in/fay-other-address', repeat('6', 64), back);
  r := dela_linkedin_connect_finish(fl, repeat('6', 64), 'signed_in', repeat('d', 64), 'Fay Married', 'name_differs');
  perform t_ok((r->>'ok')::boolean and r->>'outcome' = 'unchanged' and r->>'reason' = 'name_differs', 'a verified member whose new sign-in does not pass is told nothing changed');
  perform t_ok((select status from linkedin_checks where id = li) = 'verified' and (select count(*) from linkedin_checks where person_id = fl and status <> 'withdrawn') = 1, 'the verified check is untouched and no new check was made');
  perform t_ok(dela_profile_get(fl, 'freelancer')->'state'->>'verification' = 'verified', 'the profile still shows verified');
  perform t_ok(exists (select 1 from audit_log where action = 'linkedin_connect_unchanged' and object_id = fl::text), 'the try is in the audit log');
  perform dela_linkedin_connect_begin(fl, 'https://www.linkedin.com/in/fay-connect-2', repeat('7', 64), back);
  r := dela_linkedin_connect_finish(fl, repeat('7', 64), 'signed_in', repeat('d', 64), 'Fay Connect', '');
  perform t_ok(r->>'outcome' = 'verified' and (select status from linkedin_checks where id = li) = 'withdrawn', 'a new address that passes replaces the old check');
  perform t_ok(exists (select 1 from verification_events where subject_id = li and action = 'withdrawn' and detail->>'why' = 'replaced by a LinkedIn sign-in'), 'and the old check has a line in its history saying why it ended');

  -- ---------- 12. The address typed: another member's, or one that does not carry the name ----------
  insert into people (bd_member_id, display_name, email) values (99205, 'Fay Connect', 'ivy140@login.invalid') returning id into f4;
  perform dela_ensure_side(f4, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_profile_save(f4, jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Fay","last_name":"Connect"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0));
  perform dela_linkedin_connect_begin(f4, 'https://www.linkedin.com/in/fay-connect-2/', repeat('8', 64), back);
  r := dela_linkedin_connect_finish(f4, repeat('8', 64), 'signed_in', repeat('c', 64), 'Fay Connect', '');
  perform t_ok(r->>'outcome' = 'team' and r->>'reason' = 'address_in_use', 'a member who types another member''s LinkedIn address, under the same name, goes to the Team');
  perform t_ok((select x->>'why' = 'address_in_use' from jsonb_array_elements(dela_admin_verify(staff)->'linkedin') x where x->>'bd_member_id' = '99205'), 'and the Team sees why');
  perform dela_linkedin_connect_begin(f4, 'https://www.linkedin.com/in/some-business-page', repeat('9', 64), back);
  r := dela_linkedin_connect_finish(f4, repeat('9', 64), 'signed_in', repeat('c', 64), 'Fay Connect', 'address_differs');
  perform t_ok(r->>'outcome' = 'team' and r->>'reason' = 'address_differs', 'an address that does not carry the last name goes to the Team');

  -- ---------- 13. A LinkedIn account another member used stays theirs after their check ended ----------
  perform dela_linkedin_submit(fl, 'https://www.linkedin.com/in/fay-by-hand');
  perform t_ok(not exists (select 1 from linkedin_checks where person_id = fl and status = 'verified'), 'the first member''s sign-in check has ended');
  perform dela_linkedin_connect_begin(f4, 'https://www.linkedin.com/in/fay-connect-own', repeat('0', 64), back);
  r := dela_linkedin_connect_finish(f4, repeat('0', 64), 'signed_in', acct1, 'Fay Connect', '');
  perform t_ok(r->>'outcome' = 'team' and r->>'reason' = 'account_in_use', 'the same LinkedIn account does not pass for a second member');

  -- ---------- 14. Old tries are removed ----------
  update linkedin_connects set created_at = now() - make_interval(days => dela_int_setting('verify.linkedin_connect_keep_days', 30) + 1) where state_hash = h1;
  perform dela_linkedin_connect_begin(f4, 'https://www.linkedin.com/in/fay-connect-own', repeat('e', 64), back);
  perform t_ok(not exists (select 1 from linkedin_connects where state_hash = h1) and exists (select 1 from linkedin_checks where li_account = acct1), 'a try older than the setting is removed; the check and its history stay');
end $$;
rollback;
select 'linkedin connect tests passed' as result;
