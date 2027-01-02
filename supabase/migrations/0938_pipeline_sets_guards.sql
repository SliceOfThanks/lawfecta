-- Step 82e, after AI review 177: guards for the sets of master documents. Additive: nothing is removed or renamed, and
-- the server code released before this keeps working with the same calls and the same answers.
-- 1. A second draft of a document is refused while its newest draft is still running.
-- 2. The longest a running draft is counted as running is a setting (it was written in the code).
-- 3. The list of sets says how much of the other documents of a set a new draft reads (two new settings).
-- 4. A kept help page can be dropped by a team member, and its setting says plainly what the days mean.

-- ---------- The settings ----------
insert into settings (key, value, label, section, unit, status, source, note) values
  ('pipeline.prep_hold_max_minutes', '30'::jsonb, 'Pipeline: the longest a running draft is counted as running, in minutes', 'Pipeline', 'minutes', 'R', 'Claude 2027-01-02 (AI review 177)',
    'A draft whose end never arrives (the server stopped in the middle) stops holding its expected cost and stops blocking a new draft of the same document after this long. Keep it longer than the longest draft takes. Between 5 and 120.'),
  ('pipeline.set_context_docs', '6'::jsonb, 'Pipeline: how many other documents of a set a new draft reads', 'Pipeline', 'documents', 'R', 'Claude 2027-01-02 (AI review 177)',
    'Before Dela AI drafts a document of a set, it reads this many of the documents already drafted in that set, so the documents of one set agree with each other. More documents make each draft cost a little more. Between 0 and 12. 0 turns it off.'),
  ('pipeline.set_context_chars', '3500'::jsonb, 'Pipeline: how much text of the other documents a new draft reads', 'Pipeline', 'characters', 'R', 'Claude 2027-01-02 (AI review 177)',
    'The most text, in characters, that Dela AI reads from the other documents of a set before it drafts a new one, so the documents of one set agree with each other. More text makes each draft cost a little more. Between 500 and 12000.')
on conflict (key) do nothing;

update settings set label = 'Pipeline: days before a kept help page is read again',
  note = 'When Dela AI reads a tool''s help page for one prepared document, it keeps what it read and uses it for the next documents that name the same link. A kept page is never deleted by itself. After this many days Dela AI reads the site again. If the site refuses at that point, the kept copy is still used. A team member can drop a kept page.'
where key = 'pipeline.help_page_keep_days';

-- A whole number from Settings, kept between two limits. A value that is not a whole number gives the default, so a
-- slip in Settings cannot stop a draft or the budget.
create or replace function dela_pipeline_int(p_key text, p_default int, p_min int, p_max int) returns int language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v numeric;
begin
  -- A number too large for a whole number still counts as the most, and 12.0 as 12
  begin v := (dela_setting(p_key) #>> '{}')::numeric; exception when others then v := null; end;
  if v is null or jsonb_typeof(dela_setting(p_key)) <> 'number' or v <> trunc(v) then return p_default; end if;
  return least(greatest(v, p_min), p_max)::int;
exception when others then
  return p_default;
end $$;
revoke all on function dela_pipeline_int(text, int, int, int) from public, anon, authenticated;

-- ---------- 2. The longest a draft is counted as running ----------
create or replace function dela_pipeline_hold_max() returns interval language sql stable set search_path = public, extensions, pg_temp as $$
  select make_interval(mins => dela_pipeline_int('pipeline.prep_hold_max_minutes', 30, 5, 120))
$$;
revoke all on function dela_pipeline_hold_max() from public, anon, authenticated;

-- The hold for a draft with no run row: between 3 minutes and the longest above
create or replace function dela_pipeline_hold() returns interval language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  return make_interval(mins => least(greatest(dela_int_setting('pipeline.prep_hold_minutes', 3), 3), (extract(epoch from dela_pipeline_hold_max()) / 60)::int));
exception when others then
  return interval '3 minutes';
end $$;
revoke all on function dela_pipeline_hold() from public, anon, authenticated;

-- ---------- 1. No second draft of a document while its newest draft runs ----------
-- The older refusal looks at the hold setting only (3 minutes), so a draft that ran longer could be started a second
-- time and paid for twice. The newest run, while open and younger than the longest above, now refuses the same way.
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_pipeline_master_start(uuid, jsonb)'::regprocedure) into strict v_def;
  v_new := replace(v_def, $a$  b := dela_pipeline_budget();
  if not (b->>'room')::boolean then$a$,
    $b$  if m.id is not null and exists (select 1 from pipeline_runs r where r.master_id = m.id and r.run = m.draft_run and r.ended_at is null and r.started_at > now() - dela_pipeline_hold_max()) then
    return jsonb_build_object('ok', false, 'reason', 'being_drafted', 'title', m.title);
  end if;
  b := dela_pipeline_budget();
  if not (b->>'room')::boolean then$b$);
  if v_new = v_def then raise exception '0938: dela_pipeline_master_start did not change (open run)'; end if;
  execute v_new;
end $m$;
revoke all on function dela_pipeline_master_start(uuid, jsonb) from public, anon, authenticated;

-- ---------- 3. What a new draft reads of its set ----------
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_pipeline_sets(uuid, text)'::regprocedure) into strict v_def;
  v_new := replace(v_def, $a$'docs_per_attorney', dela_int_setting('pipeline.docs_per_attorney', 3),$a$,
    $b$'docs_per_attorney', dela_int_setting('pipeline.docs_per_attorney', 3),
    'context_docs', dela_pipeline_int('pipeline.set_context_docs', 6, 0, 12), 'context_chars', dela_pipeline_int('pipeline.set_context_chars', 3500, 500, 12000),$b$);
  if v_new = v_def then raise exception '0938: dela_pipeline_sets did not change (context)'; end if;
  execute v_new;
end $m$;
revoke all on function dela_pipeline_sets(uuid, text) from public, anon, authenticated;

-- ---------- 4. Drop a kept help page ----------
create or replace function dela_pipeline_help_page_drop(p_actor uuid, p_url text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_n int;
begin
  perform dela_pipeline_prep_staff(p_actor);
  delete from pipeline_help_pages where url_key = dela_pipeline_url_key(p_url);
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'dropped', v_n > 0);
end $$;
revoke all on function dela_pipeline_help_page_drop(uuid, text) from public, anon, authenticated;
-- 0938 complete
