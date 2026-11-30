-- Step 101: claim your listing in DELA (docs/briefs/step-101-claim-in-dela.md, Stacey's answers 2026-11-30).
-- A person whose website listing sits on a claim plan opens a link (a private one the team made, or the listing page's
-- button), proves it is theirs with a 6-digit code sent to the listing's email, and claims it with no password. DELA
-- then makes their person and workspace, fills their profile from the listing, and gives them a 7-day trial of Pro
-- (Agency Business for an agency) inside DELA, which ends on its own and leaves them on Free. "Remove me" also needs
-- the code. Links never expire: they die when the listing is claimed, taken down, or made inactive on the website.
-- Off until Stacey turns on the switch claim_in_dela (and the lawyer has reviewed the claim page and its email).
-- Additive: one switch (off), settings, five tables, functions.

insert into feature_switches (key, label, gate) values ('claim_in_dela', 'Claim a listing on the DELA claim page with an emailed code (step 101)',
  'Stacey: the /claim page with the DELA-Claim widget and the profile page button on the website; a lawyer reviews the claim page and its email with claim listings')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('claim.code_minutes', '15'::jsonb, 'Claim page: how long an emailed code works', 'Pipeline', 'minutes', 'O', 'Claude 2026-11-30 (step 101)', ''),
  ('claim.code_tries', '5'::jsonb, 'Claim page: wrong codes allowed before a wait', 'Pipeline', 'tries', 'O', 'Claude 2026-11-30 (step 101)', ''),
  ('claim.lock_minutes', '30'::jsonb, 'Claim page: the wait after too many wrong codes', 'Pipeline', 'minutes', 'O', 'Claude 2026-11-30 (step 101)', ''),
  ('claim.resend_seconds', '60'::jsonb, 'Claim page: the shortest time between two codes', 'Pipeline', 'seconds', 'O', 'Claude 2026-11-30 (step 101)', ''),
  ('claim.password_minutes', '30'::jsonb, 'Claim page: how long the "Choose a password" step stays open after a claim', 'Pipeline', 'minutes', 'O', 'Claude 2026-11-30 (step 101)', ''),
  ('claim.calls_per_minute', '20'::jsonb, 'Claim page: requests from one address in a minute', 'Pipeline', 'requests', 'O', 'Claude 2026-11-30 (step 101)', 'A stop against someone trying many links or codes.'),
  ('claim.after_claim', '{"freelancer": {"bd_plan": 3, "free": "fl_free", "trial": "fl_pro", "trial_name": "Pro"}, "attorney": {"bd_plan": 5, "free": "att_free", "trial": "att_pro", "trial_name": "Attorney Pro"}, "agency": {"bd_plan": 3, "free": "fl_free", "trial": "fl_business", "trial_name": "Agency Business"}}'::jsonb,
    'Claim page: the website plan a claimed listing moves to, and its DELA plan and trial plan', 'Pipeline', '', 'C', 'Stacey 2026-11-30: Pro trial; Agency Business trial for agencies',
    'The trial lasts trial.days and runs inside DELA, so the website listing stays on the free plan.')
on conflict (key) do nothing;

-- A private link the team made for one listing. Only a hash of its code is kept.
create table if not exists claim_links (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  bd_member_id bigint not null,
  made_by uuid references people(id),
  made_at timestamptz not null default now(),
  opened_at timestamptz,
  claimed_at timestamptz,
  dead_at timestamptz
);
alter table claim_links enable row level security;
create index if not exists claim_links_member on claim_links (bd_member_id);

-- Emailed codes. Only a hash is kept; a code is used once.
create table if not exists claim_codes (
  id uuid primary key default gen_random_uuid(),
  bd_member_id bigint not null,
  purpose text not null check (purpose in ('claim', 'remove')),
  code_hash text not null,
  email text not null,
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  tries int not null default 0,
  used_at timestamptz
);
alter table claim_codes enable row level security;
create index if not exists claim_codes_member on claim_codes (bd_member_id, sent_at desc);

create table if not exists claim_locks (
  bd_member_id bigint primary key,
  until timestamptz not null
);
alter table claim_locks enable row level security;

-- One row per claimed listing: who, when, the trial, and the one-use "Choose a password" step
create table if not exists claims (
  id uuid primary key default gen_random_uuid(),
  bd_member_id bigint not null unique,
  person_id uuid not null references people(id),
  kind text not null check (kind in ('freelancer', 'attorney', 'agency')),
  side text not null check (side in ('freelancer', 'attorney')),
  via text not null check (via in ('link', 'page')),
  request_id text not null unique,
  claimed_at timestamptz not null default now(),
  free_plan text not null,
  trial_plan text,
  trial_ends_at timestamptz,
  trial_reminded_at timestamptz,
  trial_ended_at timestamptz,
  set_hash text,
  set_expires_at timestamptz,
  set_used_at timestamptz
);
alter table claims enable row level security;
create index if not exists claims_trial_open on claims (trial_ends_at) where trial_ended_at is null and trial_ends_at is not null;

create table if not exists claim_hits (
  key text not null,
  at timestamptz not null default now()
);
alter table claim_hits enable row level security;
create index if not exists claim_hits_key on claim_hits (key, at);

-- The public claim page is open when the switch is on for everyone, or, while it is on the access list setting, for
-- listings whose website member number is on the access list (so test listings can be tried first)
create or replace function dela_claim_gate(p_bd bigint) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select case s.state when 'everyone' then true when 'list' then dela_on_list(p_bd, 'access') else false end
    from feature_switches s where s.key = 'claim_in_dela'), false)
$$;
revoke all on function dela_claim_gate(bigint) from public, anon, authenticated;

-- A limit for each address in a minute. True while under the limit.
create or replace function dela_claim_hit(p_key text) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  delete from claim_hits where at < now() - interval '10 minutes';
  select count(*) into n from claim_hits where key = p_key and at > now() - interval '1 minute';
  if n >= dela_int_setting('claim.calls_per_minute', 20) then return false; end if;
  insert into claim_hits (key) values (p_key);
  return true;
end $$;
revoke all on function dela_claim_hit(text) from public, anon, authenticated;

-- What a link points at: the website member number, or why it cannot be used
create or replace function dela_claim_open(p_hash text, p_bd bigint) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare l claim_links; v_bd bigint := p_bd; v_via text := 'page';
begin
  if coalesce(p_hash, '') <> '' then
    select * into l from claim_links where code_hash = p_hash;
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'link_not_valid'); end if;
    if l.claimed_at is not null then return jsonb_build_object('ok', false, 'reason', 'claimed'); end if;
    if l.dead_at is not null then return jsonb_build_object('ok', false, 'reason', 'removed'); end if;
    v_bd := l.bd_member_id; v_via := 'link';
  end if;
  if v_bd is null or v_bd <= 0 then return jsonb_build_object('ok', false, 'reason', 'link_not_valid'); end if;
  if not dela_claim_gate(v_bd) then return jsonb_build_object('ok', false, 'reason', 'claims_off'); end if;
  if exists (select 1 from claims where bd_member_id = v_bd) or exists (select 1 from people where bd_member_id = v_bd) then
    return jsonb_build_object('ok', false, 'reason', 'claimed');
  end if;
  if exists (select 1 from claim_listings where bd_member_id = v_bd and status = 'removed') then return jsonb_build_object('ok', false, 'reason', 'removed'); end if;
  if l.id is not null and l.opened_at is null then update claim_links set opened_at = now() where id = l.id; end if;
  return jsonb_build_object('ok', true, 'bd_member_id', v_bd, 'via', v_via, 'plans', dela_setting('claim.plan_ids'),
    'kind', (select kind from claim_listings where bd_member_id = v_bd and status = 'created' limit 1),
    'trial_days', dela_int_setting('trial.days', 7), 'after', dela_setting('claim.after_claim'),
    'plan_names', (select jsonb_object_agg(code, name) from plans));
end $$;
revoke all on function dela_claim_open(text, bigint) from public, anon, authenticated;

-- A new emailed code for one listing. Refused while the listing is locked or a code went out a moment ago.
create or replace function dela_claim_code_new(p_bd bigint, p_purpose text, p_email text, p_hash text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_last timestamptz;
begin
  if p_purpose not in ('claim', 'remove') or coalesce(p_hash, '') = '' or coalesce(p_email, '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if exists (select 1 from claim_locks where bd_member_id = p_bd and until > now()) then return jsonb_build_object('ok', false, 'reason', 'too_many_tries'); end if;
  select max(sent_at) into v_last from claim_codes where bd_member_id = p_bd;
  if v_last is not null and v_last > now() - make_interval(secs => dela_int_setting('claim.resend_seconds', 60)) then return jsonb_build_object('ok', false, 'reason', 'too_soon'); end if;
  -- A new code replaces the older ones
  update claim_codes set expires_at = least(expires_at, now()) where bd_member_id = p_bd and used_at is null;
  insert into claim_codes (bd_member_id, purpose, code_hash, email, expires_at)
  values (p_bd, p_purpose, p_hash, lower(p_email), now() + make_interval(mins => dela_int_setting('claim.code_minutes', 15)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_claim_code_new(bigint, text, text, text) from public, anon, authenticated;

-- Checks a typed code without using it up. A wrong code counts a try; too many lock the listing for a while.
create or replace function dela_claim_code_check(p_bd bigint, p_purpose text, p_hash text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c claim_codes;
begin
  if exists (select 1 from claim_locks where bd_member_id = p_bd and until > now()) then return jsonb_build_object('ok', false, 'reason', 'too_many_tries'); end if;
  select * into c from claim_codes where bd_member_id = p_bd and purpose = p_purpose and used_at is null order by sent_at desc limit 1;
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'no_code'); end if;
  if c.code_hash <> coalesce(p_hash, '') then
    update claim_codes set tries = tries + 1 where id = c.id returning * into c;
    if c.tries >= dela_int_setting('claim.code_tries', 5) then
      insert into claim_locks (bd_member_id, until) values (p_bd, now() + make_interval(mins => dela_int_setting('claim.lock_minutes', 30)))
      on conflict (bd_member_id) do update set until = excluded.until;
      update claim_codes set expires_at = least(expires_at, now()) where bd_member_id = p_bd and used_at is null;
      perform dela_audit('system', null, 'claim_code_locked', 'bd_member', p_bd::text, jsonb_build_object('purpose', p_purpose));
      return jsonb_build_object('ok', false, 'reason', 'too_many_tries');
    end if;
    return jsonb_build_object('ok', false, 'reason', 'code_wrong');
  end if;
  if c.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'code_expired'); end if;
  return jsonb_build_object('ok', true, 'email', c.email);
end $$;
revoke all on function dela_claim_code_check(bigint, text, text) from public, anon, authenticated;

-- Before the website is changed: is the listing still free to claim, and is its email someone else's DELA account?
create or replace function dela_claim_precheck(p_bd bigint, p_email text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case
    when exists (select 1 from claims where bd_member_id = p_bd) or exists (select 1 from people where bd_member_id = p_bd) then jsonb_build_object('ok', false, 'reason', 'claimed')
    when coalesce(p_email, '') <> '' and exists (select 1 from people where lower(email) = lower(p_email) and bd_member_id <> p_bd) then jsonb_build_object('ok', false, 'reason', 'already_member')
    else jsonb_build_object('ok', true) end
$$;
revoke all on function dela_claim_precheck(bigint, text) from public, anon, authenticated;

-- Uses a checked code. Only one caller wins, so two clicks or two tabs claim once.
create or replace function dela_claim_code_use(p_bd bigint, p_purpose text, p_hash text) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  update claim_codes set used_at = now() where bd_member_id = p_bd and purpose = p_purpose and code_hash = p_hash and used_at is null and expires_at > now();
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function dela_claim_code_use(bigint, text, text) from public, anon, authenticated;

-- The claim. The api has checked the code and moved the website listing to its free plan; this makes it DELA's.
-- p: bd_member_id, code_hash, request_id, kind, via, email, set_hash, and the listing's fields (first_name, last_name,
-- company, headline, summary, website, city, state, categories).
create or replace function dela_claim_finish(p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare
  v_bd bigint := (p->>'bd_member_id')::bigint; v_kind text := p->>'kind'; v_side text; v_after jsonb; v_free text; v_trial text;
  v_person uuid; v_days int := dela_int_setting('trial.days', 7); v_ends timestamptz; v_body jsonb; v_cats jsonb; v_old claims; v_email text := lower(coalesce(p->>'email', ''));
begin
  select * into v_old from claims where request_id = p->>'request_id';
  if v_old.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'kind', v_old.kind); end if;
  if v_kind not in ('freelancer', 'attorney', 'agency') then return jsonb_build_object('ok', false, 'reason', 'not_claim'); end if;
  if exists (select 1 from claims where bd_member_id = v_bd) or exists (select 1 from people where bd_member_id = v_bd) then return jsonb_build_object('ok', false, 'reason', 'claimed'); end if;
  if v_email <> '' and exists (select 1 from people where lower(email) = v_email and bd_member_id <> v_bd) then return jsonb_build_object('ok', false, 'reason', 'already_member'); end if;
  if not dela_claim_code_use(v_bd, 'claim', p->>'code_hash') then return jsonb_build_object('ok', false, 'reason', 'code_expired'); end if;
  v_side := case when v_kind = 'attorney' then 'attorney' else 'freelancer' end;
  v_after := dela_setting('claim.after_claim') -> v_kind;
  v_free := coalesce(v_after->>'free', case when v_side = 'attorney' then 'att_free' else 'fl_free' end);
  v_trial := case when v_days > 0 and exists (select 1 from plans where code = v_after->>'trial' and side = v_side) then v_after->>'trial' end;
  v_ends := case when v_trial is not null then now() + make_interval(days => v_days) end;

  insert into people (bd_member_id, display_name, email, registered_at)
  values (v_bd, left(coalesce(nullif(btrim(concat_ws(' ', p->>'first_name', p->>'last_name')), ''), nullif(btrim(p->>'company'), ''), 'Member ' || v_bd), 200), left(v_email, 320), now())
  returning id into v_person;
  -- The trial is a plan given inside DELA (the website does not change it back); dela_claim_trials_end returns it to Free
  if v_trial is not null then
    perform dela_ensure_side(v_person, v_side, v_trial, 'staff_grant');
    update side_profiles set plan_code = v_trial, plan_source = 'staff_grant', updated_at = now() where person_id = v_person and side = v_side;
  else
    perform dela_ensure_side(v_person, v_side, v_free, 'bd');
  end if;

  -- The profile, from the listing. directory false: DELA never writes it back over the listing.
  select coalesce(jsonb_agg(c.key), '[]') into v_cats from jsonb_array_elements_text(case when jsonb_typeof(p->'categories') = 'array' then p->'categories' else '[]' end) k
    join bd_categories c on c.key = k and c.active;
  v_body := jsonb_strip_nulls(jsonb_build_object('first_name', nullif(btrim(p->>'first_name'), ''), 'last_name', nullif(btrim(p->>'last_name'), ''), 'firm_name', nullif(btrim(p->>'company'), ''),
    'headline', case when v_side = 'freelancer' then nullif(left(btrim(p->>'headline'), 160), '') end, 'summary', case when v_side = 'freelancer' then nullif(left(btrim(p->>'summary'), 4000), '') end,
    'website', case when v_side = 'attorney' then nullif(left(btrim(p->>'website'), 300), '') end,
    'city', nullif(btrim(p->>'city'), ''), 'state', nullif(btrim(p->>'state'), ''), 'country', 'US',
    'categories', case when v_side = 'freelancer' and jsonb_array_length(v_cats) > 0 then v_cats end, 'source', 'website'));
  insert into member_profiles (person_id, side, body, missing, availability, directory)
  values (v_person, v_side, v_body,
    array(select k from jsonb_array_elements_text(coalesce(dela_setting('profile.required.' || v_side), '[]'::jsonb)) k where coalesce(v_body->>k, '') in ('', '[]')),
    'available', false)
  on conflict (person_id, side) do nothing;
  perform dela_profile_refresh(v_person, v_side);

  insert into claims (bd_member_id, person_id, kind, side, via, request_id, free_plan, trial_plan, trial_ends_at, set_hash, set_expires_at)
  values (v_bd, v_person, v_kind, v_side, case when p->>'via' = 'link' then 'link' else 'page' end, p->>'request_id', v_free, v_trial, v_ends,
    nullif(p->>'set_hash', ''), now() + make_interval(mins => dela_int_setting('claim.password_minutes', 30)));
  update claim_links set claimed_at = now() where bd_member_id = v_bd and claimed_at is null and dead_at is null;
  perform dela_audit('member', v_person, 'listing_claimed', 'bd_member', v_bd::text, jsonb_build_object('kind', v_kind, 'via', p->>'via', 'trial_plan', v_trial));
  return jsonb_build_object('ok', true, 'kind', v_kind, 'person_id', v_person, 'trial_plan', v_trial, 'trial_plan_name', coalesce(v_after->>'trial_name', (select name from plans where code = v_trial)),
    'trial_days', case when v_trial is not null then v_days end, 'trial_ends_at', v_ends);
end $$;
revoke all on function dela_claim_finish(jsonb) from public, anon, authenticated;

-- The "Choose a password" step: the member number for a live, unused step; p_use marks it used (after the website took the password)
create or replace function dela_claim_password(p_hash text, p_use boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c claims;
begin
  select * into c from claims where set_hash = p_hash and coalesce(p_hash, '') <> '';
  if c.id is null or c.set_used_at is not null or c.set_expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'password_link'); end if;
  if p_use then
    update claims set set_used_at = now() where id = c.id;
    perform dela_audit('member', c.person_id, 'claim_password_set', 'bd_member', c.bd_member_id::text, '{}'::jsonb);
  end if;
  return jsonb_build_object('ok', true, 'bd_member_id', c.bd_member_id);
end $$;
revoke all on function dela_claim_password(text, boolean) from public, anon, authenticated;

-- "Remove me": the api has checked the code and set the listing to canceled on the website. Remembered so the
-- person is not listed again; every link for it dies.
create or replace function dela_claim_public_removed(p_bd bigint, p_hash text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare l claim_listings;
begin
  if not dela_claim_code_use(p_bd, 'remove', p_hash) then return jsonb_build_object('ok', false, 'reason', 'code_expired'); end if;
  update claim_listings set status = 'removed', removed_at = now() where bd_member_id = p_bd and status = 'created' returning * into l;
  insert into claim_removed (name_key, website_host, email, reason, removed_by)
  values (dela_claim_name_key(coalesce(l.first_name, p->>'first_name', ''), coalesce(l.last_name, p->>'last_name', ''), coalesce(l.company, p->>'company', ''), coalesce(l.state, p->>'state', '')),
    dela_claim_host(coalesce(l.website, p->>'website', '')), lower(coalesce(l.email, p->>'email', '')), 'Asked on the claim page', null);
  update claim_links set dead_at = now() where bd_member_id = p_bd and dead_at is null and claimed_at is null;
  update pipeline_attorneys set left_out = true where bd_member_id = p_bd;
  perform dela_audit('system', null, 'claim_listing_removed_by_person', 'bd_member', p_bd::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_claim_public_removed(bigint, text, jsonb) from public, anon, authenticated;

-- The team's links. Owners make them; the role growth can read them.
create or replace function dela_claim_link_make(p_actor uuid, p_bd bigint, p_hash text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, '{}');
  if p_bd is null or p_bd <= 0 or coalesce(p_hash, '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_member_id'); end if;
  if exists (select 1 from claims where bd_member_id = p_bd) or exists (select 1 from people where bd_member_id = p_bd) then return jsonb_build_object('ok', false, 'reason', 'claimed'); end if;
  if exists (select 1 from claim_listings where bd_member_id = p_bd and status = 'removed') then return jsonb_build_object('ok', false, 'reason', 'removed'); end if;
  -- One live link for each listing: a new one replaces the old
  update claim_links set dead_at = now() where bd_member_id = p_bd and dead_at is null and claimed_at is null;
  insert into claim_links (code_hash, bd_member_id, made_by) values (p_hash, p_bd, p_actor);
  perform dela_audit('staff', p_actor, 'claim_link_made', 'bd_member', p_bd::text, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'bd_member_id', p_bd);
end $$;
revoke all on function dela_claim_link_make(uuid, bigint, text) from public, anon, authenticated;

create or replace function dela_claim_links(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'claim_in_dela'),
    'links', (select coalesce(jsonb_agg(x order by x.made_at desc), '[]') from (
      select k.bd_member_id, k.made_at, k.opened_at, k.claimed_at, k.dead_at,
        coalesce((select coalesce(nullif(btrim(l.first_name || ' ' || l.last_name), ''), l.company) from claim_listings l where l.bd_member_id = k.bd_member_id limit 1), '') as name,
        (select c.kind from claims c where c.bd_member_id = k.bd_member_id) as claimed_kind
      from claim_links k where k.dead_at is null or k.dead_at > now() - interval '30 days' order by k.made_at desc limit 300) x),
    'claims', (select coalesce(jsonb_agg(jsonb_build_object('bd_member_id', c.bd_member_id, 'kind', c.kind, 'via', c.via, 'claimed_at', c.claimed_at, 'trial_plan', c.trial_plan, 'trial_ends_at', c.trial_ends_at, 'trial_ended_at', c.trial_ended_at) order by c.claimed_at desc), '[]')
      from (select * from claims order by claimed_at desc limit 100) c));
end $$;
revoke all on function dela_claim_links(uuid) from public, anon, authenticated;

-- Each worker run: a reminder before a claim trial ends, and the end itself (back to the free plan)
create or replace function dela_claim_trials_end() returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c claims; n int := 0; v_name text;
begin
  for c in select * from claims where trial_ended_at is null and trial_ends_at is not null and trial_reminded_at is null
      and trial_ends_at <= now() + make_interval(days => dela_int_setting('trial.reminder_days', 2)) and trial_ends_at > now() limit 200 loop
    update claims set trial_reminded_at = now() where id = c.id;
    v_name := coalesce(dela_setting('claim.after_claim')->c.kind->>'trial_name', (select name from plans where code = c.trial_plan));
    perform dela_notify(jsonb_build_object('person_id', c.person_id, 'side', c.side, 'kind', 'trial', 'email', true, 'dedupe_key', 'claim_trial_soon:' || c.id,
      'title', 'Your ' || v_name || ' trial ends on ' || to_char(c.trial_ends_at, 'FMMonth FMDD'),
      'body', 'After that you stay on the Free plan and keep your work. To keep ' || v_name || ', upgrade from the Subscription page.', 'link', '/dela?tab=subscription'));
  end loop;
  for c in select * from claims where trial_ended_at is null and trial_ends_at is not null and trial_ends_at <= now() limit 200 loop
    update claims set trial_ended_at = now() where id = c.id;
    -- Only the trial grant is handed back; a plan the member bought or the team gave since is left alone
    update side_profiles set plan_code = c.free_plan, plan_source = 'bd', updated_at = now()
      where person_id = c.person_id and side = c.side and plan_source = 'staff_grant' and plan_code = c.trial_plan;
    v_name := coalesce(dela_setting('claim.after_claim')->c.kind->>'trial_name', (select name from plans where code = c.trial_plan));
    perform dela_notify(jsonb_build_object('person_id', c.person_id, 'side', c.side, 'kind', 'trial', 'email', true, 'dedupe_key', 'claim_trial_end:' || c.id,
      'title', 'Your ' || v_name || ' trial has ended', 'body', 'You are on the Free plan now, and your work is kept. You can upgrade any time from the Subscription page.', 'link', '/dela?tab=subscription'));
    perform dela_audit('system', null, 'claim_trial_ended', 'person', c.person_id::text, jsonb_build_object('plan', c.trial_plan));
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'ended', n);
end $$;
revoke all on function dela_claim_trials_end() from public, anon, authenticated;
