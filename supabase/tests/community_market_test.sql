-- Step 146 tests (docs/briefs/step-146-community-market.md): the Marketplace for attorneys and the Resources catalog
-- for every member, behind the switch community_market (with community_hub). Who sees which resource, the access
-- rule, the Lawfecta Team's page, and what stays shut with the switch off. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; fl2 uuid; team uuid; r jsonb; v_err text;
  ra uuid; rf uuid; rb uuid; rt uuid; rh uuid; rp uuid; n int;
begin
  insert into people (bd_member_id, display_name, email) values (99471, 'Ann Able', 'ann1461@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99472, 'Fay Field', 'fay1461@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99473, 'Finn Other', 'finn1461@login.invalid') returning id into fl2;
  insert into people (bd_member_id, display_name, email) values (99474, 'Tess Team', 'tess1461@login.invalid') returning id into team;
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  update feature_switches set state = 'everyone' where key in ('community', 'community_hub', 'master_pages', 'talent_search', 'profiles');

  -- The switch and the settings
  perform t_ok((select state from feature_switches where key = 'community_market') = 'off', 'the switch community_market starts off');
  perform t_ok((select value from settings where key = 'community.resource_max_kb') = '20480'::jsonb and (select value from settings where key = 'community.resource_link_minutes') = '5'::jsonb
    and (select value from settings where key = 'community.resources_on_overview') = '2'::jsonb, 'the three numbers have their starting values');
  perform t_ok((select status from settings where key = 'community.resource_max_kb') = 'C' and (select status from settings where key = 'community.partner_areas') = 'C', 'they are marked as proposed, not confirmed');
  perform t_ok((select (value->'attorneys'->>'on')::boolean = false and (value->'freelancers'->>'on')::boolean = false and value->'attorneys'->>'name' = 'Partners' and value->'freelancers'->>'name' = 'Collab Partners'
    from settings where key = 'community.partner_areas'), 'the partner areas are recorded for later, both off');

  -- With the switch off (the new Community itself is on): nothing of this release answers, the pages of step 83 do
  perform t_ok(not dela_market_on(att) and dela_hub_on(att), 'the new Community is on and this release is off');
  perform t_ok(dela_market_resources(att, 'attorney', '{}')->>'reason' = 'not_open', 'off: no resource list');
  perform t_ok(dela_market_resource_open(att, 'attorney', gen_random_uuid())->>'reason' = 'not_open', 'off: no resource opens');
  perform t_ok(dela_market_list(att, 'attorney', 'services', '{}')->>'reason' = 'not_open' and dela_market_list(att, 'attorney', 'promotions', '{}')->>'reason' = 'not_open', 'off: no Marketplace in Community');
  perform t_ok((dela_services_list(att, 'attorney', '{}')->>'ok')::boolean and (dela_promotions_list(att, 'attorney', '{}')->>'ok')::boolean, 'off: Services and Promotions under Talent answer as before');

  -- The Team's page: members are refused on every function
  begin perform dela_admin_resources(att, '{}'); perform t_ok(false, 'a member read the Team''s list');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot read the Team''s list'); end;
  begin perform dela_admin_resource_save(fl, jsonb_build_object('title', 'By a member', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a')); perform t_ok(false, 'a member saved a resource');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot add a resource'); end;
  begin perform dela_admin_resource_file(att, gen_random_uuid(), gen_random_uuid() || '.pdf', 'a.pdf', 'pdf', 10); perform t_ok(false, 'a member attached a file');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot attach a file'); end;
  begin perform dela_admin_resource_link(att, gen_random_uuid()); perform t_ok(false, 'a member used the Team''s link');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot use the Team''s link'); end;

  -- What a resource needs
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'ab', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a'))->>'reason' = 'title_needed', 'a title of 3 letters or more');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', '', 'kind', 'link', 'url', 'https://example.com/a'))->>'reason' = 'category_needed', 'a category');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'page'))->>'reason' = 'kind_needed', 'a link or a file, nothing else');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'http://example.com/a'))->>'reason' = 'link_needed'
    and dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'javascript:alert(1)'))->>'reason' = 'link_needed'
    and dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a b'))->>'reason' = 'link_needed'
    and dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link'))->>'reason' = 'link_needed', 'a link starts with https:// and has no spaces');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a', 'format', 'poster'))->>'reason' = 'format_needed', 'a format from the list');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a', 'audience', 'agency_owners'))->>'reason' = 'audience_needed'
    and dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a', 'audience', 'partners'))->>'reason' = 'audience_needed', 'one of the three audiences offered now');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a', 'access', 'plan'))->>'reason' = 'access_not_available'
    and dela_admin_resource_save(team, jsonb_build_object('title', 'A title', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/a', 'access', 'product'))->>'reason' = 'access_not_available',
    'only "everyone" and "Lawfecta Team only" can be chosen now');
  perform t_ok((select count(*) from community_resources) = 0, 'a refused resource leaves nothing behind');

  -- The Team prepares the catalog while the switch is still off
  r := dela_admin_resource_save(team, jsonb_build_object('title', '  Delegation  readiness zq146 ', 'summary', 'Identify tasks and roles.', 'category', 'Delegation', 'format', 'checklist', 'kind', 'link', 'url', 'https://example.com/readiness', 'audience', 'attorneys', 'sort', 20));
  perform t_ok((r->>'ok')::boolean, 'a link for attorneys: ' || r::text);
  ra := (r->>'id')::uuid;
  perform t_ok((select title = 'Delegation readiness zq146' and source = 'lawfecta' and owner_person is null and created_by = team and access = 'everyone' and not hidden from community_resources where id = ra),
    'saved with tidy spaces, published by Lawfecta, open to everyone');
  r := dela_admin_resource_save(team, jsonb_build_object('title', 'Kickoff checklist zq146', 'summary', 'Clarify scope and timelines.', 'category', 'Freelance business', 'format', 'checklist', 'kind', 'link', 'url', 'https://example.com/kickoff', 'audience', 'freelancers', 'sort', 30));
  rf := (r->>'id')::uuid;
  r := dela_admin_resource_save(team, jsonb_build_object('title', 'Technology guide zq146', 'summary', 'Evaluate your tools.', 'category', 'delegation', 'format', 'guide', 'kind', 'file', 'audience', 'both', 'sort', 10));
  rb := (r->>'id')::uuid;
  perform t_ok((select category from community_resources where id = rb) = 'Delegation', 'a category typed in another case takes the spelling already in use');
  r := dela_admin_resource_save(team, jsonb_build_object('title', 'Team draft zq146', 'category', 'Drafts', 'kind', 'link', 'url', 'https://example.com/draft', 'audience', 'both', 'access', 'team', 'sort', 40));
  rt := (r->>'id')::uuid;
  r := dela_admin_resource_save(team, jsonb_build_object('title', 'Hidden one zq146', 'category', 'Delegation', 'kind', 'link', 'url', 'https://example.com/hidden', 'audience', 'both', 'hidden', true, 'sort', 50));
  rh := (r->>'id')::uuid;
  perform t_ok(exists (select 1 from audit_log where action = 'community_resource_saved' and object_id = ra::text and actor_id = team), 'each save is in the audit log');
  r := dela_admin_resources(team, jsonb_build_object('q', 'zq146'));
  perform t_ok(jsonb_array_length(r->'rows') = 5 and (r->'rows'->0->>'id')::uuid = rb and (r->>'max_kb')::int = 20480 and (r->>'link_minutes')::int = 5 and jsonb_array_length(r->'formats') = 7 and (r->>'switch_on')::boolean = false,
    'the Team''s list has all five in their order, with the numbers from settings');
  perform t_ok((dela_admin_resources(team, jsonb_build_object('q', 'zq146', 'state', 'no_file'))->'rows'->0->>'id')::uuid = rb and jsonb_array_length(dela_admin_resources(team, jsonb_build_object('q', 'zq146', 'state', 'hidden'))->'rows') = 1
    and jsonb_array_length(dela_admin_resources(team, jsonb_build_object('q', 'zq146', 'state', 'team'))->'rows') = 1 and jsonb_array_length(dela_admin_resources(team, jsonb_build_object('q', 'zq146', 'audience', 'freelancers'))->'rows') = 1
    and jsonb_array_length(dela_admin_resources(team, jsonb_build_object('q', '100%_\'))->'rows') = 0, 'its filters work, and the search words are plain text');

  update feature_switches set state = 'everyone' where key = 'community_market';

  -- Who sees what
  r := dela_market_resources(att, 'attorney', jsonb_build_object('q', 'zq146'));
  perform t_ok((r->>'ok')::boolean and (r->>'total')::int = 1 and (r->'resources'->0->>'id')::uuid = ra and r->'resources'->0->>'format_name' = 'Checklist' and r->'resources'->0->>'source' = 'lawfecta'
    and (r->'resources'->0->>'locked')::boolean = false and not (r->'resources'->0) ? 'url' and not (r->'resources'->0) ? 'file', 'an attorney sees the attorney resource, without its address: ' || r::text);
  perform t_ok((r->>'on_overview')::int = 2, 'and how many the Overview shows, from settings');
  r := dela_market_resources(fl, 'freelancer', jsonb_build_object('q', 'zq146'));
  perform t_ok((r->>'total')::int = 1 and (r->'resources'->0->>'id')::uuid = rf, 'a freelancer sees the freelancer resource only');
  perform t_ok(dela_market_resource_open(fl, 'freelancer', ra)->>'reason' = 'not_found', 'a freelancer cannot open an attorney resource, even with its id');
  perform t_ok(dela_market_resource_open(att, 'attorney', rf)->>'reason' = 'not_found', 'an attorney cannot open a freelancer resource');
  perform t_ok(dela_market_resource_open(att, 'attorney', rb)->>'reason' = 'not_found', 'a file resource with no file yet is not there for members');
  perform t_ok(dela_market_resource_open(att, 'attorney', rt)->>'reason' = 'not_found' and dela_market_resource_open(fl, 'freelancer', rt)->>'reason' = 'not_found', 'a "Lawfecta Team only" resource is not there for members');
  perform t_ok(dela_market_resource_open(att, 'attorney', rh)->>'reason' = 'not_found' and dela_market_resource_open(team, 'attorney', rh)->>'reason' = 'not_found', 'a hidden resource opens for nobody on the member page');
  perform t_ok(dela_market_resource_open(att, 'attorney', gen_random_uuid())->>'reason' = 'not_found', 'an id that does not exist');
  r := dela_market_resources(team, 'attorney', jsonb_build_object('q', 'zq146'));
  perform t_ok((r->>'total')::int = 3 and exists (select 1 from jsonb_array_elements(r->'resources') x where (x->>'id')::uuid = rt and (x->>'team_only')::boolean), 'the Team sees every audience and its own "Team only" ones, marked');

  -- Opening a link
  r := dela_market_resource_open(att, 'attorney', ra);
  perform t_ok((r->>'ok')::boolean and r->>'kind' = 'link' and r->>'url' = 'https://example.com/readiness', 'the link opens for the attorney');
  perform t_ok((select opens from community_resources where id = ra) = 1 and exists (select 1 from audit_log where action = 'community_resource_opened' and object_id = ra::text and actor_id = att), 'the open is counted and in the audit log');

  -- A file: attached by the Team, then listed and opened as a place in storage the api turns into a short link
  perform t_ok(dela_admin_resource_file(team, ra, gen_random_uuid() || '.pdf', 'a.pdf', 'pdf', 10)->>'reason' = 'not_a_file', 'a file cannot be attached to a link resource');
  perform t_ok(dela_admin_resource_file(team, gen_random_uuid(), gen_random_uuid() || '.pdf', 'a.pdf', 'pdf', 10)->>'reason' = 'not_found', 'nor to a resource that is not there');
  perform t_ok(dela_admin_resource_file(team, rb, '../../etc/passwd', 'a.pdf', 'pdf', 10)->>'reason' = 'bad_request', 'nor under a made-up place in storage');
  r := dela_admin_resource_file(team, rb, '11111111-1111-4111-8111-111111111111.pdf', 'Technology guide.pdf', 'pdf', 204800);
  perform t_ok((r->>'ok')::boolean and r->>'path' = 'resources/' || rb || '/11111111-1111-4111-8111-111111111111.pdf' and not r ? 'old_path', 'the first file is attached: ' || r::text);
  r := dela_admin_resource_file(team, rb, '22222222-2222-4222-8222-222222222222.pdf', 'Technology guide v2.pdf', 'pdf', 409600);
  perform t_ok(r->>'old_path' = 'resources/' || rb || '/11111111-1111-4111-8111-111111111111.pdf', 'a second file replaces it, and the first comes back to be deleted');
  r := dela_market_resources(fl, 'freelancer', jsonb_build_object('q', 'zq146'));
  perform t_ok((r->>'total')::int = 2 and (r->'resources'->0->>'id')::uuid = rb and (r->'resources'->0->>'kb')::int = 400 and r->'resources'->0->>'ext' = 'pdf', 'now both sides see it, first by its order, with its size');
  r := dela_market_resource_open(fl, 'freelancer', rb);
  perform t_ok((r->>'ok')::boolean and r->>'kind' = 'file' and r->>'path' = 'resources/' || rb || '/22222222-2222-4222-8222-222222222222.pdf' and r->>'name' = 'Technology guide v2.pdf' and (r->>'minutes')::int = 5,
    'a freelancer opens the file: its place, its name and the minutes from settings');
  update settings set value = '90'::jsonb where key = 'community.resource_link_minutes';
  perform t_ok((dela_market_resource_open(att, 'attorney', rb)->>'minutes')::int = 60, 'a link never lasts longer than an hour, whatever the setting says');
  update settings set value = '5'::jsonb where key = 'community.resource_link_minutes';
  r := dela_admin_resource_link(team, rb);
  perform t_ok(r->>'kind' = 'file' and r->>'path' like 'resources/%' and dela_admin_resource_link(team, rh)->>'url' = 'https://example.com/hidden', 'the Team opens any resource from its page, hidden or not');

  -- Search, category and order
  r := dela_market_resources(att, 'attorney', '{}');
  perform t_ok(r->'categories' @> '["Delegation"]' and not r->'categories' @> '["Drafts"]' and not r->'categories' @> '["Freelance business"]', 'the category list holds only what this member can see');
  perform t_ok((dela_market_resources(att, 'attorney', jsonb_build_object('q', 'zq146', 'category', 'DELEGATION'))->>'total')::int = 2
    and (dela_market_resources(att, 'attorney', jsonb_build_object('q', 'zq146', 'category', 'Freelance business'))->>'total')::int = 0, 'the category filter');
  perform t_ok((dela_market_resources(att, 'attorney', jsonb_build_object('q', 'evaluate your'))->>'total')::int = 1 and (dela_market_resources(att, 'attorney', jsonb_build_object('q', '%'))->>'total')::int = 0
    and (dela_market_resources(att, 'attorney', jsonb_build_object('q', '_'))->>'total')::int = 0, 'search reads the description too, and its words are plain text');
  r := dela_market_resources(att, 'attorney', jsonb_build_object('q', 'zq146', 'limit', 1, 'offset', 1));
  perform t_ok((r->>'total')::int = 2 and jsonb_array_length(r->'resources') = 1 and (r->'resources'->0->>'id')::uuid = ra, 'pages');

  -- The access rule kept for later: a plan or a product. It shows, locked, and does not open.
  insert into community_resources (title, category, kind, url, audience, access, access_ref, sort) values ('Premium workbook zq146', 'Delegation', 'link', 'https://example.com/premium', 'both', 'plan', '{"plans": ["att_business", "fl_plus"]}', 60) returning id into rp;
  r := dela_market_resources(att, 'attorney', jsonb_build_object('q', 'Premium workbook zq146'));
  perform t_ok((r->>'total')::int = 1 and (r->'resources'->0->>'locked')::boolean, 'a resource for another plan shows as locked');
  perform t_ok(dela_market_resource_open(att, 'attorney', rp)->>'reason' = 'locked', 'and the server refuses to open it');
  perform t_ok((select opens from community_resources where id = rp) = 0, 'a refused open is not counted');
  r := dela_market_resources(fl, 'freelancer', jsonb_build_object('q', 'Premium workbook zq146'));
  perform t_ok((r->'resources'->0->>'locked')::boolean = false and (dela_market_resource_open(fl, 'freelancer', rp)->>'ok')::boolean, 'a member on a named plan opens it');
  perform t_ok(dela_market_resource_open(fl2, 'freelancer', rp)->>'reason' = 'locked', 'a member on another plan of the same side does not');
  update community_resources set access = 'product', access_ref = '{"product": "sample"}' where id = rp;
  perform t_ok(dela_market_resource_open(fl, 'freelancer', rp)->>'reason' = 'locked' and (dela_market_resource_open(team, 'attorney', rp)->>'ok')::boolean, 'a resource for buyers of a product stays locked for members until purchases are read; the Team opens it');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('id', rp, 'access', 'plan'))->>'reason' = 'access_not_available', 'the Team''s page cannot set those rules yet');

  -- Editing: hide and show, a file resource turned into a link
  perform t_ok((dela_admin_resource_save(team, jsonb_build_object('id', ra, 'hidden', true))->>'ok')::boolean and dela_market_resource_open(att, 'attorney', ra)->>'reason' = 'not_found'
    and (select title = 'Delegation readiness zq146' and url = 'https://example.com/readiness' from community_resources where id = ra), 'hiding takes it off the page at once and changes nothing else');
  perform t_ok((dela_admin_resource_save(team, jsonb_build_object('id', ra, 'hidden', false, 'sort', 5))->>'ok')::boolean, 'shown again');
  perform t_ok((dela_market_resources(att, 'attorney', jsonb_build_object('q', 'zq146'))->'resources'->0->>'id')::uuid = ra, 'and a lower order number moves it first');
  r := dela_admin_resource_save(team, jsonb_build_object('id', rb, 'kind', 'link', 'url', 'https://example.com/guide'));
  perform t_ok(r->>'old_path' = 'resources/' || rb || '/22222222-2222-4222-8222-222222222222.pdf' and (select file = '' and file_bytes = 0 and url = 'https://example.com/guide' from community_resources where id = rb),
    'a file resource turned into a link gives its file back to be deleted');
  perform t_ok(dela_admin_resource_save(team, jsonb_build_object('id', gen_random_uuid(), 'title', 'Nothing here'))->>'reason' = 'not_found', 'a resource that is not there cannot be changed');
  begin insert into community_resources (title, category, kind, source) values ('Wrong source', 'Delegation', 'link', 'anyone'); perform t_ok(false, 'an unknown publisher was kept');
  exception when check_violation then perform t_ok(true, 'the publisher is lawfecta, member or partner'); end;

  -- Marketplace: attorneys only
  perform t_ok(dela_market_may(att, 'attorney') and not dela_market_may(fl, 'freelancer') and not dela_market_may(att, 'freelancer'), 'the Marketplace is for the attorney side');
  perform t_ok(dela_market_list(fl, 'freelancer', 'services', '{}')->>'reason' = 'not_open' and dela_market_list(fl, 'freelancer', 'promotions', '{}')->>'reason' = 'not_open', 'a freelancer is refused both lists');
  perform t_ok(dela_market_list(att, 'attorney', 'blog', '{}')->>'reason' = 'not_open', 'only services and promotions are lists of the Marketplace');
  -- A freelancer who shows in Talent search, with one service and one promotion
  update settings set value = 'false' where key = 'verify.freelancer_linkedin';
  insert into member_profiles (person_id, side, body, missing, score, availability_confirmed_at) values (fl, 'freelancer',
    '{"first_name": "Fay", "last_name": "Field", "headline": "Paralegal", "practice_areas": [], "software": [], "skills": [], "capacity_hours_week": 10, "states_excluded": [],
      "services": [{"title": "Discovery drafting zq146", "for_whom": "Family law firms", "price_from_cents": 15000, "price_to_cents": null, "unit": "fixed"}]}', '{}', 100, now());
  perform dela_profile_refresh(fl, 'freelancer');
  insert into bd_posts (post_id, kind, bd_member_id, title, body, posted_on) values (991460001, 'promotion', 99472, 'Rush upgrade zq146', 'On your first project.', current_date);
  perform t_ok((select source from bd_posts where post_id = 991460001) = 'member', 'a website post is a member''s unless something says otherwise');
  begin update bd_posts set source = 'sponsor' where post_id = 991460001; perform t_ok(false, 'an unknown publisher was kept on a post');
  exception when check_violation then perform t_ok(true, 'a post''s publisher is lawfecta, member or partner'); end;
  r := dela_market_list(att, 'attorney', 'services', jsonb_build_object('q', 'zq146'));
  perform t_ok((r->>'ok')::boolean and (r->>'total')::int = 1 and r->'services'->0->>'title' = 'Discovery drafting zq146' and r->'services'->0->>'source' = 'member' and (r->'services'->0->>'owner')::uuid = fl,
    'Member Services lists the service with who published it and whose it is: ' || r::text);
  perform t_ok(r->'services' = (select jsonb_agg(x || jsonb_build_object('owner', x->'person_id', 'source', 'member')) from jsonb_array_elements(dela_services_list(att, 'attorney', jsonb_build_object('q', 'zq146'))->'services') x),
    'and it is the same row the Services page under Talent shows');
  r := dela_market_list(att, 'attorney', 'promotions', jsonb_build_object('q', 'zq146'));
  perform t_ok((r->>'total')::int = 1 and r->'promotions'->0->>'title' = 'Rush upgrade zq146' and r->'promotions'->0->>'source' = 'member' and (r->'promotions'->0->>'owner')::uuid = fl, 'Member Promotions the same: ' || r::text);
  select count(*) into n from jsonb_array_elements(dela_promotions_list(att, 'attorney', jsonb_build_object('q', 'zq146'))->'promotions');
  perform t_ok(n = 1, 'the Promotions page under Talent still lists it');

  -- Each switch alone is not enough
  update feature_switches set state = 'off' where key = 'community_hub';
  perform t_ok(dela_market_resources(att, 'attorney', '{}')->>'reason' = 'not_open' and dela_market_list(att, 'attorney', 'services', '{}')->>'reason' = 'not_open' and dela_market_resource_open(att, 'attorney', ra)->>'reason' = 'not_open',
    'with the new Community off this release is off too, whatever its own switch says');
  update feature_switches set state = 'everyone' where key = 'community_hub';
  update feature_switches set state = 'off' where key = 'master_pages';
  perform t_ok(dela_market_list(att, 'attorney', 'services', '{}')->>'reason' = 'not_open' and (dela_market_resources(att, 'attorney', '{}')->>'ok')::boolean, 'with the Services and Promotions pages off there is no Marketplace; Resources stay');
  update feature_switches set state = 'everyone' where key = 'master_pages';
  -- A closed workspace
  update side_profiles set status = 'closed' where person_id = fl2 and side = 'freelancer';
  perform t_ok(dela_market_resources(fl2, 'freelancer', '{}')->>'reason' = 'not_open', 'a closed workspace reads nothing');
  -- The access list: a member not on it has nothing
  update feature_switches set state = 'list' where key = 'community_market';
  perform t_ok(dela_market_resources(att, 'attorney', '{}')->>'reason' = 'not_open' and (dela_market_resources(team, 'attorney', '{}')->>'ok')::boolean, 'on "list" only the access list and the Team have it');
end $$;

rollback;
\echo community_market_test.sql passed
