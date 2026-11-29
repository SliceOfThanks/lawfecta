-- Step 98 tests: Team alerts open the right admin page, the To do list, the daily list of what waits, reminders after
-- the target working days, and the daily summary turned off in notifications or by email. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

do $$
declare
  own uuid; rev uuid; fin uuid; fl uuid; att uuid; li uuid; lic uuid; ag uuid; r jsonb; w jsonb; n int; d date := (now() at time zone dela_tz())::date;
begin
  insert into people (bd_member_id, display_name, email) values (9801, 'Olive Owner', 'olive@login.invalid') returning id into own;
  insert into people (bd_member_id, display_name, email) values (9802, 'Rex Reviewer', 'rex@login.invalid') returning id into rev;
  insert into people (bd_member_id, display_name, email) values (9803, 'Fin Finance', 'fin@login.invalid') returning id into fin;
  insert into people (bd_member_id, display_name, email) values (9804, 'Lia Linked', 'lia@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9805, 'Abe Attorney', 'abe@login.invalid') returning id into att;
  insert into staff_roles (person_id, role) values (own, 'owner'), (rev, 'reviewer'), (fin, 'finance');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  update feature_switches set state = 'everyone' where key in ('profiles', 'attorney_verification', 'freelancer_verification');

  -- ---------- 1. A new LinkedIn check: a notice with a link to the item, for owners and reviewers, no email ----------
  perform dela_profile_save(fl, jsonb_build_object('side', 'freelancer', 'body', '{"first_name":"Lia"}'::jsonb, 'missing', '[]'::jsonb, 'version', 0));
  r := dela_linkedin_submit(fl, 'https://www.linkedin.com/in/lia-linked');
  li := (select id from linkedin_checks where person_id = fl and status = 'pending');
  perform t_ok(li is not null, 'the LinkedIn check is waiting');
  perform t_ok((select link from notifications where person_id = own and channel = 'in_app' and dedupe_key like 'lisub:%') = '/dela-admin?tab=verify&item=' || li,
    'the owner''s notice opens the Verification page at this check');
  perform t_ok(exists (select 1 from notifications where person_id = rev and channel = 'in_app' and dedupe_key like 'lisub:%'), 'a reviewer, who may do the check, gets the notice too');
  perform t_ok(not exists (select 1 from notifications where person_id = fin and dedupe_key like 'lisub:%'), 'finance staff do not get check notices');
  perform t_ok(not exists (select 1 from notifications where person_id = own and channel = 'email' and dedupe_key like 'lisub:%'), 'a single new check sends no email (the daily list does)');
  perform t_ok(dela_alert_link('payments', 'double:' || gen_random_uuid()) like '/dela-admin?tab=pay&item=%', 'payment alerts open the Payments page');
  perform t_ok(dela_alert_link('release', 'release-lock:12345') = '/dela-admin?tab=control', 'an alert without an item id opens the page only');
  perform t_ok(dela_alert_link('something_new', 'x:y') = '/dela-admin?tab=todo', 'an unknown kind opens To do');

  -- ---------- 2. A license check and an agency check ----------
  insert into licenses (person_id, request_id, bar_key, country, region, bar_number, name_on_record, method, status, created_at)
    values (att, 't98-lic', 'TX:98000001', 'US', 'TX', '98-000001', 'Abe Attorney', 'video', 'pending', now() - interval '10 days') returning id into lic;
  insert into organizations (kind, name, owner_person_id, business_name, business_state) values ('agency', 'Ace Agency', fl, 'Ace Agency LLC', 'CA') returning id into ag;
  insert into audit_log (actor_type, action, object_type, object_id) values ('member', 'agency_business_saved', 'organization', ag::text);

  -- ---------- 3. The To do list ----------
  r := dela_admin_todo(rev);
  perform t_ok((r->>'ok')::boolean and not (r->>'owner')::boolean and r->'summary' = 'null'::jsonb, 'a reviewer sees the list but not the owner''s summary');
  select x into w from jsonb_array_elements(r->'waiting') x where x->>'id' = li::text;
  perform t_ok(w->>'kind' = 'linkedin' and w->>'tab' = 'verify' and (w->>'days')::int = 0 and not (w->>'overdue')::boolean, 'the new LinkedIn check is on the list, not overdue: ' || coalesce(w::text, 'missing'));
  select x into w from jsonb_array_elements(r->'waiting') x where x->>'id' = lic::text;
  perform t_ok(w->>'kind' = 'license' and (w->>'days')::int >= 6 and (w->>'overdue')::boolean, 'a license waiting 10 days is overdue: ' || coalesce(w::text, 'missing'));
  select x into w from jsonb_array_elements(r->'waiting') x where x->>'id' = ag::text;
  perform t_ok(w->>'kind' = 'agency' and w->>'tab' = 'agencies' and w->>'detail' = 'Ace Agency LLC, CA', 'the agency check is on the list');
  begin
    perform dela_admin_todo(fin);
    perform t_ok(false, 'finance staff may not open the To do list');
  exception when others then
    perform t_ok(sqlerrm = 'forbidden', 'finance staff are refused: ' || sqlerrm);
  end;
  begin
    perform dela_admin_todo(fl);
    perform t_ok(false, 'a member may not open the To do list');
  exception when others then
    perform t_ok(sqlerrm = 'forbidden', 'a member is refused');
  end;
  -- "Ask for a change" takes the agency off the list until the owner saves again
  perform dela_admin_agency_check(own, ag, false, 'The state does not match');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_admin_todo(own)->'waiting') x where x->>'id' = ag::text), 'after Ask for a change the agency waits on its owner, not the Team');
  -- (one transaction has one clock, so the later save is dated a minute on)
  insert into audit_log (at, actor_type, action, object_type, object_id) values (now() + interval '1 minute', 'member', 'agency_business_saved', 'organization', ag::text);
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_admin_todo(own)->'waiting') x where x->>'id' = ag::text), 'a new save puts it back on the list');

  -- ---------- 4. Working days ----------
  perform t_ok(dela_business_days('2026-11-27 12:00+00', '2026-11-30 20:00+00') = 1, 'Friday to Monday is one working day');
  perform t_ok(dela_business_days(now(), now()) = 0, 'the same day is no working days');

  -- ---------- 5. The daily summary: kept, sent as each owner chose, the list of what waits, reminders ----------
  begin
    perform dela_admin_summary_prefs(rev, false, false);
    perform t_ok(false, 'a reviewer may not set the summary choices');
  exception when others then
    perform t_ok(sqlerrm = 'forbidden', 'only an owner sets the summary choices: ' || sqlerrm);
  end;
end $$;

do $$
declare own uuid := (select id from people where bd_member_id = 9801); rev uuid := (select id from people where bd_member_id = 9802);
  lic uuid := (select l.id from licenses l join people p on p.id = l.person_id where p.bd_member_id = 9805); r jsonb; d date := (now() at time zone dela_tz())::date;
begin
  r := dela_admin_summary_prefs(own, false, true);
  perform t_ok((r->>'ok')::boolean and not (r->>'summary_in_app')::boolean and (r->>'summary_email')::boolean, 'the owner turns the summary off in notifications');
  perform t_ok(not (dela_admin_todo(own)->'prefs'->>'summary_in_app')::boolean, 'the choice is saved');
  delete from notifications where dedupe_key like 'daily:%' or dedupe_key like 'waiting:%' or dedupe_key like 'remind:%';
  r := dela_daily_summary();
  perform t_ok((r->>'ok')::boolean and (r->>'waiting')::int >= 3, 'the summary counts what waits: ' || r::text);
  perform t_ok(not exists (select 1 from notifications where person_id = own and kind = 'daily_summary' and channel = 'in_app'), 'no summary in notifications for this owner');
  perform t_ok((select link from notifications where person_id = own and kind = 'daily_summary' and channel = 'email') = '/dela-admin?tab=todo', 'the summary email still goes, with a link to To do');
  perform t_ok((dela_admin_todo(own)->'summary'->>'day')::date = d and dela_admin_todo(own)->'summary'->>'body' like '%waiting on the Lawfecta Team%', 'the summary is kept for the To do page');
  perform t_ok(exists (select 1 from notifications where person_id = rev and dedupe_key = 'waiting:' || d || ':' || rev || ':email'), 'a reviewer gets the daily email of what waits');
  perform t_ok(not exists (select 1 from notifications where dedupe_key like 'waiting:%' and channel = 'in_app'), 'that list is email only');
  perform t_ok((select body from notifications where person_id = own and dedupe_key like 'waiting:%') like '%License check: Abe Attorney (member 9805), waiting%(over the target)%', 'the email names each check');
  perform t_ok((select link from notifications where person_id = own and channel = 'in_app' and dedupe_key = 'remind:license:' || lic || ':' || own || ':in_app') = '/dela-admin?tab=verify&item=' || lic,
    'an overdue check sends a reminder that opens it');
  perform t_ok(not exists (select 1 from notifications where dedupe_key like 'remind:linkedin:%'), 'a check within the target sends no reminder');
  perform dela_daily_summary();
  perform t_ok((select count(*) from notifications where dedupe_key like 'remind:license:' || lic || ':' || own || ':%') = 2, 'running twice sends the reminder once (notice and email)');

  -- Both off: nothing, unless a safety reminder is due
  perform dela_admin_summary_prefs(own, false, false);
  delete from notifications where dedupe_key like 'daily:%';
  perform dela_daily_summary();
  perform t_ok(not exists (select 1 from notifications where person_id = own and kind = 'daily_summary'), 'with both off, no summary arrives');
  update settings set value = to_jsonb(to_char(d, 'YYYY-MM-DD')) where key = 'reminders.next_restore_test';
  delete from notifications where dedupe_key like 'daily:%';
  perform dela_daily_summary();
  perform t_ok((select count(*) from notifications where person_id = own and kind = 'daily_summary' and essential) = 2, 'a due restore drill reminder arrives anyway, in notifications and by email');
  begin
    delete from team_summaries where day = d;
    perform t_ok(false, 'kept summaries cannot be deleted');
  exception when others then
    perform t_ok(sqlerrm like '%append-only%', 'kept summaries are append-only');
  end;

  -- Clean up for the other tests
  -- (the sample checks would show in the queues the browser suites count)
  update licenses set status = 'withdrawn' where person_id = (select id from people where bd_member_id = 9805);
  update linkedin_checks set status = 'withdrawn' where person_id = (select id from people where bd_member_id = 9804);
  update organizations set kind = 'freelancer_personal' where kind = 'agency' and business_name = 'Ace Agency LLC';
  update feature_switches set state = 'off' where key in ('profiles', 'attorney_verification', 'freelancer_verification');
  update staff_roles set revoked_at = now() where person_id in (own, rev, (select id from people where bd_member_id = 9803));
end $$;

select 'team to do tests passed';
