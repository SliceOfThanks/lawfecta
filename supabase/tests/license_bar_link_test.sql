-- Step 154 tests: the link to the attorney's state bar profile on a license (migration 0870). Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare
  att uuid; other uuid; staff uuid; fl uuid; r jsonb; lic uuid; lic2 uuid; n int; before jsonb;
begin
  select jsonb_object_agg(key, state) into before from feature_switches where key in ('profiles', 'attorney_verification', 'license_bar_link');
  insert into people (bd_member_id, display_name, email) values (8351, 'Lena Link', 'lena@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (8352, 'Otto Other', 'otto@login.invalid') returning id into other;
  insert into people (bd_member_id, display_name, email) values (8353, 'Rae Reviewer', 'rae@login.invalid') returning id into staff;
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_free', 'staff_grant');
  insert into staff_roles (person_id, role) values (staff, 'reviewer');
  update feature_switches set state = 'everyone' where key in ('profiles', 'attorney_verification');
  update feature_switches set state = 'off' where key = 'license_bar_link';

  -- ---------- What counts as a link ----------
  perform t_ok(dela_bar_link(null) = '' and dela_bar_link('   ') = '', 'no link is kept as no link');
  perform t_ok(dela_bar_link('apps.calbar.ca.gov/attorney/Licensee/Detail/123456') = 'https://apps.calbar.ca.gov/attorney/Licensee/Detail/123456', 'a link pasted without https gets it');
  perform t_ok(dela_bar_link(' HTTPS://WWW.TexasBar.com/Find?id=7#top ') = 'https://www.texasbar.com/Find?id=7#top', 'the website name is kept in small letters, the rest as pasted');
  perform t_ok(dela_bar_link('http://www.nycourts.gov/attorneys/1') = 'http://www.nycourts.gov/attorneys/1', 'an http link is kept');
  perform t_ok(dela_bar_link('javascript:alert(1)') is null and dela_bar_link('ftp://bar.example.org/x') is null and dela_bar_link('data:text/html,x') is null, 'only web links are kept');
  perform t_ok(dela_bar_link('https://me:secret@bar.example.org/x') is null, 'a link with a sign-in inside it is refused');
  perform t_ok(dela_bar_link('https://10.0.0.1/x') is null and dela_bar_link('https://localhost/x') is null and dela_bar_link('https://intranet/x') is null, 'a number address or a name with no dot is refused');
  perform t_ok(dela_bar_link('https://bar.example.org/a b') is null and dela_bar_link('https://bar.example.org/"><script>') is null, 'spaces, quotes and angle brackets are refused');
  perform t_ok(dela_bar_link('https://bar.example.org/' || repeat('a', 500)) is null, 'a link over 500 letters is refused');
  perform t_ok(dela_bar_link_host('https://apps.calbar.ca.gov:443/x') = 'apps.calbar.ca.gov' and dela_bar_link_host('') = '', 'the website name is read from the link');

  -- ---------- Switch off: the link is left out, the license is still added ----------
  perform t_ok(not (dela_profile_get(att, 'attorney')->'settings'->>'bar_link_on')::boolean, 'with the switch off the box is not shown');
  r := dela_license_add(att, jsonb_build_object('request_id', 'k0', 'region', 'CA', 'bar_number', '300001', 'name_on_record', 'Lena Link', 'method', 'video', 'profile_url', 'not a link at all'));
  lic := (r->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and (select profile_url from licenses where id = lic) = '', 'with the switch off a pasted link is left out and never refused');
  perform t_ok(dela_license_link(att, lic, 'https://apps.calbar.ca.gov/x')->>'reason' = 'not_available', 'with the switch off a link cannot be added later');
  perform dela_license_action(att, lic, 'withdraw');

  -- ---------- Switch on ----------
  update feature_switches set state = 'everyone' where key = 'license_bar_link';
  perform t_ok((dela_profile_get(att, 'attorney')->'settings'->>'bar_link_on')::boolean, 'with the switch on the box is shown');
  r := dela_license_add(att, jsonb_build_object('request_id', 'k1', 'region', 'CA', 'bar_number', '300002', 'name_on_record', 'Lena Link', 'method', 'video', 'profile_url', 'javascript:alert(1)'));
  perform t_ok(r->>'reason' = 'bad_profile_link' and not exists (select 1 from licenses where person_id = att and request_id = 'k1'), 'a bad link is refused and no license is added');
  r := dela_license_add(att, jsonb_build_object('request_id', 'k2', 'region', 'CA', 'bar_number', '300002', 'name_on_record', 'Lena Link', 'method', 'video', 'profile_url', 'apps.calbar.ca.gov/attorney/Licensee/Detail/300002'));
  lic := (r->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and (select profile_url from licenses where id = lic) = 'https://apps.calbar.ca.gov/attorney/Licensee/Detail/300002', 'a good link is saved with the license');
  perform t_ok((select status from licenses where id = lic) = 'pending' and dela_profile_get(att, 'attorney')->'state'->>'verification' = 'pending', 'the link verifies nothing: the license still waits for the Lawfecta Team');
  perform t_ok((select (detail->>'bar_link')::boolean from verification_events where subject_id = lic and action = 'added'), 'the history says a link came with the license');
  -- Step 154b (migration 0872, AI review 161): the history keeps the link itself
  perform t_ok((select detail->>'profile_url' from verification_events where subject_id = lic and action = 'added') = 'https://apps.calbar.ca.gov/attorney/Licensee/Detail/300002', 'the history of "added" keeps the full link');
  r := dela_license_add(att, jsonb_build_object('request_id', 'k3', 'region', 'TX', 'bar_number', '24000002', 'name_on_record', 'Lena Link', 'method', 'video'));
  lic2 := (r->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and (select profile_url from licenses where id = lic2) = '', 'the link is optional');

  -- The member and the Lawfecta Team both read it
  perform t_ok((select x->>'profile_url' from jsonb_array_elements(dela_profile_get(att, 'attorney')->'licenses') x where x->>'id' = lic::text) = 'https://apps.calbar.ca.gov/attorney/Licensee/Detail/300002', 'the member sees their link on the license');
  perform t_ok((select x->>'profile_host' from jsonb_array_elements(dela_admin_verify(staff)->'licenses') x where x->>'id' = lic::text) = 'apps.calbar.ca.gov'
    and (select x->>'profile_url' from jsonb_array_elements(dela_admin_verify(staff)->'licenses') x where x->>'id' = lic2::text) = '', 'the Lawfecta Team sees the link and its website name');

  -- ---------- Adding, changing and clearing the link later ----------
  perform t_ok(dela_license_link(other, lic2, 'https://www.texasbar.com/x')->>'reason' = 'not_found', 'another member cannot touch the license');
  perform t_ok(dela_license_link(att, lic2, 'https://me:pw@www.texasbar.com/x')->>'reason' = 'bad_profile_link', 'a bad link is refused later too');
  r := dela_license_link(att, lic2, 'www.texasbar.com/attorney/24000002');
  perform t_ok((r->>'ok')::boolean and not (r->>'duplicate')::boolean and (select profile_url from licenses where id = lic2) = 'https://www.texasbar.com/attorney/24000002', 'a link is added to a license that is being checked');
  perform t_ok((select detail->>'profile_url' = 'https://www.texasbar.com/attorney/24000002' and detail->>'was' = '' and detail->>'host' = 'www.texasbar.com' from verification_events where subject_id = lic2 and action = 'link_set'),
    'the history of a link change keeps the new link, the one it replaced and the website name');
  r := dela_license_link(att, lic2, 'https://www.texasbar.com/attorney/24000002');
  select count(*) into n from verification_events where subject_id = lic2 and action = 'link_set';
  perform t_ok((r->>'duplicate')::boolean and n = 1, 'the same link twice is one change');
  r := dela_license_link(att, lic2, '');
  perform t_ok((r->>'ok')::boolean and (select profile_url from licenses where id = lic2) = '' and exists (select 1 from verification_events where subject_id = lic2 and action = 'link_removed'), 'the link can be cleared, and the history says so');
  perform t_ok((select detail->>'was' = 'https://www.texasbar.com/attorney/24000002' and detail->>'profile_url' = '' from verification_events where subject_id = lic2 and action = 'link_removed'), 'the history of a removed link keeps the link that was taken off');
  -- Step 154b (AI review 161): who may not save a link at all
  insert into people (bd_member_id, display_name, email) values (8354, 'Finn Freelancer', 'finn@login.invalid') returning id into fl;
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform t_ok(dela_license_link(fl, lic2, 'https://www.texasbar.com/f')->>'reason' = 'no_side', 'a freelancer cannot save a link');
  insert into holds (scope_type, scope_id, rule, reason) values ('person', att::text, 'test_hold', 'For the test');
  perform t_ok(dela_license_link(att, lic2, 'https://www.texasbar.com/h')->>'reason' = 'on_hold' and (select profile_url from licenses where id = lic2) = '', 'a member on hold cannot save a link');
  delete from holds where scope_type = 'person' and scope_id = att::text and rule = 'test_hold';
  update settings set value = '2'::jsonb where key = 'verify.link_changes_per_day';
  perform t_ok(dela_license_link(att, lic2, 'https://www.texasbar.com/a')->>'reason' = 'too_many', 'the daily number of changes comes from the setting');
  update settings set value = '10'::jsonb where key = 'verify.link_changes_per_day';
  update licenses set status = 'verified' where id = lic2;
  perform t_ok(dela_license_link(att, lic2, 'https://www.texasbar.com/b')->>'reason' = 'not_now', 'a license that is already decided keeps its link');

  update licenses set status = 'withdrawn' where person_id = att;
  update feature_switches f set state = x.value from jsonb_each_text(before) x where f.key = x.key;
end $$;

select 'license bar link tests passed';
