-- Step 117 (docs/briefs/step-117-categories-two-way.md): a freelancer's categories match between the profile form and
-- the public page. Stacey 2026-12-11: "IF THIS MEANS TOP CAT, SUB, AND SUBSUB CHANGED IN FORMS BOXES AND FRONT END - yes
-- load the categories into the form automatically". Reading the public page's categories into the form is page and
-- server code under the switch profile_two_way. Sending them to the public page is the setting below, off since step 17
-- "until Stacey says so": her words above turn it on. Additive: one setting value, nothing removed.
update settings set value = 'true'::jsonb where key = 'bd.push_categories' and value is distinct from 'true'::jsonb;
