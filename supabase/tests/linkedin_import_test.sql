-- Step 141 tests (docs/briefs/step-141-import-from-linkedin.md): "Import from LinkedIn". The switch ships off, the
-- five settings exist, a place is held before the AI runs and given back when no draft is made, an import is counted
-- only when a draft exists, two files at once get one free import, the same file twice is one import, each side
-- has its own free import and its own day's limit, and the draft is removed after a day. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

-- One whole import in a test: hold the place, then complete it. Returns what dela_linkedin_import_done answers.
create or replace function t_import(p_person uuid, p_side text, p_hash text, p_kind text, p_own_key boolean, p_actions int, p_answer jsonb) returns jsonb language plpgsql as $$
declare b jsonb := dela_linkedin_import_begin(p_person, p_side, p_hash);
begin
  if (b->>'ok')::boolean is not true or (b->>'duplicate')::boolean or (b->>'limit_reached')::boolean then return b; end if;
  return dela_linkedin_import_done(p_person, p_side, (b->>'import_id')::uuid, p_hash, p_kind, (b->>'free')::boolean, p_own_key, p_actions, false, p_answer);
end $$;

do $$
declare
  duo uuid; other uuid; held uuid; own uuid; r jsonb; r2 jsonb; n int; i int; v_id uuid; v_id2 uuid;
  h1 text := repeat('1', 64); h2 text := repeat('2', 64); h3 text := repeat('3', 64); ha text := repeat('a', 64); hb text := repeat('b', 64); hc text := repeat('c', 64);
  a1 jsonb := '{"source":"lawfecta","linkedin":true,"draft":{"headline":"First"},"questions":[]}';
  a2 jsonb := '{"source":"lawfecta","linkedin":true,"draft":{"headline":"Second"},"questions":[]}';
begin
  insert into people (bd_member_id, display_name, email) values (99301, 'Bea Both', 'bea141@login.invalid') returning id into duo;
  insert into people (bd_member_id, display_name, email) values (99302, 'Otto Other', 'otto141@login.invalid') returning id into other;
  insert into people (bd_member_id, display_name, email) values (99303, 'Hana Held', 'hana141@login.invalid') returning id into held;
  insert into people (bd_member_id, display_name, email) values (99304, 'Kay Ownkey', 'kay141@login.invalid') returning id into own;
  update feature_switches set state = 'everyone' where key = 'profiles';
  perform dela_ensure_side(duo, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(duo, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(other, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(held, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(own, 'freelancer', 'fl_free', 'staff_grant');

  -- ---------- 1. What ships: the switch off, the five settings, a closed table ----------
  perform t_ok((select state from feature_switches where key = 'linkedin_import') = 'off', 'the switch linkedin_import ships off');
  perform t_ok(dela_int_setting('profile.import_free', -1) = 1 and dela_int_setting('ai.credits.profile_import', -1) = 2 and dela_int_setting('profile.import_per_day', -1) = 5
    and dela_int_setting('profile.import_max_mb', -1) = 5 and dela_int_setting('profile.import_max_pages', -1) = 15, 'the five settings are seeded with the numbers Stacey approved on 2026-12-21 (config/decisions.json)');
  perform t_ok((select count(*) from settings where key in ('profile.import_free', 'ai.credits.profile_import', 'profile.import_per_day', 'profile.import_max_mb', 'profile.import_max_pages') and label like 'Import from LinkedIn%') = 5, 'each setting says what it is for');
  perform t_ok((select count(*) from settings where key in ('profile.import_free', 'ai.credits.profile_import', 'profile.import_per_day', 'profile.import_max_mb', 'profile.import_max_pages')
    and status = 'C' and source like 'Stacey 2026-12-21%') = 5, 'each is recorded as approved, with who and when');
  perform t_ok((select relrowsecurity from pg_class where relname = 'linkedin_imports'), 'the table has row level security');
  perform t_ok(not exists (select 1 from pg_policies where tablename = 'linkedin_imports'), 'and no policy: only the api reaches it');
  perform t_ok(not has_table_privilege('anon', 'linkedin_imports', 'select') and not has_table_privilege('authenticated', 'linkedin_imports', 'select'), 'a visitor cannot read it');
  perform t_ok(not has_function_privilege('anon', 'dela_linkedin_import_begin(uuid, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'dela_linkedin_import_done(uuid, text, uuid, text, text, boolean, boolean, int, boolean, jsonb)', 'execute')
    and not has_function_privilege('anon', 'dela_linkedin_import_state(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'dela_linkedin_import_cancel(uuid, text, uuid)', 'execute') and not has_function_privilege('authenticated', 'dela_linkedin_import_cancel(uuid, text, uuid)', 'execute')
    and not has_function_privilege('anon', 'dela_linkedin_import_cleanup()', 'execute') and not has_function_privilege('authenticated', 'dela_linkedin_import_cleanup()', 'execute')
    and not has_function_privilege('anon', 'dela_linkedin_import_lock(uuid, text)', 'execute'), 'a visitor cannot call the functions');
  perform t_ok((select count(*) from pg_proc where proname = 'dela_linkedin_import_done') = 1, 'one dela_linkedin_import_done, not two with different lists');

  -- ---------- 2. Off until the switch is on, and only for a side the member has ----------
  perform t_ok(dela_linkedin_import_begin(duo, 'freelancer', h1)->>'reason' = 'import_off', 'with the switch off nothing starts');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', null, h1, 'pdf', true, false, 0, false, a1)->>'reason' = 'import_off', 'and nothing is counted');
  perform t_ok((select count(*) from linkedin_imports) = 0, 'no place is held either');
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'on')::boolean is false, 'the page is told it is off');
  update feature_switches set state = 'everyone' where key = 'linkedin_import';
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'on')::boolean, 'with the switch on the page is told it is on');
  perform t_ok(dela_linkedin_import_begin(other, 'attorney', h1)->>'reason' = 'no_side', 'a member without that side cannot import on it');
  perform t_ok(dela_linkedin_import_begin(duo, 'agency', h1)->>'reason' = 'no_side', 'only the attorney and the freelancer side');
  insert into holds (scope_type, scope_id, rule, reason, severity) values ('person', held::text, 'test_hold', 'step 141 test', 'high');
  perform t_ok(dela_linkedin_import_begin(held, 'freelancer', h1)->>'reason' = 'on_hold', 'a member on hold cannot import');
  perform t_ok((dela_linkedin_import_state(held, 'freelancer')->>'on')::boolean is false, 'and the page is told so: the button is not shown to a member on hold');
  perform t_ok(dela_linkedin_import_begin(duo, 'freelancer', 'short')->>'reason' = 'bad_request', 'a hash that is no hash is refused');
  perform t_ok((select count(*) from linkedin_imports) = 0, 'a refusal holds no place');

  -- ---------- 3. A place is held before the AI runs; the first import is free and counted only with a draft ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  v_id := (r->>'import_id')::uuid;
  perform t_ok((r->>'ok')::boolean and (r->>'free')::boolean and v_id is not null and (r->>'cost')::int = 2 and (r->>'limit_reached')::boolean is false and (r->>'duplicate')::boolean is false
    and (r->>'per_day')::int = 5 and (r->>'max_mb')::int = 5 and (r->>'max_pages')::int = 15, 'the first import is free, and the limits come from the settings');
  perform t_ok((select free and done_at is null and answer is null and actions = 0 from linkedin_imports where id = v_id), 'the place is held: a waiting row that claims the free import');
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'free_left')::int = 0 and (dela_linkedin_import_state(duo, 'freelancer')->>'used_today')::int = 1, 'a held place counts: the free import and a place in the day');
  -- The AI failed, or the file was refused: the place is given back
  perform t_ok((dela_linkedin_import_cancel(duo, 'freelancer', v_id)->>'removed')::int = 1, 'the held place is given back');
  perform t_ok((select count(*) from linkedin_imports) = 0 and (dela_linkedin_import_state(duo, 'freelancer')->>'free_left')::int = 1 and (dela_linkedin_import_state(duo, 'freelancer')->>'used_today')::int = 0,
    'a run with no draft is not counted and the free import is back');
  perform t_ok((dela_linkedin_import_cancel(duo, 'freelancer', v_id)->>'removed')::int = 0 and (dela_linkedin_import_cancel(duo, 'freelancer', null)->>'ok')::boolean, 'giving back twice, or nothing, is safe');
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  v_id := (r->>'import_id')::uuid;
  perform t_ok((r->>'free')::boolean, 'the next try is the free one again');
  perform t_ok((dela_linkedin_import_cancel(other, 'freelancer', v_id)->>'removed')::int = 0 and (dela_linkedin_import_cancel(duo, 'attorney', v_id)->>'removed')::int = 0, 'nobody else, and no other side, can give a member''s place back');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', v_id, 'short', 'pdf', true, false, 0, false, a1)->>'reason' = 'bad_request', 'an import needs the hash of its file');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', v_id, h1, 'scan', true, false, 0, false, a1)->>'reason' = 'bad_request', 'and is a PDF or pasted text');
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', v_id, h1, 'pdf', true, false, 0, false, '[]'::jsonb)->>'reason' = 'bad_request', 'and has a draft');
  r := dela_linkedin_import_done(duo, 'freelancer', v_id, h1, 'pdf', true, false, 0, false, a1);
  perform t_ok((r->>'ok')::boolean and (r->>'duplicate')::boolean is false and (r->>'free_left')::int = 0 and (r->>'cost')::int = 2 and (r->>'free')::boolean, 'the draft is counted, and the free import is used');
  perform t_ok((select free and actions = 0 and kind = 'pdf' and answer = a1 and done_at is not null and not name_ticked and id = v_id from linkedin_imports where person_id = duo and side = 'freelancer'), 'the held row is completed: it records a free import');
  perform t_ok((dela_linkedin_import_cancel(duo, 'freelancer', v_id)->>'removed')::int = 0, 'a finished import can never be given back');
  perform t_ok((select count(*) from linkedin_imports where id = v_id) = 1, 'it is still there');

  -- ---------- 4. The same file twice is one import with the first answer ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  perform t_ok((r->>'duplicate')::boolean and r->'answer' = a1 and (r->>'free_left')::int = 0 and r->>'import_id' is null, 'the same file again gets the first answer, and holds no new place');
  r := dela_linkedin_import_done(duo, 'freelancer', gen_random_uuid(), h1, 'pdf', false, false, 2, false, a2);
  perform t_ok((r->>'duplicate')::boolean and r->'answer' = a1, 'a second finish (two clicks at once) returns the first answer');
  perform t_ok((select count(*) from linkedin_imports where person_id = duo) = 1, 'and one import was counted');
  r := dela_linkedin_import_begin(other, 'freelancer', h1);
  perform t_ok((r->>'duplicate')::boolean is false and (r->>'free')::boolean, 'another member with the same file gets nothing of the first member''s');
  perform dela_linkedin_import_cancel(other, 'freelancer', (r->>'import_id')::uuid);

  -- ---------- 5. The sides do not mix ----------
  r := dela_linkedin_import_begin(duo, 'attorney', h1);
  perform t_ok((r->>'duplicate')::boolean is false and (r->>'free')::boolean and (r->>'used_today')::int = 1, 'the attorney side has its own free import and its own count, even for the same file');
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'used_today')::int = 1, 'and a place held on the attorney side is not counted on the freelancer side');
  r := dela_linkedin_import_done(duo, 'attorney', (r->>'import_id')::uuid, h1, 'pdf', true, false, 0, false, a2);
  perform t_ok((r->>'free_left')::int = 0 and (select count(*) from linkedin_imports where person_id = duo and side = 'attorney' and free) = 1, 'and it is counted on the attorney side only');
  perform t_ok(dela_linkedin_import_begin(duo, 'freelancer', h1)->'answer' = a1 and dela_linkedin_import_begin(duo, 'attorney', h1)->'answer' = a2, 'each side keeps its own answer');

  -- ---------- 6. Later imports are not free ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', h2);
  perform t_ok((r->>'free')::boolean is false and (r->>'free_left')::int = 0, 'the second file is not free');
  -- The same file sent twice at the same moment (two tabs): both requests share the one held place
  r2 := dela_linkedin_import_begin(duo, 'freelancer', h2);
  perform t_ok(r2->>'import_id' = r->>'import_id' and (r2->>'free')::boolean is false and (select count(*) from linkedin_imports where person_id = duo and side = 'freelancer' and done_at is null) = 1,
    'the same file while it is being read shares its held place: one place, not two');
  r := dela_linkedin_import_done(duo, 'freelancer', (r->>'import_id')::uuid, h2, 'text', true, false, 2, false, a2);
  perform t_ok((select not free and actions = 2 and kind = 'text' from linkedin_imports where person_id = duo and side = 'freelancer' and file_hash = h2), 'a later import is never recorded as free, whatever the request says');
  r := dela_linkedin_import_done(duo, 'freelancer', (r2->>'import_id')::uuid, h2, 'text', false, false, 2, false, a1);
  perform t_ok((r->>'duplicate')::boolean and r->'answer' = a2 and (select count(*) from linkedin_imports where person_id = duo and side = 'freelancer') = 2, 'the second of the two gets the first answer and is not counted again');
  update settings set value = '3'::jsonb where key = 'profile.import_free';
  perform t_ok((dela_linkedin_import_state(duo, 'freelancer')->>'free_left')::int = 2, 'more free imports in the setting give more at once');
  update settings set value = '1'::jsonb where key = 'profile.import_free';

  -- ---------- 6b. Two different files at the same moment: exactly one free import (AI review, issue 129) ----------
  r := dela_linkedin_import_begin(other, 'freelancer', ha);
  r2 := dela_linkedin_import_begin(other, 'freelancer', hb);
  v_id := (r->>'import_id')::uuid; v_id2 := (r2->>'import_id')::uuid;
  perform t_ok((r->>'free')::boolean and (r2->>'free')::boolean is false and v_id <> v_id2, 'the first file claims the free import; the second, sent before the first has its draft, is not free');
  perform t_ok((r2->>'free_left')::int = 0 and (r2->>'used_today')::int = 2, 'both hold a place in the day');
  -- The second finishes first: the order of the drafts does not matter
  perform dela_linkedin_import_done(other, 'freelancer', v_id2, hb, 'pdf', false, false, 2, false, a2);
  perform dela_linkedin_import_done(other, 'freelancer', v_id, ha, 'pdf', true, false, 0, false, a1);
  perform t_ok((select count(*) filter (where free) = 1 and count(*) = 2 and sum(actions) = 2 from linkedin_imports where person_id = other and side = 'freelancer'),
    'exactly one free import, and the other used the Dela AI actions of the setting');
  perform t_ok((select free and actions = 0 from linkedin_imports where id = v_id) and (select not free and actions = 2 from linkedin_imports where id = v_id2), 'each row records what its request was told');
  -- A request that claims "free" for a place that did not claim it is not believed
  r := dela_linkedin_import_begin(other, 'freelancer', hc);
  perform dela_linkedin_import_done(other, 'freelancer', (r->>'import_id')::uuid, hc, 'pdf', true, false, 0, false, a1);
  perform t_ok((select not free from linkedin_imports where person_id = other and file_hash = hc), 'free is what the held place claimed, never what the request says');

  -- ---------- 6c. The member's own AI key does not use up the free import (AI review, Payments 4) ----------
  r := dela_linkedin_import_begin(own, 'freelancer', ha);
  perform t_ok((r->>'free')::boolean, 'the place claims the free import while the AI runs');
  r := dela_linkedin_import_done(own, 'freelancer', (r->>'import_id')::uuid, ha, 'pdf', false, true, 2, false, a1);
  perform t_ok((r->>'ok')::boolean and (r->>'free_left')::int = 1 and (r->>'free')::boolean is false and (r->>'actions')::int = 0, 'a draft written on the member''s own key: the free import is still left');
  perform t_ok((select not free and actions = 0 and done_at is not null from linkedin_imports where person_id = own and file_hash = ha), 'it is recorded as not free with 0 actions, whatever the request says');
  perform t_ok((dela_linkedin_import_state(own, 'freelancer')->>'used_today')::int = 1, 'it still counts in the day');
  r := t_import(own, 'freelancer', hb, 'pdf', false, 0, a2);
  perform t_ok((r->>'free')::boolean and (r->>'free_left')::int = 0 and (select free from linkedin_imports where person_id = own and file_hash = hb), 'the next import, on Lawfecta''s key, is the free one');

  -- ---------- 6d. The tick on a file with another name is recorded, never the name (AI review, Data 2) ----------
  r := dela_linkedin_import_begin(own, 'freelancer', hc);
  perform dela_linkedin_import_done(own, 'freelancer', (r->>'import_id')::uuid, hc, 'pdf', false, false, 2, true, a2);
  perform t_ok((select name_ticked from linkedin_imports where person_id = own and file_hash = hc) and (select count(*) from linkedin_imports where name_ticked) = 1, 'the tick is on that import and on no other');
  perform t_ok(not exists (select 1 from information_schema.columns where table_name = 'linkedin_imports' and column_name ~ 'name' and column_name <> 'name_ticked'), 'no column holds the name in the file');

  -- ---------- 7. The day's limit, checked before the AI runs ----------
  for i in 3..4 loop
    perform t_import(duo, 'freelancer', repeat(i::text, 64), 'pdf', false, 2, a2);
  end loop;
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer') = 4, 'four imports on the freelancer side today');
  -- The fifth is being read (a held place): a sixth sent at the same moment is refused before the AI
  r := dela_linkedin_import_begin(duo, 'freelancer', repeat('5', 64));
  v_id := (r->>'import_id')::uuid;
  perform t_ok(v_id is not null and (r->>'limit_reached')::boolean is false, 'the fifth holds the last place');
  r2 := dela_linkedin_import_begin(duo, 'freelancer', repeat('9', 64));
  perform t_ok((r2->>'ok')::boolean and (r2->>'limit_reached')::boolean and r2->>'import_id' is null and (select count(*) from linkedin_imports where file_hash = repeat('9', 64)) = 0,
    'a sixth sent while the fifth is being read is told the limit is reached, and holds nothing');
  perform dela_linkedin_import_cancel(duo, 'freelancer', v_id);
  perform t_ok((dela_linkedin_import_begin(duo, 'freelancer', null)->>'limit_reached')::boolean is false, 'the fifth failed and gave its place back: the limit is open again');
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer') = 4, 'asking without a file (one too big to read) holds no place');
  perform t_import(duo, 'freelancer', repeat('5', 64), 'pdf', false, 2, a2);
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer' and done_at is not null) = 5, 'five imports on the freelancer side today');
  r := dela_linkedin_import_begin(duo, 'freelancer', repeat('9', 64));
  perform t_ok((r->>'ok')::boolean and (r->>'limit_reached')::boolean, 'the sixth is told the day''s limit is reached');
  perform t_ok((dela_linkedin_import_begin(duo, 'freelancer', null)->>'limit_reached')::boolean, 'and so is a file too big to read');
  r := dela_linkedin_import_done(duo, 'freelancer', gen_random_uuid(), repeat('9', 64), 'pdf', false, false, 2, false, a2);
  perform t_ok(r->>'reason' = 'import_daily_limit' and (r->>'per_day')::int = 5, 'and it cannot be counted past the limit');
  perform t_ok((dela_linkedin_import_begin(duo, 'freelancer', h1)->>'duplicate')::boolean, 'a file answered today still gets its answer at the limit');
  r := dela_linkedin_import_begin(duo, 'attorney', h3);
  perform t_ok((r->>'limit_reached')::boolean is false, 'the attorney side is not at its limit');
  perform dela_linkedin_import_cancel(duo, 'attorney', (r->>'import_id')::uuid);
  r := dela_linkedin_import_begin(other, 'freelancer', h3);
  perform t_ok((r->>'limit_reached')::boolean is false, 'and another member is not either');
  perform dela_linkedin_import_cancel(other, 'freelancer', (r->>'import_id')::uuid);
  update settings set value = '6'::jsonb where key = 'profile.import_per_day';
  r := dela_linkedin_import_begin(duo, 'freelancer', repeat('9', 64));
  perform t_ok((r->>'limit_reached')::boolean is false, 'a higher limit in the setting applies at once');
  perform dela_linkedin_import_cancel(duo, 'freelancer', (r->>'import_id')::uuid);
  update settings set value = '5'::jsonb where key = 'profile.import_per_day';

  -- ---------- 8. After a day: the draft is removed, the count stays, the limit opens again ----------
  update linkedin_imports set created_at = now() - interval '25 hours', done_at = now() - interval '25 hours' where person_id = duo and side = 'freelancer';
  -- The scheduled clean-up (0715_linkedin_import_cron.sql runs this function every hour), with nobody importing
  r := dela_linkedin_import_cleanup();
  perform t_ok((r->>'drafts')::int = 5 and (r->>'waiting')::int = 0, 'the scheduled clean-up says what it emptied: ' || r::text);
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer' and answer is not null) = 0, 'drafts older than a day are removed on the schedule, with nobody importing');
  perform t_ok((select count(*) from linkedin_imports where person_id = duo and side = 'freelancer') = 5, 'the count stays');
  perform t_ok((select answer is not null from linkedin_imports where person_id = duo and side = 'attorney'), 'a draft made today is kept');
  perform t_ok((dela_linkedin_import_cleanup()->>'drafts')::int = 0, 'running it again changes nothing');
  -- The backup: the same clean-up whenever someone imports
  update linkedin_imports set created_at = now() - interval '25 hours', done_at = now() - interval '25 hours' where person_id = own and file_hash = ha;
  r := dela_linkedin_import_begin(other, 'freelancer', h3);
  perform dela_linkedin_import_cancel(other, 'freelancer', (r->>'import_id')::uuid);
  perform t_ok((select answer is null from linkedin_imports where person_id = own and file_hash = ha), 'drafts older than a day are removed too whenever anyone imports');
  r := dela_linkedin_import_begin(duo, 'freelancer', h1);
  perform t_ok((r->>'duplicate')::boolean is false and (r->>'limit_reached')::boolean is false and (r->>'free')::boolean is false and (r->>'used_today')::int = 1,
    'the next day the same file is a new import, the limit is open, and the free import stays used');
  perform dela_linkedin_import_cancel(duo, 'freelancer', (r->>'import_id')::uuid);

  -- ---------- 8b. A held place left by a crashed request: after 10 minutes it holds nothing and is removed ----------
  delete from linkedin_imports where person_id = held;
  delete from holds where scope_id = held::text and rule = 'test_hold';
  r := dela_linkedin_import_begin(held, 'freelancer', ha);
  v_id := (r->>'import_id')::uuid;
  perform t_ok((r->>'free')::boolean and (dela_linkedin_import_state(held, 'freelancer')->>'free_left')::int = 0, 'a held place claims the free import');
  update linkedin_imports set created_at = now() - interval '11 minutes' where id = v_id;
  perform t_ok((dela_linkedin_import_state(held, 'freelancer')->>'free_left')::int = 1 and (dela_linkedin_import_state(held, 'freelancer')->>'used_today')::int = 0,
    'after 10 minutes it no longer claims the free import or a place in the day');
  -- Its draft arrives late after all: the old place is not used, a place is taken now, with the limit checked again
  r := dela_linkedin_import_done(held, 'freelancer', v_id, ha, 'pdf', true, false, 0, false, a1);
  perform t_ok((r->>'ok')::boolean and (r->>'free')::boolean and (select count(*) from linkedin_imports where person_id = held) = 1 and not exists (select 1 from linkedin_imports where id = v_id),
    'a draft that arrives after its place ran out is counted on a new place');
  r := dela_linkedin_import_begin(held, 'freelancer', hb);
  v_id := (r->>'import_id')::uuid;
  update linkedin_imports set created_at = now() - interval '11 minutes' where id = v_id;
  r := dela_linkedin_import_cleanup();
  perform t_ok((r->>'waiting')::int = 1 and not exists (select 1 from linkedin_imports where id = v_id) and (select count(*) from linkedin_imports where person_id = held) = 1,
    'the clean-up removes the crashed request''s place and leaves the finished import');
  -- With no place held and the day full, a late draft is refused: the api gives the Dela AI actions back
  update settings set value = '1'::jsonb where key = 'profile.import_per_day';
  r := dela_linkedin_import_done(held, 'freelancer', v_id, hb, 'pdf', false, false, 2, false, a2);
  perform t_ok(r->>'reason' = 'import_daily_limit' and (select count(*) from linkedin_imports where person_id = held) = 1, 'a late draft past the limit is refused and not counted');
  update settings set value = '5'::jsonb where key = 'profile.import_per_day';

  -- ---------- 9. Permission is checked again when the draft is counted ----------
  r := dela_linkedin_import_begin(duo, 'freelancer', repeat('7', 64));
  v_id := (r->>'import_id')::uuid;
  update feature_switches set state = 'off' where key = 'linkedin_import';
  perform t_ok(dela_linkedin_import_done(duo, 'freelancer', v_id, repeat('7', 64), 'pdf', false, false, 2, false, a2)->>'reason' = 'import_off', 'the switch turned off in between: nothing is counted');
  perform t_ok((select done_at is null and answer is null from linkedin_imports where id = v_id), 'the place is still only held, with no draft');
  -- The api gives the place back after a refusal, which works with the switch off
  perform t_ok((dela_linkedin_import_cancel(duo, 'freelancer', v_id)->>'removed')::int = 1, 'the place is given back with the switch off');
  perform t_ok(not exists (select 1 from linkedin_imports where file_hash = repeat('7', 64)), 'and no row is left');
end $$;
rollback;
select 'linkedin import tests passed' as result;
