-- Step 117 (docs/briefs/step-117-categories-two-way.md): a freelancer's categories match between the profile form and
-- the public page. Stacey 2026-12-11: "IF THIS MEANS TOP CAT, SUB, AND SUBSUB CHANGED IN FORMS BOXES AND FRONT END - yes
-- load the categories into the form automatically". Reading the page's categories into the form is server code under
-- the switch profile_two_way. Sending them to the page is the new setting below, on by her words. It is a new name on
-- purpose: the older setting bd.push_categories (step 17, still off) is read by earlier versions, which send without
-- the step 117 guards, so going back to an earlier version stops the sending by itself (AI review issue 52).
insert into settings (key, value, label, section, unit, status, source, note) values
  ('bd.categories_match', 'true'::jsonb, 'A freelancer''s categories on the profile form and on the public page match (sent on every save while the two-way match is on)', 'Profiles and verification', '', 'C',
    'Stacey 2026-12-11 (step 117)', 'Needs the switch profile_two_way. Categories the website holds and DELA does not know are kept on the page.')
on conflict (key) do nothing;
