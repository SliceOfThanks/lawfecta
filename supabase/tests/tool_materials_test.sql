-- Step 96b-3 tests (docs/briefs/step-96b-3-tool-materials.md): the Team's materials and notes, the firms that take the
-- Team's note, the review every 6 months, the settings and the daily jobs. Runs in a transaction that is rolled back.
\set ON_ERROR_STOP 1
begin;
do $$
declare att uuid; staff uuid; growth uuid; org uuid; tool uuid; r jsonb; v_run uuid; threw boolean; n int;
begin
  perform t_ok(dela_int_setting('tools.material_max_mb', 0) = 25 and dela_int_setting('tools.materials_per_tool', 0) = 20 and dela_int_setting('tools.material_video_minutes', 0) = 90
    and dela_int_setting('tools.review_months', 0) = 6 and dela_int_setting('tools.review_pages_per_source', 0) = 8 and dela_int_setting('tools.review_cost_cap_cents', 0) = 300, 'the limits are settings');
  perform t_ok(position('tool_review' in pg_get_functiondef('dela_maybe_queue_daily'::regproc)) > 0, 'the review is one of the daily jobs');
  perform t_ok(position('dela_tool_review_line' in pg_get_functiondef('dela_daily_summary'::regproc)) > 0, 'and the daily summary has its line');
  insert into people (bd_member_id, display_name, email) values (9981, 'Tara Team', 'tara96b3@login.invalid') returning id into staff;
  insert into people (bd_member_id, display_name, email) values (9982, 'Gil Growth', 'gil96b3@login.invalid') returning id into growth;
  insert into people (bd_member_id, display_name, email) values (9983, 'Ada Attorney', 'ada96b3@login.invalid') returning id into att;
  insert into staff_roles (person_id, role) values (staff, 'support'), (growth, 'growth');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  org := dela_side_org(att, 'attorney');
  insert into firm_tools (org_id, name, source, added_by, read_state, read_note) values (org, 'Clio', 'catalog', att, 'needs_you', 'blocked') returning id into tool;

  -- Who may add
  threw := false; begin perform dela_admin_tool_material_start(growth, '{"name":"Clio","kind":"note","body":"Clio keeps matters.","request_id":"g1"}'); exception when others then threw := true; end;
  perform t_ok(threw, 'only the owner and support add materials');
  threw := false; begin perform dela_admin_tool_material_start(att, '{"name":"Clio","kind":"note","body":"Clio keeps matters.","request_id":"a1"}'); exception when others then threw := true; end;
  perform t_ok(threw, 'a member never can');
  r := dela_admin_tool_material_start(staff, '{"name":"clio","kind":"note","body":"Clio keeps each case as a matter.","request_id":"s1"}');
  perform t_ok((r->>'ok')::boolean and r->>'name' = 'Clio' and r->>'status' = 'ready', 'a typed note is ready at once, under the product''s own spelling');
  perform t_ok((dela_admin_tool_material_start(staff, '{"name":"Clio","kind":"note","body":"Clio keeps each case as a matter.","request_id":"s1"}')->>'duplicate')::boolean, 'the same request twice is one material');
  r := dela_admin_tool_material_start(staff, '{"name":"Clio","kind":"file","file_name":"guide.pdf","size_bytes":1000,"request_id":"s2"}');
  perform t_ok(r->>'storage_path' like 'team/tools/%.pdf' and r->>'status' = 'uploading', 'a file gets a private storage path');
  perform t_ok(dela_admin_tool_material_start(staff, '{"name":"Clio","kind":"file","file_name":"x.exe","size_bytes":10,"request_id":"s3"}')->>'reason' = 'file_type', 'only the listed file types');
  perform t_ok(dela_admin_tool_material_start(staff, ('{"name":"Clio","kind":"file","file_name":"cap.vtt","size_bytes":10,"request_id":"s4","parent_id":"' || (r->>'id') || '"}')::jsonb)->>'reason' = 'not_found', 'a transcript belongs to a video or recording only');

  -- The note reaches the firm whose site blocked readers, and goes away again
  r := dela_admin_tool_note_save(null, 'Clio', '{"lines":["Clio keeps matters."],"how":[],"links":[],"sources":[{"title":"Note","kind":"note"}],"from":"team"}', 'dela', 'Written from 1 material', 2, null);
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 1, 'Dela AI writes version 1');
  perform t_ok((select read_state = 'done' and learned_from = 'team' from firm_tools where id = tool), 'the firm''s Clio takes the Team''s note at once');
  perform t_ok((dela_firm_tools_list(att)->0->>'from_team')::boolean and dela_firm_tools_list(att)->0->'lines'->>0 = 'Clio keeps matters.', 'and shows it');
  perform t_ok(dela_admin_tool_note_save(staff, 'Clio', null, 'team', 'Removed', 0, 7)->>'reason' = 'changed_meanwhile', 'an edit from an older version is refused');
  r := dela_admin_tool_note_save(staff, 'Clio', null, 'team', 'Removed', 0, 1);
  perform t_ok((select read_state = 'needs_you' and learned_from = 'help' from firm_tools where id = tool), 'without a note the firm is back where it was');
  threw := false; begin delete from tool_notes where name = 'Clio'; exception when others then threw := true; end;
  perform t_ok(threw, 'notes are append-only');
  threw := false; begin update tool_team_history set action = 'x'; exception when others then threw := true; end;
  perform t_ok(threw, 'the history is append-only');

  -- A review run: once per key, and once per product
  update tool_help_sources set state = 'confirmed', decided_at = now() - interval '7 months', created_at = now() - interval '7 months' where name = 'Clio' and proposed_by = 'seed';
  update feature_switches set state = 'staff' where key = 'tool_reading';
  insert into test_members (email, plan_code, expires_at, note) values ('ada96b3@login.invalid', 'att_plus', now() + interval '1 day', 'tool materials sql test');
  perform t_ok(jsonb_array_length(dela_tool_review_due()) = 1, 'Clio is due: confirmed, used by a firm the switch reaches, older than 6 months');
  r := dela_tool_review_start('day:test', null, null);
  v_run := (r->>'run_id')::uuid;
  perform t_ok((dela_tool_review_start('day:test', null, null)->>'duplicate')::boolean, 'one run per day');
  perform t_ok((dela_tool_review_record(v_run, 'Clio', '{"state":"blocked"}')->>'ok')::boolean, 'recorded');
  perform t_ok((dela_tool_review_record(v_run, 'Clio', '{"state":"updated","note":{}}')->>'duplicate')::boolean, 'once per product per run');
  perform t_ok((select notified_at is not null from tool_review_runs where id = v_run), 'the last product ends the run with its notice');
  select count(*) into n from notifications where person_id = staff and kind = 'tool_review';
  perform t_ok(n = 1, 'one notice to the Team');
  perform t_ok(jsonb_array_length(dela_tool_review_due()) = 0, 'reviewed: not due again until the interval passes');
  perform t_ok(dela_tool_review_line() like ' Tool review: 0 updated, 1 needs a look%', 'the daily summary line');
  perform t_ok(dela_ai_cents('no-such-model', 1000000, 0) >= 0, 'cost in whole cents');
end $$;
rollback;
select 'tool materials tests passed' as result;
