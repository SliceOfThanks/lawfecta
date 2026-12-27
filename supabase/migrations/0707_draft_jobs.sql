-- Step 143 release 2, Stacey 2026-12-21: Dela AI writes a document in the background. Until now the browser waited a
-- minute or more for one long answer, and a member who closed the tab never learned what happened. Now the writing is
-- a job: the member may leave, and is told when it is ready (a pop-up while a Dela AI page is open, a notification, and
-- an email when they have left the site).
-- Additive: one switch (off), four settings, one table, eight functions. Older code keeps working: it never reads them.

insert into feature_switches (key, label, gate) values
  ('gen_background', 'Dela AI writes a document in the background and tells the member when it is ready', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('documents.draft_job.wait_seconds', '3'::jsonb, 'Background writing: seconds the page waits for a quick answer before the writing goes to the background', 'Library', 'seconds', 'O', 'Claude 2026-12-21 (step 143 release 2, acceleration mode)',
   'A request that is refused at once (no firm profile, no name, the Library is full) still answers at once. Anything slower goes to the background.'),
  ('documents.draft_job.timeout_seconds', '360'::jsonb, 'Background writing: seconds before a writing that has not finished is reported as failed', 'Library', 'seconds', 'O', 'Claude 2026-12-21 (step 143 release 2, acceleration mode)',
   'The member is told nothing was saved and can click the Generate button again.'),
  ('documents.draft_job.away_seconds', '20'::jsonb, 'Background writing: seconds without a sign from the member''s browser before Dela AI also sends the email', 'Library', 'seconds', 'O', 'Claude 2026-12-21 (step 143 release 2, acceleration mode)',
   'While a Dela AI page is open the browser checks every few seconds, and the member gets the pop-up and the notification. The email goes only when the member has left.'),
  ('documents.draft_job.estimate_seconds', '90'::jsonb, 'Background writing: the wait shown to the member until Dela AI has measured real writings', 'Library', 'seconds', 'O', 'Claude 2026-12-21 (step 143 release 2, acceleration mode); 90 since 2026-12-23',
   'With at least 3 finished writings, the wait shown is the middle value of the newest 20, rounded to 5 seconds. It was 60 until Stacey''s agent report of 2026-12-22, where the real waits were 75 to 85 seconds.')
on conflict (key) do nothing;

-- One row per press of the Generate button (one request_id of one member). attempt: a writing that failed may be
-- started again with the same request; each new start is the next attempt, and only the running attempt may finish it.
create table if not exists doc_draft_jobs (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  org_id uuid not null references organizations(id),
  request_id text not null check (length(request_id) between 1 and 80),
  chat_id uuid,
  doc_type text not null default '',
  title text not null default '',
  status text not null default 'working' check (status in ('working', 'ready', 'failed')),
  reason text not null default '',
  playbook_id uuid,
  result jsonb,
  attempt int not null default 1,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  last_poll_at timestamptz,
  seen_at timestamptz,
  notified_at timestamptz,
  unique (person_id, request_id)
);
create index if not exists doc_draft_jobs_unseen on doc_draft_jobs (person_id, side) where seen_at is null;
create index if not exists doc_draft_jobs_ready on doc_draft_jobs (finished_at desc) where status = 'ready';
alter table doc_draft_jobs enable row level security;
revoke all on doc_draft_jobs from public, anon, authenticated;

-- The wait shown to the member: the middle value of the newest 20 finished writings of everyone, rounded to 5 seconds,
-- once there are at least 3; until then the setting.
create or replace function dela_draft_job_estimate() returns int language sql stable set search_path = public, extensions, pg_temp as $$
  with newest as (
    select extract(epoch from (finished_at - started_at)) as secs from doc_draft_jobs
    where status = 'ready' and finished_at is not null order by finished_at desc limit 20)
  select case when (select count(*) from newest) >= 3
    then greatest(5, (round((select percentile_cont(0.5) within group (order by secs) from newest)::numeric / 5) * 5)::int)
    else dela_int_setting('documents.draft_job.estimate_seconds', 90) end
$$;

-- What the browser is told about one job. The answer of the writing goes along only when asked for.
create or replace function dela_draft_job_json(j doc_draft_jobs, p_result boolean) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', j.id, 'request_id', j.request_id, 'chat_id', j.chat_id, 'doc_type', j.doc_type, 'title', j.title, 'status', j.status,
    'reason', j.reason, 'playbook_id', j.playbook_id, 'started_at', j.started_at, 'finished_at', j.finished_at,
    'result', case when p_result and j.status = 'ready' then j.result end)
$$;

-- Closes a job and tells the member, once. p_inline: the browser is still waiting for this answer and shows it
-- itself, so the job is marked seen and nothing else is sent. Otherwise one notification, and the email too when the
-- member's browser has given no sign for documents.draft_job.away_seconds. Telling the member can never undo the
-- result: a failure there is logged and the job stays as it is.
create or replace function dela_draft_job_close(p_job uuid, p_ok boolean, p_reason text, p_result jsonb, p_inline boolean) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs; v_pb uuid; v_title text; v_type text; v_word text; v_away boolean := false; v_notify boolean := false; v_n jsonb; v_mail uuid;
begin
  select * into j from doc_draft_jobs where id = p_job for update;
  if j.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_ok then
    if coalesce(p_result->>'id', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_pb := (p_result->>'id')::uuid; end if;
    v_title := coalesce((select title from playbooks where id = v_pb), nullif(j.title, ''), '');
    v_type := coalesce(nullif(p_result->>'written_as', ''), j.doc_type);
  else
    v_title := j.title; v_type := j.doc_type;
  end if;
  v_notify := not p_inline and j.notified_at is null;
  update doc_draft_jobs set status = case when p_ok then 'ready' else 'failed' end,
    reason = case when p_ok then '' else left(coalesce(nullif(btrim(p_reason), ''), 'error'), 80) end,
    playbook_id = v_pb, title = left(v_title, 200), doc_type = left(v_type, 40), result = p_result, finished_at = now(),
    seen_at = case when p_inline then now() end,
    notified_at = case when v_notify then now() else notified_at end
  where id = j.id returning * into j;
  if v_notify then
    v_away := coalesce(j.last_poll_at, j.started_at) < now() - make_interval(secs => dela_int_setting('documents.draft_job.away_seconds', 20));
    v_word := case j.doc_type when 'sop' then 'SOP' when 'policy' then 'policy' else 'document' end;
    begin
      if p_ok then
        v_n := dela_notify(jsonb_build_object('person_id', j.person_id, 'side', j.side, 'kind', 'playbook', 'email', v_away,
          'title', 'Your ' || v_word || ' is ready',
          'body', case when j.title <> '' then '"' || j.title || '" is written and saved in your Library. Open it to read it and make your changes.'
            else 'It is written and saved in your Library. Open it to read it and make your changes.' end,
          'link', case when j.playbook_id is not null then '/dela?tab=library&pb=' || j.playbook_id::text else '/dela?tab=library' end,
          'dedupe_key', 'draftjob:' || j.id::text || ':' || j.attempt));
      else
        v_n := dela_notify(jsonb_build_object('person_id', j.person_id, 'side', j.side, 'kind', 'playbook', 'email', v_away,
          'title', 'Your ' || v_word || ' could not be written',
          'body', 'Nothing was saved. Open the chat and click the Generate button again.',
          'link', case when j.side = 'attorney' then '/dela?tab=delegate' else '/dela?tab=ask' end, 'dedupe_key', 'draftjob:' || j.id::text || ':' || j.attempt));
      end if;
      v_mail := nullif(v_n->>'email_id', '')::uuid;
    exception when others then
      raise warning 'draft job % could not tell the member: %', j.id, sqlerrm;
    end;
  end if;
  return jsonb_build_object('ok', true, 'status', j.status, 'notified', v_notify, 'email_id', v_mail, 'job', dela_draft_job_json(j, true));
end $$;

-- A writing that has run longer than documents.draft_job.timeout_seconds is reported as failed ("timed_out")
create or replace function dela_draft_job_expire(p_job uuid) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs;
begin
  select * into j from doc_draft_jobs where id = p_job for update;
  if j.id is null or j.status <> 'working' or j.started_at > now() - make_interval(secs => dela_int_setting('documents.draft_job.timeout_seconds', 360)) then return false; end if;
  perform dela_draft_job_close(j.id, false, 'timed_out', null, false);
  return true;
end $$;

-- The member clicked Generate. One job per member and request: the same request again gives the job that exists and
-- starts nothing ("created" false). Only a job that failed is started again, as its next attempt.
-- A check is queued for the moment the timeout passes, so a writing whose worker died is still reported, to a member
-- who has left as well.
create or replace function dela_draft_job_start(p_person uuid, p_side text, p_org uuid, p_request text, p_chat uuid, p_type text, p_title text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs; v_new boolean := false; v_secs int := dela_int_setting('documents.draft_job.timeout_seconds', 360);
begin
  if p_person is null or p_org is null or coalesce(p_request, '') = '' or p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into doc_draft_jobs (person_id, side, org_id, request_id, chat_id, doc_type, title, last_poll_at)
  values (p_person, p_side, p_org, left(p_request, 80), p_chat, left(coalesce(p_type, ''), 40), left(coalesce(p_title, ''), 200), now())
  on conflict (person_id, request_id) do nothing returning * into j;
  v_new := j.id is not null;
  if not v_new then
    select * into j from doc_draft_jobs where person_id = p_person and request_id = left(p_request, 80) for update;
    update doc_draft_jobs set last_poll_at = now() where id = j.id and status = 'working';
    perform dela_draft_job_expire(j.id);
    select * into j from doc_draft_jobs where id = j.id;
    if j.status = 'failed' then
      update doc_draft_jobs set status = 'working', reason = '', result = null, playbook_id = null, attempt = attempt + 1, started_at = now(), finished_at = null,
        last_poll_at = now(), seen_at = null, notified_at = null, side = p_side, org_id = p_org, chat_id = p_chat,
        doc_type = left(coalesce(p_type, ''), 40), title = left(coalesce(p_title, ''), 200)
      where id = j.id returning * into j;
      v_new := true;
    end if;
  end if;
  if v_new then
    perform dela_job_enqueue('draft_job_check', jsonb_build_object('job_id', j.id), now() + make_interval(secs => v_secs + 5), 'draftjob:' || j.id::text || ':' || j.attempt, p_person);
  end if;
  return jsonb_build_object('ok', true, 'created', v_new, 'attempt', j.attempt,
    'job', dela_draft_job_json(j, true) || jsonb_build_object('estimate_seconds', dela_draft_job_estimate()));
end $$;

-- The writing ended. Only the attempt that is running may finish the job; a writing that ends after it was reported
-- as timed out still shows its real result.
create or replace function dela_draft_job_finish(p_job uuid, p_attempt int, p_ok boolean, p_reason text, p_result jsonb, p_inline boolean) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs;
begin
  select * into j from doc_draft_jobs where id = p_job for update;
  if j.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if j.attempt <> p_attempt or not (j.status = 'working' or (j.status = 'failed' and j.reason = 'timed_out')) then return jsonb_build_object('ok', false, 'reason', 'stale'); end if;
  -- A late success after "timed_out" is shown again in the browser; the member was already told once
  if j.status = 'failed' then update doc_draft_jobs set seen_at = null where id = j.id; end if;
  return dela_draft_job_close(j.id, coalesce(p_ok, false), p_reason, p_result, coalesce(p_inline, false) and j.status = 'working');
end $$;

-- What the browser asks every few seconds while a Dela AI page is open: this member's jobs on this side that they
-- have not seen yet, newest first. Each call is also the sign that the member is still here.
create or replace function dela_draft_jobs_list(p_person uuid, p_side text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid; v_jobs jsonb;
begin
  update doc_draft_jobs set last_poll_at = now() where person_id = p_person and status = 'working';
  for v_id in select id from doc_draft_jobs where person_id = p_person and status = 'working' loop
    perform dela_draft_job_expire(v_id);
  end loop;
  select coalesce(jsonb_agg(dela_draft_job_json(x, true) order by x.started_at desc), '[]') into v_jobs from (
    select * from doc_draft_jobs where person_id = p_person and side = p_side and seen_at is null order by started_at desc limit 5) x;
  return jsonb_build_object('ok', true, 'estimate_seconds', dela_draft_job_estimate(), 'jobs', v_jobs);
end $$;

-- The member saw the result (or closed the pop-up). Only their own job; the same call twice changes nothing more.
create or replace function dela_draft_job_seen(p_person uuid, p_id uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  update doc_draft_jobs set seen_at = coalesce(seen_at, now()) where id = p_id and person_id = p_person;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_draft_job_estimate()', 'dela_draft_job_json(doc_draft_jobs, boolean)', 'dela_draft_job_close(uuid, boolean, text, jsonb, boolean)',
    'dela_draft_job_expire(uuid)', 'dela_draft_job_start(uuid, text, uuid, text, uuid, text, text)', 'dela_draft_job_finish(uuid, int, boolean, text, jsonb, boolean)',
    'dela_draft_jobs_list(uuid, text)', 'dela_draft_job_seen(uuid, uuid)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
