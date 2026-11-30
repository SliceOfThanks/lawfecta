-- Refer and earn (Step 7b Part 1, Stacey 2026-11-30; brief docs/briefs/step-7b-partnero-referrals.md).
-- Every BD member can refer people from a card on their BD dashboard. A new member who stays on a paid BD plan
-- earns credit for both people, on the side each of them picked. Credit sits in an append-only ledger in whole cents
-- and is spent on DELA plans once payments exist (Step 6). Outside affiliates live in Partnero; DELA tells Partnero
-- about the first payment when referrals.partnero_sync is on.
-- Everything here is added next to what exists. Older code keeps working: app sessions are unchanged, and the new
-- "refer" sessions cannot open the DELA app.

-- ---------- Settings and the switch (same values as the Decision Sheet seed in 0003) ----------

insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.attorney.referrer_cents', '2500'::jsonb, 'Credit to an attorney who refers someone, per paid sign up', 'Refer and earn', 'cents', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', 'Lands on the Attorney side of the person who referred.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.attorney.friend_cents', '2500'::jsonb, 'Welcome credit for a new member who will use the Attorney side', 'Refer and earn', 'cents', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.freelancer.referrer_cents', '2500'::jsonb, 'Credit to a freelancer who refers someone, per paid sign up', 'Refer and earn', 'cents', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', 'Lands on the Freelancer side of the person who referred.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.freelancer.friend_cents', '2500'::jsonb, 'Welcome credit for a new member who will use the Freelancer side', 'Refer and earn', 'cents', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.cap_cents_per_year', '50000'::jsonb, 'Most referral credit one person can earn per side in a year', 'Refer and earn', 'cents', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', 'A reward past the cap is cut to what is left.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.hold_days', '30'::jsonb, 'Days a new member must stay on a paid plan before rewards are earned', 'Refer and earn', 'days', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', 'Covers the refund window.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.claim_window_days', '30'::jsonb, 'Days after BD sign up a new member has to enter who invited them', 'Refer and earn', 'days', 'R', 'Claude 2026-11-30', 'Stops existing members from claiming.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.qualify_within_days', '120'::jsonb, 'Days a referral has to reach a paid plan before it expires', 'Refer and earn', 'days', 'R', 'Claude 2026-11-30', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.max_claims_per_code_per_day', '10'::jsonb, 'Claims on one code in a day before new claims wait for a Lawfecta Team review', 'Refer and earn', '', 'R', 'Claude 2026-11-30', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.paid_bd_plans', '[7,8]'::jsonb, 'BD plan IDs that count as a paid membership', 'Refer and earn', '', 'R', 'BD report 2026-10-28 (Silver 7, Gold 8)', 'Update when BD plans change.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.affiliate_sale_cents', '{"7":1700,"8":3500}'::jsonb, 'First payment DELA reports to Partnero for an affiliate''s referral, by BD plan ID', 'Refer and earn', 'cents', 'R', 'BD report 2026-10-28 (monthly prices)', 'Partnero works out the commission from this.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.affiliate_commission_bps', '2000'::jsonb, 'Affiliate commission on the first payment (set in Partnero; kept here as the record)', 'Refer and earn', 'basis points', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.credit_expiry_months', '12'::jsonb, 'Months after DELA opens before unused referral credit expires', 'Refer and earn', 'months', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.credit_use', '"dela_plans"'::jsonb, 'What referral credit can be spent on', 'Refer and earn', '', 'C', 'Stacey 2026-11-30 (use Claude''s suggestions)', 'Never cash, never paid out, not transferable.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.cookie_days', '60'::jsonb, 'Days a browser remembers an invite code', 'Refer and earn', 'days', 'R', 'Claude 2026-11-30', '') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.landing_path', '"/invite"'::jsonb, 'Page invite links open', 'Refer and earn', '', 'R', 'Claude 2026-11-30', 'A new public page on the BD site.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.signup_path', '"/join"'::jsonb, 'BD page where new members join', 'Refer and earn', '', 'O', 'Claude 2026-11-30', 'The BD session confirms the real address.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('referrals.partnero_sync', 'false'::jsonb, 'Tell Partnero about affiliate referrals and first payments', 'Refer and earn', '', 'O', 'Claude 2026-11-30', 'Turn on after the Partnero account exists and PARTNERO_API_KEY is in Supabase.') on conflict (key) do nothing;
insert into feature_switches (key, label, gate) values ('referrals', 'Refer and earn (member referral credit and affiliates)', 'Lawyer review of the program terms before everyone') on conflict (key) do nothing;

insert into decision_log (decision_id, status, version, value, note)
select s.key, s.status, 'DS-1.1', s.value, 'Starting value from the Decision Sheet' from settings s
where s.key like 'referrals.%' and not exists (select 1 from decision_log d where d.decision_id = s.key);

-- ---------- Sessions: a "refer" session opens only the Refer and earn card and page ----------

alter table sessions add column if not exists scope text not null default 'app';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'sessions_scope_check') then
    alter table sessions add constraint sessions_scope_check check (scope in ('app', 'refer'));
  end if;
end $$;

-- ---------- Tables ----------

-- One code per person per side. The code is the end of the member's invite link.
create table if not exists referral_codes (
  code text primary key check (code ~ '^(ATT|FL)-[A-Z0-9]{6}$'),
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  created_at timestamptz not null default now(),
  unique (person_id, side)
);
alter table referral_codes enable row level security;
revoke all on referral_codes from anon, authenticated;

-- One referral per new member, ever. kind member: invited by a DELA member's code (credit for both).
-- kind affiliate: came through an outside partner's Partnero link (commission in Partnero, no member credit).
create table if not exists referrals (
  id bigserial primary key,
  kind text not null check (kind in ('member', 'affiliate')),
  code text references referral_codes(code),
  referrer_person_id uuid references people(id),
  referrer_side text check (referrer_side in ('attorney', 'freelancer')),
  affiliate_key text not null default '',
  referred_person_id uuid not null unique references people(id),
  referred_side text check (referred_side in ('attorney', 'freelancer')),
  source text not null check (source in ('link', 'typed', 'affiliate_link')),
  status text not null default 'pending' check (status in ('pending', 'review', 'qualified', 'rejected', 'expired', 'reversed')),
  reason text not null default '',
  claimed_at timestamptz not null default now(),
  first_paid_seen_at timestamptz,
  last_seen_plan text not null default '',
  last_seen_at timestamptz,
  qualified_at timestamptz,
  decided_by uuid references people(id),
  decided_at timestamptz,
  updated_at timestamptz not null default now(),
  check (kind = 'affiliate' or (code is not null and referrer_person_id is not null and referrer_side is not null and referred_side is not null)),
  check (kind = 'member' or affiliate_key <> '')
);
create index if not exists referrals_referrer on referrals (referrer_person_id, claimed_at desc);
create index if not exists referrals_code_day on referrals (code, claimed_at);
create index if not exists referrals_open on referrals (status) where status in ('pending', 'review');
alter table referrals enable row level security;
revoke all on referrals from anon, authenticated;

-- People the Lawfecta Team stopped from referring or being rewarded
create table if not exists referral_blocks (
  person_id uuid primary key references people(id),
  reason text not null default '',
  blocked_by uuid references people(id),
  blocked_at timestamptz not null default now()
);
alter table referral_blocks enable row level security;
revoke all on referral_blocks from anon, authenticated;

-- Credit, per person and side, in whole cents. Append-only: a correction is a new entry.
create table if not exists credit_ledger (
  id bigserial primary key,
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  amount_cents bigint not null check (amount_cents <> 0),
  kind text not null check (kind in ('referral_reward', 'welcome_reward', 'reversal', 'adjustment')),
  referral_id bigint references referrals(id),
  note text not null default '',
  idem_key text not null unique,
  created_by uuid references people(id),
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_person on credit_ledger (person_id, side, created_at desc);
alter table credit_ledger enable row level security;
revoke all on credit_ledger from anon, authenticated;
drop trigger if exists credit_ledger_append_only on credit_ledger;
create trigger credit_ledger_append_only before update or delete on credit_ledger for each row execute function dela_no_change();

-- ---------- Helpers ----------

create or replace function dela_ref_on(p_person uuid) returns boolean language sql stable as $$
  select dela_switch_on('referrals', p_person) and not exists (select 1 from referral_blocks where person_id = p_person)
$$;

create or replace function dela_ref_int(p_key text, p_default int) returns int language sql stable as $$
  select coalesce((dela_setting(p_key) #>> '{}')::int, p_default)
$$;

-- Same mailbox, written two ways (capitals, +tags, dots in Gmail addresses)
create or replace function dela_email_norm(p text) returns text language plpgsql immutable as $$
declare v text := lower(trim(coalesce(p, ''))); u text; d text;
begin
  if position('@' in v) = 0 then return v; end if;
  u := split_part(v, '@', 1); d := split_part(v, '@', 2);
  u := split_part(u, '+', 1);
  if d in ('gmail.com', 'googlemail.com') then u := replace(u, '.', ''); d := 'gmail.com'; end if;
  return u || '@' || d;
end $$;

create or replace function dela_first_name(p text) returns text language sql immutable as $$
  select coalesce(nullif(split_part(trim(coalesce(p, '')), ' ', 1), ''), 'A member')
$$;

create or replace function dela_ref_new_code(p_side text) returns text language plpgsql as $$
declare
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v text; b bytea; i int;
begin
  loop
    b := gen_random_bytes(6);
    v := case when p_side = 'attorney' then 'ATT-' else 'FL-' end;
    for i in 0..5 loop v := v || substr(chars, (get_byte(b, i) % length(chars)) + 1, 1); end loop;
    exit when not exists (select 1 from referral_codes where code = v);
  end loop;
  return v;
end $$;

create or replace function dela_ref_link(p_code text) returns text language sql stable as $$
  select rtrim(dela_setting_text('site.url', ''), '/') || dela_setting_text('referrals.landing_path', '/invite') || '?ref=' || p_code
$$;

create or replace function dela_ref_paid_plan(p_plan text) returns boolean language sql stable as $$
  select coalesce(p_plan, '') ~ '^[0-9]+$' and exists (
    select 1 from jsonb_array_elements_text(coalesce(dela_setting('referrals.paid_bd_plans'), '[]')) x where x = p_plan)
$$;

create or replace function dela_ref_balance(p_person uuid, p_side text) returns bigint language sql stable as $$
  select coalesce(sum(amount_cents), 0)::bigint from credit_ledger where person_id = p_person and side = p_side
$$;

-- Referral credit earned this year (Lawfecta's time zone), after reversals, for the yearly cap
create or replace function dela_ref_earned_this_year(p_person uuid, p_side text) returns bigint language sql stable as $$
  select coalesce(sum(l.amount_cents), 0)::bigint from credit_ledger l
  where l.person_id = p_person and l.side = p_side and l.kind in ('referral_reward', 'welcome_reward', 'reversal')
    and (l.created_at at time zone dela_tz()) >= date_trunc('year', now() at time zone dela_tz())
$$;

create or replace function dela_ref_status_text(p_status text) returns text language sql immutable as $$
  select case p_status
    when 'pending' then 'Joined, waiting for a paid plan'
    when 'review' then 'Being checked by the Lawfecta Team'
    when 'qualified' then 'Credit earned'
    when 'rejected' then 'Not eligible'
    when 'expired' then 'Expired: no paid plan in time'
    when 'reversed' then 'Credit taken back'
    else p_status end
$$;

-- ---------- What the member sees ----------

create or replace function dela_ref_view(p_person uuid) returns jsonb language plpgsql stable as $$
declare pr people; v_mine referrals; v_window int := dela_ref_int('referrals.claim_window_days', 30);
begin
  select * into pr from people where id = p_person;
  select * into v_mine from referrals where referred_person_id = p_person;
  return jsonb_build_object(
    'name', dela_first_name(pr.display_name),
    'bd_member_id', pr.bd_member_id,
    'environment', dela_setting_text('environment', 'staging'),
    'blocked', exists (select 1 from referral_blocks where person_id = p_person),
    'codes', coalesce((select jsonb_agg(jsonb_build_object('side', c.side, 'code', c.code, 'link', dela_ref_link(c.code)) order by c.side)
                       from referral_codes c where c.person_id = p_person), '[]'),
    'credit', jsonb_build_object('attorney', dela_ref_balance(p_person, 'attorney'), 'freelancer', dela_ref_balance(p_person, 'freelancer')),
    'made', coalesce((select jsonb_agg(jsonb_build_object(
                'name', dela_first_name(f.display_name), 'side', r.referrer_side, 'status', r.status, 'status_text', dela_ref_status_text(r.status),
                'claimed_at', r.claimed_at, 'qualified_at', r.qualified_at,
                'credit_cents', coalesce((select sum(l.amount_cents) from credit_ledger l where l.referral_id = r.id and l.person_id = p_person), 0))
              order by r.claimed_at desc)
            from referrals r join people f on f.id = r.referred_person_id where r.referrer_person_id = p_person and r.kind = 'member'), '[]'),
    'mine', case when v_mine.id is null or v_mine.kind <> 'member' then null else jsonb_build_object(
              'by', (select dela_first_name(display_name) from people where id = v_mine.referrer_person_id),
              'side', v_mine.referred_side, 'status', v_mine.status, 'status_text', dela_ref_status_text(v_mine.status), 'claimed_at', v_mine.claimed_at) end,
    'can_claim', v_mine.id is null and pr.registered_at is not null and pr.registered_at >= now() - make_interval(days => v_window)
                 and not exists (select 1 from referral_blocks where person_id = p_person),
    'claim_until', case when pr.registered_at is not null then pr.registered_at + make_interval(days => v_window) end,
    'rules', jsonb_build_object(
      'attorney', jsonb_build_object('referrer_cents', dela_ref_int('referrals.attorney.referrer_cents', 0), 'friend_cents', dela_ref_int('referrals.attorney.friend_cents', 0)),
      'freelancer', jsonb_build_object('referrer_cents', dela_ref_int('referrals.freelancer.referrer_cents', 0), 'friend_cents', dela_ref_int('referrals.freelancer.friend_cents', 0)),
      'cap_cents', dela_ref_int('referrals.cap_cents_per_year', 0), 'hold_days', dela_ref_int('referrals.hold_days', 30),
      'claim_window_days', v_window, 'expiry_months', dela_ref_int('referrals.credit_expiry_months', 12),
      'cookie_days', dela_ref_int('referrals.cookie_days', 60), 'credit_use', dela_setting_text('referrals.credit_use', 'dela_plans')));
end $$;

-- Public: the invite page shows who invited the visitor (first name only)
create or replace function dela_ref_lookup(p_code text) returns jsonb language plpgsql stable as $$
declare c referral_codes; pr people;
begin
  select * into c from referral_codes where code = upper(trim(coalesce(p_code, '')));
  if c.code is null then return jsonb_build_object('ok', false, 'reason', 'unknown_code'); end if;
  select * into pr from people where id = c.person_id;
  if pr.status <> 'active' or not dela_ref_on(pr.id) then return jsonb_build_object('ok', false, 'reason', 'code_off'); end if;
  return jsonb_build_object('ok', true, 'code', c.code, 'name', dela_first_name(pr.display_name), 'side', c.side,
    'friend_cents', jsonb_build_object('attorney', dela_ref_int('referrals.attorney.friend_cents', 0), 'freelancer', dela_ref_int('referrals.freelancer.friend_cents', 0)),
    'cookie_days', dela_ref_int('referrals.cookie_days', 60), 'signup_path', dela_setting_text('referrals.signup_path', '/join'));
end $$;

-- ---------- Sign in for the card and page ----------
-- Same one-use BD pass as DELA itself. Any BD member may open it while the referrals switch lets them,
-- without being on DELA's access list. The session it opens works only for /refer routes.
create or replace function dela_ref_start(p jsonb) returns jsonb language plpgsql as $$
declare
  v_bd bigint := (p->>'bd_member_id')::bigint; v_jti text := p->>'jti'; v_ok text; v_person people; v_reg timestamptz; v_session uuid; v_hours int;
begin
  if v_bd is null or v_bd <= 0 or coalesce(v_jti, '') = '' or coalesce(p->>'token_hash', '') = '' then
    return jsonb_build_object('ok', false, 'reason', 'bad_pass');
  end if;
  delete from used_passes where expires_at < now() - interval '1 day';
  insert into used_passes (jti, expires_at) values (v_jti, to_timestamp((p->>'exp')::bigint)) on conflict (jti) do nothing returning jti into v_ok;
  if v_ok is null then return jsonb_build_object('ok', false, 'reason', 'pass_used'); end if;
  begin v_reg := nullif(p->>'registered_at', '')::timestamptz; exception when others then v_reg := null; end;
  if v_reg > now() then v_reg := null; end if;

  if dela_setting_text('environment', 'staging') = 'live' and dela_on_list(v_bd, 'staging_tester') then
    return jsonb_build_object('ok', true, 'route', 'staging');
  end if;

  -- The card sits on every member's dashboard. While the switch does not let this member in, nothing about them
  -- is stored (until Live exists the card talks to Staging, and Staging only keeps the Lawfecta Team and testers).
  select * into v_person from people where bd_member_id = v_bd;
  if not (case (select state from feature_switches where key = 'referrals')
      when 'everyone' then true
      when 'list' then dela_on_list(v_bd, 'access') or (v_person.id is not null and dela_is_staff(v_person.id))
      when 'staff' then v_person.id is not null and dela_is_staff(v_person.id)
      else false end) then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;

  insert into people (bd_member_id, display_name, email, registered_at)
  values (v_bd, left(coalesce(p->>'name', ''), 200), left(coalesce(p->>'email', ''), 320), v_reg)
  on conflict (bd_member_id) do update
    set display_name = case when excluded.display_name <> '' then excluded.display_name else people.display_name end,
        email = case when excluded.email <> '' then excluded.email else people.email end,
        registered_at = coalesce(people.registered_at, excluded.registered_at),
        last_seen_at = now(), updated_at = now()
  returning * into v_person;
  if v_person.status = 'closed' then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;

  -- The BD plan in the signed pass is how DELA learns a referred member is on a paid plan
  perform dela_ref_seen(v_person.id, coalesce(p->>'bd_plan_id', ''));

  v_hours := coalesce((dela_setting('session.hours') #>> '{}')::int, 8);
  insert into sessions (token_hash, person_id, side, auth_version, expires_at, ip, user_agent, scope)
  values (p->>'token_hash', v_person.id, null, v_person.auth_version, now() + make_interval(hours => v_hours), left(coalesce(p->>'ip', ''), 80), left(coalesce(p->>'ua', ''), 300), 'refer')
  returning id into v_session;
  return jsonb_build_object('ok', true, 'route', 'here', 'session_id', v_session, 'data', dela_ref_view(v_person.id));
end $$;

create or replace function dela_ref_resolve(p_token_hash text) returns jsonb language plpgsql as $$
declare s sessions; pr people;
begin
  select * into s from sessions where token_hash = p_token_hash;
  if s.id is null or s.scope <> 'refer' or s.revoked_at is not null or s.expires_at < now() then return null; end if;
  select * into pr from people where id = s.person_id;
  if pr.status = 'closed' or pr.auth_version <> s.auth_version or not dela_switch_on('referrals', pr.id) then return null; end if;
  return jsonb_build_object('session_id', s.id, 'person_id', s.person_id, 'bd_member_id', pr.bd_member_id, 'staff', to_jsonb(dela_staff_roles(s.person_id)));
end $$;

-- An app session check that ignores refer sessions, so a refer token can never open DELA itself
create or replace function dela_session_resolve(p_token_hash text) returns jsonb language plpgsql as $$
declare s sessions; pr people;
begin
  select * into s from sessions where token_hash = p_token_hash;
  if s.id is null or s.scope <> 'app' or s.revoked_at is not null or s.expires_at < now() then return null; end if;
  select * into pr from people where id = s.person_id;
  if pr.auth_version <> s.auth_version or not dela_may_open(pr.id) then return null; end if;
  if s.last_used_at < now() - interval '1 minute' then update sessions set last_used_at = now() where id = s.id; end if;
  return jsonb_build_object('session_id', s.id, 'person_id', s.person_id, 'side', s.side, 'staff', to_jsonb(dela_staff_roles(s.person_id)), 'bd_member_id', pr.bd_member_id);
end $$;

-- ---------- Member actions ----------

-- The sides a member refers from. Adding a side makes its link; a link is never taken away.
create or replace function dela_ref_set_sides(p_person uuid, p_sides jsonb) returns jsonb language plpgsql as $$
declare s text; v_sides text[];
begin
  if jsonb_typeof(p_sides) = 'array' then select array_agg(x) into v_sides from jsonb_array_elements_text(p_sides) x; end if;
  if not dela_ref_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'blocked'); end if;
  if v_sides is null or cardinality(v_sides) = 0 then return jsonb_build_object('ok', false, 'reason', 'pick_a_side'); end if;
  foreach s in array v_sides loop
    if s not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  end loop;
  foreach s in array v_sides loop
    if not exists (select 1 from referral_codes where person_id = p_person and side = s) then
      insert into referral_codes (code, person_id, side) values (dela_ref_new_code(s), p_person, s) on conflict (person_id, side) do nothing;
      perform dela_audit('member', p_person, 'referral_link_made', 'person', p_person::text, jsonb_build_object('side', s));
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'data', dela_ref_view(p_person));
end $$;

-- A new member says who invited them: a member's code (from the invite page or typed) or an affiliate's Partnero key.
-- p: person_id, code, affiliate_key, side, source, ip
create or replace function dela_ref_claim(p jsonb) returns jsonb language plpgsql as $$
declare
  v_person uuid := (p->>'person_id')::uuid; pr people; c referral_codes; ref people;
  v_code text := upper(trim(coalesce(p->>'code', ''))); v_aff text := left(trim(coalesce(p->>'affiliate_key', '')), 100);
  v_side text := coalesce(p->>'side', ''); v_source text := coalesce(p->>'source', 'link');
  v_window int := dela_ref_int('referrals.claim_window_days', 30); v_status text := 'pending'; v_reason text := ''; v_id bigint;
begin
  select * into pr from people where id = v_person for update;
  if pr.id is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if exists (select 1 from referrals where referred_person_id = v_person) then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;
  if exists (select 1 from referral_blocks where person_id = v_person) then return jsonb_build_object('ok', false, 'reason', 'blocked'); end if;
  if pr.registered_at is null or pr.registered_at < now() - make_interval(days => v_window) then
    return jsonb_build_object('ok', false, 'reason', 'too_late');
  end if;

  if v_code = '' then
    -- Affiliate visit remembered by Partnero's script on the invite page
    if v_aff = '' then return jsonb_build_object('ok', false, 'reason', 'no_code'); end if;
    insert into referrals (kind, affiliate_key, referred_person_id, source)
    values ('affiliate', v_aff, v_person, 'affiliate_link') on conflict (referred_person_id) do nothing returning id into v_id;
    if v_id is null then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;
    perform dela_audit('member', v_person, 'referral_claimed', 'referral', v_id::text, jsonb_build_object('kind', 'affiliate'), coalesce(p->>'ip', ''));
    return jsonb_build_object('ok', true, 'status', 'pending', 'kind', 'affiliate', 'data', dela_ref_view(v_person));
  end if;

  if v_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'pick_a_side'); end if;
  if v_source not in ('link', 'typed') then v_source := 'typed'; end if;
  select * into c from referral_codes where code = v_code;
  if c.code is null then return jsonb_build_object('ok', false, 'reason', 'unknown_code'); end if;
  select * into ref from people where id = c.person_id;
  if ref.id = v_person then return jsonb_build_object('ok', false, 'reason', 'own_code'); end if;
  if ref.status <> 'active' or not dela_ref_on(ref.id) then return jsonb_build_object('ok', false, 'reason', 'code_off'); end if;
  if dela_email_norm(ref.email) <> '' and position('@' in ref.email) > 0 and dela_email_norm(ref.email) = dela_email_norm(pr.email) then
    return jsonb_build_object('ok', false, 'reason', 'own_code');
  end if;
  -- The new member joined before the person who invited them: they were not invited by this link
  if ref.registered_at is not null and pr.registered_at < ref.registered_at then return jsonb_build_object('ok', false, 'reason', 'too_late'); end if;

  -- Many claims on one code in a day wait for a person to look
  if (select count(*) from referrals where code = c.code and claimed_at > now() - interval '1 day') >= dela_ref_int('referrals.max_claims_per_code_per_day', 10) then
    v_status := 'review'; v_reason := 'many_claims_in_a_day';
  end if;

  insert into referrals (kind, code, referrer_person_id, referrer_side, affiliate_key, referred_person_id, referred_side, source, status, reason)
  values ('member', c.code, c.person_id, c.side, v_aff, v_person, v_side, v_source, v_status, v_reason)
  on conflict (referred_person_id) do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;

  perform dela_audit('member', v_person, 'referral_claimed', 'referral', v_id::text,
    jsonb_build_object('kind', 'member', 'code', c.code, 'side', v_side, 'source', v_source, 'status', v_status), coalesce(p->>'ip', ''));
  perform dela_emit('referral.claimed', 'member', v_person, 'referral', v_id::text, jsonb_build_object('status', v_status));
  perform dela_notify(jsonb_build_object('person_id', c.person_id, 'side', c.side, 'kind', 'referral', 'email', true, 'link', '/refer',
    'title', dela_first_name(pr.display_name) || ' joined Lawfecta with your link',
    'body', 'You both get credit once they have been on a paid plan for ' || dela_ref_int('referrals.hold_days', 30) || ' days. You can follow it on your Refer and earn page.',
    'dedupe_key', 'ref_joined:' || v_id));
  return jsonb_build_object('ok', true, 'status', v_status, 'kind', 'member', 'data', dela_ref_view(v_person));
end $$;

-- ---------- Rewards ----------

-- Gives both people their credit, once. Called when the hold is over, or by an owner's override.
create or replace function dela_ref_qualify(p_id bigint, p_actor uuid) returns jsonb language plpgsql as $$
declare r referrals; v_amt int; v_left bigint; v_give bigint; v_note text; v_cap bigint := dela_ref_int('referrals.cap_cents_per_year', 0); fr people;
begin
  select * into r from referrals where id = p_id for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.status not in ('pending', 'review') then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  update referrals set status = 'qualified', qualified_at = now(), updated_at = now(), decided_by = coalesce(p_actor, decided_by), decided_at = case when p_actor is not null then now() else decided_at end where id = r.id;
  perform dela_audit(case when p_actor is null then 'worker' else 'staff' end, p_actor, 'referral_qualified', 'referral', r.id::text, jsonb_build_object('kind', r.kind));
  perform dela_emit('referral.qualified', case when p_actor is null then 'system' else 'staff' end, p_actor, 'referral', r.id::text, jsonb_build_object('kind', r.kind));

  if r.kind = 'member' then
    select * into fr from people where id = r.referred_person_id;
    -- The person who referred
    if not exists (select 1 from referral_blocks where person_id = r.referrer_person_id) then
      v_amt := dela_ref_int('referrals.' || r.referrer_side || '.referrer_cents', 0);
      v_left := greatest(v_cap - dela_ref_earned_this_year(r.referrer_person_id, r.referrer_side), 0);
      v_give := least(v_amt, v_left);
      v_note := case when v_give < v_amt then 'Cut to the yearly cap' else '' end;
      if v_give > 0 then
        insert into credit_ledger (person_id, side, amount_cents, kind, referral_id, note, idem_key, created_by)
        values (r.referrer_person_id, r.referrer_side, v_give, 'referral_reward', r.id, v_note, 'ref:' || r.id || ':referrer', p_actor) on conflict (idem_key) do nothing;
      end if;
      perform dela_notify(jsonb_build_object('person_id', r.referrer_person_id, 'side', r.referrer_side, 'kind', 'referral', 'email', true, 'link', '/refer',
        'title', case when v_give > 0 then 'You earned referral credit' else 'Your referral counted' end,
        'body', dela_first_name(fr.display_name) || ' stayed on a paid plan, so your referral counts.' ||
                case when v_give > 0 then ' Your credit is on your ' || initcap(r.referrer_side) || ' side and is ready to use when DELA opens.' else ' You have reached this year''s credit cap.' end,
        'dedupe_key', 'ref_rewarded:' || r.id || ':referrer'));
    end if;
    -- The new member
    if not exists (select 1 from referral_blocks where person_id = r.referred_person_id) then
      v_amt := dela_ref_int('referrals.' || r.referred_side || '.friend_cents', 0);
      v_left := greatest(v_cap - dela_ref_earned_this_year(r.referred_person_id, r.referred_side), 0);
      v_give := least(v_amt, v_left);
      if v_give > 0 then
        insert into credit_ledger (person_id, side, amount_cents, kind, referral_id, note, idem_key, created_by)
        values (r.referred_person_id, r.referred_side, v_give, 'welcome_reward', r.id, case when v_give < v_amt then 'Cut to the yearly cap' else '' end, 'ref:' || r.id || ':friend', p_actor)
        on conflict (idem_key) do nothing;
        perform dela_notify(jsonb_build_object('person_id', r.referred_person_id, 'side', r.referred_side, 'kind', 'referral', 'email', true, 'link', '/refer',
          'title', 'Your welcome credit is ready',
          'body', 'Thanks for staying with Lawfecta. Your welcome credit is on your ' || initcap(r.referred_side) || ' side and is ready to use when DELA opens.',
          'dedupe_key', 'ref_rewarded:' || r.id || ':friend'));
      end if;
    end if;
  end if;

  -- An affiliate's referral (and a member referral that also came through an affiliate link) goes to Partnero
  if r.affiliate_key <> '' and dela_setting_text('referrals.partnero_sync', 'false') = 'true' then
    perform dela_job_enqueue('partnero_sale', jsonb_build_object('referral_id', r.id), now(), 'partnero_sale:' || r.id, r.referred_person_id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Called each time a referred member opens the card or page, with the BD plan from their signed login.
-- Paid on two visits at least hold_days apart earns the reward; a free plan in between starts the wait again.
create or replace function dela_ref_seen(p_person uuid, p_plan text) returns void language plpgsql as $$
declare r referrals; v_hold int := dela_ref_int('referrals.hold_days', 30); v_within int := dela_ref_int('referrals.qualify_within_days', 120);
begin
  select * into r from referrals where referred_person_id = p_person for update;
  if r.id is null or r.status <> 'pending' then return; end if;
  if r.claimed_at < now() - make_interval(days => v_within) then
    update referrals set status = 'expired', reason = 'no_paid_plan_in_time', updated_at = now() where id = r.id;
    perform dela_audit('system', null, 'referral_expired', 'referral', r.id::text, '{}');
    return;
  end if;
  if dela_ref_paid_plan(p_plan) then
    if r.first_paid_seen_at is null then
      update referrals set first_paid_seen_at = now(), last_seen_plan = p_plan, last_seen_at = now(), updated_at = now() where id = r.id;
    else
      update referrals set last_seen_plan = p_plan, last_seen_at = now(), updated_at = now() where id = r.id;
      if r.first_paid_seen_at <= now() - make_interval(days => v_hold) then perform dela_ref_qualify(r.id, null); end if;
    end if;
  else
    update referrals set first_paid_seen_at = null, last_seen_plan = coalesce(p_plan, ''), last_seen_at = now(), updated_at = now() where id = r.id;
  end if;
end $$;

-- Run by the worker: referrals with no paid plan in time expire even if the member never comes back
create or replace function dela_ref_expire() returns int language plpgsql as $$
declare n int;
begin
  -- While the program is off nobody can be seen on a paid plan, so nothing expires either
  if coalesce((select state from feature_switches where key = 'referrals'), 'off') = 'off' then return 0; end if;
  with u as (
    update referrals set status = 'expired', reason = 'no_paid_plan_in_time', updated_at = now()
    where status = 'pending' and claimed_at < now() - make_interval(days => dela_ref_int('referrals.qualify_within_days', 120)) returning id)
  select count(*) into n from u;
  if n > 0 then perform dela_audit('worker', null, 'referrals_expired', 'referral', '', jsonb_build_object('count', n)); end if;
  return n;
end $$;

-- What the worker sends to Partnero for one referral
create or replace function dela_ref_partnero_load(p_id bigint) returns jsonb language plpgsql stable as $$
declare r referrals; pr people;
begin
  select * into r from referrals where id = p_id;
  if r.id is null or r.affiliate_key = '' then return null; end if;
  select * into pr from people where id = r.referred_person_id;
  return jsonb_build_object('referral_id', r.id, 'status', r.status, 'affiliate_key', r.affiliate_key,
    'customer_key', 'bd-' || pr.bd_member_id, 'name', pr.display_name, 'email', pr.email,
    'amount_cents', coalesce((dela_setting('referrals.affiliate_sale_cents') ->> r.last_seen_plan)::int, 0),
    'sync', dela_setting_text('referrals.partnero_sync', 'false') = 'true');
end $$;

-- ---------- Lawfecta Team ----------

create or replace function dela_admin_referrals(p_actor uuid) returns jsonb language plpgsql stable as $$
begin
  perform dela_require_staff(p_actor, array['support', 'finance', 'reviewer']);
  return jsonb_build_object(
    'switch', (select state from feature_switches where key = 'referrals'),
    'partnero_sync', dela_setting_text('referrals.partnero_sync', 'false') = 'true',
    'counts', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from referrals group by status) t), '{}'),
    'credit', jsonb_build_object(
      'attorney', coalesce((select sum(amount_cents) from credit_ledger where side = 'attorney'), 0),
      'freelancer', coalesce((select sum(amount_cents) from credit_ledger where side = 'freelancer'), 0)),
    'links', (select count(*) from referral_codes),
    'referrals', coalesce((select jsonb_agg(x order by x->>'claimed_at' desc) from (
        select jsonb_build_object('id', r.id, 'kind', r.kind, 'code', r.code, 'status', r.status, 'status_text', dela_ref_status_text(r.status), 'reason', r.reason,
          'referrer', case when a.id is null then null else jsonb_build_object('name', a.display_name, 'bd_member_id', a.bd_member_id, 'side', r.referrer_side) end,
          'affiliate_key', r.affiliate_key,
          'friend', jsonb_build_object('name', f.display_name, 'bd_member_id', f.bd_member_id, 'side', r.referred_side, 'email', f.email),
          'claimed_at', r.claimed_at, 'first_paid_seen_at', r.first_paid_seen_at, 'last_seen_plan', r.last_seen_plan, 'qualified_at', r.qualified_at) as x
        from referrals r join people f on f.id = r.referred_person_id left join people a on a.id = r.referrer_person_id
        order by r.claimed_at desc limit 200) t), '[]'),
    'ledger', coalesce((select jsonb_agg(x order by (x->>'id')::bigint desc) from (
        select jsonb_build_object('id', l.id, 'name', p.display_name, 'bd_member_id', p.bd_member_id, 'side', l.side, 'amount_cents', l.amount_cents,
          'kind', l.kind, 'referral_id', l.referral_id, 'note', l.note, 'at', l.created_at) as x
        from credit_ledger l join people p on p.id = l.person_id order by l.id desc limit 200) t), '[]'),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('name', p.display_name, 'bd_member_id', p.bd_member_id, 'reason', b.reason, 'at', b.blocked_at))
        from referral_blocks b join people p on p.id = b.person_id), '[]'));
end $$;

-- approve (a flagged referral goes back to waiting), reject, reverse (take credit back), qualify (owner override)
create or replace function dela_admin_referral_decide(p_actor uuid, p_id bigint, p_action text, p_reason text) returns jsonb language plpgsql as $$
declare r referrals; l record; v jsonb;
begin
  perform dela_require_staff(p_actor, case when p_action in ('reverse', 'qualify') then array[]::text[] else array['support', 'reviewer'] end);
  if coalesce(trim(p_reason), '') = '' then return jsonb_build_object('ok', false, 'reason', 'reason_needed'); end if;
  select * into r from referrals where id = p_id for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_action = 'approve' then
    if r.status <> 'review' then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
    update referrals set status = 'pending', reason = '', decided_by = p_actor, decided_at = now(), updated_at = now() where id = r.id;
  elsif p_action = 'reject' then
    if r.status not in ('pending', 'review') then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
    update referrals set status = 'rejected', reason = left(p_reason, 300), decided_by = p_actor, decided_at = now(), updated_at = now() where id = r.id;
  elsif p_action = 'qualify' then
    v := dela_ref_qualify(r.id, p_actor);
    if not (v->>'ok')::boolean then return v; end if;
  elsif p_action = 'reverse' then
    if r.status <> 'qualified' then return jsonb_build_object('ok', false, 'reason', 'not_qualified'); end if;
    update referrals set status = 'reversed', reason = left(p_reason, 300), decided_by = p_actor, decided_at = now(), updated_at = now() where id = r.id;
    for l in select * from credit_ledger where referral_id = r.id and kind in ('referral_reward', 'welcome_reward') loop
      insert into credit_ledger (person_id, side, amount_cents, kind, referral_id, note, idem_key, created_by)
      values (l.person_id, l.side, -l.amount_cents, 'reversal', r.id, left(p_reason, 300), 'rev:' || l.id, p_actor) on conflict (idem_key) do nothing;
    end loop;
    if r.affiliate_key <> '' and dela_setting_text('referrals.partnero_sync', 'false') = 'true' then
      perform dela_job_enqueue('partnero_refund', jsonb_build_object('referral_id', r.id), now(), 'partnero_refund:' || r.id, r.referred_person_id);
    end if;
  else
    return jsonb_build_object('ok', false, 'reason', 'bad_action');
  end if;
  perform dela_audit('staff', p_actor, 'referral_' || p_action, 'referral', r.id::text, jsonb_build_object('reason', left(p_reason, 300), 'from', r.status));
  return jsonb_build_object('ok', true);
end $$;

-- A correction to someone's credit. Owner only, with a reason, once per idempotency key.
create or replace function dela_admin_credit_adjust(p_actor uuid, p_bd bigint, p_side text, p_cents bigint, p_reason text, p_idem text) returns jsonb language plpgsql as $$
declare v_person uuid; v_id bigint;
begin
  perform dela_require_staff(p_actor, array[]::text[]);
  if coalesce(trim(p_reason), '') = '' then return jsonb_build_object('ok', false, 'reason', 'reason_needed'); end if;
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  if p_cents is null or p_cents = 0 or abs(p_cents) > 100000 then return jsonb_build_object('ok', false, 'reason', 'bad_amount'); end if;
  if coalesce(p_idem, '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select id into v_person from people where bd_member_id = p_bd;
  if v_person is null then return jsonb_build_object('ok', false, 'reason', 'never_signed_in'); end if;
  if p_cents < 0 and dela_ref_balance(v_person, p_side) + p_cents < 0 then return jsonb_build_object('ok', false, 'reason', 'below_zero'); end if;
  insert into credit_ledger (person_id, side, amount_cents, kind, note, idem_key, created_by)
  values (v_person, p_side, p_cents, 'adjustment', left(p_reason, 300), 'adj:' || left(p_idem, 80), p_actor) on conflict (idem_key) do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', true, 'repeat', true); end if;
  perform dela_audit('staff', p_actor, 'credit_adjusted', 'person', v_person::text, jsonb_build_object('side', p_side, 'cents', p_cents, 'reason', left(p_reason, 300)));
  return jsonb_build_object('ok', true, 'balance_cents', dela_ref_balance(v_person, p_side));
end $$;

create or replace function dela_admin_referral_block(p_actor uuid, p_bd bigint, p_blocked boolean, p_reason text) returns jsonb language plpgsql as $$
declare v_person uuid;
begin
  perform dela_require_staff(p_actor, array['support']);
  if coalesce(trim(p_reason), '') = '' then return jsonb_build_object('ok', false, 'reason', 'reason_needed'); end if;
  select id into v_person from people where bd_member_id = p_bd;
  if v_person is null then return jsonb_build_object('ok', false, 'reason', 'never_signed_in'); end if;
  if p_blocked then
    insert into referral_blocks (person_id, reason, blocked_by) values (v_person, left(p_reason, 300), p_actor)
    on conflict (person_id) do update set reason = excluded.reason, blocked_by = excluded.blocked_by, blocked_at = now();
  else
    delete from referral_blocks where person_id = v_person;
  end if;
  perform dela_audit('staff', p_actor, case when p_blocked then 'referral_blocked' else 'referral_unblocked' end, 'person', v_person::text, jsonb_build_object('reason', left(p_reason, 300)));
  return jsonb_build_object('ok', true);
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
