-- Step 123 (Stacey 2026-12-12): attorney plans save 10 documents on Free and have no cap on Plus, Pro and Business;
-- Free has 0 document exports a month (Plus 15, Pro 30, Business no cap). Migration 0340 run for real: the starting
-- plans go through 0051 (3, 15, 50), so the fresh test database has already run 0340 on Free, Plus and Pro.
-- Here: the numbers, price and fee after it; a second run changes nothing; a draft stops it; and what a limit of 0
-- does end to end (a clean refusal, never "no cap"), the repeat download rule, and documents over the saved limit.
\set ON_ERROR_STOP 1
\set mig `cat supabase/migrations/0340_plan_limits_documents_exports.sql`
select set_config('t123.mig', :'mig', false);

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare v_n int; v_log int;
begin
  -- The numbers on every approved attorney plan
  perform t_ok((select jsonb_object_agg(v.plan_code, jsonb_build_array(pf.enabled, pf.quota_limit)) from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'att.playbooks_saved'
                where v.status = 'approved' and v.plan_code like 'att_%')
               = '{"att_free":[true,10],"att_plus":[true,null],"att_pro":[true,null],"att_business":[true,null]}'::jsonb,
               'saved documents: Free 10, the paid plans no cap');
  perform t_ok((select jsonb_object_agg(v.plan_code, jsonb_build_array(pf.enabled, pf.quota_limit)) from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'att.exports'
                where v.status = 'approved' and v.plan_code like 'att_%')
               = '{"att_free":[true,0],"att_plus":[true,15],"att_pro":[true,30],"att_business":[true,null]}'::jsonb,
               'document exports a month: Free 0 (in the plan, with a limit of 0), Plus 15, Pro 30, Business no cap');
  -- Freelancer and agency numbers are untouched
  perform t_ok((select jsonb_object_agg(v.plan_code, jsonb_build_array(pf.enabled, pf.quota_limit)) from plan_versions v join plan_features pf on pf.plan_version_id = v.id and pf.feature_key = 'exports'
                where v.status = 'approved' and v.plan_code like 'fl_%')
               = '{"fl_free":[false,0],"fl_plus":[true,2],"fl_pro":[true,5],"fl_business":[true,15]}'::jsonb,
               'freelancer exports unchanged');
  perform t_ok(not exists (select 1 from plan_versions v join plan_features pf on pf.plan_version_id = v.id where v.status = 'approved' and v.plan_code like 'fl_%' and pf.feature_key in ('att.playbooks_saved', 'att.exports')),
               'freelancer plans did not gain the attorney lines');
  perform t_ok(dela_setting('agency.playbooks_saved')::text = '0', 'the agency setting is unchanged (0 there means no limit)');
  perform t_ok(not exists (select 1 from plan_versions where status = 'approved' and plan_code ~ '^(att|fl)_' and fee_bps <> 500), 'every plan keeps the 5% fee');
  -- 0340 made a new version of Free, Plus and Pro (Business was already on both numbers), with the price, the fee and
  -- every other line copied, and logged each one
  perform t_ok((select count(*) from plan_versions where note = 'Saved documents and exports (Stacey 2026-12-12)') = 3
           and not exists (select 1 from plan_versions where plan_code = 'att_business' and note = 'Saved documents and exports (Stacey 2026-12-12)'),
           '0340 made three versions and left Business alone');
  perform t_ok((select count(*) from decision_log where note = 'Saved documents and exports (Stacey 2026-12-12)') = 3, 'one decision log row per changed plan');
  perform t_ok(not exists (
      select 1 from plan_versions n join plan_versions o on o.plan_code = n.plan_code and o.version = n.version - 1
      where n.note = 'Saved documents and exports (Stacey 2026-12-12)'
        and (o.status <> 'retired' or o.monthly_cents <> n.monthly_cents or o.annual_cents is distinct from n.annual_cents or o.fee_bps <> n.fee_bps
          or exists (select 1 from plan_features a full join (select * from plan_features where plan_version_id = n.id) b on b.feature_key = a.feature_key
                     where a.plan_version_id = o.id and coalesce(a.feature_key, b.feature_key) not in ('att.playbooks_saved', 'att.exports')
                       and (a.feature_key is null or b.feature_key is null or a.enabled <> b.enabled or a.quota_limit is distinct from b.quota_limit)))),
    'the old version is retired; price, fee and every other line were copied');
  perform t_ok((select source from features where key = 'att.exports') like 'Stacey 2026-12-12 (step 123)%' and (select source from features where key = 'att.playbooks_saved') like 'Stacey 2026-12-12 (step 123)%',
    'the two lines name where the numbers come from');
  perform t_ok((select label from features where key = 'att.playbooks_saved') = 'Saved documents' and (select label from features where key = 'att.exports') = 'Document exports per month', 'the labels are unchanged');

  -- A second run changes nothing
  select count(*) into v_n from plan_versions;
  select count(*) into v_log from decision_log;
  execute current_setting('t123.mig');
  perform t_ok((select count(*) from plan_versions) = v_n and (select count(*) from decision_log) = v_log, 'a second run of 0340 changes nothing');
end $$;

-- From the numbers before the release (as on the site), and a draft waiting in the admin area
begin;
do $$
declare v_old bigint; v_new bigint; v_err text := ''; v_fee int; v_price int;
begin
  -- att_plus as it was before the release: 15 saved documents and 15 exports
  select id, fee_bps, monthly_cents into v_old, v_fee, v_price from plan_versions where plan_code = 'att_plus' and status = 'approved';
  insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
  select 'att_plus', max(version) + 1, v_price, null, v_fee, 'as before the release' from plan_versions where plan_code = 'att_plus' returning id into v_new;
  insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
  select v_new, feature_key, enabled, case when feature_key = 'att.playbooks_saved' then 15 else quota_limit end from plan_features where plan_version_id = v_old;
  update plan_versions set status = 'retired' where id = v_old;
  update plan_versions set status = 'approved' where id = v_new;
  execute current_setting('t123.mig');
  perform t_ok((select pf.quota_limit is null and pf.enabled from plan_features pf join plan_versions v on v.id = pf.plan_version_id where v.plan_code = 'att_plus' and v.status = 'approved' and pf.feature_key = 'att.playbooks_saved'),
    'a plan on the old number moves to no cap');
  perform t_ok((select v.monthly_cents = v_price and v.fee_bps = v_fee and v.note = 'Saved documents and exports (Stacey 2026-12-12)' from plan_versions v where v.plan_code = 'att_plus' and v.status = 'approved'),
    'with the same price and fee');
  -- Put the old number back, and add a draft someone started in the admin area
  select id into v_old from plan_versions where plan_code = 'att_plus' and status = 'approved';
  insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
  select 'att_plus', max(version) + 1, v_price, null, v_fee, 'as before the release, again' from plan_versions where plan_code = 'att_plus' returning id into v_new;
  insert into plan_features (plan_version_id, feature_key, enabled, quota_limit)
  select v_new, feature_key, enabled, case when feature_key = 'att.playbooks_saved' then 15 else quota_limit end from plan_features where plan_version_id = v_old;
  update plan_versions set status = 'retired' where id = v_old;
  update plan_versions set status = 'approved' where id = v_new;
  insert into plan_versions (plan_code, version, monthly_cents, annual_cents, fee_bps, note)
  select 'att_plus', max(version) + 1, v_price, null, v_fee, 'a draft in the admin area' from plan_versions where plan_code = 'att_plus';
  begin
    execute current_setting('t123.mig');
  exception when others then v_err := sqlerrm;
  end;
  perform t_ok(v_err like '0340: plan att_plus has a draft version%', 'a draft stops 0340 with a plain message, got: ' || v_err);
  perform t_ok(exists (select 1 from plan_versions where plan_code = 'att_plus' and note = 'a draft in the admin area' and status = 'draft'), 'the draft is never deleted');
  perform t_ok((select pf.quota_limit from plan_features pf join plan_versions v on v.id = pf.plan_version_id where v.plan_code = 'att_plus' and v.status = 'approved' and pf.feature_key = 'att.playbooks_saved') = 15, 'nothing changed on that plan');
end $$;
rollback;

-- What the numbers do for members. Everything here is rolled back.
begin;
do $$
declare
  fr uuid; pl uuid; mover uuid; org_fr uuid; org_pl uuid; org_mv uuid; r jsonb; e jsonb; f jsonb; a uuid; b uuid; c uuid; d uuid; i int; n int;
  v_next date := (dela_period_start('month') + interval '1 month')::date;
begin
  insert into people (bd_member_id, display_name) values (8123001, 'Fay Free') returning id into fr;
  insert into people (bd_member_id, display_name) values (8123002, 'Paula Plus') returning id into pl;
  insert into people (bd_member_id, display_name) values (8123003, 'Mo Mover') returning id into mover;
  perform dela_ensure_side(fr, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(pl, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(mover, 'attorney', 'att_plus', 'staff_grant');
  org_fr := dela_side_org(fr, 'attorney'); org_pl := dela_side_org(pl, 'attorney'); org_mv := dela_side_org(mover, 'attorney');
  update feature_switches set state = 'everyone' where key in ('playbook_library', 'usage_limits_enforced');
  update settings set value = 'true' where key = 'exports.own_library_counts';

  -- ---------- Saved documents: Free 10, then refused; nothing locked at the limit ----------
  for i in 1..10 loop
    r := dela_pb_create(jsonb_build_object('person_id', fr, 'org_id', org_fr, 'request_id', 'f' || i, 'title', 'Free doc ' || i, 'body', '{}'::jsonb));
    perform t_ok((r->>'ok')::boolean, 'Free saves document ' || i);
  end loop;
  perform t_ok(dela_pb_limit(org_fr) = 10 and dela_pb_count(org_fr) = 10, 'the Free library is at 10 of 10');
  r := dela_pb_create(jsonb_build_object('person_id', fr, 'org_id', org_fr, 'request_id', 'f11', 'title', 'Free doc 11', 'body', '{}'::jsonb));
  perform t_ok(r->>'reason' = 'playbook_limit' and (r->>'limit')::int = 10 and (r->>'count')::int = 10, 'the 11th is refused with the numbers 10 of 10');
  perform t_ok(dela_pb_locked_ids(org_fr) = '{}', 'at the limit nothing is read-only');
  r := dela_usage(fr, 'attorney');
  perform t_ok((r->'playbooks'->>'limit')::int = 10 and (r->'playbooks'->>'used')::int = 10 and jsonb_array_length(r->'locked_ids') = 0, 'the Usage answer says 10 of 10');
  -- A Free library that already holds more than 10 (a downgrade, or saved while blocking was off): the newest 10
  -- stay editable, the rest are read-only, and nothing is deleted
  insert into playbooks (org_id, title, status, current_version, request_id, created_by, updated_at)
  select org_fr, 'Older doc ' || g, 'draft', 1, 'old' || g, fr, now() - make_interval(days => g) from generate_series(1, 2) g;
  perform t_ok(dela_pb_count(org_fr) = 12 and cardinality(dela_pb_locked_ids(org_fr)) = 2, 'with 12 on Free, 2 are read-only');
  perform t_ok((select array_agg(title order by title) from playbooks where id = any(dela_pb_locked_ids(org_fr))) = array['Older doc 1', 'Older doc 2'], 'the read-only ones are those changed longest ago');
  perform t_ok(jsonb_array_length(dela_usage(fr, 'attorney')->'locked_ids') = 2, 'the Usage answer lists them');

  -- ---------- Saved documents: a paid plan has no cap and locks nothing ----------
  perform t_ok(dela_pb_plan_limit(org_pl) is null and dela_pb_limit(org_pl) is null, 'Plus has no saved documents limit');
  insert into playbooks (org_id, title, status, current_version, request_id, created_by)
  select org_pl, 'Plus doc ' || g, 'draft', 1, 'pl' || g, pl from generate_series(1, 60) g;
  r := dela_pb_create(jsonb_build_object('person_id', pl, 'org_id', org_pl, 'request_id', 'p61', 'title', 'Plus doc 61', 'body', '{}'::jsonb));
  perform t_ok((r->>'ok')::boolean, 'Plus saves a 61st document (the old Pro number was 50)');
  perform t_ok(dela_pb_locked_ids(org_pl) = '{}', 'nothing is read-only on a paid plan');
  r := dela_usage(pl, 'attorney');
  perform t_ok(r->'playbooks'->'limit' = 'null'::jsonb and (r->'playbooks'->>'used')::int = 61 and jsonb_array_length(r->'locked_ids') = 0, 'the Usage answer says 61 saved, no limit');
  select x into e from jsonb_array_elements(dela_entitlements(pl, 'attorney')) x where x->>'key' = 'att.playbooks_saved';
  perform t_ok((e->>'enabled')::boolean and (e->>'unlimited')::boolean and e->'limit' = 'null'::jsonb and e->'remaining' = 'null'::jsonb, 'the allowance says no cap for Plus');

  -- ---------- Exports on Free: 0 a month is a clean refusal, never "no cap" ----------
  select x into e from jsonb_array_elements(dela_entitlements(fr, 'attorney')) x where x->>'key' = 'att.exports';
  perform t_ok((e->>'enabled')::boolean and (e->>'limit')::int = 0 and not (e->>'unlimited')::boolean and (e->>'remaining')::int = 0
           and (e->>'used')::int = 0 and (e->>'counted')::boolean and e->>'period' = 'month' and e->>'kind' = 'quota',
           'the Free allowance: in the plan, limit 0, not unlimited, 0 remaining, counted; got ' || e::text);
  select x into f from jsonb_array_elements(dela_subscription(fr, 'attorney')->'plans') pln, jsonb_array_elements(pln->'features') x where pln->>'code' = 'att_free' and x->>'key' = 'att.exports';
  perform t_ok((f->>'enabled')::boolean and (f->>'limit')::int = 0 and not (f->>'unlimited')::boolean, 'the plan table says limit 0 for Free exports; got ' || f::text);
  select x into f from jsonb_array_elements(dela_subscription(fr, 'attorney')->'plans') pln, jsonb_array_elements(pln->'features') x where pln->>'code' = 'att_free' and x->>'key' = 'att.playbooks_saved';
  perform t_ok((f->>'enabled')::boolean and (f->>'limit')::int = 10 and not (f->>'unlimited')::boolean, 'the plan table says 10 saved documents for Free');
  perform t_ok((select count(*) from jsonb_array_elements(dela_subscription(fr, 'attorney')->'plans') pln, jsonb_array_elements(pln->'features') x
                where pln->>'code' in ('att_plus', 'att_pro', 'att_business') and x->>'key' = 'att.playbooks_saved' and (x->>'unlimited')::boolean and x->'limit' = 'null'::jsonb) = 3,
               'and no cap for Plus, Pro and Business');
  select id into a from playbooks where org_id = org_fr and title = 'Free doc 1';
  select id into b from playbooks where org_id = org_fr and title = 'Free doc 2';
  r := dela_pb_export(fr, a, 'docx', 'x1');
  perform t_ok(not (r->>'ok')::boolean and r->>'reason' = 'limit_reached' and (r->>'limit')::int = 0 and r->>'feature' = 'att.exports' and (r->>'resets_on')::date = v_next,
    'Free: the first export is refused with limit_reached, limit 0 and the reset date; got ' || r::text);
  foreach r in array array[dela_pb_export(fr, a, 'pdf', 'x2'), dela_pb_export(fr, a, 'docx', 'x1'), dela_pb_export(fr, b, 'md', 'x3')] loop
    perform t_ok(r->>'reason' = 'limit_reached' and (r->>'limit')::int = 0, 'asking again, in another format or for another document, is refused the same way');
  end loop;
  perform t_ok(coalesce((select sum(used + reserved) from quota_usage where person_id = fr and feature_key = 'att.exports'), 0) = 0
           and not exists (select 1 from quota_reservations where person_id = fr and feature_key = 'att.exports'),
           'a refusal uses nothing and leaves no reservation, so there is nothing to download again');
  perform t_ok(not exists (select 1 from playbook_activity where playbook_id in (a, b) and action = 'exported'), 'and nothing is logged as exported');
  -- Extra exports from the Lawfecta Team add to the 0
  insert into usage_bonus (person_id, side, feature_key, period_start, amount, note, granted_by) values (fr, 'attorney', 'att.exports', dela_period_start('month'), 1, 'test', fr);
  select x into e from jsonb_array_elements(dela_entitlements(fr, 'attorney')) x where x->>'key' = 'att.exports';
  perform t_ok((e->>'limit')::int = 1 and (e->>'remaining')::int = 1, 'one bonus export shows as 1 of 1');
  perform t_ok((dela_pb_export(fr, a, 'docx', 'x4')->>'ok')::boolean, 'the bonus export goes through');
  perform t_ok((dela_pb_export(fr, a, 'pdf', 'x5')->>'ok')::boolean, 'the same document again that month is free');
  r := dela_pb_export(fr, b, 'docx', 'x6');
  perform t_ok(r->>'reason' = 'limit_reached' and (r->>'limit')::int = 1, 'another document is refused, limit 1');
  perform t_ok((select sum(used + reserved) from quota_usage where person_id = fr and feature_key = 'att.exports') = 1, 'one export counted');

  -- ---------- The repeat rule cannot be stretched: a move down to Free keeps only what was exported ----------
  insert into playbooks (org_id, title, status, current_version, request_id, created_by) values (org_mv, 'Moved one', 'draft', 1, 'mv1', mover) returning id into c;
  insert into playbooks (org_id, title, status, current_version, request_id, created_by) values (org_mv, 'Moved two', 'draft', 1, 'mv2', mover) returning id into d;
  perform t_ok((dela_pb_export(mover, c, 'docx', 'm1')->>'ok')::boolean, 'on Plus the first document exports');
  update side_profiles set plan_code = 'att_free' where person_id = mover and side = 'attorney';
  perform t_ok((dela_pb_export(mover, c, 'pdf', 'm2')->>'ok')::boolean, 'after moving to Free, the document exported this month still downloads');
  r := dela_pb_export(mover, d, 'docx', 'm3');
  perform t_ok(r->>'reason' = 'limit_reached' and (r->>'limit')::int = 0, 'a document not exported this month is refused on Free');
  -- The free repeat is tied to the member, the document and the month: last month's export does not carry over
  update quota_reservations set idempotency_key = replace(idempotency_key, dela_period_start('month')::text, (dela_period_start('month') - interval '1 month')::date::text)
    where person_id = mover and feature_key = 'att.exports';
  r := dela_pb_export(mover, c, 'docx', 'm4');
  perform t_ok(r->>'reason' = 'limit_reached' and (r->>'limit')::int = 0, 'an export from last month gives no free download this month');
  -- and another member's export of a document gives this member nothing
  perform t_ok(dela_pb_export(fr, c, 'docx', 'm5')->>'reason' = 'not_found', 'another firm''s document is not found');

  -- ---------- Paid plans keep their numbers ----------
  select x into e from jsonb_array_elements(dela_entitlements(pl, 'attorney')) x where x->>'key' = 'att.exports';
  perform t_ok((e->>'limit')::int = 15 and (e->>'remaining')::int = 15 and not (e->>'unlimited')::boolean, 'Plus: 15 exports a month');
  n := 0;
  for a in select id from playbooks where org_id = org_pl order by title limit 16 loop
    r := dela_pb_export(pl, a, 'md', 'pl' || a::text);
    n := n + 1;
    if n <= 15 then perform t_ok((r->>'ok')::boolean, 'Plus export ' || n);
    else perform t_ok(r->>'reason' = 'limit_reached' and (r->>'limit')::int = 15, 'the 16th document on Plus is refused, limit 15'); end if;
  end loop;

  -- ---------- Counting off: nobody is limited (the setting decides, as before) ----------
  update settings set value = 'false' where key = 'exports.own_library_counts';
  perform t_ok((dela_pb_export(fr, b, 'docx', 'x7')->>'ok')::boolean, 'with counting off a Free attorney exports');
  select x into e from jsonb_array_elements(dela_entitlements(fr, 'attorney')) x where x->>'key' = 'att.exports';
  perform t_ok(not (e->>'counted')::boolean, 'and the allowance says exports are not counted');
end $$;
rollback;

select 'plan limits (saved documents and exports) tests passed';
