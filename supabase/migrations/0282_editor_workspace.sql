-- Step 119a (docs/briefs/step-119a-editor-workspace.md), Stacey 2026-12-11: the editor workspace. An open document gets
-- an outline on the left, Ask DELA on the right, two switches for the four ways to see it, and a full screen.
-- Browser only: the page, its saving and its approval are unchanged. Additive: one switch, off.
insert into feature_switches (key, label, gate) values
  ('editor_workspace', 'An open document shows an outline, Ask DELA beside the page, the four stages and a full screen (step 119a)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;
