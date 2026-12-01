-- Step 106: monthly DELA actions (AI credits) for the freelancer and agency plans (Stacey 2026-12-01):
-- Free 50, Plus 200, Pro 600, Business 1,500. Attorney plans keep 50, 300, 1,000 and 2,500 (step 9b).
-- Brief: docs/briefs/step-106-freelancer-ai-credits.md.
-- Only the four fl_* plans and only their ai.runs line change. Price, fee and every other line are copied
-- unchanged into a new approved version; the old version is retired, as in 0051. A plan with a draft version stops
-- the migration with a message instead of losing the draft. Attorney plans, custom plans
-- and the exports lines are not touched. Safe to run twice: a plan already on its number is skipped.
-- Additive: a new plan version and a decision_log row; no function or table changes.

do $$
declare p record; v_app plan_versions; v_new bigint; v_num int;
begin
  for p in select * from (values ('fl_free', 50), ('fl_plus', 200), ('fl_pro', 600), ('fl_business', 1500)) as x(code, ai) loop
    select * into v_app from plan_versions where plan_code = p.code and status = 'approved';
    if v_app.id is null then continue; end if;
    if exists (select 1 from plan_features where plan_version_id = v_app.id and feature_key = 'ai.runs' and quota_limit = p.ai) then continue; end if;
    -- A draft someone started in the admin area is never thrown away: stop and ask the owner what to do with it
    if exists (select 1 from plan_versions where plan_code = p.code and status = 'draft') then
      raise exception '0216: plan % has a draft version in the admin area (Plans). Approve or discard it first, then run this again.', p.code;
    end if;
    select coalesce(max(version), 0) + 1 into v_num from plan_versions where plan_code = p.code;
    insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
    values (p.code, v_num, v_app.monthly_cents, v_app.annual_cents, v_app.fee_bps, 'Freelancer AI credits (Stacey 2026-12-01)') returning id into v_new;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
    select v_new, pf.feature_key, pf.enabled, pf.quota_limit from plan_features pf where pf.plan_version_id = v_app.id;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit) values (v_new, 'ai.runs', true, p.ai)
    on conflict (plan_version_id, feature_key) do update set enabled = true, quota_limit = excluded.quota_limit;
    update plan_versions set status = 'retired' where id = v_app.id;
    update plan_versions set status = 'approved', approved_at = now(), effective_from = now() where id = v_new;
    insert into decision_log (decision_id, status, approved_at, version, value, note)
    values ('plan:' || p.code, 'C', now(), v_num::text, dela_plan_json(v_new), 'Freelancer AI credits (Stacey 2026-12-01)');
  end loop;
end $$;

update features set source = 'Stacey 2026-12-01 (freelancer and agency plans 50, 200, 600, 1,500); attorney plans Stacey 2026-11-06 (step 9b)'
where key = 'ai.runs';
