-- Step 82d review fixes (2026-12-01), before Stacey's final check of the Team connector. Additive: one new function and
-- three existing functions changed in place (same arguments and answers).
-- 1. The daily cap (claim.per_day) counts the rows still waiting in batches that are already being created, so several
--    sheets uploaded at once cannot pass it together.
-- 2. The creation job checks again, at every turn, that the person who started the batch may still change claim listings
--    (an owner, or growth while claim.growth_manages is Yes). Taking the role away or turning the setting off stops it.
-- 2b. When that check fails, the batch is closed and its waiting rows say why (dela_claim_batch_stop).
-- 3. The day's team activity names every listing of a "profile sections written" entry on its own line.

create or replace function dela_claim_may(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from staff_roles where person_id = p_person and revoked_at is null
    and (role = 'owner' or (role = 'growth' and dela_claim_flag('claim.growth_manages'))))
$$;
revoke all on function dela_claim_may(uuid) from public, anon, authenticated;

do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_claim_batch_approve(uuid, uuid)'::regprocedure) into v_def;
  v_new := replace(v_def, 'select count(*) into v_today from claim_listings where status = ''created'' and created_at > now() - interval ''24 hours'';',
    'select count(*) into v_today from claim_listings where (status = ''created'' and created_at > now() - interval ''24 hours'')
    or (status = ''ready'' and batch_id <> b.id and batch_id in (select id from claim_batches where status = ''approved''));');
  if v_new = v_def then raise exception 'claim review fixes: dela_claim_batch_approve was not changed'; end if;
  execute v_new;

  select pg_get_functiondef('dela_claim_next(uuid, integer)'::regprocedure) into v_def;
  v_new := replace(v_def, 'status = ''approved'' and dela_switch_on(''claim_listings'', approved_by)', 'status = ''approved'' and dela_switch_on(''claim_listings'', approved_by) and dela_claim_may(approved_by)');
  v_new := replace(v_new, '''approved_by'', (select approved_by from claim_batches where id = p_batch),', '''approved_by'', (select approved_by from claim_batches where id = p_batch), ''not_allowed'', (select status = ''approved'' and not dela_claim_may(approved_by) from claim_batches where id = p_batch),');
  if v_new = v_def then raise exception 'claim review fixes: dela_claim_next was not changed'; end if;
  execute v_new;
end $m$;

-- A batch whose starter may no longer change claim listings is closed: its waiting rows are marked, nothing more is created
create or replace function dela_claim_batch_stop(p_batch uuid) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  update claim_listings set status = 'invalid', problem = 'Stopped: the person who uploaded this sheet may no longer create claim listings.' where batch_id = p_batch and status = 'ready';
  update claim_batches set status = 'done', finished_at = now() where id = p_batch and status = 'approved';
  perform dela_audit('system', null, 'claim_batch_stopped', 'claim_batch', p_batch::text, '{}'::jsonb);
end $$;
revoke all on function dela_claim_batch_stop(uuid) from public, anon, authenticated;

create or replace function dela_team_activity(p_actor uuid, p_day date) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_tz text := coalesce(nullif(dela_setting_text('quota.timezone', ''), ''), 'America/Los_Angeles'); v_from timestamptz; v_to timestamptz; v_day date;
begin
  perform dela_require_staff(p_actor, array['growth']);
  v_day := coalesce(p_day, (now() at time zone v_tz)::date);
  v_from := (v_day::timestamp) at time zone v_tz; v_to := ((v_day + 1)::timestamp) at time zone v_tz;
  return jsonb_build_object('ok', true, 'day', v_day, 'time_zone', v_tz, 'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (
    select a.at, coalesce(nullif(m.bd, '')::bigint, case when a.object_type = 'bd_member' and a.object_id ~ '^[0-9]+$' then a.object_id::bigint end) as bd_member_id, a.action as what, a.detail,
      case when a.actor_type in ('system', 'worker') then 'DELA' else coalesce((select coalesce(nullif(pe.display_name, ''), 'Member ' || pe.bd_member_id) from people pe where pe.id = a.actor_id), 'Unknown') end as who,
      (select string_agg(sr.role, ', ' order by sr.role) from staff_roles sr where sr.person_id = a.actor_id and sr.revoked_at is null) as role
    from audit_log a
    left join lateral jsonb_array_elements_text(case when a.action = 'claim_prepared_saved' and jsonb_typeof(a.detail->'bd_member_ids') = 'array' and jsonb_array_length(a.detail->'bd_member_ids') > 0 then a.detail->'bd_member_ids' else '[""]'::jsonb end) m(bd) on true
    where a.at >= v_from and a.at < v_to and (a.action like 'claim\_%' or a.action like 'pipeline\_%') and a.action <> 'pipeline_marked'
    union all
    select e.at, e.bd_member_id, 'outreach_' || e.stage, jsonb_build_object('tool', e.tool, 'note', left(e.note, 200)),
      coalesce((select coalesce(nullif(pe.display_name, ''), 'Member ' || pe.bd_member_id) from people pe where pe.id = e.by_person), 'DELA'),
      (select string_agg(sr.role, ', ' order by sr.role) from staff_roles sr where sr.person_id = e.by_person and sr.revoked_at is null)
    from pipeline_events e where e.at >= v_from and e.at < v_to and e.stage in ('emailed', 'follow_up')
    union all
    select c.claimed_at, c.bd_member_id, 'listing_claimed', jsonb_build_object('kind', c.kind, 'via', c.via), coalesce((select nullif(pe.display_name, '') from people pe where pe.id = c.person_id), 'The member') || ' (the member)', null
    from claims c where c.claimed_at >= v_from and c.claimed_at < v_to
    order by 1 desc limit 500) x));
end $$;
revoke all on function dela_team_activity(uuid, date) from public, anon, authenticated;
