-- Step 124: a checklist item's heading ("section") travels with the item into what a run, an SOP link and a gig copy,
-- and the switch checklist_generate exists and starts off.
\set ON_ERROR_STOP on
do $$
declare v jsonb;
begin
  v := dela_ck_items('{"items":[{"id":"a","text":"One","section":"Before closing"},{"id":"b","text":"Two","required":false,"role":"Paralegal","section":"Before closing"},{"id":"c","text":"Three"},{"id":"","text":"No id","section":"X"}]}'::jsonb);
  perform t_ok(jsonb_array_length(v) = 3, 'an item without an id is left out, the rest stay');
  perform t_ok(v->0->>'section' = 'Before closing' and v->1->>'section' = 'Before closing', 'each item keeps its heading');
  perform t_ok(v->2->>'section' = '', 'an item without a heading gets an empty one');
  perform t_ok((v->1->>'required')::boolean = false and v->1->>'role' = 'Paralegal', 'required and role are kept as before');
  perform t_ok(position('''section''' in pg_get_functiondef('dela_ck_run_json(uuid,text,checklist_runs,text)'::regprocedure)) > 0, 'a run''s page gets each item''s heading');
  perform t_ok(exists (select 1 from feature_switches where key = 'checklist_generate'), 'the switch checklist_generate exists');
end $$;
