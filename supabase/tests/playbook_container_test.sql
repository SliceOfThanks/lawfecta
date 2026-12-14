-- Step 131 tests: the playbook holds the whole process (docs/briefs/step-128-playbook-container.md). With the switch
-- playbook_container off: step 127's one heading per document, no guidance, SOP-only links, no "always". With it on:
-- one document under several headings, "How we handle it" (save, limits, concurrency, double clicks), "Move into a
-- playbook" from a judgment document (appended once), checklists on Workflows, "Always use this checklist" (who may,
-- refusals), the checklist attached by itself to a gig drafted from the approved document (scopes, the reason line),
-- the Team work run started by itself, and a freelancer who never sees a firm's guidance. Run with tools/dbtest.sh.
-- Everything runs inside a block that is rolled back at the end, so switches and data are as they were found.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- A record in the current format with its first version
create or replace function t_pcdoc(p_org uuid, p_by uuid, p_type text, p_title text, p_body jsonb) returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, lifecycle)
  values (p_org, p_title, 'pc-' || gen_random_uuid(), p_by, 100, p_type, 'client_intake', 'INT') returning id into v_id;
  insert into playbook_versions (playbook_id, version, body, created_by)
  values (v_id, 1, jsonb_build_object('schema', 2, 'type', p_type, 'title', p_title) || p_body, p_by);
  return v_id;
end $$;

do $$
declare
  own uuid; ed uuid; vw uuid; other uuid; fl uuid; org uuid; org2 uuid; r jsonb; t1 timestamptz; t2 timestamptz;
  h1 uuid; h2 uuid; h3 uuid; hx uuid; p1 uuid; p2 uuid; p3 uuid; pj uuid; pjx uuid; sop uuid; wf uuid; pol uuid; ck uuid; ck2 uuid; ckd uuid; ock uuid;
  g1 uuid; g2 uuid; g3 uuid; a1 uuid; a2 uuid; v_max int; v_run uuid; n int; v_items jsonb; v_hm jsonb; v_r jsonb;
begin
  begin
    perform t_ok((select state from feature_switches where key = 'playbook_container') = 'off', 'the switch starts off');
    perform t_ok(dela_lib_guidance_max() = 4000 and (select status from settings where key = 'library.guidance_max_chars') = 'O', 'the longest guidance box is a setting, proposed');
    perform t_ok(not exists (select 1 from pg_indexes where indexname = 'library_heading_items_one'), 'the one-heading index is gone (the rule lives in the functions)');
    update feature_switches set state = 'everyone' where key in ('playbook_library', 'library_areas', 'library_headings', 'library_checklists', 'team_assignments', 'flex_gigs');

    insert into people (bd_member_id, display_name) values (1280901, 'Pia Admin') returning id into own;
    insert into people (bd_member_id, display_name) values (1280902, 'Pete Editor') returning id into ed;
    insert into people (bd_member_id, display_name) values (1280903, 'Pam Viewer') returning id into vw;
    insert into people (bd_member_id, display_name) values (1280904, 'Pat Other') returning id into other;
    insert into people (bd_member_id, display_name) values (1280905, 'Fern Freelancer') returning id into fl;
    perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
    perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
    perform dela_ensure_side(vw, 'attorney', 'att_pro', 'staff_grant');
    perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
    perform dela_ensure_side(fl, 'freelancer', 'fl_pro', 'staff_grant');
    org := dela_side_org(own, 'attorney');
    org2 := dela_side_org(other, 'attorney');
    insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, vw, 'member') on conflict do nothing;
    insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own), (org, vw, 'viewer', own);

    p1 := t_pcdoc(org, own, 'policy', 'Engagement letter policy', '{}');
    p2 := t_pcdoc(org, own, 'sop', 'Run a conflict check', '{}');
    p3 := t_pcdoc(org, own, 'sop', 'Open a matter', '{}');
    pj := t_pcdoc(org, own, 'playbook', 'An upset client', jsonb_build_object(
      'situations', jsonb_build_array('A client is unhappy with a bill'), 'principles', jsonb_build_array('Listen first', ''),
      'preferred', 'Call the client the same day.', 'fallbacks', jsonb_build_array('Offer a meeting', 'Send a written summary'),
      'hard_limits', jsonb_build_array('Never promise a refund'), 'escalation', jsonb_build_array(jsonb_build_object('issue', 'The client threatens to leave', 'decider_role', 'Attorney', 'how_fast', 'Same day')),
      'scripts', jsonb_build_array('Thank you for telling us.'), 'examples', jsonb_build_array('A client called about an invoice.')));
    pjx := t_pcdoc(org2, other, 'playbook', 'Other firm guidance', jsonb_build_object('principles', jsonb_build_array('Theirs')));

    -- ---------- Switch off: step 127 as it was ----------
    r := dela_lib_heading_save(own, 'attorney', org, null, 'New client intake', 'From inquiry to open matter', 'client_intake', null, 'pc-h1');
    h1 := (r->>'id')::uuid;
    perform t_ok(not (r->'headings'->0 ? 'guidance') and not (r->'headings'->0 ? 'owner_role'), 'switch off: no guidance in the list');
    t1 := (select updated_at from library_headings where id = h1);
    perform t_ok((dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p2], t1)->>'changed')::boolean, 'switch off: steps added');
    h2 := (dela_lib_heading_save(own, 'attorney', org, null, 'Matter opening', '', null, null, 'pc-h2')->>'id')::uuid;
    t2 := (select updated_at from library_headings where id = h2);
    perform t_ok((dela_lib_heading_items_set(own, 'attorney', org, h2, array[p2, p3], t2)->>'changed')::boolean, 'switch off: a step taken from the first heading');
    perform t_ok((select count(*) from library_heading_items where playbook_id = p2) = 1 and (select heading_id from library_heading_items where playbook_id = p2) = h2,
      'switch off: one heading at a time, as step 127');
    perform t_ok(dela_lib_container_save(own, 'attorney', org, h1, 'X', '', null, '{"principles":"x"}', null, null, null)->>'reason' = 'container_off', 'switch off: no guidance saved');
    perform t_ok(dela_lib_heading_guidance_from(own, 'attorney', org, h1, pj, 'gf-0')->>'reason' = 'container_off', 'switch off: no Move into a playbook');
    wf := t_pcdoc(org, own, 'workflow', 'Intake to signed engagement', '{}');
    ck := t_pcdoc(org, own, 'checklist', 'New client intake list', '{"items":[{"id":"i1","text":"Create the matter record","required":true,"role":""},
      {"id":"i2","text":"Organize the documents","required":false,"role":"Paralegal"},{"id":"i3","text":"Confirm the conflict check","required":true,"role":"attorney_only"}]}');
    perform t_ok(dela_ck_link(ed, 'attorney', wf, 'set', ck, false)->>'reason' = 'sop_only', 'switch off: a Workflow gets no link');
    perform t_ok(dela_ck_link(ed, 'attorney', p2, 'always', null, true)->>'reason' = 'bad_action', 'switch off: no "always"');
    perform t_ok((dela_ck_link(ed, 'attorney', p2, 'set', ck, false)->>'changed')::boolean, 'switch off: an SOP links a checklist as before');
    perform t_ok(not (dela_ck_link_get(ed, 'attorney', p2) ? 'always_use') and not (dela_ck_link_get(ed, 'attorney', p2)->'link' ? 'always_use'), 'switch off: the link answer is as before');
    perform dela_ck_link(ed, 'attorney', p2, 'remove', null, null);

    -- ---------- Switch on: one document in several playbooks ----------
    update feature_switches set state = 'everyone' where key = 'playbook_container';
    t1 := (select updated_at from library_headings where id = h1);
    r := dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p1, p2], t1);
    perform t_ok((r->>'changed')::boolean, 'switch on: a step added that is under another heading: ' || r::text);
    perform t_ok((select count(*) from library_heading_items where playbook_id = p2) = 2, 'it stays under the other heading too');
    perform t_ok(r->'headings'->0->'items' = jsonb_build_array(p1, p2) and r->'headings'->1->'items' = jsonb_build_array(p2, p3), 'each playbook keeps its own order');
    -- Review fix: a heading limit that is not a whole number refuses with settings_missing, never a database error
    v_hm := (select value from settings where key = 'library.heading_max_steps');
    perform t_ok(dela_lib_heading_max() = (v_hm #>> '{}')::int, 'the heading limit is read from Settings');
    update settings set value = '"50 documents"' where key = 'library.heading_max_steps';
    v_r := dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p2, p1], (select updated_at from library_headings where id = h1));
    perform t_ok(v_r->>'reason' = 'settings_missing' and v_r->>'setting' = 'library.heading_max_steps', 'a limit typed as words: settings_missing: ' || v_r::text);
    update settings set value = '0' where key = 'library.heading_max_steps';
    perform t_ok(dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p2, p1], (select updated_at from library_headings where id = h1))->>'reason' = 'settings_missing', 'a limit of 0 is missing too');
    delete from settings where key = 'library.heading_max_steps';
    perform t_ok(dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p2, p1], (select updated_at from library_headings where id = h1))->>'reason' = 'settings_missing', 'a missing limit');
    insert into settings (key, value, label, section, unit, status, source, note) values ('library.heading_max_steps', v_hm, 'Most documents under one Library heading', 'Library', 'documents', 'O', 'test', 'test');
    perform t_ok((select array_agg(playbook_id order by position) from library_heading_items where heading_id = h1) = array[p1, p2], 'nothing was saved');
    perform t_ok(dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p1, p2, p2], (select updated_at from library_headings where id = h1))->>'reason' = 'bad_request',
      'the same document twice in one playbook is refused');
    perform t_ok(dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p1, pjx], (select updated_at from library_headings where id = h1))->>'reason' = 'not_found',
      'another firm''s document is refused');
    perform t_ok(dela_lib_heading_items_set(vw, 'attorney', org, h1, array[p1], (select updated_at from library_headings where id = h1))->>'reason' = 'not_allowed', 'a reader cannot change it');
    perform t_ok(r->'headings'->0->'guidance' = '{"principles":"","hard_limits":"","escalation":"","scripts":"","examples":""}'::jsonb and r->'headings'->0->>'owner_role' = '',
      'switch on: each heading carries its five guidance boxes and owner role');
    -- Switch off again: the multi-membership stays stored, the list shows the first heading only
    update feature_switches set state = 'off' where key = 'playbook_container';
    r := dela_lib_headings(own, 'attorney', org);
    perform t_ok(r->0->'items' = jsonb_build_array(p1, p2) and r->1->'items' = jsonb_build_array(p3), 'switch off: a document shows under its first heading only: ' || r::text);
    perform t_ok((select count(*) from library_heading_items where playbook_id = p2) = 2, 'and both places stay stored');
    -- A change from the off page of the second heading keeps the hidden step
    r := dela_lib_heading_items_set(own, 'attorney', org, h2, array[p3], (select updated_at from library_headings where id = h2));
    perform t_ok((r->>'ok')::boolean and (select count(*) from library_heading_items where playbook_id = p2) = 2, 'switch off: a save of the other heading keeps it: ' || r::text);
    update feature_switches set state = 'everyone' where key = 'playbook_container';

    -- ---------- "How we handle it" ----------
    v_max := dela_lib_guidance_max();
    t1 := (select updated_at from library_headings where id = h1);
    perform t_ok(dela_lib_container_save(vw, 'attorney', org, h1, 'New client intake', '', null, '{"principles":"x"}', null, t1, null)->>'reason' = 'not_allowed', 'a reader cannot save guidance');
    perform t_ok(dela_lib_container_save(other, 'attorney', org, h1, 'New client intake', '', null, '{"principles":"x"}', null, t1, null)->>'reason' = 'not_found', 'another firm cannot');
    perform t_ok(dela_lib_container_save(fl, 'freelancer', org, h1, 'New client intake', '', null, '{"principles":"x"}', null, t1, null)->>'reason' = 'not_found', 'a freelancer cannot');
    r := dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', '', null, jsonb_build_object('principles', repeat('x', v_max + 1)), null, t1, null);
    perform t_ok(r->>'reason' = 'guidance_too_long' and r->>'field' = 'principles' and (r->>'max')::int = v_max, 'a box longer than the setting is refused: ' || r::text);
    perform t_ok(dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', '', null, '{"secret":"x"}', null, t1, null)->>'reason' = 'bad_request', 'an unknown box is refused');
    perform t_ok(dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', '', null, '{"principles":5}', null, t1, null)->>'reason' = 'bad_request', 'a box is text');
    perform t_ok(dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', '', null, null, repeat('r', dela_lib_owner_role_max() + 1), t1, null)->>'reason' = 'owner_role_too_long',
      'an owner role of at most the setting');
    r := dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', 'From inquiry to open matter', null,
      '{"principles":"  Answer every inquiry the same day  ","hard_limits":"No advice before the conflict check"}', 'Intake Manager', t1, null);
    perform t_ok((r->>'changed')::boolean and r->'heading'->'guidance'->>'principles' = 'Answer every inquiry the same day' and r->'heading'->>'owner_role' = 'Intake Manager',
      'an editor saves the guidance and the owner: ' || r::text);
    perform t_ok(not (dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', 'From inquiry to open matter', null, '{"principles":"Answer every inquiry the same day"}', null, t1, null)->>'changed')::boolean,
      'the same again saves nothing (even from the older page)');
    -- Two editors at once: the second, from the page before the first saved, gets stale and the saved state
    r := dela_lib_container_save(own, 'attorney', org, h1, 'New client intake', 'From inquiry to open matter', null, '{"escalation":"Call the partner"}', null, t1, null);
    perform t_ok(r->>'reason' = 'stale' and r->'heading'->'guidance'->>'hard_limits' = 'No advice before the conflict check', 'a change from an older page is refused with the saved state');
    t1 := (select updated_at from library_headings where id = h1);
    r := dela_lib_container_save(own, 'attorney', org, h1, 'New client intake', 'From inquiry to open matter', null, '{"escalation":"Call the partner"}', null, t1, null);
    perform t_ok((r->>'changed')::boolean and r->'heading'->'guidance'->>'hard_limits' = 'No advice before the conflict check' and r->'heading'->'guidance'->>'escalation' = 'Call the partner'
      and r->'heading'->>'owner_role' = 'Intake Manager', 'a box left out keeps its text, and the owner stays');
    perform t_ok((select count(*) from audit_log where action = 'library_heading_saved' and object_id = h1::text) = 2, 'one audit line per change');
    -- A new playbook with its guidance, saved once on a double click
    r := dela_lib_container_save(ed, 'attorney', org, null, 'Billing disputes', 'How we settle a bill', 'client_intake', '{"principles":"Be fair"}', 'Billing Lead', null, 'pc-h3');
    h3 := (r->>'id')::uuid;
    perform t_ok((r->>'changed')::boolean and (select guidance->>'principles' from library_headings where id = h3) = 'Be fair', 'a new playbook with guidance');
    r := dela_lib_container_save(ed, 'attorney', org, null, 'Billing disputes', 'How we settle a bill', 'client_intake', '{"principles":"Be fair"}', 'Billing Lead', null, 'pc-h3');
    perform t_ok(not (r->>'changed')::boolean and (r->>'id')::uuid = h3 and (select count(*) from library_headings where org_id = org and title = 'Billing disputes') = 1, 'a double click makes it once');
    -- Review fix: "Save details" with a new area saves it (it was thrown away), checked like a new playbook's area
    r := dela_lib_container_save(ed, 'attorney', org, h3, 'Billing disputes', 'How we settle a bill', 'billing', null, null, (select updated_at from library_headings where id = h3), null);
    perform t_ok((r->>'changed')::boolean and r->'heading'->>'area_key' = 'billing' and (select area_key from library_headings where id = h3) = 'billing', 'an area change is saved: ' || r::text);
    perform t_ok((select detail->'changed' from audit_log where action = 'library_heading_saved' and object_id = h3::text order by id desc limit 1) = '["area_key"]'::jsonb, 'and counted as a change');
    r := dela_lib_container_save(ed, 'attorney', org, h3, 'Billing disputes', 'How we settle a bill', null, null, null, (select updated_at from library_headings where id = h3), null);
    perform t_ok(not (r->>'changed')::boolean and (select area_key from library_headings where id = h3) = 'billing', 'no area sent keeps the area');
    insert into library_org_areas (org_id, area_key, enabled) values (org, 'marketing', false);
    r := dela_lib_container_save(ed, 'attorney', org, h3, 'Billing disputes', 'How we settle a bill', 'marketing', null, null, (select updated_at from library_headings where id = h3), null);
    perform t_ok(r->>'reason' = 'area_not_enabled' and (select area_key from library_headings where id = h3) = 'billing', 'an area turned off for the firm is refused: ' || r::text);
    r := dela_lib_container_save(ed, 'attorney', org, h3, 'Billing disputes', 'How we settle a bill', '', null, null, (select updated_at from library_headings where id = h3), null);
    perform t_ok((r->>'changed')::boolean and (select area_key from library_headings where id = h3) is null, 'an empty area clears it');
    -- Review fix: the copied text of "Move into a playbook" can be the cleaned text the api sends, for the version read only
    perform t_ok(dela_lib_heading_guidance_from(ed, 'attorney', org, h3, pj, 'gf-clean', '{"principles":["x"]}', 2)->>'reason' = 'stale', 'another version than the one read: stale');
    perform t_ok(dela_lib_heading_one(vw, 'attorney', org, h1)->'guidance'->>'escalation' = 'Call the partner', 'a reader sees the guidance');
    -- A freelancer never sees a firm's guidance
    perform t_ok(dela_lib_headings(fl, 'freelancer', org) = '[]'::jsonb and dela_lib_heading_one(fl, 'freelancer', org, h1) is null, 'a freelancer never sees the playbook or its guidance');
    perform t_ok(dela_lib_headings(other, 'attorney', org) = '[]'::jsonb, 'nor does another firm');

    -- ---------- Move into a playbook ----------
    perform t_ok(dela_lib_heading_guidance_from(vw, 'attorney', org, h1, pj, 'gf-1')->>'reason' = 'not_allowed', 'a reader cannot move it');
    perform t_ok(dela_lib_heading_guidance_from(other, 'attorney', org, h1, pj, 'gf-1')->>'reason' = 'not_found', 'another firm cannot');
    perform t_ok(dela_lib_heading_guidance_from(own, 'attorney', org, h1, pjx, 'gf-1')->>'reason' = 'not_found', 'another firm''s document cannot be moved in');
    perform t_ok(dela_lib_heading_guidance_from(own, 'attorney', org, h1, p2, 'gf-1')->>'reason' = 'bad_type', 'only a judgment document');
    perform t_ok(dela_lib_heading_guidance_from(own, 'attorney', org, h1, pj, '')->>'reason' = 'bad_request', 'a request id is needed');
    t1 := (select updated_at from library_headings where id = h1);
    r := dela_lib_heading_guidance_from(ed, 'attorney', org, h1, pj, 'gf-1');
    perform t_ok((r->>'changed')::boolean, 'an editor moves the judgment document''s text in: ' || r::text);
    perform t_ok(r->'heading'->'guidance'->>'principles' = E'Answer every inquiry the same day\n\n- A client is unhappy with a bill\n- Listen first\n\nPreferred approach:\nCall the client the same day.\n\nAcceptable fallbacks:\n- Offer a meeting\n- Send a written summary',
      'situations and principles to principles, after what was there, with the preferred approach and the fallbacks: ' || (r->'heading'->'guidance'->>'principles'));
    perform t_ok(r->'heading'->'guidance'->>'hard_limits' = E'No advice before the conflict check\n\n- Never promise a refund', 'hard limits appended');
    perform t_ok(r->'heading'->'guidance'->>'escalation' = E'Call the partner\n\n- The client threatens to leave (who decides: Attorney, how fast: Same day)', 'escalation appended');
    perform t_ok(r->'heading'->'guidance'->>'scripts' = 'Thank you for telling us.' and r->'heading'->'guidance'->>'examples' = 'A client called about an invoice.', 'scripts and examples copied');
    perform t_ok((select updated_at from library_headings where id = h1) > t1, 'the playbook changed, so an older page of it is refused');
    perform t_ok((select status from playbooks where id = pj) <> 'archived' and not exists (select 1 from playbook_versions where playbook_id = pj and version > 1), 'nothing happens to the document');
    r := dela_lib_heading_guidance_from(ed, 'attorney', org, h1, pj, 'gf-1');
    perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean and position('Never promise a refund' in r->'heading'->'guidance'->>'hard_limits') > 0
      and length(r->'heading'->'guidance'->>'hard_limits') = length(E'No advice before the conflict check\n\n- Never promise a refund'), 'a double click appends once');
    r := dela_lib_heading_guidance_from(ed, 'attorney', org, h1, pj, 'gf-2');
    perform t_ok(not (r->>'changed')::boolean and (r->>'already')::boolean, 'the same version again appends nothing');
    perform t_ok((select count(*) from audit_log where action = 'library_heading_guidance_copied' and object_id = h1::text) = 1, 'one audit line');
    -- Too long once appended: refused, nothing saved
    update library_headings set guidance = jsonb_set(guidance, '{scripts}', to_jsonb(repeat('s', v_max - 5))) where id = h3;
    r := dela_lib_heading_guidance_from(ed, 'attorney', org, h3, pj, 'gf-3');
    perform t_ok(r->>'reason' = 'guidance_too_long' and r->>'field' = 'scripts', 'a box that would be too long is refused: ' || r::text);
    perform t_ok((select guidance->>'principles' from library_headings where id = h3) = 'Be fair', 'and nothing of it is saved');

    -- ---------- Checklists on Workflows, and "Always use this checklist" ----------
    perform t_ok((dela_pb_status(own, ck, 'approve')->>'ok')::boolean, 'the checklist is approved');
    r := dela_ck_link(ed, 'attorney', wf, 'set', ck, false);
    perform t_ok((r->>'changed')::boolean and (r->'link'->>'always_use') = 'false', 'switch on: a Workflow links a checklist: ' || r::text);
    perform t_ok((dela_ck_link_get(ed, 'attorney', wf)->>'may_edit')::boolean and dela_ck_link_get(ed, 'attorney', wf)->>'always_use' = 'false', 'its card may be edited, with always_use');
    perform t_ok(exists (select 1 from jsonb_array_elements(dela_ck_sops_linking(ed, 'attorney', ck)) x where x->>'id' = wf::text and x->>'doc_type' = 'workflow'),
      'the checklist''s page lists the Workflow');
    -- Refusals
    sop := t_pcdoc(org, own, 'sop', 'Open a new client matter', '{"steps":[]}');
    pol := t_pcdoc(org, own, 'policy', 'File retention policy', '{}');
    perform t_ok(dela_ck_link(ed, 'attorney', sop, 'always', null, true)->>'reason' = 'no_link', 'no link: nothing to always use');
    perform t_ok(dela_ck_link(ed, 'attorney', pol, 'always', null, true)->>'reason' = 'bad_type', 'a Policy cannot always use a checklist');
    perform t_ok(dela_ck_link(ed, 'attorney', ck, 'always', null, true)->>'reason' = 'bad_type', 'a checklist cannot either');
    perform t_ok(dela_ck_link(ed, 'attorney', pol, 'set', ck, false)->>'reason' = 'sop_only', 'a Policy gets no link');
    perform t_ok(dela_ck_link(vw, 'attorney', wf, 'always', null, true)->>'reason' = 'not_allowed', 'a reader cannot tick it');
    perform t_ok(dela_ck_link(other, 'attorney', wf, 'always', null, true)->>'reason' = 'not_found', 'another firm gets not_found');
    perform t_ok(dela_ck_link(ed, 'freelancer', wf, 'always', null, true)->>'reason' = 'not_found', 'the wrong side gets not_found');
    ckd := t_pcdoc(org, own, 'checklist', 'Draft list', '{"items":[{"id":"d1","text":"Draft item","required":true,"role":""}]}');
    perform t_ok((dela_ck_link(ed, 'attorney', sop, 'set', ckd, false)->>'ok')::boolean, 'a link to a checklist not approved yet');
    perform t_ok(dela_ck_link(ed, 'attorney', sop, 'always', null, true)->>'reason' = 'checklist_not_approved', 'an unapproved checklist is not always used');
    ock := t_pcdoc(org2, other, 'checklist', 'Other firm list', '{"items":[{"id":"o1","text":"Other","required":true,"role":""}]}');
    perform t_ok(dela_ck_link(ed, 'attorney', sop, 'set', ock, false)->>'reason' = 'not_found', 'another firm''s checklist cannot be linked');
    -- The SOP always uses the approved checklist
    perform t_ok((dela_ck_link(ed, 'attorney', sop, 'set', ck, false)->>'changed')::boolean, 'the SOP links the approved checklist');
    perform t_ok((dela_pb_status(own, sop, 'approve')->>'ok')::boolean, 'the SOP is approved');
    perform t_ok(not (dela_ck_link_for(sop, 1)).always_use, 'approved without "always"');
    -- Work made now keeps what it was made with: no checklist attached by itself
    g1 := (dela_gig_create(own, jsonb_build_object('playbook_id', sop, 'request_id', 'pc-g1', 'public', '{"title":"Intake help"}'))->>'id')::uuid;
    perform t_ok(g1 is not null and not exists (select 1 from gig_checklists where gig_id = g1), 'a gig from the version without "always" gets no checklist by itself');
    r := dela_ck_link(ed, 'attorney', sop, 'always', null, true);
    perform t_ok((r->>'changed')::boolean and (r->'link'->>'always_use')::boolean and r->>'status' = 'draft', 'ticking "always" sends the approved SOP back to draft: ' || r::text);
    perform t_ok(not (dela_ck_link(ed, 'attorney', sop, 'always', null, true)->>'changed')::boolean, 'the same tick again changes nothing');
    perform t_ok((select count(*) from audit_log where action = 'checklist_link_always' and object_id = sop::text) = 1, 'one audit line');
    perform t_ok((dela_pb_status(own, sop, 'approve')->>'ok')::boolean, 'approved again');
    perform t_ok((dela_ck_link_for(sop, 1)).always_use, 'the approved link pins "always"');
    perform t_ok((dela_ck_link_get(vw, 'attorney', sop)->'approved'->>'always_use')::boolean and (dela_ck_link_get(vw, 'attorney', sop)->>'always_use')::boolean,
      'a reader sees the approved link always used');
    -- A gig drafted from it: the checklist comes along, with the scopes
    r := dela_gig_create(own, jsonb_build_object('playbook_id', sop, 'request_id', 'pc-g2', 'public', '{"title":"Intake help"}'));
    g2 := (r->>'id')::uuid;
    perform t_ok((r->>'ok')::boolean and not (r ? 'checklist'), 'the draft answer itself is as before: ' || r::text);
    perform t_ok((select auto_attached and from_sop and checklist_id = ck from gig_checklists where gig_id = g2), 'the checklist is attached by itself');
    v_items := (select items from gig_checklists where gig_id = g2);
    perform t_ok((select x->>'scope' from jsonb_array_elements(v_items) x where x->>'id' = 'i3') = 'firm'
      and (select x->>'scope' from jsonb_array_elements(v_items) x where x->>'id' = 'i1') = 'freelancer'
      and (select x->>'scope' from jsonb_array_elements(v_items) x where x->>'id' = 'i2') = 'freelancer'
      and not exists (select 1 from jsonb_array_elements(v_items) x where x->'milestone' <> 'null'::jsonb), 'Attorney only stays with the firm, the rest with the freelancer, no milestones yet');
    r := dela_ck_gig_json(g2);
    perform t_ok((r->>'auto_attached')::boolean and r->'reason' = jsonb_build_object('document_title', 'Open a new client matter', 'checklist_title', 'New client intake list'),
      'the gig''s checklist says why: ' || r::text);
    perform t_ok((dela_ck_gig_get(own, 'attorney', g2)->'checklist'->>'auto_attached')::boolean, 'and the gig card gets it');
    perform t_ok((select count(*) from audit_log where action = 'gig_checklist_auto_attached' and object_id = g2::text) = 1, 'one audit line');
    perform t_ok(not (dela_ck_gig_json(g1) ? 'auto_attached') or dela_ck_gig_json(g1) is null, 'a gig without one is as before');
    -- A double click on the draft: one gig, one checklist
    r := dela_gig_create(own, jsonb_build_object('playbook_id', sop, 'request_id', 'pc-g2', 'public', '{"title":"Intake help"}'));
    perform t_ok((r->>'duplicate')::boolean and (select count(*) from gig_checklists where gig_id = g2) = 1, 'the same request makes one draft and one checklist');
    -- The attorney changes an item: still the checklist the document always uses
    t1 := (select updated_at from gig_checklists where gig_id = g2);
    perform t_ok((dela_ck_gig_update(own, 'attorney', g2, '[{"id":"i2","scope":"firm"}]', t1)->'checklist'->>'auto_attached')::boolean, 'a changed item keeps the reason');
    -- "Remove checklist" and attach another: no longer "Attached because ..."
    ck2 := t_pcdoc(org, own, 'checklist', 'Second list', '{"items":[{"id":"s1","text":"Second item","required":true,"role":""}]}');
    perform dela_pb_status(own, ck2, 'approve');
    r := dela_ck_gig_attach(own, 'attorney', g2, ck2);
    perform t_ok((r->>'changed')::boolean and not (r->'checklist' ? 'auto_attached'), 'another checklist chosen by hand has no reason line: ' || r::text);
    perform t_ok((dela_ck_gig_remove(own, 'attorney', g2)->>'changed')::boolean, 'Remove checklist still works');
    -- From a Workflow too
    perform t_ok((dela_ck_link(ed, 'attorney', wf, 'always', null, true)->>'changed')::boolean and (dela_pb_status(own, wf, 'approve')->>'ok')::boolean, 'the Workflow always uses it');
    g3 := (dela_gig_create(own, jsonb_build_object('playbook_id', wf, 'request_id', 'pc-g3', 'public', '{"title":"Intake workflow help"}'))->>'id')::uuid;
    perform t_ok((select auto_attached from gig_checklists where gig_id = g3), 'a gig from the Workflow gets the checklist by itself');
    -- A preview of what comes along (what the gig draft groups into milestones in its one Dela AI call)
    r := dela_pc_always_preview(own, 'attorney', sop);
    perform t_ok(r->>'checklist_id' = ck::text and jsonb_array_length(r->'items') = 3 and r->'items'->2->>'scope' = 'firm' and r->>'document_title' = 'Open a new client matter',
      'the preview names the checklist and the items with their scopes: ' || r::text);
    perform t_ok(dela_pc_always_preview(other, 'attorney', sop) is null and dela_pc_always_preview(fl, 'freelancer', sop) is null and dela_pc_always_preview(own, 'attorney', p3) is null,
      'nothing for another firm, a freelancer or a document without one');
    -- The Library list's "Always uses a checklist" tag: the approved SOP and Workflow, for an editor and a reader
    perform t_ok(sop = any(dela_pc_always_ids(own, 'attorney', org)) and wf = any(dela_pc_always_ids(vw, 'attorney', org))
      and not (p3 = any(dela_pc_always_ids(own, 'attorney', org))) and not (ck = any(dela_pc_always_ids(own, 'attorney', org))),
      'the Library tags the approved SOP and Workflow that always use their checklist, nothing else');
    perform t_ok(dela_pc_always_ids(other, 'attorney', org) = '{}' and dela_pc_always_ids(fl, 'freelancer', org) = '{}',
      'another firm and a freelancer get no tags from this Library');

    -- ---------- Team work: the run starts by itself ----------
    r := dela_team_assign(own, jsonb_build_object('playbook_id', sop, 'assignee', vw, 'request_id', 'pc-a1'));
    a1 := (r->>'id')::uuid;
    v_run := (r->>'run_id')::uuid;
    perform t_ok((r->>'ok')::boolean and v_run is not null, 'the assign answer carries the started run: ' || r::text);
    perform t_ok((select kind = 'assignment' and occurrence_key = 'assignment:' || a1 and assignment_id = a1 and checklist_id = ck and started_by = own from checklist_runs where id = v_run),
      'the run is the assignment''s, started by the person who assigned it');
    perform t_ok((select count(*) from checklist_run_history where run_id = v_run and action = 'started') = 1, 'one history line');
    r := dela_team_assign(own, jsonb_build_object('playbook_id', sop, 'assignee', vw, 'request_id', 'pc-a1'));
    perform t_ok((r->>'duplicate')::boolean and (r->>'run_id')::uuid = v_run and (select count(*) from checklist_runs where assignment_id = a1) = 1, 'a double click: the same run');
    r := dela_ck_run_start(vw, 'attorney', 'assignment', a1, '');
    perform t_ok((r->>'duplicate')::boolean and r->'run'->>'id' = v_run::text, '"Start checklist" opens the same run for the assignee');
    -- From a version without "always": no run by itself
    perform dela_pb_status(own, p3, 'approve');
    r := dela_team_assign(own, jsonb_build_object('playbook_id', p3, 'assignee', vw, 'request_id', 'pc-a2'));
    perform t_ok((r->>'ok')::boolean and r ? 'run_id' and r->'run_id' = 'null'::jsonb, 'no checklist always used: run_id is null: ' || r::text);

    -- ---------- Switch off again: everything as before ----------
    update feature_switches set state = 'off' where key = 'playbook_container';
    r := dela_gig_create(own, jsonb_build_object('playbook_id', sop, 'request_id', 'pc-g4', 'public', '{"title":"Intake help"}'));
    perform t_ok(not exists (select 1 from gig_checklists where gig_id = (r->>'id')::uuid), 'switch off: no checklist attached by itself');
    r := dela_team_assign(own, jsonb_build_object('playbook_id', sop, 'assignee', vw, 'request_id', 'pc-a3'));
    a2 := (r->>'id')::uuid;
    perform t_ok(not (r ? 'run_id') and not exists (select 1 from checklist_runs where assignment_id = a2), 'switch off: the assign answer is as before and no run starts');
    perform t_ok(dela_pc_always_preview(own, 'attorney', sop) is null, 'switch off: no preview');
    perform t_ok(dela_pc_always_ids(own, 'attorney', org) = '{}', 'switch off: no "Always uses a checklist" tags');
    perform t_ok(not (dela_ck_link_get(vw, 'attorney', sop) ? 'always_use') and not (dela_ck_link_get(vw, 'attorney', sop)->'approved' ? 'always_use'), 'switch off: the link answer is as before');
    perform t_ok(dela_ck_link(ed, 'attorney', wf, 'set', ck2, null)->>'reason' = 'sop_only', 'switch off: a Workflow''s link is not changed from here');
    perform t_ok(not exists (select 1 from jsonb_array_elements(dela_ck_sops_linking(ed, 'attorney', ck)) x where x->>'id' = wf::text or x ? 'doc_type'), 'switch off: SOPs only, as before');

    raise exception using errcode = 'PC001', message = 'roll back';
  exception when sqlstate 'PC001' then null;
  end;
  perform t_ok((select state from feature_switches where key = 'playbook_container') = 'off', 'the switch is as it was found');
  perform t_ok(not exists (select 1 from people where bd_member_id between 1280901 and 1280905), 'nothing left behind');
end $$;

-- ---------- Fixes from the step 131 review ----------
-- A firm with an owner (Library administrator) and an editor, the switches the Library needs, and the playbook
-- container switch left as each block sets it. Each block is rolled back.
create or replace function t_pcfirm(p_bd int) returns uuid[] language plpgsql as $$
declare own uuid; ed uuid; org uuid;
begin
  update feature_switches set state = 'everyone' where key in ('playbook_library', 'library_areas', 'library_headings', 'library_checklists', 'team_assignments', 'flex_gigs');
  insert into people (bd_member_id, display_name) values (p_bd, 'Rae Admin') returning id into own;
  insert into people (bd_member_id, display_name) values (p_bd + 1, 'Rex Editor') returning id into ed;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own);
  return array[own, ed, org];
end $$;

-- Review 1 and 4: a Workflow linked while the switch was on, once it is off. Its link neither stops nor rides on its
-- approval and "Remove" still clears it; an editor with the switch off who changes the checklist does not carry
-- "Always use" over unseen. SOPs as before.
do $$
declare f uuid[]; own uuid; ed uuid; org uuid; ck uuid; ckd uuid; ck2 uuid; wf2 uuid; wf3 uuid; sop2 uuid; sop5 uuid; sop6 uuid; r jsonb;
begin
  begin
    f := t_pcfirm(1280911); own := f[1]; ed := f[2]; org := f[3];
    ck := t_pcdoc(org, own, 'checklist', 'Intake list', '{"items":[{"id":"i1","text":"Create the matter record","required":true,"role":""}]}');
    ck2 := t_pcdoc(org, own, 'checklist', 'Second list', '{"items":[{"id":"s1","text":"Second item","required":true,"role":""}]}');
    ckd := t_pcdoc(org, own, 'checklist', 'Draft list', '{"items":[{"id":"d1","text":"Draft item","required":true,"role":""}]}');
    perform dela_pb_status(own, ck, 'approve');
    perform dela_pb_status(own, ck2, 'approve');
    update feature_switches set state = 'everyone' where key = 'playbook_container';
    wf2 := t_pcdoc(org, own, 'workflow', 'Workflow waiting on a draft list', '{}');
    wf3 := t_pcdoc(org, own, 'workflow', 'Workflow with an approved list', '{}');
    sop2 := t_pcdoc(org, own, 'sop', 'SOP waiting on a draft list', '{"steps":[]}');
    sop5 := t_pcdoc(org, own, 'sop', 'SOP always used', '{"steps":[]}');
    sop6 := t_pcdoc(org, own, 'sop', 'SOP always used, switch on', '{"steps":[]}');
    perform t_ok((dela_ck_link(ed, 'attorney', wf2, 'set', ckd, false)->>'ok')::boolean and (dela_ck_link(ed, 'attorney', wf3, 'set', ck, true)->>'ok')::boolean
      and (dela_ck_link(ed, 'attorney', sop2, 'set', ckd, false)->>'ok')::boolean, 'links made while the switch is on');
    perform t_ok((dela_ck_link(ed, 'attorney', sop5, 'set', ck, false)->>'ok')::boolean and (dela_ck_link(ed, 'attorney', sop5, 'always', null, true)->>'changed')::boolean
      and (dela_ck_link(ed, 'attorney', sop6, 'set', ck, false)->>'ok')::boolean and (dela_ck_link(ed, 'attorney', sop6, 'always', null, true)->>'changed')::boolean, 'two SOPs always use it');
    -- With the switch on a Workflow waits for its checklist, as an SOP does
    perform t_ok(dela_pb_status(own, wf2, 'approve')->>'reason' = 'checklist_not_approved', 'switch on: a Workflow waits for its draft checklist');
    -- With the switch on, a changed checklist keeps "Always use" (the editor sees the tick)
    perform t_ok((dela_ck_link(ed, 'attorney', sop6, 'set', ck2, null)->>'changed')::boolean, 'switch on: the checklist changed');
    perform t_ok((select always_use and checklist_id = ck2 from playbook_checklist_links where sop_id = sop6 and removed_at is null), 'switch on: "Always use" goes with the new checklist');

    update feature_switches set state = 'off' where key = 'playbook_container';
    r := dela_pb_status(own, wf2, 'approve');
    perform t_ok((r->>'ok')::boolean, 'switch off: a Workflow linked while it was on is approved as before step 131: ' || r::text);
    r := dela_pb_status(own, wf3, 'approve');
    perform t_ok((r->>'ok')::boolean and not exists (select 1 from playbook_checklist_link_approvals where sop_id in (wf2, wf3)),
      'switch off: its link is not recorded with the approval: ' || r::text);
    perform t_ok(dela_pb_status(own, sop2, 'approve')->>'reason' = 'checklist_not_approved', 'switch off: an SOP still waits for its draft checklist (step 109c)');
    r := dela_ck_link(ed, 'attorney', wf2, 'remove', null, null);
    perform t_ok((r->>'ok')::boolean and (r->>'changed')::boolean and not exists (select 1 from playbook_checklist_links where sop_id = wf2 and removed_at is null),
      'switch off: Remove clears a Workflow''s link: ' || r::text);
    perform t_ok(dela_ck_link(ed, 'attorney', wf2, 'remove', null, null)->>'reason' = 'sop_only', 'switch off: a Workflow without a link answers as before');
    perform t_ok(dela_ck_link(ed, 'attorney', wf3, 'required', null, false)->>'reason' = 'sop_only', 'switch off: nothing else changes a Workflow''s link');
    r := dela_ck_link(ed, 'attorney', sop5, 'set', ck2, null);
    perform t_ok((r->>'changed')::boolean and not (select always_use from playbook_checklist_links where sop_id = sop5 and removed_at is null),
      'switch off: a changed checklist starts without "Always use": ' || r::text);
    raise exception using errcode = 'PC001', message = 'roll back';
  exception when sqlstate 'PC001' then null;
  end;
end $$;

-- Review 2: a checklist whose items are all "Attorney only" is never always used, and a newer version taken in after
-- the tick is not attached to a gig (it could never be posted)
do $$
declare f uuid[]; own uuid; ed uuid; org uuid; cka uuid; ckb uuid; sopa uuid; sopb uuid; g uuid; r jsonb;
begin
  begin
    f := t_pcfirm(1280913); own := f[1]; ed := f[2]; org := f[3];
    update feature_switches set state = 'everyone' where key = 'playbook_container';
    cka := t_pcdoc(org, own, 'checklist', 'Attorney list', '{"items":[{"id":"a1","text":"Sign the engagement","required":true,"role":"attorney_only"}]}');
    ckb := t_pcdoc(org, own, 'checklist', 'Mixed list', '{"items":[{"id":"b1","text":"Create the matter record","required":true,"role":""},{"id":"b2","text":"Sign","required":true,"role":"attorney_only"}]}');
    perform dela_pb_status(own, cka, 'approve');
    perform dela_pb_status(own, ckb, 'approve');
    sopa := t_pcdoc(org, own, 'sop', 'SOP with the attorney list', '{"steps":[]}');
    sopb := t_pcdoc(org, own, 'sop', 'SOP with the mixed list', '{"steps":[]}');
    perform dela_ck_link(ed, 'attorney', sopa, 'set', cka, false);
    r := dela_ck_link(ed, 'attorney', sopa, 'always', null, true);
    perform t_ok(r->>'reason' = 'no_freelancer_items' and not (select always_use from playbook_checklist_links where sopa = sop_id and removed_at is null),
      'a checklist with nothing for the freelancer is not always used: ' || r::text);
    perform t_ok((dela_ck_link(ed, 'attorney', sopb, 'set', ckb, false)->>'ok')::boolean and (dela_ck_link(ed, 'attorney', sopb, 'always', null, true)->>'changed')::boolean,
      'one with an item for the freelancer is');
    -- After the tick the checklist gets a version where everything stays with the firm, and the SOP takes it in
    insert into playbook_versions (playbook_id, version, body, created_by)
    values (ckb, 2, '{"schema":2,"type":"checklist","title":"Mixed list","items":[{"id":"b2","text":"Sign","required":true,"role":"attorney_only"}]}', own);
    update playbooks set current_version = 2, status = 'draft' where id = ckb;
    perform t_ok((dela_pb_status(own, ckb, 'approve')->>'ok')::boolean, 'the checklist''s second version is approved');
    perform t_ok((select approved_version from playbooks where id = ckb) = 2, 'it is version 2');
    perform t_ok((dela_ck_link(ed, 'attorney', sopb, 'newer', null, null)->>'changed')::boolean, 'the SOP takes the newer version');
    perform t_ok((dela_pb_status(own, sopb, 'approve')->>'ok')::boolean, 'the SOP is approved');
    perform t_ok((dela_ck_link_for(sopb, 1)).always_use and (dela_ck_link_for(sopb, 1)).checklist_version = 2, 'always using version 2');
    r := dela_gig_create(own, jsonb_build_object('playbook_id', sopb, 'request_id', 'pcr-g1', 'public', '{"title":"Intake help"}'));
    g := (r->>'id')::uuid;
    perform t_ok(g is not null and not exists (select 1 from gig_checklists where gig_id = g), 'no checklist with nothing for the freelancer is attached by itself: ' || r::text);
    perform t_ok(dela_pc_always_preview(own, 'attorney', sopb) is null, 'and the gig draft is not told one comes along');
    raise exception using errcode = 'PC001', message = 'roll back';
  exception when sqlstate 'PC001' then null;
  end;
end $$;

-- Review 3: with the switch on, "Take out of heading" from one playbook leaves the document in its other playbooks
do $$
declare f uuid[]; own uuid; ed uuid; org uuid; h1 uuid; h2 uuid; p1 uuid; p2 uuid; p3 uuid; pt uuid; t2 timestamptz; r jsonb;
begin
  begin
    f := t_pcfirm(1280915); own := f[1]; ed := f[2]; org := f[3];
    update feature_switches set state = 'everyone' where key = 'playbook_container';
    p1 := t_pcdoc(org, own, 'policy', 'Policy one', '{}');
    p2 := t_pcdoc(org, own, 'sop', 'SOP two', '{}');
    p3 := t_pcdoc(org, own, 'sop', 'SOP three', '{}');
    pt := t_pcdoc(org, own, 'sop', 'SOP in the Trash', '{}');
    h1 := (dela_lib_heading_save(own, 'attorney', org, null, 'First playbook', '', null, null, 'pcr-h1')->>'id')::uuid;
    h2 := (dela_lib_heading_save(own, 'attorney', org, null, 'Second playbook', '', null, null, 'pcr-h2')->>'id')::uuid;
    perform t_ok((dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p2, p3, pt], (select updated_at from library_headings where id = h1))->>'ok')::boolean
      and (dela_lib_heading_items_set(own, 'attorney', org, h2, array[p2, p3], (select updated_at from library_headings where id = h2))->>'ok')::boolean, 'two playbooks share two documents');
    update playbooks set status = 'trash' where id = pt;
    t2 := (select updated_at from library_headings where id = h2);
    r := dela_lib_heading_take_out(ed, 'attorney', org, array[p2, pt], h1);
    perform t_ok((r->>'taken_out')::int = 1, 'one document taken out of the first playbook (the trashed one stays for an editor): ' || r::text);
    perform t_ok((select array_agg(playbook_id order by position) from library_heading_items where heading_id = h1) = array[p1, p3, pt]
      and (select array_agg(position order by position) from library_heading_items where heading_id = h1) = array[1, 2, 3], 'the first playbook is numbered again');
    perform t_ok((select array_agg(playbook_id order by position) from library_heading_items where heading_id = h2) = array[p2, p3]
      and (select updated_at from library_headings where id = h2) = t2, 'the second playbook keeps it and is not touched');
    perform t_ok((select count(*) from audit_log where action = 'library_heading_steps_taken_out' and object_id = h1::text) = 1
      and not exists (select 1 from audit_log where action = 'library_heading_steps_taken_out' and object_id = h2::text), 'one audit line, for the first playbook');
    perform t_ok(dela_lib_heading_take_out(ed, 'attorney', org, array[p3], gen_random_uuid())->>'reason' = 'not_found', 'an unknown playbook is refused');
    perform t_ok(dela_lib_heading_take_out(own, 'attorney', org, array[pt], h1)->>'taken_out' = '1', 'the Library administrator takes the trashed one out');
    -- Without a playbook named: out of every playbook, as before (the old call with four arguments)
    r := dela_lib_heading_take_out(ed, 'attorney', org, array[p3]);
    perform t_ok((r->>'taken_out')::int = 2 and not exists (select 1 from library_heading_items where playbook_id = p3), 'without heading_id: out of every playbook: ' || r::text);
    -- Switch off: the heading named is ignored, as before step 131 (out of every heading)
    update feature_switches set state = 'off' where key = 'playbook_container';
    perform t_ok((dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p3], (select updated_at from library_headings where id = h1))->>'ok')::boolean, 'switch off: p3 back under one heading');
    insert into library_heading_items (heading_id, playbook_id, position, added_by) values (h2, p1, 2, own);
    r := dela_lib_heading_take_out(ed, 'attorney', org, array[p1], h2);
    perform t_ok((r->>'taken_out')::int = 2 and not exists (select 1 from library_heading_items where playbook_id = p1), 'switch off: out of every heading, as before: ' || r::text);
    perform t_ok(not has_function_privilege('anon', 'dela_lib_heading_take_out(uuid,text,uuid,uuid[],uuid)', 'execute')
      and has_function_privilege('service_role', 'dela_lib_heading_take_out(uuid,text,uuid,uuid[],uuid)', 'execute')
      and exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = 'dela_lib_heading_take_out(uuid,text,uuid,uuid[],uuid)'::regprocedure and c like 'search_path=%')
      and (select count(*) from pg_proc where proname = 'dela_lib_heading_take_out') = 1, 'one function, for the server only, with its search path');
    raise exception using errcode = 'PC001', message = 'roll back';
  exception when sqlstate 'PC001' then null;
  end;
end $$;

-- Review 6: the longest owner role is a setting (refused plainly without it), and a request id used for another
-- judgment document is refused
do $$
declare f uuid[]; own uuid; ed uuid; org uuid; h uuid; pj1 uuid; pj2 uuid; r jsonb;
begin
  begin
    f := t_pcfirm(1280917); own := f[1]; ed := f[2]; org := f[3];
    update feature_switches set state = 'everyone' where key = 'playbook_container';
    perform t_ok(dela_lib_owner_role_max() = 60 and (select status from settings where key = 'library.owner_role_max_chars') = 'O', 'the owner role limit is a setting, proposed');
    h := (dela_lib_container_save(own, 'attorney', org, null, 'Intake', '', null, null, null, null, 'pcr-o1')->>'id')::uuid;
    update settings set value = '80' where key = 'library.owner_role_max_chars';
    r := dela_lib_container_save(own, 'attorney', org, h, 'Intake', '', null, null, repeat('r', 70), (select updated_at from library_headings where id = h), null);
    perform t_ok((r->>'changed')::boolean and length((select owner_role from library_headings where id = h)) = 70, 'a longer setting allows a longer owner role: ' || r::text);
    update settings set value = '10' where key = 'library.owner_role_max_chars';
    r := dela_lib_container_save(own, 'attorney', org, h, 'Intake', '', null, null, repeat('r', 11), (select updated_at from library_headings where id = h), null);
    perform t_ok(r->>'reason' = 'owner_role_too_long' and (r->>'max')::int = 10, 'the setting is the limit: ' || r::text);
    delete from settings where key = 'library.owner_role_max_chars';
    r := dela_lib_container_save(own, 'attorney', org, h, 'Intake', '', null, null, 'Paralegal', (select updated_at from library_headings where id = h), null);
    perform t_ok(r->>'reason' = 'settings_missing' and r->>'setting' = 'library.owner_role_max_chars', 'without the setting nothing is saved: ' || r::text);
    perform t_ok((dela_lib_container_save(own, 'attorney', org, h, 'Intake renamed', '', null, null, null, (select updated_at from library_headings where id = h), null)->>'changed')::boolean,
      'a save that leaves the owner role alone still works');
    pj1 := t_pcdoc(org, own, 'playbook', 'First judgment', '{"principles":["Listen first"]}');
    pj2 := t_pcdoc(org, own, 'playbook', 'Second judgment', '{"principles":["Write it down"]}');
    perform t_ok((dela_lib_heading_guidance_from(ed, 'attorney', org, h, pj1, 'pcr-gf')->>'changed')::boolean, 'the first document moved in');
    r := dela_lib_heading_guidance_from(ed, 'attorney', org, h, pj2, 'pcr-gf');
    perform t_ok(r->>'reason' = 'request_reused' and position('Write it down' in (select guidance->>'principles' from library_headings where id = h)) = 0,
      'the same request id for another document is refused, nothing added: ' || r::text);
    r := dela_lib_heading_guidance_from(ed, 'attorney', org, h, pj1, 'pcr-gf');
    perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean, 'the same request for the same document answers as before');
    raise exception using errcode = 'PC001', message = 'roll back';
  exception when sqlstate 'PC001' then null;
  end;
  perform t_ok((select state from feature_switches where key = 'playbook_container') = 'off', 'the switch is as it was found');
  perform t_ok(not exists (select 1 from people where bd_member_id between 1280911 and 1280918), 'nothing left behind');
end $$;
drop function t_pcfirm(int);
drop function t_pcdoc(uuid, uuid, text, text, jsonb);
select 'playbook container tests passed' as result;
