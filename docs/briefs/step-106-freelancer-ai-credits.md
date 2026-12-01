# Feature brief: monthly DELA actions (AI credits) for freelancer and agency plans

Step: 106   Spec references: C-28 (AI credits), step 9b (attorney usage limits)
Status: approved to build (Stacey 2026-12-01: "make these apply to the membership plans", after the review in chat)

## Who
Freelancers and agencies on every freelancer plan (fl_free, fl_plus, fl_pro, fl_business). Attorneys keep their numbers.

## What
Each plan gets a monthly number of DELA actions (weighted AI credits on Lawfecta's AI):
- Freelancers and agencies: Free 50, Plus 200, Pro 600, Business 1,500 (were 25, 100, 300, 1,000).
- Attorneys, unchanged since step 9b: Free 50, Plus 300, Pro 1,000, Business 2,500 shared by the firm.
The new freelancer numbers give the same actions per dollar as the attorney plans (about 16 on Plus, 20 on Pro, 25 on Business) and the same 50 on Free.

## Where
- Subscription page (My Subscription: "Your usage at a glance"; Usage & Limits: "Your plan usage"), the Home usage card and the Ask DELA credit line read the new limit at once.
- Admin area, Plans: a new approved version of each freelancer plan, the old one retired, with a decision_log row.
- config/decisions.json: ai.runs and storage.mb now hold each side's numbers in values_by_side. The tools use them for the Decision Sheet and the seed.
- Pricing widgets: not rebuilt (Stacey 2026-12-01). Stacey changes the AI line on her installed widgets from docs/handoffs/DELA-AI-Credits-Per-Plan.md.

## When
At once for every member on a freelancer plan. Actions already used this month still count; the count starts again on the 1st.

## Why
The freelancer numbers were left from the first plan sheet and gave half the attorney value per dollar or less. Free at 50 lets a new freelancer try every helper before paying.

## How it could go wrong
- A draft version waiting on a freelancer plan in the admin area: the migration throws it away (as 0051 did). Checked on the site before release: none.
- Price or fee changing by accident: the migration copies both from the approved version; the test checks 5% on all eight plans.
- Run twice: a plan already on its number is skipped (proven locally: no new versions on the second run).
- Attorney plans, custom plans and the export lines (another chat's step 105) are not touched.
- The record and the plans drifting apart: usage_test.ts compares decisions.json values_by_side with the approved plans.

## Help article
No article lists the per-plan numbers, so none changes. The missing voice-note line for own keys went to docs/briefs/help-center-handoff-from-onboarding-chat.md.

## Settings and switches it uses
config/decisions.json ai.runs (values_by_side). No new switch: the limit check (dela_quota_reserve) is already on for everyone.

## Questions to make it better (acceleration mode: Claude's answers, Stacey can ask for a revision)
1. Does each seat on an agency Business plan share one 1,500 counter? Answer: no, each seat counts its own, as today. The shared counter stays for attorney firms only.
2. Does a member who already used more than the old limit this month get the difference at once? Answer: yes, the new limit applies at once; nothing is reset.
3. Should the pricing widget code be rebuilt? Answer (Stacey): no. She edits her installed widgets by hand from the handoff.
4. Should the help article on own keys mention voice notes? Answer: yes, passed to the Help Center chat.

## Success looks like
- A freelancer's Subscription page shows "DELA actions this month" out of 50, 200, 600 or 1,500 for their plan.
- An attorney's shows 50, 300, 1,000 or 2,500, unchanged.
- The fee reads 5% on both.
- ChatGPT check: docs/tests/step-106-ai-credits-chatgpt-prompt.md.
