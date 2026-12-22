-- Step 143 (docs/briefs/step-143-sop-writing-wait.md), Stacey 2026-12-21: while Dela AI writes a document, the page
-- shows what it is doing and how long is left, and says when it is ready. Additive: one switch, off.
insert into feature_switches (key, label, gate) values
  ('gen_progress', 'While Dela AI writes a document: a status card with a countdown, a line in the left menu and a "ready" pop-up in the bottom left corner', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;
