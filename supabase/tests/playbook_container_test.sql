-- Step 130 tests: the playbook holds the whole process (docs/briefs/step-128-playbook-container.md). With the switch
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
  g1 uuid; g2 uuid; g3 uuid; a1 uuid; a2 uuid; v_max int; v_run uuid; n int; v_items jsonb;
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
    perform t_ok(dela_lib_container_save(ed, 'attorney', org, h1, 'New client intake', '', null, null, repeat('r', 61), t1, null)->>'reason' = 'owner_role_too_long', 'an owner role of at most 60');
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
    perform t_ok(not (dela_ck_link_get(vw, 'attorney', sop) ? 'always_use') and not (dela_ck_link_get(vw, 'attorney', sop)->'approved' ? 'always_use'), 'switch off: the link answer is as before');
    perform t_ok(dela_ck_link(ed, 'attorney', wf, 'remove', null, null)->>'reason' = 'sop_only', 'switch off: a Workflow''s link is not changed from here');
    perform t_ok(not exists (select 1 from jsonb_array_elements(dela_ck_sops_linking(ed, 'attorney', ck)) x where x->>'id' = wf::text or x ? 'doc_type'), 'switch off: SOPs only, as before');

    raise exception using errcode = 'PC001', message = 'roll back';
  exception when sqlstate 'PC001' then null;
  end;
  perform t_ok((select state from feature_switches where key = 'playbook_container') = 'off', 'the switch is as it was found');
  perform t_ok(not exists (select 1 from people where bd_member_id between 1280901 and 1280905), 'nothing left behind');
end $$;
drop function t_pcdoc(uuid, uuid, text, text, jsonb);
select 'playbook container tests passed' as result;
