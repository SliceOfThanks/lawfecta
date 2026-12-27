-- Step 149b fix 1 tests (migration 0834, AI review 151).
-- 1. A "bd" sample is copied only from a login for tests: a test_accounts row whose note starts with "USE FOR TESTS".
-- 2. dela_profile_audit_trial_step_redact clears what a trial stored of a sample the sensitive data check stopped:
--    the text of every step of the sample is gone, its open steps end as failed with "sensitive_data", no new step is
--    made for it, the other sample is untouched, and the audit log holds one line with no text.
-- 3. "Save a setting" refuses profile_audit.trial_attempts outside 1 to 10 and profile_audit.trial_stuck_minutes
--    outside 0 to 1440, and every earlier check of that function still works.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  boss uuid; kept uuid; login uuid; r jsonb; n jsonb; t1 uuid; t2 uuid; s1 uuid; s2 uuid; v_hist bigint; v_def text;
  -- A made-up line that stands for text the check stops. The check itself is the api's; the database only clears.
  mark text := 'MARK-149B-FIX1';
  samples jsonb;
  lv jsonb := '{"h1": {"level": 2, "reason": "r"}, "s1": {"level": 2, "reason": "r"}}';
  items jsonb := '[{"part": "headline", "target_field": "headline", "kind": "rewrite", "priority": "recommended", "title": "t", "reason": "why", "questions": []},
    {"part": "summary", "target_field": "summary", "kind": "questions", "priority": "recommended", "title": "t", "reason": "why", "questions": ["Who?"]}]';
begin
  insert into people (bd_member_id, display_name, email) values (9149201, 'Olive Owner', 'olive149f@login.invalid') returning id into boss;
  insert into people (bd_member_id, display_name, email) values (9149202, 'Kit Kept', 'kit149f@login.invalid') returning id into kept;
  insert into people (bd_member_id, display_name, email) values (9149203, 'Lou Login', 'lou149f@login.invalid') returning id into login;
  insert into staff_roles (person_id, role) values (boss, 'owner');
  perform dela_ensure_side(kept, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(login, 'freelancer', 'fl_pro', 'staff_grant');
  insert into member_profiles (person_id, side, body) values
    (kept, 'freelancer', '{"headline": "Kept on the list", "summary": "Words that must not be copied."}'),
    (login, 'freelancer', '{"headline": "A login for tests", "summary": "A saved summary."}');

  -- ---------- 1. Only a login for tests is copied ----------
  insert into test_accounts (email, bd_member_id, note) values ('kit149f@login.invalid', 9149202, 'Kept hidden for an old check');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "kept", "bd": 9149202}]', 1) = '{"ok": false, "reason": "not_a_test_account", "key": "kept"}'::jsonb,
    'a test_accounts row whose note does not start with "USE FOR TESTS" is refused with not_a_test_account');
  update test_accounts set note = '' where bd_member_id = 9149202;
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "kept", "bd": 9149202}]', 1)->>'reason' = 'not_a_test_account', 'a row with no note is refused');
  update test_accounts set note = 'Do not USE FOR TESTS' where bd_member_id = 9149202;
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "kept", "bd": 9149202}]', 1)->>'reason' = 'not_a_test_account', 'the words must stand at the start of the note');
  insert into test_accounts (email, bd_member_id, note) values ('lou149f@login.invalid', 9149203, 'USE FOR TESTS: step 149b fix 1');
  update test_accounts set removed_at = now() where bd_member_id = 9149203;
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "login", "bd": 9149203}]', 1)->>'reason' = 'not_a_test_account', 'a login for tests that was removed is refused');
  update test_accounts set removed_at = null where bd_member_id = 9149203;
  perform t_ok(not exists (select 1 from profile_audit_trials) and not exists (select 1 from jobs where kind = 'profile_audit_trial'), 'every refused start stored nothing and queued nothing');
  r := dela_profile_audit_trial_start(boss, 'Login trial', '[{"key": "login", "bd": 9149203}]', 1);
  t1 := (r->>'trial_id')::uuid;
  perform t_ok(r->>'ok' = 'true' and (select input->'profile'->>'headline' = 'A login for tests' and (input->>'from_bd')::boolean from profile_audit_trial_steps where trial_id = t1),
    'a row whose note starts with "USE FOR TESTS" is accepted and its saved profile is copied: ' || r::text);
  perform dela_profile_audit_trial_cancel(boss, t1);

  -- ---------- 2. The text of a stopped sample is cleared ----------
  perform t_ok((select count(*) = 1 and bool_and(has_function_privilege('service_role', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute')
      and not has_function_privilege('public', p.oid, 'execute'))
    from pg_proc p where p.proname = 'dela_profile_audit_trial_step_redact'), 'the new function is for the service role only');
  perform t_ok(dela_profile_audit_trial_step_redact(gen_random_uuid()) = '{"ok": false, "reason": "not_found"}'::jsonb, 'an unknown step is not found');
  samples := jsonb_build_array(
    jsonb_build_object('key', 'bad', 'label', 'The stopped one', 'profile', jsonb_build_object('headline', 'Paralegal', 'summary', 'Summary.', 'experience', 'Six years. ' || mark, 'services', jsonb_build_array(jsonb_build_object('title', mark, 'for_whom', 'Firms')),
      'skills', jsonb_build_array(mark)), 'answers', jsonb_build_object('summary', jsonb_build_array(mark))),
    jsonb_build_object('key', 'late', 'profile', jsonb_build_object('headline', 'Bookkeeper', 'summary', 'Summary.'), 'answers', jsonb_build_object('summary', jsonb_build_array('Solo attorneys. ' || mark), 'headline', jsonb_build_array('Fine.'))),
    jsonb_build_object('key', 'clean', 'profile', jsonb_build_object('headline', 'Clean sample', 'summary', 'Nothing to stop.')));
  r := dela_profile_audit_trial_start(boss, 'Redact trial', samples, 2);
  t2 := (r->>'trial_id')::uuid;
  perform t_ok(r->>'ok' = 'true' and (select count(*) = 2 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'bad' and input::text like '%' || mark || '%'),
    'before: the start stores the sample''s text in each of its steps');

  -- The check stops run 1 of the first sample: the worker clears the sample, then ends the step with the reason
  n := dela_profile_audit_trial_next(t2, 1);
  s1 := (n->'step'->>'id')::uuid;
  perform t_ok(n->'step'->>'sample_key' = 'bad' and (n->'step'->>'run_no')::int = 1, 'the first step is run 1 of the first sample');
  r := dela_profile_audit_trial_step_redact(s1);
  perform t_ok(r = '{"ok": true, "steps_cleared": 2, "steps_ended": 1}'::jsonb, 'the sample''s two steps are cleared and the one still queued is ended: ' || r::text);
  perform t_ok((select bool_and(input = '{"key": "bad", "label": "The stopped one", "redacted": true}'::jsonb) and count(*) = 2 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'bad'),
    'each step of the sample keeps only the key, the label and "redacted": true');
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'bad' and (input::text like '%' || mark || '%' or output::text like '%' || mark || '%' or error like '%' || mark || '%')),
    'the text is gone from every step of the sample: profile boxes, services, skills and answers');
  perform t_ok((select status = 'running' from profile_audit_trial_steps where id = s1)
    and (select status = 'failed' and error = 'sensitive_data' and done_at is not null and attempts = 0 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'bad' and run_no = 2),
    'the step that was stopped is left for the worker to end with its reason; the sample''s queued step ends as failed with "sensitive_data"');
  perform t_ok((select count(*) = 2 and bool_and(status = 'queued' and input::text like '%' || mark || '%') from profile_audit_trial_steps where trial_id = t2 and sample_key = 'late')
    and (select count(*) = 2 and bool_and(status = 'queued' and input->'profile'->>'headline' = 'Clean sample') from profile_audit_trial_steps where trial_id = t2 and sample_key = 'clean'),
    'the other samples are not touched');
  perform t_ok((select count(*) = 1 and bool_and(actor_type = 'worker' and actor_id is null and object_id = t2::text and detail = '{"sample": "bad", "steps_cleared": 2, "steps_ended": 1}'::jsonb and detail::text not like '%' || mark || '%')
    from audit_log where action = 'profile_audit_trial_redacted'), 'one line in the audit log: the trial, the sample and the counts, never the text');
  perform t_ok(dela_profile_audit_trial_step_redact(s1) = '{"ok": true, "steps_cleared": 0, "steps_ended": 0}'::jsonb
    and (select count(*) = 1 from audit_log where action = 'profile_audit_trial_redacted'), 'doing it again changes nothing and writes no second line');
  r := dela_profile_audit_trial_step_failed(s1, 'sensitive: sensitive_data (ssn)', false);
  perform t_ok(r->>'status' = 'failed' and (select status = 'failed' and error = 'sensitive: sensitive_data (ssn)' and input->>'redacted' = 'true' from profile_audit_trial_steps where id = s1)
    and (select count(*) = 2 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'bad'), 'the worker ends the step with the reason of the check, and the sample gets no new step');

  -- The second sample: both fresh audits pass, the headline draft is done, then the check stops the summary draft
  -- (its answer holds the text). The finished draft and the audits of that sample hold the same sample text.
  n := dela_profile_audit_trial_next(t2, 2);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv, 'integrity', '{}'::jsonb, 'items', items, 'held', false), 'score', 60, 'band', 'Taking shape', 'input_tokens', 100, 'output_tokens', 20));
  n := dela_profile_audit_trial_next(t2, 3);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv, 'held', false), 'score', 64, 'band', 'Taking shape', 'input_tokens', 100, 'output_tokens', 20));
  perform t_ok((select array_agg(item_key order by seq) = array['headline', 'summary'] and bool_and(status = 'queued' and input::text like '%' || mark || '%') from profile_audit_trial_steps where trial_id = t2 and sample_key = 'late' and kind = 'rewrite'),
    'the two rewrite steps of the second sample are stored, each with the sample''s text');
  -- The steps are taken in the order they were stored: the two audits of the clean sample come before the rewrites
  n := dela_profile_audit_trial_next(t2, 4);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv, 'held', false), 'score', 70, 'band', 'Clear'));
  n := dela_profile_audit_trial_next(t2, 5);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv, 'held', false), 'score', 70, 'band', 'Clear'));
  n := dela_profile_audit_trial_next(t2, 6);
  perform t_ok(n->'step'->>'kind' = 'rewrite' and n->'step'->>'item_key' = 'headline', 'then the headline draft of the second sample');
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('field', 'headline', 'kind', 'rewrite', 'answers', jsonb_build_array('Fine.'), 'text', 'Legal Bookkeeper for small firms'), 'input_tokens', 50, 'output_tokens', 10));
  n := dela_profile_audit_trial_next(t2, 7);
  s2 := (n->'step'->>'id')::uuid;
  perform t_ok(n->'step'->>'kind' = 'rewrite' and n->'step'->>'item_key' = 'summary' and n->'step'->'input'->'answers'->'summary'->>0 like '%' || mark, 'and the summary draft, whose answer the check stops');
  r := dela_profile_audit_trial_step_redact(s2);
  perform t_ok(r = '{"ok": true, "steps_cleared": 4, "steps_ended": 0}'::jsonb, 'the four steps of the sample are cleared: ' || r::text);
  r := dela_profile_audit_trial_step_failed(s2, 'sensitive: sensitive_data (ssn)', false);
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t2 and (input::text like '%' || mark || '%' or output::text like '%' || mark || '%')),
    'nothing of the stopped text is left anywhere in the trial');
  perform t_ok((select bool_and(input = '{"key": "late", "label": "late", "redacted": true}'::jsonb) and count(*) = 4 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'late')
    and (select output = '{"redacted": true}'::jsonb and status = 'done' and input_tokens = 50 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'late' and kind = 'rewrite' and item_key = 'headline')
    and (select output = '{}'::jsonb and status = 'failed' from profile_audit_trial_steps where id = s2),
    'a finished draft of the sample (the answers it used and its text) is cleared too; its tokens stay');
  perform t_ok((select array_agg(score order by run_no) = array[60, 64] and bool_and(status = 'done' and output->'levels' = lv) from profile_audit_trial_steps where trial_id = t2 and sample_key = 'late' and kind = 'audit'),
    'the results of the sample''s finished audits stay: levels and scores of a text that passed the check');
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t2 and sample_key = 'late' and kind = 'reaudit'),
    'no audit of a changed copy is made for a sample whose text was cleared');
  -- The clean sample goes on: its audit of the copy is left out (no drafts), and the trial ends
  n := dela_profile_audit_trial_next(t2, 8);
  perform t_ok(n->'step'->>'sample_key' = 'clean' and n->'step'->>'kind' = 'reaudit' and n->'step'->'input'->'profile'->>'headline' = 'Clean sample', 'the clean sample still gets its next step, with its text');
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, '{"skipped": true, "error": "no_rewrites"}');
  n := dela_profile_audit_trial_next(t2, 9);
  perform t_ok(n = '{"ok": true, "finished": true, "status": "done"}'::jsonb, 'the trial ends as done: ' || n::text);
  r := dela_profile_audit_trial_report(t2);
  perform t_ok(r->>'ok' = 'true' and jsonb_array_length(r->'samples') = 3 and r::text not like '%' || mark || '%'
    and (select count(*) = 3 from jsonb_array_elements(r->'not_done') x where x->>'sample' in ('bad', 'late') and x->>'status' = 'failed'), 'the report still reads, names the stopped steps and holds none of the text');

  -- ---------- 3. The settings checks ----------
  select count(*) into v_hist from settings_history where key in ('profile_audit.trial_attempts', 'profile_audit.trial_stuck_minutes');
  perform t_ok(dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '0', 'C', 't') = '{"ok": false, "reason": "bad_value", "message": "Enter a whole number from 1 to 10."}'::jsonb
    and dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '11', 'C', 't')->>'reason' = 'bad_value' and dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '2.5', 'C', 't')->>'reason' = 'bad_value'
    and dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '-1', 'C', 't')->>'reason' = 'bad_value' and dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '100', 'C', 't')->>'reason' = 'bad_value'
    and dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '"3"', 'C', 't')->>'reason' = 'wrong_type',
    'tries for a step: a value outside 1 to 10, or not a whole number, is refused with a sentence');
  perform t_ok(dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '-1', 'C', 't') = '{"ok": false, "reason": "bad_value", "message": "Enter a whole number from 0 to 1440."}'::jsonb
    and dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '1441', 'C', 't')->>'reason' = 'bad_value' and dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '7.5', 'C', 't')->>'reason' = 'bad_value'
    and dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '20000', 'C', 't')->>'reason' = 'bad_value' and dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '"10"', 'C', 't')->>'reason' = 'wrong_type',
    'minutes before a stuck trial is queued again: a value outside 0 to 1440, or not a whole number, is refused with a sentence');
  perform t_ok(dela_int_setting('profile_audit.trial_attempts', 0) = 3 and dela_int_setting('profile_audit.trial_stuck_minutes', 0) = 10
    and (select count(*) from settings_history where key in ('profile_audit.trial_attempts', 'profile_audit.trial_stuck_minutes')) = v_hist, 'and nothing was changed or recorded');
  r := dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '10', 'C', 't');
  perform t_ok((r->>'ok')::boolean and dela_int_setting('profile_audit.trial_attempts', 0) = 10, '10 tries are allowed: ' || r::text);
  r := dela_admin_set_setting(boss, 'profile_audit.trial_attempts', '1', 'C', 't');
  perform t_ok((r->>'ok')::boolean and dela_int_setting('profile_audit.trial_attempts', 0) = 1, 'and so is 1: ' || r::text);
  r := dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '0', 'C', 't');
  perform t_ok((r->>'ok')::boolean and dela_int_setting('profile_audit.trial_stuck_minutes', -1) = 0, '0 minutes (off) is allowed: ' || r::text);
  r := dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '1440', 'C', 't');
  perform t_ok((r->>'ok')::boolean and dela_int_setting('profile_audit.trial_stuck_minutes', 0) = 1440, 'and so is a day, 1440: ' || r::text);
  r := dela_admin_set_setting(boss, 'profile_audit.trial_stuck_minutes', '999', 'C', 't');
  perform t_ok((r->>'ok')::boolean and dela_int_setting('profile_audit.trial_stuck_minutes', 0) = 999, 'and a number in between: ' || r::text);
  -- The earlier checks of "save a setting" are still there
  perform t_ok(dela_admin_set_setting(boss, 'profile_audit.questions_max', '9', 'C', 't') = '{"ok": false, "reason": "bad_value", "message": "Enter a whole number from 1 to 8."}'::jsonb
    and dela_admin_set_setting(boss, 'ai.default_provider', '"other"', 'C', 't')->>'reason' = 'bad_value'
    and dela_admin_set_setting(boss, 'ai.secondary_within_seconds', '301', 'C', 't')->>'reason' = 'bad_value', 'the earlier checks still refuse: the questions for one part, the AI provider, the seconds');
  perform t_ok((dela_admin_set_setting(boss, 'profile_audit.trial_runs_max', '4', 'C', 't')->>'ok')::boolean, 'and the new checks touch no other setting');
  v_def := pg_get_functiondef('dela_admin_set_setting'::regproc);
  perform t_ok((length(v_def) - length(replace(v_def, 'profile_audit.trial_attempts', ''))) / length('profile_audit.trial_attempts') = 1, 'the check is in the function once');
  perform t_ok((select bool_and(note like 'A whole number from %') and count(*) = 2 from settings where key in ('profile_audit.trial_attempts', 'profile_audit.trial_stuck_minutes')), 'each of the two settings says its range in its note');
end $$;

rollback;
select 'profile audit trial fix 1 tests passed' as result;
