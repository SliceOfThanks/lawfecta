-- Step 82e follow-up (docs/briefs/step-82e-followup-fixes.md): the items AI review 171 left open. Additive.
-- 1. The budget: a draft that is running holds its expected cost, so two people drafting at the same moment cannot
--    both pass the month's budget. The spend of a draft whose save failed is still recorded.
-- 2. The flag of a kept listing (asked not to be listed, duplicate, already a member), for the page and the copied sheet.

create or replace function dela_pipeline_budget() returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_tz text := coalesce(nullif(dela_setting('quota.timezone') #>> '{}', ''), 'America/Los_Angeles'); v_from timestamptz; v_budget bigint; v_spent bigint; v_est bigint; v_n int; v_held bigint;
begin
  begin
    v_from := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  exception when others then
    v_tz := 'America/Los_Angeles'; v_from := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  end;
  -- All in millionths of a dollar
  begin v_budget := round(greatest(coalesce((dela_setting('pipeline.prep_budget_dollars') #>> '{}')::numeric, 0), 0) * 1000000)::bigint; exception when others then v_budget := 0; end;
  v_est := greatest(dela_int_setting('pipeline.prep_estimate_cents', 40), 1)::bigint * 10000;
  select coalesce(sum(micros), 0)::bigint, count(*) filter (where ok) into v_spent, v_n from pipeline_spend where at >= v_from;
  -- A draft that started in the last three minutes and has not ended holds one expected cost
  select count(*) * v_est into v_held from pipeline_masters where drafting_since > now() - interval '3 minutes';
  return jsonb_build_object('budget_cents', (v_budget / 10000)::int, 'spent_cents', ceil(v_spent / 10000.0)::int, 'held_cents', (v_held / 10000)::int,
    'left_cents', (greatest(v_budget - v_spent - v_held, 0) / 10000)::int, 'estimate_cents', (v_est / 10000)::int,
    'room', v_budget - v_spent - v_held >= v_est, 'about_left', (greatest(v_budget - v_spent - v_held, 0) / v_est)::int, 'drafted_this_month', v_n, 'month', to_char(now() at time zone v_tz, 'FMMonth YYYY'), 'timezone', v_tz);
end $$;
revoke all on function dela_pipeline_budget() from public, anon, authenticated;

-- The AI answered and was paid for, and the draft could not be kept: the spend is recorded on its own, once.
create or replace function dela_pipeline_spend_add(p_actor uuid, p_master uuid, p_model text, p_in int, p_out int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_cost bigint := dela_pipeline_micros(p_model, p_in, p_out);
begin
  perform dela_pipeline_prep_staff(p_actor);
  if not exists (select 1 from pipeline_masters where id = p_master and drafting_since is not null) then return jsonb_build_object('ok', false, 'reason', 'not_drafting'); end if;
  if coalesce(p_in, 0) + coalesce(p_out, 0) > 0 then
    insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros, ok) values (p_actor, p_master, left(coalesce(p_model, ''), 80), greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0), v_cost, false);
  end if;
  update pipeline_masters set status = case when status = 'drafted' then 'drafted' else 'failed' end, cost_micros = cost_micros + v_cost, problem = 'The draft could not be kept', drafting_since = null where id = p_master;
  return jsonb_build_object('ok', true, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
end $$;
revoke all on function dela_pipeline_spend_add(uuid, uuid, text, int, int) from public, anon, authenticated;

-- The flag of each kept listing, in plain words. Empty when there is none.
create or replace function dela_claim_flags(p_ids bigint[]) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_object_agg(l.bd_member_id::text, case when l.asked_out then 'Asked not to be listed. Do not contact.' else l.problem end), '{}'::jsonb)
  from claim_listings l where l.bd_member_id = any(p_ids) and l.status = 'created' and (l.asked_out or l.problem <> '')
$$;
revoke all on function dela_claim_flags(bigint[]) from public, anon, authenticated;

-- The list of kept listings says the same words for someone who asked not to be listed
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_claim_kept' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, 'l.problem as flag', $b$case when l.asked_out then 'Asked not to be listed. Do not contact.' else l.problem end as flag$b$);
  if v_new = v_def then raise exception 'step 82e follow-up: dela_claim_kept did not change'; end if;
  execute v_new;
end $m$;
