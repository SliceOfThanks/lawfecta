-- Step 127 (Stacey 2026-12-14): on the freelancer and agency Profile page, services, articles, promotions and reviews
-- are tabs next to "Meeting schedule", and "Profile documents" is the last item of the "Profile sections" menu.
-- Browser code only; this switch lets the Lawfecta Team see the new layout before members do. Off keeps the old layout.
insert into feature_switches (key, label, gate) values
  ('profile_tabs', 'Freelancer Profile page: Services, Articles, Promotions and Reviews tabs, Profile documents in the menu (step 127)', 'Stacey 2026-12-14: release for admin testing, then everyone after her check')
on conflict (key) do nothing;
