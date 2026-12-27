-- Step 124 (docs/briefs/step-124-checklist-generate-and-headings.md): "Generate with Dela AI" on a new checklist, and
-- headings inside a checklist.
-- One switch, checklist_generate (created off; it works only with library_checklists on). No new setting: one
-- generation costs ai.credits.playbook, and a heading keeps to library.checklist_item_max_chars.
-- A heading is one more word on each item ("section": the heading the item sits under, "" for none). Two functions
-- now carry it: dela_ck_items (what a run, an SOP link and a gig copy from a checklist version) and dela_ck_run_json
-- (what a run's page gets). A gig's copy keeps every word of an item already, so it needs no change.
-- Additive, safe to run twice. Going back: older code ignores "section" and shows the flat list.

insert into feature_switches (key, label, gate) values
  ('checklist_generate', 'Checklists: "Generate with Dela AI" from the SOP, and headings inside a checklist (step 124; needs library_checklists)', 'Stacey checks it on the site, then opens it to everyone (step 124)')
on conflict (key) do nothing;

-- The items of a checklist body, cleaned: [{id, text, required, role, section}] (an item without id or text is left out)
create or replace function dela_ck_items(p_body jsonb) returns jsonb language sql immutable
set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'text', left(x->>'text', 2000),
      'required', coalesce((x->>'required')::boolean, true), 'role', left(coalesce(x->>'role', ''), 60),
      'section', left(coalesce(x->>'section', ''), 2000)) order by n), '[]')
  from jsonb_array_elements(case when jsonb_typeof(p_body->'items') = 'array' then p_body->'items' else '[]' end) with ordinality t(x, n)
  where jsonb_typeof(x) = 'object' and coalesce(x->>'id', '') <> '' and coalesce(btrim(x->>'text'), '') <> ''
$$;

-- A run's page gets each item's heading (the replace pattern of 0233 and 0243)
do $mig$
declare v_src text; v_new text; v_find text;
begin
  v_src := pg_get_functiondef('dela_ck_run_json(uuid,text,checklist_runs,text)'::regprocedure);
  if position('''section''' in v_src) = 0 then
    v_find := '''role'', coalesce(x->>''role'', ''''),';
    v_new := replace(v_src, v_find, v_find || ' ''section'', coalesce(x->>''section'', ''''),');
    if v_new = v_src then raise exception 'dela_ck_run_json changed (item line); update 0640'; end if;
    execute v_new;
  end if;
end $mig$;
