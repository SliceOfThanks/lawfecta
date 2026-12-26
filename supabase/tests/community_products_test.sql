-- Step 150 tests (docs/briefs/step-150-community-products.md): "Courses & Products". Two lists that never mix, the
-- other side refused, published products only, the price kept as text, a link only as a path on the website's own
-- host, a row of another kind never overwritten, "You have this" by the one rule of My Programs, the Team's page,
-- and what the migration left. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; duo uuid; team uuid; fin uuid; r jsonb; v_err text; g uuid;
begin
  insert into people (bd_member_id, display_name, email) values (99501, 'Ann Able', 'ann1501@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99502, 'Fay Field', 'fay1501@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99503, 'Bo Both', 'bo1501@login.invalid') returning id into duo;
  insert into people (bd_member_id, display_name, email) values (99504, 'Tess Team', 'tess1501@login.invalid') returning id into team;
  insert into people (bd_member_id, display_name, email) values (99505, 'Fin Finance', 'fin1501@login.invalid') returning id into fin;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(duo, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(duo, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fin, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support'), (fin, 'finance');
  update settings set value = '"https://www.lawfecta.co"'::jsonb where key = 'site.url';

  -- What the migration left
  perform t_ok((select state from feature_switches where key = 'community_products') = 'off', 'the switch community_products starts off');
  perform t_ok((select value from settings where key = 'community.products_attorney_post_type') = '75'::jsonb and (select value from settings where key = 'community.products_freelancer_post_type') = '74'::jsonb,
    'the two post type ids are settings: 75 for attorneys, 74 for freelancers and agencies');
  perform t_ok(dela_products_post_type('attorney') = 75 and dela_products_post_type('freelancer') = 74 and dela_products_post_type('both') = 0, 'and they are read from there');
  perform t_ok((select value->'title' from settings where key = 'community.products_fields') = '["group_name", "post_title"]'::jsonb and (select value ? 'price' and value ? 'link' and value ? 'image' and value ? 'description' and value ? 'category' and value ? 'product_id' from settings where key = 'community.products_fields'),
    'the field names are one setting with a list for each part');
  perform t_ok((select value from settings where key = 'community.products_text_chars') = '220'::jsonb, 'the card''s text length is a setting');
  perform t_ok(not (dela_products_state()->>'live')::boolean, 'with the switch off the job has nothing to read');

  -- Off: closed, whatever else is on
  update feature_switches set state = 'everyone' where key in ('community', 'community_hub', 'community_programs', 'community_market');
  perform t_ok(not dela_products_on(att) and dela_products_list(att, 'attorney', '{}')->>'reason' = 'not_open', 'switch off: not open');
  update feature_switches set state = 'everyone' where key = 'community_products';
  update feature_switches set state = 'off' where key = 'community_hub';
  perform t_ok(dela_products_list(att, 'attorney', '{}')->>'reason' = 'not_open' and not (dela_products_state()->>'live')::boolean, 'it works only inside the new Community');
  update feature_switches set state = 'everyone' where key = 'community_hub';
  update feature_switches set state = 'off' where key in ('community_programs', 'community_market');
  perform t_ok(dela_products_on(att) and (dela_products_list(att, 'attorney', '{}')->>'ok')::boolean, 'it needs neither community_programs nor community_market');
  perform t_ok((dela_products_state()->>'live')::boolean and (dela_products_state()->>'empty')::boolean and (dela_products_state()->>'stale')::boolean, 'on and never read: the first visit reads at once');
  perform t_ok(dela_products_list(att, 'attorney', '{}')->'products' = '[]'::jsonb and (dela_products_list(att, 'attorney', '{}')->>'total')::int = 0 and dela_products_list(att, 'attorney', '{}')->>'fetched_at' is null, 'no products yet: an empty list, not an error');

  -- The api hands over what it read
  r := dela_products_sync(jsonb_build_object('sides', jsonb_build_object('attorney', jsonb_build_object('ok', true, 'post_type', 75), 'freelancer', jsonb_build_object('ok', true, 'post_type', 74)), 'products', jsonb_build_array(
    jsonb_build_object('side', 'attorney', 'post_id', '880001', 'title', 'Firm Intake Toolkit', 'body', 'Checklists and scripts.', 'category', 'Templates', 'price', '$49.00', 'image', '/images/a.png', 'link', '/attorney-resources/firm-intake-toolkit', 'published', true, 'posted', '2026-12-01', 'product_ref', 'SKU-1', 'raw', jsonb_build_object('post_title', 'Firm Intake Toolkit', 'post_price', '$49.00')),
    jsonb_build_object('side', 'attorney', 'post_id', '880002', 'title', 'Not out yet', 'price', '$5', 'link', '/attorney-resources/not-out', 'published', false),
    jsonb_build_object('side', 'attorney', 'post_id', '880003', 'title', 'Off the website', 'price', '', 'link', 'https://evil.example/x', 'image', '//other.example/p.png', 'published', true, 'posted', '2026-11-01'),
    jsonb_build_object('side', 'attorney', 'post_id', '880004', 'title', 'Full address', 'link', 'https://www.lawfecta.co/attorney-resources/full', 'image', 'https://lawfecta.co/images/b.png', 'published', true, 'posted', '2026-10-01'),
    jsonb_build_object('side', 'attorney', 'post_id', '880005', 'title', '   ', 'published', true),
    jsonb_build_object('side', 'attorney', 'post_id', 'abc', 'title', 'Bad id', 'published', true),
    jsonb_build_object('side', 'freelancer', 'post_id', '880010', 'title', 'Paratechnologist Course', 'body', repeat('word ', 80), 'category', 'Courses', 'price', 'From $199', 'link', '/freelancer-resources/para', 'published', true, 'posted', '2026-12-10'),
    jsonb_build_object('side', 'freelancer', 'post_id', '880011', 'title', 'Proposal Templates', 'category', 'templates', 'link', 'javascript:alert(1)', 'published', true, 'posted', '2026-12-02'))));
  perform t_ok((r->>'ok')::boolean and (r->>'products')::int = 6, 'six products kept (no title and a bad id are left out): ' || r::text);
  perform t_ok((select count(*) from bd_products_state where ok and fetched_at is not null and tried_at is not null) = 2 and not (dela_products_state()->>'stale')::boolean, 'both sides are marked read, and the copy is fresh');

  -- An attorney: the attorney list, published only, newest first
  r := dela_products_list(att, 'attorney', '{}');
  perform t_ok((r->>'ok')::boolean and r->>'audience' = 'attorney' and not (r->>'team')::boolean and (r->>'total')::int = 3 and r->>'site_host' = 'www.lawfecta.co', 'the attorney list: ' || (r - 'products')::text);
  perform t_ok((select array_agg(x->>'title' order by o) from jsonb_array_elements(r->'products') with ordinality t(x, o)) = array['Firm Intake Toolkit', 'Off the website', 'Full address'], 'published only, newest first, nothing from the freelancer list');
  perform t_ok(r->'products'->0->>'price' = '$49.00' and r->'products'->0->>'url' = 'https://www.lawfecta.co/attorney-resources/firm-intake-toolkit' and r->'products'->0->>'image_url' = 'https://www.lawfecta.co/images/a.png', 'the price as text, and addresses built from site.url');
  perform t_ok(r->'products'->1->>'url' is null and r->'products'->1->>'image_url' is null and r->'products'->1->>'price' = '', 'another site and a two-slash address are not kept; no price, none shown');
  perform t_ok(r->'products'->2->>'url' = 'https://www.lawfecta.co/attorney-resources/full' and r->'products'->2->>'image_url' = 'https://www.lawfecta.co/images/b.png', 'a full address on the website''s own host is kept as its path');
  perform t_ok(not (r::text like '%post_title%') and not (r->'products'->0 ? 'raw'), 'what the website sent is not in a member''s answer');
  perform t_ok(r->'categories' = '["Templates"]'::jsonb and r->>'fetched_at' is not null and (r->>'website_ok')::boolean, 'the categories of this side only, and when it was read');

  -- A freelancer: the freelancer list. A script link is dropped. The text is cut at the setting.
  r := dela_products_list(fl, 'freelancer', '{}');
  perform t_ok(r->>'audience' = 'freelancer' and (r->>'total')::int = 2 and r->'products'->0->>'title' = 'Paratechnologist Course' and r->'products'->0->>'price' = 'From $199', 'the freelancer list, the price in the website''s own words');
  perform t_ok(length(r->'products'->0->>'text') <= 223 and right(r->'products'->0->>'text', 3) = '...', 'a long description is cut at community.products_text_chars');
  perform t_ok(r->'products'->1->>'url' is null, 'a script link is not kept');
  perform t_ok(r->'categories' = '["Courses", "templates"]'::jsonb, 'categories as the website writes them');
  perform t_ok((dela_products_list(fl, 'freelancer', '{"q": "proposal"}')->>'total')::int = 1 and (dela_products_list(fl, 'freelancer', '{"category": "COURSES"}')->>'total')::int = 1
    and (dela_products_list(fl, 'freelancer', '{"q": "100%"}')->>'total')::int = 0, 'search and the category filter');
  perform t_ok(jsonb_array_length(dela_products_list(fl, 'freelancer', '{"limit": 1, "offset": 1}')->'products') = 1 and dela_products_list(fl, 'freelancer', '{"limit": 1, "offset": 1}')->'products'->0->>'title' = 'Proposal Templates', 'pages');

  -- The other side is refused; the Team may look at both; a member with both workspaces gets the one they are in
  perform t_ok(dela_products_list(fl, 'freelancer', '{"side": "attorney"}')->>'reason' = 'other_side' and not (dela_products_list(fl, 'freelancer', '{"side": "attorney"}') ? 'products'), 'a freelancer asking for the attorney list is refused');
  perform t_ok(dela_products_list(att, 'attorney', '{"side": "freelancer"}')->>'reason' = 'other_side' and dela_products_list(att, 'attorney', '{"side": "other"}')->>'reason' = 'other_side', 'an attorney asking for the freelancer list is refused');
  perform t_ok(dela_products_list(att, 'freelancer', '{}')->>'reason' = 'not_found', 'a workspace the member does not have is not found');
  perform t_ok(dela_products_list(duo, 'attorney', '{}')->>'audience' = 'attorney' and dela_products_list(duo, 'freelancer', '{}')->>'audience' = 'freelancer' and dela_products_list(duo, 'attorney', '{"side": "freelancer"}')->>'reason' = 'other_side',
    'a member with both workspaces gets the list of the one they are in, never the two together');
  r := dela_products_list(team, 'attorney', '{"side": "freelancer"}');
  perform t_ok((r->>'ok')::boolean and r->>'audience' = 'freelancer' and (r->>'team')::boolean and (r->>'total')::int = 2, 'the Lawfecta Team may look at the other side');
  perform t_ok(dela_products_list(team, 'attorney', '{"side": "other"}')->>'reason' = 'other_side', 'but only at a side that exists');

  -- "You have this": the product is a program the member is enrolled in (by the post id, or by the product id field)
  insert into programs (name, audience, bd_product_id, published) values ('Paratechnologist 150', 'freelancer', '880010', true) returning id into g;
  perform t_ok(dela_products_list(fl, 'freelancer', '{}')->'products'->0->>'program_id' is null, 'not enrolled: no tag');
  perform dela_program_enroll_set(g, fl, true, 'hand', 'Enrolled in the test', team, null);
  perform dela_program_enroll_set(g, duo, true, 'hand', 'Enrolled in the test', team, null);
  perform t_ok(dela_products_list(fl, 'freelancer', '{}')->'products'->0->>'program_id' is null, 'with My Programs off there is no program to open');
  update feature_switches set state = 'everyone' where key = 'community_programs';
  perform t_ok(dela_products_list(fl, 'freelancer', '{}')->'products'->0->>'program_id' = g::text and dela_products_list(fl, 'freelancer', '{}')->'products'->1->>'program_id' is null, 'enrolled: the matching product names the program');
  perform t_ok(dela_products_list(team, 'attorney', '{"side": "freelancer"}')->'products'->0->>'program_id' is null, 'the Team looking in is not enrolled');
  update programs set published = false where id = g;
  perform t_ok(dela_products_list(fl, 'freelancer', '{}')->'products'->0->>'program_id' is null, 'a program that is not published gives no tag');
  update programs set published = true, audience = 'attorney', bd_product_id = 'SKU-1' where id = g;
  perform t_ok(dela_products_list(duo, 'attorney', '{}')->'products'->0->>'program_id' = g::text, 'a program can name the product by its product id field too');
  perform dela_program_enroll_set(g, duo, false, 'hand', 'Removed in the test', team, null);
  perform t_ok(dela_products_list(duo, 'attorney', '{}')->'products'->0->>'program_id' is null, 'after a removal the tag is gone');

  -- The next read: one product deleted, one unpublished; the freelancer side did not answer and keeps its list
  r := dela_products_sync(jsonb_build_object('sides', jsonb_build_object('attorney', jsonb_build_object('ok', true, 'post_type', 75), 'freelancer', jsonb_build_object('ok', false, 'post_type', 74, 'error', 'bd 500')), 'products', jsonb_build_array(
    jsonb_build_object('side', 'attorney', 'post_id', '880001', 'title', 'Firm Intake Toolkit', 'price', '$59.00', 'link', '/attorney-resources/firm-intake-toolkit', 'published', false),
    jsonb_build_object('side', 'attorney', 'post_id', '880004', 'title', 'Full address', 'link', '/attorney-resources/full', 'published', true))));
  perform t_ok(not (r->>'ok')::boolean, 'one side did not answer');
  r := dela_products_list(att, 'attorney', '{}');
  perform t_ok((r->>'total')::int = 1 and r->'products'->0->>'title' = 'Full address', 'the deleted and the unpublished product are gone for members');
  r := dela_products_list(fl, 'freelancer', '{}');
  perform t_ok((r->>'total')::int = 2 and not (r->>'website_ok')::boolean and r->>'fetched_at' is not null, 'the side that did not answer keeps its last list and says so');

  -- A row of another kind is never overwritten, whatever the post type id says
  insert into bd_posts (post_id, kind, bd_member_id, title) values (880050, 'event', 0, 'An event');
  perform dela_products_sync(jsonb_build_object('sides', jsonb_build_object('attorney', jsonb_build_object('ok', true, 'post_type', 75)), 'products', jsonb_build_array(
    jsonb_build_object('side', 'attorney', 'post_id', '880050', 'title', 'Would take its place', 'published', true), jsonb_build_object('side', 'attorney', 'post_id', '880004', 'title', 'Full address', 'published', true))));
  perform t_ok((select kind || ':' || title from bd_posts where post_id = 880050) = 'event:An event', 'an event keeps its row');
  perform t_ok((select count(*) from bd_posts where kind = 'product_freelancer') = 2, 'a side the api did not ask about is left alone');

  -- A changed post type id is read again at once; 0 turns a side off
  update settings set value = '76'::jsonb where key = 'community.products_attorney_post_type';
  perform t_ok((dela_products_state()->>'empty')::boolean, 'a new post type id counts as never read');
  update settings set value = '0'::jsonb where key = 'community.products_attorney_post_type';
  perform t_ok((dela_products_list(att, 'attorney', '{}')->>'total')::int = 0, 'a post type of 0 shows nothing');
  update settings set value = '75'::jsonb where key = 'community.products_attorney_post_type';

  -- The Team's page
  r := dela_admin_products(team, 880001);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'sides') = 2 and r->'sides'->0->>'side' = 'attorney' and (r->'sides'->0->>'post_type')::int = 75 and (r->'sides'->1->>'post_type')::int = 74
    and r->>'switch' = 'everyone' and r->>'site_host' = 'www.lawfecta.co' and r->'fields' ? 'title', 'the admin page gets both sides, the switch, the website and the field names: ' || (r - 'sides' - 'one')::text);
  perform t_ok((r->'sides'->1->>'total')::int = 2 and (r->'sides'->1->>'published')::int = 2 and not (r->'sides'->1->>'ok')::boolean and r->'sides'->1->>'error' = 'bd 500' and jsonb_array_length(r->'sides'->1->'products') = 2, 'each side with its counts, its last read and its products');
  perform t_ok(r->'one' is null or r->>'one' is null, 'a product that is gone has no fields to show');
  r := dela_admin_products(team, 880010);
  perform t_ok(r->'one'->>'title' = 'Paratechnologist Course' and r->'one'->>'side' = 'freelancer' and r->'one'->'read'->>'price' = 'From $199', 'one product: what Dela AI read from it');
  r := dela_admin_products(team, 880050);
  perform t_ok(r->>'one' is null, 'a post of another kind is not shown as a product');
  begin
    perform dela_admin_products(att, null);
    v_err := 'no error';
  exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err <> 'no error', 'a member cannot open the Team''s page');
  begin
    perform dela_admin_products(fin, null);
    v_err := 'no error';
  exception when others then v_err := sqlerrm; end;
  perform t_ok(v_err <> 'no error', 'nor a Team role that does not look after Community');
end $$;

-- Nobody but the api may call these
do $$
declare f text;
begin
  foreach f in array array['dela_products_on(uuid)', 'dela_products_post_type(text)', 'dela_products_state()', 'dela_products_sync(jsonb)', 'dela_products_list(uuid, text, jsonb)', 'dela_admin_products(uuid, bigint)'] loop
    perform t_ok(not has_function_privilege('anon', f, 'execute') and not has_function_privilege('authenticated', f, 'execute') and has_function_privilege('service_role', f, 'execute'), f || ' is for the api only');
  end loop;
  perform t_ok((select relrowsecurity from pg_class where relname = 'bd_products_state') and not exists (select 1 from pg_policies where tablename = 'bd_products_state'), 'bd_products_state has row security and no public policy');
end $$;

rollback;
\echo community_products_test.sql passed
