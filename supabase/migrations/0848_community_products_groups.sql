-- Fix 2026-12-25 (step 150): digital products are multi-image posts, which the website keeps in users_portfolio_groups.
-- Their fields have other names (the connector's report of 2026-12-24): group_name, group_desc, post_promo ("Price of
-- Post"), group_filename, post_image, group_category, group_id. The setting gains those names in front of the old
-- ones, only where it still holds the starting value, so a list the Team corrected is left alone.
update settings set value = '{"title": ["group_name", "post_title"], "description": ["group_desc", "post_caption", "post_content"], "image": ["post_image"], "price": ["post_promo", "post_price", "price"], "link": ["group_filename", "post_filename"], "category": ["group_category", "post_category"], "product_id": ["post_id"]}'::jsonb
where key = 'community.products_fields'
  and value = '{"title": ["post_title"], "description": ["post_caption", "post_content"], "image": ["post_image"], "price": ["post_price", "price"], "link": ["post_filename"], "category": ["post_category"], "product_id": ["post_id"]}'::jsonb;
