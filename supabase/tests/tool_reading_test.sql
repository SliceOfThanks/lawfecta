-- Step 96b-2 tests (docs/briefs/step-96b-2-tool-help-reading.md): Dela AI reads the public help pages of a firm's tools.
-- The switch and who it reaches; starting a reading (permission, the same request twice, one at a time, free readings
-- and the cap); the job's check when it runs; finishing once; the help addresses the Team confirms; what is kept (a
-- note and links, never pages); the notes used only by the firm's own members; the gig's help links. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

do $$
declare
  att uuid; att2 uuid; fl uuid; staff uuid; org uuid; org2 uuid; clio uuid; acme uuid; t2 uuid; rd uuid; rd2 uuid; pb uuid; gig uuid; r jsonb; v_switch text; v_free jsonb; n int;
begin
  select state into v_switch from feature_switches where key = 'tool_reading';
  select value into v_free from settings where key = 'tools.free_reads_per_firm';
  perform t_ok(v_switch = 'off', 'the migration creates the switch off');
  perform t_ok((select count(*) from tool_help_sources where proposed_by = 'seed' and state = 'confirmed') = 0 and (select count(*) from tool_help_sources where proposed_by = 'seed') >= 20,
    'Claude''s starting list of help addresses is only proposed: none is used until the Team confirms it');
  perform t_ok(dela_int_setting('tools.pages_per_tool', 0) = 5 and dela_int_setting('tools.pages_per_firm_day', 0) = 60 and dela_int_setting('tools.free_reads_per_firm', 0) = 20
    and dela_int_setting('tools.page_max_kb', 0) = 600 and dela_int_setting('tools.fetch_seconds', 0) = 8 and dela_int_setting('tools.read_seconds', 0) = 60 and dela_int_setting('tools.max_redirects', 0) = 3,
    'the limits are settings');
  insert into people (bd_member_id, display_name, email) values (9971, 'Tia Tools', 'tia96b2@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9972, 'Ola Other', 'ola96b2@login.invalid') returning id into att2;
  insert into people (bd_member_id, display_name, email) values (9973, 'Fin Freelancer', 'fin96b2@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9974, 'Sam Support', 'sam96b2@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'support');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(att2, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  org := dela_side_org(att, 'attorney');
  org2 := dela_side_org(att2, 'attorney');
  insert into firm_tools (org_id, name, source, added_by) values (org, 'Clio', 'catalog', att) returning id into clio;
  insert into firm_tools (org_id, name, url, source, added_by) values (org, 'Acme Case', 'https://www.acme-case.example', 'pasted', att) returning id into acme;
  insert into firm_tools (org_id, name, source, added_by) values (org2, 'Clio', 'catalog', att2) returning id into t2;

  -- ---------- 1. The switch ----------
  perform t_ok(dela_firm_tool_read_start(att, clio, 'again', 'r1')->>'reason' = 'reading_off' and not (dela_firm_tools_view(att)->>'on')::boolean, 'switch off: nothing is read and nothing is offered');
  update feature_switches set state = 'staff' where key = 'tool_reading';
  perform t_ok(not dela_tool_reading_on(att) and dela_tool_reading_on(staff), 'at "staff": the Lawfecta Team');
  insert into test_members (email, plan_code, expires_at, note) values ('tia96b2@login.invalid', 'att_plus', now() + interval '1 day', 'tool reading sql test');
  perform t_ok(dela_tool_reading_on(att) and not dela_tool_reading_on(att2), 'and a listed test account, and nobody else');
  update feature_switches set state = 'everyone' where key = 'tool_reading';

  -- ---------- 2. Starting a reading ----------
  perform t_ok(dela_firm_tool_read_start(fl, clio, 'again', 'r1')->>'reason' = 'attorneys_only', 'a freelancer has no firm tools to read (decision 7)');
  perform t_ok(dela_firm_tool_read_start(att2, clio, 'again', 'r1')->>'reason' = 'not_found', 'another firm cannot read this firm''s tool');
  perform t_ok(dela_firm_tool_read_start(att, clio, 'bogus', 'r1')->>'reason' = 'bad_request' and dela_firm_tool_read_start(att, clio, 'again', '')->>'reason' = 'bad_request', 'a reason and a request are needed');
  r := dela_firm_tool_read_start(att, clio, 'saved', 'saved:' || clio);
  perform t_ok((r->>'ok')::boolean and (r->>'free')::boolean, 'the first reading is free: ' || r::text);
  rd := (r->>'read_id')::uuid;
  perform t_ok((select read_state from firm_tools where id = clio) = 'reading', 'the tool shows it is being read');
  perform t_ok((dela_firm_tool_read_start(att, clio, 'saved', 'saved:' || clio)->>'read_id')::uuid = rd, 'the same request twice is one reading');
  r := dela_firm_tool_read_start(att, clio, 'again', 'other');
  perform t_ok((r->>'reading')::boolean and (r->>'read_id')::uuid = rd, 'a tool already being read is not read twice');

  -- ---------- 3. The job checks again when it runs ----------
  r := dela_firm_tool_read_job(rd);
  perform t_ok((r->>'ok')::boolean and r->>'help_url' = '' and r->>'help_from' = '' and (r->>'budget')::int = 5, 'Clio has no confirmed help address yet: ' || r::text);
  update tool_help_sources set state = 'confirmed', decided_at = now() where name = 'Clio' and proposed_by = 'seed';
  r := dela_firm_tool_read_job(rd);
  perform t_ok(r->>'help_url' = 'https://help.clio.com' and r->>'help_from' = 'catalog', 'with the Team''s confirmed address it is read from there');
  update feature_switches set state = 'off' where key = 'tool_reading';
  perform t_ok(dela_firm_tool_read_job(rd)->>'reason' = 'reading_off', 'the switch is checked again when the job runs');
  update feature_switches set state = 'everyone' where key = 'tool_reading';
  update settings set value = '0'::jsonb where key = 'tools.pages_per_firm_day';
  perform t_ok((dela_firm_tool_read_job(rd)->>'budget')::int = 0, 'the pages a firm may read in a day are a cap');
  update settings set value = '60'::jsonb where key = 'tools.pages_per_firm_day';

  -- ---------- 4. Finishing once ----------
  perform t_ok(dela_firm_tool_read_finish(rd, '{"state": "done"}')->>'reason' = 'bad_request', 'a done reading needs its note');
  r := dela_firm_tool_read_finish(rd, '{"state": "done", "pages": 5, "help_url": "https://help.clio.com", "help_from": "catalog", "learned": {"lines": ["One", "Two", "Three"], "covers": ["matters"], "links": [{"title": "Help", "url": "https://help.clio.com"}], "how": [], "terms": []}}');
  perform t_ok((r->>'ok')::boolean, 'the reading is finished: ' || r::text);
  perform t_ok((select read_state = 'done' and learned->'lines'->>0 = 'One' and reads = 1 and help_url = '' from firm_tools where id = clio), 'the tool keeps Dela AI''s note; a confirmed address is not copied onto the firm''s tool');
  perform t_ok((dela_firm_tool_read_finish(rd, '{"state": "needs_you", "note": "x"}')->>'duplicate')::boolean and (select read_state from firm_tools where id = clio) = 'done', 'a second finish changes nothing');
  perform t_ok((select pages = 5 and links->0->>'url' = 'https://help.clio.com' from firm_tool_reads where id = rd), 'the reading keeps the pages counted and the links, never the pages themselves');
  perform t_ok(not exists (select 1 from information_schema.columns where table_name in ('firm_tool_reads', 'firm_tools') and column_name ~ '(html|page_text|content)'), 'no column holds a copy of a page');
  perform t_ok(exists (select 1 from audit_log where action = 'firm_tool_read' and object_id = org::text), 'the reading is in the audit log');
  -- A needs-you reading keeps the note Dela AI had before
  r := dela_firm_tool_read_start(att, clio, 'again', 'r2');
  perform dela_firm_tool_read_finish((r->>'read_id')::uuid, '{"state": "needs_you", "note": "firm_cap"}');
  perform t_ok((select read_state = 'needs_you' and read_note = 'firm_cap' and learned->'lines'->>0 = 'One' from firm_tools where id = clio), 'Needs you, with what Dela AI learned before kept');
  -- Only the newest reading changes the tool
  r := dela_firm_tool_read_start(att, acme, 'again', 'a1'); rd := (r->>'read_id')::uuid;
  perform dela_firm_tool_read_finish(rd, '{"state": "needs_you", "note": "ai_failed"}');
  r := dela_firm_tool_read_start(att, acme, 'again', 'a2'); rd2 := (r->>'read_id')::uuid;
  perform t_ok(dela_firm_tool_read_job(rd2)->>'help_url' = '' and dela_firm_tool_read_job(rd2)->>'url' = 'https://www.acme-case.example', 'a pasted product with no help link: Dela AI looks from its website');
  perform dela_firm_tool_read_finish(rd2, '{"state": "done", "help_url": "https://support.acme-case.example/hc", "help_from": "found", "learned": {"lines": ["A"], "links": []}}');
  perform t_ok((select read_state = 'done' and help_url = 'https://support.acme-case.example/hc' from firm_tools where id = acme), 'the help address Dela AI found is kept for this firm');
  perform t_ok(exists (select 1 from tool_help_sources where name = 'Acme Case' and help_url = 'https://support.acme-case.example/hc' and state = 'proposed' and proposed_by = 'firm' and proposed_org = org),
    'and proposed for the Team to confirm before other firms use it');
  perform t_ok(dela_tool_help_confirmed('Acme Case') is null, 'a proposed address is not used for other firms');

  -- ---------- 5. Free readings and the per-firm cap ----------
  update settings set value = '0'::jsonb where key = 'tools.free_reads_per_firm';
  r := dela_firm_tool_read_start(att, acme, 'saved', 's9');
  perform t_ok(r->>'reason' = 'free_used' and (select read_note from firm_tools where id = acme) = 'free_used', 'a reading Dela AI would start by itself waits once the free ones are used');
  r := dela_firm_tool_read_start(att, acme, 'again', 'paid1');
  perform t_ok((r->>'ok')::boolean and not (r->>'free')::boolean, '"Read again" may still read, with Dela AI actions: ' || r::text);
  perform dela_firm_tool_read_finish((r->>'read_id')::uuid, '{"state": "stopped", "note": "test"}');
  perform t_ok((select read_state from firm_tools where id = acme) = 'done', 'a stopped reading leaves the tool as it was');
  update settings set value = v_free where key = 'tools.free_reads_per_firm';
  perform t_ok((dela_firm_tools_view(att)->>'free_left')::int = 20 - (select count(*) from firm_tool_reads where org_id = org and free)::int and (dela_firm_tools_view(att)->>'can_edit')::boolean, 'the view says how many free readings are left');

  -- ---------- 6. Help links, adding, removing ----------
  perform t_ok(dela_firm_tool_help_set(att, clio, 'http://help.example')->>'reason' = 'https_only' and dela_firm_tool_help_set(att2, clio, 'https://help.example')->>'reason' = 'not_found', 'a help link is https and the firm''s own');
  r := dela_firm_tool_help_set(att, clio, 'https://help.clio.example');
  perform t_ok((r->>'ok')::boolean and (select help_url from firm_tools where id = clio) = 'https://help.clio.example', 'the firm''s own help link is kept');
  r := dela_firm_tool_read_start(att, clio, 'help_link', 'h1');
  perform t_ok(dela_firm_tool_read_job((r->>'read_id')::uuid)->>'help_from' = 'firm', 'and read before the Team''s address');
  r := dela_firm_tool_add(att, '{"name": "LawPay", "source": "catalog"}', 30);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'tools') = 3, 'a tool is added from the Profile page: ' || r::text);
  perform t_ok((dela_firm_tool_add(att, '{"name": "lawpay", "source": "catalog"}', 30)->>'duplicate')::boolean, 'the same tool twice is kept once');
  perform t_ok(dela_firm_tool_add(att, '{"name": "Fake", "source": "pasted", "url": "http://fake.example"}', 30)->>'reason' = 'https_only', 'a pasted tool needs an https address');
  perform t_ok(dela_firm_tool_add(att, '{"name": "One more", "source": "pasted", "url": "https://one.example"}', 3)->>'reason' = 'too_many_tools', 'the most tools a firm keeps');
  perform t_ok(dela_firm_tool_add(fl, '{"name": "Clio", "source": "catalog"}', 30)->>'reason' = 'attorneys_only', 'freelancers have no firm tools');
  r := dela_firm_tool_read_start(att, (r->>'id')::uuid, 'added', 'add1');
  perform t_ok((r->>'ok')::boolean, 'the added tool is read');
  rd := (r->>'read_id')::uuid;
  r := dela_firm_tool_remove(att, (select id from firm_tools where org_id = org and name = 'LawPay' and status = 'active'));
  perform t_ok((r->>'ok')::boolean and (select state from firm_tool_reads where id = rd) = 'stopped', 'removing a tool stops its waiting reading');
  perform t_ok(dela_firm_tool_read_job(rd)->>'reason' = 'done_already', 'and the job finds nothing to do');
  perform t_ok(dela_firm_tool_remove(att2, clio)->>'reason' = 'not_found', 'another firm cannot remove it');

  -- ---------- 7. The notes, for the firm's own members only ----------
  perform t_ok(jsonb_array_length(dela_firm_tool_notes(att, org)) = 1 and dela_firm_tool_notes(att, org)->0->>'name' = 'Acme Case', 'the firm''s member gets the notes of the tools Dela AI read');
  perform t_ok(dela_firm_tool_notes(att2, org) = '[]'::jsonb and dela_firm_tool_notes(fl, org) = '[]'::jsonb, 'another firm and a freelancer get none');
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Tools test document', 't96b2-1', att) returning id into pb;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (org, att, pb, 1, 'Case work', '{"task": "Work the cases.", "tools": ["acme case", "Excel"]}', 50000, 80000, 't96b2-g1') returning id into gig;
  r := dela_gig_tool_help(gig);
  perform t_ok(jsonb_array_length(r) = 0, 'a tool with no links gives no help pages: ' || r::text);
  update firm_tools set learned = jsonb_set(learned, '{links}', '[{"title": "Acme help", "url": "https://support.acme-case.example/hc"}]') where id = acme;
  r := dela_gig_tool_help(gig);
  perform t_ok(jsonb_array_length(r) = 1 and r->0->>'name' = 'Acme Case' and r->0 ? 'links' and not (r->0 ? 'lines'), 'the gig''s tools get their help links, never the firm''s notes: ' || r::text);
  update feature_switches set state = 'off' where key = 'tool_reading';
  perform t_ok(dela_gig_tool_help(gig) = '[]'::jsonb and dela_firm_tool_notes(att, org) = '[]'::jsonb, 'with the switch off nothing of the reading is used');
  update feature_switches set state = 'everyone' where key = 'tool_reading';

  -- ---------- 8. The Team's help addresses ----------
  begin
    perform dela_admin_tool_help(att);
    perform t_ok(false, 'a member may not read the help addresses');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'a member is refused the help addresses'); end;
  r := dela_admin_tool_help(staff);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'sources') >= 21 and r->'sources'->0->>'state' = 'proposed', 'the Team sees every address, proposed ones first');
  r := dela_admin_tool_help_add(staff, 'Clio', 'https://www.clio.com/help');
  perform t_ok((r->>'ok')::boolean and dela_tool_help_confirmed('Clio') = 'https://www.clio.com/help', 'the Team adds an address, confirmed at once');
  perform t_ok((select state from tool_help_sources where name = 'Clio' and help_url = 'https://help.clio.com') = 'rejected', 'and the product''s earlier confirmed address is set aside: one per product');
  perform t_ok(dela_admin_tool_help_add(staff, 'X', 'http://x.example')->>'reason' = 'https_only', 'https only');
  r := dela_admin_tool_help_decide(staff, (select id from tool_help_sources where name = 'Acme Case'), true);
  perform t_ok((r->>'ok')::boolean and dela_tool_help_confirmed('Acme Case') = 'https://support.acme-case.example/hc', 'confirming a firm''s proposal makes it the product''s address');
  perform t_ok(exists (select 1 from audit_log where action = 'tool_help_confirmed' and actor_id = staff), 'the decision is in the audit log');

  -- Leave the database as it was for the suites that follow
  update tool_help_sources set state = 'proposed', decided_by = null, decided_at = null where proposed_by = 'seed';
  delete from tool_help_sources where proposed_by <> 'seed';
  delete from test_members where note = 'tool reading sql test';
  update staff_roles set revoked_at = now() where person_id = staff;
  update feature_switches set state = v_switch where key = 'tool_reading';
end $$;
select 'tool reading tests passed' as result;
