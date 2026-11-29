# Notes for the step 99 "Learn more in the ? tips" check

The prompt is docs/tests/step-99-tip-learn-more-chatgpt-prompt.md. Two logins, 12 steps. It changes nothing on the site.

What was built: each word with a "?" tip (D.HELP in shared/dela-core.js) names its guides, best first, in D.HELP_GUIDE. When the member opens a tip, it shows "Learn more" only if the member may open one of those guides (the list GET /help returns for them, so the other side's guides, agency roles they lack and features that are off are never offered). "Learn more" closes the tip and opens the guide in the help panel (hcShowPanel). With help_center off the tips are as before. tools/help_seed.py --check fails if a word has no guide or names a guide that does not exist.

The panel's Close button is read out as "Close help" (aria-label); the screen shows "Close".

Steps 2 and 8 wait 5 seconds because the list of guides the member may open loads with the page; a tip opened in the first moment shows no "Learn more" until it is opened again.

Tests: tests/pw/help-test.js (35 checks; the 5 new ones: Learn more shows, opens the panel, closes it, skips guides for attorneys or off features, absent with the Help Center off).
