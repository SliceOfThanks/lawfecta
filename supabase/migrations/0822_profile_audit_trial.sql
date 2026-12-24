-- Step 149b (docs/briefs/step-149b-profile-audit-trial.md, Stacey 2026-12-24): the profile audit trial tool.
-- The owner starts a trial with one function. The site's job worker works through it, one AI call for each job, on
-- Lawfecta's own key: every sample profile is audited fresh several times, each help item of the first run that has a
-- box of its own is drafted, the drafts go into a copy of the sample, and that copy is audited again with carry-over.
-- The results sit in two tables that are read with a plain select, and dela_profile_audit_trial_report sums them up.
-- A trial belongs to no member: it never reads or writes profile_audits, profile_audit_items, profile_audit_prefs or a
-- member's Dela AI actions, and it never writes member_profiles. The one read of member_profiles is the copy of a
-- test account's saved profile at the start, and only for a member number on the test_accounts list.
-- A trial cannot stay open for good: a step that has been running for longer than the worker's job lease is taken
-- over by the next job, and a trial whose jobs all died is queued again by the worker (dela_profile_audit_trial_requeue).
-- Additive: four settings, one more task name for the AI usage records, two tables and functions. Nothing is removed.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('profile_audit.trial_profiles_max', '12'::jsonb, 'Profile audit trial: the most sample profiles in one trial', 'Profile audit', 'profiles', 'C', 'Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude)', 'A trial is started by the owner only and runs on Lawfecta''s key. More samples than this are refused.'),
  ('profile_audit.trial_runs_max', '5'::jsonb, 'Profile audit trial: the most fresh audits of each sample profile in one trial', 'Profile audit', 'runs', 'C', 'Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude)', 'Each run is one AI call for each sample. More runs than this are refused.'),
  ('profile_audit.trial_attempts', '3'::jsonb, 'Profile audit trial: how often one step may ask the AI in all', 'Profile audit', 'tries', 'C', 'Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude)', 'The first try and the tries after an AI error, an unusable answer or a worker that stopped. A step that has used them all ends as failed. This is the most AI calls one step can cost.'),
  ('profile_audit.trial_stuck_minutes', '10'::jsonb, 'Profile audit trial: minutes with no progress and no job before the worker queues the trial again', 'Profile audit', 'minutes', 'C', 'Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude)', 'A trial whose background jobs all died would otherwise stay running and block every new trial. 0 turns this off.')
on conflict (key) do nothing;

-- The AI usage records take the trial's own task name, so its calls can be told apart from members' work
alter table ai_usage drop constraint if exists ai_usage_task_check;
alter table ai_usage add constraint ai_usage_task_check check (task in ('chat', 'file', 'voice', 'key_test', 'client_check', 'conduct_review', 'milestone_check', 'review_check', 'dispute_draft', 'guide', 'area', 'area_ask', 'tool_find', 'profile_audit_trial'));

-- One row for each trial. Only one trial is queued or running at a time.
create table if not exists profile_audit_trials (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  started_by uuid not null references people(id),
  runs int not null check (runs >= 1),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'cancelled')),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  note text not null default '',
  -- How often the worker queued the trial again after its jobs had died, and when it last did
  requeues int not null default 0,
  requeued_at timestamptz
);
alter table profile_audit_trials enable row level security;
revoke all on profile_audit_trials from public, anon, authenticated;
grant all on profile_audit_trials to service_role;
create unique index if not exists profile_audit_trials_one_open on profile_audit_trials ((true)) where status in ('queued', 'running');

-- One row for each piece of work of a trial, which is at most one AI call at a time:
-- kind 'audit': a fresh audit of the sample (run_no 1 to the trial's runs)
-- kind 'rewrite': the draft for one help item of run 1 that has a box of its own (item_key is the part)
-- kind 'reaudit': one audit of the sample with every finished draft put in, carried over from run 1
-- input: the sample as it was at the start (profile, prefs, categories, answers), and the help item for a rewrite.
-- output: what came back (levels, integrity, items; or the draft's text and what it left out).
-- input_tokens, output_tokens and duration_ms add up every AI call of the step, failed tries included.
-- turn: the number of the job that took the step, so the same job run a second time gets its own step back and a
-- step that ended is never done again. A step that was left running (its job died while the AI was writing) is asked
-- again, attempts + 1, until the setting profile_audit.trial_attempts is used up.
create table if not exists profile_audit_trial_steps (
  id uuid primary key default gen_random_uuid(),
  seq bigserial,
  trial_id uuid not null references profile_audit_trials(id),
  sample_key text not null check (length(sample_key) between 1 and 40),
  sample_label text not null default '',
  kind text not null check (kind in ('audit', 'rewrite', 'reaudit')),
  run_no int not null default 1,
  item_key text not null default '',
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'skipped')),
  attempts int not null default 0,
  turn int not null default 0,
  input jsonb not null default '{}',
  output jsonb not null default '{}',
  score int,
  band text not null default '',
  provider text not null default '',
  model text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  duration_ms int not null default 0,
  error text not null default '',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  done_at timestamptz,
  unique (trial_id, sample_key, kind, run_no, item_key)
);
alter table profile_audit_trial_steps enable row level security;
revoke all on profile_audit_trial_steps from public, anon, authenticated;
grant all on profile_audit_trial_steps to service_role;
grant usage, select on sequence profile_audit_trial_steps_seq_seq to service_role;
revoke all on sequence profile_audit_trial_steps_seq_seq from public, anon, authenticated;
create index if not exists profile_audit_trial_steps_trial on profile_audit_trial_steps (trial_id, status, seq);

-- Starts a trial. Owner only. p_samples is a list; each sample is one of:
--   {"key", "label", "profile": {headline, summary, experience, education, services, skills, software, software_none, categories, category_top},
--    "categories": [names], "prefs": {"education_none": false}, "answers": {"headline": [..], "summary": [..], "experience": [..], "education": [..]}}
--   {"key", "label", "bd": <website member number>, "prefs": {...}, "answers": {...}}: a copy of the saved Freelancer
--    profile of that member, taken now, and only when the number is on the test_accounts list.
-- Refuses: trial_running (one is queued or running), too_many (more samples or runs than the settings allow),
-- bad_sample (with the key and what is wrong), not_a_test_account, no_profile, bad_request.
-- Stores the fresh audit steps (p_runs for each sample), queues the first job and writes one line to the audit log
-- (who, the name and the counts; never any profile text).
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
      -- Only an account on the list of test accounts may be copied: never a real member's text
      if not exists (select 1 from test_accounts t where t.bd_member_id = v_bd and t.removed_at is null) then return jsonb_build_object('ok', false, 'reason', 'not_a_test_account', 'key', v_key); end if;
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

-- After a step of a sample ended: once every fresh audit of the sample has ended and run 1 is done, one rewrite step
-- for each help item of run 1 that has a box of its own, and the audit of the changed copy; where run 1 gave no such
-- item, the audit of the copy is stored at once (the worker skips it: there is nothing to put in).
-- Once every rewrite has ended, the audit of the changed copy. A cancelled trial gets no new steps.
create or replace function dela_profile_audit_trial_advance(p_trial uuid, p_sample text) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare a1 profile_audit_trial_steps; i jsonb;
begin
  if not exists (select 1 from profile_audit_trials where id = p_trial and status in ('queued', 'running')) then return; end if;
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

-- The next step of a trial for the worker: marks it running (attempts + 1) and returns it with what it needs
-- ("first": what run 1 of the sample stored, for a rewrite and for the audit of the copy; "rewrites": the finished
-- drafts, for the audit of the copy). When nothing is left, the trial is marked done (failed when no step was done)
-- and the answer says finished.
-- p_turn: the number of the job that asks. The same job asking again (a job that was started a second time) gets the
-- step it had back while that step is still running (it is asked again: attempts + 1), and "already" once it has
-- ended: a step that ended is never done again. 0 (by hand) takes the next queued step.
-- p_lease_seconds: how long a step may stay running before another job takes it over (the worker gives its own job
-- lease). When no step is queued, the oldest step that has been running for longer is handed out again (attempts + 1,
-- "taken_over": true): it was taken by hand and never ended, or the run that held it died. The worker ends a step
-- whose attempts are used up as failed, with no AI call. Without the number (by hand) nothing is taken over.
-- "wait": a step is still running inside its lease and nothing else is left to hand out.
create or replace function dela_profile_audit_trial_next(p_trial uuid, p_turn int default 0, p_lease_seconds int default null) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare t profile_audit_trials; s profile_audit_trial_steps; v_turn int := greatest(coalesce(p_turn, 0), 0); v_first jsonb; v_rewrites jsonb; v_over boolean := false;
begin
  select * into t from profile_audit_trials where id = p_trial for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status not in ('queued', 'running') then return jsonb_build_object('ok', true, 'finished', true, 'status', t.status); end if;
  if v_turn > 0 then
    select * into s from profile_audit_trial_steps where trial_id = p_trial and turn = v_turn order by seq desc limit 1;
    if s.id is not null and s.status <> 'running' then return jsonb_build_object('ok', true, 'finished', false, 'already', true); end if;
  end if;
  if s.id is null then
    select * into s from profile_audit_trial_steps where trial_id = p_trial and status = 'queued' order by seq limit 1 for update;
  end if;
  if s.id is null and coalesce(p_lease_seconds, 0) > 0 then
    select * into s from profile_audit_trial_steps where trial_id = p_trial and status = 'running' and started_at < clock_timestamp() - make_interval(secs => p_lease_seconds) order by seq limit 1 for update;
    v_over := s.id is not null;
  end if;
  if s.id is null then
    if exists (select 1 from profile_audit_trial_steps where trial_id = p_trial and status = 'running') then return jsonb_build_object('ok', true, 'finished', false, 'wait', true); end if;
    update profile_audit_trials set status = case when exists (select 1 from profile_audit_trial_steps where trial_id = p_trial and status = 'done') then 'done' else 'failed' end, finished_at = now()
    where id = p_trial returning * into t;
    return jsonb_build_object('ok', true, 'finished', true, 'status', t.status);
  end if;
  update profile_audit_trial_steps set status = 'running', attempts = attempts + 1, turn = v_turn, started_at = clock_timestamp() where id = s.id returning * into s;
  update profile_audit_trials set status = 'running' where id = p_trial and status = 'queued';
  if s.kind in ('rewrite', 'reaudit') then
    select jsonb_build_object('id', f.id, 'done_at', f.done_at, 'score', f.score, 'output', f.output) into v_first
      from profile_audit_trial_steps f where f.trial_id = p_trial and f.sample_key = s.sample_key and f.kind = 'audit' and f.run_no = 1 and f.status = 'done';
  end if;
  if s.kind = 'reaudit' then
    select coalesce(jsonb_agg(jsonb_build_object('item_key', r.item_key, 'output', r.output) order by r.seq), '[]') into v_rewrites
      from profile_audit_trial_steps r where r.trial_id = p_trial and r.sample_key = s.sample_key and r.kind = 'rewrite' and r.status = 'done';
  end if;
  return jsonb_build_object('ok', true, 'finished', false, 'started_by', t.started_by, 'step', to_jsonb(s), 'first', v_first, 'rewrites', coalesce(v_rewrites, '[]'), 'taken_over', v_over);
end $$;

-- What one AI call of a step used, added to the step: p_usage {input_tokens, output_tokens, duration_ms, provider, model}.
-- The worker also calls it for a run that came back after its step had ended (step_done and step_failed answer
-- not_running then), so the tokens of every AI call are in the step's totals.
create or replace function dela_profile_audit_trial_usage(p_step uuid, p_usage jsonb) returns void language sql set search_path = public, extensions, pg_temp as $$
  update profile_audit_trial_steps set
    input_tokens = input_tokens + greatest(coalesce((p_usage->>'input_tokens')::int, 0), 0),
    output_tokens = output_tokens + greatest(coalesce((p_usage->>'output_tokens')::int, 0), 0),
    duration_ms = duration_ms + greatest(coalesce((p_usage->>'duration_ms')::int, 0), 0),
    provider = case when coalesce(p_usage->>'provider', '') <> '' then left(p_usage->>'provider', 40) else provider end,
    model = case when coalesce(p_usage->>'model', '') <> '' then left(p_usage->>'model', 80) else model end
  where id = p_step
$$;

-- A step that ended well, or that is left out. Only a running step can end. p: {output, score (a whole number or
-- null), band, skipped (true: the step is left out, with error as the reason), error,
-- input_tokens, output_tokens, duration_ms, provider, model (of the AI call of this try; added to the step)}
create or replace function dela_profile_audit_trial_step_done(p_step uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare s profile_audit_trial_steps; v_skip boolean := coalesce(p->>'skipped', '') = 'true';
begin
  select * into s from profile_audit_trial_steps where id = p_step for update;
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if s.status <> 'running' then return jsonb_build_object('ok', false, 'reason', 'not_running', 'status', s.status); end if;
  perform dela_profile_audit_trial_usage(p_step, p);
  update profile_audit_trial_steps set status = case when v_skip then 'skipped' else 'done' end, done_at = clock_timestamp(),
    output = case when jsonb_typeof(p->'output') = 'object' then p->'output' else '{}'::jsonb end,
    score = case when not v_skip and jsonb_typeof(p->'score') = 'number' then least(greatest(round((p->>'score')::numeric), 0), 100)::int end,
    band = case when v_skip then '' else left(coalesce(p->>'band', ''), 40) end,
    error = case when v_skip then left(coalesce(p->>'error', ''), 300) else '' end
  where id = p_step returning * into s;
  perform dela_profile_audit_trial_advance(s.trial_id, s.sample_key);
  return jsonb_build_object('ok', true, 'status', s.status);
end $$;

-- A step that failed. p_retry true puts it back in the queue (the worker decides how often, from the step's
-- attempts); false ends it as failed. p_usage: what the failed AI call used, added to the step.
create or replace function dela_profile_audit_trial_step_failed(p_step uuid, p_error text, p_retry boolean, p_usage jsonb default '{}') returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare s profile_audit_trial_steps;
begin
  select * into s from profile_audit_trial_steps where id = p_step for update;
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if s.status <> 'running' then return jsonb_build_object('ok', false, 'reason', 'not_running', 'status', s.status); end if;
  perform dela_profile_audit_trial_usage(p_step, coalesce(p_usage, '{}'));
  update profile_audit_trial_steps set status = case when p_retry is true then 'queued' else 'failed' end, error = left(coalesce(p_error, ''), 300),
    done_at = case when p_retry is true then null else clock_timestamp() end
  where id = p_step returning * into s;
  if s.status = 'failed' then perform dela_profile_audit_trial_advance(s.trial_id, s.sample_key); end if;
  return jsonb_build_object('ok', true, 'status', s.status);
end $$;

-- Owner only: stops a trial that is queued or running. Steps not yet started are left out (skipped, "cancelled"); a
-- step that is running ends as failed with the error "cancelled", and an answer that comes back for it later is not
-- stored (only its tokens are added). What was stored before stays readable.
create or replace function dela_profile_audit_trial_cancel(p_actor uuid, p_trial uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare t profile_audit_trials; n int; v_stopped int;
begin
  perform dela_require_staff(p_actor, '{}');
  select * into t from profile_audit_trials where id = p_trial for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status not in ('queued', 'running') then return jsonb_build_object('ok', false, 'reason', 'not_running', 'status', t.status); end if;
  update profile_audit_trials set status = 'cancelled', finished_at = now() where id = p_trial;
  update profile_audit_trial_steps set status = 'skipped', error = 'cancelled', done_at = clock_timestamp() where trial_id = p_trial and status = 'queued';
  get diagnostics n = row_count;
  update profile_audit_trial_steps set status = 'failed', error = 'cancelled', done_at = clock_timestamp() where trial_id = p_trial and status = 'running';
  get diagnostics v_stopped = row_count;
  perform dela_audit('staff', p_actor, 'profile_audit_trial_cancelled', 'profile_audit_trial', p_trial::text, jsonb_build_object('name', t.name, 'steps_left_out', n, 'steps_stopped', v_stopped));
  return jsonb_build_object('ok', true, 'steps_left_out', n, 'steps_stopped', v_stopped);
end $$;

-- For the worker, every minute: a trial that is still open, has no job left that could go on with it (every job of it
-- ended, died or was cancelled) and has had no change for profile_audit.trial_stuck_minutes gets a new job. Without
-- this a chain of jobs that broke would leave the trial "running" for good, and no new trial could start.
-- "No change": no step was stored, handed out or ended, and the trial was not queued again, in that time.
-- The new job has the next turn after the highest one any job of the trial had, so its key is new. It takes the next
-- queued step, or takes over a step left running (dela_profile_audit_trial_next). One line goes to the audit log.
-- The setting at 0 or missing turns this off.
create or replace function dela_profile_audit_trial_requeue() returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_min int := dela_int_setting('profile_audit.trial_stuck_minutes', 0); t profile_audit_trials; v_last timestamptz; v_turn int;
begin
  if v_min <= 0 then return jsonb_build_object('ok', true, 'requeued', false); end if;
  select * into t from profile_audit_trials where status in ('queued', 'running') order by created_at limit 1 for update skip locked;
  if t.id is null then return jsonb_build_object('ok', true, 'requeued', false); end if;
  if exists (select 1 from jobs j where j.kind = 'profile_audit_trial' and j.payload->>'trial_id' = t.id::text and j.status in ('queued', 'delayed', 'running', 'waiting_approval')) then
    return jsonb_build_object('ok', true, 'requeued', false);
  end if;
  select greatest(t.created_at, coalesce(t.requeued_at, t.created_at), coalesce(max(greatest(s.created_at, coalesce(s.started_at, s.created_at), coalesce(s.done_at, s.created_at))), t.created_at))
    into v_last from profile_audit_trial_steps s where s.trial_id = t.id;
  if v_last > clock_timestamp() - make_interval(mins => v_min) then return jsonb_build_object('ok', true, 'requeued', false); end if;
  select coalesce(max(case when j.payload->>'turn' ~ '^[0-9]{1,8}$' then (j.payload->>'turn')::int end), 0) + 1 into v_turn
    from jobs j where j.kind = 'profile_audit_trial' and j.payload->>'trial_id' = t.id::text;
  perform dela_job_enqueue('profile_audit_trial', jsonb_build_object('trial_id', t.id, 'turn', v_turn), now(), 'profile_audit_trial:' || t.id::text || ':' || v_turn, null);
  update profile_audit_trials set requeues = requeues + 1, requeued_at = clock_timestamp() where id = t.id;
  perform dela_audit('worker', null, 'profile_audit_trial_requeued', 'profile_audit_trial', t.id::text, jsonb_build_object('name', t.name, 'turn', v_turn, 'requeues', t.requeues + 1));
  return jsonb_build_object('ok', true, 'requeued', true, 'trial_id', t.id, 'turn', v_turn);
end $$;

-- Owner only: removes a trial and its steps (the samples' text and the AI's answers). A trial that is queued or
-- running is refused (trial_running): cancel it first. One line goes to the audit log: who, the name and how many rows, never the text.
create or replace function dela_profile_audit_trial_delete(p_actor uuid, p_trial uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare t profile_audit_trials; n int;
begin
  perform dela_require_staff(p_actor, '{}');
  select * into t from profile_audit_trials where id = p_trial for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status in ('queued', 'running') then return jsonb_build_object('ok', false, 'reason', 'trial_running'); end if;
  delete from profile_audit_trial_steps where trial_id = p_trial;
  get diagnostics n = row_count;
  delete from profile_audit_trials where id = p_trial;
  perform dela_audit('staff', p_actor, 'profile_audit_trial_deleted', 'profile_audit_trial', p_trial::text, jsonb_build_object('name', t.name, 'status', t.status, 'steps', n));
  return jsonb_build_object('ok', true, 'deleted', true, 'steps', n);
end $$;

-- What a trial found, for reading. For each sample: the score and band of each fresh run, the lowest, the highest and
-- the spread; for each criterion its level in each run and whether the runs differ; the audit of the changed copy
-- (the score before, from run 1, and after, and for each rewritten part its criteria before and after).
-- For each kind of step: how many, the tokens in and out (total and average for a step that called the AI), the
-- provider and the model. And every failed or left-out step with its reason.
-- A score is null while a check is in review ("held") or when the step did not end well.
create or replace function dela_profile_audit_trial_report(p_trial uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare t profile_audit_trials; v_samples jsonb; v_tokens jsonb; v_failed jsonb;
begin
  select * into t from profile_audit_trials where id = p_trial;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select coalesce(jsonb_agg(x.j order by x.first_seq), '[]') into v_samples from (
    select min(s.seq) as first_seq, jsonb_build_object('key', s.sample_key, 'label', max(s.sample_label),
      'runs', (select coalesce(jsonb_agg(jsonb_build_object('run_no', a.run_no, 'status', a.status, 'score', a.score, 'band', a.band,
          'held', a.status = 'done' and coalesce(a.output->>'held', '') = 'true', 'error', a.error) order by a.run_no), '[]')
        from profile_audit_trial_steps a where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit'),
      'score_min', (select min(a.score) from profile_audit_trial_steps a where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit' and a.status = 'done'),
      'score_max', (select max(a.score) from profile_audit_trial_steps a where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit' and a.status = 'done'),
      'score_spread', (select max(a.score) - min(a.score) from profile_audit_trial_steps a where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit' and a.status = 'done'),
      'criteria', (select coalesce(jsonb_object_agg(c.id, jsonb_build_object('levels', c.levels, 'differs', c.differs)), '{}') from (
          select l.key as id, jsonb_agg(l.value->'level' order by a.run_no) as levels, count(distinct coalesce(l.value->>'level', 'n/a')) > 1 as differs
          from profile_audit_trial_steps a, jsonb_each(case when jsonb_typeof(a.output->'levels') = 'object' then a.output->'levels' else '{}'::jsonb end) l
          where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit' and a.status = 'done' group by l.key) c),
      'criteria_differing', (select count(*) from (
          select l.key from profile_audit_trial_steps a, jsonb_each(case when jsonb_typeof(a.output->'levels') = 'object' then a.output->'levels' else '{}'::jsonb end) l
          where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit' and a.status = 'done'
          group by l.key having count(distinct coalesce(l.value->>'level', 'n/a')) > 1) d),
      'rewrites', (select coalesce(jsonb_agg(jsonb_build_object('part', r.item_key, 'status', r.status, 'error', r.error, 'kind', r.input->'item'->>'kind') order by r.seq), '[]')
        from profile_audit_trial_steps r where r.trial_id = p_trial and r.sample_key = s.sample_key and r.kind = 'rewrite'),
      'reaudit', (select jsonb_build_object('status', r.status, 'error', r.error,
          'score_before', (select a.score from profile_audit_trial_steps a where a.trial_id = p_trial and a.sample_key = s.sample_key and a.kind = 'audit' and a.run_no = 1 and a.status = 'done'),
          'score_after', r.score, 'band_after', r.band, 'held', r.status = 'done' and coalesce(r.output->>'held', '') = 'true',
          'judged_again', coalesce(r.output->'asked', '[]'), 'rewritten', coalesce(r.output->'rewritten', '[]'))
        from profile_audit_trial_steps r where r.trial_id = p_trial and r.sample_key = s.sample_key and r.kind = 'reaudit')) as j
    from profile_audit_trial_steps s where s.trial_id = p_trial group by s.sample_key) x;
  select coalesce(jsonb_agg(jsonb_build_object('kind', k.kind, 'steps', k.steps, 'steps_with_ai', k.with_ai, 'input_tokens_total', k.tin, 'output_tokens_total', k.tout,
      'input_tokens_average', case when k.with_ai > 0 then round(k.tin::numeric / k.with_ai) end, 'output_tokens_average', case when k.with_ai > 0 then round(k.tout::numeric / k.with_ai) end,
      'duration_ms_average', case when k.with_ai > 0 then round(k.ms::numeric / k.with_ai) end, 'providers', k.providers, 'models', k.models) order by k.kind), '[]') into v_tokens
  from (select s.kind, count(*) as steps, count(*) filter (where s.input_tokens + s.output_tokens > 0) as with_ai, coalesce(sum(s.input_tokens), 0) as tin, coalesce(sum(s.output_tokens), 0) as tout,
      coalesce(sum(s.duration_ms), 0) as ms, coalesce(jsonb_agg(distinct s.provider) filter (where s.provider <> ''), '[]') as providers, coalesce(jsonb_agg(distinct s.model) filter (where s.model <> ''), '[]') as models
    from profile_audit_trial_steps s where s.trial_id = p_trial group by s.kind) k;
  select coalesce(jsonb_agg(jsonb_build_object('sample', s.sample_key, 'kind', s.kind, 'run_no', s.run_no, 'part', s.item_key, 'status', s.status, 'attempts', s.attempts, 'error', s.error) order by s.seq), '[]') into v_failed
  from profile_audit_trial_steps s where s.trial_id = p_trial and s.status in ('failed', 'skipped');
  return jsonb_build_object('ok', true,
    'trial', jsonb_build_object('id', t.id, 'name', t.name, 'status', t.status, 'runs', t.runs, 'created_at', t.created_at, 'finished_at', t.finished_at, 'note', t.note, 'requeues', t.requeues,
      'steps', (select coalesce(jsonb_object_agg(c.status, c.n), '{}') from (select status, count(*) n from profile_audit_trial_steps where trial_id = p_trial group by status) c)),
    'samples', v_samples, 'tokens', v_tokens, 'not_done', v_failed);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_profile_audit_trial_start(uuid, text, jsonb, int)', 'dela_profile_audit_trial_advance(uuid, text)', 'dela_profile_audit_trial_next(uuid, int, int)',
    'dela_profile_audit_trial_usage(uuid, jsonb)', 'dela_profile_audit_trial_step_done(uuid, jsonb)', 'dela_profile_audit_trial_step_failed(uuid, text, boolean, jsonb)',
    'dela_profile_audit_trial_cancel(uuid, uuid)', 'dela_profile_audit_trial_requeue()', 'dela_profile_audit_trial_delete(uuid, uuid)', 'dela_profile_audit_trial_report(uuid)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
