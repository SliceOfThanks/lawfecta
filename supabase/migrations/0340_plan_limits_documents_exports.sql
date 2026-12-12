-- Step 123: new attorney plan numbers for saved documents and exports (Stacey 2026-12-12):
-- "they should be able to save unlimited playbooks (documents) on paid plans, free plans can do up to 10" and
-- "free plans get 0 exports per month".
--   Saved documents (att.playbooks_saved): Free 10, Plus, Pro and Business no cap. Before: 3, 15, 50, no cap.
--   Document exports per month (att.exports): Free 0, Plus 15, Pro 30, Business no cap. Before: Free 3.
-- Only the four att_* plans and only these two lines change. Price, fee and every other line are copied unchanged
-- into a new approved version; the old version is retired, as in 0051, 0215 and 0216. A plan with a draft version
-- stops the migration with a message instead of losing the draft (the 0216 rule). Freelancer plans, agency settings
-- and custom plans are not touched. Safe to run twice: a plan already on both numbers is skipped.
-- Additive: new plan versions, decision_log rows and two notes; no function or table changes.
--
-- Free exports are a line that is in the plan with a limit of 0, not a line that is switched off. That way
-- dela_pb_export answers reason limit_reached with limit 0 and the reset date (dela_quota_reserve: 0 used + 1 > 0),
-- the same answer as any other plan at its limit, and bonus exports from the Lawfecta Team still add to it.
-- Nothing reads 0 as "no cap": no cap is a null limit everywhere (dela_entitlements, dela_subscription,
-- dela_quota_reserve, dela_pb_plan_limit). A download of a document already exported this month stays free, because
-- its reservation exists; with a limit of 0 no new reservation is ever made, so there is nothing to repeat.
-- Documents over the saved limit keep the 0051 rule (dela_pb_locked_ids): on Free, the newest 10 stay editable and
-- the rest are read-only while the switch usage_limits_enforced is on; a paid plan has a null limit and locks nothing.

do $$
declare p record; v_app plan_versions; v_new bigint; v_num int;
begin
  for p in select * from (values ('att_free', 10, 0), ('att_plus', null::int, 15), ('att_pro', null::int, 30), ('att_business', null::int, null::int)) as x(code, pb, ex) loop
    select * into v_app from plan_versions where plan_code = p.code and status = 'approved';
    if v_app.id is null then continue; end if;
    -- Already on both numbers: nothing to do (safe to run twice)
    if exists (select 1 from plan_features where plan_version_id = v_app.id and feature_key = 'att.playbooks_saved' and enabled and quota_limit is not distinct from p.pb)
       and exists (select 1 from plan_features where plan_version_id = v_app.id and feature_key = 'att.exports' and enabled and quota_limit is not distinct from p.ex) then continue; end if;
    -- A draft someone started in the admin area is never thrown away: stop and ask the owner what to do with it
    if exists (select 1 from plan_versions where plan_code = p.code and status = 'draft') then
      raise exception '0340: plan % has a draft version in the admin area (Plans). Approve or discard it first, then run this again.', p.code;
    end if;
    select coalesce(max(version), 0) + 1 into v_num from plan_versions where plan_code = p.code;
    insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
    values (p.code, v_num, v_app.monthly_cents, v_app.annual_cents, v_app.fee_bps, 'Saved documents and exports (Stacey 2026-12-12)') returning id into v_new;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
    select v_new, pf.feature_key, pf.enabled, pf.quota_limit from plan_features pf where pf.plan_version_id = v_app.id;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit) values
      (v_new, 'att.playbooks_saved', true, p.pb), (v_new, 'att.exports', true, p.ex)
    on conflict (plan_version_id, feature_key) do update set enabled = true, quota_limit = excluded.quota_limit;
    update plan_versions set status = 'retired' where id = v_app.id;
    update plan_versions set status = 'approved', approved_at = now(), effective_from = now() where id = v_new;
    insert into decision_log (decision_id, status, approved_at, version, value, note)
    values ('plan:' || p.code, 'C', now(), v_num::text, dela_plan_json(v_new), 'Saved documents and exports (Stacey 2026-12-12)');
  end loop;
end $$;

-- Where the numbers come from, for the admin Plans page (the same words as config/decisions.json)
update features set source = 'Stacey 2026-12-12 (step 123); was 3, 15, 50, no cap (Stacey 2026-11-06, step 9b)',
  note = 'Free keeps up to 10 documents; the paid plans have no cap. Archived documents and the trash do not count. Blocking waits for the switch usage_limits_enforced.'
where key = 'att.playbooks_saved';
update features set source = 'Stacey 2026-12-12 (step 123): Free 0; the paid numbers are Stacey 2026-12-01 (step 105, export limits)',
  note = 'Free has no exports a month. One export is one document in a month: downloading the same document again that month, in any format, is free. Counted only while the setting exports.own_library_counts is on.'
where key = 'att.exports';
