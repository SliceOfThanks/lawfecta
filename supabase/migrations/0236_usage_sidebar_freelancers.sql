-- Step 110 (docs/briefs/step-110-usage-in-sidebar-freelancers.md), Stacey 2026-12-09: the DELA actions meter of
-- step 109 for the freelancer side (freelancers and agencies). Additive: one switch, off. Separate from usage_sidebar,
-- so each side is opened on its own.
insert into feature_switches (key, label, gate) values
  ('usage_sidebar_fl', 'DELA actions as a percentage meter in the sidebar (freelancers and agencies)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;
