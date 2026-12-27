-- Step 149b fix 1 (docs/briefs/step-149b-profile-audit-trial.md, "Fix 1"; AI review 151): three open items of the
-- review of the profile audit trial tool. Additive: three functions are replaced in place (create or replace), one
-- function is new, and two checks are added to the admin area's "save a setting". No table changes, nothing removed.
--   1. A "bd" sample is copied only from a login for tests: a test_accounts row that is not removed and whose note
--      starts with "USE FOR TESTS" (CLAUDE.md, "LOGINS FOR TESTS"). Before, any row that was not removed passed.
--   2. A sample that the sensitive data check stops was never sent to the AI, but its text stayed in the trial's
--      steps. The worker now clears it (dela_profile_audit_trial_step_redact) at the moment the check stops the step.
--      The patterns of the check live in the api only (lib/confidential/rules.ts); the database has no copy of them
--      and gets none here, so the check stays in one place.
--   3. profile_audit.trial_attempts is a whole number from 1 to 10 and profile_audit.trial_stuck_minutes a whole
--      number from 0 to 1440: "save a setting" refuses any other value, as it does for profile_audit.questions_max.

-- ---------- 1. Only a login for tests is copied ----------
-- The same function as in migration 0822, with one line changed: the test_accounts check also reads the note.
create or replace function dela_profile_audit_trial_start(p_actor uuid, p_name text, p_samples jsonb, p_runs int default 3) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare
  v_name text := left(btrim(coalesce(p_name, '')), 120);
  v_profiles_max int := dela_int_setting('profile_audit.trial_profiles_max', 0);
  v_runs_max int := dela_int_setting('profile_audit.trial_runs_max', 0);
  s jsonb; v_key text; v_label text; v_keys text[] := '{}'; v_inputs jsonb := '[]'; v_profile jsonb; v_cats jsonb; v_answers jsonb; v_bd bigint;
  v_person uuid; mp member_profiles; f text; v_trial uuid; v_steps int; i int; v_n int;
begin
  perform dela_require_staff(p_actor, '{}');
  if v_name = '' or p_runs is null or p_runs < 1 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if coalesce(jsonb_typeof(p_samples), '') <> 'array' or jsonb_array_length(p_samples) = 0 then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'what', 'samples is a list with at least one sample'); end if;
  v_n := jsonb_array_length(p_samples);
  if v_n > v_profiles_max or p_runs > v_runs_max then
    return jsonb_build_object('ok', false, 'reason', 'too_many', 'profiles_max', v_profiles_max, 'runs_max', v_runs_max);
  end if;
  -- One start at a time, so two starts at the same moment cannot both pass the check below
  perform pg_advisory_xact_lock(hashtext('profile_audit_trial'));
  if exists (select 1 from profile_audit_trials where status in ('queued', 'running')) then return jsonb_build_object('ok', false, 'reason', 'trial_running'); end if;

  for s in select * from jsonb_array_elements(p_samples) loop
    if jsonb_typeof(s) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'what', 'a sample is an object'); end if;
    v_key := coalesce(s->>'key', '');
    if jsonb_typeof(s->'key') is distinct from 'string' or v_key !~ '^[a-z0-9_-]{1,40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', left(v_key, 40), 'what', 'key: 1 to 40 small letters, digits, - or _'); end if;
    if v_key = any(v_keys) then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'the same key twice'); end if;
    v_keys := v_keys || v_key;
    if s ? 'label' and jsonb_typeof(s->'label') <> 'string' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'label is text'); end if;
    v_label := left(btrim(coalesce(s->>'label', '')), 120);
    if v_label = '' then v_label := v_key; end if;
    if s ? 'prefs' and jsonb_typeof(s->'prefs') <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'prefs is an object'); end if;
    -- The answers: for each of the four text boxes a list of short texts
    v_answers := coalesce(s->'answers', '{}');
    if jsonb_typeof(v_answers) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'answers is an object'); end if;
    foreach f in array array['headline', 'summary', 'experience', 'education'] loop
      if v_answers ? f and (jsonb_typeof(v_answers->f) <> 'array' or exists (select 1 from jsonb_array_elements(v_answers->f) a where jsonb_typeof(a) <> 'string')) then
        return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'answers.' || f || ' is a list of texts');
      end if;
    end loop;
    if (s ? 'bd') = (s ? 'profile') then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'give either profile or bd'); end if;
    if s ? 'bd' then
      if jsonb_typeof(s->'bd') <> 'number' or (s->>'bd') !~ '^[0-9]{1,12}$' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'bd is a website member number'); end if;
      v_bd := (s->>'bd')::bigint;
      -- Only an account on the list of logins for tests may be copied (a test_accounts row that is not removed and whose
      -- note starts with "USE FOR TESTS"): never a real member's text, and never a row kept on the list for another reason
      if not exists (select 1 from test_accounts t where t.bd_member_id = v_bd and t.removed_at is null and t.note like 'USE FOR TESTS%') then return jsonb_build_object('ok', false, 'reason', 'not_a_test_account', 'key', v_key); end if;
      select id into v_person from people where bd_member_id = v_bd;
      select * into mp from member_profiles where person_id = v_person and side = 'freelancer';
      if mp.person_id is null then return jsonb_build_object('ok', false, 'reason', 'no_profile', 'key', v_key); end if;
      -- Only what the audit reads is copied: no name, no contact details, no prices
      v_profile := jsonb_build_object('headline', coalesce(mp.body->'headline', '""'), 'summary', coalesce(mp.body->'summary', '""'), 'experience', coalesce(mp.body->'experience', '""'),
        'education', coalesce(mp.body->'education', '""'), 'skills', coalesce(mp.body->'skills', '[]'), 'software', coalesce(mp.body->'software', '[]'),
        'software_none', coalesce(mp.body->'software_none', 'false'), 'categories', coalesce(mp.body->'categories', '[]'), 'category_top', coalesce(mp.body->'category_top', '""'),
        'services', (select coalesce(jsonb_agg(jsonb_build_object('title', x->'title', 'for_whom', x->'for_whom')), '[]')
          from jsonb_array_elements(case when jsonb_typeof(mp.body->'services') = 'array' then mp.body->'services' else '[]'::jsonb end) x));
      select coalesce(jsonb_agg(c.name order by c.name), '[]') into v_cats
        from (select distinct dela_category_name(k) as name from jsonb_array_elements_text(case when jsonb_typeof(mp.body->'categories') = 'array' then mp.body->'categories' else '[]'::jsonb end) k) c
        where c.name is not null;
    else
      v_profile := s->'profile';
      if jsonb_typeof(v_profile) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'profile is an object'); end if;
      foreach f in array array['headline', 'summary', 'experience', 'education'] loop
        if v_profile ? f and jsonb_typeof(v_profile->f) <> 'string' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'profile.' || f || ' is text'); end if;
      end loop;
      foreach f in array array['skills', 'software', 'services', 'categories'] loop
        if v_profile ? f and jsonb_typeof(v_profile->f) <> 'array' then return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'profile.' || f || ' is a list'); end if;
      end loop;
      v_cats := coalesce(s->'categories', '[]');
      if jsonb_typeof(v_cats) <> 'array' or exists (select 1 from jsonb_array_elements(v_cats) a where jsonb_typeof(a) <> 'string') then
        return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'categories is a list of names');
      end if;
    end if;
    -- The same rule as a member's audit: nothing to judge on a profile with no headline, no summary and no experience
    if btrim(coalesce(v_profile->>'headline', '')) = '' and btrim(coalesce(v_profile->>'summary', '')) = '' and btrim(coalesce(v_profile->>'experience', '')) = '' then
      return jsonb_build_object('ok', false, 'reason', 'bad_sample', 'key', v_key, 'what', 'the headline, the summary and the experience are all empty');
    end if;
    v_inputs := v_inputs || jsonb_build_array(jsonb_build_object('key', v_key, 'label', v_label, 'input', jsonb_build_object('profile', v_profile, 'categories', v_cats,
      'prefs', jsonb_build_object('education_none', coalesce(s->'prefs'->>'education_none', '') = 'true'), 'answers', v_answers, 'from_bd', s ? 'bd')));
  end loop;

  insert into profile_audit_trials (name, started_by, runs) values (v_name, p_actor, p_runs) returning id into v_trial;
  for s in select * from jsonb_array_elements(v_inputs) loop
    for i in 1..p_runs loop
      insert into profile_audit_trial_steps (trial_id, sample_key, sample_label, kind, run_no, input) values (v_trial, s->>'key', s->>'label', 'audit', i, s->'input');
    end loop;
  end loop;
  v_steps := v_n * p_runs;
  perform dela_job_enqueue('profile_audit_trial', jsonb_build_object('trial_id', v_trial, 'turn', 1), now(), 'profile_audit_trial:' || v_trial::text || ':1', p_actor);
  perform dela_audit('staff', p_actor, 'profile_audit_trial_started', 'profile_audit_trial', v_trial::text, jsonb_build_object('name', v_name, 'samples', v_n, 'runs', p_runs, 'steps', v_steps));
  return jsonb_build_object('ok', true, 'trial_id', v_trial, 'samples', v_n, 'runs', p_runs, 'steps', v_steps);
end $$;

-- ---------- 2. The text of a sample that holds sensitive data is cleared ----------
-- The same function as in migration 0822, with one check added: a sample whose text was cleared gets no new steps.
create or replace function dela_profile_audit_trial_advance(p_trial uuid, p_sample text) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare a1 profile_audit_trial_steps; i jsonb;
begin
  if not exists (select 1 from profile_audit_trials where id = p_trial and status in ('queued', 'running')) then return; end if;
  -- A sample whose text was cleared gets no new steps: there is nothing left to draft from or to audit
  if exists (select 1 from profile_audit_trial_steps where trial_id = p_trial and sample_key = p_sample and input->>'redacted' = 'true') then return; end if;
  if exists (select 1 from profile_audit_trial_steps where trial_id = p_trial and sample_key = p_sample and kind = 'audit' and status in ('queued', 'running')) then return; end if;
  select * into a1 from profile_audit_trial_steps where trial_id = p_trial and sample_key = p_sample and kind = 'audit' and run_no = 1;
  if a1.id is null or a1.status <> 'done' then return; end if;
  if not exists (select 1 from profile_audit_trial_steps where trial_id = p_trial and sample_key = p_sample and kind in ('rewrite', 'reaudit')) then
    for i in select * from jsonb_array_elements(case when jsonb_typeof(a1.output->'items') = 'array' then a1.output->'items' else '[]'::jsonb end) loop
      continue when coalesce(i->>'target_field', '') not in ('headline', 'summary', 'experience', 'education') or i->>'part' is distinct from i->>'target_field';
      insert into profile_audit_trial_steps (trial_id, sample_key, sample_label, kind, run_no, item_key, input)
      values (p_trial, p_sample, a1.sample_label, 'rewrite', 1, i->>'part', a1.input || jsonb_build_object('item', i))
      on conflict (trial_id, sample_key, kind, run_no, item_key) do nothing;
    end loop;
  end if;
  if not exists (select 1 from profile_audit_trial_steps where trial_id = p_trial and sample_key = p_sample and kind = 'rewrite' and status in ('queued', 'running')) then
    insert into profile_audit_trial_steps (trial_id, sample_key, sample_label, kind, run_no, input) values (p_trial, p_sample, a1.sample_label, 'reaudit', 1, a1.input)
    on conflict (trial_id, sample_key, kind, run_no, item_key) do nothing;
  end if;
end $$;

-- For the worker, when the sensitive data check stops a step: clears what the trial stored of that sample.
-- Every step of the same sample in the same trial holds the same text (the profile and the answers), so all of them
-- are cleared: "input" becomes {"key", "label", "redacted": true}, and the "output" of a rewrite step (the answers it
-- used and the draft made from them) becomes {"redacted": true}. The results of the sample's finished audits stay:
-- levels, reasons and scores of a text that passed the check.
-- The sample's other steps that have not ended (queued or running) end as failed with the error "sensitive_data", so
-- no later job reads the text or asks the AI. The step itself is left for the worker to end, with the reason the
-- check gave (dela_profile_audit_trial_step_failed); a step with cleared text that is handed out again is ended by
-- the worker as failed with "sensitive_data", with no AI call.
-- One line goes to the audit log: the trial, the sample's key and how many steps, never any text.
-- Doing it twice changes nothing. Answers not_found for an unknown step.
create or replace function dela_profile_audit_trial_step_redact(p_step uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare s profile_audit_trial_steps; n int; v_ended int;
begin
  select * into s from profile_audit_trial_steps where id = p_step for update;
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  update profile_audit_trial_steps set status = 'failed', error = 'sensitive_data', done_at = clock_timestamp()
  where trial_id = s.trial_id and sample_key = s.sample_key and id <> p_step and status in ('queued', 'running');
  get diagnostics v_ended = row_count;
  update profile_audit_trial_steps set input = jsonb_build_object('key', sample_key, 'label', sample_label, 'redacted', true),
    output = case when kind = 'rewrite' and output <> '{}'::jsonb then jsonb_build_object('redacted', true) else output end
  where trial_id = s.trial_id and sample_key = s.sample_key and input->>'redacted' is distinct from 'true';
  get diagnostics n = row_count;
  if n > 0 or v_ended > 0 then
    perform dela_audit('worker', null, 'profile_audit_trial_redacted', 'profile_audit_trial', s.trial_id::text, jsonb_build_object('sample', s.sample_key, 'steps_cleared', n, 'steps_ended', v_ended));
  end if;
  return jsonb_build_object('ok', true, 'steps_cleared', n, 'steps_ended', v_ended);
end $$;
revoke all on function dela_profile_audit_trial_step_redact(uuid) from public, anon, authenticated;
grant execute on function dela_profile_audit_trial_step_redact(uuid) to service_role;

-- ---------- 3. The settings checks ----------
-- The same way migrations 0620 and 0820 added theirs: the function as it stands now is read, the checks are put in
-- before anything is written, and every earlier check stays. The api kept a value outside 1 to 10 inside that range
-- without saying so; now such a value cannot be saved. A negative number of minutes would have turned the worker's
-- look for a stuck trial off without saying so, and more than a day (1440) leaves a stuck trial blocking new ones.
do $mig$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('dela_admin_set_setting'::regproc);
  if position('profile_audit.trial_attempts' in v_def) = 0 then
    v_new := replace(v_def, $r$  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$,
      $r$  if p_key = 'profile_audit.trial_attempts' and not coalesce((p_value #>> '{}') ~ '^([1-9]|10)$', false) then
    return jsonb_build_object('ok', false, 'reason', 'bad_value', 'message', 'Enter a whole number from 1 to 10.'); end if;
  if p_key = 'profile_audit.trial_stuck_minutes' and not coalesce((p_value #>> '{}') ~ '^(0|[1-9][0-9]{0,2}|1[0-3][0-9]{2}|14[0-3][0-9]|1440)$', false) then
    return jsonb_build_object('ok', false, 'reason', 'bad_value', 'message', 'Enter a whole number from 0 to 1440.'); end if;

  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$);
    if v_new = v_def then raise exception 'dela_admin_set_setting: settings_history line not found'; end if;
    execute v_new;
  end if;
end $mig$;

-- The notes of the two settings say the range (config/decisions.json holds the same words)
update settings set note = 'A whole number from 1 to 10. The first try and the tries after an AI error, an unusable answer or a worker that stopped. A step that has used them all ends as failed. This is the most AI calls one step can cost.'
  where key = 'profile_audit.trial_attempts';
update settings set note = 'A whole number from 0 to 1440. A trial whose background jobs all died would otherwise stay running and block every new trial. 0 turns this off.'
  where key = 'profile_audit.trial_stuck_minutes';
