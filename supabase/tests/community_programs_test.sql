-- Step 148 tests (docs/briefs/step-148-community-programs.md): My Programs and program tools. The switch and both
-- locks, a tool's page only on the website's own host, enrollment by hand with its append-only history, the purchase
-- report (off, the same purchase twice, an unknown product, an unknown member, a refund under each rule) and the
-- Heights state of an enrollment. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; fl2 uuid; team uuid; r jsonb; g1 uuid; g2 uuid; g3 uuid; gr1 uuid; gr2 uuid; t1 uuid; t2 uuid; t3 uuid; t4 uuid; n bigint; n2 bigint; v_err text; u uuid;
begin
  insert into people (bd_member_id, display_name, email) values (99481, 'Ann Able', 'ann148@example.com') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99482, 'Fay Field', 'fay148@example.com') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99483, 'Finn Other', 'finn148@example.com') returning id into fl2;
  insert into people (bd_member_id, display_name, email) values (99484, 'Tess Team', 'tess148@example.com') returning id into team;
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  update settings set value = '"https://www.lawfecta.co"'::jsonb where key = 'site.url';

  -- What the release starts with: the switch off, both integrations off, the numbers in settings
  perform t_ok((select state from feature_switches where key = 'community_programs') = 'off', 'the switch community_programs starts off');
  perform t_ok((select value from settings where key = 'programs.purchase_webhook') = 'false'::jsonb and (select value from settings where key = 'programs.heights_sync') = 'false'::jsonb,
    'the purchase webhook and Heights both start off');
  perform t_ok((select value from settings where key = 'programs.tool_load_seconds') = '15'::jsonb and (select value from settings where key = 'programs.heights_tries') = '5'::jsonb
    and (select value->'purchase_id' from settings where key = 'programs.webhook_fields') is not null, 'the numbers and the webhook field names are settings');

  -- The page of a tool: only a path on the website, or a full https address on the website's own host
  perform t_ok(dela_program_path('/tools/intake') = '/tools/intake' and dela_program_path('https://www.lawfecta.co/tools/a?x=1') = '/tools/a?x=1' and dela_program_path('https://lawfecta.co/t') = '/t',
    'a path, and an https address on the website itself, are taken as a path');
  perform t_ok(dela_program_path('https://evil.example/t') is null and dela_program_path('http://www.lawfecta.co/t') is null and dela_program_path('javascript:alert(1)') is null
    and dela_program_path('//evil.example/x') is null and dela_program_path(E'/\\evil.example') is null and dela_program_path('https://www.lawfecta.co@evil.example/x') is null
    and dela_program_path('https://www.lawfecta.co.evil.example/x') is null and dela_program_path('data:text/html,x') is null and dela_program_path('tools/x') is null
    and dela_program_path('/a b') is null and dela_program_path('') is null and dela_program_path('/') is null,
    'another site, http, javascript:, data:, two slashes, a backslash, a name before @, a look-alike host and a space are all refused');
  perform t_ok(dela_program_tool_url('/tools/intake') = 'https://www.lawfecta.co/tools/intake', 'the address a tool opens is the website and the path');

  -- A member cannot use the Team's functions
  begin perform dela_admin_programs(fl); v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err = 'forbidden', 'a member is refused the list of programs');
  begin perform dela_admin_program_save(fl, jsonb_build_object('name', 'Mine now')); v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err = 'forbidden', 'a member cannot create a program');
  begin perform dela_admin_program_enroll(fl, jsonb_build_object('program_id', gen_random_uuid(), 'action', 'enroll', 'member', '99482', 'note', 'let me in')); v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err = 'forbidden', 'a member cannot enroll anyone, themselves included');
  begin perform dela_admin_program_tool_save(att, jsonb_build_object('program_id', gen_random_uuid(), 'title', 'x tool', 'path', '/x')); v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err = 'forbidden', 'a member cannot add a tool');
  begin perform dela_admin_program_purchase(att, jsonb_build_object('id', gen_random_uuid(), 'action', 'retry')); v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err = 'forbidden', 'a member cannot touch the purchase list');

  -- The Team creates a program
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('name', 'P'))->>'reason' = 'name_needed', 'a program needs a name');
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('name', 'Para zq148', 'course_url', 'http://courses.example/x'))->>'reason' = 'course_link_bad', 'the course link must start with https');
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('name', 'Para zq148', 'course_url', 'javascript:alert(1)'))->>'reason' = 'course_link_bad', 'a javascript: course link is refused');
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('name', 'Para zq148', 'bd_product_id', 'a b'))->>'reason' = 'product_bad', 'a product id with a space is refused');
  r := dela_admin_program_save(team, jsonb_build_object('name', 'Paratechnologist zq148', 'summary', 'Course lessons and the tools that go with them.', 'audience', 'freelancer', 'bd_product_id', 'zq148-41',
    'heights_course_id', 'course-77', 'course_url', 'https://courses.example/para', 'published', true));
  perform t_ok((r->>'ok')::boolean, 'a program is created: ' || r::text);
  g1 := (r->>'id')::uuid;
  perform t_ok((select refund_rule from programs where id = g1) = 'keep', 'the refund rule starts at "keep access"');
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('name', 'paratechnologist ZQ148'))->>'reason' = 'name_taken', 'two programs cannot share a name');
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('name', 'Other zq148', 'bd_product_id', 'zq148-41'))->>'reason' = 'product_taken', 'two programs cannot share a digital product');
  r := dela_admin_program_save(team, jsonb_build_object('name', 'Firm growth zq148', 'audience', 'attorney', 'bd_product_id', 'zq148-42', 'refund_rule', 'remove', 'published', true));
  g2 := (r->>'id')::uuid;
  r := dela_admin_program_save(team, jsonb_build_object('name', 'Draft zq148', 'audience', 'freelancer'));
  g3 := (r->>'id')::uuid;
  perform t_ok((select not published from programs where id = g3), 'a new program is not published until the Team says so');
  perform t_ok(dela_admin_program_save(team, jsonb_build_object('id', g1, 'summary', 'Course lessons, tools and a cohort.'))->>'ok' = 'true'
    and (select name from programs where id = g1) = 'Paratechnologist zq148' and (select bd_product_id from programs where id = g1) = 'zq148-41', 'saving one field keeps the others');
  perform t_ok((select count(*) from audit_log where action in ('program_created', 'program_saved') and object_id = g1::text) = 2, 'creating and changing a program are in the audit log');

  -- Headings and tools
  r := dela_admin_program_group_save(team, jsonb_build_object('program_id', g1, 'name', 'Client onboarding')); gr1 := (r->>'id')::uuid;
  r := dela_admin_program_group_save(team, jsonb_build_object('program_id', g1, 'name', 'Delivery')); gr2 := (r->>'id')::uuid;
  perform t_ok(dela_admin_program_group_save(team, jsonb_build_object('program_id', g1, 'name', 'delivery'))->>'reason' = 'name_taken', 'a heading cannot be there twice');
  perform t_ok(dela_admin_program_tool_save(team, jsonb_build_object('program_id', g1, 'group_id', gr1, 'title', 'Bad one', 'path', 'https://evil.example/tool'))->>'reason' = 'page_not_on_site', 'a tool on another site is refused');
  perform t_ok(dela_admin_program_tool_save(team, jsonb_build_object('program_id', g1, 'group_id', gr1, 'title', 'Bad two', 'path', 'javascript:alert(1)'))->>'reason' = 'page_not_on_site', 'a javascript: tool is refused');
  perform t_ok(dela_admin_program_tool_save(team, jsonb_build_object('program_id', g2, 'group_id', gr1, 'title', 'Wrong heading', 'path', '/x'))->>'reason' = 'group_not_found', 'a heading of another program is refused');
  r := dela_admin_program_tool_save(team, jsonb_build_object('program_id', g1, 'group_id', gr1, 'title', 'Intake workflow builder', 'line', 'Map a firm''s intake steps.', 'path', 'https://www.lawfecta.co/tools/intake-builder'));
  perform t_ok((r->>'ok')::boolean and r->>'path' = '/tools/intake-builder', 'a tool is added, kept as its path: ' || r::text);
  t1 := (r->>'id')::uuid;
  r := dela_admin_program_tool_save(team, jsonb_build_object('program_id', g1, 'group_id', gr2, 'title', 'Handoff checklist', 'line', 'What to give the attorney.', 'path', '/tools/handoff')); t2 := (r->>'id')::uuid;
  r := dela_admin_program_tool_save(team, jsonb_build_object('program_id', g1, 'group_id', gr2, 'title', 'Hidden draft tool', 'path', '/tools/draft', 'hidden', true)); t3 := (r->>'id')::uuid;
  r := dela_admin_program_tool_save(team, jsonb_build_object('program_id', g2, 'title', 'Firm scorecard', 'path', '/tools/scorecard')); t4 := (r->>'id')::uuid;
  perform t_ok(dela_admin_program_group_save(team, jsonb_build_object('id', gr1, 'remove', true))->>'reason' = 'group_in_use', 'a heading with tools cannot be removed');
  -- A tool row cannot hold anything but a path, even past the function
  begin insert into program_tools (program_id, title, path) values (g1, 'Straight in', 'https://evil.example/x'); v_err := 'no'; exception when others then v_err := 'refused'; end;
  perform t_ok(v_err = 'refused', 'the table itself refuses a tool that is not a path');

  -- Enrollment by hand
  perform t_ok(dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'enroll', 'member', 'nobody148@example.com', 'note', 'Paid by invoice'))->>'reason' = 'member_not_found', 'an unknown member is said so');
  perform t_ok(dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'enroll', 'member', 'fay148@example.com', 'note', ''))->>'reason' = 'note_needed', 'a note is needed');
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'enroll', 'member', 'FAY148@example.com', 'note', 'Paid by invoice 12'));
  perform t_ok((r->>'ok')::boolean and (r->>'right_side')::boolean and (r->>'person_id')::uuid = fl, 'the Team enrolls a member by email: ' || r::text);
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'enroll', 'member', '99482', 'note', 'Paid by invoice 12'));
  perform t_ok((r->>'unchanged')::boolean and (select count(*) from program_enrollment_events where program_id = g1 and person_id = fl) = 1, 'enrolling the same member again changes nothing and writes no second record');
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g2, 'action', 'enroll', 'member', '99481', 'note', 'Founding member'));
  perform t_ok((r->>'ok')::boolean, 'the attorney is enrolled in the attorney program by website member number');
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g3, 'action', 'enroll', 'member', '99482', 'note', 'Early access'));
  perform t_ok((r->>'ok')::boolean, 'a member can be enrolled in a program that is not published yet');
  perform t_ok((dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'enroll', 'member', '99481', 'note', 'Wrong side on purpose'))->>'right_side')::boolean = false,
    'the Team is told when the member has no workspace the program is for');

  -- The switch off: nothing shows, to anyone
  update feature_switches set state = 'everyone' where key in ('community', 'community_hub');
  r := dela_my_programs(fl, 'freelancer');
  perform t_ok((r->>'on')::boolean = false and jsonb_array_length(r->'programs') = 0, 'with the switch off My Programs is empty and says it is off');
  perform t_ok(dela_my_program(fl, 'freelancer', g1)->>'reason' = 'not_open' and dela_my_program_tool(fl, 'freelancer', t1)->>'reason' = 'not_open'
    and (dela_my_tools(fl, 'freelancer')->>'on')::boolean = false, 'with the switch off a program, a tool link and My tools are all refused');
  perform t_ok((select count(*) from notifications where person_id = fl and link like '%program=%') = 0, 'with the switch off the member got no notice');
  -- Our switch on but the new Community off: still nothing
  update feature_switches set state = 'everyone' where key = 'community_programs';
  update feature_switches set state = 'off' where key = 'community_hub';
  perform t_ok((dela_my_programs(fl, 'freelancer')->>'on')::boolean = false and dela_my_program_tool(fl, 'freelancer', t1)->>'reason' = 'not_open', 'our switch alone is not enough: community_hub must be on too');
  update feature_switches set state = 'everyone' where key = 'community_hub';

  -- Both on: the member sees their own programs, for the workspace they are in
  r := dela_my_programs(fl, 'freelancer');
  perform t_ok((r->>'on')::boolean and jsonb_array_length(r->'programs') = 1 and r->'programs'->0->>'name' = 'Paratechnologist zq148' and (r->'programs'->0->>'tools')::int = 2 and (r->'programs'->0->>'course')::boolean,
    'the freelancer sees the one published program they are in, with its two tools that show: ' || r::text);
  perform t_ok(r::text not like '%/tools/%' and r::text not like '%courses.example%', 'the list carries no tool address and no course link');
  r := dela_my_program(fl, 'freelancer', g1);
  perform t_ok((r->>'ok')::boolean and r->'program'->>'course_url' = 'https://courses.example/para' and jsonb_array_length(r->'groups') = 2
    and r->'groups'->0->>'name' = 'Client onboarding' and r->'groups'->0->'tools'->0->>'title' = 'Intake workflow builder' and r->'groups'->1->'tools'->0->>'title' = 'Handoff checklist'
    and jsonb_array_length(r->'groups'->1->'tools') = 1, 'the program page has the course link and the tools under their headings, a hidden tool left out: ' || r::text);
  perform t_ok(r::text not like '%/tools/%', 'the program page carries no tool address');
  r := dela_my_program_tool(fl, 'freelancer', t1);
  perform t_ok((r->>'ok')::boolean and r->>'url' = 'https://www.lawfecta.co/tools/intake-builder' and (r->>'wait_seconds')::int = 15 and r->'tool'->>'program' = 'Paratechnologist zq148', 'an enrolled member gets the tool''s address: ' || r::text);
  perform t_ok(dela_my_program_tool(fl, 'freelancer', t3)->>'reason' = 'not_found', 'a hidden tool has no address for a member');
  perform t_ok(dela_my_program(fl, 'freelancer', g3)->>'reason' = 'not_found', 'a program that is not published does not open, even for an enrolled member');
  r := dela_my_tools(fl, 'freelancer');
  perform t_ok(jsonb_array_length(r->'programs') = 1 and jsonb_array_length(r->'programs'->0->'tools') = 2 and r::text not like '%/tools/%', 'My tools lists the member''s own tools, without addresses');

  -- Misuse: a member who is not in the program
  perform t_ok(jsonb_array_length(dela_my_programs(fl2, 'freelancer')->'programs') = 0, 'a member with no program sees an empty list');
  perform t_ok(dela_my_program(fl2, 'freelancer', g1)->>'reason' = 'not_found' and dela_my_program(fl2, 'freelancer', gen_random_uuid())->>'reason' = 'not_found',
    'a member who is not enrolled gets "not found" for a real program and for one that does not exist alike');
  perform t_ok(dela_my_program_tool(fl2, 'freelancer', t1)->>'reason' = 'not_found' and dela_my_program_tool(fl2, 'freelancer', t1)->>'url' is null, 'and no tool link');
  perform t_ok(jsonb_array_length(dela_my_tools(fl2, 'freelancer')->'programs') = 0, 'and an empty My tools');
  -- Misuse: the attorney on a project never sees the freelancer's tools
  perform t_ok(dela_my_program(att, 'attorney', g1)->>'reason' = 'not_found' and dela_my_program_tool(att, 'attorney', t1)->>'reason' = 'not_found', 'an attorney cannot open the freelancer''s program or tool');
  r := dela_my_tools(att, 'attorney');
  perform t_ok(jsonb_array_length(r->'programs') = 1 and r->'programs'->0->>'name' = 'Firm growth zq148' and r::text not like '%Intake workflow%', 'the attorney''s My tools holds only the attorney''s own program');
  -- The attorney was enrolled in the freelancer program by mistake: it shows in no attorney workspace
  perform t_ok(not dela_program_mine(att, 'attorney', g1), 'a program for freelancers does not show in an attorney workspace, even with an enrollment');
  perform t_ok(dela_my_program_tool(fl, 'attorney', t1)->>'reason' = 'not_found', 'and a freelancer program does not open from an attorney workspace');
  -- A tool whose path was made bad behind the function never gets an address
  update program_tools set path = '//evil.example/x' where id = t2;
  perform t_ok(dela_my_program_tool(fl, 'freelancer', t2)->>'reason' = 'not_found' and (dela_my_programs(fl, 'freelancer')->'programs'->0->>'tools')::int = 1, 'a path that is not on the website is never turned into an address');
  update program_tools set path = '/tools/handoff' where id = t2;
  -- With the site address not https, no tool opens
  update settings set value = '"http://www.lawfecta.co"'::jsonb where key = 'site.url';
  perform t_ok(dela_my_program_tool(fl, 'freelancer', t1)->>'reason' = 'not_found', 'no tool address is made while the site address is not https');
  update settings set value = '"https://www.lawfecta.co"'::jsonb where key = 'site.url';

  -- Removal: a new record, and access ends at once
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'remove', 'person_id', fl, 'note', 'Asked to leave'));
  perform t_ok((r->>'ok')::boolean, 'the Team removes a member');
  perform t_ok(dela_my_program(fl, 'freelancer', g1)->>'reason' = 'not_found' and dela_my_program_tool(fl, 'freelancer', t1)->>'reason' = 'not_found' and jsonb_array_length(dela_my_tools(fl, 'freelancer')->'programs') = 0,
    'a removed member loses the program, the tool link and My tools at once');
  perform t_ok((select array_agg(action order by id) from program_enrollment_events where program_id = g1 and person_id = fl) = array['enroll', 'remove'], 'the history holds both records, in order');
  perform t_ok((dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'remove', 'person_id', fl, 'note', 'Asked to leave'))->>'unchanged')::boolean, 'removing twice changes nothing');
  begin update program_enrollment_events set note = 'changed' where program_id = g1; v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err like '%append-only%', 'a history record cannot be changed');
  begin delete from program_enrollment_events where program_id = g1; v_err := 'no'; exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err like '%append-only%', 'a history record cannot be deleted');
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'enroll', 'person_id', fl, 'note', 'Back again'));
  perform t_ok((r->>'ok')::boolean and (select count(*) from program_enrollment_events where program_id = g1 and person_id = fl) = 3, 'enrolling again is a third record');
  perform t_ok((select count(*) from notifications where person_id = fl and link = '/dela?tab=community&program=' || g1) = 1, 'with the switches on, the member is told, with a link to the program');
  r := dela_admin_program(team, g1);
  perform t_ok(jsonb_array_length(r->'tools') = 3 and jsonb_array_length(r->'groups') = 2 and jsonb_array_length(r->'events') = 4
    and exists (select 1 from jsonb_array_elements(r->'enrollments') x where (x->>'person_id')::uuid = fl and x->>'source' = 'hand' and (x->>'active')::boolean and x->>'heights_state' = 'not_sent'),
    'the Team sees every tool (hidden too), the headings, who is enrolled, how, and the history');
  perform t_ok((select count(*) from audit_log where action in ('program_enrolled', 'program_enrollment_removed') and object_id = g1::text) = 4, 'every enrollment and removal is in the audit log');

  -- The purchase report. Off: nothing is kept.
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-A', 'product_id', 'zq148-41', 'member_id', '99483'));
  perform t_ok(r->>'reason' = 'off' and (select count(*) from program_purchases where purchase_id = 'zq148-A') = 0, 'with the setting off a purchase report does nothing');
  update settings set value = 'true'::jsonb where key = 'programs.purchase_webhook';
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-A', 'product_id', 'zq148-41', 'member_id', '99483', 'payload', jsonb_build_object('order_id', 'zq148-A')));
  perform t_ok(r->>'state' = 'enrolled' and dela_program_mine(fl2, 'freelancer', g1)
    and (select source from program_enrollments where program_id = g1 and person_id = fl2) = 'purchase', 'a purchase enrolls the buyer in the product''s program: ' || r::text);
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-A', 'product_id', 'zq148-41', 'member_id', '99483'));
  perform t_ok((r->>'duplicate')::boolean and (select count(*) from program_purchases where purchase_id = 'zq148-A') = 1
    and (select count(*) from program_enrollment_events where program_id = g1 and person_id = fl2) = 1, 'the same purchase twice changes nothing');
  perform t_ok(dela_program_purchase_in(jsonb_build_object('purchase_id', '', 'product_id', 'zq148-41', 'member_id', '99483'))->>'reason' = 'bad_request', 'a report with no purchase id is refused here (the api makes one)');
  -- An unknown product and an unknown member are kept for the Team
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-B', 'product_id', 'zq148-999', 'member_id', '99483'));
  perform t_ok(r->>'state' = 'look' and r->>'reason' = 'unknown_product', 'an unknown product goes on the "to look at" list');
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-C', 'product_id', 'zq148-41', 'member_id', '99489'));
  perform t_ok(r->>'state' = 'look' and r->>'reason' = 'unknown_member', 'an unknown member goes on the "to look at" list');
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-D', 'product_id', 'zq148-41', 'member_id', 'abc'));
  perform t_ok(r->>'state' = 'look' and r->>'reason' = 'unknown_member', 'a member number that is no number goes there too');
  r := dela_admin_programs(team);
  perform t_ok((select count(*) from jsonb_array_elements(r->'look') x where x->>'purchase_id' like 'zq148-%') = 3 and (r->>'purchase_webhook')::boolean and not (r->>'heights_sync')::boolean, 'the Team sees the three reports to look at, and which integration is on');
  -- The Team adds the missing program, then "Try again" places the report
  perform dela_admin_program_save(team, jsonb_build_object('name', 'Late zq148', 'bd_product_id', 'zq148-999', 'audience', 'freelancer', 'published', true));
  select id into u from program_purchases where purchase_id = 'zq148-B';
  r := dela_admin_program_purchase(team, jsonb_build_object('id', u, 'action', 'retry'));
  perform t_ok(r->>'state' = 'enrolled' and (select state from program_purchases where id = u) = 'enrolled', '"Try again" enrolls the buyer once the program exists: ' || r::text);
  -- The buyer who was not a member yet arrives: their report is placed on their first visit
  insert into people (bd_member_id, display_name, email) values (99489, 'Nia New', 'nia148@example.com') returning id into u;
  perform dela_ensure_side(u, 'freelancer', 'fl_free', 'staff_grant');
  n2 := dela_program_purchases_claim(u);
  perform t_ok(n2 = 1 and dela_program_mine(u, 'freelancer', g1) and (select state from program_purchases where purchase_id = 'zq148-C') = 'enrolled', 'a buyer who joins later gets their program on the first visit');
  select id into u from program_purchases where purchase_id = 'zq148-D';
  perform t_ok(dela_admin_program_purchase(team, jsonb_build_object('id', u, 'action', 'handled', 'note', ''))->>'reason' = 'note_needed', 'marking a report handled needs a note');
  r := dela_admin_program_purchase(team, jsonb_build_object('id', u, 'action', 'handled', 'note', 'Test order, nothing to do'));
  perform t_ok(r->>'state' = 'handled' and (select handled_by from program_purchases where id = u) = team, 'the Team marks a report handled, and it stays in the table');
  -- A refund under each rule
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-A', 'product_id', 'zq148-41', 'member_id', '99483', 'refund', true));
  perform t_ok(r->>'state' = 'refund_kept' and dela_program_mine(fl2, 'freelancer', g1), 'a refund on a "keep access" program leaves the member in: ' || r::text);
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-E', 'product_id', 'zq148-42', 'member_id', '99481'));
  perform t_ok(r->>'state' = 'enrolled' and (select count(*) from program_enrollment_events where program_id = g2 and person_id = att) = 1, 'a purchase by a member who is already in (by hand) is recorded and writes no second enrollment');
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-E', 'product_id', 'zq148-42', 'member_id', '99481', 'refund', true));
  perform t_ok(r->>'state' = 'refund_removed' and not dela_program_mine(att, 'attorney', g2)
    and (select action || ':' || source from program_enrollment_events where program_id = g2 and person_id = att order by id desc limit 1) = 'remove:refund',
    'a refund on a "remove access" program takes the member out, as a new record: ' || r::text);
  r := dela_program_purchase_in(jsonb_build_object('purchase_id', 'zq148-E', 'product_id', 'zq148-42', 'member_id', '99481', 'refund', true));
  perform t_ok((r->>'duplicate')::boolean, 'the same refund twice changes nothing');

  -- Heights: off, an enrollment is "not sent" and no job is queued
  select count(*) into n from jobs where kind = 'heights_sync';
  perform t_ok(n = 0, 'with Heights off no job was queued by any of the above');
  perform t_ok(dela_heights_next(g1, fl)->>'reason' = 'off', 'and the job would send nothing');
  perform t_ok(dela_admin_program_heights(team, jsonb_build_object('program_id', g1, 'person_id', fl))->>'reason' = 'heights_off', '"Send to Heights again" says Heights is off');
  update settings set value = 'true'::jsonb where key = 'programs.heights_sync';
  r := dela_admin_program_heights(team, jsonb_build_object('program_id', g1, 'person_id', fl));
  perform t_ok((r->>'ok')::boolean and r->>'action' = 'enroll' and (select count(*) from jobs where kind = 'heights_sync') = 1, 'with Heights on, "Send to Heights again" queues the job');
  r := dela_heights_next(g1, fl);
  perform t_ok((r->>'ok')::boolean and r->>'action' = 'enroll' and r->>'email' = 'fay148@example.com' and r->>'course_id' = 'course-77' and (r->>'max_tries')::int = 5, 'the job is told who to enroll and where: ' || r::text);
  perform dela_heights_done(g1, fl, 'enroll', false, 'heights said no');
  perform t_ok((select heights_state || ':' || heights_reason from program_enrollments where program_id = g1 and person_id = fl) = 'problem:heights said no', 'a failed try shows as a problem with the reason');
  perform dela_heights_done(g1, fl, 'enroll', true, '');
  perform t_ok((select heights_state from program_enrollments where program_id = g1 and person_id = fl) = 'sent' and dela_heights_next(g1, fl)->>'reason' = 'nothing', 'a good try shows as sent, and nothing more is sent');
  -- A removal while Heights is on queues the unenroll; a late answer to the older call does not count as done
  r := dela_admin_program_enroll(team, jsonb_build_object('program_id', g1, 'action', 'remove', 'person_id', fl, 'note', 'Refund by hand'));
  perform t_ok((select heights_want || ':' || heights_state from program_enrollments where program_id = g1 and person_id = fl) = 'unenroll:not_sent' and (select count(*) from jobs where kind = 'heights_sync') = 2, 'a removal queues the Heights removal');
  perform t_ok((dela_heights_done(g1, fl, 'enroll', true, '')->>'again')::boolean and (select heights_state from program_enrollments where program_id = g1 and person_id = fl) = 'not_sent', 'an answer to the older enroll call does not mark the removal as sent');
  -- A program with no course on Heights is never sent
  perform t_ok(dela_heights_next(g2, att)->>'reason' = 'nothing' and dela_admin_program_heights(team, jsonb_build_object('program_id', g2, 'person_id', att))->>'reason' = 'no_course', 'a program with no Heights course sends nothing');

  -- Every new table is closed to the browser roles
  perform t_ok((select bool_and(c.relrowsecurity) from pg_class c where c.relname in ('programs', 'program_tool_groups', 'program_tools', 'program_purchases', 'program_enrollments', 'program_enrollment_events'))
    and not exists (select 1 from pg_policies where tablename like 'program%'), 'the six tables have row level security and no policy');
  perform t_ok(not has_function_privilege('anon', 'dela_my_program_tool(uuid, text, uuid)', 'execute') and not has_function_privilege('authenticated', 'dela_admin_program_enroll(uuid, jsonb)', 'execute')
    and not has_function_privilege('anon', 'dela_program_purchase_in(jsonb)', 'execute'), 'the functions are not open to the browser roles');
end $$;

rollback;
\echo community_programs_test.sql passed
