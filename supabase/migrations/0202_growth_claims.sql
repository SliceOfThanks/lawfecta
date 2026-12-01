-- Step 82d (docs/briefs/step-82d-growth-claim-listings.md), Stacey 2026-12-01: "We should be able to upload CSV to MCP and
-- it create the info, and then Michelle should be able to login in BD as claim listing user to update/refine."
-- Her answers: the team role "growth" uploads a sheet and DELA creates the ready rows at once, refines a listing through the
-- connector (and on the website), takes a listing down, makes claim links, and writes profile sections that show at once.
-- No email to her: an activity stream for each day in the admin area (member number, what happened, who did it).
-- Additive: three settings, two new functions, and existing functions changed in place (their arguments and answers stay).

insert into settings (key, value, label, section, unit, status, source, note) values
  ('claim.growth_manages', 'true'::jsonb, 'Claim listings: the role Growth may create, correct, take down, make claim links and write profile sections', 'Pipeline', '', 'C', 'Stacey 2026-12-01 (step 82d)',
   'With No, only an owner does these, and Growth reads.'),
  ('claim.create_at_once', 'true'::jsonb, 'Claim listings: a checked sheet starts creating its ready rows at once, with no click', 'Pipeline', '', 'C', 'Stacey 2026-12-01 (step 82d)',
   'With No, a checked sheet waits on the Pipeline page for "Create these listings". The daily cap (claim.per_day) and the batch cap (claim.batch_max) apply either way.'),
  ('claim.prepared_live_at_once', 'true'::jsonb, 'Claim listings: profile sections the team writes show on the claim page at once', 'Pipeline', '', 'C', 'Stacey 2026-12-01 (step 82d)',
   'With No, they wait as drafts until an owner approves them on the Pipeline page.')
on conflict (key) do nothing;

create or replace function dela_claim_flag(p_key text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(dela_setting(p_key) = 'true'::jsonb, false)
$$;
revoke all on function dela_claim_flag(text) from public, anon, authenticated;

-- Who may change claim listings: an owner, and the role growth while claim.growth_manages is Yes. Checked at the moment of each call.
create or replace function dela_claim_staff(p_actor uuid) returns void language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, case when dela_claim_flag('claim.growth_manages') then array['growth'] else '{}'::text[] end);
end $$;
revoke all on function dela_claim_staff(uuid) from public, anon, authenticated;

-- The functions that changed claim listings were for an owner only. They now ask dela_claim_staff.
do $m$
declare f text; v_def text; v_new text;
begin
  foreach f in array array['dela_claim_batch_save', 'dela_claim_batch_approve', 'dela_claim_batch_cancel', 'dela_claim_listing_of', 'dela_claim_removed', 'dela_claim_link_make', 'dela_claim_prepare_save', 'dela_claim_prepared_set'] loop
    select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = f;
    if v_def is null then raise exception 'step 82d: function % not found', f; end if;
    v_new := replace(v_def, 'perform dela_require_staff(p_actor, ''{}'');', 'perform dela_claim_staff(p_actor);');
    if v_new = v_def then raise exception 'step 82d: no owner check found in %', f; end if;
    execute v_new;
  end loop;
end $m$;

-- Profile sections the team writes show at once while claim.prepared_live_at_once is Yes; the audit names each listing
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_claim_prepare_save(uuid, jsonb, text)'::regprocedure) into v_def;
  v_new := replace(v_def, 'coalesce(r->''body'', ''{}''::jsonb), ''draft'', p_request_id, p_actor, now(), now(), null, null)',
    'coalesce(r->''body'', ''{}''::jsonb), case when dela_claim_flag(''claim.prepared_live_at_once'') then ''approved'' else ''draft'' end, p_request_id, p_actor, now(), now(), case when dela_claim_flag(''claim.prepared_live_at_once'') then p_actor end, case when dela_claim_flag(''claim.prepared_live_at_once'') then now() end)');
  v_new := replace(v_new, 'status = case when claim_prepared.request_id = excluded.request_id then claim_prepared.status else ''draft'' end,',
    'status = case when claim_prepared.request_id = excluded.request_id then claim_prepared.status else excluded.status end,');
  v_new := replace(v_new, 'approved_by = case when claim_prepared.request_id = excluded.request_id then claim_prepared.approved_by end,',
    'approved_by = case when claim_prepared.request_id = excluded.request_id then claim_prepared.approved_by else excluded.approved_by end,');
  v_new := replace(v_new, 'approved_at = case when claim_prepared.request_id = excluded.request_id then claim_prepared.approved_at end;',
    'approved_at = case when claim_prepared.request_id = excluded.request_id then claim_prepared.approved_at else excluded.approved_at end;');
  v_new := replace(v_new, 'jsonb_build_object(''listings'', n));',
    'jsonb_build_object(''listings'', n, ''bd_member_ids'', (select coalesce(jsonb_agg((x->>''bd_member_id'')::bigint), ''[]'') from jsonb_array_elements(coalesce(p_rows, ''[]''::jsonb)) x), ''live'', dela_claim_flag(''claim.prepared_live_at_once'')));');
  if (length(v_new) - length(v_def)) < 400 then raise exception 'step 82d: dela_claim_prepare_save was not changed as expected'; end if;
  execute v_new;
end $m$;

-- Each listing the job creates (or cannot create) is in the audit, under the person who uploaded the sheet
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_claim_result(uuid, boolean, bigint, text, text)'::regprocedure) into v_def;
  v_new := replace(v_def, '  if l.id is null then return; end if;',
    '  if l.id is null then return; end if;
  perform dela_audit(''staff'', (select created_by from claim_batches where id = l.batch_id), case when p_ok then ''claim_listing_created'' else ''claim_listing_failed'' end,
    case when p_ok then ''bd_member'' else ''claim_batch'' end, case when p_ok then p_bd::text else l.batch_id::text end,
    jsonb_build_object(''kind'', l.kind, ''name'', coalesce(nullif(btrim(l.first_name || '' '' || l.last_name), ''''), l.company), ''row'', l.row_no, ''problem'', left(coalesce(p_problem, ''''), 200)));');
  if v_new = v_def then raise exception 'step 82d: dela_claim_result was not changed'; end if;
  execute v_new;
end $m$;

-- A checked sheet starts creating at once while claim.create_at_once is Yes (the same steps as "Create these listings").
-- The answer says whether it started and, if not, why (daily cap, nothing ready).
create or replace function dela_claim_batch_save_start(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r jsonb; a jsonb;
begin
  r := dela_claim_batch_save(p_actor, p);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if r->>'status' <> 'draft' or not dela_claim_flag('claim.create_at_once') then return r || jsonb_build_object('started', r->>'status' in ('approved', 'done')); end if;
  if coalesce((r->'counts'->>'ready')::int, 0) = 0 then return r || jsonb_build_object('started', false, 'start_reason', 'nothing_ready'); end if;
  a := dela_claim_batch_approve(p_actor, (r->>'batch_id')::uuid);
  if not coalesce((a->>'ok')::boolean, false) then return r || jsonb_build_object('started', false, 'start_reason', a->>'reason', 'cap', a->'cap'); end if;
  return dela_claim_batch_get(p_actor, (r->>'batch_id')::uuid) || jsonb_build_object('duplicate', coalesce((r->>'duplicate')::boolean, false), 'started', true);
end $$;
revoke all on function dela_claim_batch_save_start(uuid, jsonb) from public, anon, authenticated;

-- Who uploaded each sheet, for the Pipeline page
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_claim_batches(uuid)'::regprocedure) into v_def;
  v_new := replace(v_def, '''batch_id'', b.id, ''status'', b.status,',
    '''batch_id'', b.id, ''status'', b.status, ''by'', (select coalesce(nullif(pe.display_name, ''''), ''Member '' || pe.bd_member_id) from people pe where pe.id = b.created_by),');
  v_new := replace(v_new, '''ok'', true, ''on'', dela_switch_on(''claim_listings'', p_actor),',
    '''ok'', true, ''on'', dela_switch_on(''claim_listings'', p_actor), ''growth_manages'', dela_claim_flag(''claim.growth_manages''), ''create_at_once'', dela_claim_flag(''claim.create_at_once''), ''prepared_live'', dela_claim_flag(''claim.prepared_live_at_once''),');
  if (length(v_new) - length(v_def)) < 300 then raise exception 'step 82d: dela_claim_batches was not changed'; end if;
  execute v_new;
end $m$;

-- The team's activity for one day (in the time zone of quota.timezone): when, the website member number, what happened, who did it.
-- From the audit log (claim listings and the pipeline), the outreach recorded in the pipeline, and claims by the members themselves.
create or replace function dela_team_activity(p_actor uuid, p_day date) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_tz text := coalesce(nullif(dela_setting_text('quota.timezone', ''), ''), 'America/Los_Angeles'); v_from timestamptz; v_to timestamptz; v_day date;
begin
  perform dela_require_staff(p_actor, array['growth']);
  v_day := coalesce(p_day, (now() at time zone v_tz)::date);
  v_from := (v_day::timestamp) at time zone v_tz; v_to := ((v_day + 1)::timestamp) at time zone v_tz;
  return jsonb_build_object('ok', true, 'day', v_day, 'time_zone', v_tz, 'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (
    select a.at, case when a.object_type = 'bd_member' and a.object_id ~ '^[0-9]+$' then a.object_id::bigint end as bd_member_id, a.action as what, a.detail,
      case when a.actor_type in ('system', 'worker') then 'DELA' else coalesce((select coalesce(nullif(pe.display_name, ''), 'Member ' || pe.bd_member_id) from people pe where pe.id = a.actor_id), 'Unknown') end as who,
      (select string_agg(sr.role, ', ' order by sr.role) from staff_roles sr where sr.person_id = a.actor_id and sr.revoked_at is null) as role
    from audit_log a
    where a.at >= v_from and a.at < v_to and (a.action like 'claim\_%' or a.action like 'pipeline\_%') and a.action <> 'pipeline_marked'
    union all
    select e.at, e.bd_member_id, 'outreach_' || e.stage, jsonb_build_object('tool', e.tool, 'note', left(e.note, 200)),
      coalesce((select coalesce(nullif(pe.display_name, ''), 'Member ' || pe.bd_member_id) from people pe where pe.id = e.by_person), 'DELA'),
      (select string_agg(sr.role, ', ' order by sr.role) from staff_roles sr where sr.person_id = e.by_person and sr.revoked_at is null)
    from pipeline_events e where e.at >= v_from and e.at < v_to and e.stage in ('emailed', 'follow_up')
    union all
    select c.claimed_at, c.bd_member_id, 'listing_claimed', jsonb_build_object('kind', c.kind, 'via', c.via), 'The member', null
    from claims c where c.claimed_at >= v_from and c.claimed_at < v_to
    order by 1 desc limit 500) x));
end $$;
revoke all on function dela_team_activity(uuid, date) from public, anon, authenticated;
