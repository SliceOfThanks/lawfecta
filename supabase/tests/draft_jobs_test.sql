-- Step 143 release 2 tests: Dela AI writes a document in the background (migration 0707).
-- The switch starts off and the numbers are settings; one job per member and request; only a failed job starts again;
-- finishing (ready, failed, in the browser's own wait); telling the member once, with the email only when they have
-- left; the timeout; the list (own jobs, own side, not seen, newest 5); seen; another member; the estimate.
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
  att uuid; att2 uuid; org uuid; org2 uuid; pb uuid; j uuid; j2 uuid; j3 uuid; r jsonb; n int; i int;
begin
  perform t_ok((select state from feature_switches where key = 'gen_background') = 'off', 'the migration creates the switch off');
  perform t_ok(dela_int_setting('documents.draft_job.wait_seconds', 0) = 3 and dela_int_setting('documents.draft_job.timeout_seconds', 0) = 360
    and dela_int_setting('documents.draft_job.away_seconds', 0) = 20 and dela_int_setting('documents.draft_job.estimate_seconds', 0) = 60, 'the four numbers are settings');
  perform t_ok((select relrowsecurity from pg_class where relname = 'doc_draft_jobs') and not exists (select 1 from pg_policies where tablename = 'doc_draft_jobs'),
    'the table has row level security and no policy: only the api reaches it');
  insert into people (bd_member_id, display_name, email) values (9143001, 'Bea Background', 'bea143@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9143002, 'Otto Other', 'otto143@login.invalid') returning id into att2;
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(att2, 'attorney', 'att_plus', 'staff_grant');
  org := dela_side_org(att, 'attorney');
  org2 := dela_side_org(att2, 'attorney');
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Close a matter', 't143-1', att) returning id into pb;

  -- ---------- 1. Starting ----------
  perform t_ok(dela_draft_job_start(att, 'attorney', org, '', null, 'sop', 'x')->>'reason' = 'bad_request' and dela_draft_job_start(att, 'staff', org, 'r', null, 'sop', 'x')->>'reason' = 'bad_request',
    'a request and a side are needed');
  perform t_ok(dela_draft_job_estimate() = 60, 'with no finished writing the wait shown is the setting');
  r := dela_draft_job_start(att, 'attorney', org, 'r1', null, 'sop', 'Close a matter');
  j := (r->'job'->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and (r->>'created')::boolean and (r->>'attempt')::int = 1 and r->'job'->>'status' = 'working' and (r->'job'->>'estimate_seconds')::int = 60, 'a new job is working: ' || r::text);
  perform t_ok((select count(*) from jobs where kind = 'draft_job_check' and payload->>'job_id' = j::text and run_at > now() + interval '360 seconds') = 1, 'a check is queued for after the timeout');
  r := dela_draft_job_start(att, 'attorney', org, 'r1', null, 'sop', 'Close a matter');
  perform t_ok(not (r->>'created')::boolean and (r->'job'->>'id')::uuid = j and (select count(*) from doc_draft_jobs where person_id = att) = 1, 'the same request again is the same job, and nothing is started');
  perform t_ok((dela_draft_job_start(att2, 'attorney', org2, 'r1', null, 'sop', 'Mine')->'job'->>'id')::uuid <> j, 'another member''s request with the same words is their own job');

  -- ---------- 2. The list ----------
  r := dela_draft_jobs_list(att, 'attorney');
  perform t_ok(jsonb_array_length(r->'jobs') = 1 and r->'jobs'->0->>'status' = 'working' and r->'jobs'->0->'result' = 'null'::jsonb and (r->>'estimate_seconds')::int = 60, 'the member sees the working job: ' || r::text);
  perform t_ok(jsonb_array_length(dela_draft_jobs_list(att, 'freelancer')->'jobs') = 0, 'not on the other side');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_draft_jobs_list(att2, 'attorney')->'jobs') x where (x->>'id')::uuid = j), 'and another member never sees it');

  -- ---------- 3. Ready, with the member still here: one notification, no email ----------
  perform t_ok(dela_draft_job_finish(j, 2, true, '', jsonb_build_object('ok', true, 'id', pb), false)->>'reason' = 'stale', 'only the attempt that is running may finish the job');
  r := dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true, 'id', pb, 'written_as', 'sop', 'questions', '[]'::jsonb), false);
  perform t_ok((r->>'ok')::boolean and r->>'status' = 'ready' and (r->>'notified')::boolean and r->>'email_id' is null, 'finished and told in the app only: ' || r::text);
  perform t_ok((select count(*) from notifications where person_id = att and channel = 'in_app' and title = 'Your SOP is ready' and link = '/dela?tab=library&pb=' || pb::text and body like '"Close a matter"%') = 1,
    'the notification names the document and opens it in the Library');
  perform t_ok(not exists (select 1 from notifications where person_id = att and channel = 'email'), 'no email while the member''s browser is still asking');
  perform t_ok(dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true, 'id', pb), false)->>'reason' = 'stale' and (select count(*) from notifications where person_id = att) = 1, 'finishing twice changes nothing and tells nobody again');
  r := dela_draft_jobs_list(att, 'attorney');
  perform t_ok(r->'jobs'->0->>'status' = 'ready' and (r->'jobs'->0->>'playbook_id')::uuid = pb and (r->'jobs'->0->'result'->>'id')::uuid = pb and r->'jobs'->0->>'title' = 'Close a matter', 'the list gives the result: ' || r::text);

  -- ---------- 4. Seen ----------
  perform t_ok(dela_draft_job_seen(att2, j)->>'reason' = 'not_found' and dela_draft_job_seen(att, gen_random_uuid())->>'reason' = 'not_found', 'another member''s job answers as a missing one does');
  perform t_ok(jsonb_array_length(dela_draft_jobs_list(att, 'attorney')->'jobs') = 1, 'and it is still unseen for its owner');
  perform t_ok((dela_draft_job_seen(att, j)->>'ok')::boolean and (dela_draft_job_seen(att, j)->>'ok')::boolean and jsonb_array_length(dela_draft_jobs_list(att, 'attorney')->'jobs') = 0, 'seen hides it; twice is the same');
  r := dela_draft_job_start(att, 'attorney', org, 'r1', null, 'sop', 'Close a matter');
  perform t_ok(not (r->>'created')::boolean and r->'job'->>'status' = 'ready' and (r->'job'->'result'->>'id')::uuid = pb, 'a ready job is never written again');

  -- ---------- 5. Ready, with the member gone: the notification and one email ----------
  j2 := (dela_draft_job_start(att, 'attorney', org, 'r2', null, 'policy', 'Remote work')->'job'->>'id')::uuid;
  update doc_draft_jobs set last_poll_at = now() - interval '21 seconds' where id = j2;
  r := dela_draft_job_finish(j2, 1, true, '', jsonb_build_object('ok', true, 'id', pb, 'written_as', 'policy'), false);
  perform t_ok(r->>'email_id' is not null and (select count(*) from notifications where person_id = att and title = 'Your policy is ready') = 2
    and (select count(*) from notifications where person_id = att and title = 'Your policy is ready' and channel = 'email') = 1, 'away for longer than the setting: the notification and one email: ' || r::text);
  perform t_ok((select count(*) from jobs where kind = 'send_email' and payload->>'notification_id' = r->>'email_id') = 1, 'the email goes through the mail queue');

  -- ---------- 6. In the browser's own wait: seen at once, nobody is told ----------
  j3 := (dela_draft_job_start(att, 'attorney', org, 'r3', null, 'sop', '')->'job'->>'id')::uuid;
  n := (select count(*) from notifications where person_id = att);
  r := dela_draft_job_finish(j3, 1, false, 'name_needed', jsonb_build_object('ok', false, 'reason', 'name_needed'), true);
  perform t_ok(r->>'status' = 'failed' and not (r->>'notified')::boolean and (select seen_at is not null and reason = 'name_needed' and notified_at is null from doc_draft_jobs where id = j3)
    and (select count(*) from notifications where person_id = att) = n, 'a refusal the browser shows itself is failed and seen, with no notification');
  -- A failed job starts again with the same request, as its next attempt
  r := dela_draft_job_start(att, 'attorney', org, 'r3', null, 'sop', 'Open a matter');
  perform t_ok((r->>'created')::boolean and (r->>'attempt')::int = 2 and r->'job'->>'status' = 'working' and r->'job'->>'title' = 'Open a matter' and (select seen_at is null from doc_draft_jobs where id = j3), 'only a failed job starts again: ' || r::text);
  perform t_ok(dela_draft_job_finish(j3, 1, true, '', jsonb_build_object('ok', true, 'id', pb), false)->>'reason' = 'stale', 'the earlier attempt cannot finish the new one');

  -- ---------- 7. Failed in the background ----------
  r := dela_draft_job_finish(j3, 2, false, 'ai_failed', jsonb_build_object('ok', false, 'reason', 'ai_failed'), false);
  perform t_ok(r->>'status' = 'failed' and (select count(*) from notifications where person_id = att and title = 'Your SOP could not be written' and link = '/dela?tab=delegate'
    and body = 'Nothing was saved. Open the chat and click the Generate button again.') = 1, 'a failed writing is told, with a link to the chat');
  r := dela_draft_jobs_list(att, 'attorney');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'jobs') x where (x->>'id')::uuid = j3 and x->>'status' = 'failed' and x->>'reason' = 'ai_failed' and x->'result' = 'null'::jsonb),
    'the list gives the reason and no result: ' || r::text);

  -- ---------- 8. The timeout ----------
  r := dela_draft_job_start(att, 'attorney', org, 'r4', null, 'workflow', 'Bill a matter');
  j := (r->'job'->>'id')::uuid;
  perform t_ok(not dela_draft_job_expire(j), 'a job inside the timeout is left alone');
  update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = j;
  r := dela_draft_jobs_list(att, 'attorney');
  perform t_ok((select status = 'failed' and reason = 'timed_out' and finished_at is not null from doc_draft_jobs where id = j)
    and exists (select 1 from jsonb_array_elements(r->'jobs') x where (x->>'id')::uuid = j and x->>'status' = 'failed' and x->>'reason' = 'timed_out'), 'past the timeout it reads, and is stored, as failed (timed_out)');
  perform t_ok((select count(*) from notifications where person_id = att and title = 'Your document could not be written' and channel = 'in_app') = 1
    and not exists (select 1 from notifications where person_id = att and title = 'Your document could not be written' and channel = 'email'), 'the member, who is here, is told in the app');
  -- The writing ends after all: the real result is shown, and the member is not told a second time
  n := (select count(*) from notifications where person_id = att);
  r := dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true, 'id', pb, 'written_as', 'workflow'), false);
  perform t_ok(r->>'status' = 'ready' and not (r->>'notified')::boolean and (select count(*) from notifications where person_id = att) = n and (select seen_at is null from doc_draft_jobs where id = j),
    'a writing that ends after the timeout shows its real result, with no second notification');
  -- The queued check does the same for a member who has left: the email too
  j := (dela_draft_job_start(att, 'attorney', org, 'r5', null, 'sop', 'Archive a file')->'job'->>'id')::uuid;
  update doc_draft_jobs set started_at = now() - interval '400 seconds', last_poll_at = now() - interval '400 seconds' where id = j;
  perform t_ok(dela_draft_job_expire(j) and not dela_draft_job_expire(j), 'the check after the timeout closes the job once');
  perform t_ok((select count(*) from notifications where person_id = att and dedupe_key like 'draftjob:' || j::text || ':1:%') = 2,
    'the check after the timeout reports it once, in the app and by email');

  -- ---------- 9. Newest five ----------
  for i in 1..6 loop
    perform dela_draft_job_start(att2, 'attorney', org2, 'many' || i, null, 'sop', 'Doc ' || i);
    update doc_draft_jobs set started_at = now() - make_interval(secs => 100 - i) where person_id = att2 and request_id = 'many' || i;
  end loop;
  r := dela_draft_jobs_list(att2, 'attorney');
  perform t_ok(jsonb_array_length(r->'jobs') = 5 and r->'jobs'->0->>'title' = 'Mine' and r->'jobs'->1->>'title' = 'Doc 6' and r->'jobs'->4->>'title' = 'Doc 3', 'at most five, newest first: ' || r::text);
  perform t_ok((select count(*) from doc_draft_jobs where person_id = att2 and status = 'working' and last_poll_at = now()) = 7, 'asking for the list is the sign that the member is here');

  -- ---------- 10. The estimate ----------
  delete from doc_draft_jobs where status = 'ready';
  update doc_draft_jobs set status = 'ready', finished_at = started_at + interval '40 seconds' where person_id = att2 and request_id in ('many1', 'many2');
  perform t_ok(dela_draft_job_estimate() = 60, 'two finished writings are not enough: still the setting');
  update doc_draft_jobs set status = 'ready', finished_at = started_at + interval '52 seconds' where person_id = att2 and request_id = 'many3';
  perform t_ok(dela_draft_job_estimate() = 40, 'with three, the middle value (40, 40, 52)');
  update doc_draft_jobs set status = 'ready', finished_at = started_at + interval '93 seconds' where person_id = att2 and request_id in ('many4', 'many5');
  perform t_ok(dela_draft_job_estimate() = 50, 'rounded to 5 seconds (the middle of 40, 40, 52, 93, 93 is 52)');
  update doc_draft_jobs set status = 'ready', finished_at = started_at + interval '1 second' where person_id = att2 and request_id = 'many6';
  update doc_draft_jobs set finished_at = started_at + interval '1 second' where person_id = att2 and status = 'ready';
  perform t_ok(dela_draft_job_estimate() = 5, 'never less than 5 seconds');
  update settings set value = '75' where key = 'documents.draft_job.estimate_seconds';
  delete from doc_draft_jobs where status = 'ready';
  perform t_ok(dela_draft_job_estimate() = 75, 'and the setting is read, not a number in the code');
end $$;
rollback;
select 'draft jobs tests passed' as result;
