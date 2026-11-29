# Notes for check 96b-2 (DELA reads the help pages of the firm's tools)

Not part of the prompt. The prompt is docs/tests/step-96b-2-tool-reading-chatgpt-prompt.md, sent whole, after the two placeholders are filled in.

Before the run, on the site (Claude does this):
1. Migration 0178 is applied and the switch tool_reading is set to "staff" (it is created off). The switch guided_onboarding stays at "staff".
2. The test attorney (stacey+dela-attorney@lawfecta.com) is on the test account list (dela_test_member_set with its email; it was added for 96b until 2026-12-06; extend it if the run is later).
3. Its guided path is put back on screen 3: in start_progress for its attorney side set step = 3, max_step = greatest(max_step, 3), done_at = null. Its profile and the first document from 96b stay.
4. Its firm's tools are cleared so the reading starts fresh: firm_tools of its attorney organization set to status 'removed', removed_at = now(). Nothing is deleted.
5. Clio's help address is confirmed, as the Team would on the Tech catalog page: dela_admin_tool_help_decide(<the owner's person id>, <the id of the row Clio / https://help.clio.com>, true). Every other address in Claude's starting list stays "Proposed" (DocuSign included, so step 9 shows "Needs you" and step 24 can confirm it).
6. One gig of the test attorney's that uses Clio: the 96b gig "Answer new client inquiries (test 96b)" if it is open, or a new draft from one of its own Library documents; its public "tools" list holds "Clio"; status open; the test freelancer (person ccce3193-cc8a-4ef9-98e5-4e6653003e10) invited to it (a row in gig_invitations, status sent). Its id replaces TEST_GIG_ID and its title replaces TEST_GIG_TITLE in step 28.
7. The Edge Function must reach the public help sites: help.clio.com, support.docusign.com, www.timesolv.com (and whatever TimeSolv's own pages link to), www.lawfecta.com is not read. Supabase Edge Functions reach public hosts by default; nothing to set.

What only the real run can show (docs/PILOT_CHECKS.md 96b2-1 to 96b2-3): that real help centers answer DELA's reader (some block readers or need JavaScript; those tools get "Needs you"), and that the AI's note from real pages is right and useful.

After the run: the tools and notes the run saved stay on the test account. Set the switch back on Stacey's word only.

What the automated tests cover that this run does not: redirects into a private network or to plain http, too many redirects, pages that are too long or too slow, non-text answers, a page that gives DELA orders, the per-firm page cap, the free-reading cap, a member's own AI key that fails (never swapped for Lawfecta's), two clicks, the switch turned off while a reading waits (supabase/functions/api/tool_reading_test.ts, supabase/tests/tool_reading_test.sql, tests/pw/tool-reading-test.js).
