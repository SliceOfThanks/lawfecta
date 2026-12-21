-- Step 140 (docs/briefs/step-140-connect-linkedin.md), Stacey 2026-12-17: "Connect LinkedIn". A freelancer signs in on
-- LinkedIn's own page; LinkedIn gives DELA the name on that account; when it matches the DELA profile name the LinkedIn
-- check passes at once, decided by DELA ("system"), never by a staff person's name. A name that differs, or a LinkedIn
-- account that already passed for another member, goes to the Lawfecta Team's list. DELA never refuses by itself.
-- Additive: three columns, one table, one switch (off), two settings, three functions, and the Team's list shows the
-- LinkedIn name. Older code keeps working: it never reads the new columns.

insert into feature_switches (key, label, gate) values
  ('linkedin_connect', 'Connect LinkedIn: the freelancer LinkedIn check passes by itself when the names match', 'Stacey enters the LinkedIn keys in Supabase and checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('verify.linkedin_connect_minutes', '15'::jsonb, 'Connect LinkedIn: minutes a member has to finish the LinkedIn sign-in', 'Profiles and verification', 'minutes', 'R', 'Step 140 brief, question 9 (Claude, acceleration mode)', 'After this the member presses "Connect LinkedIn" again.'),
  ('verify.linkedin_connect_tries_per_day', '5'::jsonb, 'Connect LinkedIn: sign-ins a member may start in a day', 'Profiles and verification', 'a day', 'R', 'Step 140 brief, question 9 (Claude, acceleration mode)', 'The same number as by-hand checks a day.'),
  ('verify.linkedin_connect_keep_days', '30'::jsonb, 'Connect LinkedIn: days a sign-in try is kept', 'Profiles and verification', 'days', 'R', 'Step 140, AI review issue 123 (Claude, acceleration mode)', 'Older tries are removed. The result stays in the LinkedIn check and its history.')
on conflict (key) do nothing;

-- team: a person on the Lawfecta Team decides. connect: the member signed in to LinkedIn.
alter table linkedin_checks add column if not exists method text not null default 'team';
alter table linkedin_checks add column if not exists li_name text not null default '';
alter table linkedin_checks add column if not exists li_account text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'linkedin_checks_method_check') then
    alter table linkedin_checks add constraint linkedin_checks_method_check check (method in ('team', 'connect'));
  end if;
end $$;
create index if not exists linkedin_checks_li_account on linkedin_checks (li_account) where li_account is not null;

-- One row per press of "Connect LinkedIn". The browser holds the secret word; DELA keeps only its hash.
create table if not exists linkedin_connects (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  state_hash text not null unique,
  url text not null,
  redirect_uri text not null,
  outcome text not null default '' check (outcome in ('', 'verified', 'team', 'cancelled', 'refused', 'unchanged')),
  reason text not null default '',
  check_id uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists linkedin_connects_person on linkedin_connects (person_id, created_at desc);
create index if not exists linkedin_connects_created on linkedin_connects (created_at);
alter table linkedin_connects enable row level security;
revoke all on linkedin_connects from public, anon, authenticated;

-- The member pressed "Connect LinkedIn": remember who, for which address, and where LinkedIn sends them back.
create or replace function dela_linkedin_connect_begin(p_person uuid, p_url text, p_state_hash text, p_redirect text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_why text := dela_profile_editable(p_person, 'freelancer'); c linkedin_checks; v_url text := btrim(coalesce(p_url, ''));
begin
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if not dela_switch_on('freelancer_verification', p_person) then return jsonb_build_object('ok', false, 'reason', 'verification_off'); end if;
  if not dela_switch_on('linkedin_connect', p_person) then return jsonb_build_object('ok', false, 'reason', 'connect_off'); end if;
  if v_url !~* '^https://([a-z]{2,3}[.])?linkedin[.]com/in/[A-Za-z0-9_%-]{3,100}/?$' then return jsonb_build_object('ok', false, 'reason', 'bad_linkedin'); end if;
  if length(coalesce(p_state_hash, '')) < 32 or coalesce(p_redirect, '') !~ '^https?://[^ ]+/dela$' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  -- One press at a time for a member, so the day's limit is counted exactly (AI review issue 123)
  perform 1 from people where id = p_person for update;
  select * into c from linkedin_checks where person_id = p_person and status <> 'withdrawn' order by created_at desc limit 1;
  if c.id is not null and c.status = 'verified' and dela_linkedin_same(c.url, v_url) then return jsonb_build_object('ok', true, 'duplicate', true, 'status', 'verified'); end if;
  -- Old tries are not kept: the result lives in linkedin_checks and the verification history
  delete from linkedin_connects where created_at < now() - make_interval(days => greatest(dela_int_setting('verify.linkedin_connect_keep_days', 30), 2));
  if (select count(*) from linkedin_connects where person_id = p_person and created_at > now() - interval '1 day') >= dela_int_setting('verify.linkedin_connect_tries_per_day', 5) then
    return jsonb_build_object('ok', false, 'reason', 'too_many');
  end if;
  insert into linkedin_connects (person_id, state_hash, url, redirect_uri, expires_at)
    values (p_person, p_state_hash, v_url, p_redirect, now() + make_interval(mins => greatest(dela_int_setting('verify.linkedin_connect_minutes', 15), 1)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_linkedin_connect_begin(uuid, text, text, text) from public, anon, authenticated;

-- The member came back from LinkedIn: is this sign-in theirs and still open? Gives the profile name to compare.
-- Nothing is changed here; dela_linkedin_connect_finish decides.
create or replace function dela_linkedin_connect_open(p_person uuid, p_state_hash text) returns jsonb
language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare k linkedin_connects; b jsonb;
begin
  select * into k from linkedin_connects where state_hash = p_state_hash and person_id = p_person;
  if k.id is null then return jsonb_build_object('ok', false, 'reason', 'connect_expired'); end if;
  if k.used_at is not null and k.outcome = 'refused' then return jsonb_build_object('ok', false, 'reason', k.reason); end if;
  if k.used_at is not null then return jsonb_build_object('ok', true, 'done', true, 'outcome', k.outcome, 'reason', k.reason); end if;
  if k.expires_at < now() then return jsonb_build_object('ok', false, 'reason', 'connect_expired'); end if;
  select body into b from member_profiles where person_id = p_person and side = 'freelancer';
  return jsonb_build_object('ok', true, 'done', false, 'redirect_uri', k.redirect_uri, 'url', k.url,
    'first_name', coalesce(b->>'first_name', ''), 'last_name', coalesce(b->>'last_name', ''));
end $$;
revoke all on function dela_linkedin_connect_open(uuid, text) from public, anon, authenticated;

-- The answer. p_result: signed_in (LinkedIn gave a name) or cancelled (the member said no on LinkedIn).
-- p_account is a hash of the LinkedIn account number, never the number itself. p_why is what the api found
-- (supabase/functions/api/lib/profiles/linkedin.ts): '' when the LinkedIn name is the profile name and the address
-- typed carries that last name, 'name_differs' or 'address_differs' otherwise. One sign-in gives one answer: a second
-- call returns the first.
-- What a sign-in proves: the member holds a LinkedIn account in their own name. LinkedIn does not say which profile
-- address that account has, so these also go to a person on the Lawfecta Team: an address whose handle does not carry
-- the last name, an address another member already uses, and a LinkedIn account another member has used.
-- A member who is verified already keeps that check unless the new sign-in passes (AI review issue 123).
create or replace function dela_linkedin_connect_finish(p_person uuid, p_state_hash text, p_result text, p_account text, p_li_name text, p_why text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare k linkedin_connects; c linkedin_checks; o record; v_why text; v_reason text := ''; v_outcome text; v_name text := left(btrim(coalesce(p_li_name, '')), 200); v_has boolean;
begin
  select * into k from linkedin_connects where state_hash = p_state_hash and person_id = p_person for update;
  if k.id is null then return jsonb_build_object('ok', false, 'reason', 'connect_expired'); end if;
  if k.used_at is not null and k.outcome = 'refused' then return jsonb_build_object('ok', false, 'reason', k.reason); end if;
  if k.used_at is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'outcome', k.outcome, 'reason', k.reason,
      'status', (select status from linkedin_checks where id = k.check_id));
  end if;
  if k.expires_at < now() then return jsonb_build_object('ok', false, 'reason', 'connect_expired'); end if;
  if p_result = 'cancelled' then
    update linkedin_connects set used_at = now(), outcome = 'cancelled' where id = k.id;
    return jsonb_build_object('ok', true, 'outcome', 'cancelled');
  end if;
  if p_result <> 'signed_in' or length(coalesce(p_account, '')) < 32 or coalesce(p_why, 'x') not in ('', 'name_differs', 'address_differs') then
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  -- Permission is checked again now: the profile may be on hold, or a switch turned off, since the button was pressed
  v_why := dela_profile_editable(p_person, 'freelancer');
  if v_why = '' and not dela_switch_on('freelancer_verification', p_person) then v_why := 'verification_off'; end if;
  if v_why = '' and not dela_switch_on('linkedin_connect', p_person) then v_why := 'connect_off'; end if;
  if v_why <> '' then
    update linkedin_connects set used_at = now(), outcome = 'refused', reason = v_why where id = k.id;
    return jsonb_build_object('ok', false, 'reason', v_why);
  end if;
  -- Two members finishing with the same LinkedIn account at the same moment wait for each other here
  perform pg_advisory_xact_lock(hashtextextended('dela-linkedin-account:' || p_account, 0));
  -- A LinkedIn account that any other member has ever used here, whatever became of that check, needs a person
  if exists (select 1 from linkedin_checks x where x.li_account = p_account and x.person_id <> p_person) then v_reason := 'account_in_use';
  elsif p_why <> '' then v_reason := p_why;
  elsif exists (select 1 from linkedin_checks x where x.person_id <> p_person and x.status <> 'withdrawn' and dela_linkedin_same(x.url, k.url)) then v_reason := 'address_in_use';
  end if;

  v_has := exists (select 1 from linkedin_checks where person_id = p_person and status = 'verified');
  if v_reason <> '' and v_has then
    -- Verified already and this sign-in did not pass: nothing changes. A person decides a change of address
    -- ("Send for a new check"), never this function.
    perform dela_audit('system', null, 'linkedin_connect_unchanged', 'person', p_person::text, jsonb_build_object('why', v_reason));
    update linkedin_connects set used_at = now(), outcome = 'unchanged', reason = v_reason where id = k.id;
    return jsonb_build_object('ok', true, 'outcome', 'unchanged', 'status', 'verified', 'reason', v_reason);
  end if;

  for o in update linkedin_checks set status = 'withdrawn' where person_id = p_person and status in ('pending', 'needs_more', 'verified') returning id loop
    perform dela_verify_event('linkedin', o.id, p_person, 'member', p_person, 'withdrawn', jsonb_build_object('why', 'replaced by a LinkedIn sign-in'));
  end loop;
  insert into linkedin_checks (person_id, url, method, li_name, li_account) values (p_person, k.url, 'connect', v_name, p_account) returning * into c;
  perform dela_verify_event('linkedin', c.id, p_person, 'member', p_person, 'submitted', jsonb_build_object('method', 'linkedin_sign_in'));
  if v_reason = '' then
    -- A test member's check is passed by its own rule the moment it is made (step 95); then nothing is left to do here
    update linkedin_checks set status = 'verified', name_matches = true, reason = '', decided_at = now() where id = c.id and status = 'pending';
    if found then
      perform dela_verify_event('linkedin', c.id, p_person, 'system', null, 'verified', jsonb_build_object('method', 'linkedin_sign_in', 'name_matches', true, 'linkedin_name', v_name));
      perform dela_audit('system', null, 'linkedin_verified', 'linkedin_check', c.id::text, jsonb_build_object('method', 'linkedin_sign_in'));
      perform dela_notify(jsonb_build_object('person_id', p_person, 'side', 'freelancer', 'kind', 'verification', 'essential', true, 'email', true,
        'title', 'Your LinkedIn profile is checked',
        'body', 'You signed in to LinkedIn and the name matches your Dela AI profile, so your LinkedIn check has passed. Keep your availability up to date to stay ready for matches.',
        'link', '/dela?tab=profile', 'dedupe_key', 'liconnect:' || c.id));
    end if;
  else
    perform dela_verify_event('linkedin', c.id, p_person, 'system', null, 'sent_to_team', jsonb_build_object('method', 'linkedin_sign_in', 'why', v_reason, 'linkedin_name', v_name));
    if (select status from linkedin_checks where id = c.id) = 'pending' then
      perform dela_alert('verification', 'A freelancer LinkedIn profile is waiting for a check',
        case v_reason when 'account_in_use' then 'The member signed in to LinkedIn, but that LinkedIn account was already used by another member.'
          when 'address_in_use' then 'The member signed in to LinkedIn, but another member already uses that LinkedIn address.'
          when 'address_differs' then 'The member signed in to LinkedIn and the name matches, but the LinkedIn address typed does not carry that last name.'
          else 'The member signed in to LinkedIn, but the name on LinkedIn is not the name on the Dela AI profile.' end || ' Open the admin area, Verification.', 'lisub:' || c.id);
    end if;
  end if;
  select * into c from linkedin_checks where id = c.id;
  v_outcome := case when c.status = 'verified' then 'verified' else 'team' end;
  update linkedin_connects set used_at = now(), outcome = v_outcome, reason = case when v_outcome = 'team' then v_reason else '' end, check_id = c.id where id = k.id;
  return jsonb_build_object('ok', true, 'outcome', v_outcome, 'status', c.status, 'reason', case when v_outcome = 'team' then v_reason else '' end,
    'state', dela_profile_refresh(p_person, 'freelancer'));
end $$;
revoke all on function dela_linkedin_connect_finish(uuid, text, text, text, text, text) from public, anon, authenticated;

-- The Team's list (admin area, Verification): a check that came from a LinkedIn sign-in shows the name LinkedIn gave
-- and why it needs a person. Everything else is as before.
create or replace function dela_admin_verify(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support']);
  return jsonb_build_object(
    'licenses', (select coalesce(jsonb_agg(x order by x->>'created_at'), '[]') from (select jsonb_build_object('id', l.id, 'bd_member_id', pe.bd_member_id, 'name', pe.display_name,
        'country', l.country, 'region', l.region, 'bar_number', l.bar_number, 'name_on_record', l.name_on_record, 'method', l.method, 'status', l.status,
        'contact_email', l.contact_email, 'email_domain', dela_email_domain(l.contact_email), 'email_confirmed_at', l.email_confirmed_at, 'video_requested_at', l.video_requested_at,
        'firm_name', mp.body->>'firm_name', 'firm_website', coalesce(fp.body->>'website', mp.body->>'website'), 'recheck_due', l.recheck_due, 'next_check_at', l.next_check_at,
        'duplicate', l.duplicate_of is not null, 'duplicate_bd_member_id', (select pe2.bd_member_id from licenses l2 join people pe2 on pe2.id = l2.person_id where l2.id = l.duplicate_of),
        'created_at', l.created_at,
        'history', (select coalesce(jsonb_agg(jsonb_build_object('at', e.at, 'action', e.action, 'actor_type', e.actor_type, 'detail', e.detail) order by e.at), '[]') from verification_events e where e.subject_id = l.id)) x
      from licenses l join people pe on pe.id = l.person_id
      left join member_profiles mp on mp.person_id = l.person_id and mp.side = 'attorney'
      left join firm_profiles fp on fp.org_id = dela_side_org(l.person_id, 'attorney')
      where l.status in ('pending', 'needs_more') or (l.status = 'verified' and l.recheck_due) limit 300) t),
    'linkedin', (select coalesce(jsonb_agg(x order by x->>'created_at'), '[]') from (select jsonb_build_object('id', c.id, 'bd_member_id', pe.bd_member_id, 'name', pe.display_name,
        'profile_name', btrim(coalesce(mp.body->>'first_name', '') || ' ' || coalesce(mp.body->>'last_name', '')), 'url', c.url, 'status', c.status, 'created_at', c.created_at,
        'method', c.method, 'linkedin_name', c.li_name, 'why', coalesce((select e.detail->>'why' from verification_events e where e.subject_id = c.id and e.action = 'sent_to_team' order by e.at desc limit 1), '')) x
      from linkedin_checks c join people pe on pe.id = c.person_id left join member_profiles mp on mp.person_id = c.person_id and mp.side = 'freelancer'
      where c.status in ('pending', 'needs_more') limit 300) t),
    'recent', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (select jsonb_build_object('at', e.at, 'subject', e.subject, 'action', e.action, 'bd_member_id', pe.bd_member_id,
        'detail', e.detail) x from verification_events e join people pe on pe.id = e.person_id where e.actor_type = 'staff' order by e.at desc limit 30) t),
    'readiness', (select coalesce(jsonb_agg(jsonb_build_object('side', side, 'state', readiness_state, 'count', n)), '[]') from (
      select side, readiness_state, count(*) n from side_profiles where status <> 'closed' group by side, readiness_state order by side, readiness_state) t),
    'target_days', dela_int_setting('verify.target_business_days', 2));
end $$;
revoke all on function dela_admin_verify(uuid) from public, anon, authenticated;
