-- Step 155 (docs/briefs/step-155-community-blog-tab.md, Stacey 2026-12-31): the "Articles" tab of Community lists the
-- articles of the Lawfecta blog, read from the website each time the tab opens ("I want to just be able to have these
-- blog articles load for brilliant directories directly on this page"). Nothing is stored: no table and no function
-- changes. Community articles stay on the freelancer profiles and their copy (bd_posts) is not touched.
-- Behind the switch community_blog. Additive: one switch and two settings. Safe to run twice.

insert into feature_switches (key, label, gate) values
  ('community_blog', 'Community, "Articles": the articles of the Lawfecta blog, read from the website, with "Browse by audience" (step 155)', 'Stacey asked for it 2026-12-31; the step 155 check file, then her word')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('bd.blog_data_id', '14'::jsonb, 'Website post type shown as the Lawfecta blog in Community, "Articles"', 'Community', '', 'C',
   'Read from the website 2026-12-31: 14 is "Website Blog Article"', '0 closes the list. The community articles of members are another post type (bd.articles_data_id) and are not shown here.'),
  ('community.blog_path', '"blog"'::jsonb, 'Folder of the blog on the website, as in the address of an article', 'Community', '', 'C',
   'Read from the website 2026-12-31: an article is at /blog/its-title', 'Used for the link "Read the article". An article without a usable address opens the blog itself.')
on conflict (key) do nothing;
