-- Step 116 tests (docs/briefs/step-116-profile-two-way.md): taking an edit from the public page into a profile, and
-- remembering what the page holds. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare a uuid; r jsonb; n int; v int;
begin
  insert into people (bd_member_id, display_name, email) values (99401, 'Tia Two Way', 'tia116@login.invalid') returning id into a;
  perform dela_ensure_side(a, 'freelancer', 'fl_free', 'bd');
  perform t_ok((dela_profile_sync_state(a, 'freelancer')->>'exists')::boolean = false, 'no profile yet');
  perform t_ok(dela_profile_listing_pull(a, 'freelancer', 1, '{}', '{}', '[]', 0)->>'reason' = 'no_profile', 'nothing to pull into');
  insert into member_profiles (person_id, side, body, version, bd_state) values (a, 'freelancer', '{"headline":"Mine","city":"Austin"}', 3, 'done');
  select count(*) into n from jobs where kind = 'bd_profile_push';
  -- No changes: only the snapshot is remembered, the version stays
  r := dela_profile_listing_pull(a, 'freelancer', 3, '{}', '{"headline":"Mine","city":"Austin"}', '[]', 50);
  perform t_ok((r->>'ok')::boolean and (r->>'changed')::int = 0 and (r->>'version')::int = 3, 'no change keeps the version');
  perform t_ok((select bd_snapshot->>'city' from member_profiles where person_id = a) = 'Austin', 'the snapshot is remembered');
  -- A change: the boxes are replaced, the version moves, the rest of the body stays, nothing is sent to the website
  r := dela_profile_listing_pull(a, 'freelancer', 3, '{"headline":"From the website"}', '{"headline":"From the website","city":"Austin"}', '["summary"]', 40);
  perform t_ok((r->>'ok')::boolean and (r->>'changed')::int = 1 and (r->>'version')::int = 4, 'a change moves the version');
  perform t_ok((select body->>'headline' = 'From the website' and body->>'city' = 'Austin' and missing = array['summary'] and score = 40 and bd_state = 'done' from member_profiles where person_id = a), 'the body, missing and score');
  perform t_ok((select count(*) from jobs where kind = 'bd_profile_push') = n, 'nothing is sent to the website');
  perform t_ok(exists (select 1 from audit_log where action = 'profile_listing_pull' and object_id = a::text || ':freelancer' and detail->'before'->>'headline' = 'Mine'), 'the change and the wording it replaced are in the audit history');
  -- An older version, or a save on its way: refused
  perform t_ok(dela_profile_listing_pull(a, 'freelancer', 3, '{"headline":"Late"}', '{}', '[]', 0)->>'reason' = 'changed', 'an older version is refused');
  update member_profiles set bd_state = 'waiting' where person_id = a;
  perform t_ok(dela_profile_listing_pull(a, 'freelancer', 4, '{"headline":"Over a save"}', '{}', '[]', 0)->>'reason' = 'changed', 'never over a save on its way');
  perform t_ok(dela_profile_listing_pull(a, 'nobody', 4, '{}', '{}', '[]', 0)->>'reason' = 'bad_side', 'a side that does not exist');
  -- The snapshot after a send: only for that version, only once the send is done
  perform dela_profile_snapshot_set(a, 'freelancer', 4, '{"city":"Waiting"}');
  perform t_ok((select bd_snapshot->>'city' from member_profiles where person_id = a) = 'Austin', 'not while waiting');
  update member_profiles set bd_state = 'done' where person_id = a;
  perform dela_profile_snapshot_set(a, 'freelancer', 9, '{"city":"Wrong version"}');
  perform t_ok((select bd_snapshot->>'city' from member_profiles where person_id = a) = 'Austin', 'not for another version');
  perform dela_profile_snapshot_set(a, 'freelancer', 4, '{"city":"Dallas"}');
  perform t_ok((select bd_snapshot->>'city' from member_profiles where person_id = a) = 'Dallas', 'set for the sent version');
  perform t_ok(not has_function_privilege('anon', 'dela_profile_listing_pull(uuid, text, int, jsonb, jsonb, jsonb, int)', 'execute'), 'not open to the public');
end $$;

rollback;
