-- Step 130c (docs/briefs/step-130c-profile-editor-refinement.md), the design review of Stacey's mock-up, 2026-12-14: on the
-- freelancer and agency Profile page, one "Profile sections" menu at the left, in place of the tab row and the inner
-- menu, with Summary inside Basics. Off: the page is as before (with or without profile_tabs).
-- Browser code only; this switch lets the Lawfecta Team and the test accounts see the new menu before members do.
-- Additive: one switch, off.
insert into feature_switches (key, label, gate) values
  ('profile_menu', 'Freelancer Profile: one "Profile sections" menu at the left in place of the tab row and the inner menu, with Summary inside Basics (step 130c)', 'Admin test on the access list first, then everyone after Stacey''s check')
on conflict (key) do nothing;
