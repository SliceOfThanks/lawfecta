# Feature brief: DELA actions as a percentage meter in the sidebar

Step: 109   Spec references: step 9b (docs/briefs/step-9b-attorney-usage-limits.md), step 15 (docs/briefs/step-15-compact-workspace.md), step 29 (docs/briefs/step-29-talent-simpler-results.md)
Status: approved to build (Stacey 2026-12-08, after the plan and the clickable mockup); built

## Who
Attorneys on a plan that counts DELA actions each month (every plan with a limit on ai.runs). Freelancers do not have this count on screen today and that does not change here.

## What
The attorney sees at a glance how much of the month's DELA actions is used. Until now this was a small underlined line at the very bottom of each page ("DELA actions: 0 of 50 this month"), easy to miss and next to the website's chat bubble. Stacey asked (2026-12-08) for a percentage counter in the sidebar, like the usage panel in the Claude app.

Done looks like:
- Sidebar open: a block above the line over "Settings", "Help" and "Collapse sidebar". First row "DELA actions" and "40% used". Under it a thin bar. Under that "20 of 50 this month". At 100% the last line reads "None left this month".
- Sidebar collapsed: a small ring with the percentage in the middle. Hovering or tabbing to it shows "DELA actions: 20 of 50 this month (40% used)".
- The whole block is one button. It opens Settings, Subscription, "Usage & Limits".
- Colors: brand color, yellow from the warning level (usage.warn_pct), red at 100%. The same rule as the Home ring.
- Phone and narrow windows (no sidebar): the same block sits at the top of the "More" menu.
- After each Ask DELA answer the numbers update without leaving the page.
- The bottom line is gone once the switch usage_sidebar is on. With the switch off, and in the old layout (switch new_layout off, no sidebar), the bottom line stays as it is.
- Lawfecta (www.lawfecta.co) is the one site, so the meter ships behind the switch usage_sidebar, off. Stacey looks at it first, then opens it to everyone.

## Where
- app/dela-app.js: sideUsage, paintUsage, sidebar, openMore, draw, the refresh after an Ask DELA answer.
- shared/dela-core.js: the .nl-usage styles.
- No server change. The numbers come from GET /usage (dela_usage, migration 0051), as before.

## When
On every page draw (the count is kept for 60 seconds) and right after each Ask DELA answer. The count starts again on the first day of each month.

## Why
An attorney who can see the count trusts DELA with more work and is not surprised by the limit. A visible meter near the limit also leads to the Usage & Limits page, where the upgrade is.

## How it could go wrong
- No limit on the plan: there is nothing to show a percentage of. The block stays hidden, as the bottom line did.
- The member uses their own AI key: those calls use no DELA actions, so the count does not move. The Usage & Limits page explains it.
- The usage call fails: the block stays hidden and the sidebar keeps its shape. Nothing else on the page depends on it.
- More used than the limit (bonus removed, plan lowered): the percentage stops at 100 and the line reads "None left this month".
- Firm plans share one count: the block shows the firm's count, and the spoken label says "shared by your firm".
- Short windows: the sidebar scrolls, and "Settings", "Help" and "Collapse sidebar" stay in reach.
- The phone "More" menu traps the Tab key between its first and last button: the block is a button, so it is inside that loop.
- Freelancer side of a person with both sides: no block on the freelancer side.

## Help article
"DELA actions and your usage" (docs/help/articles/everyone/dela-actions-and-usage.md) already sends members to Settings, Subscription, Usage & Limits, which stays right with the switch on or off. A sentence on where the meter is and what its colors mean is true only with the switch on, so it is handed to the Help Center chat (docs/briefs/help-center-handoff-from-onboarding-chat.md) to add when the switch is opened to everyone.

## Settings and switches it uses
- Switch usage_sidebar (new, migration 0232, starts off): on, the meter replaces the bottom line. Off, nothing changes for members.
- Switch new_layout: the meter is in the compact workspace only.
- usage.warn_pct (80 today): where the bar turns yellow. Read from GET /usage.
- ai.runs per plan: the monthly limit. Read from GET /usage. No number is written in the code.

## Questions to make it better
1. "% used" or "% left"? Answer (Stacey 2026-12-08): "% used". The Home ring, the warning banner and the Usage & Limits page all say "used".
2. Show it on Home and on Find Talent, where the bottom line was hidden? Answer (Claude, in the approved plan): yes. The bottom line cluttered those pages; the sidebar does not.
3. Freelancers too? Answer (Claude, in the approved plan): not now. Freelancers have no usage count on screen today; that is a build of its own.
4. Show saved documents and storage in the sidebar as well? Answer (Claude, in the approved plan): no, only DELA actions. The other two stay on Home and on Usage & Limits.
5. Keep the bottom line too? Answer (Claude, in the approved plan): no, one place. The old layout keeps it because it has no sidebar.
6. Straight to every member, or behind a switch? Answer (Claude, 2026-12-08, from the rule that a new feature reaches members only through its switch): behind usage_sidebar, off. The approved plan spoke of a separate test site; there is one site, so the switch is how Stacey sees it before members do.

## Success looks like
Freelancer:
- No "DELA actions" block in the sidebar.

Attorney:
- The sidebar shows "DELA actions", a percentage with "used", a bar and "N of M this month".
- No "DELA actions: N of M this month" line at the bottom of any page.
- Clicking the block opens Settings, Subscription, "Usage & Limits", and the numbers there match.
- "Collapse sidebar" turns the block into a ring with the percentage; "Expand sidebar" brings the words back.
- After one Ask DELA answer the count in the sidebar is one or more higher without a page reload.

## AI review (GitHub issue 26, run 48179175557, 2026-12-08)
No Must fix items. Done from it: the yellow level comes only from usage.warn_pct (no number in the code); a failed usage read leaves the box hidden (handler and test); tests for the switch on "Lawfecta Team only" and "Access list"; the check file no longer names the Attorney Free limit and has two mistake steps (the ring's label, two fast clicks). The switch is set to "Access list" at release, said in the release note. Not done: showing the count instead of "None left this month" while usage_limits_enforced is off (the review took that switch to cover DELA's AI; it covers saved documents only, and DELA's AI stops at the limit either way: routeKey in app.ts answers no_credits_left). Also not done: a browser test of the spoken words "shared by your firm" (needs a firm with a shared count in the test data; the words are one fixed string added to the label).

