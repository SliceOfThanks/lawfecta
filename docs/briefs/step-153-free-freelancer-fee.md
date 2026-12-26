# Feature brief: hired on the Free plan, at the Free plan's fee

Step: 153   Spec references: docs/briefs/step-68-free-until-hired.md (the rule this replaces),
docs/briefs/step-97-fees-and-custom-plans.md (one fee per side, custom plans), config/decisions.json (fee.*)
Status: questions answered (Stacey chose "Build with your answers", 2026-12-24), built

Stacey 2026-12-24, her words: "for free freelancer plans ... I believe we set it up that if they're getting hired by
an attorney, they have to upgrade to a paid subscription plan, but I want to change that. I want to remove that
requirement and what I want to do is instead I want their transaction fee that they pay to be 7.5% instead of 5%.
But if they're on a paid plan, then they're only paying 5%."

The idea in one line: a freelancer on Free signs with no subscription and pays a 7.5% platform fee on that job; a
freelancer on Plus, Pro or Business pays 5%.

## Who

- Freelancers on the Free plan (164 of 207 freelancer workspaces on 2026-12-24): they can be hired with no subscription.
- Freelancers on Plus, Pro and Business, agencies included (an agency is on Business): nothing changes, 5%.
- Attorneys: nothing changes. 5% on every plan. No note about the freelancer's plan is shown to them. The agreement both sign lists the freelancer's platform fee in dollars, as it always has, so an attorney who compares it with the price can tell which fee applied.
- The Lawfecta Team: the Plans page and the six-hour check know the two freelancer fees.

## What

1. The rule "subscribe before you sign" (step 68) is off. Its code stays, dormant, behind its own setting
   (fl.hire_min_tier, now empty).
2. The freelancer's platform fee on a job comes from the plan they hold: Free pays the setting
   fee.freelancer_free_bps (750), a paid plan pays fee.freelancer_bps (500).
3. The fee is written in the agreement, in percent and in dollars, and the agreement both people sign is what is
   charged. Above the signing box a freelancer on Free reads: "Your platform fee on this job is 7.5% ($45) on the
   Free plan. On Freelancer Plus or higher it is 5% ($30). You do not need a subscription to accept this job." with
   the link "See the plans".
4. A freelancer who starts a paid plan before signing clicks "Update my fee to 5%". Dela AI writes a new version of
   the agreement with the lower fee and both people sign that version.
5. A signed job keeps its fee: every milestone, every change order and every month of monthly work.
6. The same numbers show on the Subscription page, the proposal form, the admin Plans page and the website's pricing
   widgets (Freelancer, Agency, All).

## Where

- Dela AI, Work, the agreement page: the note above "Sign version N", the lines under "Fees".
- Dela AI, the proposal form; Profile menu, Subscription.
- Admin area, Plans.
- The website's pricing widgets (widgets/pricing), installed by hand in Brilliant Directories.
- Help Center: "Get hired on the Free plan" (was "Start free, subscribe when hired") and seven guides that named the old rule.

## When

- The rule starts on the day the migration runs (setting fee.freelancer_free_from). An agreement started before that
  day keeps the 5% it was written with.
- The fee is fixed when both have signed. Before that, it follows the freelancer's plan when a version is written.

## Why

A freelancer on Free no longer loses a job because of a subscription. Lawfecta earns more on jobs done on Free, and
a paid plan has a clear money reason: on one job over $480 a month of Plus ($12) costs less than the extra 2.5%.

## How it could go wrong

- A freelancer subscribes for one month, signs, cancels. Accepted: it still sells a subscription.
- A freelancer signs on Free, then subscribes and expects the lower fee. The note says before signing that the fee
  stays for the job. If the attorney has not signed yet, the update button is still offered.
- A freelancer downgrades after signing at 5%. The job keeps 5%.
- A plan change between writing and signing (found by the second review, 2026-12-24): the agreement was written on a
  paid plan and the freelancer is on Free when signing, or the other way round. The freelancer's signature is refused
  ("fee_out_of_date") until the agreement is written again with the fee of the plan they hold now; the signing box is
  replaced by the note with "Update the agreement" (higher) or "Update my fee to 5%" (lower). After their own
  signature and before the attorney's, the fee can still go down, never up.
- The update racing the attorney's signature: the check and the new version are one database step under the lock a
  signature takes (dela_agreement_fee_version_add), so nothing is written on a job both have signed.
- An agreement past its signing day takes no fee update.
- A bench hire: the agency pays the freelancer's share at the paid plans' fee (5%), whatever plan the bench freelancer holds.
- The first-day setting typed as an impossible date: read as no first day; nothing fails.
- The attorney signed first, then the freelancer updates the fee. A new version: the attorney signs again. The note says so.
- Two clicks on the update button: the second answers "fee_update_not_needed"; one version is written.
- Someone else calls the update: only the freelancer of that agreement can.
- The charge and the agreement disagree: they cannot, the charge reads the signed version.
- A setting typed wrong (Free below paid): the Free fee is never read lower than the paid fee, and the rules check
  and the six-hour check report it.
- A plan version saved with the wrong fee: refused ("standard_fee"), per plan.
- An agency agreement: the fee follows the agency owner's plan.
- Custom plans: still the only way below 5%. A custom plan never costs more than the member's standard fee.
- The $10 minimum fee per side still applies.

## Help article

"Get hired on the Free plan" (slug free-until-hired, freelancers, switch engagements), revised in help wave 120
(migration 0881) with seven other guides: Questions freelancers ask, Write a proposal that wins, Freelancer quick
start, Compare proposals and hire, Agreements and signing, Change your plan, Fees, minimums and refunds.

## Settings and switches it uses

- fee.freelancer_free_bps = 750 (new). fee.freelancer_bps = 500 (paid plans). fee.client_bps = 500.
- fee.freelancer_free_from: the first day (set by the migration).
- fl.hire_min_tier = "" (the old rule off). fees.floor_cents_per_party = 1000.
- No new switch: the change is a business rule Stacey asked for, for everyone, and the gate and the fee change in the
  same migration so there is no moment with neither.

## Questions to make it better

Asked 2026-12-24 with recommended answers; Stacey: "Build with your answers".

1. When is the fee fixed? At signing, from the plan the freelancer holds then. One who upgrades first gets 5%.
2. Does upgrading later lower the fee on a signed job? No. The next job gets 5%.
3. Monthly and standing work signed on Free? It keeps 7.5% until a new agreement is signed.
4. Agreements already waiting at the old rule? They keep the 5% written in them and can be signed right away.
5. The attorney fee? 5% on every plan.
6. The $10 minimum fee per side? Stays.

7. A freelancer in the free 7 day Pro trial counts as Pro, so a job they sign during the trial pays the paid plans' fee for its whole life. Keep that, or charge the Free plan's fee during the trial? (Raised by the AI review, issue 162.)
   Answer, Stacey 2026-12-26: "keep 5% during the trial". Nothing changes in the code: a trial is a paid plan for the fee.

## Success looks like

- Freelancer on Free: opens a job, reads the note with both dollar amounts, signs with no subscription; the agreement shows 7.5%.
- Freelancer on a paid plan: no note, 5%.
- Free, then a paid plan before signing: "Update my fee to 5%" writes a new version at 5%.
- Attorney: 5%, no word about the freelancer's plan.
- Owner: admin Plans shows 7.5% on Freelancer Free and 5% elsewhere; a draft with another fee is refused.
- Check the results: the signed job's fee does not move when the plan changes.

## Known and left as they are (second review, 2026-12-24)

- The proposal form's note uses the member's own plan. An agency team member on Free who proposes for the agency reads
  7.5% although the agency's agreements follow the owner's plan (Business, 5%).
- The agency split screens and the custom plan screens compare against the paid plans' fee. They differ only for an
  agency owner on Free, which the plans do not allow, and for a custom plan given to a freelancer on Free.
- Restoring an old version of the Freelancer Free plan that shows 5% is refused by the fee guard.
- Running migration 0880 a second time adds two keys twice in one function's text; the result is the same.

## Follow-up after the release (2026-12-26, AI review 162)
- The help guide "Get hired on the Free plan" reads the paid plans' fee from settings in the button name "Update my fee to ..." (help wave 126, migration 0890_help_free_fee_pct). On screen it reads the same as before.
- tools/rules_check.py (rule one-platform-fee): the Free plan's fee may be shown only where the line, or one of the three lines above it, names the Free plan.
- fee.freelancer_free_from, the first day, is on the Decision Sheet (config/decisions.json).
- Tests added for monthly work, an agency job, a custom plan on Free and three screen messages; the step 153 tests put back the settings they found.
- tests/pw/step98-check-test.js: the timing race in its text() helper that failed GitHub Tests run 51917161802 once is fixed.
- Left as it is: 0880 run a second time would add its signing check twice. It ran once on the site and a migration is never run again.
