# Help Center handoff from the onboarding chat (2026-11-29)

For the chat that builds the Help Center (step 99, branch claude/festive-johnson-wzfv72). Stacey 2026-11-29: the onboarding chat does no Help Center work for members; member-facing items go in this file. Help for the admin area and the Lawfecta Team (DELA-Admin) stays with the onboarding chat, because the Help Center chat works only on what members see.

## Before you release anything
- The site runs code_version 393a743 from branch claude/step-2a-ai-keys-voice-files (steps 98 with its fixes, 96b, 96b-2, 96c, 96d, and your step 99 as released at 8b567e7). A release from a branch that does not contain 393a743 takes those steps off the site. Merge claude/step-2a-ai-keys-voice-files into your branch first.
- Migration numbers are shared: 0178 to 0180 are yours (0180_help_attorney.sql is not on the site yet), 0181 tool reading, 0182 agency path, 0183 onboarding nudges, 0184 plain owner words. The next free number is 0185; check both branches before taking one.
- Release with dela_code_pull('<full sha>', array['<migration file name only, for example 0185_x.sql>']); the full path is not accepted and the store then holds no copy of the migration.

## Guides the new features need (none written by the onboarding chat)
Each one shows only when its switch is on (CLAUDE.md: every feature ships with its Help Center article).

| Guide | Audience | Switch | Where it is explained |
|---|---|---|---|
| Notices that open the right place, and the daily summary choices | everyone (summary part: owners) | none (step 98 is on for everyone) | docs/briefs/step-98-notice-links-team-checks-summaries.md |
| Get started as a new freelancer (5 screens) | freelancers | guided_onboarding | docs/briefs/step-96a-freelancer-path.md |
| Set up your firm with DELA (5 screens, the license asked when needed, a gig that goes live once the license is verified) | attorneys | guided_onboarding | docs/briefs/step-96b-attorney-path.md |
| Your firm's tools, and how DELA learns them from their help pages | attorneys | tool_reading | docs/briefs/step-96b-2-tool-help-reading.md |
| Set up your agency with DELA (6 screens, business details asked at the first proposal or gig) | agency owners, Freelancer Business | guided_onboarding | docs/briefs/step-96c-agency-path.md |
| Your next step on Home, and proposals during the LinkedIn check | everyone | onboarding_nudges (and proposals_while_checking for the proposal part) | docs/briefs/step-96d-nudges.md, section "Help Center article (draft for step 99)", a ready draft in your template |

Switch states on the site on 2026-11-29: guided_onboarding, tool_reading, onboarding_nudges and proposals_while_checking are at "staff" (the Lawfecta Team and the listed test accounts). Members outside that list do not see these features yet, so their guides must stay hidden for them.

Not in this list, done by the onboarding chat: Team and admin help (the To do page, Verification, Agencies checks, Tech catalog help addresses, the Jobs page counts, Release Control).

## Words and buttons to copy exactly
Read them from the code at 393a743 (app/dela-app.js, admin/dela-admin.js) or from the ChatGPT check files, which were checked against the screens: docs/tests/step-98-todo-chatgpt-prompt.md, step-96b-attorney-path-chatgpt-prompt.md, step-96b-2-tool-reading-chatgpt-prompt.md, step-96c-agency-path-chatgpt-prompt.md, step-96d-nudges-chatgpt-prompt.md.

## Changes the onboarding chat made that touch your work
- Merged your 8b567e7 into claude/step-2a-ai-keys-voice-files (commit 923f485). The tests workflow there lists help_test.ts, help-test.js and tools/help_seed.py --check.
- The owner alert words "tell Claude" were replaced (migration 0184). No Help Center text was changed.

## From the AI credits chat (step 106, 2026-12-01)
- "Use your own AI key" (own-ai-key), under "Rules and common mistakes", add: "Voice notes are the one exception. With a Claude key, or a key set for chat and documents only, DELA turns your voice notes into text on Lawfecta's AI, and each one uses 1 DELA action." This is how DELA works today (dela_ai_route, migration 0014); the article does not say it yet.
- No article lists the monthly DELA actions per plan, so the new freelancer numbers (step 106) need no article change.

## From the sidebar usage meter chat (step 109, 2026-12-08)
- "DELA actions and your usage" (dela-actions-and-usage), under "How to use it", once the switch usage_sidebar is on for everyone, add as the first step: "Look at the **DELA actions** box at the bottom of the menu on the left, above **Settings**. It shows the share of this month's actions you have used. The bar turns yellow when you are near the limit and red when none are left. Click it to open **Usage & Limits**." On a phone the box is the first item under **More**. Until the switch is on, the article is right as it is.

Step 110 (2026-12-09): freelancers and agencies get the same box, behind the switch usage_sidebar_fl. When both switches are on "Everyone", the sentence in "DELA actions and your usage" can speak to everyone: the box is in the left menu above "Settings" on both sides, and each side has its own count.

Now on for everyone (Stacey 2026-12-09: "all users should have the ai sidebar counter"): both switches are on "Everyone". The guide "DELA actions and your usage" can get its sentence now: the count of DELA actions is in the left menu, just above "Settings", as a percentage with "X of Y this month"; on a phone it is the first item under "More"; clicking it opens Settings, Subscription, "Usage & Limits"; attorneys no longer have the line at the bottom of the page.

Done 2026-12-09 by the meter chat, at Stacey's request: the guide "DELA actions and your usage" has the box (migration 0240, guide version 2). Nothing left for the Help Center chat here, except to keep the wording if the guide is rewritten.
