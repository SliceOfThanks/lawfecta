# Feature brief: the DELA actions meter in the sidebar for freelancers and agencies

Step: 110   Spec references: step 109 (docs/briefs/step-109-usage-in-sidebar.md), step 106 (docs/briefs/step-106-freelancer-ai-credits.md), step 108 (docs/briefs/step-108-freelancer-ai-in-place.md)
Status: approved to build (Stacey 2026-12-09: "build the same meter for freelancers"); built

## Who
Freelancers and agency owners and their teams (the freelancer side) on a plan that counts DELA actions each month. Every freelancer plan does since step 106.

## What
Since step 108 a freelancer uses DELA's AI where they work: the proposal draft, the article draft, the profile draft, the Help Center question box. Each use costs DELA actions, and until now a freelancer could see the count only on Settings, Subscription, "Usage & Limits". This step gives them the same box attorneys got in step 109.

Done looks like:
- The same box, in the same place: above "Settings" in the left menu. "DELA actions", "N% used", a thin bar, "X of Y this month". A ring when the menu is collapsed. First item under "More" on a phone.
- Clicking it opens Settings, Subscription, "Usage & Limits" of the freelancer side.
- Yellow from the warning level, red at the limit, "None left this month" at the limit. Same rules as the attorney box.
- The count is the freelancer side's own count. A person with both sides sees each side's own numbers and nothing mixes.
- The box updates a moment after anything the member sends to DELA, on both sides. In step 109 it updated only after an Ask DELA answer.

## Where
- app/dela-app.js: SU (which side has the box), loadMeter (reads GET /usage for the side on screen), usageSoon (reads the count again after a request), sideUsage.
- supabase/migrations/0236_usage_sidebar_freelancers.sql: one switch, off.
- No server change. GET /usage already answers for the freelancer side (dela_usage takes the side).

## When
On every page draw (the count is kept for 60 seconds per side), and about a second after any request the member sends (a draft, a question, a save). The count starts again on the first day of each month.

## Why
A freelancer on the Free plan has the smallest allowance and the least room for a surprise. Seeing the count where they work makes the helpers feel safe to use and makes the upgrade path visible at the right moment.

## How it could go wrong
- Mixing sides: a person with both sides switches workspace and sees the other side's number for a moment. The count is kept per side and a count for the wrong side is never painted.
- The other usage notices (the yellow banner, the read-only documents, the Usage page of step 9b) are attorney features. They keep reading the attorney count only; this step does not turn them on for freelancers.
- No limit on the plan, or the count cannot be read: the box stays hidden, as for attorneys.
- A freelancer using their own AI key: the count does not move; "Usage & Limits" explains it.
- Reading the count again after every request adds one small read per action. Several requests close together share one read.
- Agencies: the agency owner and team are on the freelancer side; each person sees their own count (freelancer counts are not shared).

## Help article
"DELA actions and your usage" (audience everyone) gets the same sentence as for step 109, once the switches are on for everyone. Handed to the Help Center chat in docs/briefs/help-center-handoff-from-onboarding-chat.md.

## Settings and switches it uses
- Switch usage_sidebar_fl (new, migration 0236, starts off): the box for the freelancer side. Separate from usage_sidebar (attorneys), so each side opens on its own.
- Switch new_layout, setting usage.warn_pct, and ai.runs per plan, all read from GET /usage. No number in the code.

## Questions to make it better
1. One switch for both sides, or one each? Answer (Claude, acceleration mode): one each. The two sides are always separate, and Stacey can open them on different days.
2. Should freelancers also get the yellow banner near the limit? Answer (Claude): not in this step. Stacey asked for the same meter; the banner is a different feature with its own wording for attorneys.
3. Update the box only after AI helpers, or after any request? Answer (Claude): after any request. Freelancers use DELA's AI in many places, and a list of AI addresses in the browser would go out of date with the next helper.
4. Same wording for freelancers? Answer (Claude): yes, word for word.

## Success looks like
Freelancer:
- The left menu shows the "DELA actions" box above "Settings" with a percentage and "X of Y this month".
- Clicking it opens Settings, Subscription, "Usage & Limits", with the same count.
- After one use of a DELA helper the count in the box goes up without a page reload.
- "Collapse sidebar" turns it into a ring.

Attorney:
- The attorney box still shows the attorney count.

Owner (both sides):
- Switching between "Attorney" and "Freelancer" changes the box to that side's own count.

## AI review (issue 29, 2026-12-09)
No Must fix. Security, payments and limits, and data and privacy found nothing. The Tests reviewer listed gaps; done in tests/pw/usage-test.js: the re-read after a request is timed (it shows long before the 60 seconds the page keeps a count) and the reads are counted; the request used is the workspace switch, the one request every test database state allows (the notification panel and the Help Center box behaved differently in GitHub Tests); a late freelancer count never shows on the attorney side; the ring and the phone "More" menu on the freelancer side; a failed read keeps the box hidden; the switch off removes it; the test removes its own count. Pilot check 110-4 added.
Not done, with the reason: a freelancer-only test person and an agency team member. The server reads the count per person and per side and did not change in this step; Stacey's check uses the test freelancer, who owns an agency. Step 18 of the check file compares the owner's two plan limits: they are 50 (Attorney Free) and 200 (Freelancer Plus) today, so the step holds.
