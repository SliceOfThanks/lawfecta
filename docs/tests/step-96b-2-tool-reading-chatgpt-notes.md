# Notes for the rerun of check 96b-2 with step 96b-3 (Team materials when a help site blocks readers)

Not part of the prompt. The prompt is docs/tests/step-96b-2-tool-reading-chatgpt-prompt.md, sent whole, after the two placeholders are filled in. The first run's notes are in git history; its report is docs/tests/reports/check-96b-2-report-2026-11-29.md.

Before the run, on the test site (Claude does this, in Supabase SQL as the service role):
1. The release with migration 0187_tool_materials.sql is live on Staging; the switch tool_reading stays at "staff".
2. The test attorney (stacey+dela-attorney@lawfecta.com) is still on the test account list (dela_test_member_set with its email; extend it if it has run out).
3. Find the owner's person id: `select id from people where lower(email) = 'stacey@lawfecta.com';` (OWNER below).
4. Clio's help address https://help.clio.com stays confirmed (it was confirmed for the first run). Do not mark it blocked by hand: step 3 of the prompt ("Review now") records that.
5. Confirm TimeSolv's help address, which DELA found while reading for the test attorney's firm:
   `select dela_admin_tool_help_decide('OWNER'::uuid, (select id from tool_help_sources where lower(name) = 'timesolv' order by created_at desc limit 1), true);`
   If there is no TimeSolv row, add it: `select dela_admin_tool_help_add('OWNER'::uuid, 'TimeSolv', 'https://help.timesolv.com');`
6. Add Clio's typed note (ready at once):
   `select dela_admin_tool_material_start('OWNER'::uuid, '{"name":"Clio","kind":"note","title":"How Clio names things","request_id":"prep-96b3-note","body":"In Clio a case is called a Matter. To open one, go to Matters, click New Matter, fill in the client and the practice area, then click Save Matter. Time and expenses are recorded as Activities on the matter. Bills are made under Billing: click New Bill, choose the matter, then Generate. Documents are kept on the matter, under its Documents tab."}'::jsonb);`
7. Add Clio's link, then mark it ready without reading it (the api reads a link only when the Team adds it on the admin page; this one is shown as a source by its title):
   `select dela_admin_tool_material_start('OWNER'::uuid, '{"name":"Clio","kind":"link","title":"Clio Help Center","url":"https://help.clio.com","request_id":"prep-96b3-link"}'::jsonb);`
   `select dela_tool_material_checked((select id from tool_team_materials where request_id = 'prep-96b3-link'), '{"status":"ready","parts":[],"text_from":"title","link_state":"blocked"}'::jsonb);`
   Do NOT write the note by SQL: the owner clicks "Write the note" in step 7 (it needs the AI through the api). A file cannot be added by SQL; files are covered by the automated tests (and docs/PILOT_CHECKS.md 96b3-1 for a real Clio PDF and video).
8. The gig: the test attorney's open gig that uses Clio from the first run (b50ef630 "Answer new client inquiries (test 96b)" if still open; its public "tools" list holds "Clio"; the test freelancer invited). Its id replaces TEST_GIG_ID and its title replaces TEST_GIG_TITLE in step 18.
9. Check: `select title, status from tool_team_materials where name = 'Clio';` shows two rows, both "ready"; `select dela_tool_team_note('Clio');` is null.

The same thing through the admin routes (when a staff session is at hand): POST /admin/tools/materials/start with {"name":"Clio","kind":"note","title":"...","body":"...","request_id":"..."} or {"name":"Clio","kind":"link","url":"https://...","title":"...","request_id":"..."} (the api reads the link and writes the note at once); POST /admin/tools/note/write {"name":"Clio"}; POST /admin/tools/review {"id":"<help source id>","request_id":"..."}.

What only real use can show (docs/PILOT_CHECKS.md 96b3-1 and 96b3-2): a real Clio PDF and video learned well, and the 6-month review on real help sites and changelogs.

After the run: the materials and note stay on the test site; they are Clio's real note for the test firms. Remove the note on the Tech catalog page only on Stacey's word.

What the automated tests cover that this run does not: 401, 429, a 200 challenge page and a captcha page; a PDF page by page, a video with captions, a recording transcribed, a MOV waiting for its transcript; wrong file types and files with sensitive data refused and removed from storage; a material that gives orders; the Team editing and removing the note, two edits at once; a document step "From the Lawfecta Team's materials"; the scheduled review updating a note from a changed changelog, skipping a blocked site, one notice, the daily summary line, the cost cap (supabase/functions/api/tool_materials_test.ts, supabase/tests/tool_materials_test.sql, tests/pw/tool-materials-test.js).
