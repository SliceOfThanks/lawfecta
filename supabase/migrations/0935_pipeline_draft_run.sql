-- Step 82e, after AI review 173 (docs/briefs/step-82e-review-173.md). Additive: older code keeps working.
-- 1. Every draft of a master document has its own run number. The end of a draft and the fallback record of its cost
--    say which run they belong to, so a late answer from an old draft can no longer end a newer draft of the same
--    document, and the cost of one run is counted once.
alter table pipeline_masters add column if not exists draft_run int not null default 0;
alter table pipeline_spend add column if not exists draft_run int;
create index if not exists pipeline_spend_master_run on pipeline_spend (master_id, draft_run);

do $mig$
declare d text; n text;
begin
  select pg_get_functiondef('dela_pipeline_master_start(uuid, jsonb)'::regprocedure) into strict d;
  n := replace(d, 'problem = '''', drafting_since = now()', 'problem = '''', drafting_since = now(), draft_run = draft_run + 1');
  if n = d then raise exception '0935: dela_pipeline_master_start did not change (run number)'; end if;
  d := n;
  n := replace(d, '''duplicate'', false, ''id'', m.id,', '''duplicate'', false, ''id'', m.id, ''run'', m.draft_run,');
  if n = d then raise exception '0935: dela_pipeline_master_start did not change (answer)'; end if;
  execute n;
end $mig$;

-- The end of a draft, with its run. p_run null: the newest run (older code).
create or replace function dela_pipeline_master_done(p_actor uuid, p_id uuid, p_body jsonb, p_model text, p_in int, p_out int, p_notes jsonb, p_problem text, p_run int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare m pipeline_masters; v_cost bigint := dela_pipeline_micros(p_model, p_in, p_out); v_ok boolean := coalesce(jsonb_typeof(p_body) = 'object', false); v_run int; v_old boolean;
begin
  perform dela_pipeline_prep_staff(p_actor);
  select * into m from pipeline_masters where id = p_id for update;
  if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_run := coalesce(p_run, m.draft_run);
  v_old := v_run <> m.draft_run;
  -- One run's cost is written once, also when the same end arrives twice
  -- A call with no run (older code) writes no run on its row, so it is never taken for a run's own record
  if coalesce(p_in, 0) + coalesce(p_out, 0) > 0 and (p_run is null or not exists (select 1 from pipeline_spend s where s.master_id = p_id and s.draft_run = p_run)) then
    insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros, ok, draft_run)
      values (p_actor, p_id, left(coalesce(p_model, ''), 80), greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0), v_cost, v_ok and not v_old and (p_run is null or m.drafting_since is not null), p_run);
  else
    v_cost := 0;
  end if;
  if v_old then
    -- A newer draft of this document has started: the cost is real and is kept, the newer draft is left alone
    update pipeline_masters set cost_micros = cost_micros + v_cost where id = p_id returning * into m;
    return jsonb_build_object('ok', false, 'reason', 'superseded', 'id', m.id, 'set', m.set_name, 'title', m.title, 'version', m.version, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
  end if;
  -- The same end again, or an end after the fallback already closed this run: nothing is changed a second time
  if p_run is not null and m.drafting_since is null then
    update pipeline_masters set cost_micros = cost_micros + v_cost where id = p_id returning * into m;
    return jsonb_build_object('ok', v_ok and m.status = 'drafted' and m.body = p_body, 'reason', 'already_ended', 'id', m.id, 'set', m.set_name, 'title', m.title, 'version', m.version, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
  end if;
  if v_ok then
    update pipeline_masters set body = p_body, title = left(coalesce(nullif(btrim(p_body->>'title'), ''), title), 200), status = 'drafted', version = version + 1, cost_micros = cost_micros + v_cost,
      notes = case when jsonb_typeof(p_notes) = 'array' then p_notes else '[]' end, problem = '', drafted_by = p_actor, drafted_at = now(), drafting_since = null where id = p_id returning * into m;
    perform dela_audit('staff', p_actor, 'pipeline_master_drafted', 'pipeline_master', p_id::text, jsonb_build_object('set', m.set_name, 'title', m.title, 'version', m.version, 'micros', v_cost));
  else
    update pipeline_masters set status = case when status = 'drafted' then 'drafted' else 'failed' end, cost_micros = cost_micros + v_cost, problem = left(coalesce(p_problem, ''), 300), drafting_since = null where id = p_id returning * into m;
  end if;
  return jsonb_build_object('ok', v_ok, 'id', m.id, 'set', m.set_name, 'title', m.title, 'version', m.version, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
end $$;
revoke all on function dela_pipeline_master_done(uuid, uuid, jsonb, text, int, int, jsonb, text, int) from public, anon, authenticated;

create or replace function dela_pipeline_master_done(p_actor uuid, p_id uuid, p_body jsonb, p_model text, p_in int, p_out int, p_notes jsonb, p_problem text) returns jsonb language sql set search_path = public, extensions, pg_temp as $$
  select dela_pipeline_master_done(p_actor, p_id, p_body, p_model, p_in, p_out, p_notes, p_problem, null::int)
$$;
revoke all on function dela_pipeline_master_done(uuid, uuid, jsonb, text, int, int, jsonb, text) from public, anon, authenticated;

-- The fallback record of a draft's cost when its end could not be saved, with its run. p_run null: as before (older code).
create or replace function dela_pipeline_spend_add(p_actor uuid, p_master uuid, p_model text, p_in int, p_out int, p_run int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_cost bigint := dela_pipeline_micros(p_model, p_in, p_out); m pipeline_masters; v_old boolean;
begin
  perform dela_pipeline_prep_staff(p_actor);
  -- Waits for a save of this document that is still running, and then sees what it wrote
  select * into m from pipeline_masters where id = p_master for update;
  if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_drafting'); end if;
  if p_run is not null and exists (select 1 from pipeline_spend s where s.master_id = p_master and s.draft_run = p_run) then
    return jsonb_build_object('ok', false, 'reason', 'already_counted');
  end if;
  v_old := p_run is not null and p_run <> m.draft_run;
  if not v_old and m.drafting_since is null then return jsonb_build_object('ok', false, 'reason', 'not_drafting'); end if;
  if coalesce(p_in, 0) + coalesce(p_out, 0) > 0 then
    insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros, ok, draft_run)
      values (p_actor, p_master, left(coalesce(p_model, ''), 80), greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0), v_cost, false, p_run);
  else
    v_cost := 0;
  end if;
  if v_old then
    update pipeline_masters set cost_micros = cost_micros + v_cost where id = p_master;
    return jsonb_build_object('ok', true, 'superseded', true, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
  end if;
  update pipeline_masters set status = case when status = 'drafted' then 'drafted' else 'failed' end, cost_micros = cost_micros + v_cost, problem = 'The draft could not be kept', drafting_since = null where id = p_master;
  return jsonb_build_object('ok', true, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
end $$;
revoke all on function dela_pipeline_spend_add(uuid, uuid, text, int, int, int) from public, anon, authenticated;

create or replace function dela_pipeline_spend_add(p_actor uuid, p_master uuid, p_model text, p_in int, p_out int) returns jsonb language sql set search_path = public, extensions, pg_temp as $$
  select dela_pipeline_spend_add(p_actor, p_master, p_model, p_in, p_out, null::int)
$$;
revoke all on function dela_pipeline_spend_add(uuid, uuid, text, int, int) from public, anon, authenticated;

-- 2. The flag lookup without a person asking stays for the version before this one and as the inner read of the
--    checked form. Server code calls dela_claim_flags(p_actor, p_ids) only (supabase/functions/api/pipeline_test.ts holds it to that).
comment on function dela_claim_flags(bigint[]) is 'Inner read, no role check. Server code calls dela_claim_flags(uuid, bigint[]).';
