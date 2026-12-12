-- Step 107 tests (docs/briefs/step-107-freelancer-signup-fixes.md): the website listing photo becomes the Dela AI photo
-- by itself, never over a photo the member uploaded in Dela AI or a ready-made picture they chose. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare a uuid; b uuid; c uuid; r jsonb; v int; f1 text; f2 text;
begin
  insert into people (bd_member_id, display_name, email) values (99701, 'Lia Listing', 'lia107@login.invalid') returning id into a;
  insert into people (bd_member_id, display_name, email) values (99702, 'Una Upload', 'una107@login.invalid') returning id into b;
  insert into people (bd_member_id, display_name, email) values (99703, 'Ava Avatar', 'ava107@login.invalid') returning id into c;
  insert into member_profiles (person_id, side, body, missing) values (a, 'freelancer', '{"first_name":"Lia"}', '{}');
  insert into member_profiles (person_id, side, body, missing) values (b, 'freelancer', jsonb_build_object('photo_file', 'profiles/' || b || '/photo-11111111-1111-1111-1111-111111111111.jpg'), '{}');
  insert into member_profiles (person_id, side, body, missing) values (c, 'freelancer', '{"avatar":"a1.png"}', '{}');
  f1 := 'profiles/' || a || '/listing-0123456789abcdef.jpg';
  f2 := 'profiles/' || a || '/listing-fedcba9876543210.png';

  select version into v from member_profiles where person_id = a;
  r := dela_profile_listing_photo(a, 'freelancer', '', f1);
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = v + 1, 'a profile with no photo takes the listing photo, as a new version');
  perform t_ok((select body->>'photo_file' from member_profiles where person_id = a) = f1, 'the listing photo is the profile photo');
  perform t_ok((select body->>'first_name' from member_profiles where person_id = a) = 'Lia', 'nothing else in the profile changes');
  r := dela_profile_listing_photo(a, 'freelancer', f1, f1);
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = v + 1, 'the same photo again changes nothing');
  r := dela_profile_listing_photo(a, 'freelancer', f1, f2);
  perform t_ok((r->>'ok')::boolean and (select body->>'photo_file' from member_profiles where person_id = a) = f2, 'a new listing photo replaces the old listing photo');
  r := dela_profile_listing_photo(a, 'freelancer', f1, f1);
  perform t_ok(not (r->>'ok')::boolean and r->>'reason' = 'changed', 'a stale read never puts an older photo back');
  r := dela_profile_listing_photo(a, 'freelancer', f2, '');
  perform t_ok((r->>'ok')::boolean and (select body->>'photo_file' from member_profiles where person_id = a) = '', 'a photo taken off the listing is taken off the profile');

  r := dela_profile_listing_photo(b, 'freelancer', '', 'profiles/' || b || '/listing-0123456789abcdef.jpg');
  perform t_ok(not (r->>'ok')::boolean and (select body->>'photo_file' from member_profiles where person_id = b) like '%/photo-1111%', 'a photo uploaded in Dela AI is never replaced');
  r := dela_profile_listing_photo(b, 'freelancer', 'profiles/' || b || '/photo-11111111-1111-1111-1111-111111111111.jpg', 'profiles/' || b || '/listing-0123456789abcdef.jpg');
  perform t_ok(not (r->>'ok')::boolean, 'not even when the caller names the uploaded photo as the old one');
  r := dela_profile_listing_photo(c, 'freelancer', '', 'profiles/' || c || '/listing-0123456789abcdef.jpg');
  perform t_ok(not (r->>'ok')::boolean and (select body->>'photo_file' from member_profiles where person_id = c) is null, 'a ready-made picture the member chose is never replaced');

  r := dela_profile_listing_photo(a, 'freelancer', '', 'profiles/' || b || '/listing-0123456789abcdef.jpg');
  perform t_ok(r->>'reason' = 'bad_file', 'a file in another member''s folder is refused');
  r := dela_profile_listing_photo(a, 'freelancer', '', 'profiles/' || a || '/photo-0123.jpg');
  perform t_ok(r->>'reason' = 'bad_file', 'only a listing copy can be recorded this way');
  r := dela_profile_listing_photo(a, 'attorney', '', f1);
  perform t_ok(r->>'reason' = 'no_profile', 'a side the member has no profile on is not made');
  perform t_ok(exists (select 1 from audit_log where action = 'profile_listing_photo' and actor_type = 'system' and object_id = a::text || ':freelancer' and detail->>'person' = a::text),
    'each change is in the audit history, made by Dela AI (system) on the member''s profile');
  perform t_ok(not exists (select 1 from audit_log where action = 'profile_listing_photo' and actor_id = a), 'the member is not named as the one who acted');

  -- AI review 2026-12-04: a member who removed their photo does not get the listing photo back
  update member_profiles set body = body || '{"photo_listing_off": true}' where person_id = a and side = 'freelancer';
  r := dela_profile_listing_photo(a, 'freelancer', '', f1);
  perform t_ok(not (r->>'ok')::boolean and r->>'reason' = 'listing_off' and (select body->>'photo_file' from member_profiles where person_id = a) = '',
    'after "Use the default picture" the listing photo is not written back');
  update member_profiles set body = body - 'photo_listing_off' where person_id = a and side = 'freelancer';

  -- The earlier copy may be deleted only when no other profile of the same person uses it
  insert into member_profiles (person_id, side, body, missing) values (a, 'attorney', jsonb_build_object('photo_file', f1), '{}');
  r := dela_profile_listing_photo(a, 'freelancer', '', f1);
  r := dela_profile_listing_photo(a, 'freelancer', f1, f2);
  perform t_ok((r->>'ok')::boolean and (r->>'old_unused')::boolean = false, 'a copy the attorney side still shows is kept');
  r := dela_profile_listing_photo(a, 'attorney', f1, f2);
  perform t_ok((r->>'ok')::boolean and (r->>'old_unused')::boolean = true, 'once neither side uses it, the old copy may be deleted');
end $$;
rollback;
select 'listing photo tests passed' as result;
