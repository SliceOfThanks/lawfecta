-- Step 134 tests (docs/briefs/step-134-sop-one-document.md): the switch of the new SOP page and who it reaches.
-- It ships off; the long-SOP number is the approved setting; at "staff" the Lawfecta Team and the listed test accounts
-- get it and another member does not; at "everyone" all do; off means nobody; the Help Center follows the same rule;
-- the function is not open to the browser roles. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare plain uuid; tester uuid; staff uuid;
begin
  perform t_ok((select state from feature_switches where key = 'sop_one_document') = 'off', 'the switch ships off');
  perform t_ok((select value from settings where key = 'documents.sop_long_steps') = '15'::jsonb, 'the long-SOP number is 15, as approved');
  perform t_ok((select status from settings where key = 'documents.sop_long_steps') = 'C', 'it is a confirmed setting');
  insert into people (bd_member_id, display_name, email) values (99341, 'Pat Plain', 'pat134@login.invalid') returning id into plain;
  perform dela_ensure_side(plain, 'attorney', 'att_pro', 'staff_grant');
  insert into people (bd_member_id, display_name, email) values (99342, 'Tess Tester', 'tess134@login.invalid') returning id into tester;
  perform dela_ensure_side(tester, 'attorney', 'att_pro', 'staff_grant');
  insert into test_members (email, plan_code, bd_member_id, note, expires_at) values ('tess134@login.invalid', 'att_pro', 99342, 'step 134 test', now() + interval '1 day');
  insert into people (bd_member_id, display_name, email) values (99343, 'Sam Support', 'sam134@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'support');
  perform t_ok(dela_test_member(tester) and not dela_test_member(plain), 'the test accounts list is what the test reads');

  perform t_ok(not dela_sop_one_on(plain) and not dela_sop_one_on(tester) and not dela_sop_one_on(staff), 'off: nobody');
  update feature_switches set state = 'staff' where key = 'sop_one_document';
  perform t_ok(dela_sop_one_on(staff), 'staff: the Lawfecta Team');
  perform t_ok(dela_sop_one_on(tester), 'staff: a listed test account');
  perform t_ok(not dela_sop_one_on(plain), 'staff: no other member');
  perform t_ok(dela_help_switch_on('sop_one_document', tester) and not dela_help_switch_on('sop_one_document', plain), 'the Help Center article follows the same rule');
  update feature_switches set state = 'everyone' where key = 'sop_one_document';
  perform t_ok(dela_sop_one_on(plain) and dela_help_switch_on('sop_one_document', plain), 'everyone: every member');
  update feature_switches set state = 'off' where key = 'sop_one_document';
  perform t_ok(not dela_sop_one_on(tester) and not dela_sop_one_on(staff), 'off again: nobody, test accounts included');
  -- The older rule for another feature's article is untouched
  perform t_ok(dela_help_switch_on('swimlane_editor', plain) = dela_swimlane_on(plain), 'the swimlane article still follows its own rule');
  perform t_ok(not has_function_privilege('anon', 'dela_sop_one_on(uuid)', 'execute') and not has_function_privilege('authenticated', 'dela_sop_one_on(uuid)', 'execute'), 'the browser roles cannot call it');
end $$;
rollback;
\echo sop_one_document_test passed
