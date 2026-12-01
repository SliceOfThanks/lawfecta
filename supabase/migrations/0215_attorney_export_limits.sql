-- Step 105: monthly playbook export limits for attorney plans (docs/briefs/step-105-export-limits.md).
-- Stacey 2026-12-01: Free 3, Plus 15, Pro 30, Business unlimited exports a month. One export is one playbook in a
-- month: downloading the same playbook again that month, in any format, approved or draft, uses nothing.
-- Attorneys only: freelancer and agency libraries keep the shared "exports" allowance as it is; the new attorney plan
-- versions drop that line, so an attorney sees one export line.
-- Counting still waits for the setting exports.own_library_counts (off on Live until Stacey turns it on).
-- Additive: one new feature, new attorney plan versions (the admin Plans page changes the numbers later without a
-- release), and dela_pb_export with the same arguments.

insert into features (key, side, label, unit, period, kind, status, source, note) values
  ('att.exports', 'attorney', 'Document exports per month', 'exports', 'month', 'quota', 'C', 'Stacey 2026-12-01',
   'One export is one document in a month; downloading it again that month, in any format, is free. Counted only while the setting exports.own_library_counts is on.')
on conflict (key) do nothing;

-- ---------- New attorney plan versions with the export limit ----------
do $$
declare p record; v_app plan_versions; v_new bigint; v_num int;
begin
  for p in select * from (values ('att_free', 3), ('att_plus', 15), ('att_pro', 30), ('att_business', null::int)) as x(code, ex) loop
    select * into v_app from plan_versions where plan_code = p.code and status = 'approved';
    if v_app.id is null then continue; end if;
    -- Already has an export limit: nothing to do (safe to run twice, and a number Stacey set later is kept)
    if exists (select 1 from plan_features where plan_version_id = v_app.id and feature_key = 'att.exports') then continue; end if;
    delete from plan_features where plan_version_id in (select id from plan_versions where plan_code = p.code and status = 'draft');
    delete from plan_versions where plan_code = p.code and status = 'draft';
    select coalesce(max(version), 0) + 1 into v_num from plan_versions where plan_code = p.code;
    insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
    values (p.code, v_num, v_app.monthly_cents, v_app.annual_cents, v_app.fee_bps, 'Playbook exports per month (Stacey 2026-12-01)') returning id into v_new;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
    select v_new, pf.feature_key, pf.enabled, pf.quota_limit from plan_features pf where pf.plan_version_id = v_app.id;
    insert into plan_features (plan_version_id, feature_key, enabled, quota_limit) values (v_new, 'att.exports', true, p.ex)
    on conflict (plan_version_id, feature_key) do update set enabled = true, quota_limit = excluded.quota_limit;
    -- Attorneys see one export line: the shared "exports" line now counts only freelancer and agency libraries
    delete from plan_features where plan_version_id = v_new and feature_key = 'exports';
    update plan_versions set status = 'retired' where id = v_app.id;
    update plan_versions set status = 'approved', approved_at = now(), effective_from = now() where id = v_new;
    insert into decision_log (decision_id, status, approved_at, version, value, note)
    values ('plan:' || p.code, 'C', now(), v_num::text, dela_plan_json(v_new), 'Playbook exports per month (Stacey 2026-12-01)');
  end loop;
end $$;

-- ---------- Exports count once per playbook per month ----------
-- The allowance key is the counted person (the firm on Business), the playbook and the month, so a second download
-- of the same playbook that month is a repeat and uses nothing, even at the limit.
create or replace function dela_pb_export(p_person uuid, p_id uuid, p_format text, p_request text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_role text; r jsonb; v_side text; v_feat text;
begin
  select * into x from playbooks where id = p_id;
  v_role := dela_pb_role(p_person, x.org_id);
  if x.id is null or v_role is null or x.status in ('trash', 'deleted') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if p_format not in ('docx', 'pdf', 'md', 'html', 'csv') then return jsonb_build_object('ok', false, 'reason', 'bad_format'); end if;
  if coalesce((dela_setting('exports.own_library_counts') #>> '{}')::boolean, false) then
    v_side := case when dela_is_agency(x.org_id) then 'freelancer' else 'attorney' end;
    v_feat := case when v_side = 'attorney' then 'att.exports' else 'exports' end;
    r := dela_quota_reserve(p_person, v_side, v_feat, 1,
      'pbexport:' || v_feat || ':' || dela_quota_subject(p_person, v_side, v_feat)::text || ':' || p_id::text || ':' || dela_period_start('month')::text, p_id::text);
    if not (r->>'ok')::boolean then return jsonb_build_object('ok', false, 'reason', r->>'reason', 'limit', r->'limit', 'resets_on', r->'resets_on', 'feature', v_feat); end if;
    if not coalesce((r->>'duplicate')::boolean, false) then perform dela_quota_finish((r->>'reservation_id')::uuid, true); end if;
  end if;
  if not exists (select 1 from playbook_activity where playbook_id = p_id and action = 'exported' and detail->>'request' = p_request) then
    perform dela_pb_log(p_id, p_person, 'exported', x.current_version, jsonb_build_object('format', p_format, 'request', left(p_request, 80)));
  end if;
  return jsonb_build_object('ok', true, 'version', x.current_version);
end $$;
revoke all on function dela_pb_export(uuid, uuid, text, text) from public, anon, authenticated;
