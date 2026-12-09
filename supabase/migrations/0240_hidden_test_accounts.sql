-- Step 111: hidden test accounts (docs/briefs/step-111-hidden-test-accounts.md).
-- Stacey 2026-12-09: test accounts that ChatGPT can test with, that are not shown to members, only to the admins
-- (stacey, michelle, hello@teamlawfecta), and are never recommended. "They only see each other in recommendations and
-- the Talent directory."
-- A test account:
--   is left out of Talent and of every recommendation (a gig's matches, Recommended gigs, Open gigs on Work, gig alerts)
--   for anyone but the admins and the other test accounts, and sees only those people there itself;
--   is a test member for good (step 95: checks passed by DELA, never pays or sets up payouts, the "staff" switches).
-- Admins: the Lawfecta Team (staff_roles) and the short list test_viewers.
-- Additive: two tables, new functions, and five existing functions patched in place (pattern of 0099). Safe to run twice.

create table if not exists test_accounts (
  id bigserial primary key,
  email text check (email is null or email = lower(email)),
  bd_member_id bigint check (bd_member_id is null or bd_member_id > 0),
  plan_code text references plans(code),
  note text not null default '',
  added_at timestamptz not null default now(),
  removed_at timestamptz,
  check (email is not null or bd_member_id is not null)
);
create unique index if not exists test_accounts_email on test_accounts (email) where removed_at is null and email is not null;
create unique index if not exists test_accounts_bd on test_accounts (bd_member_id) where removed_at is null and bd_member_id is not null;
alter table test_accounts enable row level security;

create table if not exists test_viewers (
  id bigserial primary key,
  person_id uuid not null references people(id),
  note text not null default '',
  added_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index if not exists test_viewers_person on test_viewers (person_id) where removed_at is null;
alter table test_viewers enable row level security;

create or replace function dela_test_account(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from test_accounts t join people pe on pe.id = p_person
    where t.removed_at is null and (t.bd_member_id = pe.bd_member_id or (t.email is not null and t.email = lower(pe.email) and t.bd_member_id is null)))
$$;
revoke all on function dela_test_account(uuid) from public, anon, authenticated;

create or replace function dela_test_viewer(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_is_staff(p_person) or exists (select 1 from test_viewers v where v.person_id = p_person and v.removed_at is null)
$$;
revoke all on function dela_test_viewer(uuid) from public, anon, authenticated;

-- May the viewer see the other person in Talent and in recommendations? Members and test accounts are two separate
-- worlds; the admins see both and are seen by both.
create or replace function dela_can_see(p_viewer uuid, p_other uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select case
    when p_viewer is null or p_other is null then true
    when dela_test_account(p_other) then dela_test_account(p_viewer) or dela_test_viewer(p_viewer)
    when dela_test_account(p_viewer) then dela_test_viewer(p_other)
    else true end
$$;
revoke all on function dela_can_see(uuid, uuid) from public, anon, authenticated;

-- A test account is a test member (step 95) for as long as it is marked, with no end date
create or replace function dela_test_member(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from test_members t join people pe on lower(pe.email) = t.email
    where pe.id = p_person and t.expires_at > now() and (t.bd_member_id is null or t.bd_member_id = pe.bd_member_id))
    or dela_test_account(p_person)
$$;
revoke all on function dela_test_member(uuid) from public, anon, authenticated;

-- The plan named on the entry and a place on the Access list, the moment the workspace is made. Safe to run any number of times.
create or replace function dela_test_account_apply(p_person uuid) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare t test_accounts; pe people; v_side text;
begin
  select * into pe from people where id = p_person;
  if pe.id is null then return; end if;
  select * into t from test_accounts where removed_at is null
    and (bd_member_id = pe.bd_member_id or (email is not null and email = lower(coalesce(pe.email, '')) and bd_member_id is null)) limit 1;
  if t.id is null then return; end if;
  if t.bd_member_id is null and pe.bd_member_id is not null then
    -- The first website account to arrive with the email is the only one the entry serves from then on
    update test_accounts set bd_member_id = pe.bd_member_id where id = t.id;
    perform dela_audit('system', null, 'test_account_started', 'person', pe.id::text, jsonb_build_object('entry', t.id));
  end if;
  if t.plan_code is not null then
    -- The workspace is made here, since the website plan of a hidden test account is not one DELA lists
    select side into v_side from plans where code = t.plan_code;
    if not exists (select 1 from side_profiles where person_id = pe.id and side = v_side and plan_code = t.plan_code and plan_source = 'staff_grant') then
      perform dela_ensure_side(pe.id, v_side, t.plan_code, 'staff_grant');
    end if;
  end if;
  if pe.bd_member_id is not null and not exists (select 1 from access_list where bd_member_id = pe.bd_member_id and channel = 'access' and revoked_at is null) then
    insert into access_list (bd_member_id, channel, note) values (pe.bd_member_id, 'access', 'Test account, added by DELA');
  end if;
end $$;
revoke all on function dela_test_account_apply(uuid) from public, anon, authenticated;

create or replace function dela_test_on_person() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
declare v uuid;
begin
  -- One function for two tables: the row is read by name, since only one of the two columns exists on each
  v := (to_jsonb(new) ->> case when tg_table_name = 'people' then 'id' else 'person_id' end)::uuid;
  perform dela_test_apply(v);
  perform dela_test_account_apply(v);
  return null;
end $$;
revoke all on function dela_test_on_person() from public, anon, authenticated;

-- The owner marks an account by email (before it signs up) or by website member id (one that exists)
create or replace function dela_test_account_add(p_email text, p_bd bigint, p_plan text, p_note text default '') returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_email text := nullif(lower(btrim(coalesce(p_email, ''))), ''); v_id bigint; pe people;
begin
  if v_email is null and coalesce(p_bd, 0) <= 0 then return jsonb_build_object('ok', false, 'reason', 'email_or_member_needed'); end if;
  if p_plan is not null and not exists (select 1 from plans where code = p_plan) then return jsonb_build_object('ok', false, 'reason', 'bad_plan'); end if;
  select id into v_id from test_accounts where removed_at is null and ((v_email is not null and email = v_email) or (p_bd > 0 and bd_member_id = p_bd)) limit 1;
  if v_id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'id', v_id); end if;
  insert into test_accounts (email, bd_member_id, plan_code, note) values (v_email, nullif(p_bd, 0), p_plan, left(coalesce(p_note, ''), 200)) returning id into v_id;
  perform dela_audit('system', null, 'test_account_marked', 'test_account', v_id::text, jsonb_build_object('email', v_email, 'bd', p_bd, 'plan', p_plan));
  for pe in select * from people where (p_bd > 0 and bd_member_id = p_bd) or (v_email is not null and lower(email) = v_email) loop
    perform dela_test_account_apply(pe.id);
  end loop;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function dela_test_account_add(text, bigint, text, text) from public, anon, authenticated;

create or replace function dela_test_account_remove(p_id bigint) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  update test_accounts set removed_at = now() where id = p_id and removed_at is null;
  if not found then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  perform dela_audit('system', null, 'test_account_unmarked', 'test_account', p_id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_test_account_remove(bigint) from public, anon, authenticated;

create or replace function dela_test_viewer_set(p_bd bigint, p_on boolean, p_note text default '') returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v uuid;
begin
  select id into v from people where bd_member_id = p_bd;
  if v is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_on then
    if exists (select 1 from test_viewers where person_id = v and removed_at is null) then return jsonb_build_object('ok', true, 'duplicate', true); end if;
    insert into test_viewers (person_id, note) values (v, left(coalesce(p_note, ''), 200));
  else
    update test_viewers set removed_at = now() where person_id = v and removed_at is null;
    if not found then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  end if;
  perform dela_audit('system', null, case when p_on then 'test_viewer_added' else 'test_viewer_removed' end, 'person', v::text, jsonb_build_object('bd', p_bd));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_test_viewer_set(bigint, boolean, text) from public, anon, authenticated;

-- The five places: Talent, a gig's matches (made and shown), the freelancer's Work lists and the gig alerts
do $$
declare r record; v_def text; v_new text;
begin
  for r in select * from (values
    ('dela_talent_search(uuid, jsonb)', 'sp.person_id <> p_person and not dela_has_hold(sp.person_id)',
      'sp.person_id <> p_person and not dela_has_hold(sp.person_id) and dela_can_see(p_person, sp.person_id)'),
    ('dela_gig_match_refresh(uuid)', 'and sp.person_id <> g.created_by and not dela_has_hold(sp.person_id)',
      'and sp.person_id <> g.created_by and not dela_has_hold(sp.person_id) and dela_can_see(g.created_by, sp.person_id) and dela_can_see(sp.person_id, g.created_by)'),
    ('dela_gig_matches(uuid, uuid, boolean)', 'where m.gig_id = p_gig order by',
      'where m.gig_id = p_gig and dela_can_see(p_person, m.person_id) order by'),
    ('dela_work(uuid)', 'where m.person_id = p_person and g.status = ''open''',
      'where m.person_id = p_person and g.status = ''open'' and dela_can_see(p_person, g.created_by)'),
    ('dela_work(uuid)', 'where g.status = ''open'' and g.visibility = ''public'' and not g.paused_by_team',
      'where g.status = ''open'' and g.visibility = ''public'' and not g.paused_by_team and dela_can_see(p_person, g.created_by)'),
    ('dela_gig_alerts_send(jsonb)', 'where gm.gig_id = g.id and cardinality(gm.reasons) >= v_min',
      'where gm.gig_id = g.id and cardinality(gm.reasons) >= v_min and dela_can_see(gm.person_id, g.created_by) and dela_can_see(g.created_by, gm.person_id)')
  ) x(fn, old, new) loop
    v_def := pg_get_functiondef(r.fn::regprocedure);
    if position(r.new in v_def) > 0 then continue; end if;
    v_new := replace(v_def, r.old, r.new);
    if v_new = v_def then raise exception '%: anchor not found', r.fn; end if;
    execute v_new;
  end loop;
end $$;
revoke all on function dela_talent_search(uuid, jsonb) from public, anon, authenticated;
revoke all on function dela_gig_match_refresh(uuid) from public, anon, authenticated;
revoke all on function dela_gig_matches(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function dela_work(uuid) from public, anon, authenticated;
revoke all on function dela_gig_alerts_send(jsonb) from public, anon, authenticated;
