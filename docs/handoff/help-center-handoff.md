# Help Center (step 99): handoff to the chat that now owns it

Written 2026-11-29 by the session that built waves 1 to 3. Stacey moved the Help Center to another chat ("dont do help center - thats in another chat ongoing"). This session makes no more Help Center changes or releases. Everything needed to carry on is below.

## 1. Fix this first: the attorney guide pictures are broken on the site
- **Live code_version is 393a743.** It is branch claude/fix-step-98-check merged with claude/step-2a-ai-keys-voice-files at 1d553ab, released 19:27. It does not contain this session's last two releases (9bea233 and 8b33025), so it is missing two things:
  - the 15 wave 3 pictures under docs/images/help (it has only the 20 wave 2 pictures);
  - the picture fix in hcPicture (app/dela-app.js).
- **The database is complete:** 49 published guides (migrations 0178, 0179 and 0180 applied), switch help_center on "list".
- **Result:** every attorney guide picture asks for a file the 393a743 store copy does not have (404 NoSuchKey). The old hcPicture then hides the figure, so the step reads with no picture and no message. ChatGPT reported exactly this twice for "Find work to automate or delegate".
- **The fix:**
  1. Merge branch **claude/festive-johnson-wzfv72** (head 425edfb or later) into the branch you release from.
  2. Release the browser files: dela_code_pull(sha, []), then dela_code_release with a note, then dela_code_seal.
  3. Nothing else is needed. There is no migration, and the server code is the same as 1d553ab. This session checked that with git diff 1d553ab 8b33025: the only differences were the picture fix in app/dela-app.js and migration 0180, which is already applied.
- **Check after releasing:**
  - storage.objects has `<sha>/docs/images/help/automate-or-delegate/1.png`.
  - Open https://www.lawfecta.co/dela?tab=help&article=automate-or-delegate as the test attorney and look under step 1 of "How to use it".
- **Rule from now on:** before any release, read the live code_version and merge every branch that holds released work. Until the Help Center lives on one shared branch, that means claude/festive-johnson-wzfv72 as well as claude/step-2a-ai-keys-voice-files. Stacey has not yet answered whether claude/step-2a-ai-keys-voice-files may be updated with the Help Center.

## 2. What is built and live
- **Review and plan:**
  - docs/help/EVALUATION.md: every feature, scored against the six-part standard.
  - docs/briefs/step-99-help-center.md: the brief, with Stacey's answers (inside DELA; annotated screenshots and flow diagrams; guides for off features hidden until their switch is on; built in waves).
  - docs/help/TEMPLATE.md: the article template.
- **Database:**
  - supabase/migrations/0178_help_center.sql:
    - Tables help_articles, help_article_versions and help_feedback (versions and feedback are append-only).
    - Member functions dela_help_list, _get, _for_screen, _for_ai and _feedback; numbers are filled from settings by dela_help_fill using {money:key}, {pct:key} and {num:key}.
    - Admin functions dela_admin_help_list, _get, _save, _status, _restore and _preview.
    - Switch help_center; settings help.review_months and help.ai_articles_max.
  - 0179_help_seed.sql (wave 2) and 0180_help_attorney.sql (wave 3) are generated seeds that insert new guides only.
- **Server** (supabase/functions/api/app.ts):
  - Member routes: GET /help, /help/article, /help/screens; POST /help/feedback.
  - Admin routes: /admin/help, /admin/help/article, /admin/help/preview; POST /admin/help/save, /status, /restore.
  - Ask DELA and the DELA guide read the matching guides the member may see (helpAiContext; lib/help/help.ts).
- **Member app** (app/dela-app.js, styles .hc-* in shared/dela-core.js):
  - Help Center: search, Start here, guides grouped by audience.
  - Article view: pictures, [[flow:]] lines, help: links (a link to a hidden guide shows as plain words), "Was this helpful?", related guides.
  - "Learn more about this page" side panel; it is not shown on Home, which keeps its phone first screen.
- **Admin** (admin/dela-admin.js): the "Help Center" tab.
  - Each guide's state in words, for example "Hidden: waiting on switch ...".
  - An editor with Save, Publish, Take down, Mark as checked and Restore a version, and "See what a member sees".
- **Guides:** docs/help/articles.
  - everyone/: 22 guides.
  - attorney/: 25 guides plus quick-start-attorney.
  - freelancer/: quick-start-freelancer.
  - All are published on the site.

## 3. How to add or change guides
- **Writing a guide:** one Markdown file per guide in docs/help/articles/<audience>/<slug>.md.
  - Front matter: slug, title, audience, wave, kind, switch, screen, sort, summary.
  - The six sections in the template's order.
  - Bold the exact screen names in "How to use it".
- **Seed files:** `python3 tools/help_seed.py` writes the seed migrations, and `--check` runs in GitHub Tests. The check covers:
  - the six sections, in order;
  - help: links point to real guides;
  - every picture is listed in tools/help_shots.mjs;
  - every bold name in "How to use it" exists in the member app.
- **New wave:** a new wave needs a new entry in SEEDS in tools/help_seed.py, with the next free migration number. A seed that is already released never changes; after release, the admin Help Center tab is where wording changes.
- **Pictures:** tools/help_shots.mjs opens each screen on the local test server, draws numbered boxes and saves docs/images/help/<slug>/<n>.png.
  - Run it with: tools/dbtest.sh, then tests/pw/server.ts, then `node tools/help_shots.mjs [slug ...]`.
  - Look at each picture before committing.
- **Tests:**
  - supabase/tests/help_center_test.sql (it removes its test agency and staff at the end; the browser suites share the database);
  - supabase/functions/api/help_test.ts;
  - tests/pw/help-test.js (29 checks, including the picture fix).

## 4. ChatGPT checks
- **Wave 2 check** (docs/tests/step-99-help-center-chatgpt-prompt.md): not yet reported.
- **Wave 3 check** (docs/tests/step-99-wave3-attorney-guides-chatgpt-prompt.md): 19 of 20 passed. Step 5, the picture, failed; see section 1. After the fix, rerun only that step:
  - log in as the test attorney;
  - open the article address in section 1;
  - look under step 1 of "How to use it". Expect the picture, or the line "The picture could not load." with "Open the picture".

## 5. What is left to build (Stacey chose waves)
- **Wave 4, freelancer guides (about 18):**
  - Get started; become match-ready; the LinkedIn check; your live profile and hidden last name; why contact details are removed.
  - Services and prices; promotions; the Work page; how matching works; asking a question about a gig.
  - Writing a proposal that wins; free until hired; delivering work and getting paid; setting up payouts; why a payout is waiting.
  - Asking past clients for reviews; joining a bench; Ask DELA for your own work.
  - The catalog and the facts are in docs/help/EVALUATION.md, section 4c.
- **Wave 5, agency guides (about 12, EVALUATION.md section 4d):**
  - Audiences agency_owner or agency_member; use agency_owner for anything about agency money.
- **Journeys and other help:** Day 1, Week 1, Month 1 and Full capacity journeys for five readers, quick starts, a glossary (about 60 words), FAQ and troubleshooting, and plan guides (EVALUATION.md section 5).
- **Not started:** "Learn more" inside the "?" help tips (D.helpTip).
- **Turning the Help Center on for everyone:** when Stacey is happy, set help_center to "everyone" (admin area, Switches page, "Help Center").
