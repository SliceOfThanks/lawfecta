-- Step 143 fix 1 tests (migration 0765): the "ready" email has no document title; a writing that timed out is not
-- written a second time while the first may still end, and a document saved after all is found; the limit for saved
-- documents has its own words; the freelancer link; gen_background can never be wider than gen_progress; finished
-- writings are removed after the set days; a removed member takes their records along; the numbers for the page.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare
  att uuid; fl uuid; own uuid; org uuid; forg uuid; pb uuid; j uuid; r jsonb; n int; m text;
begin
  perform t_ok(dela_int_setting('documents.draft_job.late_seconds', 0) = 240 and dela_int_setting('documents.draft_job.keep_days', 0) = 30
    and dela_int_setting('documents.draft_job.poll_fails', 0) = 5, 'the three new numbers are settings');
  insert into people (bd_member_id, display_name, email) values (9143101, 'Cara Client', 'cara143@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9143102, 'Fred Freelancer', 'fred143@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9143103, 'Olga Owner', 'olga143@login.invalid') returning id into own;
  insert into staff_roles (person_id, role) values (own, 'owner');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_business', 'staff_grant');
  org := dela_side_org(att, 'attorney');
  forg := dela_side_org(fl, 'freelancer');

  -- ---------- A. The "ready" email has no title; the notification in the app keeps it ----------
  j := (dela_draft_job_start(att, 'attorney', org, 'f1', null, 'sop', 'Closing the Smith divorce')->'job'->>'id')::uuid;
  update doc_draft_jobs set last_poll_at = now() - interval '25 seconds' where id = j;
  r := dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true, 'written_as', 'sop'), false);
  perform t_ok(r->>'email_id' is not null, 'a member who has left gets the email: ' || r::text);
  perform t_ok((select count(*) from notifications where person_id = att and channel = 'in_app' and title = 'Your SOP is ready' and body like '"Closing the Smith divorce" is written%') = 1,
    'the notification inside Dela AI names the document');
  select body into m from notifications where id = (r->>'email_id')::uuid;
  perform t_ok(m = 'Your SOP is written and saved in your Library. Open Dela AI to read it and make your changes.', 'the email says it is ready, with no title: ' || coalesce(m, 'null'));
  perform t_ok(not exists (select 1 from notifications where person_id = att and channel = 'email' and (title ilike '%Smith%' or body ilike '%Smith%' or link ilike '%Smith%')),
    'no email of this writing carries the document''s title');
  perform t_ok((select count(*) from notifications where person_id = att) = 2 and (select count(*) from jobs where kind = 'send_email' and payload->>'notification_id' = r->>'email_id') = 1,
    'one notification and one email, and the email is queued once');
  -- Here, not away: no email at all
  j := (dela_draft_job_start(att, 'attorney', org, 'f2', null, 'policy', 'Jones retainer policy')->'job'->>'id')::uuid;
  r := dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true, 'written_as', 'policy'), false);
  perform t_ok(r->>'email_id' is null and (select count(*) from notifications where person_id = att and title = 'Your policy is ready') = 1, 'a member who is here gets the notification only');
  -- A failed writing: no title in the app or by email
  j := (dela_draft_job_start(att, 'attorney', org, 'f3', null, 'sop', 'Closing the Smith divorce')->'job'->>'id')::uuid;
  update doc_draft_jobs set last_poll_at = now() - interval '25 seconds' where id = j;
  r := dela_draft_job_finish(j, 1, false, 'ai_failed', jsonb_build_object('ok', false, 'reason', 'ai_failed'), false);
  perform t_ok(r->>'email_id' is not null and (select count(*) from notifications where person_id = att and title = 'Your SOP could not be written'
    and body = 'Nothing was saved. Open the chat and click the Generate button again.' and link = '/dela?tab=delegate') = 2, 'a failed writing is told in the app and by email, with no title');

  -- ---------- B5. The plan's limit for saved documents has its own words ----------
  j := (dela_draft_job_start(att, 'attorney', org, 'f4', null, 'sop', 'One too many')->'job'->>'id')::uuid;
  update doc_draft_jobs set last_poll_at = now() - interval '25 seconds' where id = j;
  r := dela_draft_job_finish(j, 1, false, 'playbook_limit', jsonb_build_object('ok', false, 'reason', 'playbook_limit'), false);
  perform t_ok((select count(*) from notifications where person_id = att and link = '/dela?tab=subscription'
    and body = 'Your plan''s limit for saved documents is reached, so nothing was written. Archive or delete a document you no longer need, or open Settings, then Subscription, to see what your plan includes.') = 2,
    'at the limit the notice names the limit and points to Settings, Subscription, and does not say to click again');

  -- ---------- B7. The freelancer side: the link opens the agency's chat page ----------
  j := (dela_draft_job_start(fl, 'freelancer', forg, 'f5', null, 'sop', 'Agency intake')->'job'->>'id')::uuid;
  r := dela_draft_job_finish(j, 1, false, 'ai_failed', jsonb_build_object('ok', false, 'reason', 'ai_failed'), false);
  perform t_ok((select count(*) from notifications where person_id = fl and title = 'Your SOP could not be written' and link = '/dela?tab=ask' and side = 'freelancer') = 1,
    'a failed writing on the freelancer side links to /dela?tab=ask');

  -- ---------- B1. Timed out: the first writing may still end ----------
  r := dela_draft_job_start(att, 'attorney', org, 'f6', null, 'sop', 'Bill a matter');
  j := (r->'job'->>'id')::uuid;
  update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = j;
  perform t_ok(dela_draft_job_expire(j), 'past the timeout the job is closed');
  perform t_ok((select status = 'failed' and reason = 'timed_out' and late_until > now() + interval '230 seconds' and late_until < now() + interval '250 seconds' from doc_draft_jobs where id = j),
    'it is failed (timed_out), and the first writing has the set time to end');
  perform t_ok((select count(*) from notifications where person_id = att and channel = 'in_app'
    and body = 'Dela AI did not finish in time. Open the chat and click the Generate button again. If your SOP was written after all, it opens.') = 1, 'the timeout has its own words');
  n := (select count(*) from jobs where kind = 'draft_job_check' and payload->>'job_id' = j::text);
  -- The member clicks again inside that time: nothing is started, the same attempt is waited for
  r := dela_draft_job_start(att, 'attorney', org, 'f6', null, 'sop', 'Bill a matter');
  perform t_ok(not (r->>'created')::boolean and (r->>'attempt')::int = 1 and r->'job'->>'status' = 'working' and (select seen_at is null and finished_at is null and reason = '' from doc_draft_jobs where id = j),
    'a click while the first writing may still end starts nothing: the same attempt is working again: ' || r::text);
  perform t_ok((select count(*) from jobs where kind = 'draft_job_check' and payload->>'job_id' = j::text) = n + 1
    and exists (select 1 from jobs where kind = 'draft_job_check' and payload->>'job_id' = j::text and run_at > (select late_until from doc_draft_jobs where id = j)),
    'one more check is queued, for when that time has passed');
  perform t_ok(not dela_draft_job_expire(j), 'the check leaves it alone before that time has passed');
  perform dela_draft_jobs_list(att, 'attorney');
  perform t_ok((select status from doc_draft_jobs where id = j) = 'working', 'and so does the page''s own read');
  r := dela_draft_job_start(att, 'attorney', org, 'f6', null, 'sop', 'Bill a matter');
  perform t_ok(not (r->>'created')::boolean and (r->>'attempt')::int = 1, 'a third click changes nothing either');
  -- The first writing ends: its real result, as attempt 1
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Bill a matter', 'f6', att) returning id into pb;
  r := dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true, 'id', pb, 'written_as', 'sop'), false);
  perform t_ok(r->>'status' = 'ready' and (select playbook_id = pb and attempt = 1 from doc_draft_jobs where id = j), 'the first writing ends and is the result: ' || r::text);

  -- The time passes with no end: failed again
  j := (dela_draft_job_start(att, 'attorney', org, 'f7', null, 'sop', 'Archive a file')->'job'->>'id')::uuid;
  update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = j;
  perform t_ok(dela_draft_job_expire(j), 'timed out');
  perform dela_draft_job_start(att, 'attorney', org, 'f7', null, 'sop', 'Archive a file');
  update doc_draft_jobs set late_until = now() - interval '1 second' where id = j;
  perform t_ok(dela_draft_job_expire(j), 'after that time the check closes it again');
  perform t_ok((select status = 'failed' and reason = 'timed_out' and late_until < now() from doc_draft_jobs where id = j), 'it is failed again, and the time is not given twice');
  -- The document was saved after all (the worker ended without reporting): it is found, and Dela AI is not asked again
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Archive a file', 'f7', att) returning id into pb;
  r := dela_draft_job_start(att, 'attorney', org, 'f7', null, 'sop', 'Archive a file');
  perform t_ok(not (r->>'created')::boolean and (r->>'attempt')::int = 1 and r->'job'->>'status' = 'ready' and (r->'job'->>'playbook_id')::uuid = pb and (r->'job'->'result'->>'id')::uuid = pb
    and (r->'job'->'result'->>'ok')::boolean, 'a document already saved for the request is the result, and nothing is started: ' || r::text);
  -- Another member's document with the same request words is never taken
  j := (dela_draft_job_start(fl, 'freelancer', forg, 'f7', null, 'sop', 'Mine')->'job'->>'id')::uuid;
  update doc_draft_jobs set started_at = now() - interval '361 seconds' where id = j;
  perform dela_draft_job_expire(j);
  update doc_draft_jobs set late_until = now() - interval '1 second' where id = j;
  r := dela_draft_job_start(fl, 'freelancer', forg, 'f7', null, 'sop', 'Mine');
  perform t_ok((r->>'created')::boolean and (r->>'attempt')::int = 2 and r->'job'->>'status' = 'working' and r->'job'->>'playbook_id' is null
    and (select late_until is null from doc_draft_jobs where id = j), 'with no document of their own, and the time passed, the writing starts again as the next attempt: ' || r::text);
  -- A job that failed for another reason starts again at once, as before
  j := (dela_draft_job_start(att, 'attorney', org, 'f8', null, 'sop', 'Open a matter')->'job'->>'id')::uuid;
  perform dela_draft_job_finish(j, 1, false, 'ai_failed', null, true);
  r := dela_draft_job_start(att, 'attorney', org, 'f8', null, 'sop', 'Open a matter');
  perform t_ok((r->>'created')::boolean and (r->>'attempt')::int = 2, 'a writing that failed for another reason starts again at once');

  -- ---------- The job of one request, for the api ----------
  perform t_ok((dela_draft_job_of(att, 'f8')->>'id')::uuid = j and dela_draft_job_of(att, 'f8')->>'status' = 'working' and dela_draft_job_of(fl, 'f8') is null and dela_draft_job_of(att, 'none') is null,
    'the job of a request is read for its own member only');

  -- ---------- B2. gen_background is never wider than gen_progress ----------
  update feature_switches set state = 'off' where key in ('gen_progress', 'gen_background');
  r := dela_admin_set_switch(own, 'gen_background', 'staff');
  perform t_ok(r->>'reason' = 'gen_progress_first' and (select state from feature_switches where key = 'gen_background') = 'off', 'background writing cannot open before the status card: ' || r::text);
  perform t_ok((dela_admin_set_switch(own, 'gen_progress', 'list')->>'ok')::boolean and (dela_admin_set_switch(own, 'gen_background', 'list')->>'ok')::boolean, 'the status card first, then background writing, to the same group');
  perform t_ok(dela_admin_set_switch(own, 'gen_background', 'everyone')->>'reason' = 'gen_progress_first', 'not to more people than the status card');
  r := dela_admin_set_switch(own, 'gen_progress', 'staff');
  perform t_ok(r->>'reason' = 'gen_background_first' and (select state from feature_switches where key = 'gen_progress') = 'list', 'the status card cannot be narrowed below background writing: ' || r::text);
  perform t_ok(dela_admin_set_switch(own, 'gen_progress', 'off')->>'reason' = 'gen_background_first', 'nor turned off');
  perform t_ok((dela_admin_set_switch(own, 'gen_background', 'staff')->>'ok')::boolean and (dela_admin_set_switch(own, 'gen_progress', 'staff')->>'ok')::boolean
    and (dela_admin_set_switch(own, 'gen_progress', 'everyone')->>'ok')::boolean and (dela_admin_set_switch(own, 'gen_background', 'everyone')->>'ok')::boolean
    and (dela_admin_set_switch(own, 'gen_background', 'off')->>'ok')::boolean and (dela_admin_set_switch(own, 'gen_progress', 'off')->>'ok')::boolean, 'every change in the right order goes through');
  perform t_ok((dela_admin_set_switch(own, 'trials', 'staff')->>'ok')::boolean and dela_admin_set_switch(own, 'no_such', 'off')->>'reason' = 'unknown_switch'
    and dela_admin_set_switch(own, 'trials', 'sometimes')->>'reason' = 'bad_state', 'other switches change as before');

  -- ---------- B8. The numbers for the page ----------
  delete from doc_draft_jobs where status = 'ready';
  r := dela_draft_job_numbers();
  perform t_ok((r->>'first_seconds')::int = 90 and (r->>'poll_fails')::int = 5, 'the first wait and the failed reads come from settings: ' || r::text);
  update settings set value = '120' where key = 'documents.draft_job.estimate_seconds';
  update settings set value = '0' where key = 'documents.draft_job.poll_fails';
  r := dela_draft_job_numbers();
  perform t_ok((r->>'first_seconds')::int = 120 and (r->>'poll_fails')::int = 1, 'a changed setting is read, and the page always accepts at least one failed read: ' || r::text);

  -- ---------- B6. Finished writings are removed after the set days ----------
  delete from doc_draft_jobs;
  perform dela_draft_job_start(att, 'attorney', org, 'k1', null, 'sop', 'Running');
  j := (dela_draft_job_start(att, 'attorney', org, 'k2', null, 'sop', 'Old and seen')->'job'->>'id')::uuid;
  perform dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true), true);
  update doc_draft_jobs set finished_at = now() - interval '31 days', seen_at = now() - interval '31 days' where id = j;
  j := (dela_draft_job_start(att, 'attorney', org, 'k3', null, 'sop', 'Old, seen lately')->'job'->>'id')::uuid;
  perform dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true), true);
  update doc_draft_jobs set finished_at = now() - interval '40 days', seen_at = now() - interval '2 days' where id = j;
  j := (dela_draft_job_start(att, 'attorney', org, 'k4', null, 'sop', 'Old, never seen')->'job'->>'id')::uuid;
  perform dela_draft_job_finish(j, 1, false, 'ai_failed', null, false);
  update doc_draft_jobs set finished_at = now() - interval '31 days' where id = j;
  j := (dela_draft_job_start(att, 'attorney', org, 'k5', null, 'sop', 'New')->'job'->>'id')::uuid;
  perform dela_draft_job_finish(j, 1, true, '', jsonb_build_object('ok', true), false);
  update doc_draft_jobs set started_at = now() - interval '90 days' where request_id = 'k1';
  n := dela_draft_jobs_cleanup();
  perform t_ok(n = 2 and (select array_agg(request_id order by request_id) from doc_draft_jobs where person_id = att) = array['k1', 'k3', 'k5'],
    'finished writings older than the set days are removed; one that is running, seen lately or new stays: ' || n);
  perform t_ok(dela_draft_jobs_cleanup() = 0, 'a second run removes nothing more');
  update settings set value = '1' where key = 'documents.draft_job.keep_days';
  n := dela_draft_jobs_cleanup();
  perform t_ok(n = 1 and not exists (select 1 from doc_draft_jobs where request_id = 'k3'), 'the days are read from the setting: ' || n);
  -- A member or a firm that is removed takes its records along
  perform t_ok((select count(*) from pg_constraint where conrelid = 'doc_draft_jobs'::regclass and contype = 'f' and confdeltype = 'c') = 2, 'both links of the table delete with the member or the firm');
end $$;
rollback;
select 'draft jobs fix 1 tests passed' as result;
