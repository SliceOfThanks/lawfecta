# Notes for the step 99 "Learn more in the ? tips" check

The prompt is docs/tests/step-99-tip-learn-more-chatgpt-prompt.md. Two logins, 12 steps. It changes nothing on the site.

What was built: each word with a "?" tip (D.HELP in shared/dela-core.js) names its guides, best first, in D.HELP_GUIDE. When the member opens a tip, it shows "Learn more" only if the member may open one of those guides (the list GET /help returns for them, so the other side's guides, agency roles they lack and features that are off are never offered). "Learn more" closes the tip and opens the guide in the help panel (hcShowPanel). With help_center off the tips are as before. tools/help_seed.py --check fails if a word has no guide or names a guide that does not exist.

The panel's Close button is read out as "Close help" (aria-label); the screen shows "Close".

Steps 2 and 8 wait 5 seconds because the list of guides the member may open loads with the page; a tip opened in the first moment shows no "Learn more" until it is opened again.

Tests: tests/pw/help-test.js (35 checks; the 5 new ones: Learn more shows, opens the panel, closes it, skips guides for attorneys or off features, absent with the Help Center off).

Run 1, 2026-11-29: 6 PASS, 6 FAIL. All six FAILs had one cause: step 96b-3 was released as 63932b1 four minutes after 552edd0, from claude/tool-materials, which did not contain 552edd0, so the site served tips without Learn more. Restored by releasing 3222ceb (the shared branch, holding both). The allowance line said "No monthly cap" for the test freelancer; the prompt now allows either wording.

Run 2, 2026-11-30 (site at 3222ceb): 10 of 12 PASS. Steps 3 and 9 FAIL only because ChatGPT's browser was about 305 px wide: the panel is min(440px, 100%) wide, so on a phone-width window it covers the page by design, and Close returns to it. Both guides opened correctly. Report: docs/tests/reports/check-99-tips-report-2026-11-30.md.
