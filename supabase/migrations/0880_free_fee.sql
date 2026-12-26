-- Step 153: a freelancer on Free is hired without a subscription and pays a higher platform fee
-- (Stacey 2026-12-24: "I want to remove that requirement and ... I want their transaction fee that they pay to be
-- 7.5% instead of 5%. But if they're on a paid plan, then they're only paying 5%."). docs/briefs/step-153-free-freelancer-fee.md
-- What changes:
--   1. The fee for a freelancer on Free is its own setting, fee.freelancer_free_bps (7.5%). Paid plans keep
--      fee.freelancer_bps (5%). The attorney side keeps fee.client_bps (5%) on every plan.
--   2. The fee is the one written in the agreement the freelancer signs. It stays for that job: a change order and
--      every later month keep it, whatever plan the freelancer holds later.
--   3. A freelancer who starts a paid plan before signing can have the agreement written again with the lower fee.
--   4. Agreements started before the day in fee.freelancer_free_from keep the paid plans' fee.
--   5. "Free until hired" (step 68) is turned off: fl.hire_min_tier is emptied. Its code stays, unused.
--   6. The Free plan shows 7.5% on the Subscription page; the guard and the six-hour check know the two fees.
-- Additive: two settings, five functions, four functions gain a check, one new version of the Free plan.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('fee.freelancer_free_bps', '750'::jsonb, 'Freelancer-side fee on every transaction, on the Free plan', 'Engagement money', 'basis points', 'C', 'Stacey 2026-12-24 (step 153)',
   'A freelancer on Free is hired without a subscription and pays this fee. Never below fee.freelancer_bps. The fee is the one written in the agreement the freelancer signs and stays for that job.')
on conflict (key) do nothing;
-- The first day: the day this migration runs. Agreements started earlier keep the paid plans' fee.
insert into settings (key, value, label, section, unit, status, source, note) values
  ('fee.freelancer_free_from', to_jsonb(to_char(now() at time zone dela_tz(), 'YYYY-MM-DD')), 'Agreements started on or after this day use the Free plan''s fee for a freelancer on Free', 'Engagement money', '', 'C', 'Claude 2026-12-24 (step 153, question 4)',
   'A date as YYYY-MM-DD. Agreements started before it keep the paid plans'' fee. Empty means every agreement not yet signed.')
on conflict (key) do nothing;
update settings set label = 'Freelancer-side fee on every transaction, on a paid plan (Plus, Pro, Business)', note = 'No paid plan lowers it. A freelancer on Free pays fee.freelancer_free_bps.'
where key = 'fee.freelancer_bps';

-- Free until hired is off: a freelancer on Free signs without a subscription
update settings set value = '""'::jsonb, source = 'Stacey 2026-12-24 (step 153): no subscription is needed to be hired; a freelancer on Free pays a higher platform fee',
  note = 'Empty: the rule is off (Stacey 2026-12-24). It was "plus" from 2026-11-20 to 2026-12-24. Do not turn it back on without Stacey''s word: the Free plan''s fee replaces it.'
where key = 'fl.hire_min_tier' and value is distinct from '""'::jsonb;

-- The Free plan's fee, never below the paid plans' fee
create or replace function dela_fee_free_bps() returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select greatest(dela_int_setting('fee.freelancer_free_bps', dela_int_setting('fee.freelancer_bps', 500)), dela_int_setting('fee.freelancer_bps', 500))
$$;
revoke all on function dela_fee_free_bps() from public, anon, authenticated;

-- The fee a standard plan charges: by side, and for freelancers by Free or paid
create or replace function dela_fee_standard(p_side text, p_tier text) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_side = 'freelancer' and coalesce(p_tier, 'free') = 'free' then dela_fee_free_bps() else dela_fee_charged(p_side) end
$$;
revoke all on function dela_fee_standard(text, text) from public, anon, authenticated;

-- A member's fee today: their plan's fee, or their custom plan's when that is lower
create or replace function dela_plan_fee_bps(p_person uuid, p_side text) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select least(coalesce((dela_custom_plan_of(p_person, p_side)).fee_bps, dela_fee_standard(p_side, dela_side_tier(p_person, p_side))), dela_fee_standard(p_side, dela_side_tier(p_person, p_side)))
$$;
revoke all on function dela_plan_fee_bps(uuid, text) from public, anon, authenticated;
grant execute on function dela_plan_fee_bps(uuid, text) to service_role;

-- The freelancer-side fee an agreement is written with.
-- Signed once: the fee in the last version both signed stays (only a custom plan can lower it).
-- Started before the first day: the paid plans' fee, as before this step.
-- Otherwise: the plan held now by the freelancer the agreement pays (for an agency, its owner).
create or replace function dela_agreement_fl_rate(p_agreement uuid) returns int language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare a agreements; v_from text := btrim(dela_setting_text('fee.freelancer_free_from', '')); v_person uuid; v_custom int; v_paid int := dela_fee_charged('freelancer'); v_pin int; v_day date;
begin
  select * into a from agreements where id = p_agreement;
  if a.id is null then return v_paid; end if;
  v_person := coalesce(dela_agency_owner(a.agency_org), a.freelancer_person);
  v_custom := (dela_custom_plan_of(v_person, 'freelancer')).fee_bps;
  if a.signed_at is not null then
    select coalesce((av.body->'fees'->>'freelancer_plan_bps')::int, case when coalesce((av.body->'fees'->>'bench_waiver')::boolean, false) then null else (av.body->'fees'->>'freelancer_bps')::int end) into v_pin
    from agreement_versions av
    where av.agreement_id = a.id and (select count(distinct s.role) from agreement_signatures s where s.agreement_id = a.id and s.version = av.version) = 2
    order by av.version desc limit 1;
    v_pin := coalesce(v_pin, v_paid);
    return least(v_pin, coalesce(v_custom, v_pin));
  end if;
  -- A bench hire: the agency pays the freelancer's share, at the paid plans' fee whatever plan the freelancer holds
  if dela_bench_hire(a.id) then return least(coalesce(v_custom, v_paid), v_paid); end if;
  -- The first day; a value that is not a real date is read as no first day
  if v_from ~ '^\d{4}-\d{2}-\d{2}$' then
    begin v_day := v_from::date; exception when others then v_day := null; end;
  end if;
  if v_day is not null and a.created_at < v_day::timestamp at time zone dela_tz() then
    return least(coalesce(v_custom, v_paid), v_paid);
  end if;
  return dela_plan_fee_bps(v_person, 'freelancer');
end $$;
revoke all on function dela_agreement_fl_rate(uuid) from public, anon, authenticated;
grant execute on function dela_agreement_fl_rate(uuid) to service_role;

-- Before both have signed: does the fee written in the agreement still fit the freelancer's plan?
-- The fee is fixed at the freelancer's own signature. Until they sign, the agreement must hold the fee of the plan
-- they hold now ("must": they cannot sign until it is written again, higher or lower). After they signed and before
-- the attorney did, it can still be written again with a lower fee, never a higher one.
create or replace function dela_agreement_fee_update(p_agreement uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare a agreements; av agreement_versions; v_body int; v_now int; v_fl boolean;
begin
  select * into a from agreements where id = p_agreement;
  if a.id is null or a.signed_at is not null or a.status not in ('draft', 'sent', 'signing') or a.version = 0 or a.sign_by < now() then return jsonb_build_object('available', false, 'open', false); end if;
  select * into av from agreement_versions where agreement_id = a.id and version = a.version;
  if coalesce((av.body->'fees'->>'bench_waiver')::boolean, false) then return jsonb_build_object('available', false, 'open', false); end if;
  v_body := (av.body->'fees'->>'freelancer_bps')::int; v_now := dela_agreement_fl_rate(a.id);
  v_fl := exists (select 1 from agreement_signatures s where s.agreement_id = a.id and s.version = a.version and s.role = 'freelancer');
  return jsonb_build_object('available', coalesce(case when v_fl then v_now < v_body else v_now <> v_body end, false), 'must', coalesce(not v_fl and v_now <> v_body, false), 'open', true, 'from_bps', v_body, 'to_bps', v_now, 'version', a.version,
    'paid_bps', dela_fee_charged('freelancer'), 'min_plan', (select name from plans where side = 'freelancer' and tier = 'plus'), 'upgrade_url', dela_setting_text('usage.upgrade_url', '/account/upgrade'),
    'attorney_signed', exists (select 1 from agreement_signatures s where s.agreement_id = a.id and s.version = a.version and s.role = 'attorney'),
    'freelancer_signed', v_fl);
end $$;
revoke all on function dela_agreement_fee_update(uuid) from public, anon, authenticated;
grant execute on function dela_agreement_fee_update(uuid) to service_role;

-- Writing the agreement again with the fee of the freelancer's plan: the check and the new version in one step, under
-- the lock a signature takes, so it can never land on an agreement that both signed a moment before
create or replace function dela_agreement_fee_version_add(p_person uuid, p_side text, p_agreement uuid, p_body jsonb, p_base int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare a agreements; fu jsonb;
begin
  if dela_agreement_role(p_person, p_side, p_agreement) <> 'freelancer' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into a from agreements where id = p_agreement for update;
  fu := dela_agreement_fee_update(p_agreement);
  if not coalesce((fu->>'available')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'fee_update_not_needed'); end if;
  if p_base is distinct from a.version then return jsonb_build_object('ok', false, 'reason', 'changed_elsewhere', 'version', a.version); end if;
  if (p_body->'fees'->>'freelancer_bps')::int is distinct from (fu->>'to_bps')::int then return jsonb_build_object('ok', false, 'reason', 'changed_elsewhere', 'version', a.version); end if;
  return dela_agreement_version_add(p_person, p_side, p_agreement, p_body,
    case when (fu->>'to_bps')::int < (fu->>'from_bps')::int then 'The freelancer''s platform fee, after they started a paid plan' else 'The freelancer''s platform fee, after their plan changed' end, p_base);
end $$;
revoke all on function dela_agreement_fee_version_add(uuid, text, uuid, jsonb, int) from public, anon, authenticated;
grant execute on function dela_agreement_fee_version_add(uuid, text, uuid, jsonb, int) to service_role;

-- For the freelancer's own pages: their fee today and the paid plans' fee
create or replace function dela_fee_me(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('bps', dela_plan_fee_bps(p_person, 'freelancer'), 'free_bps', dela_fee_free_bps(), 'paid_bps', dela_fee_charged('freelancer'),
    'on_free', coalesce(dela_side_tier(p_person, 'freelancer'), 'free') = 'free',
    'min_plan', (select name from plans where side = 'freelancer' and tier = 'plus'), 'upgrade_url', dela_setting_text('usage.upgrade_url', '/account/upgrade'))
$$;
revoke all on function dela_fee_me(uuid) from public, anon, authenticated;
grant execute on function dela_fee_me(uuid) to service_role;

-- Patches: the same text swap in a function that exists, refused if the function changed since this was written
create or replace function dela_patch_153(p_sig text, p_old text, p_new text, p_min int) returns void language plpgsql as $$
declare v_src text; v_new text; n int;
begin
  select pg_get_functiondef(p_sig::regprocedure) into v_src;
  n := (length(v_src) - length(replace(v_src, p_old, ''))) / length(p_old);
  if n = 0 and position(p_new in v_src) > 0 then return; end if;
  if n < p_min then raise exception '% changed; update 0880 (looking for: %)', p_sig, left(p_old, 80); end if;
  v_new := replace(v_src, p_old, p_new);
  execute v_new;
end $$;

do $$ begin
  -- The agreement's facts: the freelancer-side fee comes from the agreement's own rule, and the body keeps the rate
  perform dela_patch_153('dela_agreement_facts(uuid,text,uuid)', 'dela_plan_fee_bps(a.freelancer_person, ''freelancer'')', 'dela_agreement_fl_rate(a.id)', 2);
  perform dela_patch_153('dela_agreement_facts(uuid,text,uuid)', '''bench_waiver'', dela_bench_hire(a.id),',
    '''bench_waiver'', dela_bench_hire(a.id), ''freelancer_plan_bps'', dela_agreement_fl_rate(a.id), ''freelancer_paid_bps'', dela_fee_charged(''freelancer''),', 1);
  -- A plan version shows the fee its plan charges
  perform dela_patch_153('dela_admin_plan_draft(uuid,text,jsonb)', 'dela_fee_charged((select side from plans where code = p_plan))',
    'dela_fee_standard((select side from plans where code = p_plan), (select tier from plans where code = p_plan))', 2);
  -- The six-hour check
  perform dela_patch_153('dela_health_db()', 'pv.fee_bps <> dela_fee_charged(pl.side)', 'pv.fee_bps <> dela_fee_standard(pl.side, pl.tier)', 1);
  -- The Subscription page: the standard fee of the member's own plan
  perform dela_patch_153('dela_subscription(uuid,text)', '''standard_fee_bps'', dela_fee_charged(p_side)', '''standard_fee_bps'', dela_fee_standard(p_side, dela_side_tier(p_person, p_side))', 1);
  -- Signing: the freelancer signs only an agreement that holds the fee of the plan they hold at that moment
  perform dela_patch_153('dela_agreement_sign(uuid,text,uuid,jsonb)', '  select * into a from agreements where id = p_agreement for update;',
    '  select * into a from agreements where id = p_agreement for update;' || chr(10) ||
    '  -- Step 153: the fee is fixed at the freelancer''s signature, from the plan they hold then' || chr(10) ||
    '  if v_role = ''freelancer'' and coalesce((dela_agreement_fee_update(p_agreement)->>''must'')::boolean, false) then return jsonb_build_object(''ok'', false, ''reason'', ''fee_out_of_date''); end if;', 1);
end $$;
drop function dela_patch_153(text, text, text, int);

-- A new version of each plan that shows another fee than it charges (the Free freelancer plan): everything copied,
-- the fee corrected, the old version retired. Same steps as migration 0174.
do $$
declare p record; v_app plan_versions; v_new bigint; v_num int; v_fee int;
begin
  for p in select pl.code, pl.side, pl.tier from plans pl loop
    select * into v_app from plan_versions where plan_code = p.code and status = 'approved';
    v_fee := dela_fee_standard(p.side, p.tier);
    if v_app.id is null or v_app.fee_bps = v_fee then continue; end if;
    delete from plan_features where plan_version_id in (select id from plan_versions where plan_code = p.code and status = 'draft');
    delete from plan_versions where plan_code = p.code and status = 'draft';
    select coalesce(max(version), 0) + 1 into v_num from plan_versions where plan_code = p.code;
    insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
    values (p.code, v_num, v_app.monthly_cents, v_app.annual_cents, v_fee, 'The platform fee of this plan (Stacey 2026-12-24, step 153)') returning id into v_new;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
    select v_new, pf.feature_key, pf.enabled, pf.quota_limit from plan_features pf where pf.plan_version_id = v_app.id;
    update plan_versions set status = 'retired' where id = v_app.id;
    update plan_versions set status = 'approved', approved_at = now(), effective_from = now() where id = v_new;
    insert into decision_log (decision_id, status, approved_at, version, value, note)
    values ('plan:' || p.code, 'C', now(), v_num::text, dela_plan_json(v_new), 'The platform fee of this plan (Stacey 2026-12-24, step 153)');
    perform dela_audit('system', null, 'plan_approved', 'plan', p.code, jsonb_build_object('version', v_num, 'fee_bps', v_fee, 'was', v_app.fee_bps));
  end loop;
end $$;
