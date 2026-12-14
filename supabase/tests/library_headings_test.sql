-- Step 127 tests: headings in the Library (make, rename, steps in order, move between headings, take out, remove,
-- the order of headings, who may do it, double clicks and stale pages). Run with tools/dbtest.sh.
-- Everything runs inside a block that is rolled back at the end, so the switch and the data are as they were found.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare
  own uuid; ed uuid; vw uuid; other uuid; org uuid; org2 uuid; r jsonb; h1 uuid; h2 uuid; t1 timestamptz; t2 timestamptz;
  p1 uuid; p2 uuid; p3 uuid; p4 uuid; p5 uuid; fl uuid; org4 uuid; v_body text; v_ver int; px uuid; pdel uuid; ag uuid; org3 uuid; n int;
begin
  begin
    perform t_ok((select state from feature_switches where key = 'library_headings') = 'off', 'the switch starts off');
    -- Step 127 as it is with step 131's playbook_container off (one heading per document), whatever the switch was
    -- (AI review of step 131); the block is rolled back at the end, so the switch is as it was found
    update feature_switches set state = 'off' where key = 'playbook_container';
    perform t_ok((dela_setting('library.heading_max_steps') #>> '{}')::int = 50, 'the most steps under a heading is a setting');

    insert into people (bd_member_id, display_name) values (1120901, 'Hana Admin') returning id into own;
    insert into people (bd_member_id, display_name) values (1120902, 'Hugo Editor') returning id into ed;
    insert into people (bd_member_id, display_name) values (1120903, 'Hedy Viewer') returning id into vw;
    insert into people (bd_member_id, display_name) values (1120904, 'Hal Other') returning id into other;
    perform dela_ensure_side(own, 'attorney', 'att_free', 'staff_grant');
    perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
    perform dela_ensure_side(vw, 'attorney', 'att_pro', 'staff_grant');
    perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
    org := dela_side_org(own, 'attorney');
    org2 := dela_side_org(other, 'attorney');
    insert into org_members (org_id, person_id, member_role) values (org, ed, 'member'), (org, vw, 'member') on conflict do nothing;
    insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own), (org, vw, 'viewer', own);

    insert into playbooks (org_id, title, request_id, created_by, area_key) values (org, 'New client intake', 'lh-1', own, 'client_intake') returning id into p1;
    insert into playbooks (org_id, title, request_id, created_by, area_key) values (org, 'Conflict check', 'lh-2', own, 'client_intake') returning id into p2;
    insert into playbooks (org_id, title, request_id, created_by, area_key) values (org, 'Open a matter', 'lh-3', own, 'matter_management') returning id into p3;
    insert into playbooks (org_id, title, request_id, created_by, area_key) values (org, 'Engagement letter policy', 'lh-4', own, 'client_intake') returning id into p4;
    insert into playbooks (org_id, title, request_id, created_by, status) values (org, 'Deleted one', 'lh-del', own, 'deleted') returning id into pdel;
    insert into playbooks (org_id, title, request_id, created_by) values (org2, 'Other firm', 'lh-x', other) returning id into px;

    -- ---------- Switch off: nothing can be made ----------
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, null, 'Intake', '', 'client_intake', null, 'rq-0')->>'reason' = 'headings_off', 'switch off: no heading can be made');
    update feature_switches set state = 'everyone' where key in ('library_headings', 'library_areas');

    -- ---------- Who may make one ----------
    perform t_ok(dela_lib_heading_save(vw, 'attorney', org, null, 'Intake', '', null, null, 'rq-v')->>'reason' = 'not_allowed', 'a reader cannot make a heading');
    perform t_ok(dela_lib_heading_save(other, 'attorney', org, null, 'Intake', '', null, null, 'rq-o')->>'reason' = 'not_found', 'another firm cannot');
    perform t_ok(dela_lib_heading_save(own, 'freelancer', org, null, 'Intake', '', null, null, 'rq-s')->>'reason' = 'not_found', 'not from the other side');
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, null, '   ', '', null, null, 'rq-e')->>'reason' = 'title_needed', 'a heading needs a name');
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, null, repeat('x', 81), '', null, null, 'rq-l')->>'reason' = 'title_too_long', 'a name of at most 80 characters');
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, null, 'Intake', repeat('x', 281), null, null, 'rq-d')->>'reason' = 'description_too_long', 'a description of at most 280 characters');
    -- Every area starts on (step 113), so the firm turns Marketing off first
    insert into library_org_areas (org_id, area_key, enabled, retired_at) values (org, 'marketing', false, now());
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, null, 'Intake', '', 'marketing', null, 'rq-a')->>'reason' = 'area_not_enabled', 'an area the firm has turned off is refused');

    -- An editor on a Free plan firm's Library makes one (every attorney plan has headings)
    r := dela_lib_heading_save(ed, 'attorney', org, null, '  New client intake ', 'Run these in order', 'client_intake', null, 'rq-1');
    perform t_ok((r->>'ok')::boolean and (r->>'changed')::boolean, 'an editor makes a heading');
    h1 := (r->>'id')::uuid;
    perform t_ok((select title from library_headings where id = h1) = 'New client intake', 'the name is trimmed');
    r := dela_lib_heading_save(ed, 'attorney', org, null, 'New client intake', 'Run these in order', 'client_intake', null, 'rq-1');
    perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean and (r->>'id')::uuid = h1, 'a double click makes it once');
    perform t_ok((select count(*) from library_headings where org_id = org) = 1, 'one heading');
    perform t_ok((select count(*) from audit_log where action = 'library_heading_created' and object_id = h1::text) = 1, 'one audit line');

    -- ---------- Steps in order ----------
    t1 := (select updated_at from library_headings where id = h1);
    perform t_ok(dela_lib_heading_items_set(vw, 'attorney', org, h1, array[p1, p2], t1)->>'reason' = 'not_allowed', 'a reader cannot add steps');
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, px], t1)->>'reason' = 'not_found', 'another firm''s playbook cannot be a step');
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, pdel], t1)->>'reason' = 'not_found', 'a deleted playbook cannot be a step');
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p1], t1)->>'reason' = 'bad_request', 'the same playbook twice is refused');
    r := dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p1, p2, p3], t1);
    perform t_ok((r->>'changed')::boolean, 'three steps added');
    perform t_ok((select string_agg(playbook_id::text, ',' order by position) from library_heading_items where heading_id = h1) = p1 || ',' || p2 || ',' || p3, 'in the order given');
    perform t_ok((r->'headings'->0->'items') = jsonb_build_array(p1, p2, p3), 'the list comes back with the steps in order');
    perform t_ok(not exists (select 1 from playbook_versions where playbook_id in (p1, p2, p3)) and (select area_key from playbooks where id = p3) = 'matter_management',
      'grouping makes no version and changes no area');
    -- A stale page (the time before the change) is refused, and the saved list comes back
    r := dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p3, p2, p1], t1);
    perform t_ok(r->>'reason' = 'stale' and r->'headings'->0->'items' = jsonb_build_array(p1, p2, p3), 'a change from an older page is refused');
    t1 := (select updated_at from library_headings where id = h1);
    -- The same list again (a double drop) changes nothing
    r := dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p1, p2, p3], t1);
    perform t_ok((r->>'ok')::boolean and not (r->>'changed')::boolean, 'the same order again saves nothing');
    -- Move up: step 2 becomes step 1
    r := dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p2, p1, p3], t1);
    perform t_ok((r->>'changed')::boolean and r->'headings'->0->'items' = jsonb_build_array(p2, p1, p3), 'moved up');

    -- ---------- A second heading takes a playbook from the first ----------
    r := dela_lib_heading_save(own, 'attorney', org, null, 'Matter opening', '', 'matter_management', null, 'rq-2');
    h2 := (r->>'id')::uuid;
    perform t_ok((select sort from library_headings where id = h2) = 1, 'a new heading goes last');
    t1 := (select updated_at from library_headings where id = h1);
    t2 := (select updated_at from library_headings where id = h2);
    r := dela_lib_heading_items_set(own, 'attorney', org, h2, array[p3, p4], t2);
    perform t_ok((r->>'changed')::boolean, 'steps added to the second heading');
    perform t_ok((select heading_id from library_heading_items where playbook_id = p3) = h2, 'a playbook sits under one heading at a time');
    perform t_ok((select count(*) from library_heading_items where heading_id = h1) = 2, 'it left the first heading');
    perform t_ok((select string_agg(position::text, ',' order by position) from library_heading_items where heading_id = h1) = '1,2', 'the first heading''s steps are numbered again');
    perform t_ok((select updated_at from library_headings where id = h1) > t1, 'the first heading changed too, so an older page of it is refused');
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h1, array[p2, p1, p3], t1)->>'reason' = 'stale', 'an older page cannot pull it back by mistake');

    -- ---------- Take out ----------
    r := dela_lib_heading_take_out(ed, 'attorney', org, array[p2, p4, pdel]);
    perform t_ok((r->>'taken_out')::int = 2, 'two taken out (a playbook under no heading is left alone)');
    perform t_ok((select string_agg(position::text || ':' || playbook_id::text, ',' order by position) from library_heading_items where heading_id = h1) = '1:' || p1, 'the steps are numbered again from 1');
    perform t_ok(dela_lib_heading_take_out(vw, 'attorney', org, array[p1])->>'reason' = 'not_allowed', 'a reader cannot take a step out');
    perform t_ok(exists (select 1 from playbooks where id = p2 and status <> 'deleted'), 'a taken out playbook is still in the Library');

    -- ---------- Rename ----------
    t1 := (select updated_at from library_headings where id = h1);
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, h1, 'Intake', '', null, t1 - interval '1 second', null)->>'reason' = 'stale', 'a rename from an older page is refused');
    r := dela_lib_heading_save(own, 'attorney', org, h1, 'Intake, step by step', 'Do these in order', null, t1, null);
    perform t_ok((r->>'changed')::boolean and (select title from library_headings where id = h1) = 'Intake, step by step', 'renamed');
    perform t_ok(dela_lib_heading_save(other, 'attorney', org2, h1, 'Mine now', '', null, t1, null)->>'reason' = 'not_found', 'another firm cannot rename it');

    -- ---------- The order of headings ----------
    perform t_ok(dela_lib_heading_order(own, 'attorney', org, array[h2, h1, h2])->>'reason' = 'bad_request', 'the same heading twice is refused');
    t1 := (select updated_at from library_headings where id = h1);
    r := dela_lib_heading_order(own, 'attorney', org, array[h2, h1]);
    perform t_ok((r->>'changed')::boolean and (r->'headings'->0->>'id')::uuid = h2, 'Matter opening first now');
    perform t_ok((select updated_at from library_headings where id = h1) = t1, 'moving headings does not refuse an open change to one of them');
    perform t_ok((select string_agg(sort::text, ',' order by sort) from library_headings where org_id = org and removed_at is null) = '0,1', 'the headings are numbered without gaps');
    perform t_ok(not (dela_lib_heading_order(own, 'attorney', org, array[h2, h1])->>'changed')::boolean, 'the same order again saves nothing');
    perform t_ok(dela_lib_heading_order(other, 'attorney', org2, array[h1])->>'reason' = 'not_found', 'another firm''s heading cannot be ordered');

    -- ---------- What a reader sees ----------
    r := dela_lib_headings(vw, 'attorney', org);
    perform t_ok(jsonb_array_length(r) = 2, 'a reader sees the headings');
    perform t_ok(dela_lib_headings(other, 'attorney', org) = '[]'::jsonb, 'another firm sees nothing');
    perform t_ok(dela_lib_headings(own, 'freelancer', org) = '[]'::jsonb, 'nothing from the other side');
    -- A playbook moved to the trash shows under its heading for the administrator only, a deleted one for nobody
    update playbooks set status = 'trash' where id = p3;
    perform t_ok((select jsonb_array_length(e->'items') from jsonb_array_elements(dela_lib_headings(vw, 'attorney', org)) e where (e->>'id')::uuid = h2) = 0, 'a reader does not see a trashed step');
    perform t_ok((select jsonb_array_length(e->'items') from jsonb_array_elements(dela_lib_headings(own, 'attorney', org)) e where (e->>'id')::uuid = h2) = 1, 'the administrator does');
    -- An editor's save of what they see keeps the trashed step, so it is still there when the playbook is restored (review 2026-12-14)
    t2 := (select updated_at from library_headings where id = h2);
    perform t_ok(not (dela_lib_heading_items_set(ed, 'attorney', org, h2, '{}'::uuid[], t2)->>'changed')::boolean, 'an editor''s save keeps the trashed step');
    perform t_ok(exists (select 1 from library_heading_items where heading_id = h2 and playbook_id = p3), 'it is still under its heading');
    -- "Take out of heading" leaves a trashed step for anyone below administrator (AI review 2026-12-14)
    perform t_ok((dela_lib_heading_take_out(ed, 'attorney', org, array[p3])->>'taken_out')::int = 0, 'an editor cannot take a trashed step out');
    perform t_ok(exists (select 1 from library_heading_items where heading_id = h2 and playbook_id = p3), 'the trashed step stays under its heading');
    perform t_ok(dela_lib_heading_items_set(ed, 'attorney', org, h1, array[p1, p3], (select updated_at from library_headings where id = h1))->>'reason' = 'not_found', 'an editor cannot place a playbook from the Trash');
    update playbooks set status = 'draft' where id = p3;

    -- ---------- Limit ----------
    update settings set value = '1' where key = 'library.heading_max_steps';
    t1 := (select updated_at from library_headings where id = h1);
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p2], t1)->>'reason' = 'too_many_steps', 'more steps than the setting allows is refused');
    update settings set value = '50' where key = 'library.heading_max_steps';
    -- Without the setting nothing is saved (no number in code)
    delete from settings where key = 'library.heading_max_steps';
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p2], (select updated_at from library_headings where id = h1))->>'reason' = 'settings_missing', 'with the setting missing nothing is saved');
    insert into settings (key, value, label, section, unit, status, source, note) values ('library.heading_max_steps', '50', 'Most documents under one Library heading', 'Library', 'documents', 'O', 'test', '');

    -- ---------- A draft under a heading can still be deleted for good (review 2026-12-14) ----------
    insert into playbooks (org_id, title, request_id, created_by, area_key) values (org, 'Short draft', 'lh-5', own, 'client_intake') returning id into p5;
    perform t_ok((dela_lib_heading_items_set(own, 'attorney', org, h1, array[p1, p5], (select updated_at from library_headings where id = h1))->>'changed')::boolean, 'a draft goes under a heading');
    perform dela_pb_draft_purge(p5);
    perform t_ok(not exists (select 1 from playbooks where id = p5), 'the draft is deleted for good');
    perform t_ok(not exists (select 1 from library_heading_items where playbook_id = p5), 'and it left its heading');

    -- ---------- Remove a heading ----------
    t2 := (select updated_at from library_headings where id = h2);
    perform t_ok(dela_lib_heading_remove(vw, 'attorney', org, h2, t2)->>'reason' = 'not_allowed', 'a reader cannot remove a heading');
    perform t_ok(dela_lib_heading_remove(own, 'attorney', org, h2, t2 - interval '1 second')->>'reason' = 'stale', 'removing from an older page is refused');
    r := dela_lib_heading_remove(ed, 'attorney', org, h2, t2);
    perform t_ok((r->>'changed')::boolean and jsonb_array_length(r->'headings') = 1, 'removed');
    perform t_ok(not exists (select 1 from library_heading_items where heading_id = h2), 'its playbooks are no longer under it');
    perform t_ok((select jsonb_array_length(detail->'order') from audit_log where action = 'library_heading_removed' and object_id = h2::text order by at desc limit 1) >= 1, 'the log keeps the removed steps in order');
    perform t_ok((select count(*) from playbooks where id in (p3, p4) and status <> 'deleted') = 2, 'and nothing was deleted');
    perform t_ok(not (dela_lib_heading_remove(ed, 'attorney', org, h2, t2)->>'changed')::boolean, 'a second click changes nothing');
    perform t_ok(dela_lib_heading_items_set(own, 'attorney', org, h2, array[p3], t2)->>'reason' = 'not_found', 'a removed heading takes no steps');

    -- ---------- An agency's Library, from the freelancer side ----------
    update feature_switches set state = 'everyone' where key = 'agency_hiring';
    insert into people (bd_member_id, display_name) values (1120905, 'Hira Agency') returning id into ag;
    perform dela_ensure_side(ag, 'freelancer', 'fl_business', 'staff_grant');
    insert into organizations (kind, name, owner_person_id) values ('agency', 'Hira Agency LLC', ag) returning id into org3;
    r := dela_lib_heading_save(ag, 'freelancer', org3, null, 'Onboarding', '', null, null, 'rq-ag'); perform t_ok((r->>'ok')::boolean, 'an agency owner makes a heading in the agency''s Library');
    perform t_ok(dela_lib_heading_save(ag, 'attorney', org3, null, 'Onboarding', '', null, null, 'rq-ag2')->>'reason' = 'not_found', 'not from the attorney side');

    -- A freelancer's own Library has no headings
    insert into people (bd_member_id, display_name) values (1120906, 'Hank Freelancer') returning id into fl;
    perform dela_ensure_side(fl, 'freelancer', 'fl_pro', 'staff_grant');
    org4 := dela_side_org(fl, 'freelancer');
    perform t_ok(dela_lib_heading_save(fl, 'freelancer', org4, null, 'My steps', '', null, null, 'rq-fl')->>'reason' = 'not_found', 'a freelancer''s own Library is refused');
    perform t_ok(dela_lib_headings(fl, 'freelancer', org4) = '[]'::jsonb, 'and shows no headings');

    -- With the new Library off, nothing about headings can be changed either
    update feature_switches set state = 'off' where key = 'library_areas';
    perform t_ok(dela_lib_heading_save(own, 'attorney', org, null, 'Later', '', null, null, 'rq-off2')->>'reason' = 'headings_off', 'headings need the new Library');
    update feature_switches set state = 'everyone' where key = 'library_areas';

    -- The guide update the site runs: on the old wording it adds the link once, and a second run changes nothing
    select body, version into v_body, v_ver from help_articles where slug = 'find-your-way-around-the-library';
    update help_articles set body = replace(replace(body, E'\n- When a process takes several playbooks, editors can put them under one heading, numbered in order. See [Group playbooks under a heading](help:group-playbooks-under-a-heading).', ''),
      E'\n- [Group playbooks under a heading](help:group-playbooks-under-a-heading)', '') where slug = 'find-your-way-around-the-library';
    perform t_ok(dela_help_127_library_link(), 'the guide gets the link on its old wording');
    perform t_ok((select body = v_body and version = v_ver + 1 from help_articles where slug = 'find-your-way-around-the-library'), 'the guide then reads exactly as the article file, one version later');
    perform t_ok(not dela_help_127_library_link(), 'a second run changes nothing');

    raise exception using errcode = 'LH001', message = 'roll back';
  exception when sqlstate 'LH001' then null;
  end;
  perform t_ok((select state from feature_switches where key = 'library_headings') = 'off', 'the switch is as it was found');
  perform t_ok(not exists (select 1 from people where bd_member_id between 1120901 and 1120906), 'nothing left behind');
end $$;
select 'library headings tests passed' as result;
