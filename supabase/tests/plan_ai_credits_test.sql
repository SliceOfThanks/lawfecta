-- Step 106 (Stacey 2026-12-01): Dela AI actions a month per plan, and migration 0216 run for real.
-- The starting plans (0003) keep the first sheet's 25, 100, 300, 1,000, so the fresh test database has already
-- run 0216 for real. Here: the numbers, price and fee after it; a second run changes nothing; a draft stops it.
\set ON_ERROR_STOP 1
\set mig `cat supabase/migrations/0216_freelancer_ai_credits.sql`
select set_config('t106.mig', :'mig', false);

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare v_n int; v_log int; v_err text := '';
begin
  -- The numbers on every approved plan, the fee and the price
  perform t_ok((select jsonb_object_agg(v.plan_code, pf.quota_limit) from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'ai.runs'
                where v.status = 'approved' and v.plan_code ~ '^(att|fl)_(free|plus|pro|business)$')
               = '{"att_free":50,"att_plus":300,"att_pro":1000,"att_business":2500,"fl_free":50,"fl_plus":200,"fl_pro":600,"fl_business":1500}'::jsonb,
               'Dela AI actions a month on all eight plans');
  perform t_ok(not exists (select 1 from plan_versions where status = 'approved' and plan_code ~ '^(att|fl)_' and fee_bps <> case when plan_code = 'fl_free' then 750 else 500 end), 'every plan keeps its fee: 5%, and 7.5% on the Free freelancer plan (step 153)');
  perform t_ok((select monthly_cents from plan_versions where plan_code = 'fl_pro' and status = 'approved') = 2900, 'freelancer Pro price unchanged');
  -- 0216 made a new version of each freelancer plan, retired the old one, and logged it
  -- Step 153 replaced the Free plan's version with one that shows its own fee, so that one is retired now
  perform t_ok((select count(*) from plan_versions where plan_code like 'fl_%' and note = 'Freelancer AI credits (Stacey 2026-12-01)'
                and status = case when plan_code = 'fl_free' then 'retired' else 'approved' end) = 4, '0216 made the four freelancer versions');
  perform t_ok((select note from plan_versions where plan_code = 'fl_free' and status = 'approved') = 'The platform fee of this plan (Stacey 2026-12-24, step 153)', 'the Free plan''s approved version is step 153''s');
  perform t_ok((select count(*) from decision_log where note = 'Freelancer AI credits (Stacey 2026-12-01)') = 4, 'one decision log row per plan');
  perform t_ok((select count(*) from plan_features pf join plan_versions v on v.id = pf.plan_version_id where v.plan_code = 'fl_pro' and v.status = 'approved')
             = (select count(*) from plan_features pf join plan_versions v on v.id = pf.plan_version_id where v.plan_code = 'fl_pro' and v.status = 'retired' and v.version = (select max(version) - 1 from plan_versions where plan_code = 'fl_pro')),
             'every other line of the plan was copied');

  -- A second run changes nothing
  select count(*) into v_n from plan_versions;
  select count(*) into v_log from decision_log;
  execute current_setting('t106.mig');
  perform t_ok((select count(*) from plan_versions) = v_n and (select count(*) from decision_log) = v_log, 'a second run of 0216 changes nothing');
end $$;

-- A draft waiting in the admin area stops 0216 with a message, and the draft is kept
begin;
do $$
declare v_old bigint; v_new bigint; v_err text := '';
begin
  -- fl_plus as it was on the site before the release: an approved version with 100 Dela AI actions
  select id into v_old from plan_versions where plan_code = 'fl_plus' and status = 'approved';
  insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
  select 'fl_plus', max(version) + 1, 1200, 12000, 500, 'as before the release' from plan_versions where plan_code = 'fl_plus' returning id into v_new;
  insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
  select v_new, feature_key, enabled, case when feature_key = 'ai.runs' then 100 else quota_limit end from plan_features where plan_version_id = v_old;
  update plan_versions set status = 'retired' where id = v_old;
  update plan_versions set status = 'approved' where id = v_new;
  -- and a draft someone started in the admin area
  insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
  select 'fl_plus', max(version) + 1, 1200, 12000, 500, 'a draft in the admin area' from plan_versions where plan_code = 'fl_plus';
  begin
    execute current_setting('t106.mig');
  exception when others then v_err := sqlerrm;
  end;
  perform t_ok(v_err like '0216: plan fl_plus has a draft version%', 'a draft stops 0216 with a plain message, got: ' || v_err);
  perform t_ok(exists (select 1 from plan_versions where plan_code = 'fl_plus' and note = 'a draft in the admin area' and status = 'draft'), 'the draft is never deleted');
  perform t_ok((select pf.quota_limit from plan_features pf join plan_versions v on v.id = pf.plan_version_id where v.plan_code = 'fl_plus' and v.status = 'approved' and pf.feature_key = 'ai.runs') = 100, 'nothing changed on that plan');
end $$;
rollback;

select 'plan AI credits tests passed';
