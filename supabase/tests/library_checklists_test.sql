-- Step 109c tests: checklists, links to SOPs and the approval gate, runs (Team work and standalone), the Team work gate,
-- checklists on gigs, the job run made at signing (one per month for monthly engagements) and the warning at submission.
-- Run with tools/dbtest.sh. Leaves every switch as it found them, no agency behind and no older-format playbooks.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- A checklist (or SOP) record in the current format, with its first version
create or replace function t_ckdoc(p_org uuid, p_by uuid, p_type text, p_title text, p_items jsonb) returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into playbooks (org_id, title, request_id, created_by, completeness, doc_type, area_key, lifecycle)
  values (p_org, p_title, 'ck-' || gen_random_uuid(), p_by, 100, p_type, 'client_intake', 'INT') returning id into v_id;
  insert into playbook_versions (playbook_id, version, body, created_by)
  values (v_id, 1, jsonb_build_object('schema', 2, 'type', p_type, 'title', p_title, 'items', p_items), p_by);
  return v_id;
end $$;

do $$
declare
  v_lib text; v_areas text; v_ck text; v_team text; v_gigs text; v_eng text;
  own uuid; ed uuid; vw uuid; other uuid; fl uuid; fl2 uuid; org uuid; org2 uuid; ag uuid; org3 uuid;
  ck uuid; ck2 uuid; sop uuid; sop2 uuid; ock uuid; a1 uuid; a2 uuid; a3 uuid; run1 uuid; run2 uuid; run3 uuid; jr uuid;
  g uuid; gm uuid; g3 uuid; pr uuid; prm uuid; agr uuid; agm uuid; m1 uuid; m2 uuid; p1 uuid; p2 uuid;
  a0 uuid; a4 uuid; g4 uuid; g5 uuid; g6 uuid; pr6 uuid; ag6 uuid; mon jsonb; v_rec text;
  r jsonb; t timestamptz; n int; items jsonb; sop3 uuid; nd uuid; v_max jsonb; v_req text;
begin
  select state into v_lib from feature_switches where key = 'playbook_library';
  select state into v_areas from feature_switches where key = 'library_areas';
  select state into v_ck from feature_switches where key = 'library_checklists';
  select state into v_team from feature_switches where key = 'team_assignments';
  select state into v_gigs from feature_switches where key = 'flex_gigs';
  select state into v_eng from feature_switches where key = 'engagements';
  select state into v_rec from feature_switches where key = 'recurring_engagements';
  perform t_ok(v_ck = 'off', 'the switch library_checklists starts off');
  perform t_ok((select (value #>> '{}')::int from settings where key = 'library.checklist_max_items') = 100
    and (select (value #>> '{}')::int from settings where key = 'library.checklist_item_max_chars') = 200
    and (select value #>> '{}' from settings where key = 'ai.credits.milestones_from_checklist') = 'same_as_gig_draft', 'the settings exist with their values');

  insert into people (bd_member_id, display_name) values (1091101, 'Cora Admin') returning id into own;
  insert into people (bd_member_id, display_name) values (1091102, 'Cal Editor') returning id into ed;
  insert into people (bd_member_id, display_name) values (1091103, 'Cia Teammate') returning id into vw;
  insert into people (bd_member_id, display_name) values (1091104, 'Cy Other') returning id into other;
  insert into people (bd_member_id, display_name) values (1091105, 'Fay Freelancer') returning id into fl;
  insert into people (bd_member_id, display_name) values (1091106, 'Fox Freelancer') returning id into fl2;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(vw, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  org2 := dela_side_org(other, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, vw, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own), (org, vw, 'viewer', own);
  -- The administrator is a verified attorney; the editor is not
  insert into licenses (person_id, request_id, region, bar_number, bar_key, name_on_record, method, status) values (own, 'ck-l', 'TX', 'CK109', 'CK109', 'Cora Admin', 'video', 'verified');
  perform t_ok(dela_ck_verified(own) and not dela_ck_verified(ed) and not dela_ck_verified(vw), 'a verified attorney is the one with a license that counts');

  ck := t_ckdoc(org, own, 'checklist', 'New client intake', '[{"id":"i1","text":"Create the matter record","required":true,"role":""},
    {"id":"i2","text":"Organize the received documents","required":true,"role":""},{"id":"i3","text":"List what is missing","required":false,"role":"Paralegal"},
    {"id":"i4","text":"Confirm the conflict check","required":true,"role":"attorney_only"}]');
  sop := t_ckdoc(org, own, 'sop', 'Open a new client matter', '[]');
  ock := t_ckdoc(org2, other, 'checklist', 'Other firm list', '[{"id":"o1","text":"Other item","required":true,"role":""}]');
  perform t_ok((select doc_type from playbooks where id = ck) = 'checklist', 'a checklist is a playbook record with type checklist');
  perform t_ok(dela_ck_items((select body from playbook_versions where playbook_id = ck))->3->>'role' = 'attorney_only', 'items keep their ids, texts and roles');

  -- ---------- Switch off: nothing new answers and nothing is gated ----------
  update feature_switches set state = 'everyone' where key in ('playbook_library', 'library_areas', 'team_assignments', 'flex_gigs', 'engagements');
  perform t_ok(dela_ck_link(ed, 'attorney', sop, 'set', ck, false)->>'reason' = 'checklists_off', 'switch off: no link');
  perform t_ok(dela_ck_run_start(own, 'attorney', 'standalone', ck, 'x')->>'reason' = 'checklists_off', 'switch off: no run');
  perform t_ok(dela_ck_gig_get(own, 'attorney', gen_random_uuid()) is null, 'switch off: no gig checklist');
  update feature_switches set state = 'everyone' where key = 'library_checklists';
  update feature_switches set state = 'off' where key = 'library_areas';
  perform t_ok(dela_ck_link(ed, 'attorney', sop, 'set', ck, false)->>'reason' = 'checklists_off', 'library_checklists needs library_areas');
  update feature_switches set state = 'everyone' where key = 'library_areas';

  -- ---------- Linking a checklist to an SOP ----------
  perform t_ok(dela_ck_link(vw, 'attorney', sop, 'set', ck, false)->>'reason' = 'not_allowed', 'a viewer cannot link');
  perform t_ok(dela_ck_link(other, 'attorney', sop, 'set', ck, false)->>'reason' = 'not_found', 'another firm gets not_found');
  perform t_ok(dela_ck_link(ed, 'freelancer', sop, 'set', ck, false)->>'reason' = 'not_found', 'the wrong side gets not_found');
  perform t_ok(dela_ck_link(ed, 'attorney', ck, 'set', ck, false)->>'reason' = 'sop_only', 'only an SOP gets a link');
  perform t_ok(dela_ck_link(ed, 'attorney', sop, 'set', sop, false)->>'reason' = 'not_found' or dela_ck_link(ed, 'attorney', sop, 'set', sop, false)->>'reason' = 'not_a_checklist', 'the target must be a checklist');
  perform t_ok(dela_ck_link(ed, 'attorney', sop, 'set', ock, false)->>'reason' = 'not_found', 'another firm''s checklist cannot be linked');
  perform t_ok(dela_ck_link(ed, 'attorney', sop, 'required', null, true)->>'reason' = 'no_checklist', 'nothing to require yet');
  r := dela_ck_link(ed, 'attorney', sop, 'set', ck, false);
  perform t_ok((r->>'changed')::boolean and (r->'link'->>'pending')::boolean and r->'link'->>'checklist_id' = ck::text, 'the editor links a checklist that has no approved version yet: ' || r::text);
  perform t_ok(not (dela_ck_link(ed, 'attorney', sop, 'set', ck, null)->>'changed')::boolean, 'the same link again changes nothing');
  perform t_ok((select count(*) from playbook_activity where playbook_id = sop and action = 'checklist_linked') = 1 and (select count(*) from audit_log where object_id = sop::text and action = 'checklist_link_set') = 1,
    'one activity line and one audit line');
  -- The approval gate
  update playbooks set status = 'in_review' where id = sop;
  perform t_ok(dela_pb_status(own, sop, 'approve')->>'reason' = 'checklist_not_approved', 'an SOP waits for its linked checklist''s approval');
  perform t_ok((dela_pb_status(own, ck, 'approve')->>'ok')::boolean, 'the checklist is approved');
  perform t_ok((dela_pb_status(own, sop, 'approve')->>'ok')::boolean, 'then the SOP');
  perform t_ok((select checklist_version from playbook_checklist_links where sop_id = sop and removed_at is null) = 1, 'the waiting link is pinned at approval');
  perform t_ok((dela_ck_link_for(sop, 1)).checklist_version = 1 and not (dela_ck_link_for(sop, 1)).required, 'the link is recorded with the approved SOP version');
  -- Work assigned now pins this link (optional)
  insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values (org, sop, 1, 'Open the Early matter', own, vw, 'accepted') returning id into a0;
  perform t_ok((select checklist_link_id from team_assignments where id = a0) = (dela_ck_link_for(sop, 1)).id, 'an assignment pins the link of its SOP version when it is made');
  -- Require it: the SOP goes back to draft, and the next approval carries it
  r := dela_ck_link(ed, 'attorney', sop, 'required', null, true);
  perform t_ok((r->>'changed')::boolean and r->>'status' = 'draft', 'requiring the checklist sends the approved SOP back to draft: ' || r::text);
  perform t_ok(not (dela_ck_link(ed, 'attorney', sop, 'required', null, true)->>'changed')::boolean, 'the same again changes nothing');
  perform t_ok((dela_pb_status(own, sop, 'approve')->>'ok')::boolean, 'approved again');
  perform t_ok((dela_ck_link_for(sop, 1)).required, 'approved again: required');
  -- Fixed stays fixed (review item 1): work already assigned keeps the link it was assigned under
  r := dela_ck_assignment(vw, 'attorney', a0);
  perform t_ok((r->>'has_checklist')::boolean and not (r->>'required')::boolean and (r->>'checklist_version')::int = 1, 'the earlier assignment still shows its optional checklist: ' || r::text);
  perform t_ok(dela_ck_gate(vw, a0) is null, 'the earlier assignment is not gated by the link approved later');
  r := dela_ck_run_start(vw, 'attorney', 'assignment', a0, '');
  perform t_ok((r->>'ok')::boolean and not (r->'run'->>'required')::boolean, 'its run starts from the link it was assigned under: ' || r::text);
  perform t_ok(dela_ck_link_get(vw, 'attorney', sop)->'approved'->>'required' = 'true' and not (dela_ck_link_get(vw, 'attorney', sop)->>'may_edit')::boolean, 'a reader sees the approved link and may not edit');
  perform t_ok(dela_ck_link_get(other, 'attorney', sop)->>'reason' = 'not_found', 'another firm does not see the link');
  begin
    update playbook_checklist_link_approvals set required = false where sop_id = sop;
    raise exception 'the approved link changed';
  exception when others then
    perform t_ok(sqlerrm = 'append-only', 'the approved link is append-only');
  end;
  -- With the switch off an SOP is approved as before, even with an unapproved checklist
  ck2 := t_ckdoc(org, own, 'checklist', 'Draft list', '[{"id":"d1","text":"Draft item","required":true,"role":""}]');
  sop2 := t_ckdoc(org, own, 'sop', 'Second SOP', '[]');
  perform t_ok((dela_ck_link(ed, 'attorney', sop2, 'set', ck2, false)->>'ok')::boolean, 'a second link');
  update feature_switches set state = 'off' where key = 'library_checklists';
  perform t_ok((dela_pb_status(own, sop2, 'approve')->>'ok')::boolean, 'switch off: approval as before');
  update feature_switches set state = 'everyone' where key = 'library_checklists';
  perform t_ok((dela_ck_link_for(sop2, 1)).id is null, 'no approved version to pin, so nothing is recorded');
  -- Review (security 2): a viewer never gets the titles of draft or in-review SOPs and checklists
  r := dela_ck_link_get(vw, 'attorney', sop2);
  perform t_ok((r->>'ok')::boolean and r->'link' = 'null'::jsonb and r->'approved' = 'null'::jsonb and position('Draft list' in r::text) = 0, 'a viewer does not get the draft checklist linked to an SOP: ' || r::text);
  perform t_ok(dela_ck_link_get(ed, 'attorney', sop2)->'link'->>'title' = 'Draft list', 'an editor does');
  perform t_ok(dela_ck_page(vw, 'attorney', ck2)->'sops' = '[]'::jsonb and dela_ck_page(ed, 'attorney', ck2)->'sops'->0->>'id' = sop2::text, 'a draft checklist''s page lists its SOPs for editors only');
  sop3 := t_ckdoc(org, own, 'sop', 'Zeta draft SOP', '[]');
  perform t_ok((dela_ck_link(ed, 'attorney', sop3, 'set', ck, false)->>'ok')::boolean, 'a draft SOP links the approved checklist');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_ck_page(vw, 'attorney', ck)->'sops') x where x->>'id' = sop3::text)
    and exists (select 1 from jsonb_array_elements(dela_ck_page(ed, 'attorney', ck)->'sops') x where x->>'id' = sop3::text and x->>'title' = 'Zeta draft SOP'), 'the draft SOP shows to the editor, not to the viewer');
  update playbooks set status = 'in_review' where id = sop3;
  perform t_ok(position('Zeta draft SOP' in dela_ck_page(vw, 'attorney', ck)::text) = 0, 'nor while it waits for review');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_ck_page(vw, 'attorney', ck)->'sops') x where x->>'id' = sop::text and (x->>'required')::boolean), 'the viewer still sees the approved SOP, with the link as approved');
  update playbooks set status = 'draft' where id = sop3;
  perform t_ok((dela_ck_link(ed, 'attorney', sop3, 'remove', null, null)->>'changed')::boolean, 'the draft SOP''s link removed again');
  -- Review (tests 6, payments 4): the limits come from Settings in one place, and a broken setting is said plainly
  v_max := dela_ck_limits();
  perform t_ok(v_max = '{"ok": true, "max_items": 100, "item_max_chars": 200}'::jsonb, 'the limits as the settings hold them: ' || v_max::text);
  select value into v_max from settings where key = 'library.checklist_max_items';
  update settings set value = '7' where key = 'library.checklist_max_items';
  perform t_ok((dela_ck_page(ed, 'attorney', ck)->>'max_items')::int = 7, 'the page limit follows the setting');
  update settings set value = '"many"' where key = 'library.checklist_max_items';
  r := dela_ck_page(ed, 'attorney', ck);
  perform t_ok(r->>'reason' = 'checklist_settings_missing' and r->>'setting' = 'library.checklist_max_items', 'a broken setting is named, never replaced by a typed number: ' || r::text);
  update settings set value = '0' where key = 'library.checklist_max_items';
  perform t_ok(dela_ck_limits()->>'reason' = 'checklist_settings_missing', 'a limit of 0 items is refused too');
  update settings set value = v_max where key = 'library.checklist_max_items';
  -- Review (payments 3): a repeated create finds its first save; only for someone who may add to that Library
  v_req := (select request_id from playbooks where id = ck);
  perform t_ok(dela_ck_saved_request(ed, 'attorney', org, v_req) = ck, 'the editor''s repeat finds the saved checklist');
  perform t_ok(dela_ck_saved_request(vw, 'attorney', org, v_req) is null and dela_ck_saved_request(other, 'attorney', org, v_req) is null
    and dela_ck_saved_request(ed, 'freelancer', org, v_req) is null, 'a viewer, another firm and the wrong side learn nothing');

  -- ---------- Team work runs ----------
  insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values (org, sop, 1, 'Open the Smith matter', own, vw, 'accepted') returning id into a1;
  insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values (org, sop, 1, 'Open the Lee matter', own, vw, 'accepted') returning id into a2;
  insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values (org, sop, 1, 'Open the Kim matter', own, vw, 'accepted') returning id into a3;
  r := dela_ck_assignment(vw, 'attorney', a1);
  perform t_ok((r->>'has_checklist')::boolean and (r->>'required')::boolean and (r->>'may_start')::boolean and r->'run' = 'null'::jsonb, 'the assignment shows its checklist: ' || r::text);
  perform t_ok(dela_ck_run_start(own, 'attorney', 'assignment', a1, '')->>'reason' = 'assignee_only', 'the assigner does not start it');
  perform t_ok(dela_ck_run_start(other, 'attorney', 'assignment', a1, '')->>'reason' = 'not_found', 'another firm gets not_found');
  perform t_ok(dela_ck_run_start(vw, 'freelancer', 'assignment', a1, '')->>'reason' = 'not_found', 'the wrong side gets not_found');
  r := dela_ck_run_start(vw, 'attorney', 'assignment', a1, '');
  run1 := (r->'run'->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and r->>'duplicate' is null and jsonb_array_length(r->'run'->'items') = 4 and r->'run'->>'access' = 'assignee', 'the assignee starts the checklist: ' || r::text);
  r := dela_ck_run_start(vw, 'attorney', 'assignment', a1, '');
  perform t_ok((r->>'duplicate')::boolean and r->'run'->>'id' = run1::text, 'a second start resumes the same run');
  perform t_ok((select count(*) from checklist_runs where assignment_id = a1) = 1, 'one run per assignment');
  -- The Team work gate
  r := dela_team_act(vw, a1, 'submit', '', null);
  perform t_ok(r->>'reason' = 'checklist_open' and r->'item'->>'id' = 'i1', 'a required checklist stops "done": ' || r::text);
  r := dela_team_act(vw, a3, 'submit', '', null);
  perform t_ok(r->>'reason' = 'checklist_open' and r->'item'->>'id' = 'i1', 'also before the run is started');
  -- Ticks: the wanted state and the revision the page saw
  r := dela_ck_item_set(vw, 'attorney', run1, 'i1', 'done', 0);
  perform t_ok((r->>'changed')::boolean and r->'item'->>'state' = 'done' and (r->'item'->>'revision')::int = 1 and r->'item'->>'by' = 'Cia Teammate', 'a tick: ' || r::text);
  r := dela_ck_item_set(vw, 'attorney', run1, 'i1', 'done', 0);
  perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean and (r->'item'->>'revision')::int = 1, 'a double click changes nothing');
  r := dela_ck_item_set(vw, 'attorney', run1, 'i1', 'open', 0);
  perform t_ok(r->>'reason' = 'stale' and r->'item'->>'state' = 'done' and (r->'item'->>'revision')::int = 1, 'an old revision gets the saved state back');
  perform t_ok((dela_ck_item_set(vw, 'attorney', run1, 'i1', 'open', 1)->'item'->>'revision')::int = 2, 'untick with the right revision');
  perform t_ok((dela_ck_item_set(vw, 'attorney', run1, 'i1', 'done', 2)->'item'->>'revision')::int = 3, 'tick again');
  perform t_ok(dela_ck_item_set(vw, 'attorney', run1, 'i4', 'done', 0)->>'reason' = 'attorney_only', 'a team member cannot tick an attorney-only item');
  perform t_ok(dela_ck_item_set(ed, 'attorney', run1, 'i4', 'done', 0)->>'reason' = 'attorney_only', 'an editor who is not a verified attorney cannot either');
  perform t_ok(dela_ck_item_set(ed, 'attorney', run1, 'i2', 'done', 0)->>'reason' = 'assignee_only', 'an editor does not tick the assignee''s items');
  perform t_ok(dela_ck_item_set(other, 'attorney', run1, 'i2', 'done', 0)->>'reason' = 'not_found', 'another firm cannot tick');
  perform t_ok(dela_ck_item_set(vw, 'attorney', run1, 'zz', 'done', 0)->>'reason' = 'not_found', 'an unknown item');
  perform t_ok(dela_ck_item_set(vw, 'attorney', run1, 'i2', 'maybe', 0)->>'reason' = 'bad_state', 'a bad state');
  perform t_ok((dela_ck_item_set(own, 'attorney', run1, 'i4', 'done', 0)->>'changed')::boolean, 'the verified attorney of the firm records the attorney-only item');
  r := dela_ck_run_complete(vw, 'attorney', run1);
  perform t_ok(r->>'reason' = 'required_open' and r->'item'->>'id' = 'i2', 'complete names the next open required item: ' || r::text);
  perform t_ok(dela_ck_run_complete(own, 'attorney', run1)->>'reason' = 'assignee_only', 'only the assignee completes');
  perform t_ok((dela_ck_item_set(vw, 'attorney', run1, 'i2', 'done', 0)->>'changed')::boolean, 'the last required item');
  r := dela_ck_run_complete(vw, 'attorney', run1);
  perform t_ok((r->>'ok')::boolean and r->'run'->>'state' = 'completed' and r->'run'->>'completed_by' = 'Cia Teammate', 'completed without the optional item');
  perform t_ok((dela_ck_run_complete(vw, 'attorney', run1)->>'duplicate')::boolean, 'complete twice');
  perform t_ok(dela_ck_item_set(vw, 'attorney', run1, 'i3', 'done', 0)->>'reason' = 'run_completed', 'a completed run is read-only');
  perform t_ok((select count(*) from checklist_run_history where run_id = run1) = 7, 'every change is a history line (start, 5 ticks, completion)');
  begin
    delete from checklist_run_history where run_id = run1;
    raise exception 'history deleted';
  exception when others then
    perform t_ok(sqlerrm = 'append-only', 'the run history is append-only');
  end;
  perform t_ok((dela_team_act(vw, a1, 'submit', '', null)->>'ok')::boolean, 'the completed checklist lets the work be submitted');
  perform t_ok((dela_team_act(own, a1, 'approve', '', null)->>'ok')::boolean, 'and approved');
  -- The assigner cannot approve over an open required checklist
  update team_assignments set status = 'submitted' where id = a2;
  perform t_ok(dela_team_act(own, a2, 'approve', '', null)->>'reason' = 'checklist_open', 'approval waits for the checklist too');
  -- Switch off: nothing is gated
  update feature_switches set state = 'off' where key = 'library_checklists';
  perform t_ok((dela_team_act(vw, a3, 'submit', '', null)->>'ok')::boolean, 'switch off: the work is submitted as before');
  perform t_ok(dela_ck_run_get(vw, 'attorney', run1)->>'reason' = 'checklists_off', 'switch off: the run is stored but not shown');
  update feature_switches set state = 'everyone' where key = 'library_checklists';
  perform t_ok((dela_ck_run_get(vw, 'attorney', run1)->>'ok')::boolean, 'switch on again: it shows');
  perform t_ok(dela_ck_run_get(ed, 'attorney', run1)->'run'->>'access' = 'reader' and dela_ck_run_get(other, 'attorney', run1)->>'reason' = 'not_found', 'an editor reads it, another firm does not');

  -- ---------- Standalone runs ----------
  r := dela_ck_run_start(vw, 'attorney', 'standalone', ck, 'req-1');
  run2 := (r->'run'->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and r->'run'->>'access' = 'starter', 'a reader starts a new checklist: ' || r::text);
  perform t_ok(dela_ck_run_start(vw, 'attorney', 'standalone', ck, 'req-1')->'run'->>'id' = run2::text, 'the same click twice is one run');
  run3 := (dela_ck_run_start(vw, 'attorney', 'standalone', ck, 'req-2')->'run'->>'id')::uuid;
  perform t_ok(run3 <> run2, 'another click is another run');
  perform t_ok(dela_ck_run_start(other, 'attorney', 'standalone', ck, 'req-3')->>'reason' = 'not_found', 'another firm cannot run it');
  perform t_ok(dela_ck_run_start(vw, 'attorney', 'standalone', sop, 'req-3')->>'reason' = 'not_found', 'an SOP is not run as a checklist');
  perform t_ok(dela_ck_run_start(vw, 'attorney', 'standalone', ck2, 'req-3')->>'reason' = 'checklist_not_approved', 'a checklist with no approved version cannot run');
  perform t_ok(dela_ck_item_set(ed, 'attorney', run2, 'i1', 'done', 0)->>'reason' = 'not_allowed', 'only the starter ticks a standalone run');
  r := dela_ck_page(vw, 'attorney', ck);
  perform t_ok((r->>'may_start')::boolean and r->'sops'->0->>'id' = sop::text and jsonb_array_length(r->'runs') = 4, 'the checklist page: linked SOPs and runs: ' || r::text);
  perform t_ok(dela_ck_page(other, 'attorney', ck)->>'reason' = 'not_found', 'another firm does not see the page');
  -- Review (tests 4): a member whose plan ended. The real rule: a plan that ends drops the side to its free plan, and
  -- checklists are on every plan, so the member keeps exactly the Library role and the runs they had (a closed account
  -- has no session at all: the api answers 401, tested in the api test). Nothing depends on the plan here.
  update side_profiles set plan_code = 'att_free' where person_id in (vw, ed) and side = 'attorney';
  perform t_ok(dela_side_tier(vw, 'attorney') = (select tier from plans where code = 'att_free'), 'the viewer''s plan ended (free plan now)');
  perform t_ok(dela_ck_run_get(vw, 'attorney', run2)->'run'->>'access' = 'starter' and (dela_ck_page(vw, 'attorney', ck)->>'ok')::boolean, 'the run and the page still open for the free plan');
  r := dela_ck_item_set(vw, 'attorney', run3, 'i1', 'done', 0);
  perform t_ok((r->>'changed')::boolean, 'and the starter still ticks: ' || r::text);
  perform t_ok(dela_ck_item_set(ed, 'attorney', run3, 'i2', 'done', 0)->>'reason' = 'not_allowed' and dela_ck_run_get(ed, 'attorney', run3)->'run'->>'access' = 'reader',
    'the editor on the free plan keeps reading, and still cannot tick another member''s run');
  update side_profiles set plan_code = 'att_pro' where person_id in (vw, ed) and side = 'attorney';
  -- Edits never change a run: version 2 of the checklist
  insert into playbook_versions (playbook_id, version, body, created_by) values (ck, 2, jsonb_build_object('schema', 2, 'type', 'checklist', 'title', 'New client intake',
    'items', '[{"id":"i1","text":"Create the matter record in Clio","required":true,"role":""},{"id":"i2","text":"Organize the received documents","required":true,"role":""},
    {"id":"i3","text":"List what is missing","required":false,"role":""},{"id":"i4","text":"Confirm the conflict check","required":true,"role":"attorney_only"},
    {"id":"i5","text":"Prepare a packet for attorney review","required":true,"role":""}]'::jsonb), own);
  update playbooks set current_version = 2, status = 'in_review' where id = ck;
  perform t_ok((dela_pb_status(own, ck, 'approve')->>'ok')::boolean, 'version 2 approved');
  perform t_ok(dela_ck_run_get(vw, 'attorney', run2)->'run'->'items'->0->>'text' = 'Create the matter record' and jsonb_array_length(dela_ck_run_get(vw, 'attorney', run2)->'run'->'items') = 4,
    'an open run keeps its pinned version');
  r := dela_ck_link_get(ed, 'attorney', sop);
  perform t_ok((r->'link'->>'newer')::boolean and (r->'link'->>'checklist_version')::int = 1, 'the SOP page offers the newer version');
  r := dela_ck_link(ed, 'attorney', sop, 'newer', null, null);
  perform t_ok((r->>'changed')::boolean and (r->'link'->>'checklist_version')::int = 2, 'use the newer version: ' || r::text);
  perform t_ok(not (dela_ck_link(ed, 'attorney', sop, 'newer', null, null)->>'changed')::boolean, 'twice changes nothing');
  perform t_ok((dela_pb_status(own, sop, 'approve')->>'ok')::boolean, 'approved again with the newer version');
  perform t_ok((dela_ck_link_for(sop, 1)).checklist_version = 2, 'approved with version 2');
  -- Review item 2: a required checklist archived (or trashed) after the work was assigned never blocks that work
  insert into team_assignments (org_id, playbook_id, playbook_version, title, assigned_by, assignee, status) values (org, sop, 1, 'Open the Park matter', own, vw, 'accepted') returning id into a4;
  perform t_ok((dela_pb_status(own, ck, 'archive')->>'ok')::boolean, 'the linked checklist is archived');
  r := dela_ck_assignment(vw, 'attorney', a4);
  perform t_ok((r->>'required')::boolean and (r->>'may_start')::boolean, 'the card still offers "Start checklist": ' || r::text);
  perform t_ok(dela_team_act(vw, a4, 'submit', '', null)->>'reason' = 'checklist_open', 'and the gate still asks for it, so the two agree');
  r := dela_ck_run_start(vw, 'attorney', 'assignment', a4, '');
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'run'->'items') = 5, 'the run starts from the pinned version: ' || r::text);
  perform dela_ck_item_set(vw, 'attorney', (r->'run'->>'id')::uuid, x, 'done', 0) from unnest(array['i1', 'i2', 'i5']) x;
  perform dela_ck_item_set(own, 'attorney', (r->'run'->>'id')::uuid, 'i4', 'done', 0);
  perform t_ok((dela_ck_run_complete(vw, 'attorney', (r->'run'->>'id')::uuid)->>'ok')::boolean, 'and completes');
  perform t_ok((dela_team_act(vw, a4, 'submit', '', null)->>'ok')::boolean, 'so the work is marked done');
  perform t_ok(dela_ck_run_start(vw, 'attorney', 'standalone', ck, 'req-arch')->>'reason' = 'checklist_archived', 'an archived checklist still starts no new standalone run');
  perform t_ok((dela_pb_status(own, ck, 'unarchive')->>'ok')::boolean, 'back from the archive');
  -- Archived: no new run, old runs still read
  perform t_ok((dela_pb_status(own, ck2, 'archive')->>'ok')::boolean, 'archive a checklist');
  perform t_ok(dela_ck_link(ed, 'attorney', sop2, 'set', ck2, true)->>'reason' = 'checklist_archived', 'an archived checklist cannot be linked');

  -- ---------- A gig with the checklist ----------
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, budget_min_cents, budget_max_cents, request_id, public)
  values (org, own, sop, 1, 'Intake help', 50000, 90000, 'ck-g1', '{"task":"Intake"}') returning id into g;
  perform t_ok(dela_ck_gig_attach(ed, 'attorney', g, null)->>'reason' = 'not_found', 'a member who does not manage gigs cannot attach');
  perform t_ok(dela_ck_gig_attach(other, 'attorney', g, null)->>'reason' = 'not_found', 'another firm cannot attach');
  perform t_ok(dela_ck_gig_attach(own, 'attorney', g, ock)->>'reason' = 'not_found', 'another firm''s checklist cannot be attached');
  perform t_ok(dela_ck_gig_attach(own, 'attorney', g, sop)->>'reason' = 'not_a_checklist', 'an SOP is not a checklist');
  r := dela_ck_gig_attach(own, 'attorney', g, null);
  perform t_ok((r->>'changed')::boolean and (r->'checklist'->>'from_sop')::boolean and (r->'checklist'->>'checklist_version')::int = 2 and (r->'checklist'->>'freelancer_items')::int = 4,
    'the checklist linked to the SOP is brought in: ' || r::text);
  perform t_ok((select x->>'scope' from jsonb_array_elements(r->'checklist'->'items') x where x->>'id' = 'i4') = 'firm', 'the attorney-only item stays with the firm');
  perform t_ok(not (dela_ck_gig_attach(own, 'attorney', g, null)->>'changed')::boolean, 'attaching twice changes nothing');
  t := (r->'checklist'->>'updated_at')::timestamptz;
  perform t_ok(dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","scope":"everyone"}]', t)->>'reason' = 'bad_scope', 'a bad scope');
  perform t_ok(dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","milestone":1.5}]', t)->>'reason' = 'bad_milestone', 'a milestone that is not a whole number');
  perform t_ok(dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","milestone":100}]', t)->>'reason' = 'bad_milestone', 'a milestone out of range');
  perform t_ok(dela_ck_gig_update(own, 'attorney', g, '[{"id":"q1","milestone":0}]', t)->>'reason' = 'unknown_item', 'an unknown item');
  r := dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","milestone":0},{"id":"i2","milestone":0},{"id":"i3","milestone":1},{"id":"i5","milestone":1},{"id":"i4","scope":"freelancer","milestone":0}]', t);
  perform t_ok((r->>'changed')::boolean and (select x->>'scope' from jsonb_array_elements(r->'checklist'->'items') x where x->>'id' = 'i4') = 'firm'
    and (select x->'milestone' from jsonb_array_elements(r->'checklist'->'items') x where x->>'id' = 'i4') = 'null'::jsonb, 'grouping saved; the attorney-only item is forced to the firm: ' || r::text);
  perform t_ok(dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","milestone":1}]', t)->>'reason' = 'stale', 'an old copy of the page is stale');
  t := (r->'checklist'->>'updated_at')::timestamptz;
  -- Posting with every item kept by the firm is refused
  r := dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","scope":"firm"},{"id":"i2","scope":"firm"},{"id":"i3","scope":"firm"},{"id":"i5","scope":"firm"}]', t);
  perform t_ok(dela_gig_publish(own, g)->>'reason' = 'checklist_no_scope', 'no posting with an empty freelancer scope');
  r := dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","scope":"freelancer","milestone":0},{"id":"i2","scope":"freelancer","milestone":0},{"id":"i3","scope":"freelancer","milestone":1},{"id":"i5","scope":"freelancer","milestone":1}]', null);
  perform t_ok((r->'checklist'->>'freelancer_items')::int = 4, 'back to four freelancer items');
  perform t_ok(dela_ck_gig_get(fl2, 'freelancer', g) is null, 'a freelancer with no access to the gig gets nothing');
  -- Review item 11: once posted, the freelancer's scope is never emptied
  update gigs set status = 'open' where id = g;
  t := (dela_ck_gig_get(own, 'attorney', g)->'checklist'->>'updated_at')::timestamptz;
  r := dela_ck_gig_update(own, 'attorney', g, '[{"id":"i1","scope":"firm"},{"id":"i2","scope":"firm"},{"id":"i3","scope":"firm"},{"id":"i5","scope":"firm"}]', t);
  perform t_ok(r->>'reason' = 'checklist_no_scope' and (r->'checklist'->>'freelancer_items')::int = 4, 'a posted gig refuses a change that leaves the freelancer nothing: ' || r::text);
  perform t_ok((dela_ck_gig_update(own, 'attorney', g, '[{"id":"i3","scope":"firm"}]', t)->>'changed')::boolean, 'a change that leaves the freelancer items is saved');
  perform t_ok((dela_ck_gig_update(own, 'attorney', g, '[{"id":"i3","scope":"freelancer","milestone":1}]', null)->'checklist'->>'freelancer_items')::int = 4, 'and back');
  -- Review (payments 2, tests 5): one "Suggest milestones" at a time per gig, claimed before Dela AI runs
  t := (dela_ck_gig_get(own, 'attorney', g)->'checklist'->>'updated_at')::timestamptz;
  perform t_ok((dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-a', t)->>'ok')::boolean, 'the first request claims it');
  perform t_ok(dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-b', t)->>'reason' = 'busy', 'a second request at the same time is busy');
  perform t_ok((dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-a', t)->>'ok')::boolean, 'the same request again keeps its claim');
  perform t_ok(dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-c', t - interval '1 second')->>'reason' = 'stale', 'an old copy of the page is stale first');
  perform t_ok(dela_ck_gig_suggest_claim(other, 'attorney', g, 'sg-d', t)->>'reason' = 'not_found' and dela_ck_gig_suggest_claim(ed, 'attorney', g, 'sg-d', t)->>'reason' = 'not_found', 'only the gig''s manager claims');
  perform t_ok((dela_ck_gig_get(own, 'attorney', g)->'checklist'->>'updated_at')::timestamptz = t, 'a claim never changes what the page compares');
  perform dela_ck_gig_suggest_release(g, 'sg-b');
  perform t_ok(dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-b', t)->>'reason' = 'busy', 'another request cannot end the claim');
  perform dela_ck_gig_suggest_release(g, 'sg-a');
  perform t_ok((dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-b', t)->>'ok')::boolean, 'once it ends, the next request claims it');
  update gig_checklists set suggest_at = now() - interval '3 minutes' where gig_id = g;
  perform t_ok((dela_ck_gig_suggest_claim(own, 'attorney', g, 'sg-e', t)->>'ok')::boolean, 'a claim left behind by a request that stopped no longer holds');
  perform dela_ck_gig_suggest_release(g, 'sg-e');
  -- Review item 6, the gig from the Library: attached at version 2 (checked once version 3 is approved, below)
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, budget_min_cents, budget_max_cents, request_id, public)
  values (org, own, sop2, 1, 'Library list gig', 50000, 90000, 'ck-g5', '{"task":"Intake"}') returning id into g5;
  r := dela_ck_gig_attach(own, 'attorney', g5, ck);
  perform t_ok((r->'checklist'->>'checklist_version')::int = 2 and not (r->'checklist'->>'from_sop')::boolean and not (r->'checklist'->>'newer')::boolean, 'a checklist chosen from the Library: ' || r::text);

  -- ---------- Signed: the job run ----------
  insert into proposals (gig_id, freelancer_id, status) values (g, fl, 'selected') returning id into pr;
  insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents, status, version) values (g, pr, org, own, fl, 100000, 'signing', 1) returning id into agr;
  insert into milestones (agreement_id, seq, title, amount_cents, from_version) values (agr, 1, 'Matter set up', 50000, 1) returning id into m1;
  insert into milestones (agreement_id, seq, title, amount_cents, from_version) values (agr, 2, 'Intake packet ready for review', 50000, 1) returning id into m2;
  r := dela_ck_gig_get(fl, 'freelancer', g);
  perform t_ok(not (r->>'full')::boolean and r->'checklist' = '{"title": "New client intake", "freelancer_items": 4}'::jsonb, 'before signing the freelancer sees only the title and the count: ' || r::text);
  perform t_ok(not exists (select 1 from checklist_runs where agreement_id = agr), 'no run before both signed');
  update agreements set status = 'signed', signed_at = now() where id = agr;
  select id into jr from checklist_runs where occurrence_key = 'job:' || agr;
  perform t_ok(jr is not null, 'both signed: the job run is made');
  update agreements set signed_at = now() + interval '1 second' where id = agr;
  perform t_ok((select count(*) from checklist_runs where agreement_id = agr) = 1, 'one run per job');
  perform t_ok(dela_ck_gig_attach(own, 'attorney', g, ck)->>'reason' = 'gig_signed' and dela_ck_gig_update(own, 'attorney', g, '[]', null)->>'reason' = 'gig_signed'
    and dela_ck_gig_remove(own, 'attorney', g)->>'reason' = 'gig_signed', 'after signing the gig''s checklist is fixed');
  r := dela_ck_job(fl, 'freelancer', agr);
  perform t_ok((r->>'has_checklist')::boolean and jsonb_array_length(r->'run'->'items') = 4 and not exists (select 1 from jsonb_array_elements(r->'run'->'items') x where x->>'id' = 'i4')
    and r->'run'->'firm' = 'null'::jsonb, 'the freelancer gets only their items: ' || r::text);
  perform t_ok(r->'run'->'progress'->0->>'title' = 'Matter set up' and (r->'run'->'progress'->0->>'total')::int = 2 and (r->'run'->'progress'->1->>'total')::int = 2, 'progress by milestone');
  r := dela_ck_job(own, 'attorney', agr);
  perform t_ok(r->>'role' = 'client' and jsonb_array_length(r->'run'->'items') = 5 and (r->'run'->'firm'->>'total')::int = 1, 'the client sees every item and the firm''s count');
  perform t_ok(dela_ck_job(fl2, 'freelancer', agr)->>'reason' = 'not_found' and dela_ck_job(other, 'attorney', agr)->>'reason' = 'not_found' and dela_ck_job(ed, 'attorney', agr)->>'reason' = 'not_found',
    'a freelancer not on the job, another firm and a plain member get nothing');
  perform t_ok(dela_ck_job(fl, 'attorney', agr)->>'reason' = 'not_found', 'the freelancer from the attorney side gets nothing');
  perform t_ok((dela_ck_item_set(fl, 'freelancer', jr, 'i1', 'done', 0)->>'changed')::boolean, 'the freelancer ticks their item');
  perform t_ok(dela_ck_item_set(fl, 'freelancer', jr, 'i4', 'done', 0)->>'reason' = 'not_found', 'the firm''s item does not exist for the freelancer');
  perform t_ok(dela_ck_item_set(own, 'attorney', jr, 'i2', 'done', 0)->>'reason' = 'freelancer_item', 'the client does not tick the freelancer''s items');
  perform t_ok((dela_ck_item_set(own, 'attorney', jr, 'i4', 'done', 0)->>'changed')::boolean, 'the verified attorney ticks the firm''s attorney-only item');
  perform t_ok(dela_ck_item_set(fl2, 'freelancer', jr, 'i2', 'done', 0)->>'reason' = 'not_found', 'a freelancer not on the job cannot tick');
  perform t_ok(dela_ck_run_complete(fl, 'freelancer', jr)->>'reason' = 'not_for_jobs', 'a job has no "Complete checklist"');
  perform t_ok((dela_ck_job(fl, 'freelancer', agr)->'run'->'progress'->0->>'done')::int = 1, 'one of two done in the first milestone');
  -- Later edits of the Library checklist never change the job
  insert into playbook_versions (playbook_id, version, body, created_by) values (ck, 3, jsonb_build_object('schema', 2, 'type', 'checklist', 'title', 'Changed', 'items', '[{"id":"z1","text":"Only item","required":true,"role":""}]'::jsonb), own);
  update playbooks set current_version = 3, status = 'in_review' where id = ck;
  perform t_ok((dela_pb_status(own, ck, 'approve')->>'ok')::boolean, 'version 3 approved');
  perform t_ok(jsonb_array_length(dela_ck_job(fl, 'freelancer', agr)->'run'->'items') = 4, 'the running job keeps its saved copy');
  -- Review item 6: "Use the newer version" sends the checklist's id and gets the newer approved version, from the Library
  -- and from the SOP alike (the gig from the SOP stays "linked to this playbook")
  perform t_ok((dela_ck_gig_get(own, 'attorney', g5)->'checklist'->>'newer')::boolean, 'the Library gig is offered the newer version');
  r := dela_ck_gig_attach(own, 'attorney', g5, ck);
  perform t_ok((r->>'changed')::boolean and (r->'checklist'->>'checklist_version')::int = 3 and not (r->'checklist'->>'from_sop')::boolean and not (r->'checklist'->>'newer')::boolean, 'newer from the Library: ' || r::text);
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, budget_min_cents, budget_max_cents, request_id, public)
  values (org, own, sop, 1, 'Intake help again', 50000, 90000, 'ck-g4', '{"task":"Intake"}') returning id into g4;
  r := dela_ck_gig_attach(own, 'attorney', g4, null);
  perform t_ok((r->'checklist'->>'checklist_version')::int = 2 and (r->'checklist'->>'from_sop')::boolean and (r->'checklist'->>'newer')::boolean, 'from the SOP: the version the SOP pins, and a newer one exists: ' || r::text);
  perform t_ok(not (dela_ck_gig_attach(own, 'attorney', g4, null)->>'changed')::boolean, 'attaching from the SOP again cannot reach the newer version');
  r := dela_ck_gig_attach(own, 'attorney', g4, ck);
  perform t_ok((r->>'changed')::boolean and (r->'checklist'->>'checklist_version')::int = 3 and (r->'checklist'->>'from_sop')::boolean and not (r->'checklist'->>'newer')::boolean, 'newer from the SOP: ' || r::text);
  -- Review item 11: removing the whole checklist before signing stays allowed, also on a posted gig
  update gigs set status = 'open' where id = g5;
  perform t_ok((dela_ck_gig_remove(own, 'attorney', g5)->>'changed')::boolean, 'a posted gig''s checklist can still be removed before signing');
  -- The warning at "Submit for review": stored, never a block
  update milestones set status = 'in_progress' where id in (m1, m2);
  insert into milestone_submissions (milestone_id, n, statement, request_id, submitted_by) values (m1, 1, 'The matter record is made.', 'ck-s1', fl);
  perform t_ok((select checklist_open from milestone_submissions where milestone_id = m1) = '[{"id": "i2", "text": "Organize the received documents"}]'::jsonb, 'the open required item is stored with the submission');
  insert into milestone_submissions (milestone_id, n, statement, request_id, submitted_by) values (m2, 1, 'The packet is ready.', 'ck-s2', fl);
  perform t_ok((select jsonb_array_length(checklist_open) from milestone_submissions where milestone_id = m2) = 1, 'optional items do not warn');
  perform t_ok(dela_ck_submission_warning(own, 'attorney', (select id from milestone_submissions where milestone_id = m1))->0->>'id' = 'i2', 'the attorney''s review shows the warning');
  perform t_ok(dela_ck_submission_warning(fl2, 'freelancer', (select id from milestone_submissions where milestone_id = m1)) = '[]'::jsonb, 'nobody else gets it');
  perform t_ok(jsonb_array_length(dela_ck_job(own, 'attorney', agr)->'warnings') = 2, 'the job card lists the warnings');
  perform t_ok((dela_ck_job(own, 'attorney', agr)->>'freelancer_on')::boolean and dela_ck_job(fl, 'freelancer', agr)->'freelancer_on' = 'null'::jsonb, 'the client learns checklists are on for the freelancer');
  -- Review (privacy 2): checklists on for the attorney but not for the freelancer on the job (the switch on the access
  -- list, the freelancer not on it). Rolled back, so nothing is left behind.
  begin
    update feature_switches set state = 'list' where key = 'library_checklists';
    insert into access_list (bd_member_id, channel) values (1091101, 'access');
    perform t_ok(dela_ck_on(own) and not dela_ck_on(fl), 'on for the attorney only');
    insert into milestone_submissions (milestone_id, n, statement, request_id, submitted_by) values (m1, 7, 'Sent again.', 'ck-s7', fl);
    perform t_ok((select checklist_open from milestone_submissions where request_id = 'ck-s7') = '[]'::jsonb, 'nothing is stored about items the freelancer cannot see');
    perform t_ok(dela_ck_submission_warning(own, 'attorney', (select id from milestone_submissions where request_id = 'ck-s7')) = '[]'::jsonb, 'the attorney''s review says nothing about open items for it');
    r := dela_ck_job(own, 'attorney', agr);
    perform t_ok(jsonb_array_length(r->'warnings') = 2 and not (r->>'freelancer_on')::boolean, 'the job card lists no warning for it, and says the freelancer has checklists off: ' || (r - 'run')::text);
    raise exception using errcode = 'CK003', message = 'roll back the switch for one side';
  exception when sqlstate 'CK003' then null;
  end;
  perform t_ok(not exists (select 1 from milestone_submissions where request_id = 'ck-s7') and not exists (select 1 from access_list where bd_member_id = 1091101), 'the one-side block left nothing behind');
  -- Review item 10: a canceled milestone never renumbers the others; its items are "Not under a milestone" (place null)
  perform t_ok((select string_agg(x->>'id' || ':' || coalesce(x->>'place', '-'), ',' order by x->>'id') from jsonb_array_elements(dela_ck_job(fl, 'freelancer', agr)->'run'->'items') x) = 'i1:0,i2:0,i3:1,i5:1', 'each item carries its place');
  update milestones set status = 'canceled' where id = m1;
  r := dela_ck_job(fl, 'freelancer', agr)->'run';
  perform t_ok(jsonb_array_length(r->'progress') = 1 and (r->'progress'->0->>'index')::int = 1 and (r->'progress'->0->>'total')::int = 2, 'only the open milestone, still counted as the second: ' || (r->'progress')::text);
  perform t_ok((select string_agg(x->>'id' || ':' || coalesce(x->>'place', '-'), ',' order by x->>'id') from jsonb_array_elements(r->'items') x) = 'i1:-,i2:-,i3:1,i5:1', 'the canceled milestone''s items have no place: ' || (r->'items')::text);
  perform t_ok(jsonb_array_length(dela_ck_milestone_open(m2)) = 1 and dela_ck_milestone_open(m2)->0->>'id' = 'i5', 'the second milestone''s warning counts the same items as the card');
  update milestones set status = 'in_progress' where id = m1;
  -- Review item 12: "Make this monthly" carries the gig's checklist to the new monthly gig
  update feature_switches set state = 'everyone' where key = 'recurring_engagements';
  update agreements set status = 'completed' where id = agr;
  mon := dela_make_monthly(own, 'attorney', agr);
  perform t_ok((mon->>'ok')::boolean, 'made monthly: ' || mon::text);
  perform t_ok((select x.items from gig_checklists x where x.gig_id = (mon->>'gig_id')::uuid) = (select x.items from gig_checklists x where x.gig_id = g)
    and (select x.checklist_version from gig_checklists x where x.gig_id = (mon->>'gig_id')::uuid) = 2, 'the monthly gig has the job''s checklist');
  update agreements set status = 'canceled' where id = agr;
  perform t_ok(dela_ck_item_set(fl, 'freelancer', jr, 'i2', 'done', 0)->>'reason' = 'job_closed', 'a closed job''s checklist no longer changes');

  -- ---------- Monthly: one run per month ----------
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, budget_min_cents, budget_max_cents, request_id, public, kind)
  values (org, own, sop, 1, 'Monthly intake', 50000, 90000, 'ck-g2', '{"task":"Intake"}', 'monthly') returning id into gm;
  perform t_ok((dela_ck_gig_attach(own, 'attorney', gm, ck)->>'ok')::boolean, 'a checklist on a monthly gig');
  insert into proposals (gig_id, freelancer_id, status) values (gm, fl, 'selected') returning id into prm;
  insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents, status, version) values (gm, prm, org, own, fl, 60000, 'signing', 1) returning id into agm;
  perform t_ok((select kind from agreements where id = agm) = 'monthly', 'a monthly agreement');
  update agreements set status = 'signed', signed_at = now() where id = agm;
  select mp.id into p1 from monthly_periods mp where mp.agreement_id = agm and mp.n = 1;
  perform t_ok(p1 is not null and not exists (select 1 from checklist_runs where occurrence_key = 'period:' || p1), 'month 1 has no run before it is paid');
  update monthly_periods set status = 'paid', paid_at = now() where id = p1;
  perform t_ok(exists (select 1 from checklist_runs where occurrence_key = 'period:' || p1), 'month 1 gets its run when it is paid');
  perform t_ok(not exists (select 1 from checklist_runs where occurrence_key = 'job:' || agm), 'no job-wide run for a monthly engagement');
  -- Review item 4: the next month's row is made as a draft before billing; it gets a run only once paid
  insert into monthly_periods (agreement_id, n, price_cents, status) values (agm, 2, 60000, 'draft') returning id into p2;
  perform t_ok((select count(*) from checklist_runs where agreement_id = agm) = 1, 'a draft renewal gets no run');
  update monthly_periods set status = 'due' where id = p2;
  r := dela_ck_job(fl, 'freelancer', agm);
  perform t_ok((select count(*) from checklist_runs where agreement_id = agm) = 1 and (r->'run'->>'period_n')::int = 1, 'a due renewal neither: the card shows the paid month: ' || r::text);
  update monthly_periods set status = 'paid', paid_at = now() where id = p2;
  perform t_ok((select count(*) from checklist_runs where agreement_id = agm) = 2, 'month 2 starts fresh once paid');
  update monthly_periods set status = 'paid' where id = p2;
  perform t_ok((select count(*) from checklist_runs where agreement_id = agm) = 2, 'paid again changes nothing');
  r := dela_ck_job(fl, 'freelancer', agm);
  perform t_ok((r->'run'->>'period_n')::int = 2 and jsonb_array_length(r->'runs') = 2 and jsonb_array_length(r->'run'->'items') = 1, 'the card shows the latest paid month and the earlier ones: ' || r::text);

  -- ---------- Review item 9: signing and a month never fail because of the checklist ----------
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, budget_min_cents, budget_max_cents, request_id, public)
  values (org, own, sop2, 1, 'Broken list gig', 50000, 90000, 'ck-g6', '{"task":"Intake"}') returning id into g6;
  perform t_ok((dela_ck_gig_attach(own, 'attorney', g6, ck)->>'ok')::boolean, 'a checklist on another gig');
  update gig_checklists set items = '{"not": "a list"}' where gig_id = g6;
  insert into proposals (gig_id, freelancer_id, status) values (g6, fl, 'selected') returning id into pr6;
  insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents, status, version) values (g6, pr6, org, own, fl, 100000, 'signing', 1) returning id into ag6;
  update agreements set status = 'signed', signed_at = now() where id = ag6;
  perform t_ok((select signed_at is not null from agreements where id = ag6) and not exists (select 1 from checklist_runs where agreement_id = ag6), 'a broken gig checklist: the signing goes on, with no run');
  perform t_ok(not (dela_ck_job(own, 'attorney', ag6)->>'has_checklist')::boolean, 'and the job page answers as without a checklist');
  -- The trigger functions themselves never raise: the run maker replaced by one that fails, then rolled back
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, budget_min_cents, budget_max_cents, request_id, public)
  values (org, own, sop2, 1, 'Second broken gig', 50000, 90000, 'ck-g3', '{"task":"Intake"}') returning id into g3;
  perform dela_ck_gig_attach(own, 'attorney', g3, ck);
  insert into proposals (gig_id, freelancer_id, status) values (g3, fl, 'selected') returning id into pr6;
  insert into agreements (gig_id, proposal_id, attorney_org, attorney_person, freelancer_person, total_cents, status, version) values (g3, pr6, org, own, fl, 100000, 'signing', 1) returning id into ag6;
  begin
    execute $f$create or replace function dela_ck_job_create(p_agreement uuid, p_period uuid) returns void language plpgsql as $b$ begin raise exception 'boom'; end $b$ $f$;
    update agreements set status = 'signed', signed_at = now() where id = ag6;
    perform t_ok((select signed_at is not null from agreements where id = ag6), 'the signing goes on when the run maker fails');
    insert into monthly_periods (agreement_id, n, price_cents, status, paid_at) values (agm, 3, 60000, 'paid', now()) returning id into p2;
    perform t_ok(p2 is not null and (select count(*) from checklist_runs where agreement_id = agm) = 2, 'a paid month is saved when the run maker fails');
    raise exception using errcode = 'CK002', message = 'roll back the failing run maker';
  exception when sqlstate 'CK002' then null;
  end;
  perform t_ok(position('boom' in pg_get_functiondef('dela_ck_job_create(uuid,uuid)'::regprocedure)) = 0, 'the real run maker is back');

  -- ---------- A removed team member ----------
  update org_members set status = 'removed' where org_id = org and person_id = vw;
  perform t_ok(dela_ck_run_get(vw, 'attorney', run2)->>'reason' = 'not_found', 'a removed team member sees nothing');
  perform t_ok(dela_ck_run_start(vw, 'attorney', 'assignment', a2, '')->>'reason' = 'not_found' and not exists (select 1 from checklist_runs where assignment_id = a2), 'a removed team member cannot start a run on old Team work');
  perform t_ok(dela_ck_assignment(vw, 'attorney', a2)->>'reason' = 'not_found', 'nor see its checklist');
  update org_members set status = 'active' where org_id = org and person_id = vw;

  -- ---------- An agency's checklists (the freelancer side); rolled back, so no agency is left behind ----------
  begin
    update feature_switches set state = 'everyone' where key = 'agency_hiring';
    insert into people (bd_member_id, display_name) values (1091107, 'Gil Agency') returning id into ag;
    perform dela_ensure_side(ag, 'freelancer', 'fl_business', 'staff_grant');
    insert into organizations (kind, name, owner_person_id) values ('agency', 'Gil Agency LLC', ag) returning id into org3;
    ck2 := t_ckdoc(org3, ag, 'checklist', 'Agency list', '[{"id":"a1","text":"Agency item","required":true,"role":""}]');
    sop2 := t_ckdoc(org3, ag, 'sop', 'Agency SOP', '[]');
    perform t_ok(dela_ck_link(ag, 'attorney', sop2, 'set', ck2, false)->>'reason' = 'not_found', 'the attorney side cannot link in an agency''s Library');
    perform t_ok((dela_ck_link(ag, 'freelancer', sop2, 'set', ck2, false)->>'changed')::boolean, 'the agency owner links from the freelancer side');
    perform t_ok(dela_ck_link(own, 'attorney', sop2, 'remove', null, null)->>'reason' = 'not_found', 'an attorney of another firm cannot touch it');
    perform t_ok((dela_ck_page(ag, 'freelancer', ck2)->>'agency')::boolean and not (dela_ck_page(own, 'attorney', ck)->>'agency')::boolean, 'the checklist page says when the Library is an agency''s (no "Attorney only" there)');
    raise exception using errcode = 'CK001', message = 'roll back the agency block';
  exception when sqlstate 'CK001' then null;
  end;
  perform t_ok(not exists (select 1 from organizations where name = 'Gil Agency LLC'), 'the agency block left nothing behind');

  -- ---------- Review (privacy 3): going back safely. The database refuses any change of type into or out of "checklist" ----------
  begin
    insert into playbook_versions (playbook_id, version, body, created_by) values (ck, 50, jsonb_build_object('schema', 2, 'type', 'sop', 'title', 'New client intake', 'steps', '[]'::jsonb), own);
    raise exception 'a checklist got an SOP version';
  exception when others then
    perform t_ok(sqlerrm like 'checklist_type_fixed:%', 'a checklist never gets a version that is not a checklist (an older version''s save): ' || sqlerrm);
  end;
  begin
    insert into playbook_versions (playbook_id, version, body, created_by) values (sop, 50, jsonb_build_object('schema', 2, 'type', 'checklist', 'title', 'Sneaky', 'items', '[]'::jsonb), own);
    raise exception 'an SOP got a checklist version';
  exception when others then
    perform t_ok(sqlerrm like 'checklist_type_fixed:%', 'an SOP never gets a checklist version: ' || sqlerrm);
  end;
  begin
    update playbooks set doc_type = 'sop' where id = ck;
    raise exception 'a checklist became an SOP';
  exception when others then
    perform t_ok(sqlerrm like 'checklist_type_fixed:%', 'a checklist''s type never changes: ' || sqlerrm);
  end;
  begin
    update playbooks set doc_type = 'checklist' where id = sop;
    raise exception 'an SOP became a checklist';
  exception when others then
    perform t_ok(sqlerrm like 'checklist_type_fixed:%', 'an SOP never becomes a checklist: ' || sqlerrm);
  end;
  perform t_ok((select doc_type from playbooks where id = ck) = 'checklist' and (select doc_type from playbooks where id = sop) = 'sop', 'both kept their type');
  -- The normal paths still work: a new record in two steps (version 1, then its type), and saves of each type
  r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'ck-guard-1', 'title', 'Guarded list',
    'body', jsonb_build_object('schema', 2, 'type', 'checklist', 'title', 'Guarded list', 'items', '[{"id":"g1","text":"One","required":true,"role":""}]'::jsonb)));
  nd := (r->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and (select doc_type from playbooks where id = nd) is null, 'a new checklist is made with no type yet: ' || r::text);
  perform dela_doc_apply(nd, jsonb_build_object('doc_type', 'checklist', 'lifecycle', 'INT', 'person_id', own));
  perform t_ok((select doc_type from playbooks where id = nd) = 'checklist', 'then it gets its type');
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', nd, 'base_version', 1, 'title', 'Guarded list',
    'body', jsonb_build_object('schema', 2, 'type', 'checklist', 'title', 'Guarded list', 'items', '[{"id":"g1","text":"One, changed","required":true,"role":""}]'::jsonb)));
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 2, 'a checklist saves a checklist version: ' || r::text);
  r := dela_pb_save(jsonb_build_object('person_id', own, 'id', sop, 'base_version', (select current_version from playbooks where id = sop), 'title', 'Open a new client matter',
    'body', jsonb_build_object('schema', 2, 'type', 'sop', 'title', 'Open a new client matter', 'steps', '[]'::jsonb)));
  perform t_ok((r->>'ok')::boolean, 'an SOP saves an SOP version: ' || r::text);
  perform dela_doc_apply(sop, jsonb_build_object('doc_type', 'sop', 'person_id', own));
  perform t_ok((select doc_type from playbooks where id = sop) = 'sop', 'and keeps its type');
  begin
    r := dela_pb_create(jsonb_build_object('person_id', own, 'org_id', org, 'request_id', 'ck-guard-2', 'title', 'Typed wrong',
      'body', jsonb_build_object('schema', 2, 'type', 'checklist', 'title', 'Typed wrong', 'items', '[]'::jsonb)));
    perform dela_doc_apply((r->>'id')::uuid, jsonb_build_object('doc_type', 'sop', 'person_id', own));
    raise exception 'a checklist body got the SOP type';
  exception when others then
    perform t_ok(sqlerrm like 'checklist_type_fixed:%', 'a new record''s type must match its checklist body: ' || sqlerrm);
  end;
  perform t_ok(not exists (select 1 from playbooks where request_id = 'ck-guard-2'), 'and nothing of it is left');
  -- The purge of a never-saved draft checklist still works
  perform dela_pb_draft_purge(nd);
  perform t_ok(not exists (select 1 from playbooks where id = nd) and not exists (select 1 from playbook_versions where playbook_id = nd), 'a never-saved draft checklist is purged');

  -- Remove a link: a record stays
  perform t_ok((dela_ck_link(ed, 'attorney', sop, 'remove', null, null)->>'changed')::boolean and not (dela_ck_link(ed, 'attorney', sop, 'remove', null, null)->>'changed')::boolean, 'remove once');
  perform t_ok((select count(*) from playbook_checklist_links where sop_id = sop and removed_at is not null) >= 1, 'the removed link is kept as a record');

  update playbooks set doc_type = 'sop' where org_id in (org, org2) and doc_type is null;
  update feature_switches set state = v_ck where key = 'library_checklists';
  update feature_switches set state = v_eng where key = 'engagements';
  update feature_switches set state = v_rec where key = 'recurring_engagements';
  update feature_switches set state = v_gigs where key = 'flex_gigs';
  update feature_switches set state = v_team where key = 'team_assignments';
  update feature_switches set state = v_areas where key = 'library_areas';
  update feature_switches set state = v_lib where key = 'playbook_library';
end $$;
drop function t_ckdoc(uuid, uuid, text, text, jsonb);
select 'library checklists tests passed' as result;
