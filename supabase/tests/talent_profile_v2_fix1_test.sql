-- Step 152 fix 1 tests (migration 0842, AI review 152).
-- 1. The two new settings exist with their approved values.
-- 2. "Save a setting" refuses each of the four counts of the new freelancer profile outside its range, saves a value
--    inside it, and the earlier checks of that function still work.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

-- AI review 156, gap 3: the test database also gets the two settings from 0003. On the site only 0842 adds them, so
-- they are taken away here and 0842 runs again: its own insert must put them back, and a second run changes nothing.
delete from settings where key in ('profile.overview_samples', 'profile.side_promotions');
\ir ../migrations/0842_talent_profile_v2_fix1.sql
select t_ok((select count(*) from settings where key in ('profile.overview_samples', 'profile.side_promotions') and value = '2'::jsonb) = 2, 'migration 0842 itself adds the two settings with the value 2');
-- AI review 159, gap 2: a second run must not put back a number the Lawfecta Team changed
update settings set value = '3'::jsonb where key = 'profile.side_promotions';
\ir ../migrations/0842_talent_profile_v2_fix1.sql
select t_ok((select value from settings where key = 'profile.side_promotions') = '3'::jsonb, 'a second run of 0842 leaves a changed setting as it is');
update settings set value = '2'::jsonb where key = 'profile.side_promotions';
select t_ok((select count(*) from settings where key in ('profile.overview_samples', 'profile.side_promotions')) = 2
  and (length(pg_get_functiondef('dela_admin_set_setting'::regproc)) - length(replace(pg_get_functiondef('dela_admin_set_setting'::regproc), 'profile.side_promotions', ''))) / length('profile.side_promotions') = 1,
  'a second run of 0842 adds nothing twice');

do $$
declare boss uuid; k text; hi text; bad text; v_hist bigint;
begin
  insert into people (bd_member_id, display_name, email) values (9152201, 'Olive Owner', 'olive152f@login.invalid') returning id into boss;
  insert into staff_roles (person_id, role) values (boss, 'owner');

  perform t_ok((select value from settings where key = 'profile.overview_samples') = '2'::jsonb
    and (select value from settings where key = 'profile.side_promotions') = '2'::jsonb, 'the two new settings exist with the value 2');

  foreach k in array array['profile.overview_services', 'profile.overview_samples', 'profile.overview_articles', 'profile.side_promotions'] loop
    hi := case when k in ('profile.overview_services', 'profile.overview_samples') then '6' else '4' end;
    select count(*) into v_hist from settings_history where key = k;
    foreach bad in array array['0', '-1', '2.5', '99', (hi::int + 1)::text] loop
      perform t_ok(dela_admin_set_setting(boss, k, bad::jsonb, 'C', 't') = jsonb_build_object('ok', false, 'reason', 'bad_value', 'message', 'Enter a whole number from 1 to ' || hi || '.'),
        k || ' refuses ' || bad);
    end loop;
    perform t_ok((select count(*) from settings_history where key = k) = v_hist, k || ': a refused value writes no history');
    perform t_ok(dela_admin_set_setting(boss, k, '"3"', 'C', 't')->>'reason' = 'wrong_type', k || ': text is still refused as the wrong type');
    perform t_ok((dela_admin_set_setting(boss, k, '1', 'C', 't')->>'ok')::boolean, k || ' saves 1');
    perform t_ok((dela_admin_set_setting(boss, k, hi::jsonb, 'C', 't')->>'ok')::boolean, k || ' saves ' || hi);
    perform t_ok((select value from settings where key = k) = hi::jsonb, k || ' holds ' || hi);
  end loop;

  -- An earlier check and an unrelated setting still work
  perform t_ok((dela_admin_set_setting(boss, 'quota.timezone', '"America/Chicago"', 'C', 't')->>'ok')::boolean, 'another setting still saves');
end $$;

rollback;
