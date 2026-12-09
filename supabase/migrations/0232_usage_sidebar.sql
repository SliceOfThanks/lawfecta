-- Step 109 (docs/briefs/step-109-usage-in-sidebar.md), Stacey 2026-12-08: the month's DELA actions as a percentage
-- meter in the sidebar instead of the line at the bottom of the page. Additive: one switch, off.
-- Off: the line at the bottom of the page stays as it is. On: the meter is in the sidebar and in the phone "More" menu.
insert into feature_switches (key, label, gate) values
  ('usage_sidebar', 'DELA actions as a percentage meter in the sidebar (attorneys)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;
