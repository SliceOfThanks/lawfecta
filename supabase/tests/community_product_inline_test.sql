-- Step 150b tests (docs/briefs/step-150b-product-inline.md): one product, for the page that shows it inside Dela AI.
-- The same rules as the list: the switch, the member's own side only, the Team may name the other side, published
-- only, and only a product with a page on the website's own host. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; duo uuid; team uuid; r jsonb; g uuid;
begin
  insert into people (bd_member_id, display_name, email) values (99511, 'Ann Able', 'ann150b@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99512, 'Fay Field', 'fay150b@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99513, 'Bo Both', 'bo150b@login.invalid') returning id into duo;
  insert into people (bd_member_id, display_name, email) values (99514, 'Tess Team', 'tess150b@login.invalid') returning id into team;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(duo, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(duo, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  update settings set value = '"https://www.lawfecta.co"'::jsonb where key = 'site.url';
  update settings set value = '75'::jsonb where key = 'community.products_attorney_post_type';
  update settings set value = '74'::jsonb where key = 'community.products_freelancer_post_type';
  update feature_switches set state = 'everyone' where key in ('community', 'community_hub', 'community_programs');
  delete from bd_posts where kind in ('product_attorney', 'product_freelancer');
  perform dela_products_sync(jsonb_build_object('sides', jsonb_build_object('attorney', jsonb_build_object('ok', true, 'post_type', 75), 'freelancer', jsonb_build_object('ok', true, 'post_type', 74)), 'products', jsonb_build_array(
    jsonb_build_object('side', 'attorney', 'post_id', '881001', 'title', 'Law Firm Growth Sprint', 'category', 'Courses', 'price', '$997.00', 'link', '/attorney-resources/growth-sprint', 'published', true, 'raw', jsonb_build_object('group_name', 'Law Firm Growth Sprint')),
    jsonb_build_object('side', 'attorney', 'post_id', '881002', 'title', 'Not out yet', 'link', '/attorney-resources/not-out', 'published', false),
    jsonb_build_object('side', 'attorney', 'post_id', '881003', 'title', 'Off the website', 'link', 'https://evil.example/x', 'published', true),
    jsonb_build_object('side', 'freelancer', 'post_id', '881010', 'title', 'The Paratechnologist Program', 'category', 'Courses', 'price', 'From $199', 'link', '/freelancer-resources/para', 'published', true))));

  -- The switch off: not open
  update feature_switches set state = 'off' where key = 'community_products';
  perform t_ok(dela_products_one(att, 'attorney', 881001, '')->>'reason' = 'not_open', 'switch off: not open');
  update feature_switches set state = 'everyone' where key = 'community_products';

  -- A member's own product
  r := dela_products_one(att, 'attorney', 881001, '');
  perform t_ok((r->>'ok')::boolean and r->>'audience' = 'attorney' and r->>'site_host' = 'www.lawfecta.co' and r->'product'->>'id' = '881001' and r->'product'->>'title' = 'Law Firm Growth Sprint'
    and r->'product'->>'price' = '$997.00' and r->'product'->>'category' = 'Courses' and r->'product'->>'url' = 'https://www.lawfecta.co/attorney-resources/growth-sprint', 'an attorney opens an attorney product, the price as text and the address built from site.url: ' || r::text);
  perform t_ok(not (r::text like '%group_name%') and not (r->'product' ? 'raw'), 'what the website sent is not in a member''s answer');
  perform t_ok((r->>'wait_seconds')::int = 15, 'the wait before the fallback is the one of a program tool');
  update settings set value = '500'::jsonb where key = 'programs.tool_load_seconds';
  perform t_ok((dela_products_one(att, 'attorney', 881001, '')->>'wait_seconds')::int = 120, 'and it follows the setting, within its bounds');
  update settings set value = '15'::jsonb where key = 'programs.tool_load_seconds';
  perform t_ok((dela_products_one(fl, 'freelancer', 881010, '')->>'ok')::boolean, 'a freelancer opens a freelancer product');

  -- What cannot open
  perform t_ok(dela_products_one(att, 'attorney', 881010, '')->>'reason' = 'not_found' and dela_products_one(fl, 'freelancer', 881001, '')->>'reason' = 'not_found', 'a product of the other side is not found');
  perform t_ok(dela_products_one(att, 'attorney', 881002, '')->>'reason' = 'not_found', 'an unpublished product is not found');
  perform t_ok(dela_products_one(att, 'attorney', 881003, '')->>'reason' = 'not_found', 'a product whose link is not on the website cannot open');
  perform t_ok(dela_products_one(att, 'attorney', 999999999, '')->>'reason' = 'not_found' and dela_products_one(att, 'attorney', null, '')->>'reason' = 'not_found', 'an unknown id, or none, is not found');
  perform t_ok(dela_products_one(att, 'freelancer', 881010, '')->>'reason' = 'not_found', 'a workspace the member does not have is not found');
  perform t_ok(dela_products_one(att, 'attorney', 881010, 'freelancer')->>'reason' = 'other_side' and dela_products_one(att, 'attorney', 881001, 'other')->>'reason' = 'other_side', 'a member naming the other side is refused');
  perform t_ok(dela_products_one(duo, 'attorney', 881010, '')->>'reason' = 'not_found' and (dela_products_one(duo, 'freelancer', 881010, '')->>'ok')::boolean and dela_products_one(duo, 'attorney', 881010, 'freelancer')->>'reason' = 'other_side',
    'a member with both workspaces opens a product only in the workspace it belongs to');
  insert into bd_posts (post_id, kind, bd_member_id, title, link) values (881050, 'event', 0, 'An event', '/events/x');
  perform t_ok(dela_products_one(att, 'attorney', 881050, '')->>'reason' = 'not_found', 'a post of another kind is not a product');

  -- The Lawfecta Team may open either side
  r := dela_products_one(team, 'attorney', 881010, 'freelancer');
  perform t_ok((r->>'ok')::boolean and r->>'audience' = 'freelancer' and r->'product'->>'title' = 'The Paratechnologist Program', 'the Lawfecta Team may open a product of the other side by naming it');
  perform t_ok(dela_products_one(team, 'attorney', 881010, '')->>'reason' = 'not_found' and dela_products_one(team, 'attorney', 881010, 'other')->>'reason' = 'other_side', 'but only by naming a side that exists');

  -- A side turned off, or no website address
  update settings set value = '0'::jsonb where key = 'community.products_attorney_post_type';
  perform t_ok(dela_products_one(att, 'attorney', 881001, '')->>'reason' = 'not_found', 'a post type of 0 opens nothing');
  update settings set value = '75'::jsonb where key = 'community.products_attorney_post_type';

  -- The program the member has
  insert into programs (name, audience, bd_product_id, published) values ('Paratechnologist 150b', 'freelancer', '881010', true) returning id into g;
  perform t_ok(dela_products_one(fl, 'freelancer', 881010, '')->'product'->>'program_id' is null, 'not enrolled: no program');
  perform dela_program_enroll_set(g, fl, true, 'hand', 'Enrolled in the test', team, null);
  perform t_ok(dela_products_one(fl, 'freelancer', 881010, '')->'product'->>'program_id' = g::text, 'enrolled: the product names the program');
end $$;

do $$
begin
  perform t_ok(not has_function_privilege('anon', 'dela_products_one(uuid, text, bigint, text)', 'execute') and not has_function_privilege('authenticated', 'dela_products_one(uuid, text, bigint, text)', 'execute')
    and has_function_privilege('service_role', 'dela_products_one(uuid, text, bigint, text)', 'execute'), 'dela_products_one is for the api only');
end $$;

rollback;
\echo community_product_inline_test.sql passed
