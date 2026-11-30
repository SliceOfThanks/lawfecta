-- Step 97b: custom plans that lower the fee (docs/briefs/step-97b-custom-plans.md).
-- Stacey 2026-11-28: "we do need to make it easy to custom create plans that lower it".
-- A custom plan is a name and a lower platform fee for one side. It sits on top of whatever standard plan the member
-- has: the standard plan still sets the price and every limit, the custom plan sets only the fee. The eight standard
-- plans keep the fee of the two settings and cannot drift (step 97a). The fee of a custom plan is fixed once it is
-- approved; to change it, retire the plan and make a new one. An agreement keeps the fees written into it when it
-- was drafted, as before. Additive: one table, three columns, new functions; dela_plan_fee_bps, dela_plan_for_bd,
-- dela_plan_sync_apply, dela_subscription keep their arguments and gain the custom plan.

create table if not exists custom_plans (
  code text primary key check (code ~ '^c_[a-z0-9_]{2,40}$'),
  side text not null check (side in ('attorney', 'freelancer')),
  name text not null check (length(btrim(name)) between 2 and 80),
  fee_bps int not null check (fee_bps between 0 and 5000),
  -- Only for a plan linked to a website plan: the standard DELA plan that website plan gives
  base_code text references plans(code),
  bd_plan_id bigint unique,
  ends_on date,
  status text not null default 'draft' check (status in ('draft', 'approved', 'retired')),
  note text not null default '',
  created_by uuid references people(id),
  approved_by uuid references people(id),
  approved_at timestamptz,
  retired_at timestamptz,
  created_at timestamptz not null default now()
);
alter table custom_plans enable row level security;

alter table side_profiles add column if not exists custom_plan text references custom_plans(code);
alter table side_profiles add column if not exists custom_source text check (custom_source in ('staff', 'bd'));
alter table side_profiles add column if not exists custom_given_at timestamptz;
create index if not exists side_profiles_custom_plan on side_profiles (custom_plan) where custom_plan is not null;

-- The custom plan that counts for a member right now: approved and not past its end date
create or replace function dela_custom_plan_of(p_person uuid, p_side text) returns custom_plans language sql stable set search_path = public, extensions, pg_temp as $$
  select cp.* from side_profiles sp join custom_plans cp on cp.code = sp.custom_plan
  where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed' and cp.side = p_side
    and cp.status = 'approved' and (cp.ends_on is null or cp.ends_on >= (now() at time zone 'America/Chicago')::date)
$$;
revoke all on function dela_custom_plan_of(uuid, text) from public, anon, authenticated;

-- The fee a member is charged on a side. Standard plans: the setting. A custom plan: its own fee, never above the setting.
create or replace function dela_plan_fee_bps(p_person uuid, p_side text) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select least(coalesce((dela_custom_plan_of(p_person, p_side)).fee_bps, dela_fee_charged(p_side)), dela_fee_charged(p_side))
$$;
revoke all on function dela_plan_fee_bps(uuid, text) from public, anon, authenticated;
grant execute on function dela_plan_fee_bps(uuid, text) to service_role;

-- ---------- Website plans ----------

-- A website plan linked to a custom plan gives that custom plan's standard DELA plan
create or replace function dela_plan_for_bd(p_bd bigint) returns plans language sql stable set search_path = public, extensions, pg_temp as $$
  select pl.* from plans pl
  where pl.bd_plan_id = p_bd
     or (not exists (select 1 from plans x where x.bd_plan_id = p_bd) and pl.code = dela_setting('bd.plan_aliases') ->> p_bd::text)
     or (not exists (select 1 from plans x where x.bd_plan_id = p_bd) and (dela_setting('bd.plan_aliases') ->> p_bd::text) is null
         and pl.code = (select cp.base_code from custom_plans cp where cp.bd_plan_id = p_bd and cp.status = 'approved'))
  order by (pl.bd_plan_id = p_bd) desc nulls last limit 1
$$;
revoke all on function dela_plan_for_bd(bigint) from public, anon, authenticated;
grant execute on function dela_plan_for_bd(bigint) to service_role;

-- Puts a member on the custom plan their website plan is linked to, and takes them off one that came from a website
-- plan they no longer have. A custom plan the owner gave by hand is never touched here.
create or replace function dela_custom_plan_bd(p_person uuid, p_bd_plan bigint) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare cp custom_plans; n int;
begin
  if p_person is null or p_bd_plan is null then return; end if;
  select * into cp from custom_plans where bd_plan_id = p_bd_plan and status = 'approved';
  update side_profiles set custom_plan = null, custom_source = null, custom_given_at = null, updated_at = now()
    where person_id = p_person and custom_source = 'bd' and custom_plan is distinct from cp.code;
  get diagnostics n = row_count;
  if n > 0 then perform dela_audit('system', null, 'custom_plan_taken', 'person', p_person::text, jsonb_build_object('why', 'website plan changed', 'bd_plan_id', p_bd_plan)); end if;
  if cp.code is null then return; end if;
  update side_profiles set custom_plan = cp.code, custom_source = 'bd', custom_given_at = now(), updated_at = now()
    where person_id = p_person and side = cp.side and custom_plan is null;
  get diagnostics n = row_count;
  if n > 0 then perform dela_audit('system', null, 'custom_plan_given', 'person', p_person::text, jsonb_build_object('plan', cp.code, 'fee_bps', cp.fee_bps, 'why', 'website plan', 'bd_plan_id', p_bd_plan)); end if;
end $$;
revoke all on function dela_custom_plan_bd(uuid, bigint) from public, anon, authenticated;

create or replace function dela_plan_sync_apply(p_person uuid, p_bd_plan bigint) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_plan plans; v_before text; v_after text;
begin
  v_plan := dela_plan_for_bd(p_bd_plan);
  if v_plan.code is null then
    perform dela_custom_plan_bd(p_person, p_bd_plan);
    return jsonb_build_object('ok', true, 'changed', false, 'reason', 'plan_not_linked');
  end if;
  select plan_code into v_before from side_profiles where person_id = p_person and side = v_plan.side;
  perform dela_ensure_side(p_person, v_plan.side, v_plan.code, 'bd');
  perform dela_custom_plan_bd(p_person, p_bd_plan);
  select plan_code into v_after from side_profiles where person_id = p_person and side = v_plan.side;
  if v_before is distinct from v_after then
    perform dela_audit('system', null, 'plan_synced', 'person', p_person::text, jsonb_build_object('from', v_before, 'to', v_after, 'bd_plan_id', p_bd_plan));
  end if;
  return jsonb_build_object('ok', true, 'changed', v_before is distinct from v_after, 'from', v_before, 'to', v_after);
end $$;
revoke all on function dela_plan_sync_apply(uuid, bigint) from public, anon, authenticated;
grant execute on function dela_plan_sync_apply(uuid, bigint) to service_role;

-- Sign-in: the same step, right after the member's standard plan is set from their website plan
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_exchange(jsonb)'::regprocedure) into v_src;
  if position('dela_custom_plan_bd' in v_src) > 0 then return; end if;
  v_new := replace(v_src, $a$if v_plan.code is not null then perform dela_ensure_side(v_person.id, v_plan.side, v_plan.code, 'bd'); end if;$a$,
    $b$if v_plan.code is not null then perform dela_ensure_side(v_person.id, v_plan.side, v_plan.code, 'bd'); end if;
    perform dela_custom_plan_bd(v_person.id, (p->>'bd_plan_id')::bigint);$b$);
  if v_new = v_src then raise exception 'dela_exchange changed; update 0191'; end if;
  execute v_new;
end $$;

-- ---------- The owner's side: make, approve, link, give, take back, retire ----------

create or replace function dela_custom_plan_json(p_code text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('code', cp.code, 'side', cp.side, 'name', cp.name, 'fee_bps', cp.fee_bps, 'standard_fee_bps', dela_fee_charged(cp.side),
    'base_code', cp.base_code, 'base_name', (select name from plans where code = cp.base_code), 'bd_plan_id', cp.bd_plan_id,
    'ends_on', cp.ends_on, 'ended', cp.ends_on is not null and cp.ends_on < (now() at time zone 'America/Chicago')::date,
    'status', cp.status, 'note', cp.note, 'created_at', cp.created_at, 'approved_at', cp.approved_at, 'retired_at', cp.retired_at,
    'members', coalesce((select jsonb_agg(jsonb_build_object('bd_member_id', pe.bd_member_id, 'name', coalesce(nullif(pe.display_name, ''), 'Member ' || pe.bd_member_id),
        'plan_name', pl.name, 'source', sp.custom_source, 'given_at', sp.custom_given_at) order by sp.custom_given_at desc)
      from side_profiles sp join people pe on pe.id = sp.person_id left join plans pl on pl.code = sp.plan_code
      where sp.custom_plan = cp.code and sp.status <> 'closed'), '[]'))
  from custom_plans cp where cp.code = p_code
$$;
revoke all on function dela_custom_plan_json(text) from public, anon, authenticated;

create or replace function dela_admin_custom_plans(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  return jsonb_build_object('ok', true,
    'standard', jsonb_build_object('attorney', dela_fee_charged('attorney'), 'freelancer', dela_fee_charged('freelancer')),
    'bases', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'side', side, 'name', name) order by side, sort), '[]') from plans),
    'plans', (select coalesce(jsonb_agg(dela_custom_plan_json(code) order by (status = 'retired'), created_at desc), '[]') from custom_plans));
end $$;
revoke all on function dela_admin_custom_plans(uuid) from public, anon, authenticated;

-- p: side, name, fee_bps, ends_on (optional, YYYY-MM-DD), note (optional). Saved as a draft; nobody gets it yet.
create or replace function dela_admin_custom_plan_create(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_side text := p->>'side'; v_name text := btrim(coalesce(p->>'name', '')); v_fee int; v_end date; v_code text; v_std int; n int := 1;
begin
  perform dela_require_staff(p_actor, '{}');
  if v_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  if length(v_name) < 2 or length(v_name) > 80 then return jsonb_build_object('ok', false, 'reason', 'bad_name'); end if;
  if exists (select 1 from custom_plans where lower(name) = lower(v_name) and side = v_side and status <> 'retired')
     or exists (select 1 from plans where lower(name) = lower(v_name)) then return jsonb_build_object('ok', false, 'reason', 'name_in_use'); end if;
  if coalesce(p->>'fee_bps', '') !~ '^[0-9]{1,4}$' then return jsonb_build_object('ok', false, 'reason', 'bad_fee'); end if;
  v_fee := (p->>'fee_bps')::int; v_std := dela_fee_charged(v_side);
  -- A custom plan is for a lower fee. The standard fee, or more, is what every standard plan already has.
  if v_fee >= v_std then return jsonb_build_object('ok', false, 'reason', 'fee_not_lower', 'fee_bps', v_std); end if;
  if coalesce(p->>'ends_on', '') <> '' then
    if (p->>'ends_on') !~ '^\d{4}-\d{2}-\d{2}$' then return jsonb_build_object('ok', false, 'reason', 'bad_date'); end if;
    begin v_end := (p->>'ends_on')::date; exception when others then return jsonb_build_object('ok', false, 'reason', 'bad_date'); end;
    if v_end < (now() at time zone 'America/Chicago')::date then return jsonb_build_object('ok', false, 'reason', 'date_passed'); end if;
  end if;
  v_code := 'c_' || left(btrim(regexp_replace(lower(v_name), '[^a-z0-9]+', '_', 'g'), '_'), 30);
  if v_code !~ '^c_[a-z0-9_]{2,40}$' then v_code := 'c_plan'; end if;
  while exists (select 1 from custom_plans where code = v_code || case when n = 1 then '' else '_' || n end) loop n := n + 1; end loop;
  v_code := v_code || case when n = 1 then '' else '_' || n end;
  insert into custom_plans (code, side, name, fee_bps, ends_on, note, created_by) values (v_code, v_side, v_name, v_fee, v_end, left(coalesce(p->>'note', ''), 500), p_actor);
  perform dela_audit('staff', p_actor, 'custom_plan_draft', 'custom_plan', v_code, jsonb_build_object('side', v_side, 'name', v_name, 'fee_bps', v_fee, 'ends_on', v_end));
  return jsonb_build_object('ok', true, 'code', v_code, 'plan', dela_custom_plan_json(v_code));
end $$;
revoke all on function dela_admin_custom_plan_create(uuid, jsonb) from public, anon, authenticated;

-- Approving makes the fee real for everyone who has the plan from then on. The fee can no longer be changed.
create or replace function dela_admin_custom_plan_approve(p_actor uuid, p_code text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare cp custom_plans;
begin
  perform dela_require_staff(p_actor, '{}');
  select * into cp from custom_plans where code = p_code for update;
  if cp.code is null or cp.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_a_draft'); end if;
  if cp.fee_bps >= dela_fee_charged(cp.side) then return jsonb_build_object('ok', false, 'reason', 'fee_not_lower', 'fee_bps', dela_fee_charged(cp.side)); end if;
  update custom_plans set status = 'approved', approved_by = p_actor, approved_at = now() where code = p_code;
  insert into decision_log (decision_id, status, approved_at, version, value, note, recorded_by)
  values ('custom_plan:' || p_code, 'C', now(), '1', dela_custom_plan_json(p_code) - 'members', 'Custom plan approved', p_actor);
  perform dela_audit('staff', p_actor, 'custom_plan_approved', 'custom_plan', p_code, jsonb_build_object('fee_bps', cp.fee_bps, 'side', cp.side));
  return jsonb_build_object('ok', true, 'plan', dela_custom_plan_json(p_code));
end $$;
revoke all on function dela_admin_custom_plan_approve(uuid, text) from public, anon, authenticated;

-- A draft is thrown away. An approved plan is retired: its members are charged the standard fee on new agreements
-- from then on, and it is kept for the record.
create or replace function dela_admin_custom_plan_retire(p_actor uuid, p_code text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare cp custom_plans; n int := 0;
begin
  perform dela_require_staff(p_actor, '{}');
  select * into cp from custom_plans where code = p_code for update;
  if cp.code is null or cp.status = 'retired' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if cp.status = 'draft' then
    delete from custom_plans where code = p_code;
    perform dela_audit('staff', p_actor, 'custom_plan_discarded', 'custom_plan', p_code, '{}');
    return jsonb_build_object('ok', true, 'discarded', true);
  end if;
  update side_profiles set custom_plan = null, custom_source = null, custom_given_at = null, updated_at = now() where custom_plan = p_code;
  get diagnostics n = row_count;
  update custom_plans set status = 'retired', retired_at = now(), bd_plan_id = null where code = p_code;
  insert into decision_log (decision_id, status, approved_at, version, value, note, recorded_by)
  values ('custom_plan:' || p_code, 'C', now(), 'retired', dela_custom_plan_json(p_code) - 'members', 'Custom plan retired', p_actor);
  perform dela_audit('staff', p_actor, 'custom_plan_retired', 'custom_plan', p_code, jsonb_build_object('members', n));
  return jsonb_build_object('ok', true, 'members', n);
end $$;
revoke all on function dela_admin_custom_plan_retire(uuid, text) from public, anon, authenticated;

-- Links an approved custom plan to a website plan: everyone on that website plan gets it at their next sign-in.
-- p_bd_plan null takes the link away. p_base is the standard DELA plan that website plan gives.
create or replace function dela_admin_custom_plan_link(p_actor uuid, p_code text, p_bd_plan bigint, p_base text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare cp custom_plans; v_base plans;
begin
  perform dela_require_staff(p_actor, '{}');
  select * into cp from custom_plans where code = p_code for update;
  if cp.code is null or cp.status <> 'approved' then return jsonb_build_object('ok', false, 'reason', 'not_approved'); end if;
  if p_bd_plan is null then
    update custom_plans set bd_plan_id = null, base_code = null where code = p_code;
    perform dela_audit('staff', p_actor, 'custom_plan_linked', 'custom_plan', p_code, jsonb_build_object('bd_plan_id', null));
    return jsonb_build_object('ok', true, 'plan', dela_custom_plan_json(p_code));
  end if;
  if p_bd_plan <= 0 then return jsonb_build_object('ok', false, 'reason', 'bad_plan_number'); end if;
  select * into v_base from plans where code = p_base;
  if v_base.code is null or v_base.side <> cp.side then return jsonb_build_object('ok', false, 'reason', 'bad_plan'); end if;
  -- A website plan that already gives a standard DELA plan stays as it is: it cannot also give a lower fee by accident
  if exists (select 1 from plans where bd_plan_id = p_bd_plan) or (dela_setting('bd.plan_aliases') ->> p_bd_plan::text) is not null
     or exists (select 1 from custom_plans where bd_plan_id = p_bd_plan and code <> p_code) then
    return jsonb_build_object('ok', false, 'reason', 'bd_plan_in_use');
  end if;
  update custom_plans set bd_plan_id = p_bd_plan, base_code = p_base where code = p_code;
  perform dela_audit('staff', p_actor, 'custom_plan_linked', 'custom_plan', p_code, jsonb_build_object('bd_plan_id', p_bd_plan, 'base', p_base));
  return jsonb_build_object('ok', true, 'plan', dela_custom_plan_json(p_code));
end $$;
revoke all on function dela_admin_custom_plan_link(uuid, text, bigint, text) from public, anon, authenticated;

-- Gives one member the plan by hand (p_code null takes it back). The member keeps their own standard plan.
create or replace function dela_admin_custom_plan_give(p_actor uuid, p_bd bigint, p_side text, p_code text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare cp custom_plans; v_person uuid; v_was text;
begin
  perform dela_require_staff(p_actor, '{}');
  select id into v_person from people where bd_member_id = p_bd;
  if v_person is null then return jsonb_build_object('ok', false, 'reason', 'no_member'); end if;
  select custom_plan into v_was from side_profiles where person_id = v_person and side = p_side and status <> 'closed';
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_side'); end if;
  if p_code is null then
    if v_was is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    update side_profiles set custom_plan = null, custom_source = null, custom_given_at = null, updated_at = now() where person_id = v_person and side = p_side;
    perform dela_audit('staff', p_actor, 'custom_plan_taken', 'person', v_person::text, jsonb_build_object('plan', v_was, 'side', p_side));
    return jsonb_build_object('ok', true, 'taken', v_was);
  end if;
  select * into cp from custom_plans where code = p_code;
  if cp.code is null or cp.status <> 'approved' then return jsonb_build_object('ok', false, 'reason', 'not_approved'); end if;
  if cp.side <> p_side then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  update side_profiles set custom_plan = p_code, custom_source = 'staff', custom_given_at = now(), updated_at = now() where person_id = v_person and side = p_side;
  perform dela_audit('staff', p_actor, 'custom_plan_given', 'person', v_person::text, jsonb_build_object('plan', p_code, 'fee_bps', cp.fee_bps, 'side', p_side, 'was', v_was));
  return jsonb_build_object('ok', true, 'plan', dela_custom_plan_json(p_code));
end $$;
revoke all on function dela_admin_custom_plan_give(uuid, bigint, text, text) from public, anon, authenticated;

-- ---------- What the member sees ----------

-- The Subscription page: the same answer as before, plus the fee this member is charged and their custom plan
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_subscription(uuid,text)'::regprocedure) into v_src;
  if position('dela_custom_plan_of' in v_src) > 0 then return; end if;
  v_new := replace(v_src, $a$'warn_pct', dela_int_setting('usage.warn_pct', 80),$a$,
    $b$'warn_pct', dela_int_setting('usage.warn_pct', 80),
    'fee_bps', dela_plan_fee_bps(p_person, p_side), 'standard_fee_bps', dela_fee_charged(p_side),
    'custom', (select jsonb_build_object('name', c.name, 'fee_bps', least(c.fee_bps, dela_fee_charged(p_side)), 'ends_on', c.ends_on) from dela_custom_plan_of(p_person, p_side) c where c.code is not null),$b$);
  if v_new = v_src then raise exception 'dela_subscription changed; update 0191'; end if;
  execute v_new;
end $$;

-- The six-hour check: an approved custom plan whose fee is no longer lower than the standard fee (the setting was lowered)
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_health_db()'::regprocedure) into v_src;
  if position('custom_fee_not_lower' in v_src) > 0 then return; end if;
  v_new := replace(v_src, $a$  select count(*) into n from plan_versions pv join plans pl on pl.code = pv.plan_code where pv.status = 'approved' and pv.fee_bps <> dela_fee_charged(pl.side);$a$,
    $b$  select count(*) into n from custom_plans cp where cp.status = 'approved' and cp.fee_bps >= dela_fee_charged(cp.side);
  if n > 0 then v := v || jsonb_build_object('code', 'custom_fee_not_lower', 'title', n || ' custom plan' || case when n = 1 then ' has' else 's have' end || ' a fee that is not lower than the standard fee',
    'body', 'Open the admin area, Plans, "Custom plans". Members on such a plan are charged the standard fee. Retire the plan, or make a new one with a lower fee.'); end if;
  select count(*) into n from plan_versions pv join plans pl on pl.code = pv.plan_code where pv.status = 'approved' and pv.fee_bps <> dela_fee_charged(pl.side);$b$);
  if v_new = v_src then raise exception 'dela_health_db changed; update 0191'; end if;
  execute v_new;
end $$;
