-- Step 82e, after AI review 172 (docs/briefs/step-82e-review-172.md). Additive: nothing is removed or renamed.
-- 1. dela_claim_flags with the person asking: only the Lawfecta Team reads a listing's flag. The older form stays for older code.
-- 2. How long a running draft holds its expected cost is a setting (pipeline.prep_hold_minutes), no longer typed in code.
-- 3. dela_pipeline_spend_add waits for the document's row, so a save that finishes late cannot be counted twice.
-- 4. A listing's flag text (duplicate, already a member) is brought up to date at every read of the website.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('pipeline.prep_hold_minutes', '3'::jsonb, 'Pipeline: minutes a running draft holds its expected cost', 'Pipeline', 'minutes', 'R', 'Claude 2027-01-01 (AI review 172)',
    'While Dela AI drafts a master document, its expected cost is set aside from the month''s budget and a second draft of the same document is refused. This is the longest that lasts if the draft never ends. Keep it longer than the longest draft takes. Between 1 and 30.')
on conflict (key) do nothing;

-- A value that is not a whole number counts as 3, so a slip in Settings cannot stop the budget from being read
create or replace function dela_pipeline_hold() returns interval language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  return make_interval(mins => least(greatest(dela_int_setting('pipeline.prep_hold_minutes', 3), 1), 30));
exception when others then
  return interval '3 minutes';
end $$;
revoke all on function dela_pipeline_hold() from public, anon, authenticated;

-- The budget and the start of a draft read the setting
do $m$
declare v_def text; v_new text; f text;
begin
  foreach f in array array['dela_pipeline_budget', 'dela_pipeline_master_start'] loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.proname = f and p.pronamespace = 'public'::regnamespace;
    v_new := replace(v_def, $a$now() - interval '3 minutes'$a$, 'now() - dela_pipeline_hold()');
    if v_new = v_def then raise exception 'review 172: % did not change', f; end if;
    execute v_new;
  end loop;
end $m$;

create or replace function dela_pipeline_spend_add(p_actor uuid, p_master uuid, p_model text, p_in int, p_out int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_cost bigint := dela_pipeline_micros(p_model, p_in, p_out); m pipeline_masters;
begin
  perform dela_pipeline_prep_staff(p_actor);
  -- Waits for a save of this document that is still running, and then sees that it ended
  select * into m from pipeline_masters where id = p_master for update;
  if m.id is null or m.drafting_since is null then return jsonb_build_object('ok', false, 'reason', 'not_drafting'); end if;
  if coalesce(p_in, 0) + coalesce(p_out, 0) > 0 then
    insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros, ok) values (p_actor, p_master, left(coalesce(p_model, ''), 80), greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0), v_cost, false);
  end if;
  update pipeline_masters set status = case when status = 'drafted' then 'drafted' else 'failed' end, cost_micros = cost_micros + v_cost, problem = 'The draft could not be kept', drafting_since = null where id = p_master;
  return jsonb_build_object('ok', true, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
end $$;
revoke all on function dela_pipeline_spend_add(uuid, uuid, text, int, int) from public, anon, authenticated;

create or replace function dela_claim_flags(p_actor uuid, p_ids bigint[]) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['growth']);
  return dela_claim_flags(p_ids);
end $$;
revoke all on function dela_claim_flags(uuid, bigint[]) from public, anon, authenticated;

-- A listing already kept gets its flag text again at each read: a duplicate that appeared later is named, one that is gone is cleared
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.proname = 'dela_claim_import_save' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, 'seen_at = now(), plan_id = v_plan, asked_out = v_asked where id = l.id;',
    $b$seen_at = now(), plan_id = v_plan, asked_out = v_asked,
        problem = case when v_asked then 'This person or firm asked not to be listed.' when 'duplicate' = any(v_flags) then 'The same name and state, or the same email, as website member ' || coalesce(v_other::text, '') || '.'
             when 'already_a_member' = any(v_flags) then 'A Dela AI member already has this email address.' else '' end where id = l.id;$b$);
  if v_new = v_def then raise exception 'review 172: dela_claim_import_save did not change'; end if;
  execute v_new;
end $m$;
