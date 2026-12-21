-- Step 141 tests (docs/briefs/step-141-import-from-linkedin.md): "Import from LinkedIn". The switch ships off, the
-- five settings exist, an import is counted only when a draft exists, the same file twice is one import, each side
-- has its own free import and its own day's limit, and the draft is removed after a day. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  duo uuid; other uuid; held uuid; r jsonb; n int; i int;
  h1 text := repeat('1', 64); h2 text := repeat('2', 64); h3 text := repeat('3', 64);
  a1 jsonb := '{"source":"lawfecta","linkedin":true,"draft":{"headline":"First"},"questions":[]}';
  a2 jsonb := '{"source":"lawfecta","linkedin":true,"draft":{"headline":"Second"},"questions":[]}';
begin
  insert into people (bd_member_id, display_name, email) values (99301, 'Bea Both', 'bea141@login.invalid') returning id into duo;
  insert into people (bd_member_id, display_name, email) values (99302, 'Otto Other', 'otto141@login.invalid') returning id into other;
  insert into people (bd_member_id, display_name, email) values (99303, 'Hana Held', 'hana141@login.invalid') returning id into held;
  update feature_switches set state = 'everyone' where key = 'profiles';
  perform dela_ensure_side(duo, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(duo, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(other, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(held, 'freelancer', 'fl_free', 'staff_grant');

  -- ---------- 1. What ships: the switch off, the five settings, a closed table ----------
  perform t_ok((select state from feature_switches where key = 'linkedin_import') = 'off', 'the switch linkedin_import ships off');
  perform t_ok(dela_int_setting('profile.import_free', -1) = 1 and dela_int_setting('ai.credits.profile_import', -1) = 2 and dela_int_setting('profile.import_per_day', -1) = 5
    and dela_int_setting('profile.import_max_mb', -1) = 5 and dela_int_setting('profile.import_max_pages', -1) = 15, 'the five settings are seeded with the approved numbers');
  perform t_ok((select count(*) from settings where key in ('profile.import_free', 'ai.credits.profile_import', 'profile.import_per_day', 'profile.import_max_mb', 'profile.import_max_pages') and label like 'Import from LinkedIn%') = 5, 'each setting says what it is for');
  perform t_ok((select relrowsecurity from pg_class where relname = 'linkedin_imports'), 'the table has row level security');
  perform t_ok(not exists (select 1 from pg_policies where tablename = 'linkedin_imports'), 'and no policy: only the api reaches it');
  perform t_ok(not has_table_privilege('anon', 'linkedin_imports', 'select') and not has_table_privilege('authenticated', 'linkedin_imports', 'select'), 'a visitor cannot read it');
  perform t_ok(not has_function_privilege('anon', 'dela_linkedin_import_begin(uuid, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'dela_linkedin_import_done(uuid, text, text, text, boolean, int, jsonb)', 'execute')
    and not has_function_privilege('anon', 'dela_linkedin_import_state(uuid, text)', 'execute'), 'a visitor cannot call the functions');

  -- ---------- 2. Off until the switch is on, and only for a side the member has ----------
  perform t_ok(dela_linkedin_import_begin(duo, 'freelancer', h1)->>'reason' = 'import_off', 'with the switch off nothing starts');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', h1, 'pdf', true, 0, a1)->>'reason' = 'import_off', 'and nothing is counted');
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'on')::boolean is false, 'the page is told it is off');
  update feature_switches set state = 'everyone' where key = 'linkedin_import';
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'on')::boolean, 'with the switch on the page is told it is on');
  perform t_ok(dela_linkedin_import_begin(other, 'attorney', h1)->>'reason' = 'no_side', 'a member without that side cannot import on it');
  perform t_ok(dela_linkedin_import_begin(duo, 'agency', h1)->>'reason' = 'no_side', 'only the attorney and the freelancer side');
  insert into holds (scope_type, scope_id, rule, reason, severity) values ('person', held::text, 'test_hold', 'step 141 test', 'high');
  perform t_ok(dela_linkedin_import_begin(held, 'freelancer', h1)->>'reason' = 'on_hold', 'a member on hold cannot import');

  -- ---------- 3. The first import is free and is counted only when a draft exists ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  perform t_ok((r->>'ok')::boolean and (r->>'free')::boolean and (r->>'free_left')::int = 1 and (r->>'cost')::int = 2 and (r->>'limit_reached')::boolean is false and (r->>'duplicate')::boolean is false
    and (r->>'per_day')::int = 5 and (r->>'max_mb')::int = 5 and (r->>'max_pages')::int = 15, 'the first import is free, and the limits come from the settings');
  perform t_ok((select count(*) from linkedin_imports) = 0, 'asking counts nothing');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', 'short', 'pdf', true, 0, a1)->>'reason' = 'bad_request', 'an import needs the hash of its file');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', h1, 'scan', true, 0, a1)->>'reason' = 'bad_request', 'and is a PDF or pasted text');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', h1, 'pdf', true, 0, '[]'::jsonb)->>'reason' = 'bad_request', 'and has a draft');
  r := dela_linkedin_import_done(duo, 'freelancer', h1, 'pdf', true, 0, a1);
  perform t_ok((r->>'ok')::boolean and (r->>'duplicate')::boolean is false and (r->>'free_left')::int = 0 and (r->>'cost')::int = 2, 'the draft is counted, and the free import is used');
  perform t_ok((select free and actions = 0 and kind = 'pdf' and answer = a1 from linkedin_imports where person_id = duo and side = 'freelancer'), 'the row records a free import');

  -- ---------- 4. The same file twice is one import with the first answer ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  perform t_ok((r->>'duplicate')::boolean and r->'answer' = a1 and (r->>'free_left')::int = 0, 'the same file again gets the first answer');
  r := dela_linkedin_import_done(duo, 'freelancer', h1, 'pdf', false, 2, a2);
  perform t_ok((r->>'duplicate')::boolean and r->'answer' = a1, 'a second finish (two clicks at once) returns the first answer');
  perform t_ok((select count(*) from linkedin_imports where person_id = duo) = 1, 'and one import was counted');
  perform t_ok((dela_linkedin_import_begin(other, 'freelancer', h1)->>'duplicate')::boolean is false, 'another member with the same file gets nothing of the first member''s');

  -- ---------- 5. The sides do not mix ----------
  r := dela_linkedin_import_begin(duo, 'attorney', h1);
  perform t_ok((r->>'duplicate')::boolean is false and (r->>'free')::boolean and (r->>'free_left')::int = 1 and (r->>'used_today')::int = 0, 'the attorney side has its own free import and its own count, even for the same file');
  r := dela_linkedin_import_done(duo, 'attorney', h1, 'pdf', true, 0, a2);
  perform t_ok((r->>'free_left')::int = 0 and (select count(*) from linkedin_imports where person_id = duo and side = 'attorney' and free) = 1, 'and it is counted on the attorney side only');
  perform t_ok(dela_linkedin_import_begin(duo, 'freelancer', h1)->'answer' = a1 and dela_linkedin_import_begin(duo, 'attorney', h1)->'answer' = a2, 'each side keeps its own answer');

  -- ---------- 6. Later imports are not free ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', h2);
  perform t_ok((r->>'free')::boolean is false and (r->>'free_left')::int = 0 and (r->>'made')::int = 1, 'the second file is not free');
  r := dela_linkedin_import_done(duo, 'freelancer', h2, 'text', true, 2, a2);
  perform t_ok((select not free and actions = 2 and kind = 'text' from linkedin_imports where person_id = duo and side = 'freelancer' and file_hash = h2), 'a later import is never recorded as free, whatever the request says');
  update settings set value = '3'::jsonb where key = 'profile.import_free';
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'free_left')::int = 2, 'more free imports in the setting give more at once');
  update settings set value = '1'::jsonb where key = 'profile.import_free';

  -- ---------- 7. The day's limit ----------
  for i in 3..5 loop
    perform dela_linkedin_import_done(duo, 'freelancer', repeat(i::text, 64), 'pdf', false, 2, a2);
  end loop;
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer') = 5, 'five imports on the freelancer side today');
  r := dela_linkedin_import_begin(duo, 'freelancer', repeat('9', 64));
  perform t_ok((r->>'ok')::boolean and (r->>'limit_reached')::boolean, 'the sixth is told the day''s limit is reached');
  r := dela_linkedin_import_done(duo, 'freelancer', repeat('9', 64), 'pdf', false, 2, a2);
  perform t_ok(r->>'reason' = 'import_daily_limit' and (r->>'per_day')::int = 5, 'and it cannot be counted past the limit');
  perform t_ok((dela_linkedin_import_begin(duo, 'freelancer', h1)->>'duplicate')::boolean, 'a file answered today still gets its answer at the limit');
  perform t_ok((dela_linkedin_import_begin(duo, 'attorney', h3)->>'limit_reached')::boolean is false, 'the attorney side is not at its limit');
  perform t_ok((dela_linkedin_import_begin(other, 'freelancer', h3)->>'limit_reached')::boolean is false, 'and another member is not either');
  update settings set value = '6'::jsonb where key = 'profile.import_per_day';
  perform t_ok((dela_linkedin_import_begin(duo, 'freelancer', repeat('9', 64))->>'limit_reached')::boolean is false, 'a higher limit in the setting applies at once');
  update settings set value = '5'::jsonb where key = 'profile.import_per_day';

  -- ---------- 8. After a day: the draft is removed, the count stays, the limit opens again ----------
  update linkedin_imports set created_at = now() - interval '25 hours' where person_id = duo and side = 'freelancer';
  r := dela_linkedin_import_begin(other, 'freelancer', h3);
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer' and answer is not null) = 0, 'drafts older than a day are removed, whoever asks next');
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer') = 5, 'the count stays');
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  perform t_ok((r->>'duplicate')::boolean is false and (r->>'limit_reached')::boolean is false and (r->>'free')::boolean is false and (r->>'used_today')::int = 0,
    'the next day the same file is a new import, the limit is open, and the free import stays used');
  perform t_ok((select answer is not null from linkedin_imports where person_id = duo and side = 'attorney'), 'a draft made today is kept');

  -- ---------- 9. Permission is checked again when the draft is counted ----------
  update feature_switches set state = 'off' where key = 'linkedin_import';
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', repeat('7', 64), 'pdf', false, 2, a2)->>'reason' = 'import_off', 'the switch turned off in between: nothing is counted');
  perform t_ok(not exists (select 1 from linkedin_imports where file_hash = repeat('7', 64)), 'and no row was written');
end $$;
rollback;
select 'linkedin import tests passed' as result;
