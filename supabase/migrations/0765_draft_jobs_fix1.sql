-- Step 143 fix 1 (Stacey 2026-12-23, and the open items of AI review 144): background writing, corrected.
-- Additive: three settings, one column, the two links of doc_draft_jobs now delete with the member or the firm,
-- three new functions, and newer versions of five functions. Older code keeps working: it calls the same names with
-- the same arguments and reads the same answers.
--  A. The "ready" email no longer carries the document's title (Stacey: "Yes, leave the title out of the email").
--     The notification inside Dela AI keeps it.
--  B1. A writing reported as "did not finish in time" is not started a second time while the first one may still
--      end: for documents.draft_job.late_seconds after the timeout a new click waits for the first writing. After
--      that, a document already saved for the request is found before Dela AI is asked again.
--  B2. The switch gen_background can never reach more people than gen_progress (the guide to the wait shows with
--      gen_progress and describes the background writing).
--  B5. At the plan's limit for saved documents the notice names the limit and points to Settings, Subscription.
--  B6. Finished writings are removed after documents.draft_job.keep_days (the schedule is in the next migration).
--  B8. The browser reads the first wait and the number of failed reads it accepts from the server.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('documents.draft_job.late_seconds', '240'::jsonb, 'Background writing: seconds after the timeout in which a first writing may still end, so a new click waits for it and nothing is written twice', 'Library', 'seconds', 'R', 'Claude 2026-12-23 (step 143 fix 1, AI review 144)',
   'After this time a new click starts the writing again, unless the document was saved after all: then that document opens.'),
  ('documents.draft_job.keep_days', '30'::jsonb, 'Background writing: days a finished writing''s record is kept before it is removed', 'Library', 'days', 'R', 'Claude 2026-12-23 (step 143 fix 1, AI review 144)',
   'The record holds the document''s title and Dela AI''s answer. The document itself stays in the Library; only the record of the writing is removed.'),
  ('documents.draft_job.poll_fails', '5'::jsonb, 'Background writing: failed reads in a row before the page stops asking and tells the member to look in the Library or Notifications', 'Library', 'reads', 'R', 'Claude 2026-12-23 (step 143 fix 1, AI review 144)',
   'The page asks every 4 seconds while Dela AI writes, so 5 is about 20 seconds without an answer. Dela AI writes on; only the page stops waiting.')
on conflict (key) do nothing;

-- late_until: set when a writing is reported as timed out. Until then its first writing may still end.
alter table doc_draft_jobs add column if not exists late_until timestamptz;

-- B6: a member or a firm that is removed takes its writing records along
alter table doc_draft_jobs drop constraint if exists doc_draft_jobs_person_id_fkey;
alter table doc_draft_jobs add constraint doc_draft_jobs_person_id_fkey foreign key (person_id) references people(id) on delete cascade;
alter table doc_draft_jobs drop constraint if exists doc_draft_jobs_org_id_fkey;
alter table doc_draft_jobs add constraint doc_draft_jobs_org_id_fkey foreign key (org_id) references organizations(id) on delete cascade;
create index if not exists doc_draft_jobs_org on doc_draft_jobs (org_id);
create index if not exists doc_draft_jobs_finished on doc_draft_jobs (finished_at) where status <> 'working';

-- Closes a job and tells the member, once (as in 0707). New here:
-- the email of a finished document has no title; the limit for saved documents and the timeout have their own words.
create or replace function dela_draft_job_close(p_job uuid, p_ok boolean, p_reason text, p_result jsonb, p_inline boolean) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs; v_pb uuid; v_title text; v_type text; v_word text; v_away boolean := false; v_notify boolean := false; v_n jsonb; v_mail uuid;
  v_key text; v_link text; v_head text; v_body text;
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
    v_key := 'draftjob:' || j.id::text || ':' || j.attempt;
    begin
      if p_ok then
        v_head := 'Your ' || v_word || ' is ready';
        v_link := case when j.playbook_id is not null then '/dela?tab=library&pb=' || j.playbook_id::text else '/dela?tab=library' end;
        -- Inside Dela AI the notification names the document
        perform dela_notify(jsonb_build_object('person_id', j.person_id, 'side', j.side, 'kind', 'playbook', 'email', false, 'title', v_head,
          'body', case when j.title <> '' then '"' || j.title || '" is written and saved in your Library. Open it to read it and make your changes.'
            else 'It is written and saved in your Library. Open it to read it and make your changes.' end,
          'link', v_link, 'dedupe_key', v_key));
        -- The email, only for a member who has left, never carries the title: a title can hold a client's name
        if v_away then
          v_n := dela_notify(jsonb_build_object('person_id', j.person_id, 'side', j.side, 'kind', 'playbook', 'in_app', false, 'email', true, 'title', v_head,
            'body', 'Your ' || v_word || ' is written and saved in your Library. Open Dela AI to read it and make your changes.',
            'link', v_link, 'dedupe_key', v_key));
        end if;
      else
        v_head := 'Your ' || v_word || ' could not be written';
        v_link := case when j.side = 'attorney' then '/dela?tab=delegate' else '/dela?tab=ask' end;
        v_body := 'Nothing was saved. Open the chat and click the Generate button again.';
        if j.reason = 'playbook_limit' then
          v_body := 'Your plan''s limit for saved documents is reached, so nothing was written. Archive or delete a document you no longer need, or open Settings, then Subscription, to see what your plan includes.';
          v_link := '/dela?tab=subscription';
        elsif j.reason = 'timed_out' then
          v_body := 'Dela AI did not finish in time. Open the chat and click the Generate button again. If your ' || v_word || ' was written after all, it opens.';
        end if;
        -- No title here either, in the app or by email
        v_n := dela_notify(jsonb_build_object('person_id', j.person_id, 'side', j.side, 'kind', 'playbook', 'email', v_away,
          'title', v_head, 'body', v_body, 'link', v_link, 'dedupe_key', v_key));
      end if;
      v_mail := nullif(v_n->>'email_id', '')::uuid;
    exception when others then
      raise warning 'draft job % could not tell the member: %', j.id, sqlerrm;
    end;
  end if;
  return jsonb_build_object('ok', true, 'status', j.status, 'notified', v_notify, 'email_id', v_mail, 'job', dela_draft_job_json(j, true));
end $$;

-- A writing that has run longer than documents.draft_job.timeout_seconds is reported as failed ("timed_out").
-- New: late_until is set the first time, and a writing that was taken up again inside that time (dela_draft_job_start)
-- is left alone until late_until has passed.
create or replace function dela_draft_job_expire(p_job uuid) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs; v_due timestamptz;
begin
  select * into j from doc_draft_jobs where id = p_job for update;
  if j.id is null or j.status <> 'working' then return false; end if;
  v_due := j.started_at + make_interval(secs => dela_int_setting('documents.draft_job.timeout_seconds', 360));
  if now() < greatest(v_due, coalesce(j.late_until, v_due)) then return false; end if;
  if j.late_until is null then
    update doc_draft_jobs set late_until = now() + make_interval(secs => dela_int_setting('documents.draft_job.late_seconds', 240)) where id = j.id;
  end if;
  perform dela_draft_job_close(j.id, false, 'timed_out', null, false);
  return true;
end $$;

-- The member clicked Generate (as in 0707). New, for a job that was reported as timed out:
--  1. a document saved for this request after all is the job's result, and Dela AI is not asked again;
--  2. until late_until the first writing may still end, so the job is taken up again as the same attempt ("working",
--     nothing is started, "created" false) and the page waits for it;
--  3. after late_until it starts again as the next attempt, as any failed job does.
create or replace function dela_draft_job_start(p_person uuid, p_side text, p_org uuid, p_request text, p_chat uuid, p_type text, p_title text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare j doc_draft_jobs; v_new boolean := false; v_secs int := dela_int_setting('documents.draft_job.timeout_seconds', 360); v_pb uuid;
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
    if j.status = 'failed' and j.reason = 'timed_out' then
      -- The document of this request, written by this member in the job's own Library
      select id into v_pb from playbooks where org_id = j.org_id and request_id = j.request_id and created_by = j.person_id;
      if v_pb is not null then
        perform dela_draft_job_close(j.id, true, '', jsonb_build_object('ok', true, 'id', v_pb, 'duplicate', true, 'written_as', j.doc_type), true);
        select * into j from doc_draft_jobs where id = j.id;
      elsif j.late_until is not null and now() < j.late_until then
        update doc_draft_jobs set status = 'working', reason = '', finished_at = null, seen_at = null, last_poll_at = now() where id = j.id returning * into j;
        perform dela_job_enqueue('draft_job_check', jsonb_build_object('job_id', j.id), j.late_until + interval '5 seconds', 'draftjob:' || j.id::text || ':' || j.attempt || ':late', p_person);
      end if;
    end if;
    if j.status = 'failed' then
      update doc_draft_jobs set status = 'working', reason = '', result = null, playbook_id = null, attempt = attempt + 1, started_at = now(), finished_at = null,
        last_poll_at = now(), seen_at = null, notified_at = null, late_until = null, side = p_side, org_id = p_org, chat_id = p_chat,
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

-- The job of one request of one member, or null: the api asks before it writes in the older way (the switch was
-- turned off while Dela AI wrote), so a writing that is still running is never written a second time.
create or replace function dela_draft_job_of(p_person uuid, p_request text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_draft_job_json(j, true) || jsonb_build_object('estimate_seconds', dela_draft_job_estimate())
  from doc_draft_jobs j where j.person_id = p_person and j.request_id = left(coalesce(p_request, ''), 80)
$$;

-- B8: the two numbers the page needs before any writing: the first wait it shows, and how many failed reads in a row
-- it accepts before it stops asking
create or replace function dela_draft_job_numbers() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('first_seconds', dela_draft_job_estimate(), 'poll_fails', greatest(1, dela_int_setting('documents.draft_job.poll_fails', 5)))
$$;

-- B6: finished writings older than documents.draft_job.keep_days are removed (counted from when the member saw the
-- result, or else from when it ended). A writing that is still running is never touched. Returns how many went.
create or replace function dela_draft_jobs_cleanup() returns int language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_days int := greatest(1, dela_int_setting('documents.draft_job.keep_days', 30)); n int;
begin
  delete from doc_draft_jobs where status <> 'working' and finished_at is not null
    and greatest(finished_at, coalesce(seen_at, finished_at)) < now() - make_interval(days => v_days);
  get diagnostics n = row_count;
  return n;
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_draft_job_close(uuid, boolean, text, jsonb, boolean)', 'dela_draft_job_expire(uuid)',
    'dela_draft_job_start(uuid, text, uuid, text, uuid, text, text)', 'dela_draft_job_of(uuid, text)', 'dela_draft_job_numbers()', 'dela_draft_jobs_cleanup()'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;

-- B2: the two switches of the wait. The guide "While Dela AI writes your SOP" shows with gen_progress and describes the
-- background writing, so gen_background may never reach more people than gen_progress. The admin area's switch change
-- answers with a plain reason, and nothing is changed.
create or replace function dela_switch_rank(p_state text) returns int language sql immutable set search_path = public, extensions, pg_temp as $$
  select case p_state when 'off' then 0 when 'staff' then 1 when 'list' then 2 when 'everyone' then 3 end
$$;

create or replace function dela_admin_set_switch(p_actor uuid, p_key text, p_state text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare s feature_switches; v_other text;
begin
  perform dela_require_staff(p_actor, '{}');
  select * into s from feature_switches where key = p_key for update;
  if s.key is null then return jsonb_build_object('ok', false, 'reason', 'unknown_switch'); end if;
  if p_state not in ('off', 'staff', 'list', 'everyone') then return jsonb_build_object('ok', false, 'reason', 'bad_state'); end if;
  if p_key = 'gen_background' then
    select state into v_other from feature_switches where key = 'gen_progress';
    if dela_switch_rank(p_state) > coalesce(dela_switch_rank(v_other), 0) then return jsonb_build_object('ok', false, 'reason', 'gen_progress_first', 'other', v_other); end if;
  elsif p_key = 'gen_progress' then
    select state into v_other from feature_switches where key = 'gen_background';
    if dela_switch_rank(p_state) < coalesce(dela_switch_rank(v_other), 0) then return jsonb_build_object('ok', false, 'reason', 'gen_background_first', 'other', v_other); end if;
  end if;
  update feature_switches set state = p_state, updated_by = p_actor, updated_at = now() where key = p_key;
  insert into decision_log (decision_id, status, approved_at, value, release_gate, note, recorded_by)
  values ('switch:' || p_key, 'C', now(), to_jsonb(p_state), s.gate, 'Switch changed from ' || s.state || ' to ' || p_state, p_actor);
  perform dela_audit('staff', p_actor, 'switch_changed', 'switch', p_key, jsonb_build_object('from', s.state, 'to', p_state));
  perform dela_emit('switch.changed', 'staff', p_actor, 'switch', p_key, jsonb_build_object('state', p_state));
  return jsonb_build_object('ok', true, 'state', p_state);
end $$;
revoke all on function dela_switch_rank(text) from public, anon, authenticated;
grant execute on function dela_switch_rank(text) to service_role;
