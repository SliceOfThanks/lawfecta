-- Step 109b tests: which files may be a source, the source picker (ranking, suggestions, pages), the record of the files
-- used (idempotent, append-only), the Sources card, Dela AI's area suggestion and the Library search.
-- Run with tools/dbtest.sh. Leaves every switch and setting as it found them.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- One file version for the tests (and its text when given)
create or replace function t_lsfile(p_org uuid, p_by uuid, p_name text, p_ext text, p_status text, p_check text, p_area text, p_text text,
  p_current boolean default true, p_job boolean default false, p_group uuid default null, p_version int default 1) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into files (id, org_id, group_id, version, is_current, name, ext, size_bytes, storage_path, status, check_state, uploaded_by, side, request_id,
    no_client_info_ticked_at, area_key, from_job, text_chars)
  values (v_id, p_org, coalesce(p_group, v_id), p_version, p_current, p_name, p_ext, 100, 'ls/' || v_id, p_status, p_check, p_by, 'attorney', 'ls-' || v_id, now(),
    p_area, p_job, length(coalesce(p_text, '')));
  if p_text is not null then insert into file_texts (file_id, body) values (v_id, p_text); end if;
  return v_id;
end $$;

do $$
declare
  v_lib text; v_areas text; v_src text; v_page jsonb;
  own uuid; ed uuid; vw uuid; other uuid; org uuid; org2 uuid; r jsonb; ids text;
  f_pdf uuid; f_docx uuid; f_txt uuid; f_md uuid; f_pct uuid; f_held uuid; f_trash uuid; f_del uuid; f_bill uuid; f_notext uuid; f_old uuid; f_new uuid;
  f_job uuid; f_chk uuid; f_other uuid; f_risk uuid; f_x uuid; f_flag uuid; f_pend uuid; f_jobw uuid; f_okw uuid; q1 uuid; q2 uuid; q3 uuid; q4 uuid; q5 uuid; q6 uuid;
  v_who uuid; v_list text; v_found text; v_max jsonb; v_sugg jsonb; v_cap jsonb; a1 jsonb; a2 jsonb;
  pb uuid; pb2 uuid; pa uuid; pa2 uuid; pc uuid; pm uuid; pap uuid; s1 uuid; s2 uuid; s3 uuid; s4 uuid; s5 uuid; t timestamptz; ok boolean;
  v_hiring text; ag uuid; org3 uuid; f_ag uuid; pr uuid; t0 timestamptz;
begin
  select state into v_lib from feature_switches where key = 'playbook_library';
  select state into v_areas from feature_switches where key = 'library_areas';
  select state into v_src from feature_switches where key = 'library_sources';
  select state into v_hiring from feature_switches where key = 'agency_hiring';
  select value into v_page from settings where key = 'library.source_page';
  perform t_ok(v_src = 'off', 'the switch library_sources starts off');
  perform t_ok((select (value #>> '{}')::int from settings where key = 'library.source_max') = 3 and (select (value #>> '{}')::int from settings where key = 'library.source_suggestions') = 3
    and (select (value #>> '{}')::int from settings where key = 'ai.credits.area') = 0, 'the settings exist with their values');

  insert into people (bd_member_id, display_name) values (1091001, 'Sara Admin') returning id into own;
  insert into people (bd_member_id, display_name) values (1091002, 'Sam Editor') returning id into ed;
  insert into people (bd_member_id, display_name) values (1091003, 'Sue Viewer') returning id into vw;
  insert into people (bd_member_id, display_name) values (1091004, 'Stan Other') returning id into other;
  perform dela_ensure_side(own, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(vw, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  org2 := dela_side_org(other, 'attorney');
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, vw, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own), (org, vw, 'viewer', own);

  -- ---------- Files ----------
  f_pdf := t_lsfile(org, own, 'Visa matter intake checklist.pdf', 'pdf', 'ready', 'clear', 'matter_management', 'A blank form for a new visa matter.');
  f_docx := t_lsfile(org, own, 'Matter opening guide.docx', 'docx', 'ready', 'confirmed', 'matter_management', 'How we open a matter.');
  f_txt := t_lsfile(org, own, 'Old notes.txt', 'txt', 'ready', 'clear', 'matter_management', 'The quarterly zebra report notes.');
  -- Step 113: every area starts on, so this firm turns Risk & compliance off itself
  insert into library_org_areas (org_id, area_key, enabled, retired_at) values (org, 'risk_compliance', false, now());
  f_md := t_lsfile(org, own, 'Visa notes.md', 'md', 'ready', 'clear', 'matter_management', 'Notes about **visa** steps.');
  f_pct := t_lsfile(org, own, '100% done_list.txt', 'txt', 'ready', 'clear', 'matter_management', 'Done list.');
  f_held := t_lsfile(org, own, 'Held visa.pdf', 'pdf', 'held', 'flagged', 'matter_management', 'Held zebra text.');
  f_trash := t_lsfile(org, own, 'Trashed visa.pdf', 'pdf', 'trash', 'clear', 'matter_management', 'Trashed zebra text.');
  f_del := t_lsfile(org, own, 'Deleted visa.pdf', 'pdf', 'deleted', 'clear', 'matter_management', null);
  f_bill := t_lsfile(org, own, 'Billing visa.pdf', 'pdf', 'ready', 'clear', 'billing', 'Billing text.');
  f_notext := t_lsfile(org, own, 'Scan visa.png', 'png', 'ready', 'clear', 'matter_management', null);
  f_old := t_lsfile(org, own, 'Versioned visa.pdf', 'pdf', 'ready', 'clear', 'matter_management', 'Old version.', false);
  f_new := t_lsfile(org, own, 'Versioned visa.pdf', 'pdf', 'checking', 'pending', 'matter_management', null, true, false, f_old, 2);
  f_job := t_lsfile(org, own, 'From a job visa.pdf', 'pdf', 'ready', 'clear', 'matter_management', 'Job text.', true, true);
  f_chk := t_lsfile(org, own, 'Checking visa.pdf', 'pdf', 'checking', 'pending', 'matter_management', null);
  f_risk := t_lsfile(org, own, 'Risk visa.pdf', 'pdf', 'ready', 'clear', 'risk_compliance', 'Risk text.');
  f_x := t_lsfile(org, own, 'doneXlist notes.txt', 'txt', 'ready', 'clear', 'billing', 'Other text.');
  f_other := t_lsfile(org2, other, 'Other firm visa.pdf', 'pdf', 'ready', 'clear', 'matter_management', 'Other firm zebra.');

  -- ---------- Switches off ----------
  perform t_ok(dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'visa', null)->>'reason' = 'sources_off', 'switch off: no picker');
  perform t_ok(dela_lib_search(own, 'attorney', org, 'zebra', false)->>'reason' = 'search_off', 'switch off: no search');
  perform t_ok(dela_pb_sources(own, gen_random_uuid())->>'reason' = 'sources_off', 'switch off: no Sources card');
  update feature_switches set state = 'everyone' where key in ('playbook_library', 'library_sources');
  update feature_switches set state = 'off' where key = 'library_areas';
  perform t_ok(dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'visa', null)->>'reason' = 'areas_off', 'library_sources needs library_areas');
  update feature_switches set state = 'everyone' where key = 'library_areas';

  -- ---------- Eligibility, one place ----------
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_pdf, 'matter_management') = '', 'a ready, clear, readable file of the area');
  perform t_ok(dela_lib_source_ok(own, 'attorney', org, f_docx, 'matter_management'), 'a file a member confirmed counts');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_held, 'matter_management') = 'source_held', 'held');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_trash, 'matter_management') = 'source_gone', 'in the trash');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_del, 'matter_management') = 'source_gone', 'deleted');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_bill, 'matter_management') = 'source_other_area', 'another area');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_other, 'matter_management') = 'source_gone', 'another firm''s file');
  perform t_ok(dela_lib_source_why(other, 'attorney', org, f_pdf, 'matter_management') = 'source_gone', 'another firm''s member');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_notext, 'matter_management') = 'source_unreadable', 'no text');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_old, 'matter_management') = 'source_gone', 'not the current version');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_job, 'matter_management') = 'source_not_usable', 'saved from a job');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_chk, 'matter_management') = 'source_not_ready', 'still being checked');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_risk, 'risk_compliance') = 'area_not_enabled', 'an area the firm has not turned on');
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_pdf, '') = 'no_area' and dela_lib_source_why(own, 'attorney', org, f_pdf, 'astrology') = 'bad_area', 'no area, unknown area');
  perform t_ok(dela_lib_source_why(own, 'freelancer', org, f_pdf, 'matter_management') = 'source_gone', 'not from the other side');
  perform dela_lib_area_set(own, 'attorney', org, 'billing', false);
  perform t_ok(dela_lib_source_why(own, 'attorney', org, f_bill, 'billing') = 'area_not_enabled', 'an area turned off');
  perform dela_lib_area_set(own, 'attorney', org, 'billing', true);
  perform t_ok(dela_lib_source_ok(own, 'attorney', org, f_bill, 'billing'), 'and on again');

  -- ---------- The picker ----------
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'Open a new visa matter', null);
  perform t_ok((r->>'ok')::boolean and r->>'mode' = 'suggestions' and (r->>'total')::int = 5 and jsonb_array_length(r->'files') = 3, 'three suggestions of five usable files: ' || r::text);
  select string_agg(e->>'name', '|' order by o) into ids from jsonb_array_elements(r->'files') with ordinality x(e, o);
  perform t_ok(ids = 'Matter opening guide.docx|Visa matter intake checklist.pdf|Visa notes.md', 'ranked by task words, then Word before PDF: ' || ids);
  perform t_ok(r->'files'->0->>'cue' = 'Word guide' and r->'files'->0->>'kind' = 'Word document' and r->'files'->1->>'cue' = 'PDF form', 'type words and a use cue');
  perform t_ok((r->>'more')::boolean, 'more files exist');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_lib_sources(own, 'attorney', org, 'matter_management', '', '', 1)->'files') e
    where not dela_lib_source_ok(own, 'attorney', org, (e->>'id')::uuid, 'matter_management')), 'every listed file passes the one rule');
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'Open a new visa matter', null, array[f_docx]);
  perform t_ok(r->'files'->0->>'id' = f_pdf::text, 'files already chosen are left out');
  update settings set value = '2' where key = 'library.source_page';
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'Open a new visa matter', 2);
  perform t_ok(r->>'mode' = 'page' and (r->>'page')::int = 2 and (r->>'pages')::int = 3 and jsonb_array_length(r->'files') = 2 and (r->>'more')::boolean, 'pages: ' || r::text);
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'Open a new visa matter', 3);
  perform t_ok(jsonb_array_length(r->'files') = 1 and not (r->>'more')::boolean, 'the last page');
  update settings set value = v_page where key = 'library.source_page';
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', 'VISA', '', null);
  perform t_ok((r->>'total')::int = 2, 'search by name, any case');
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '%', '', null);
  perform t_ok((r->>'total')::int = 1 and r->'files'->0->>'id' = f_pct::text, '% is literal');
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '_list', '', null);
  perform t_ok((r->>'total')::int = 1 and r->'files'->0->>'id' = f_pct::text, '_ is literal');
  r := dela_lib_sources(own, 'attorney', org, 'billing', '', '', null);
  perform t_ok((select string_agg(e->>'name', '|' order by e->>'name') from jsonb_array_elements(r->'files') e) = 'Billing visa.pdf|doneXlist notes.txt', 'changing the area changes the choices');
  perform t_ok(dela_lib_sources(vw, 'attorney', org, 'matter_management', '', '', null)->>'reason' = 'not_allowed', 'a reader cannot pick sources');
  perform t_ok(dela_lib_sources(other, 'attorney', org, 'matter_management', '', '', null)->>'reason' = 'not_found', 'another firm cannot');
  perform t_ok(dela_lib_sources(own, 'attorney', org, '', '', '', null)->>'reason' = 'no_area', 'no area chosen');
  perform t_ok(dela_lib_sources(own, 'attorney', org, 'astrology', '', '', null)->>'reason' = 'bad_area', 'unknown area');
  perform t_ok(dela_lib_sources(own, 'attorney', org, 'risk_compliance', '', '', null)->>'reason' = 'area_not_enabled', 'area not turned on');
  r := dela_lib_sources(ed, 'attorney', org, 'matter_management', '', '', null);
  perform t_ok((r->>'ok')::boolean and (r->>'total')::int = 0, 'an editor from another files organisation gets no files of this firm');

  -- ---------- The record of what was used ----------
  insert into playbooks (org_id, title, request_id, created_by, area_key, area_method) values (org, 'Open a visa matter', 'ls-pb', own, 'matter_management', 'manual') returning id into pb;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb, 1, '{"title":"Open a visa matter"}', own);
  perform t_ok(dela_pb_sources_add(own, 'attorney', pb, 1, array[f_pdf, f_docx, f_md, f_txt], 'req')->>'reason' = 'too_many_sources', 'more than three refused');
  perform t_ok(dela_pb_sources_add(own, 'attorney', pb, 9, array[f_pdf], 'req')->>'reason' = 'bad_version', 'an unknown version refused');
  perform t_ok(dela_pb_sources_add(vw, 'attorney', pb, 1, array[f_pdf], 'req')->>'reason' = 'not_allowed', 'a reader cannot record');
  perform t_ok(dela_pb_sources_add(other, 'attorney', pb, 1, array[f_pdf], 'req')->>'reason' = 'not_found', 'another firm cannot');
  r := dela_pb_sources_add(own, 'attorney', pb, 1, array[f_pdf, f_held, f_other, f_pdf], 'req');
  perform t_ok((r->>'ok')::boolean and r->'added' = jsonb_build_array(f_pdf) and jsonb_array_length(r->'skipped') = 2, 'one recorded, two left out: ' || r::text);
  perform t_ok((select e->>'name' from jsonb_array_elements(r->'skipped') e where e->>'id' = f_held::text) = 'Held visa.pdf'
    and (select e->>'reason' from jsonb_array_elements(r->'skipped') e where e->>'id' = f_held::text) = 'source_held', 'the held file named with its reason');
  perform t_ok((select e->>'name' from jsonb_array_elements(r->'skipped') e where e->>'id' = f_other::text) = '', 'another firm''s file is never named');
  r := dela_pb_sources_add(own, 'attorney', pb, 1, array[f_pdf], 'req');
  perform t_ok(r->'added' = '[]'::jsonb and r->'already' = jsonb_build_array(f_pdf), 'twice records once');
  perform t_ok((select count(*) from playbook_sources where playbook_id = pb) = 1, 'one row');
  perform t_ok((select count(*) from audit_log where action = 'playbook_source_used' and object_id = pb::text) = 1, 'one audit line');
  perform t_ok((select detail ? 'file_id' and not (detail ? 'name') from audit_log where action = 'playbook_source_used' and object_id = pb::text), 'ids only in the audit');
  ok := false;
  begin update playbook_sources set file_name = 'x' where playbook_id = pb; exception when others then ok := true; end;
  perform t_ok(ok, 'append-only: no update');
  ok := false;
  begin delete from playbook_sources where playbook_id = pb; exception when others then ok := true; end;
  perform t_ok(ok, 'append-only: no delete');

  -- The Sources card
  r := dela_pb_sources(own, pb);
  perform t_ok(jsonb_array_length(r->'sources') = 1 and r->'sources'->0->>'name' = 'Visa matter intake checklist.pdf' and (r->'sources'->0->>'available')::boolean
    and r->'sources'->0->>'area_at_use' = 'matter_management' and r->'sources'->0->>'id' = f_pdf::text, 'the card: ' || r::text);
  r := dela_pb_sources(vw, pb);
  perform t_ok((r->>'ok')::boolean and r->'sources'->0->>'area_at_use' is null, 'a reader sees it, without the old area');
  perform t_ok(dela_pb_sources(other, pb)->>'reason' = 'not_found', 'another firm does not');
  update files set status = 'trash' where id = f_pdf;
  r := dela_pb_sources(own, pb);
  perform t_ok(not (r->'sources'->0->>'available')::boolean and r->'sources'->0->>'name' = 'Visa matter intake checklist.pdf' and r->'sources'->0->>'id' is null, 'a gone file keeps its name');
  update files set status = 'ready' where id = f_pdf;
  update files set status = 'held', check_state = 'flagged' where id = f_pdf;
  r := dela_pb_sources(own, pb);
  perform t_ok(not (r->'sources'->0->>'available')::boolean and r->'sources'->0->>'id' is null and r->'sources'->0->>'name' = 'Visa matter intake checklist.pdf', 'a held file is not available: ' || r::text);
  update files set status = 'deleted', check_state = 'clear' where id = f_pdf;
  perform t_ok(not (dela_pb_sources(own, pb)->'sources'->0->>'available')::boolean, 'a deleted file is not available');
  update files set status = 'ready', check_state = 'clear' where id = f_pdf;
  perform t_ok((dela_pb_sources(own, pb)->'sources'->0->>'available')::boolean, 'and available again once ready');
  -- Files access: the picker's and the search's own-firm rule. The editor is a member of this firm's organisation, but
  -- their own files organisation is their own firm, so the card names the files and links none.
  r := dela_pb_sources(ed, pb);
  perform t_ok((r->>'ok')::boolean and not (r->>'files_access')::boolean and r->'sources'->0->>'id' is null and not (r->'sources'->0->>'available')::boolean
    and r->'sources'->0->>'name' = 'Visa matter intake checklist.pdf', 'an editor from another files organisation gets names only: ' || r::text);
  perform t_ok((dela_pb_sources(own, pb)->>'files_access')::boolean, 'the firm''s own member has files access');
  -- The purge of a never-saved draft takes its records with it
  insert into playbooks (org_id, title, request_id, created_by, area_key, area_method) values (org, 'Throwaway', 'ls-pb2', own, 'matter_management', 'manual') returning id into pb2;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pb2, 1, '{"title":"Throwaway"}', own);
  perform dela_pb_sources_add(own, 'attorney', pb2, 1, array[f_docx], 'req2');
  perform dela_pb_draft_purge(pb2);
  perform t_ok(not exists (select 1 from playbooks where id = pb2) and not exists (select 1 from playbook_sources where playbook_id = pb2), 'purged with its sources');

  -- ---------- Dela AI's area suggestion ----------
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Suggest A', 'ls-a', own) returning id into pa;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pa, 1, '{"title":"Suggest A"}', own);
  perform t_ok(dela_pb_area_suggest(vw, 'attorney', pa, 'billing', 'r', null)->>'reason' = 'not_allowed', 'a reader cannot');
  perform t_ok(dela_pb_area_suggest(ed, 'attorney', pa, 'astrology', 'r', null)->>'reason' = 'bad_area', 'unknown key');
  perform t_ok(dela_pb_area_suggest(ed, 'attorney', pa, 'risk_compliance', 'r', null)->>'reason' = 'area_not_enabled', 'key not enabled');
  r := dela_pb_area_suggest(ed, 'attorney', pa, 'matter_management', E'Opens a matter.\nSecond line', null);
  perform t_ok((r->>'ok')::boolean and r->>'area_key' = 'matter_management' and r->>'area_method' = 'ai' and r->>'area_reason' = 'Opens a matter. Second line', 'a clear suggestion: ' || r::text);
  perform t_ok((select count(*) from audit_log where action = 'playbook_area_suggested' and object_id = pa::text) = 1, 'audit line');
  r := dela_pb_area_of(vw, pa);
  perform t_ok(r->>'area_reason' = 'Opens a matter. Second line' and r->'area_options' = '[]'::jsonb, 'the reason shows');
  perform t_ok((dela_pb_area_suggest(ed, 'attorney', pa, 'billing', 'r2', null)->>'ok')::boolean, 'Dela AI may replace its own suggestion');
  select updated_at into t from playbooks where id = pa;
  perform dela_pb_area_set(ed, 'attorney', pa, 'client_intake', t);
  r := dela_pb_area_suggest(ed, 'attorney', pa, 'billing', 'late', null);
  perform t_ok(r->>'reason' = 'manual_kept' and r->>'area_key' = 'client_intake', 'a late suggestion never replaces a person''s choice');
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Suggest B', 'ls-b', own) returning id into pa2;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pa2, 1, '{"title":"Suggest B"}', own);
  r := dela_pb_area_suggest(ed, 'attorney', pa2, null, 'Could be either.', array['billing', 'astrology', 'risk_compliance', 'client_intake', 'firm_operations']);
  perform t_ok((r->>'ok')::boolean and r->>'area_key' is null and r->'area_options' = '["billing", "client_intake"]'::jsonb, 'unsure: two enabled options, no area: ' || r::text);
  perform t_ok(dela_pb_area_of(own, pa2)->'area_options' = '["billing", "client_intake"]'::jsonb, 'the options show while there is no area');
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Carried', 'ls-c', own) returning id into pc;
  perform dela_pb_area_set(ed, 'attorney', pc, 'billing', null, 'carried');
  perform t_ok(dela_pb_area_suggest(ed, 'attorney', pc, 'client_intake', 'r', null)->>'reason' = 'manual_kept', 'never replaces a carried area');
  insert into playbooks (org_id, title, request_id, created_by, area_key, area_method) values (org, 'Migrated', 'ls-m', own, 'billing', 'migrated') returning id into pm;
  perform t_ok(dela_pb_area_suggest(ed, 'attorney', pm, 'client_intake', 'r', null)->>'reason' = 'manual_kept', 'never replaces a migrated area');
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, area_key, area_method) values (org, 'Approved AI', 'ls-ap', own, 'approved', 1, 'billing', 'ai') returning id into pap;
  r := dela_pb_area_suggest(ed, 'attorney', pap, null, 'unsure', array['client_intake']);
  perform t_ok(r->>'area_key' = 'billing', 'an approved playbook keeps its area when Dela AI is unsure');

  -- ---------- A person's change right after Dela AI's answer ----------
  -- The page loaded (t0), Dela AI answered, then the person chose: the person's choice is saved, not refused as stale
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Race 1', 'ls-r1', own) returning id into pr;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pr, 1, '{"title":"Race 1"}', own);
  select updated_at into t0 from playbooks where id = pr;
  perform t_ok((dela_pb_area_suggest(ed, 'attorney', pr, 'billing', 'r', null)->>'ok')::boolean, 'Dela AI answers');
  r := dela_pb_area_set(ed, 'attorney', pr, 'client_intake', t0);
  perform t_ok((r->>'ok')::boolean and r->>'area_key' = 'client_intake' and r->>'area_method' = 'manual', 'a manual choice after Dela AI''s answer is saved: ' || r::text);
  perform t_ok(dela_pb_area_suggest(ed, 'attorney', pr, 'billing', 'late', null)->>'reason' = 'manual_kept', 'and Dela AI never replaces it');
  -- Two Dela AI answers in a row (the draft's, then the member's ask) since the page loaded
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Race 2', 'ls-r2', own) returning id into pr;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pr, 1, '{"title":"Race 2"}', own);
  select updated_at into t0 from playbooks where id = pr;
  perform dela_pb_area_suggest(ed, 'attorney', pr, 'billing', 'r', null);
  perform dela_pb_area_suggest(ed, 'attorney', pr, 'client_intake', 'r2', null);
  perform t_ok((dela_pb_area_set(ed, 'attorney', pr, 'matter_management', t0)->>'ok')::boolean, 'after two Dela AI answers in a row');
  -- Another change before Dela AI's answer: still stale
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Race 3', 'ls-r3', own) returning id into pr;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pr, 1, '{"title":"Race 3"}', own);
  select updated_at into t0 from playbooks where id = pr;
  update playbooks set title = 'Race 3 renamed', updated_at = clock_timestamp() where id = pr;
  perform dela_pb_area_suggest(ed, 'attorney', pr, 'billing', 'r', null);
  r := dela_pb_area_set(ed, 'attorney', pr, 'client_intake', t0);
  perform t_ok(r->>'reason' = 'stale' and r->>'area_key' = 'billing', 'a change by someone else before Dela AI''s answer keeps the stale check: ' || r::text);
  -- Another change after Dela AI's answer: still stale
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Race 4', 'ls-r4', own) returning id into pr;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pr, 1, '{"title":"Race 4"}', own);
  select updated_at into t0 from playbooks where id = pr;
  perform dela_pb_area_suggest(ed, 'attorney', pr, 'billing', 'r', null);
  update playbooks set title = 'Race 4 renamed', updated_at = clock_timestamp() where id = pr;
  perform t_ok(dela_pb_area_set(ed, 'attorney', pr, 'client_intake', t0)->>'reason' = 'stale', 'a change after Dela AI''s answer keeps the stale check');
  perform t_ok(dela_pb_area_set(ed, 'attorney', pr, 'client_intake', null)->>'reason' = 'stale', 'a manual change without the page''s time is stale');
  -- A person's own earlier choice, then Dela AI cannot answer, then a second person's change from an old page: stale
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Race 5', 'ls-r5', own) returning id into pr;
  insert into playbook_versions (playbook_id, version, body, created_by) values (pr, 1, '{"title":"Race 5"}', own);
  select updated_at into t0 from playbooks where id = pr;
  perform dela_pb_area_set(own, 'attorney', pr, 'billing', t0);
  perform t_ok(dela_pb_area_set(ed, 'attorney', pr, 'client_intake', t0)->>'reason' = 'stale', 'two people: the second is still told it changed');

  -- ---------- An agency's files (freelancer side) ----------
  -- Rolled back at its end (the exception block), so no agency is left for other suites
  begin
    update feature_switches set state = 'everyone' where key = 'agency_hiring';
    insert into people (bd_member_id, display_name) values (1091005, 'Ada Agency') returning id into ag;
    perform dela_ensure_side(ag, 'freelancer', 'fl_business', 'staff_grant');
    perform dela_ensure_side(ag, 'attorney', 'att_pro', 'staff_grant');
    org3 := dela_side_org(ag, 'freelancer');
    update organizations set kind = 'agency', name = 'Ada Agency LLC' where id = org3;
    f_ag := t_lsfile(org3, ag, 'Agency visa guide.docx', 'docx', 'ready', 'clear', 'matter_management', 'Agency text.');
    perform t_ok(dela_pb_file_texts(ag, array[f_ag]) is null, 'the old reading (attorney rule only) refuses an agency''s own file');
    perform t_ok(jsonb_array_length(dela_pb_file_texts_side(ag, 'freelancer', array[f_ag])) = 1, 'the agency owner reads it on the freelancer side');
    perform t_ok(dela_pb_file_texts_side(ag, 'attorney', array[f_ag]) is null, 'not on the attorney side');
    perform t_ok(dela_pb_file_texts_side(own, 'attorney', array[f_pdf]) is not null and dela_pb_file_texts_side(own, 'freelancer', array[f_pdf]) is null, 'an attorney''s file: attorney side only');
    perform t_ok(dela_pb_file_texts_side(other, 'attorney', array[f_pdf]) is null, 'another firm''s member reads nothing');
    perform t_ok(dela_lib_source_ok(ag, 'freelancer', org3, f_ag, 'matter_management'), 'the agency''s file may be a source on the freelancer side');
    -- A file the agency saved from a job is never read by Dela AI, on either side
    f_flag := t_lsfile(org3, ag, 'Agency job file.pdf', 'pdf', 'ready', 'clear', 'matter_management', 'Agency job text.', true, true);
    perform t_ok(dela_pb_file_texts_side(ag, 'freelancer', array[f_flag]) is null and dela_pb_file_texts_side(ag, 'attorney', array[f_flag]) is null, 'an agency''s job file: refused on both sides');
    raise exception using errcode = 'LS001', message = 'roll back the agency block';
  exception when sqlstate 'LS001' then null;
  end;
  perform t_ok(not exists (select 1 from organizations where name = 'Ada Agency LLC') and not exists (select 1 from people where bd_member_id = 1091005), 'the agency block left nothing behind');

  -- ---------- The side-aware reading: only Files-tab files, current, never saved from a job ----------
  perform t_ok(dela_pb_file_texts_side(own, 'attorney', array[f_job]) is null and dela_pb_file_texts_side(own, 'freelancer', array[f_job]) is null, 'a job file: refused on both sides');
  perform t_ok(dela_pb_file_texts(own, array[f_job]) is not null, '(the old reading, used only with the switch off, read it before 109b and still does)');
  perform t_ok(dela_pb_file_texts_side(own, 'attorney', array[f_pdf, f_job]) is null, 'one job file among others refuses the request');
  perform t_ok(dela_pb_file_texts_side(own, 'attorney', array[f_old]) is null, 'an older version of a file: refused');
  -- On the attorney side the new reading answers as the old one for every Files-tab file and every person: the owner, an
  -- editor and a reader who are members of the firm, and another firm's member
  foreach v_who in array array[own, ed, vw, other] loop
    perform t_ok(dela_pb_file_texts_side(v_who, 'attorney', x.fs) is not distinct from dela_pb_file_texts(v_who, x.fs), 'old and new agree for ' || v_who || ' on ' || array_to_string(x.fs, ','))
      from (values (array[f_pdf]), (array[f_docx]), (array[f_pdf, f_docx]), (array[f_held]), (array[f_chk]), (array[f_trash]), (array[f_other]), (array[f_pdf, f_other]), (array[f_notext])) x(fs);
  end loop;
  perform t_ok(dela_pb_file_texts(own, array[f_pdf]) is not null and dela_pb_file_texts(vw, array[f_pdf]) is not null and dela_pb_file_texts(other, array[f_pdf]) is null,
    'the comparison includes files that are read and files that are refused');
  perform t_ok((select state from feature_switches where key = 'agency_hiring') = v_hiring, 'agency_hiring as found');

  -- ---------- One Library search ----------
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version, area_key, area_method, doc_id, doc_type)
    values (org, 'Open a visa matter file', 'ls-s1', own, 'approved', 1, 1, 'matter_management', 'manual', 'MAT-901', 'sop') returning id into s1;
  insert into playbook_versions (playbook_id, version, body, created_by) values (s1, 1,
    '{"title":"Open a visa matter file","purpose":"Start every **visa** matter the same way","steps":[{"text":"Run the conflict check in Clio"}]}', own);
  insert into playbooks (org_id, title, request_id, created_by, status) values (org, 'Draft billing review', 'ls-s2', own, 'draft') returning id into s2;
  insert into playbook_versions (playbook_id, version, body, created_by) values (s2, 1, '{"title":"Draft billing review","purpose":"A zebra draft"}', own);
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version) values (org, 'Two versions', 'ls-s3', own, 'draft', 1, 2) returning id into s3;
  insert into playbook_versions (playbook_id, version, body, created_by) values (s3, 1, '{"title":"Two versions","purpose":"The alpha rule"}', own), (s3, 2, '{"title":"Two versions","purpose":"The omega rule"}', own);
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version) values (org, 'Binned', 'ls-s4', own, 'trash', 1) returning id into s4;
  insert into playbook_versions (playbook_id, version, body, created_by) values (s4, 1, '{"title":"Binned","purpose":"zebra binned"}', own);
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version) values (org, 'Archived one', 'ls-s5', own, 'archived', 1) returning id into s5;
  insert into playbook_versions (playbook_id, version, body, created_by) values (s5, 1, '{"title":"Archived one","purpose":"zebra archived"}', own);

  r := dela_lib_search(vw, 'attorney', org, 'zebra', false);
  perform t_ok((r->>'ok')::boolean and r->'playbooks' = '[]'::jsonb, 'a reader finds no drafts, archived or trash: ' || r::text);
  perform t_ok(dela_lib_search(vw, 'attorney', org, 'zebra', true)->'playbooks' = '[]'::jsonb, 'a reader cannot ask for drafts');
  r := dela_lib_search(ed, 'attorney', org, 'zebra', true);
  perform t_ok((select string_agg(e->>'title', '|' order by e->>'title') from jsonb_array_elements(r->'playbooks') e) = 'Archived one|Draft billing review', 'an editor with drafts: drafts and archived, no trash');
  perform t_ok(dela_lib_search(ed, 'attorney', org, 'zebra', false)->'playbooks' = '[]'::jsonb, 'an editor without the tick: approved only');
  r := dela_lib_search(own, 'attorney', org, 'zebra', true);
  perform t_ok(jsonb_array_length(r->'playbooks') = 3, 'the administrator also finds the trash');
  perform t_ok(jsonb_array_length(dela_lib_search(vw, 'attorney', org, 'alpha', false)->'playbooks') = 1 and dela_lib_search(vw, 'attorney', org, 'omega', false)->'playbooks' = '[]'::jsonb,
    'a reader searches the approved version only');
  perform t_ok(jsonb_array_length(dela_lib_search(ed, 'attorney', org, 'omega', true)->'playbooks') = 1, 'an editor with drafts finds the draft version');
  r := dela_lib_search(vw, 'attorney', org, 'visa', false);
  perform t_ok(r->'playbooks'->0->>'id' = s1::text and r->'playbooks'->0->>'where' = 'title', 'a title match');
  perform t_ok(dela_lib_search(vw, 'attorney', org, 'mat-901', false)->'playbooks'->0->>'where' = 'id', 'an ID match');
  perform t_ok(dela_lib_search(vw, 'attorney', org, 'management', false)->'playbooks'->0->>'where' = 'area', 'an area match');
  r := dela_lib_search(vw, 'attorney', org, 'conflict clio', false);
  perform t_ok(r->'playbooks'->0->>'where' = 'content' and r->'playbooks'->0->>'snippet' like '%conflict check in Clio%', 'a content match with a snippet: ' || r::text);
  perform t_ok(dela_lib_search(vw, 'attorney', org, 'conflict nowhere', false)->'playbooks' = '[]'::jsonb, 'every word must match');
  perform t_ok(position('*' in dela_lib_search(vw, 'attorney', org, 'every', false)->'playbooks'->0->>'snippet') = 0, 'no marks in a snippet');
  perform t_ok(dela_lib_search(other, 'attorney', org, 'visa', false)->>'reason' = 'not_found', 'another firm finds nothing');
  r := dela_lib_search(vw, 'attorney', org, 'v', false);
  perform t_ok((r->>'ok')::boolean and r->'playbooks' = '[]'::jsonb and r->'files' = '[]'::jsonb, 'one letter finds nothing');
  -- Files: the member's own firm only, never held, trashed or another firm's
  r := dela_lib_search(own, 'attorney', org, 'zebra', false);
  perform t_ok(jsonb_array_length(r->'files') = 1 and r->'files'->0->>'id' = f_txt::text and r->'files'->0->>'where' = 'content' and r->'files'->0->>'snippet' like '%zebra%',
    'a word inside a file finds it: ' || r::text);
  perform t_ok(dela_lib_search(own, 'attorney', org, 'done_list', false)->'files'->0->>'where' = 'name', 'a name match');
  perform t_ok((select string_agg(e->>'name', '|') from jsonb_array_elements(dela_lib_search(own, 'attorney', org, '_list', false)->'files') e) = '100% done_list.txt', '_ is literal in the search');
  perform t_ok((select string_agg(e->>'name', '|') from jsonb_array_elements(dela_lib_search(own, 'attorney', org, '100%', false)->'files') e) = '100% done_list.txt', '% is literal in the search');
  r := dela_lib_search(ed, 'attorney', org, 'zebra', true);
  perform t_ok(r->'files' = '[]'::jsonb and not (r->>'files_shown')::boolean, 'an editor from another files organisation gets no files');
  r := dela_lib_search(other, 'attorney', org2, 'zebra', false);
  perform t_ok(jsonb_array_length(r->'files') = 1 and r->'files'->0->>'id' = f_other::text, 'the other firm finds only its own file');
  -- Files that are ready but whose check is flagged or still pending, and a file saved from a job, are never found (the
  -- source picker's rule). The control file with the same word is.
  f_flag := t_lsfile(org, own, 'Flagged yakword.pdf', 'pdf', 'ready', 'flagged', null, 'yakword flagged text');
  f_pend := t_lsfile(org, own, 'Pending yakword.pdf', 'pdf', 'ready', 'pending', null, 'yakword pending text');
  f_jobw := t_lsfile(org, own, 'Job yakword.pdf', 'pdf', 'ready', 'clear', null, 'yakword job text', true, true);
  f_okw := t_lsfile(org, own, 'Plain yakword.pdf', 'pdf', 'ready', 'clear', null, 'yakword plain text');
  r := dela_lib_search(own, 'attorney', org, 'yakword', false);
  perform t_ok((select string_agg(e->>'id', ',') from jsonb_array_elements(r->'files') e) = f_okw::text, 'ready but flagged, ready but pending, and a job file are never found: ' || r::text);
  perform t_ok(dela_lib_search(own, 'attorney', org, 'flagged', false)->'files' = '[]'::jsonb and dela_lib_search(own, 'attorney', org, 'pending', false)->'files' = '[]'::jsonb
    and dela_lib_search(own, 'attorney', org, 'job text', false)->'files' = '[]'::jsonb, 'not by their text either');
  update files set status = 'deleted' where id in (f_flag, f_pend, f_jobw, f_okw);

  -- The playbooks searched are exactly the ones the Library list gives this person: for each person, every playbook with
  -- the word in its title, in every status, compared with the list's ids (search with drafts for editors; a reader also
  -- searches only approved, current ones)
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version) values (org, 'quokka approved', 'ls-q1', own, 'approved', 1, 1) returning id into q1;
  insert into playbooks (org_id, title, request_id, created_by, status, current_version) values (org, 'quokka draft', 'ls-q2', own, 'draft', 1) returning id into q2;
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version) values (org, 'quokka archived', 'ls-q3', own, 'archived', 1, 1) returning id into q3;
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version) values (org, 'quokka binned', 'ls-q4', own, 'trash', 1, 1) returning id into q4;
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version) values (org, 'quokka deleted', 'ls-q5', own, 'deleted', 1, 1) returning id into q5;
  insert into playbooks (org_id, title, request_id, created_by, status, approved_version, current_version) values (org, 'quokka in review', 'ls-q6', own, 'in_review', 1, 2) returning id into q6;
  insert into playbook_versions (playbook_id, version, body, created_by) select q, 1, '{"title":"quokka"}', own from unnest(array[q1, q2, q3, q4, q5, q6]) q;
  insert into playbook_versions (playbook_id, version, body, created_by) values (q6, 2, '{"title":"quokka v2"}', own);
  foreach v_who in array array[own, ed, vw] loop
    select string_agg(e->>'id', ',' order by e->>'id') into v_list from jsonb_array_elements(dela_pb_list(v_who, org)->'playbooks') e where e->>'title' like 'quokka%'
      and (dela_pb_rank(dela_pb_role(v_who, org)) >= 3 or (e->>'approved_version' is not null and e->>'status' not in ('archived', 'trash')));
    select string_agg(e->>'id', ',' order by e->>'id') into v_found from jsonb_array_elements(dela_lib_search(v_who, 'attorney', org, 'quokka', true)->'playbooks') e;
    perform t_ok(v_list is not distinct from v_found, 'search = the Library list for ' || dela_pb_role(v_who, org) || ': ' || coalesce(v_list, '-') || ' / ' || coalesce(v_found, '-'));
  end loop;
  perform t_ok(dela_pb_list(other, org)->>'reason' = 'not_found' and dela_lib_search(other, 'attorney', org, 'quokka', true)->>'reason' = 'not_found', 'a non-member: neither');
  -- The reader's list hides the trash and deleted playbooks: search never returns them
  r := dela_lib_search(vw, 'attorney', org, 'quokka', true);
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'playbooks') e where (e->>'id')::uuid in (q4, q5))
    and not exists (select 1 from jsonb_array_elements(dela_pb_list(vw, org)->'playbooks') e where (e->>'id')::uuid in (q4, q5)), 'a playbook the reader''s list hides is never found: ' || r::text);
  perform t_ok((select count(*) from jsonb_array_elements(dela_lib_search(own, 'attorney', org, 'quokka', true)->'playbooks') e where (e->>'id')::uuid = q4) = 1, 'the administrator finds the trash');
  -- The search reads the list itself: a playbook the list stops showing is gone from the search too (the list's rule is
  -- changed for a moment, inside a block that is rolled back)
  begin
    execute replace(pg_get_functiondef('dela_pb_list(uuid,uuid)'::regprocedure), 'p.status <> ''deleted''', 'p.status <> ''deleted'' and p.title <> ''quokka approved''');
    perform t_ok(not exists (select 1 from jsonb_array_elements(dela_pb_list(vw, org)->'playbooks') e where (e->>'id')::uuid = q1), '(the changed list hides it)');
    perform t_ok(not exists (select 1 from jsonb_array_elements(dela_lib_search(vw, 'attorney', org, 'quokka', true)->'playbooks') e where (e->>'id')::uuid = q1)
      and not exists (select 1 from jsonb_array_elements(dela_lib_search(own, 'attorney', org, 'quokka', true)->'playbooks') e where (e->>'id')::uuid = q1),
      'a playbook the Library list hides is never found by the search');
    raise exception using errcode = 'LS002', message = 'roll back the changed list';
  exception when sqlstate 'LS002' then null;
  end;
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_lib_search(vw, 'attorney', org, 'quokka', true)->'playbooks') e where (e->>'id')::uuid = q1), 'and the list is as it was');

  -- ---------- library.source_max 0: source files off in every function; library.source_suggestions 0 ----------
  select value into v_max from settings where key = 'library.source_max';
  select value into v_sugg from settings where key = 'library.source_suggestions';
  update settings set value = '0' where key = 'library.source_max';
  perform t_ok(dela_lib_source_max() = 0, 'read as it is');
  perform t_ok(dela_lib_sources(own, 'attorney', org, 'matter_management', '', '', null)->>'reason' = 'source_files_off', 'the picker says source files are off');
  perform t_ok(dela_lib_sources_check(own, 'attorney', org, array[f_docx], 'matter_management')->>'reason' = 'source_files_off', 'the check says the same');
  perform t_ok((dela_lib_sources_check(own, 'attorney', org, '{}', 'matter_management')->>'ok')::boolean, 'a request without files is fine');
  perform t_ok(dela_pb_sources_add(own, 'attorney', pb, 1, array[f_docx], 'req0')->>'reason' = 'source_files_off', 'nothing is recorded');
  update settings set value = v_max where key = 'library.source_max';
  update settings set value = '0' where key = 'library.source_suggestions';
  r := dela_lib_sources(own, 'attorney', org, 'matter_management', '', 'visa', null);
  perform t_ok((r->>'ok')::boolean and r->'files' = '[]'::jsonb and (r->>'total')::int >= 1 and (r->>'more')::boolean and (r->>'pages')::int = 0, 'no suggestions: ' || r::text);
  perform t_ok(jsonb_array_length(dela_lib_sources(own, 'attorney', org, 'matter_management', '', '', 1)->'files') = least((r->>'total')::int, dela_int_setting('library.source_page', 10)), '"Find more in this area" still lists them');
  update settings set value = v_sugg where key = 'library.source_suggestions';

  -- ---------- "Ask Dela AI to suggest an area": counted and recorded in one locked step ----------
  select value into v_cap from settings where key = 'library.area_suggest_daily';
  update settings set value = '2' where key = 'library.area_suggest_daily';
  a1 := dela_lib_area_ask_start(ed, 'attorney', 'ask-1');
  perform t_ok((a1->>'ok')::boolean and not (a1->>'again')::boolean and a1->>'state' = 'started', 'the first ask is recorded as started: ' || a1::text);
  a2 := dela_lib_area_ask_start(ed, 'attorney', 'ask-1');
  perform t_ok((a2->>'again')::boolean and a2->>'id' = a1->>'id', 'the same request again is the same ask');
  perform t_ok((dela_lib_area_ask_start(ed, 'attorney', 'ask-2')->>'ok')::boolean, 'a second ask');
  perform t_ok(dela_lib_area_ask_start(ed, 'attorney', 'ask-3')->>'reason' = 'area_suggest_limit', 'a started ask counts: the third is refused before Dela AI is asked');
  perform t_ok((select count(*) from area_asks where person_id = ed) = 2, 'two rows');
  -- The end call and the state check are separate statements: a statement does not see its own function's update.
  a2 := dela_lib_area_ask_end((a1->>'id')::uuid, true);
  perform t_ok((a2->>'ok')::boolean and (select state from area_asks where id = (a1->>'id')::uuid) = 'done', 'marked done');
  a2 := dela_lib_area_ask_end((a1->>'id')::uuid, false);
  perform t_ok(not (a2->>'ok')::boolean and (select state from area_asks where id = (a1->>'id')::uuid) = 'done', 'once only');
  perform t_ok(dela_lib_area_ask_start(ed, 'attorney', 'ask-1')->>'state' = 'done', 'the same request after it is done');
  perform t_ok(dela_lib_area_ask_start(ed, 'attorney', '')->>'reason' = 'bad_request', 'a request needs its id');
  ok := false;
  begin delete from area_asks where id = (a1->>'id')::uuid; exception when others then ok := true; end;
  perform t_ok(ok, 'asks are never deleted');
  ok := false;
  begin update area_asks set state = 'started' where id = (a1->>'id')::uuid; exception when others then ok := true; end;
  perform t_ok(ok, 'a finished ask never changes');
  update settings set value = v_cap where key = 'library.area_suggest_daily';

  -- These test playbooks are not older-format playbooks for the conversion job other tests run (documents_test.ts
  -- looks for its own playbook among the 30 most recently converted)
  update playbooks set doc_type = 'sop' where org_id in (org, org2) and doc_type is null;

  -- Leave the switches as they were found
  update feature_switches set state = v_src where key = 'library_sources';
  update feature_switches set state = v_areas where key = 'library_areas';
  update feature_switches set state = v_lib where key = 'playbook_library';
end $$;
drop function t_lsfile(uuid, uuid, text, text, text, text, text, text, boolean, boolean, uuid, int);
select 'library sources tests passed' as result;
