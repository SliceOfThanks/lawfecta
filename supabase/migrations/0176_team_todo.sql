-- Step 98 (Stacey's notes of 2026-11-28, docs/briefs/step-98-notice-links-team-checks-summaries.md).
-- 1. Team alerts carry a link to the admin page that holds the item, and reach the staff who may act on it.
-- 2. The "To do" list: every check waiting on the Lawfecta Team, with how long it has waited.
-- 3. One email a day listing what is waiting, and a reminder when a check has waited the target working days.
-- 4. The daily summary can be turned off in notifications and by email, per owner, and is kept for the To do page.
-- Additive only: two new columns with defaults, one new table, replaced functions with the same signatures.

-- ---------- Preferences: the daily summary in notifications and by email (default on, so nothing changes) ----------
alter table member_prefs add column if not exists summary_in_app boolean not null default true;
alter table member_prefs add column if not exists summary_email boolean not null default true;

-- Every daily summary, kept so it can be read on the To do page even when its notice is off. Append-only.
create table if not exists team_summaries (
  day date primary key,
  body text not null,
  created_at timestamptz not null default now()
);
alter table team_summaries enable row level security;
create or replace function dela_team_summaries_append_only() returns trigger language plpgsql as $$
begin raise exception 'team_summaries is append-only'; end $$;
drop trigger if exists team_summaries_append_only on team_summaries;
create trigger team_summaries_append_only before update or delete on team_summaries for each row execute function dela_team_summaries_append_only();

-- ---------- Where a Team alert opens ----------
-- The admin page for each kind of alert. An unknown kind opens the To do page.
create or replace function dela_alert_tab(p_kind text) returns text language sql immutable as $$
  select case p_kind
    when 'verification' then 'verify' when 'agency' then 'agencies' when 'disputes' then 'disputes' when 'payments' then 'pay'
    when 'reviews' then 'reviews' when 'conduct' then 'reviews' when 'report' then 'meet' when 'meetings' then 'meet'
    when 'milestones' then 'gigs' when 'security' then 'security' when 'release' then 'control' when 'live_health' then 'control'
    when 'health' then 'jobs' when 'daily_summary' then 'todo' else 'todo' end
$$;

-- The item an alert is about: the id in its key ("lisub:<id>", "licadd:<id>", "agencycheck:<id>", "remind:<kind>:<id>")
create or replace function dela_alert_link(p_kind text, p_key text) returns text language plpgsql immutable as $$
declare v_id text := case when split_part(p_key, ':', 1) = 'remind' then split_part(p_key, ':', 3) else split_part(p_key, ':', 2) end;
begin
  if v_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_id := ''; end if;
  return '/dela-admin?tab=' || dela_alert_tab(p_kind) || case when v_id <> '' then '&item=' || v_id else '' end;
end $$;

-- A check alert for one new item is a notice only: the Team gets one email a day listing everything that waits
create or replace function dela_alert_quiet(p_key text) returns boolean language sql immutable as $$
  select split_part(p_key, ':', 1) in ('lisub', 'licadd', 'agencycheck')
$$;

-- Who gets an alert: owners always; for checks also the reviewers and support, who may do them
create or replace function dela_alert_people(p_kind text) returns setof uuid language sql stable as $$
  select distinct person_id from staff_roles where revoked_at is null
    and (role = 'owner' or (p_kind in ('verification', 'agency') and role in ('reviewer', 'support')))
$$;

-- Replaces 0010: the same alert, now with a link, sent to the people who may act, and quiet email for single checks
create or replace function dela_alert(p_kind text, p_title text, p_body text, p_key text) returns void language plpgsql as $$
declare o uuid; v_to text := dela_setting_text('alerts.sms_to', '');
begin
  for o in select * from dela_alert_people(p_kind) loop
    perform dela_notify(jsonb_build_object('person_id', o, 'kind', p_kind, 'essential', true, 'email', not dela_alert_quiet(p_key),
      'title', p_title, 'body', p_body, 'link', dela_alert_link(p_kind, p_key), 'dedupe_key', p_key || ':' || o));
  end loop;
  if dela_setting_text('alerts.sms', 'false') = 'true' and v_to <> '' and not dela_alert_quiet(p_key) then
    perform dela_job_enqueue('send_sms', jsonb_build_object('to', v_to,
      'text', left('DELA ' || dela_setting_text('environment', 'staging') || ': ' || p_title || '. ' || p_body, 320)), now(), 'sms:' || p_key);
  end if;
end $$;

-- Replaces 0170: a notice can be email only ('in_app' false), for the daily list of what waits
create or replace function dela_notify(p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_in uuid; v_mail uuid; v_person uuid := (p->>'person_id')::uuid; v_key text := p->>'dedupe_key';
begin
  if v_person is null or coalesce(v_key, '') = '' or coalesce(p->>'title', '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if coalesce((p->>'in_app')::boolean, true) then
    insert into notifications (person_id, side, kind, channel, essential, title, body, link, dedupe_key)
    values (v_person, p->>'side', coalesce(p->>'kind', 'general'), 'in_app', coalesce((p->>'essential')::boolean, false),
            left(p->>'title', 200), left(coalesce(p->>'body', ''), 2000), left(coalesce(p->>'link', ''), 500), v_key || ':in_app')
    on conflict (dedupe_key) do nothing returning id into v_in;
  end if;
  if coalesce((p->>'email')::boolean, false) and not dela_move_quiet(v_person) then
    insert into notifications (person_id, side, kind, channel, essential, title, body, link, dedupe_key)
    values (v_person, p->>'side', coalesce(p->>'kind', 'general'), 'email', coalesce((p->>'essential')::boolean, false),
            left(p->>'title', 200), left(coalesce(p->>'body', ''), 2000), left(coalesce(p->>'link', ''), 500), v_key || ':email')
    on conflict (dedupe_key) do nothing returning id into v_mail;
    if v_mail is not null then
      perform dela_job_enqueue('send_email', jsonb_build_object('notification_id', v_mail), now(), 'email:' || v_mail::text, v_person);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'in_app_id', v_in, 'email_id', v_mail);
end $$;

-- Replaces 0040: the alert names the right admin page (it said "the People tab")
create or replace function dela_agency_business_save(p_person uuid, p_name text, p_state text) returns jsonb language plpgsql as $$
declare v_org uuid := dela_side_org(p_person, 'freelancer'); o organizations;
begin
  select * into o from organizations where id = v_org and kind = 'agency';
  if o.id is null or dela_agency_role(p_person, o.id) <> 'owner' then return jsonb_build_object('ok', false, 'reason', 'agency_owner_only'); end if;
  if length(btrim(coalesce(p_name, ''))) < 2 or upper(btrim(coalesce(p_state, ''))) !~ '^[A-Z]{2}$' then return jsonb_build_object('ok', false, 'reason', 'business_details_needed'); end if;
  -- A change after the check needs the check again
  update organizations set business_name = left(btrim(p_name), 160), business_state = upper(btrim(p_state)), name = left(btrim(p_name), 160),
    business_checked_at = case when business_name = left(btrim(p_name), 160) and business_state = upper(btrim(p_state)) then business_checked_at end,
    business_checked_by = case when business_name = left(btrim(p_name), 160) and business_state = upper(btrim(p_state)) then business_checked_by end
  where id = o.id;
  perform dela_audit('member', p_person, 'agency_business_saved', 'organization', o.id::text, jsonb_build_object('state', upper(btrim(p_state))));
  if not exists (select 1 from organizations where id = o.id and business_checked_at is not null) then
    -- A new save after "Ask for a change" is a new check, so it gets a new notice
    perform dela_alert('agency', 'An agency is waiting for its business check', 'Check the business name and state of ' || left(btrim(p_name), 160) || '. Open the admin area, To do.',
      'agencycheck:' || o.id || ':' || (select count(*) from audit_log where action = 'agency_business_saved' and object_id = o.id::text));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- Working days ----------
-- Whole working days (Monday to Friday) from p_from to p_to, in Lawfecta's time zone
create or replace function dela_business_days(p_from timestamptz, p_to timestamptz) returns int language sql stable as $$
  select coalesce((select count(*)::int from generate_series((p_from at time zone dela_tz())::date + 1, (p_to at time zone dela_tz())::date, interval '1 day') g
    where extract(isodow from g) < 6), 0)
$$;

-- ---------- What waits on the Lawfecta Team ----------
-- One row per check the Team has to do. kind: linkedin, license, license_recheck, agency.
create or replace function dela_team_waiting() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x order by x->>'since'), '[]') from (
    select jsonb_build_object('kind', 'linkedin', 'id', c.id, 'tab', 'verify', 'bd_member_id', pe.bd_member_id, 'name', pe.display_name,
      'what', 'LinkedIn check', 'detail', 'Freelancer LinkedIn profile', 'since', c.created_at) x
    from linkedin_checks c join people pe on pe.id = c.person_id where c.status = 'pending'
    union all
    select jsonb_build_object('kind', case when l.status = 'verified' then 'license_recheck' else 'license' end, 'id', l.id, 'tab', 'verify', 'bd_member_id', pe.bd_member_id,
      'name', pe.display_name, 'what', case when l.status = 'verified' then 'License re-check' else 'License check' end,
      'detail', l.region || ' license' || case when l.method = 'email' and l.email_confirmed_at is null and l.status = 'pending' then ', the attorney has not confirmed the email yet' else '' end,
      'since', case when l.status = 'verified' then coalesce(l.next_check_at::timestamptz, l.created_at) else l.created_at end)
    from licenses l join people pe on pe.id = l.person_id where l.status = 'pending' or (l.status = 'verified' and l.recheck_due)
    union all
    select jsonb_build_object('kind', 'agency', 'id', o.id, 'tab', 'agencies', 'bd_member_id', pe.bd_member_id, 'name', coalesce(nullif(o.business_name, ''), o.name),
      'what', 'Agency business check', 'detail', o.business_name || ', ' || o.business_state, 'since', coalesce(sv.at, o.created_at))
    from organizations o
    left join people pe on pe.id = dela_agency_owner(o.id)
    left join lateral (select max(a.at) at from audit_log a where a.action = 'agency_business_saved' and a.object_id = o.id::text) sv on true
    left join lateral (select max(a.at) at from audit_log a where a.action = 'agency_business_rejected' and a.object_id = o.id::text) rj on true
    where o.kind = 'agency' and o.business_checked_at is null and o.business_name <> '' and o.business_state <> ''
      and (rj.at is null or (sv.at is not null and sv.at > rj.at))
  ) t
$$;

-- The To do page: what waits (with working days and the target), the latest daily summary, and this person's choices
create or replace function dela_admin_todo(p_actor uuid) returns jsonb language plpgsql stable as $$
declare v_target int := dela_int_setting('verify.target_business_days', 2); v_owner boolean;
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support']);
  v_owner := exists (select 1 from staff_roles where person_id = p_actor and role = 'owner' and revoked_at is null);
  return jsonb_build_object('ok', true, 'target_days', v_target,
    'waiting', (select coalesce(jsonb_agg(w || jsonb_build_object('days', d, 'overdue', d >= v_target) order by w->>'since'), '[]')
      from (select w, dela_business_days((w->>'since')::timestamptz, now()) d from jsonb_array_elements(dela_team_waiting()) w) t),
    'owner', v_owner,
    'summary', case when v_owner then (select jsonb_build_object('day', s.day, 'body', s.body) from team_summaries s order by s.day desc limit 1) end,
    'prefs', jsonb_build_object('summary_in_app', coalesce((select summary_in_app from member_prefs where person_id = p_actor), true),
      'summary_email', coalesce((select summary_email from member_prefs where person_id = p_actor), true)));
end $$;

-- An owner turns the daily summary on or off, in notifications and by email
create or replace function dela_admin_summary_prefs(p_actor uuid, p_in_app boolean, p_email boolean) returns jsonb language plpgsql as $$
begin
  perform dela_require_staff(p_actor, '{}');
  if p_in_app is null or p_email is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into member_prefs (person_id, summary_in_app, summary_email, updated_at) values (p_actor, p_in_app, p_email, now())
  on conflict (person_id) do update set summary_in_app = p_in_app, summary_email = p_email, updated_at = now();
  perform dela_audit('staff', p_actor, 'summary_prefs_set', 'person', p_actor::text, jsonb_build_object('in_app', p_in_app, 'email', p_email));
  return jsonb_build_object('ok', true, 'summary_in_app', p_in_app, 'summary_email', p_email);
end $$;

-- ---------- Once a day: the summary, the list of what waits, and reminders ----------
-- Replaces 0008. The summary is kept in team_summaries, then sent to each owner as they chose. A due safety reminder
-- (restore drill, secret change) always arrives, in notifications and by email.
create or replace function dela_daily_summary() returns jsonb language plpgsql as $$
declare d date := (now() at time zone dela_tz())::date; o record; body text; due_restore boolean; due_secret boolean; v_essential boolean;
  v_target int := dela_int_setting('verify.target_business_days', 2); w jsonb; v_days int; v_list text := ''; n int := 0; v_in boolean; v_mail boolean;
begin
  -- What waits on the Team, and a reminder for each check that has waited the target working days
  for w in select x from jsonb_array_elements(dela_team_waiting()) x order by x->>'since' loop
    n := n + 1;
    v_days := dela_business_days((w->>'since')::timestamptz, now());
    v_list := v_list || chr(10) || '- ' || (w->>'what') || ': ' || coalesce(w->>'name', '') || coalesce(' (member ' || (w->>'bd_member_id') || ')', '') ||
      ', waiting ' || v_days || case when v_days = 1 then ' working day' else ' working days' end || case when v_days >= v_target then ' (over the target)' else '' end;
    if v_days >= v_target then
      perform dela_alert(case when w->>'kind' = 'agency' then 'agency' else 'verification' end,
        left((w->>'what') || ' has waited ' || v_days || ' working days', 200),
        left(coalesce(w->>'name', 'A member') || ' is still waiting. The target is ' || v_target || ' working days. Open the admin area, To do.', 500),
        'remind:' || (w->>'kind') || ':' || (w->>'id'));
    end if;
  end loop;
  if n > 0 then
    for o in select * from dela_alert_people('verification') p loop
      perform dela_notify(jsonb_build_object('person_id', o.p, 'kind', 'verification', 'in_app', false, 'email', true,
        'title', 'Waiting on the Lawfecta Team: ' || n || case when n = 1 then ' check' else ' checks' end,
        'body', 'These checks are waiting:' || v_list, 'link', '/dela-admin?tab=todo', 'dedupe_key', 'waiting:' || d || ':' || o.p));
    end loop;
  end if;

  body := format('Last 24 hours: %s sign ins, %s turned away, %s background jobs failed for good, %s active holds. %s waiting on the Lawfecta Team.',
    (select count(*) from audit_log where action = 'sign_in' and at > now() - interval '1 day'),
    (select count(*) from audit_log where action = 'access_denied' and at > now() - interval '1 day'),
    (select count(*) from jobs where status = 'dead' and updated_at > now() - interval '1 day'),
    (select count(*) from holds where state = 'active'),
    case when n = 1 then '1 check is' else n || ' checks are' end);
  if dela_paused('all') then body := body || ' DELA is paused.'; end if;
  due_restore := d >= dela_setting_text('reminders.next_restore_test', '2999-01-01')::date;
  due_secret := d >= dela_setting_text('reminders.next_secret_change', '2999-01-01')::date;
  if due_restore then
    body := body || ' Reminder: it is time for the quarterly backup restore drill on Staging (see the runbook).';
    update settings set value = to_jsonb(to_char(d + interval '3 months', 'YYYY-MM-DD')) where key = 'reminders.next_restore_test';
  end if;
  if due_secret then
    body := body || ' Reminder: it is time for the yearly change of secrets and tokens (see the runbook).';
    update settings set value = to_jsonb(to_char(d + interval '1 year', 'YYYY-MM-DD')) where key = 'reminders.next_secret_change';
  end if;
  v_essential := due_restore or due_secret;
  insert into team_summaries (day, body) values (d, body) on conflict (day) do nothing;
  for o in select s.person_id, coalesce(mp.summary_in_app, true) in_app, coalesce(mp.summary_email, true) email
           from staff_roles s left join member_prefs mp on mp.person_id = s.person_id where s.role = 'owner' and s.revoked_at is null loop
    v_in := o.in_app or v_essential; v_mail := o.email or v_essential;
    if v_in or v_mail then
      perform dela_notify(jsonb_build_object('person_id', o.person_id, 'kind', 'daily_summary', 'essential', v_essential, 'in_app', v_in,
        'email', v_mail, 'title', 'DELA daily summary (' || dela_setting_text('environment', 'staging') || ')', 'body', body,
        'link', '/dela-admin?tab=todo', 'dedupe_key', 'daily:' || d || ':' || o.person_id));
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'body', body, 'waiting', n);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'dela_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
