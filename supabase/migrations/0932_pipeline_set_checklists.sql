-- Step 82e, release 3 (docs/briefs/step-82e-prepared-process-pack.md): checklists in sets. A row of the Documents
-- sheet with type "checklist" names the SOP of the same set it belongs to ("checklist_for": that SOP's subject or
-- title). Dela AI writes the checklist from the SOP's master, once, inside the same monthly budget. Its copy reaches the
-- attorney right after its SOP, under the same heading, and is linked to that SOP (Stacey 2026-12-31: a checklist only
-- when the sheet asks for one; linked to its SOP and listed right after it). Additive.

alter table pipeline_masters add column if not exists sop_master_id uuid references pipeline_masters(id);

-- Start a draft. For a checklist, p.checklist_for names the SOP of the same set: the answer carries that SOP's master,
-- and the checklist takes the SOP's heading, order and area of law when the sheet gives none.
create or replace function dela_pipeline_master_start(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare m pipeline_masters; sop pipeline_masters; v_set text := left(btrim(regexp_replace(coalesce(p->>'set', ''), '\s+', ' ', 'g')), 80); v_key text := left(btrim(coalesce(p->>'doc_key', '')), 200); b jsonb; v_notes jsonb;
  v_check boolean := p->>'type' = 'checklist'; v_for text := lower(btrim(coalesce(p->>'checklist_for', ''))); v_n int;
begin
  perform dela_pipeline_prep_staff(p_actor);
  if not dela_switch_on('pipeline_prefill', p_actor) then return jsonb_build_object('ok', false, 'reason', 'prefill_off'); end if;
  if v_set = '' or v_key = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtext('dela_pipeline_budget'));
  if v_check then
    if v_for = '' then return jsonb_build_object('ok', false, 'reason', 'checklist_for_needed'); end if;
    select count(*) into v_n from pipeline_masters x where x.set_key = dela_pipeline_set_key(v_set) and x.type = 'sop' and (x.subject = v_for or lower(x.title) = v_for)
      and (coalesce(p->>'practice_area', '') = '' or lower(x.practice_area) = lower(p->>'practice_area'));
    if v_n = 0 then return jsonb_build_object('ok', false, 'reason', 'sop_not_found'); end if;
    if v_n > 1 then return jsonb_build_object('ok', false, 'reason', 'sop_ambiguous'); end if;
    select * into sop from pipeline_masters x where x.set_key = dela_pipeline_set_key(v_set) and x.type = 'sop' and (x.subject = v_for or lower(x.title) = v_for)
      and (coalesce(p->>'practice_area', '') = '' or lower(x.practice_area) = lower(p->>'practice_area'));
    if sop.status <> 'drafted' or sop.body is null then return jsonb_build_object('ok', false, 'reason', 'sop_not_drafted', 'title', sop.title); end if;
    v_key := left('checklist|' || sop.doc_key, 200);
  end if;
  select * into m from pipeline_masters where set_key = dela_pipeline_set_key(v_set) and doc_key = v_key;
  if m.id is not null and m.status = 'drafted' and not coalesce((p->>'replace')::boolean, false) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'id', m.id, 'title', m.title, 'version', m.version, 'budget', dela_pipeline_budget());
  end if;
  -- AI review 171: a draft of this document that started in the last three minutes is still running. A second call
  -- (a retry by the AI app, or a second person) is told so and pays for nothing.
  if m.id is not null and m.drafting_since > now() - interval '3 minutes' then
    return jsonb_build_object('ok', false, 'reason', 'being_drafted', 'title', m.title);
  end if;
  b := dela_pipeline_budget();
  if not (b->>'room')::boolean then return jsonb_build_object('ok', false, 'reason', 'budget_reached', 'budget', b); end if;
  if m.id is null then
    insert into pipeline_masters (set_name, set_key, doc_key, created_by) values (v_set, dela_pipeline_set_key(v_set), v_key, p_actor) returning * into m;
  end if;
  update pipeline_masters set type = case when v_check then 'checklist' else 'sop' end, subject = left(coalesce(p->>'subject', ''), 60),
    title = left(coalesce(nullif(btrim(coalesce(p->>'title', '')), ''), case when v_check then sop.title || ' checklist' else '' end), 200),
    practice_area = left(coalesce(nullif(p->>'practice_area', ''), case when v_check then sop.practice_area else '' end), 100), focus = left(coalesce(p->>'focus', ''), 300),
    heading = left(btrim(coalesce(nullif(btrim(coalesce(p->>'heading', '')), ''), case when v_check then sop.heading else '' end)), 80),
    sort = coalesce(nullif(p->>'sort', '')::int, 0), checklist_for = left(coalesce(p->>'checklist_for', ''), 200), sop_master_id = case when v_check then sop.id else null end,
    roles = case when jsonb_typeof(p->'roles') = 'array' then p->'roles' else '[]' end, tools = case when jsonb_typeof(p->'tools') = 'array' then p->'tools' else '[]' end,
    details = left(coalesce(p->>'details', ''), 6000), status = case when status = 'drafted' then 'drafted' else 'pending' end, problem = '', drafting_since = now()
  where id = m.id returning * into m;
  -- A checklist with no order of its own takes its SOP's, so it arrives right after it
  if v_check and coalesce(nullif(p->>'sort', ''), '0') = '0' then update pipeline_masters set sort = sop.sort where id = m.id returning * into m; end if;
  select coalesce(jsonb_agg(jsonb_build_object('name', t->>'name', 'note', dela_tool_team_note(t->>'name'))) filter (where dela_tool_team_note(t->>'name') is not null), '[]') into v_notes
  from jsonb_array_elements(case when jsonb_typeof(p->'tools') = 'array' then p->'tools' else '[]' end) t;
  return jsonb_build_object('ok', true, 'duplicate', false, 'id', m.id, 'tool_notes', v_notes, 'budget', b, 'title', m.title, 'heading', m.heading, 'sort', m.sort, 'practice_area', m.practice_area,
    'sop', case when v_check then jsonb_build_object('title', sop.title, 'body', sop.body) end);
end $$;
revoke all on function dela_pipeline_master_start(uuid, jsonb) from public, anon, authenticated;

-- Every document that waits for this person: by heading and order, an SOP before its checklist
create or replace function dela_pipeline_waiting_all(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'body', x.body, 'org_id', sp.org_id, 'set', x.master_id is not null)
    order by x.master_id is not null, x.heading, x.sort, (x.body->>'type' = 'checklist'), x.prepared_at), '[]')
  from people pe join side_profiles sp on sp.person_id = pe.id and sp.side = 'attorney' and sp.status = 'active'
    join pipeline_playbooks x on x.bd_member_id = pe.bd_member_id and x.status = 'waiting'
  where pe.id = p_person and dela_switch_on('playbook_library', p_person)
$$;
revoke all on function dela_pipeline_waiting_all(uuid) from public, anon, authenticated;

-- Link a delivered checklist to its delivered SOP, for one attorney. Whichever of the two arrives second makes the link.
create or replace function dela_pipeline_link_checklists(p_bd bigint, p_person uuid) returns int language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record; v_n int := 0; v_res jsonb;
begin
  for r in select c.playbook_id as checklist, s.playbook_id as sop
    from pipeline_playbooks c join pipeline_masters cm on cm.id = c.master_id and cm.type = 'checklist' and cm.sop_master_id is not null
      join pipeline_playbooks s on s.bd_member_id = c.bd_member_id and s.master_id = cm.sop_master_id and s.status = 'delivered' and s.playbook_id is not null
    where c.bd_member_id = p_bd and c.status = 'delivered' and c.playbook_id is not null
      and not exists (select 1 from playbook_checklist_links l where l.sop_id = s.playbook_id and l.removed_at is null) loop
    begin
      v_res := dela_ck_link(p_person, 'attorney', r.sop, 'set', r.checklist, false);
      if (v_res->>'ok')::boolean then v_n := v_n + 1; end if;
    exception when others then null; -- the documents are delivered either way; the attorney can link them by hand
    end;
  end loop;
  return v_n;
end $$;
revoke all on function dela_pipeline_link_checklists(bigint, uuid) from public, anon, authenticated;

-- Delivery of a set copy also makes the link
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_pipeline_delivered_set' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$  if x.id is null then return; end if;$a$, $b$  if x.id is null then return; end if;
  perform dela_pipeline_link_checklists(x.bd_member_id, p_person);$b$);
  if v_new = v_def then raise exception 'step 82e: dela_pipeline_delivered_set did not change'; end if;
  execute v_new;
  -- The list of a set shows a checklist's items where an SOP shows its steps
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_pipeline_sets' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$jsonb_array_elements(case when jsonb_typeof(m.body->'steps') = 'array' then m.body->'steps' else '[]' end)$a$,
    $b$jsonb_array_elements(case when jsonb_typeof(m.body->'steps') = 'array' then m.body->'steps' when jsonb_typeof(m.body->'items') = 'array' then m.body->'items' else '[]' end)$b$);
  if v_new = v_def then raise exception 'step 82e: dela_pipeline_sets did not change'; end if;
  execute v_new;
end $m$;
