-- The Tech catalog follows a Google Sheet (migration 0201, brief docs/briefs/catalog-sheet.md): a read uses the same
-- preview and confirm as an upload, an unchanged sheet makes no version, more removals than the setting wait for the
-- Team, a problem is told once, and members' tools outside the catalog become suggestions without any member's name.
-- Runs in a transaction that is rolled back. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare owner uuid; staff uuid; growth uuid; att uuid; att2 uuid; org uuid; org2 uuid; r jsonb; v1 uuid; v_wait uuid; threw boolean; n int; rows6 jsonb; rows5 jsonb; rows1 jsonb; s record;
begin
  perform t_ok(dela_int_setting('catalog.sheet_sync_minutes', 0) = 60 and dela_int_setting('catalog.sheet_max_removals', 0) = 3 and dela_setting_text('catalog.sheet_csv_url', 'x') = ''
    and dela_setting_text('catalog.sheet_script_url', 'x') = '' and dela_int_setting('catalog.sheet_max_kb', 0) = 1024 and dela_int_setting('catalog.suggest_batch', 0) = 50, 'the numbers and links are settings, empty links by default');
  -- Start from no catalog
  update tech_catalog_versions set state = 'replaced' where state = 'active';
  insert into people (bd_member_id, display_name, email) values (9871, 'Ona Owner', 'ona0200@login.invalid') returning id into owner;
  insert into people (bd_member_id, display_name, email) values (9872, 'Sam Support', 'sam0200@login.invalid') returning id into staff;
  insert into people (bd_member_id, display_name, email) values (9873, 'Gus Growth', 'gus0200@login.invalid') returning id into growth;
  insert into people (bd_member_id, display_name, email) values (9874, 'Avery Secretname', 'avery0200@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9875, 'Blair Hiddenname', 'blair0200@login.invalid') returning id into att2;
  insert into staff_roles (person_id, role) values (owner, 'owner'), (staff, 'support'), (growth, 'growth');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(att2, 'attorney', 'att_plus', 'staff_grant');
  org := dela_side_org(att, 'attorney'); org2 := dela_side_org(att2, 'attorney');

  -- Nothing is queued without a link
  perform dela_maybe_queue_catalog_sheet();
  perform t_ok(not exists (select 1 from jobs where kind = 'catalog_sheet_sync'), 'no link: no hourly read');

  -- Only the owner saves the link
  threw := false; begin perform dela_catalog_sheet_save(staff, 'catalog.sheet_csv_url', 'https://docs.google.com/spreadsheets/d/e/X/pub?output=csv'); exception when others then threw := true; end;
  perform t_ok(threw, 'support cannot save the link');
  perform t_ok(dela_catalog_sheet_save(owner, 'environment', 'live')->>'reason' = 'bad_request', 'only the two sheet settings');
  perform t_ok((dela_catalog_sheet_save(owner, 'catalog.sheet_csv_url', 'https://docs.google.com/spreadsheets/d/e/X/pub?output=csv')->>'ok')::boolean, 'the owner saves it');
  perform t_ok(dela_setting_text('catalog.sheet_csv_url', '') like 'https://docs.google.com/%' and exists (select 1 from settings_history where key = 'catalog.sheet_csv_url'), 'saved as a setting, with its history');
  perform t_ok((select saved_by = owner from catalog_sheet_state), 'the versions a read makes are in the owner''s name');
  perform dela_maybe_queue_catalog_sheet(); perform dela_maybe_queue_catalog_sheet();
  perform t_ok((select count(*) from jobs where kind = 'catalog_sheet_sync') = 1, 'one read per period, however often the worker asks');

  -- A first read: the first catalog
  select jsonb_agg(jsonb_build_object('tool_id', id, 'name', nm, 'vendor', vd, 'website', web, 'category', cat, 'status', 'active', 'lawfecta_partner', false, 'firm_sizes', '["Solo"]'::jsonb)) into rows6
  from (values ('clio-manage', 'Clio Manage', 'Clio', 'https://www.clio.com', 'Practice management'), ('mycase', 'MyCase', 'AffiniPay', 'https://www.mycase.com', 'Practice management'),
    ('lawpay', 'LawPay', 'AffiniPay', 'https://www.lawpay.com', 'Payments'), ('docusign', 'DocuSign', 'DocuSign', 'https://www.docusign.com', 'E-signature'),
    ('zoom', 'Zoom', 'Zoom', 'https://zoom.us', 'Video meetings'), ('ruby', 'Ruby', 'Ruby', 'https://www.ruby.com', 'Virtual receptionist')) t(id, nm, vd, web, cat);
  r := dela_catalog_sheet_apply(null, 'sha-1', rows6);
  perform t_ok(r->>'outcome' = 'updated' and (r->'detail'->>'first')::boolean and (r->'detail'->>'rows')::int = 6, 'the job reads the first catalog: ' || r::text);
  select id into v1 from tech_catalog_versions where state = 'active';
  perform t_ok((select file_name = 'Google Sheet' and uploaded_by = owner and confirmed_by = owner from tech_catalog_versions where id = v1), 'a version named Google Sheet');
  perform t_ok(exists (select 1 from audit_log where action = 'catalog_sheet_read' and actor_type = 'system') and exists (select 1 from audit_log where action = 'catalog_replaced' and object_id = v1::text), 'with its audit lines');

  -- The same sheet again: no new version
  select count(*) into n from tech_catalog_versions;
  r := dela_catalog_sheet_apply(null, 'sha-1', rows6);
  perform t_ok(r->>'outcome' = 'no_change' and (select count(*) from tech_catalog_versions) = n, 'an unchanged sheet makes no version');
  -- Same tools, other bytes (a blank line): no change, and the preview is not kept
  r := dela_catalog_sheet_apply(null, 'sha-1b', rows6);
  perform t_ok(r->>'outcome' = 'no_change' and not exists (select 1 from tech_catalog_versions where state = 'preview'), 'same tools: no change, no preview left');

  -- One partner label and a new category
  rows5 := jsonb_set(rows6, '{0,lawfecta_partner}', 'true') || jsonb_build_array(jsonb_build_object('tool_id', 'tyler', 'name', 'Tyler eFile', 'vendor', 'Tyler', 'website', 'https://www.tylertech.com', 'category', 'E-filing', 'status', 'active', 'lawfecta_partner', false, 'firm_sizes', '["Solo"]'::jsonb));
  r := dela_catalog_sheet_apply(staff, 'sha-2', rows5);
  perform t_ok(r->>'outcome' = 'updated' and r->'detail'->'changed_tools' = '[{"name": "Clio Manage", "fields": {"lawfecta_partner": true}}]'::jsonb, 'Read now: the change with its new value: ' || (r->'detail')::text);
  perform t_ok(r->'detail'->'new_categories' = '["E-filing"]'::jsonb and r->'detail'->'added_names' = '["Tyler eFile"]'::jsonb, 'a new category is accepted and named');
  perform t_ok((select partner from tech_catalog_tools t join tech_catalog_versions v on v.id = t.version_id where v.state = 'active' and t.tool_id = 'clio-manage'), 'Clio is a partner now');
  threw := false; begin perform dela_catalog_sheet_apply(growth, 'sha-2', rows5); exception when others then threw := true; end;
  perform t_ok(threw, 'only the owner and support read the sheet now');

  -- Five tools gone at once: waits
  rows1 := jsonb_build_array(rows5->0, rows5->6);
  r := dela_catalog_sheet_apply(null, 'sha-3', rows1);
  perform t_ok(r->>'outcome' = 'waiting' and (r->>'notify')::boolean and (r->'detail'->>'removed')::int = 5, 'more removals than the setting wait: ' || r::text);
  v_wait := (r->'detail'->>'version_id')::uuid;
  perform t_ok((select count(*) from tech_catalog_tools t join tech_catalog_versions v on v.id = t.version_id where v.state = 'active') = 7, 'the catalog in use is unchanged');
  r := dela_catalog_sheet_apply(null, 'sha-3', rows1);
  perform t_ok(r->>'outcome' = 'waiting' and not (r->>'notify')::boolean and (r->'detail'->>'version_id')::uuid = v_wait, 'the next hourly read waits on the same version, without a second notice');
  perform t_ok(dela_catalog_sheet_cancel(staff, gen_random_uuid())->>'reason' = 'not_waiting', 'only the waiting read can be cancelled');
  perform t_ok((dela_catalog_sheet_cancel(staff, v_wait)->>'ok')::boolean, 'Cancel');
  perform t_ok((select state = 'discarded' from tech_catalog_versions where id = v_wait), 'the waiting version is set aside');
  r := dela_catalog_sheet_apply(null, 'sha-3', rows1);
  perform t_ok(r->>'outcome' = 'cancelled' and not exists (select 1 from tech_catalog_versions where state = 'preview'), 'a cancelled sheet stays cancelled until it changes');
  r := dela_catalog_sheet_apply(null, 'sha-3x', rows1 || jsonb_build_array(rows5->1));
  v_wait := (r->'detail'->>'version_id')::uuid;
  perform t_ok(r->>'outcome' = 'waiting' and (r->>'notify')::boolean, 'a changed sheet waits again');
  perform t_ok((dela_catalog_sheet_confirm(staff, v_wait)->>'ok')::boolean, 'Confirm and replace the catalog');
  perform t_ok((select state = 'active' and confirmed_by = staff from tech_catalog_versions where id = v_wait), 'the waiting version is in use, confirmed by the Team member');
  perform t_ok((dela_catalog_sheet_confirm(staff, v_wait)->>'duplicate')::boolean, 'confirming twice is safe');
  perform t_ok(exists (select 1 from audit_log where action = 'catalog_sheet_confirmed'), 'audit line');

  -- A problem is told once until it changes
  r := dela_catalog_sheet_fail(null, 'problems', '{"problems":[{"row":5,"column":"lawfecta_partner","problem":"Use Yes or No."}]}', 'problems:a');
  perform t_ok((r->>'notify')::boolean, 'the first time: notify');
  perform t_ok(not (dela_catalog_sheet_fail(null, 'problems', '{}', 'problems:a')->>'notify')::boolean, 'the same problem an hour later: no second notice');
  perform t_ok((dela_catalog_sheet_fail(null, 'unreachable', '{"reason":"timeout"}', 'fetch:timeout')->>'notify')::boolean, 'another problem: notify');
  perform dela_catalog_sheet_notice('fetch:timeout', 'The Tech catalog sheet was not read', 'Google did not answer.');
  perform dela_catalog_sheet_notice('fetch:timeout', 'The Tech catalog sheet was not read', 'Google did not answer.');
  perform t_ok((select count(*) from notifications where person_id = staff and kind = 'catalog_sheet' and channel = 'in_app') = 1
    and not exists (select 1 from notifications where person_id = growth and kind = 'catalog_sheet'), 'one notice to the owner and support, not to growth');

  -- Export: the tools in use
  perform t_ok(jsonb_array_length(dela_catalog_export(staff)->'tools') = 3, 'the export has the tools in use');
  threw := false; begin perform dela_catalog_export(att); exception when others then threw := true; end;
  perform t_ok(threw, 'members cannot export');

  -- Suggestions: firm tools that are not in the catalog
  insert into firm_tools (org_id, name, url, source, added_by) values (org, 'Clio Manage', '', 'catalog', att), (org, 'Tyler Odyssey', 'https://www.tylertech.com/odyssey', 'pasted', att),
    (org, 'Acme Case', 'https://www.acmecase.example', 'pasted', att), (org, 'MyCase Plus', '', 'pasted', att), (org2, 'acme  case', 'https://www.acmecase.example', 'pasted', att2), (org2, 'MyCase', '', 'catalog', att2);
  -- Other suites may leave firm tools behind: only this test's names are counted
  r := dela_catalog_suggestions_refresh();
  update catalog_suggestions set sent_sig = dela_catalog_suggestion_sig(catalog_suggestions) where key not in ('acmecase', 'mycaseplus');
  r := (select jsonb_build_object('open', count(*)) from catalog_suggestions where state = 'open' and key in ('acmecase', 'mycaseplus', 'cliomanage', 'tylerodyssey', 'mycase'));
  perform t_ok((r->>'open')::int = 2, 'Acme Case and MyCase Plus are suggestions; Clio Manage and MyCase (same name) and Tyler Odyssey (same website host) are in the catalog: ' || r::text);
  perform t_ok((select firms from catalog_suggestions where key = 'acmecase') = 2, 'two firms, counted once each, however they spelled it');
  perform t_ok((select looks_like from catalog_suggestions where key = 'mycaseplus') = 'MyCase', 'MyCase Plus looks like MyCase');
  r := dela_admin_catalog_sheet(staff);
  perform t_ok(position('Secretname' in r::text) = 0 and position('Hiddenname' in r::text) = 0 and position(org::text in r::text) = 0, 'no member or firm on the admin card');
  r := dela_catalog_suggestions_pending(50);
  perform t_ok(jsonb_array_length(r) = 2 and position('Secretname' in r::text) = 0 and position(org::text in r::text) = 0 and position(att::text in r::text) = 0, 'nothing about a member in what goes to the sheet');
  perform dela_catalog_suggestions_sent(r);
  perform t_ok(jsonb_array_length(dela_catalog_suggestions_pending(50)) = 0, 'sent once');
  update firm_tools set status = 'removed', removed_at = now() where org_id = org2 and name = 'acme  case';
  perform dela_catalog_suggestions_refresh();
  r := dela_catalog_suggestions_pending(50);
  perform t_ok(jsonb_array_length(r) = 1 and (r->0->>'firms')::int = 1, 'a changed count is sent again');
  perform dela_catalog_suggestions_sent(r);
  -- The firm removes MyCase Plus: gone, and the sheet is told
  update firm_tools set status = 'removed', removed_at = now() where org_id = org and name = 'MyCase Plus';
  perform dela_catalog_suggestions_refresh();
  perform t_ok((select state from catalog_suggestions where key = 'mycaseplus') = 'gone', 'no firm has it any more');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_catalog_suggestions_pending(50)) x where x->>'state' = 'gone'), 'a sent suggestion that is gone is sent once more');
  -- Saving another script sends everything again
  perform dela_catalog_sheet_save(owner, 'catalog.sheet_script_url', 'https://script.google.com/macros/s/AKfycbTEST1234567/exec');
  perform t_ok(not exists (select 1 from catalog_suggestions where sent_sig <> ''), 'a new script gets every suggestion');
end $$;
rollback;
select 'catalog sheet tests passed' as result;
