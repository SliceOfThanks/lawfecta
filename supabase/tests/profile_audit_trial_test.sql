-- Step 149b tests: the profile audit trial tool (migration 0822).
-- The two limits are settings; the two tables have row level security, no policy and no right for a browser role;
-- only the owner starts, cancels and deletes a trial (a member, support and nobody are refused); the limits; one trial
-- at a time; a sample that is malformed; only a test account's saved profile is copied, and only what the audit reads;
-- one job is queued; a step is handed out, tried again, failed and left out (one that ended is never handed out again); the rewrite steps and the audit of
-- the changed copy appear when their turn comes; the report's numbers; cancel and delete with their lines in the
-- audit log (never any profile text); and nothing of a member's audit or profile changes.
-- Review of 2026-12-24: cancel ends a running step as failed, and an answer that comes back later is not stored (its
-- tokens are); a step left running for longer than the lease is taken over by the next job; a trial whose jobs all
-- died is queued again after profile_audit.trial_stuck_minutes, once, and not while a job is alive, not while steps
-- still change, not with the setting at 0 and not when the trial has ended.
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
  boss uuid; team uuid; mem uuid; tester uuid; other uuid; r jsonb; n jsonb; t1 uuid; t2 uuid; t3 uuid; t4 uuid; s1 uuid; s2 uuid; s4 uuid; ok boolean; i int; rep jsonb; sam jsonb;
  v_audits bigint; v_items bigint; v_prefs bigint; v_mp text; v_quota bigint; v_jobs bigint;
  good jsonb := '[{"key": "a", "label": "Sample A", "profile": {"headline": "Civil Litigation Paralegal", "summary": "I help small firms with discovery.", "experience": "Six years.", "education": ""},
      "categories": ["Paralegal Services"], "prefs": {"education_none": true}, "answers": {"summary": ["Solo attorneys."], "experience": []}},
    {"key": "b", "profile": {"headline": "Legal Bookkeeper"}}]';
  lv2 jsonb := '{"h1": {"level": 2, "reason": "r"}, "s1": {"level": 2, "reason": "r"}, "d1": {"level": null, "reason": ""}}';
  lv3 jsonb := '{"h1": {"level": 3, "reason": "r"}, "s1": {"level": 2, "reason": "r"}, "d1": {"level": null, "reason": ""}}';
  items jsonb := '[{"part": "summary", "target_field": "summary", "kind": "questions", "priority": "recommended", "title": "t", "reason": "why", "questions": ["Who?"]},
    {"part": "headline", "target_field": "headline", "kind": "rewrite", "priority": "recommended", "title": "t", "reason": "why", "questions": []},
    {"part": "whole", "target_field": null, "kind": "advice", "priority": "recommended", "title": "t", "reason": "advice", "questions": []}]';
begin
  -- ---------- 1. What the migration creates ----------
  perform t_ok(dela_int_setting('profile_audit.trial_profiles_max', 0) = 12 and dela_int_setting('profile_audit.trial_runs_max', 0) = 5, 'twelve profiles and five runs at most: both are settings');
  perform t_ok((select bool_and(status = 'C' and source like 'Stacey 2026-12-24%' and section = 'Profile audit' and label <> '') and count(*) = 2 from settings
    where key in ('profile_audit.trial_profiles_max', 'profile_audit.trial_runs_max')), 'each setting says where it comes from');
  perform t_ok((select bool_and(c.relrowsecurity) and count(*) = 2 from pg_class c where c.relname in ('profile_audit_trials', 'profile_audit_trial_steps'))
    and not exists (select 1 from pg_policies where tablename in ('profile_audit_trials', 'profile_audit_trial_steps'))
    and not exists (select 1 from unnest(array['profile_audit_trials', 'profile_audit_trial_steps']) t, unnest(array['anon', 'authenticated']) u, unnest(array['select', 'insert', 'update', 'delete']) x
      where has_table_privilege(u, t, x))
    and has_table_privilege('service_role', 'profile_audit_trials', 'select') and has_table_privilege('service_role', 'profile_audit_trial_steps', 'select'),
    'the two tables have row level security, no policy and no right for a browser role; the service role reads them');
  perform t_ok(dela_int_setting('profile_audit.trial_attempts', 0) = 3 and dela_int_setting('profile_audit.trial_stuck_minutes', 0) = 10
    and (select bool_and(status = 'C' and source like 'Stacey 2026-12-24%' and section = 'Profile audit' and label <> '' and note <> '') and count(*) = 2 from settings
      where key in ('profile_audit.trial_attempts', 'profile_audit.trial_stuck_minutes')), 'three tries for a step and ten minutes before a stuck trial is queued again: both are settings');
  perform t_ok((select count(*) = 11 and bool_and(has_function_privilege('service_role', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute'))
    from pg_proc p where p.proname like 'dela_profile_audit_trial%'), 'eleven functions (ten of migration 0822 and the one of fix 1), none of them callable from a browser');

  insert into people (bd_member_id, display_name, email) values (9149101, 'Olive Owner', 'olive149b@login.invalid') returning id into boss;
  insert into people (bd_member_id, display_name, email) values (9149102, 'Tess Team', 'tess149b@login.invalid') returning id into team;
  insert into people (bd_member_id, display_name, email) values (9149103, 'Mia Member', 'mia149b@login.invalid') returning id into mem;
  insert into people (bd_member_id, display_name, email) values (9149104, 'Tina Tester', 'tina149b@login.invalid') returning id into tester;
  insert into people (bd_member_id, display_name, email) values (9149105, 'Rae Real', 'rae149b@login.invalid') returning id into other;
  insert into staff_roles (person_id, role) values (boss, 'owner'), (team, 'support');
  perform dela_ensure_side(mem, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(tester, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(other, 'freelancer', 'fl_pro', 'staff_grant');
  insert into test_accounts (email, bd_member_id, note) values ('tina149b@login.invalid', 9149104, 'USE FOR TESTS: step 149b');
  insert into member_profiles (person_id, side, body) values
    (tester, 'freelancer', '{"first_name": "Tina", "last_name": "Tester", "phone": "555 010 0199", "headline": "Test Paralegal", "summary": "A saved summary.", "experience": "A saved experience.",
      "services": [{"title": "Discovery", "for_whom": "Firms", "price_from_cents": 5000}], "skills": ["Proofreading"], "software": ["Clio"], "categories": ["s1"]}'),
    (other, 'freelancer', '{"headline": "A real member", "summary": "Real words that must never be copied."}');
  select count(*) into v_audits from profile_audits;
  select count(*) into v_items from profile_audit_items;
  select count(*) into v_prefs from profile_audit_prefs;
  select count(*) into v_quota from quota_reservations;
  select md5(string_agg(person_id::text || side || body::text || version::text || updated_at::text, '|' order by person_id, side)) into v_mp from member_profiles;

  -- ---------- 2. Who may start one ----------
  ok := false;
  begin perform dela_profile_audit_trial_start(mem, 'Trial', good, 2); exception when others then ok := sqlerrm = 'forbidden'; end;
  perform t_ok(ok, 'a member cannot start a trial');
  ok := false;
  begin perform dela_profile_audit_trial_start(team, 'Trial', good, 2); exception when others then ok := sqlerrm = 'forbidden'; end;
  perform t_ok(ok, 'support cannot start a trial: the owner role only');
  ok := false;
  begin perform dela_profile_audit_trial_start(null, 'Trial', good, 2); exception when others then ok := sqlerrm = 'forbidden'; end;
  perform t_ok(ok, 'nobody (no signed-in person) cannot start a trial');
  perform t_ok(not exists (select 1 from profile_audit_trials), 'a refused start stores nothing');

  -- ---------- 3. The limits and a malformed sample ----------
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', (select jsonb_agg(jsonb_build_object('key', 'k' || g, 'profile', jsonb_build_object('headline', 'H'))) from generate_series(1, 13) g), 1)->>'reason' = 'too_many',
    'thirteen samples are more than the setting allows');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', good, 6)->>'reason' = 'too_many', 'six runs are more than the setting allows');
  update settings set value = '1'::jsonb where key = 'profile_audit.trial_profiles_max';
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', good, 1)->>'reason' = 'too_many', 'the limit is read from the setting at the moment of the start');
  update settings set value = '12'::jsonb where key = 'profile_audit.trial_profiles_max';
  perform t_ok(dela_profile_audit_trial_start(boss, '  ', good, 1)->>'reason' = 'bad_request' and dela_profile_audit_trial_start(boss, 'Trial', good, 0)->>'reason' = 'bad_request', 'a trial needs a name and at least one run');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '{}', 1)->>'reason' = 'bad_sample' and dela_profile_audit_trial_start(boss, 'Trial', '[]', 1)->>'reason' = 'bad_sample', 'the samples are a list with at least one sample');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "Bad Key", "profile": {"headline": "H"}}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"profile": {"headline": "H"}}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": "H"}}, {"key": "a", "profile": {"headline": "H"}}]', 1)->>'reason' = 'bad_sample', 'a sample needs a key of its own');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a"}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "bd": 9149104, "profile": {"headline": "H"}}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": "text"}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": 5}}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": "H", "skills": "one"}}]', 1)->>'reason' = 'bad_sample', 'a sample gives a profile or a member number, and the profile has the right shape');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": " ", "education": "A degree"}}]', 1)->>'reason' = 'bad_sample', 'a sample with no headline, summary or experience has nothing to judge');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": "H"}, "answers": {"summary": "one"}}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": "H"}, "answers": {"summary": [1]}}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": "H"}, "categories": [1]}]', 1)->>'reason' = 'bad_sample'
    and dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "a", "profile": {"headline": "H"}, "prefs": []}]', 1)->>'reason' = 'bad_sample', 'answers are lists of texts, categories a list of names, prefs an object');

  -- ---------- 4. Only a test account's saved profile is copied ----------
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "real", "bd": 9149105}]', 1)->>'reason' = 'not_a_test_account', 'a member who is not on the test accounts list is never copied');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "none", "bd": 9149999}]', 1)->>'reason' = 'not_a_test_account', 'an unknown member number is refused the same way');
  update test_accounts set removed_at = now() where bd_member_id = 9149104;
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "gone", "bd": 9149104}]', 1)->>'reason' = 'not_a_test_account', 'an account taken off the list is no longer copied');
  update test_accounts set removed_at = null where bd_member_id = 9149104;
  insert into test_accounts (bd_member_id, note) values (9149103, 'USE FOR TESTS: no saved profile');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Trial', '[{"key": "empty", "bd": 9149103}]', 1)->>'reason' = 'no_profile', 'a test account with no saved Freelancer profile has nothing to copy');
  perform t_ok(not exists (select 1 from profile_audit_trials) and not exists (select 1 from jobs where kind = 'profile_audit_trial'), 'every refused start stored nothing and queued nothing');

  -- ---------- 5. A start ----------
  r := dela_profile_audit_trial_start(boss, '  First trial  ', good || '[{"key": "copy", "label": "The test freelancer", "bd": 9149104, "answers": {"headline": ["Paralegal."]}}]'::jsonb, 2);
  t1 := (r->>'trial_id')::uuid;
  perform t_ok(r->>'ok' = 'true' and (r->>'samples')::int = 3 and (r->>'runs')::int = 2 and (r->>'steps')::int = 6, 'the owner starts a trial of three samples and two runs: six steps');
  perform t_ok((select name = 'First trial' and started_by = boss and runs = 2 and status = 'queued' and finished_at is null from profile_audit_trials where id = t1), 'the trial is stored as queued, under the owner');
  perform t_ok((select count(*) = 6 and bool_and(kind = 'audit' and status = 'queued' and attempts = 0 and item_key = '') and array_agg(sample_key || run_no order by seq) = array['a1', 'a2', 'b1', 'b2', 'copy1', 'copy2']
    from profile_audit_trial_steps where trial_id = t1), 'one fresh audit step for each sample and run, in the order given');
  select input into sam from profile_audit_trial_steps where trial_id = t1 and sample_key = 'a' and run_no = 1;
  perform t_ok(sam->'profile'->>'headline' = 'Civil Litigation Paralegal' and sam->'categories' = '["Paralegal Services"]' and sam->'prefs' = '{"education_none": true}' and sam->'answers'->'summary' = '["Solo attorneys."]',
    'a step holds the sample: the profile, the category names, the choices and the answers');
  perform t_ok((select sample_label from profile_audit_trial_steps where trial_id = t1 and sample_key = 'b' limit 1) = 'b', 'a sample with no label is shown by its key');
  select input into sam from profile_audit_trial_steps where trial_id = t1 and sample_key = 'copy' and run_no = 1;
  perform t_ok(sam->'profile'->>'headline' = 'Test Paralegal' and sam->'profile'->>'summary' = 'A saved summary.' and sam->'profile'->'software' = '["Clio"]' and sam->'profile'->'categories' = '["s1"]'
    and sam->'profile'->'services' = '[{"title": "Discovery", "for_whom": "Firms"}]' and (sam->>'from_bd')::boolean, 'the test account''s saved profile is copied at the start');
  perform t_ok(not (sam->'profile' ? 'phone') and not (sam->'profile' ? 'first_name') and sam::text not like '%555 010%' and sam::text not like '%price%', 'only what the audit reads is copied: no name, no phone, no price');
  update member_profiles set body = body || '{"headline": "Changed later"}' where person_id = tester and side = 'freelancer';
  perform t_ok((select bool_and(input->'profile'->>'headline' = 'Test Paralegal') from profile_audit_trial_steps where trial_id = t1 and sample_key = 'copy'), 'the copy is taken once: a later change of the profile does not reach the trial');
  update member_profiles set body = body || '{"headline": "Test Paralegal"}' where person_id = tester and side = 'freelancer';
  select md5(string_agg(person_id::text || side || body::text || version::text || updated_at::text, '|' order by person_id, side)) into v_mp from member_profiles;
  perform t_ok((select count(*) = 1 and bool_and(payload = jsonb_build_object('trial_id', t1, 'turn', 1) and idempotency_key = 'profile_audit_trial:' || t1 || ':1' and status = 'queued') from jobs where kind = 'profile_audit_trial'),
    'one job is queued for the trial');
  perform t_ok((select count(*) = 1 and bool_and(actor_id = boss and object_id = t1::text and detail = '{"name": "First trial", "samples": 3, "runs": 2, "steps": 6}'::jsonb) from audit_log where action = 'profile_audit_trial_started'),
    'the audit log says who started it, its name and the counts, and no profile text');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Second', good, 1)->>'reason' = 'trial_running', 'a second trial is refused while one is queued');

  -- ---------- 6. The steps: handed out, tried again, failed, left out; a step that ended is never handed out again ----------
  n := dela_profile_audit_trial_next(t1, 1);
  s1 := (n->'step'->>'id')::uuid;
  perform t_ok(n->>'finished' = 'false' and n->'step'->>'sample_key' = 'a' and (n->'step'->>'run_no')::int = 1 and n->'step'->>'status' = 'running' and (n->'step'->>'attempts')::int = 1 and (n->>'started_by')::uuid = boss
    and n->'first' = 'null'::jsonb and (select status = 'running' from profile_audit_trials where id = t1), 'the first step is handed out as running, and the trial is running');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Second', good, 1)->>'reason' = 'trial_running', 'a second trial is refused while one is running');
  n := dela_profile_audit_trial_next(t1, 1);
  perform t_ok((n->'step'->>'id')::uuid = s1 and (n->'step'->>'attempts')::int = 2 and (select count(*) = 1 from profile_audit_trial_steps where trial_id = t1 and status = 'running'),
    'the same job asking again gets its own step back, not a second one');
  r := dela_profile_audit_trial_step_failed(s1, 'bad_answer', true, '{"input_tokens": 100, "output_tokens": 20, "duration_ms": 500, "provider": "openai", "model": "m1"}');
  perform t_ok(r->>'status' = 'queued'
    and (select status = 'queued' and error = 'bad_answer' and input_tokens = 100 and output_tokens = 20 and done_at is null from profile_audit_trial_steps where id = s1), 'a failed try with retry goes back to the queue, and its tokens are kept');
  perform t_ok(dela_profile_audit_trial_next(t1, 1)->>'already' = 'true', 'the job that already ended its step gets no new one');
  perform t_ok(dela_profile_audit_trial_step_done(s1, '{}')->>'reason' = 'not_running' and dela_profile_audit_trial_step_failed(s1, 'x', false)->>'reason' = 'not_running', 'only a running step can end');
  n := dela_profile_audit_trial_next(t1, 2);
  perform t_ok((n->'step'->>'id')::uuid = s1 and (n->'step'->>'attempts')::int = 3, 'the next job takes the step that waits first: the one that was put back');
  r := dela_profile_audit_trial_step_done(s1, jsonb_build_object('output', jsonb_build_object('levels', lv2, 'integrity', '{}'::jsonb, 'items', items, 'held', false), 'score', 61.6, 'band', 'Taking shape',
    'input_tokens', 110, 'output_tokens', 30, 'duration_ms', 700, 'provider', 'openai', 'model', 'm1'));
  perform t_ok(r->>'status' = 'done' and (select status = 'done' and score = 62 and band = 'Taking shape' and error = '' and input_tokens = 210 and output_tokens = 50 and duration_ms = 1200 and model = 'm1' and done_at is not null
    from profile_audit_trial_steps where id = s1), 'a done step keeps its output, a whole score and the tokens of every try');
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t1 and kind <> 'audit'), 'no rewrite step while a fresh run of the sample is still to do');
  n := dela_profile_audit_trial_next(t1, 3);
  s2 := (n->'step'->>'id')::uuid;
  perform t_ok(n->'step'->>'sample_key' = 'a' and (n->'step'->>'run_no')::int = 2, 'then run 2 of the first sample');
  perform dela_profile_audit_trial_step_done(s2, jsonb_build_object('output', jsonb_build_object('levels', lv3, 'held', false), 'score', 70, 'band', 'Clear', 'input_tokens', 100, 'output_tokens', 20, 'provider', 'openai', 'model', 'm1'));
  perform t_ok((select array_agg(item_key order by seq) = array['summary', 'headline'] and bool_and(status = 'queued' and run_no = 1 and input->'item'->>'reason' = 'why' and input->'profile'->>'headline' = 'Civil Litigation Paralegal')
    from profile_audit_trial_steps where trial_id = t1 and sample_key = 'a' and kind = 'rewrite'), 'once the fresh runs of a sample ended: one rewrite step for each help item of run 1 with a box of its own, none for advice');
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t1 and kind = 'reaudit'), 'the audit of the changed copy waits for the rewrites');

  -- Sample b: run 1 fails for good, run 2 is done: no rewrite and no second audit for it
  n := dela_profile_audit_trial_next(t1, 4);
  perform t_ok(n->'step'->>'sample_key' = 'b' and (n->'step'->>'run_no')::int = 1, 'the steps are taken in the order they were stored');
  r := dela_profile_audit_trial_step_failed((n->'step'->>'id')::uuid, 'provider_down', false);
  perform t_ok(r->>'status' = 'failed'
    and (select status = 'failed' and error = 'provider_down' and done_at is not null from profile_audit_trial_steps where id = (n->'step'->>'id')::uuid), 'a step fails for good with its reason');
  n := dela_profile_audit_trial_next(t1, 5);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv2), 'score', 40, 'band', 'Taking shape'));
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t1 and sample_key = 'b' and kind <> 'audit'), 'a sample whose run 1 failed gets no rewrite and no second audit');

  -- Sample copy: both runs done, run 1 with no help item: its second audit is stored at once
  n := dela_profile_audit_trial_next(t1, 6);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv3, 'items', '[]'::jsonb, 'held', true), 'score', null, 'band', ''));
  n := dela_profile_audit_trial_next(t1, 7);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv3, 'held', false), 'score', 100, 'band', 'Strong'));
  perform t_ok((select count(*) filter (where kind = 'rewrite') = 0 and count(*) filter (where kind = 'reaudit' and status = 'queued') = 1 from profile_audit_trial_steps where trial_id = t1 and sample_key = 'copy'),
    'a sample whose run 1 gave no item to draft gets its second audit step at once (the worker leaves it out)');

  -- The rewrites of sample a: one is left out, one is done; then its second audit, with what it needs
  n := dela_profile_audit_trial_next(t1, 8);
  perform t_ok(n->'step'->>'kind' = 'rewrite' and n->'step'->>'item_key' = 'summary' and (n->'first'->>'id')::uuid = s1 and (n->'first'->>'score')::int = 62 and n->'first'->'output'->'levels' = lv2,
    'a rewrite step comes with what run 1 stored');
  r := dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, '{"skipped": true, "error": "no_answers", "score": 50, "band": "x"}');
  perform t_ok(r->>'status' = 'skipped'
    and (select status = 'skipped' and error = 'no_answers' and score is null and band = '' from profile_audit_trial_steps where id = (n->'step'->>'id')::uuid), 'a step can be left out, with the reason');
  perform t_ok(not exists (select 1 from profile_audit_trial_steps where trial_id = t1 and sample_key = 'a' and kind = 'reaudit'), 'still one rewrite to go');
  n := dela_profile_audit_trial_next(t1, 9);
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, '{"output": {"field": "headline", "text": "A better headline", "left_out": ""}, "input_tokens": 300, "output_tokens": 40, "provider": "openai", "model": "m1"}');
  perform t_ok((select count(*) = 1 and bool_and(status = 'queued') from profile_audit_trial_steps where trial_id = t1 and sample_key = 'a' and kind = 'reaudit'), 'once every rewrite ended, the audit of the changed copy is stored');
  n := dela_profile_audit_trial_next(t1, 10);
  perform t_ok(n->'step'->>'kind' = 'reaudit' and n->'step'->>'sample_key' = 'copy' and n->'rewrites' = '[]'::jsonb, 'the second audit of the sample with no draft comes with no draft');
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, '{"skipped": true, "error": "no_rewrites"}');
  n := dela_profile_audit_trial_next(t1, 11);
  perform t_ok(n->'step'->>'kind' = 'reaudit' and n->'step'->>'sample_key' = 'a' and (n->'first'->>'id')::uuid = s1
    and n->'rewrites' = '[{"item_key": "headline", "output": {"field": "headline", "text": "A better headline", "left_out": ""}}]'::jsonb, 'the second audit comes with run 1 and the finished drafts only');
  perform t_ok(dela_profile_audit_trial_next(t1, 0)->>'wait' = 'true', 'nothing is queued while the last step is still running: wait');
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv3, 'asked', '["h1"]'::jsonb, 'held', false,
    'rewritten', '[{"part": "headline", "criteria": {"h1": {"before": 2, "after": 3}}}]'::jsonb), 'score', 75, 'band', 'Clear', 'input_tokens', 90, 'output_tokens', 10, 'provider', 'anthropic', 'model', 'm2'));
  n := dela_profile_audit_trial_next(t1, 12);
  perform t_ok(n->>'finished' = 'true' and n->>'status' = 'done' and (select status = 'done' and finished_at is not null from profile_audit_trials where id = t1), 'when no step is left the trial is done');
  perform t_ok(dela_profile_audit_trial_next(t1, 13)->>'finished' = 'true' and dela_profile_audit_trial_next(gen_random_uuid(), 1)->>'reason' = 'not_found', 'a finished trial stays finished; an unknown trial is not found');

  -- ---------- 7. The report ----------
  rep := dela_profile_audit_trial_report(t1);
  perform t_ok(rep->>'ok' = 'true' and rep->'trial'->>'name' = 'First trial' and rep->'trial'->>'status' = 'done' and rep->'trial'->'steps' = '{"done": 7, "failed": 1, "skipped": 2}'::jsonb, 'the report: the trial and its steps by state');
  sam := rep->'samples'->0;
  perform t_ok(jsonb_array_length(rep->'samples') = 3 and sam->>'key' = 'a' and sam->>'label' = 'Sample A' and (sam->>'score_min')::int = 62 and (sam->>'score_max')::int = 70 and (sam->>'score_spread')::int = 8
    and sam->'runs'->0->>'band' = 'Taking shape' and (sam->'runs'->1->>'score')::int = 70, 'for a sample: the score and band of each fresh run, the lowest, the highest and the spread');
  perform t_ok(sam->'criteria'->'h1' = '{"levels": [2, 3], "differs": true}'::jsonb and sam->'criteria'->'s1' = '{"levels": [2, 2], "differs": false}'::jsonb
    and sam->'criteria'->'d1' = '{"levels": [null, null], "differs": false}'::jsonb and (sam->>'criteria_differing')::int = 1, 'for each criterion its level in each run, and how many criteria differ between the runs');
  perform t_ok((sam->'reaudit'->>'score_before')::int = 62 and (sam->'reaudit'->>'score_after')::int = 75 and sam->'reaudit'->>'band_after' = 'Clear' and sam->'reaudit'->'judged_again' = '["h1"]'::jsonb
    and sam->'reaudit'->'rewritten'->0->'criteria'->'h1' = '{"before": 2, "after": 3}'::jsonb, 'the audit of the changed copy: the score before and after, and each rewritten part''s criteria before and after');
  perform t_ok(sam->'rewrites' = '[{"part": "summary", "status": "skipped", "error": "no_answers", "kind": "questions"}, {"part": "headline", "status": "done", "error": "", "kind": "rewrite"}]'::jsonb, 'the rewrites of a sample and how each ended');
  perform t_ok(rep->'samples'->1->>'key' = 'b' and rep->'samples'->1->'runs'->0->>'status' = 'failed' and (rep->'samples'->1->>'score_spread')::int = 0 and rep->'samples'->1->'reaudit' = 'null'::jsonb,
    'a sample with a failed run shows it, and counts only the runs that ended well');
  perform t_ok((rep->'samples'->2->'runs'->0->>'held')::boolean and rep->'samples'->2->'runs'->0->'score' = 'null'::jsonb and (rep->'samples'->2->>'score_min')::int = 100 and rep->'samples'->2->'reaudit'->>'error' = 'no_rewrites',
    'a run whose number is held has no score and says so');
  perform t_ok((select (k->>'steps')::int = 6 and (k->>'steps_with_ai')::int = 2 and (k->>'input_tokens_total')::int = 310 and (k->>'output_tokens_total')::int = 70 and (k->>'input_tokens_average')::int = 155 and (k->>'output_tokens_average')::int = 35
      and k->'providers' = '["openai"]'::jsonb and k->'models' = '["m1"]'::jsonb from jsonb_array_elements(rep->'tokens') k where k->>'kind' = 'audit')
    and (select (k->>'steps')::int = 2 and (k->>'steps_with_ai')::int = 1 and (k->>'input_tokens_average')::int = 300 from jsonb_array_elements(rep->'tokens') k where k->>'kind' = 'rewrite')
    and (select (k->>'input_tokens_total')::int = 90 and k->'models' = '["m2"]'::jsonb from jsonb_array_elements(rep->'tokens') k where k->>'kind' = 'reaudit'),
    'tokens for each kind of step: how many, the total and the average of the steps that called the AI, the provider and the model');
  perform t_ok(jsonb_array_length(rep->'not_done') = 3 and rep->'not_done'->0 = '{"sample": "b", "kind": "audit", "run_no": 1, "part": "", "status": "failed", "attempts": 1, "error": "provider_down"}'::jsonb,
    'every failed or left-out step with its reason');
  perform t_ok(dela_profile_audit_trial_report(gen_random_uuid())->>'reason' = 'not_found', 'the report of an unknown trial is not found');

  -- ---------- 8. A trial where every step failed, and cancel ----------
  r := dela_profile_audit_trial_start(boss, 'Second trial', '[{"key": "x", "profile": {"headline": "H"}}]', 1);
  t2 := (r->>'trial_id')::uuid;
  perform t_ok(r->>'ok' = 'true', 'after a trial is done the next one can start');
  n := dela_profile_audit_trial_next(t2, 1);
  perform dela_profile_audit_trial_step_failed((n->'step'->>'id')::uuid, 'sensitive: sensitive_data (ssn)', false);
  n := dela_profile_audit_trial_next(t2, 2);
  perform t_ok(n->>'finished' = 'true' and n->>'status' = 'failed' and (select status = 'failed' from profile_audit_trials where id = t2), 'a trial in which no step was done is failed');

  r := dela_profile_audit_trial_start(boss, 'Third trial', good, 3);
  t3 := (r->>'trial_id')::uuid;
  n := dela_profile_audit_trial_next(t3, 1);
  ok := false;
  begin perform dela_profile_audit_trial_cancel(team, t3); exception when others then ok := sqlerrm = 'forbidden'; end;
  perform t_ok(ok, 'support cannot cancel a trial');
  ok := false;
  begin perform dela_profile_audit_trial_delete(mem, t1); exception when others then ok := sqlerrm = 'forbidden'; end;
  perform t_ok(ok, 'a member cannot delete a trial');
  perform t_ok(dela_profile_audit_trial_delete(boss, t3)->>'reason' = 'trial_running', 'a running trial is not deleted: cancel it first');
  r := dela_profile_audit_trial_cancel(boss, t3);
  perform t_ok(r = '{"ok": true, "steps_left_out": 5, "steps_stopped": 1}'::jsonb and (select status = 'cancelled' and finished_at is not null from profile_audit_trials where id = t3)
    and (select count(*) filter (where status = 'skipped' and error = 'cancelled') = 5 and count(*) filter (where status = 'failed' and error = 'cancelled' and done_at is not null) = 1
      and count(*) filter (where status in ('queued', 'running')) = 0 from profile_audit_trial_steps where trial_id = t3),
    'the owner cancels a trial: the steps not yet started are left out, and the step that was running ends as failed with "cancelled"');
  r := dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv2, 'items', items), 'score', 50, 'input_tokens', 100, 'output_tokens', 20));
  perform t_ok(r = '{"ok": false, "reason": "not_running", "status": "failed"}'::jsonb
    and (select status = 'failed' and error = 'cancelled' and output = '{}'::jsonb and score is null and input_tokens = 0 from profile_audit_trial_steps where id = (n->'step'->>'id')::uuid)
    and not exists (select 1 from profile_audit_trial_steps where trial_id = t3 and kind <> 'audit'), 'the answer that comes back for the stopped step is not stored, and a cancelled trial gets no new steps');
  perform dela_profile_audit_trial_usage((n->'step'->>'id')::uuid, '{"input_tokens": 100, "output_tokens": 20, "duration_ms": 900, "provider": "openai", "model": "m1"}');
  perform t_ok((select status = 'failed' and error = 'cancelled' and input_tokens = 100 and output_tokens = 20 and duration_ms = 900 and model = 'm1' from profile_audit_trial_steps where id = (n->'step'->>'id')::uuid),
    'what that late AI call used is still added to the step, so the totals are complete');
  perform t_ok(dela_profile_audit_trial_next(t3, 2) = '{"ok": true, "finished": true, "status": "cancelled"}'::jsonb, 'the worker is told a cancelled trial is finished');
  perform t_ok(dela_profile_audit_trial_cancel(boss, t3)->>'reason' = 'not_running' and dela_profile_audit_trial_cancel(boss, gen_random_uuid())->>'reason' = 'not_found', 'cancel twice, or an unknown trial');
  perform t_ok((select count(*) = 1 and bool_and(actor_id = boss and detail = '{"name": "Third trial", "steps_left_out": 5, "steps_stopped": 1}'::jsonb) from audit_log where action = 'profile_audit_trial_cancelled' and object_id = t3::text), 'the cancel is in the audit log');

  -- ---------- 9. Delete ----------
  r := dela_profile_audit_trial_delete(boss, t1);
  perform t_ok(r->>'ok' = 'true' and (r->>'steps')::int = 10 and not exists (select 1 from profile_audit_trials where id = t1) and not exists (select 1 from profile_audit_trial_steps where trial_id = t1),
    'the owner deletes a trial with all its steps');
  perform t_ok((select count(*) = 1 and bool_and(actor_id = boss and detail = '{"name": "First trial", "status": "done", "steps": 10}'::jsonb) from audit_log where action = 'profile_audit_trial_deleted' and object_id = t1::text),
    'the delete is in the audit log: who, the name and the counts');
  perform t_ok(dela_profile_audit_trial_delete(boss, t1)->>'reason' = 'not_found', 'a deleted trial is gone');
  perform t_ok((select count(*) from profile_audit_trials) = 2 and exists (select 1 from profile_audit_trial_steps where trial_id = t3), 'the other trials stay');
  perform t_ok(not exists (select 1 from audit_log where action like 'profile_audit_trial%' and (detail::text like '%Paralegal%' or detail::text like '%summary%')), 'no line of the audit log holds profile text');

  -- ---------- 10. Nothing of a member changed ----------
  perform t_ok((select count(*) from profile_audits) = v_audits and (select count(*) from profile_audit_items) = v_items and (select count(*) from profile_audit_prefs) = v_prefs
    and (select count(*) from quota_reservations) = v_quota, 'a trial stores no member audit, no help item, no choice and reserves no Dela AI action');
  perform t_ok((select md5(string_agg(person_id::text || side || body::text || version::text || updated_at::text, '|' order by person_id, side)) from member_profiles) = v_mp, 'no saved profile changed');
  select count(*) into v_jobs from jobs where kind = 'profile_audit_trial';
  perform t_ok(v_jobs = 3, 'the database queued one job for each started trial; the worker queues the rest');

  -- ---------- 11. A step left running is taken over after the lease ----------
  r := dela_profile_audit_trial_start(boss, 'Fourth trial', '[{"key": "x", "profile": {"headline": "H"}}]', 2);
  t4 := (r->>'trial_id')::uuid;
  n := dela_profile_audit_trial_next(t4, 0);
  s4 := (n->'step'->>'id')::uuid;
  perform t_ok((n->'step'->>'turn')::int = 0 and (n->'step'->>'attempts')::int = 1 and n->>'taken_over' = 'false', 'a step taken by hand (turn 0) and never ended');
  n := dela_profile_audit_trial_next(t4, 1, 300);
  perform t_ok((n->'step'->>'id')::uuid <> s4 and (n->'step'->>'run_no')::int = 2 and n->>'taken_over' = 'false', 'a queued step comes before a running one');
  perform dela_profile_audit_trial_step_done((n->'step'->>'id')::uuid, jsonb_build_object('output', jsonb_build_object('levels', lv2), 'score', 50));
  perform t_ok(dela_profile_audit_trial_next(t4, 2, 300) = '{"ok": true, "finished": false, "wait": true}'::jsonb, 'a step that is running inside the lease is left alone: the next job waits');
  update profile_audit_trial_steps set started_at = clock_timestamp() - interval '299 seconds' where id = s4;
  perform t_ok(dela_profile_audit_trial_next(t4, 2, 300)->>'wait' = 'true', 'one second before the lease ends it still waits');
  update profile_audit_trial_steps set started_at = clock_timestamp() - interval '301 seconds' where id = s4;
  perform t_ok(dela_profile_audit_trial_next(t4, 0)->>'wait' = 'true' and dela_profile_audit_trial_next(t4, 2)->>'wait' = 'true', 'asked with no lease (by hand), nothing is taken over');
  n := dela_profile_audit_trial_next(t4, 3, 300);
  perform t_ok((n->'step'->>'id')::uuid = s4 and (n->'step'->>'attempts')::int = 2 and (n->'step'->>'turn')::int = 3 and n->>'taken_over' = 'true' and n->'step'->>'status' = 'running'
    and (select started_at > clock_timestamp() - interval '5 seconds' from profile_audit_trial_steps where id = s4), 'once the lease is over the next job takes the step over: attempts + 1, its own turn, a new start time');
  perform t_ok(dela_profile_audit_trial_next(t4, 4, 300)->>'wait' = 'true', 'the step taken over has a lease of its own');
  n := dela_profile_audit_trial_next(t4, 3, 300);
  perform t_ok((n->'step'->>'id')::uuid = s4 and (n->'step'->>'attempts')::int = 3, 'the job that took it over, started again, gets it back');

  -- ---------- 12. A trial whose jobs all died is queued again ----------
  perform t_ok(dela_profile_audit_trial_requeue() = '{"ok": true, "requeued": false}'::jsonb, 'a trial with a job that waits is not queued again');
  update jobs set status = 'dead', finished_at = now() where kind = 'profile_audit_trial' and payload->>'trial_id' = t4::text;
  perform t_ok(dela_profile_audit_trial_requeue()->>'requeued' = 'false', 'no job is left, but a step changed a moment ago: not yet');
  update profile_audit_trials set created_at = now() - interval '30 minutes' where id = t4;
  update profile_audit_trial_steps set created_at = now() - interval '30 minutes', started_at = clock_timestamp() - interval '9 minutes 30 seconds', done_at = case when done_at is null then null else clock_timestamp() - interval '20 minutes' end where trial_id = t4;
  perform t_ok(dela_profile_audit_trial_requeue()->>'requeued' = 'false', 'nine and a half minutes after the last change: not yet (profile_audit.trial_stuck_minutes is 10)');
  update profile_audit_trial_steps set started_at = clock_timestamp() - interval '10 minutes 30 seconds' where trial_id = t4;
  update settings set value = '0'::jsonb where key = 'profile_audit.trial_stuck_minutes';
  perform t_ok(dela_profile_audit_trial_requeue()->>'requeued' = 'false', 'with the setting at 0 nothing is queued again');
  update settings set value = '10'::jsonb where key = 'profile_audit.trial_stuck_minutes';
  r := dela_profile_audit_trial_requeue();
  perform t_ok(r = jsonb_build_object('ok', true, 'requeued', true, 'trial_id', t4, 'turn', 2), 'no job and no change for ten minutes: the trial is queued again, with the turn after the highest one a job had: ' || r::text);
  perform t_ok((select count(*) = 1 and bool_and(status = 'queued' and payload = jsonb_build_object('trial_id', t4, 'turn', 2) and run_at <= now()) from jobs where idempotency_key = 'profile_audit_trial:' || t4 || ':2'),
    'the new job is due at once, under its own key');
  perform t_ok((select requeues = 1 and requeued_at is not null and status = 'running' from profile_audit_trials where id = t4)
    and (select count(*) = 1 and bool_and(actor_type = 'worker' and actor_id is null and detail = '{"name": "Fourth trial", "turn": 2, "requeues": 1}'::jsonb) from audit_log where action = 'profile_audit_trial_requeued' and object_id = t4::text),
    'the trial counts it, and one line is in the audit log');
  perform t_ok((dela_profile_audit_trial_report(t4)->'trial'->>'requeues')::int = 1, 'the report shows how often the trial was queued again');
  perform t_ok(dela_profile_audit_trial_requeue()->>'requeued' = 'false', 'not twice: its new job is alive');
  update jobs set status = 'canceled', finished_at = now() where idempotency_key = 'profile_audit_trial:' || t4 || ':2';
  perform t_ok(dela_profile_audit_trial_requeue()->>'requeued' = 'false', 'that job ended at once, with nothing done: the trial waits ten minutes again, not one worker minute');
  update profile_audit_trials set requeued_at = clock_timestamp() - interval '11 minutes' where id = t4;
  r := dela_profile_audit_trial_requeue();
  perform t_ok(r->>'requeued' = 'true' and (r->>'turn')::int = 3 and (select requeues = 2 from profile_audit_trials where id = t4), 'ten minutes later it is queued once more, with the next turn');
  -- The job of that turn takes over the step that was left running (the lease is long over)
  n := dela_profile_audit_trial_next(t4, 5, 300);
  perform t_ok((n->'step'->>'id')::uuid = s4 and n->>'taken_over' = 'true' and (n->'step'->>'attempts')::int = 4, 'the new job takes over the step that was left running');
  perform dela_profile_audit_trial_step_failed(s4, 'attempts_used', false);
  n := dela_profile_audit_trial_next(t4, 6, 300);
  perform t_ok(n->>'finished' = 'true' and n->>'status' = 'done' and (select status = 'done' from profile_audit_trials where id = t4), 'and the trial ends: it no longer blocks the next one');
  update jobs set status = 'dead' where kind = 'profile_audit_trial' and payload->>'trial_id' = t4::text;
  update profile_audit_trials set requeued_at = clock_timestamp() - interval '2 hours' where id = t4;
  update profile_audit_trial_steps set started_at = clock_timestamp() - interval '2 hours', done_at = clock_timestamp() - interval '2 hours' where trial_id = t4;
  perform t_ok(dela_profile_audit_trial_requeue()->>'requeued' = 'false' and (select requeues = 2 from profile_audit_trials where id = t4), 'a trial that has ended is never queued again');
  perform t_ok(dela_profile_audit_trial_start(boss, 'Fifth trial', '[{"key": "x", "profile": {"headline": "H"}}]', 1)->>'ok' = 'true', 'and a new trial can start');
end $$;

-- The AI usage records take the trial's task name
do $$
declare p uuid;
begin
  insert into people (bd_member_id, display_name, email) values (9149106, 'Una Usage', 'una149b@login.invalid') returning id into p;
  perform dela_ai_usage_log(jsonb_build_object('person_id', p, 'side', 'freelancer', 'task', 'profile_audit_trial', 'source', 'lawfecta', 'provider', 'openai', 'model', 'm', 'input_tokens', 5, 'output_tokens', 6, 'credits', 0, 'ok', true));
  perform t_ok((select count(*) = 1 and bool_and(credits = 0 and input_tokens = 5) from ai_usage where person_id = p and task = 'profile_audit_trial'), 'an AI call of a trial is recorded with its own task name and 0 actions');
end $$;

rollback;
select 'profile audit trial tests passed' as result;
