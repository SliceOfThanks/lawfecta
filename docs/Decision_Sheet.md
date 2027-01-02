# DELA Decision Sheet

Version DS-1.1, updated 2026-12-24. Built from config/decisions.json.

How to use this sheet: for each line, write Approve, or write the number you want instead. Every value can be changed later in the DELA admin area, and every change is saved with its history.

What the status means:

- **Confirmed**: Confirmed. Decided by Stacey or confirmed in the plan documents.
- **Suggested**: Suggested. The plan documents or Claude suggest it; Stacey has not approved it yet.
- **Open**: Open. Nobody has decided. A suggestion is filled in so Stacey can approve or change it.
- **Needs a gate**: Gate. Needs a lawyer, Stripe or a security check before it can be turned on with real people or real money.

## 1. Plans and prices

Attorneys and freelancers have separate plans. Each side pays its own fee, based on its own plan.

| Plan | Attorney monthly | Freelancer monthly | Fee per side | Status | Your decision |
|---|---|---|---|---|---|
| Free | $0 | $0 | 5% | Confirmed | |
| Plus | $19 | $12 | 5% | Confirmed | |
| Pro | $49 | $29 | 5% | Confirmed | |
| Business (firm / agency) | $99 | $59 | 5% | Confirmed | |

- Yearly prices: Yearly price is 10 times the monthly price (two months free). Status: Confirmed. Your decision: ______

## 2. Plan limits

### Attorney side

| Limit | Free | Plus | Pro | Business | Status | Your decision |
|---|---|---|---|---|---|---|
| Open Flex Gigs at one time | 1 | 3 | 10 | No cap | Confirmed | |
| Saved playbooks | 3 | 15 | 50 | No cap | Confirmed | |
| Team seats included | 1 | 1 | 1 | 3 | Confirmed | |
| Document exports per month (per month) | 3 | 15 | 30 | No cap | Confirmed | |

- Open Flex Gigs at one time: No numerical cap still keeps anti-spam and security safeguards.
- Saved playbooks: Archived documents and the trash do not count. Blocking waits for the switch usage_limits_enforced.
- Team seats included: Business includes three seats, owner included. Extra seats are $15 a month each.
- Document exports per month: One export is one document in a month: downloading the same document again that month, in any format, is free. Counted only while the setting exports.own_library_counts is on.

### Freelancer side

| Limit | Free | Plus | Pro | Business | Status | Your decision |
|---|---|---|---|---|---|---|
| Proposals sent per month (per month) | 5 | 20 | 50 | No cap | Confirmed | |
| Published services at one time | 3 | 5 | 10 | No cap | Confirmed | |
| Running promotions at one time | 0 | 1 | 3 | No cap | Confirmed | |
| Approved pitches to attorneys per month (per month) | 3 | 10 | 25 | 100 | Confirmed | |
| Agency team seats included | 1 | 1 | 1 | 3 | Confirmed | |
| Playbook exports per month (per month) | 0 | 2 | 5 | 15 | Confirmed | |

- Proposals sent per month: Business has no monthly cap but keeps spam and rate limits. Matches stay visible when the allowance runs out.
- Published services at one time: Question 1: original 1/3/10 or revised 3/5/10. Revised shown (recommended).
- Approved pitches to attorneys per month: Separate from the proposal allowance.
- Agency team seats included: Business includes three seats, owner included. Extra seats are $15 a month each.
- Playbook exports per month: Free members still earn the consultation export and the engagement playbook, and can buy single exports. Since step 105 (Stacey 2026-12-01) attorney libraries use att.exports; this allowance is for freelancer and agency libraries.

### Both sides (each side counts its own)

| Limit | Free | Plus | Pro | Business | Status | Your decision |
|---|---|---|---|---|---|---|
| Weighted AI credits per month on Lawfecta's key (attorneys) (per month) | 50 | 300 | 1000 | 2500 | Confirmed | |
| Weighted AI credits per month on Lawfecta's key (freelancers and agencies) (per month) | 50 | 200 | 600 | 1500 | Confirmed | |
| Connected calendars (Google or Outlook) | 1 | 2 | 5 | 10 | Confirmed | |
| Webhook endpoints | 1 | 2 | 5 | 10 | Confirmed | |
| File storage (attorneys) | 1024 | 10240 | 51200 | 204800 | Confirmed | |
| File storage (freelancers and agencies) | 250 | 1000 | 5120 | 20480 | Confirmed | |
| Bring your own AI key (OpenAI or Claude) | Yes | Yes | Yes | Yes | Confirmed | |

- Weighted AI credits per month on Lawfecta's key: Shown to members as Dela AI actions. Credits are weighted by AI cost; they are not a number of playbooks or conversations. Calls on the member's own key do not use credits. values_by_side holds each side's numbers; values is what the committed pricing widget files show (25, 100, 300, 1,000); Stacey updates her installed widgets by hand from docs/handoffs/DELA-AI-Credits-Per-Plan.md and the widget files are not rebuilt (Stacey 2026-12-01). The plans use values_by_side. Attorney Business is shared by the firm. Freelancer and agency seats each count their own. Stacey 2026-11-10: approved for beta; review after one month of real AI cost.
- File storage: values_by_side holds each side's numbers; values repeats the freelancer numbers for older readers. Attorney plans since step 9b (Stacey 2026-11-06), shared by the firm.

## 3. Engagement money

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Minimum platform fee per side, per engagement. Charged once per engagement, not per milestone. Stacey 2026-11-05: kept. The fee is always 5% of the total from each side, with $10 as the floor; at the $250 minimum engagement, 5% is $12.50. | $10 | Confirmed | C-26 | |
| When the attorney fee is charged. Stacey 2026-11-10: charge the attorney's fee with each milestone payment, not at the start. Built 2026-11-11 (docs/briefs/step-14-fee-with-each-milestone.md) behind the switch fee_per_milestone, which is off. The timing is saved on each agreement when it is signed; agreements signed while the switch is off keep the fee at the start. | with each milestone | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: 1A section 20 | |
| How the freelancer fee is spread. Spread across milestones in whole cents; leftover cents go on the last milestone. | proportional rounding on last | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: 1A section 9 | |
| Smallest engagement allowed | $250 | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Longest fixed-fee engagement | 90 days | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Decision Register v1.1, question 2 (90 days recommended) | |
| Longest funded money can wait for acceptance before a Lawfecta Team review | 45 days | Needs a gate | O-02 and G-PAYMENT; suggestion by Claude, needs a payments lawyer | |
| Hourly billing. Not part of launch. | No | Confirmed | C-12 | |
| Payment provider | stripe connect | Confirmed | C-24 | |
| Stripe mode. Stays test until Stacey turns on the live_payments switch. Stacey 2026-11-07: test mode for all testing; the pilot/beta runs with real payments, after the lawyer's review and the steps in docs/LIVE_READINESS.md section 6. | test | Needs a gate | Stacey 2026-10-25 | |
| Client-side fee on every transaction. No plan lowers it. | 5% | Confirmed | Stacey 2026-11-05 | |
| Freelancer-side fee on every transaction, on a paid plan (Plus, Pro, Business). No paid plan lowers it. A freelancer on Free pays fee.freelancer_free_bps. | 5% | Confirmed | Stacey 2026-11-05 | |
| Freelancer-side fee on every transaction, on the Free plan. A freelancer on Free is hired without a subscription and pays this fee. Never below fee.freelancer_bps. The fee is the one written in the agreement the freelancer signs and stays for that job. | 7.5% | Confirmed | Stacey 2026-12-24 (step 153) | |
| First day of the Free plan's freelancer fee. An agreement started before this day keeps the paid plans' fee for a freelancer on Free. An agreement started on or after it uses fee.freelancer_free_bps. | 2026-12-26 | Confirmed | Stacey 2026-12-24 (step 153), released 2026-12-26 | |

## 4. Trials and allowances

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Free trial length | 7 days | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Which plan the trial unlocks | pro | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| When the trial starts. New registrations only, one trial per member. When it ends, trial-only extras stop and the member keeps their data and active work. | registration | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Trials go to members who register on or after. Stacey 2026-11-10: on Live, set this to the Live launch date at the first push. The date here is the test site's. Members who registered before this date do not get a trial. | 2026-11-01 | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Decision Register v1.1 says new registrations only; the start date is a suggestion by Claude | |
| Monthly allowances reset on | calendar month | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: O-10; suggestion by Claude | |
| Time zone for resets and deadlines | America/Los Angeles | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: O-10; Claude guessed Pacific time. Please confirm Lawfecta's time zone. | |
| Do proposals to an attorney's direct invitation use the allowance?. Free answers to invitations encourage fast replies. | No | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: O-10; suggestion by Claude | |
| When a withdrawn proposal gives the allowance back | only if gig canceled or materially changed | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: O-10; suggestion by Claude | |
| Buying extra AI credits | No | Confirmed | C-28 | |
| Buying extra proposals. Later only. | No | Confirmed | C-10 | |
| Price of one standalone export | $9 | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: C-28; price is a suggestion by Claude | |
| Extra team seat on Business, per month. Annual price for extra seats and whether seats add AI, storage or integration allowances are still open. | $15 | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Trial downgrade mode. Dry run lists who the daily job would downgrade or mark converted and changes nothing. Switch to Live in the admin area after 3 clean days on the test site (answer 6). | dry run | Confirmed | Stacey 2026-11-07 (Pro trial answers) | |
| Days before the trial ends to send "Your Pro trial ends in 2 days" | 2 days | Confirmed | Developer notes 2026-11-06 | |
| Hour the daily trial check runs (Pacific). 2:00 AM Pacific. | 2 hour (0 to 23) | Confirmed | Developer notes 2026-11-06 | |
| Areas of law a Free member shows. Areas past the first 3 are hidden at the downgrade, never deleted. | 3 areas | Confirmed | Developer notes 2026-11-06 | |
| BD plan IDs the trial job uses. Only members on 7 or 8 with dela_trial_status active are ever changed. Never changed, even with trial data: attorney plans 5, 12, 13, 14 and the lifetime plans 10, 11 (answer 1). | {'pro': 8, 'free': 3, 'plus': 7, 'agency': 9, 'trial': [7, 8], 'never': [5, 10, 11, 12, 13, 14]} BD plan IDs | Confirmed | Stacey 2026-11-07 (Pro trial answers) | |
| More BD plans that give a Dela AI plan (BD plan number to Dela AI plan). Plan 10 Pro Founding Member ($97 a year, kept while they renew) gives Freelancer Pro. Plan 11 Agency Business Lifetime ($750 once) gives Freelancer Agency Business for life, team seats included. Neither is an attorney plan; neither gets the 7-day trial or the downgrade (trial.bd_plans never). The numbers are the Lawfecta site's (www.lawfecta.co); lawfecta.com has its own numbers, set on Live before launch. | {'10': 'fl_pro', '11': 'fl_business'} BD plan ID to Dela AI plan | Confirmed | Stacey 2026-11-08 | |
| Who gets the daily downgrade summary email. One email on a day with at least one downgrade, listing each member's name, user ID and trial end date. None on other days (answer 8). | stacey@lawfecta.com | Confirmed | Stacey 2026-11-07 (Pro trial answers) | |
| What comes back when a downgraded member upgrades. Stacey 2026-11-10, from the BD plan settings: Plus (7) shows 10 areas of law and Community Articles; Promotions and Videos need Pro. Pro (8) and Agency Business (9) get everything back. What Plus does not allow stays saved and hidden, and comes back on Pro. The plan numbers are the test site's. | {'7': {'areas': 10, 'types': ['article']}, '8': {'areas': None, 'types': ['video', 'promotion', 'article']}, '9': {'areas': None, 'types': ['video', 'promotion', 'article']}} per BD plan: areas shown (null = all) and post types | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Suggested by Claude 2026-11-08 | |
| Post types hidden when a trial member moves to Free. Videos, Promotions and Community Articles are unpublished at the downgrade, never deleted (AI review 0.10.0, payments 6: a setting, not code). | video, promotion, article | Confirmed | Developer notes 2026-11-06 | |
| BD member status value for Active (the trial check sets it after a downgrade). Stacey 2026-11-10: looked up on www.lawfecta.co, Active is status value 2. Check the value on lawfecta.com before the trial check runs there. | 2 | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude 2026-11-08 | |

## 5. Flex Gigs and proposals

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| How long a gig stays open | 14 days | Confirmed | C-11 | |
| Attorney reminders on days | 10, 13 | Confirmed | C-11 | |
| Extensions allowed | 1 | Confirmed | C-11 | |
| Length of the extension | 14 days | Confirmed | C-11 | |
| Reminders before an extended gig closes (days before) | 4, 1 | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: 1A section 15 | |
| Days proposals stay actionable after a gig closes | 7 days | Confirmed | C-11 | |
| Most milestones in one Flex Gig's plan. Milestones past this number are not saved on a gig. The milestones suggested from a document's steps are joined so they fit. | 8 milestones | Suggested | Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had | |
| Allow more than one hire per gig by default | No | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: C-11 | |

## 6. Milestones, review and recurring work

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Passing score for the Dela AI milestone check | 90 out of 100 | Confirmed | C-13 | |
| Days the attorney has to review | 7 days | Confirmed | C-13 | |
| When the review clock starts | submission marked complete and notice delivered | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Decision Register v1.1, question 3 (A recommended) | |
| Cost to the freelancer for a human review | $0 | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Decision Register v1.1, question 4 (B recommended: one free review per milestone) | |
| Target days for a human review | 5 business days | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: O-04 and O-11 | |
| Automatic acceptance when the attorney stays silent. Built behind the admin_acceptance_timeout switch. | switch | Needs a gate | C-13 and G-CONTRACT | |
| Renewal reminder, days before billing | 3 days | Confirmed | C-16 | |
| Automatic retries after a failed renewal | 2 | Confirmed | C-17 | |
| Days between renewal retries | 2, 5 | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 7 | |
| Days a failed renewal stays paused before it ends | 14 days | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 7 | |
| How monthly money is released to the freelancer. The two choose at signing: Weekly units (the default) or One monthly delivery. | weekly units default or one monthly | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 5 | |
| A scope or price change starts next month only if approved at least this many days before billing | 1 days | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 10 | |
| The minimum platform fee per party applies to each paid month. Each month is a separate payment; the higher of 5% and the minimum applies. | Yes | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 13 | |
| Holidays that move a due date to the next business day. In the attorney's time zone. | us federal | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 15 | |
| Longest standing arrangement | 12 months | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 19 | |
| Standing arrangement length unless changed | 6 months | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 19 | |
| Most jobs open at once on a standing arrangement, unless changed | 3 jobs | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 19 | |
| Hours a freelancer has to decline a repeat hire (the attorney is refunded in full) | 24 hours | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 21 | |
| Lowest attorney plan that can set up a standing arrangement | att plus | Confirmed | Stacey 2026-11-06 (step 7c answers), answer 25 | |
| Weekly units in one month when the two choose Weekly units. The last unit covers the rest of the month. Units are how the month is reviewed and paid out, not a weekly cap. | 4 units | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion | |
| Unused monthly capacity rolls into the next month. No rollover. The monthly limit is per month. A 5-week month has the same limit and price. | No | Confirmed | Stacey 2026-11-06 (UX review answers) | |
| Emergency stop: no renewal charges run while this is on. Set from the admin Recurring tab. Reminders and drafting still run; nothing is charged. | No | Confirmed | Brief step 7c (the emergency stop for renewals) | |

## 7. Exports and playbooks

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Free consultation export after a verified attended meeting | 1 per attorney and freelancer pair | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: C-04 and O-08; the count is a suggestion by Claude | |
| What proves a meeting happened | vectera attendance or both confirm | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: O-08; suggestion by Claude | |
| When a hire earns the engagement playbook | first milestone accepted | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: C-04; suggestion by Claude to stop fake minimum-price hires | |
| Anonymous public share links | No | Confirmed | C-30 | |
| Playbook marketplace commission (Phase 1C) | 15% | Confirmed | C-31 | |

## 8. Profiles, reviews and risk

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Freelancers reconfirm availability every | 14 days | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: 1A section 7 | |
| Recent activity window | 30 days | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: 1A section 7 | |
| When reviews publish | immediately | Confirmed | C-18 | |
| Days a reviewer can edit a review | 14 days | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: 1A section 24; suggestion by Claude | |
| After a first lost chargeback | manual reinstatement review | Confirmed | C-19 | |
| After a second verified chargeback. Counting rules need a lawyer. | termination review | Needs a gate | C-20 | |
| Dispute notice period | 14 calendar days | Confirmed | C-22 | |
| Days the other side has to answer a dispute. A warning goes out on the last day; if there is still no answer the opener's request is granted at the end of the notice period. | 5 calendar days | Confirmed | Stacey 2026-11-08 (step 11 brief) | |
| Days of a dispute when both sides are reminded to settle | 7, 12 | Confirmed | Stacey 2026-11-08 (step 11 brief) | |
| Business days for the Lawfecta Team to decide a dispute. Asking a question pauses the clock until it is answered. | 10 business days | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude 2026-11-08 (step 11 brief) | |
| Grant the opener's request when the other side never answers | Yes | Confirmed | Stacey 2026-11-08 (step 11 brief) | |
| Refund the attorney's platform fee when a dispute sends money back. Only the milestone amount is refunded; the freelancer fee applies only to the part released. This is for agreements with the fee at the start. On agreements with the fee charged with each milestone payment (step 14, Stacey 2026-11-11) the refunded part takes back the same share of that milestone's fee. | No | Confirmed | Stacey 2026-11-08 (step 11 brief) | |
| Lost disputes that place a review hold on a member. The hold blocks new engagements until the Lawfecta Team releases it. | {'count': 3, 'months': 12} lost disputes within months | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude 2026-11-08 (step 11 brief) | |
| Lawfecta-funded freelancer protection | No | Confirmed | C-21 | |
| Import from LinkedIn: imports that use no Dela AI actions, for each member and side. An attorney workspace and a freelancer workspace each have their own. An import on the member's own AI key does not use it up. Stacey's "go" approved the brief's words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages". | 1 imports | Confirmed | Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude) | |
| Import from LinkedIn: Dela AI actions for each import after the free ones. On Lawfecta's key only. Nothing is counted on the member's own key. Stacey's "go" approved the brief's words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages". | 2 credits | Confirmed | Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude) | |
| Import from LinkedIn: imports a member may make in a day, for each side. Only imports that gave a draft are counted. The day is the last 24 hours. Stacey's "go" approved the brief's words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages". | 5 a day | Confirmed | Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude) | |
| Import from LinkedIn: the largest PDF. A larger file is refused with the reason. Stacey's "go" approved the brief's words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages". | 5 MB | Confirmed | Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude) | |
| Import from LinkedIn: the most pages a PDF may have. A longer file is refused with the reason. Stacey's "go" approved the brief's words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages". | 15 pages | Confirmed | Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude) | |
| Bar license: how many times a day an attorney can change the state bar link on one license. Each change is written to the license history. The same link saved again does not count. Listed here after AI review 161. | 10 changes | Suggested | Step 154 brief (suggested by Claude) | |

## 9. Platform rules decided by Stacey

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Confidential client information. Notice where people type or upload, plus a warning when text looks like client information. | not allowed member responsible | Confirmed | Stacey 2026-10-25 | |
| Booking outside Lawfecta | No | Confirmed | Stacey 2026-10-25 | |
| Native booking syncs with Google and Outlook. Which plans get it is in the limits table (connected calendars). | Yes | Confirmed | Stacey 2026-10-25 | |
| AI used on Lawfecta's key | openai | Confirmed | Stacey 2026-10-25 | |
| If the main AI fails, use the secondary AI. On Lawfecta's key only. Starts off; the owner turns it on in the admin area, AI and files, AI models. | No | Confirmed | Stacey 2026-12-13 (step 133: the secondary steps in automatically) | |
| The secondary AI steps in only when the main AI failed within this many seconds | 40 seconds | Open | Claude 2026-12-14 (step 133 brief, acceleration mode) | |
| Days a newly released model is marked "New" in the model list | 14 days | Open | Claude 2026-12-14 (step 133 brief, acceleration mode) | |
| Keys members can bring | openai, anthropic | Confirmed | Stacey 2026-10-25 | |
| Online meetings | videosdk | Confirmed | Stacey 2026-11-13 (was Vectera, 2026-10-25) | |
| Recording a meeting | both people consent | Needs a gate | Stacey 2026-10-25; some states require everyone's consent | |
| Using transcripts to improve Dela AI | separate opt in | Needs a gate | C-02 and Stacey 2026-10-25 | |
| Talk of taking work off the platform. No automatic penalty. | flag for lawfecta team review | Confirmed | Stacey 2026-10-25 | |
| Who sends Dela AI email | brevo | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Stacey 2026-10-25; Claude is checking whether BD can be triggered from Supabase | |
| Page on the Lawfecta website where a member changes the email they sign in with. Dela AI's Account and security card links here. Sign-in belongs to the Lawfecta website; Dela AI never stores a password. |  | Confirmed | Stacey 2026-11-12: the page opens the whole Brilliant Directories member dashboard, which members should not be sent into | |
| Page on the Lawfecta website where a member changes their password. Dela AI's Account and security card links here. |  | Confirmed | Stacey 2026-11-12: the page opens the whole Brilliant Directories member dashboard, which members should not be sent into | |
| Page on the Lawfecta website that emails a password reset. Dela AI's Account and security card links here. |  | Confirmed | Stacey 2026-11-12: for a signed-in member the page lands in the Brilliant Directories member dashboard | |
| The Lawfecta login page offers Sign in with Google. When true, the Account and security card says where a Google member manages their password. | Yes | Confirmed | Checked on www.lawfecta.co/login 2026-11-12 | |
| Postal address shown at the bottom of every Dela AI email. U.S. email law asks for a postal address on reminder and alert emails. Those emails also carry an unsubscribe link; emails about the account, payments and signed work always arrive. | Lawfecta, 967 Kendall Dr Ste A, #271, San Bernardino, CA 92407 | Confirmed | Stacey 2026-11-11 | |
| Who can open Dela AI. Change to everyone when a phase launches. | access list | Confirmed | Stacey 2026-10-25 | |

## 10. Agencies

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Lowest freelancer plan that can join an agency's bench. Free freelancers see Plus plan or higher required to join a bench. | fl plus | Confirmed | Stacey 2026-11-05 (agencies brief, step 7d) | |
| Days a bench invitation stays open (time to upgrade and accept) | 30 days | Confirmed | Stacey 2026-11-05 (agencies brief, step 7d) | |
| The Lawfecta Team checks the agency's business name and state once before its first gig goes live | Yes | Confirmed | Stacey 2026-11-05 (agencies brief, step 7d) | |
| Agencies may use subcontractors when the agreement discloses it. Replaces the Phase 1A roles table rule against auto-approved subcontracting. | Agencies may use subcontractors when the agreement discloses it. No approval for each person is needed. The attorney can opt out per engagement and always sees who is working on it. | Confirmed | Stacey 2026-11-05 (agencies brief, step 7d) | |
| An agency's monthly proposals allowance | shared across the whole agency | Confirmed | Stacey 2026-11-05 (agencies brief, step 7d) | |
| Extra seats beyond the plan. In-app purchase stays behind the agency_extra_seats switch (off). | The Lawfecta Team raises one agency's seat limit by hand; BD bills extra seats until Dela AI can | Confirmed | Stacey 2026-11-05 (agencies brief, step 7d) | |
| Fees on an agency's own gig | The agency pays the 5% client-side fee. If the hired freelancer is on its bench, the agency also pays the 5% freelancer-side fee and the bench member pays none; a freelancer not on its bench pays the usual 5%. | Confirmed | Stacey 2026-11-05 (fee answers) | |
| Fees on a split milestone (attorney work assigned to a bench member). Example: $1,000 at 30/70: the agency gets $300 minus $50 = $250, the bench member $700. | The attorney pays the usual 5% client fee. The agency pays the whole 5% freelancer-side fee from its share. The bench member gets their full share. | Confirmed | Stacey 2026-11-05 (fee answers) | |
| Smallest agency share of a bench member's work. Never below the freelancer-side fee. | 5% | Confirmed | Stacey 2026-11-05 (fee answers) | |
| Largest agency share of a bench member's work | 50% | Confirmed | Stacey 2026-11-05 (fee answers) | |
| Open gigs an agency can have at once (0 means no limit). Agencies part 2c. | 0 gigs | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion: the same as Attorney Business (no limit) | |
| Documents an agency can keep in its Library (0 means no limit). Agencies part 2c. | 0 documents | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion: the same as Attorney Business (no limit) | |
| On an agency's own gig, a bench member pays no freelancer fee; the agency pays it | Yes | Confirmed | Stacey 2026-11-05 (fee answer 5) | |
| Share of an agency gig's words found in one of its engagements that flags it as a copy. Agencies part 3. Only gigs not linked to that engagement are flagged. The flag goes to the Lawfecta Team; the gig still posts. | 0.6 share | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion | |

## 11. Guided setup and Automate or delegate

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Most recommendations in one Automate or delegate review. Ranked only by time saved. | 5 recommendations | Confirmed | Stacey 2026-11-06 (step 4d answers) | |
| Credits for one Automate or delegate review (Lawfecta's key only). One review per approved version, reused until the document changes. | 2 credits | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion | |
| Low end of the hourly rate Dela AI uses to suggest a delegated gig's budget. Used until Lawfecta has enough hires to work out real rates for a skill. | 4000 cents an hour | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion | |
| High end of the hourly rate Dela AI uses to suggest a delegated gig's budget. Used until Lawfecta has enough hires to work out real rates for a skill. | 7500 cents an hour | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion | |
| Days after sign-up for reminder emails about unfinished setup steps (empty turns them off). For the onboarding widget, after the MVP launch. | 2, 7 | Confirmed | Stacey 2026-11-06 (step 4d answers) | |
| Tool readings per firm that do not use the member's Dela AI actions. Reading is free at onboarding so the first document can name the real steps. After this many, "Read again" uses Dela AI actions like any other AI task. | 20 readings | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Most help pages Dela AI reads for one tool at a time. The help home page and the pages on matters, contacts, documents, billing and the like. | 5 pages | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Most help pages Dela AI reads for one firm in a day. Keeps the cost known and stops a loop of "Read again". | 60 pages | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Largest part of one help page Dela AI reads. The rest of a longer page is not read. | 600 KB | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Longest Dela AI waits for one help page | 8 seconds | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Longest Dela AI spends reading one tool's help pages | 60 seconds | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Most redirects Dela AI follows for one help page. Each one is checked again: public https addresses only. | 3 redirects | Suggested | Claude 2026-11-29 (step 96b-2, acceleration mode) | |
| Largest file the Lawfecta Team adds as material for a tool. The same as the file storage limit and the most Dela AI can send to speech to text at once. A longer video goes in as its transcript or captions file. | 25 MB | Suggested | Claude 2026-11-29 (step 96b-3, acceleration mode) | |
| Most materials (files, links and notes) for one tool | 20 materials | Suggested | Claude 2026-11-29 (step 96b-3, acceleration mode) | |
| Most minutes of one video or recording Dela AI learns from. What is said after this is not used. | 90 minutes | Suggested | Claude 2026-11-29 (step 96b-3, acceleration mode) | |
| How often Dela AI reviews what it knows about each tool. Dela AI reads each confirmed help site again, with its changelog, release notes and roadmap, and updates the note every firm uses. | 6 months | Suggested | Stacey 2026-11-29 (every 6 months) | |
| Most pages Dela AI reads for one tool in a review. The help home page, its main topic pages and the changelog, release notes, what's new and roadmap pages. | 8 pages | Suggested | Claude 2026-11-29 (step 96b-3, acceleration mode) | |
| Most Lawfecta spends on AI in one review run. Reviews are free for firms. The tools not reviewed when the cap is reached wait for the next day. | $3 | Suggested | Claude 2026-11-29 (step 96b-3, acceleration mode) | |
| Dela AI actions one "Find it for me" uses. Shown before every use. Charged only when Dela AI found a help site and started reading it. A member on their own AI key uses that key and no Dela AI actions. | 1 actions | Suggested | Stacey 2026-12-12 (step 122c, "Find it for me") | |
| Most web addresses Dela AI looks at in one "Find it for me". Only public https addresses are looked at, best match first. | 5 addresses | Suggested | Stacey 2026-12-12 (step 122c, "Find it for me") | |
| Most "Find it for me" searches for one firm in a day. Keeps the cost known and stops a loop of searches. | 20 searches | Suggested | Stacey 2026-12-12 (step 122c, "Find it for me") | |
| Free answers a member can get from the Dela AI guide each day. Lawfecta's key; does not use Dela AI actions. The work the guide leads to counts as usual. | 20 answers a day | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Stacey 2026-11-09 (step 13 brief) | |
| Hours the Dela AI guide stays closed after the member pauses it. It opens sooner when something new needs the member, such as a new gig that fits. | 24 hours | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Stacey 2026-11-09 (step 13 brief) | |
| New gig alerts a freelancer can get each day. One alert per gig per freelancer. | 3 alerts a day | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Stacey 2026-11-09 (step 13 brief) | |
| Match reasons a gig needs before a freelancer is alerted | 2 reasons | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Stacey 2026-11-09 (step 13 brief) | |
| New gig alerts start on (guide, email and Notices). Each member can turn each channel off. | Yes | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Stacey 2026-11-09 (step 13 brief) | |

## 12. UX Phase 4: approved version, AI helpers, appearance

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Dela AI actions for one run of "✦ Check the scope" on a gig draft (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Compare these proposals" (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 2 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Check this for me" on an agreement (attorney or freelancer) (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 2 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Improve acceptance criteria" on a milestone (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Check monthly scope" (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Check my proposal" (freelancer) (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Check these steps" in a document (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Improve this section" in a document (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Explain these findings" on the quality check (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Help me describe my firm" (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Improve my request" in Ask Dela AI (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Help me find a fit" in Talent (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Draft an agenda" for a meeting (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Dela AI actions for one run of "✦ Help me write a review" (Lawfecta's key only). 1 for short helpers, 2 for comparing proposals and checking an agreement. No free first try. Nothing on the member's own key. | 1 credits | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Most proposals compared at once by "✦ Compare these proposals". Keeps one comparison inside one Dela AI run. | 10 proposals | Confirmed | Stacey 2026-11-10 (undecided numbers answers); was: Claude suggestion | |
| Starting appearance for every member (light, dark or device). Members change it in the account menu: Match my device, Light or Dark. The same choice in the admin area. | light | Confirmed | Stacey 2026-11-06 (Phase 4 answers) | |
| Questions Dela AI may ask in one chat, while building a document, that do not count as a Dela AI action. Only a short answer that ends with a question about the document is free. After that each answer counts as one Dela AI action. 0 makes every answer count. Not used by the chat beside a document since step 125 (Stacey 2026-12-13: questions there are free until the month's limit is used). | 8 questions | Suggested | Claude 2026-12-11 (step 118a), waiting for Stacey | |
| Free questions from Dela AI for one member in one calendar month, over all chats. Stops a member from opening new chats to keep the questions free. 0 makes every answer count. | 60 questions | Suggested | Claude 2026-12-11 (step 118a), waiting for Stacey | |
| Longest answer from Dela AI that can be a free question. A longer answer counts as one Dela AI action, so a full answer can never pass as a question. | 700 characters | Suggested | Claude 2026-12-11 (step 118a), waiting for Stacey | |
| Earlier messages of a document's chat that Dela AI is given with each new message. More messages let Dela AI remember more of the chat and make each answer cost more to produce. 0 gives it no earlier messages. The free questions in this chat use the three settings of the conversation in Ask Dela AI (ai.conversation.*). | 12 messages | Suggested | Claude 2026-12-12 (step 119h, the guiding chat), waiting for Stacey | |
| Parts of a document (steps or sections) one draft from Dela AI may change. A plain answer such as "the receptionist does every step and the attorney approves" changes the owner, the roles and the steps. All parts are added as one version and undone together. | 4 parts | Suggested | Claude 2026-12-13 (step 125), acceleration mode | |
| Other parts Dela AI may suggest working on next after a draft. Shown under the draft as "Work on ... next" buttons. A button opens the chat on that part, and Dela AI speaks first. 0 shows none. | 3 parts | Suggested | Claude 2026-12-13 (step 125), acceleration mode | |
| Pictures a member may attach to one message in the chat beside a document. Each picture goes through the same upload and client information check as a picture in a step. Pictures make an answer cost more to produce. | 3 pictures | Suggested | Claude 2026-12-13 (step 125), acceleration mode | |
| The chat beside a document says how many free questions are left once this many or fewer are left this month. Above this number the chat says nothing about free questions. At 0 it says Dela AI now writes a draft from what the member told it. | 10 questions | Suggested | Claude 2026-12-13 (step 125), acceleration mode | |
| A message with pictures may be a free question from Dela AI. Off: when a message has pictures, a short question from Dela AI uses 1 Dela AI action on Lawfecta's key, because a picture costs much more to read. A draft that cannot be used stays free either way. | No | Suggested | Claude 2026-12-13 (step 125), acceleration mode | |
| Most training text, in characters, Dela AI is sent for one answer. The Live training entries of the chat's categories are cut to this length together. State rules are sent in full after them. | 6000 characters | Suggested | Claude 2026-12-12 (step 122b), waiting for Stacey | |
| Most top-level categories one chat with Dela AI can use training material from. Dela AI picks the categories from the conversation and shows them as its focus. The member can change them. | 2 categories | Suggested | Claude 2026-12-12 (step 122b), waiting for Stacey | |
| Shortest document, in characters of its own text, that the independent review "Can someone new follow this?" reads. A shorter document gets "Review incomplete: not enough written yet" with no AI call and no Dela AI action used. 0 reviews any document. | 200 characters | Suggested | Claude 2026-12-11 (step 121), waiting for Stacey | |
| Weights of the eight review criteria in the score of the independent review (they add up to 100). Used only when the switch independent_review_score is on. Sufficient counts in full, partial counts half, missing or contradictory counts nothing, and a criterion that does not apply is left out. | {'outcome': 15, 'trigger': 15, 'roles': 15, 'sequence': 20, 'exceptions': 15, 'timing': 5, 'quality': 10, 'resources': 5} points | Suggested | Stacey's handoff 2026-12-11 (proposed weights, to be validated before the score is shown) | |
| Words shown beside the score of the independent review: the lowest score for each. 90 to 100 reads Ready, 75 to 89 Nearly ready, 50 to 74 Needs work, and anything lower Not ready. A blocking gap caps the words at Needs work whatever the score. | {'ready': 90, 'nearly_ready': 75, 'needs_work': 50} points | Confirmed | Stacey 2026-12-12 (step 119f, four bands) | |

## 13. Security and sensitive data

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Remind members before client details go to Dela AI on Lawfecta's key. Turn off once OpenAI approves Zero Data Retention (docs/RUNBOOK.md). Never shown when the member uses their own AI key. | Yes | Confirmed | Stacey 2026-11-07 (step 9c answers) | |
| Page notice when client details are allowed (sensitive data rule). Shown instead of data.notice_text while the switch client_details_allowed is on for the member. | Dela AI is for operations work. Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Keep it in your own storage. To share it with someone working on a job, add a secure link to the job, never to Dela AI. You are responsible for what you enter. | Confirmed | Stacey 2026-11-07 (step 9c answers) | |

## 14. Refer and earn

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Credit to an attorney who refers someone, per paid sign up. Lands on the Attorney side of the person who referred. | $25 | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Welcome credit for a new member who will use the Attorney side | $25 | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Credit to a freelancer who refers someone, per paid sign up. Lands on the Freelancer side of the person who referred. | $25 | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Welcome credit for a new member who will use the Freelancer side | $25 | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Most referral credit one person can earn per side in a year. A reward past the cap is cut to what is left. | $500 | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Days a new member must stay on a paid plan before rewards are earned. Covers the refund window. | 30 days | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Days after BD sign up a new member has to enter who invited them. Stops existing members from claiming. | 30 days | Suggested | Claude 2026-11-30 | |
| Days a referral has to reach a paid plan before it expires | 120 days | Suggested | Claude 2026-11-30 | |
| Claims on one code in a day before new claims wait for a Lawfecta Team review | 10 | Suggested | Claude 2026-11-30 | |
| Affiliate commission on the first payment (set in Partnero; kept here as the record) | 20% | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Months after Dela AI opens before unused referral credit expires | 12 months | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| What referral credit can be spent on. Never cash, never paid out, not transferable. | dela plans | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Days a browser remembers an invite code | 60 days | Suggested | Claude 2026-11-30 | |
| Page invite links open. A new public page on the website (www.lawfecta.co/invite). | /invite | Suggested | Claude 2026-11-30 | |
| BD page where new members join. The public page that lists every plan. | /join | Confirmed | STATUS 2026-11-12: /join lists all eight plans | |
| Tell Partnero about affiliate referrals and first payments. Turn on after the Partnero account exists and PARTNERO_API_KEY is in Supabase. | No | Open | Claude 2026-11-30 | |

## 15. Tech catalog

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Published CSV link of the Tech catalog Google Sheet's "Tools" tab (empty: Dela AI does not read a sheet). Saved by the owner on the Tech catalog page. Only a docs.google.com spreadsheet link published as CSV is accepted. Not a secret: the catalog is public product information. |  | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |
| How often Dela AI reads the Tech catalog Google Sheet. "Read the sheet now" on the Tech catalog page reads it at once. | 60 minutes | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |
| Most tools one read of the Google Sheet may remove before it waits for the Team to confirm. A deleted row or a sorting mistake in the sheet never empties the catalog: a read that removes more waits for "Confirm and replace the catalog". | 3 tools | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |
| Web address of the Apps Script that writes members' suggested tools on the sheet's "Suggested by members" tab (empty: not sent). Only a script.google.com web app address is accepted. The suggestions are also listed on the Tech catalog page. |  | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |
| Largest Tech catalog sheet Dela AI reads. The same as the largest CSV upload. A larger sheet is not read and nothing changes. | 1024 KB | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |
| Longest Dela AI waits for Google to send the Tech catalog sheet | 20 seconds | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |
| Most suggested tools Dela AI sends to the sheet in one go. The rest go with the next read. | 50 suggestions | Suggested | Claude 2026-12-01 (catalog in a Google Sheet, acceleration mode) | |

## 16. Library

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Source files Dela AI suggests once an area is chosen. The best matches in the chosen area, before the member searches. "Find more in this area" shows the rest. | 3 files | Confirmed | Stacey 2026-12-08 (Library handoff: at most three suggestions) | |
| Source files a member can choose for one draft. A request with more is refused. The server checks each file again when Dela AI drafts. | 3 files | Confirmed | Stacey 2026-12-08 (Library handoff: up to three selected files for this release) | |
| Files on one page of "Find more in this area". A short list with pages, as the handoff asks. | 10 files | Suggested | Claude 2026-12-09 (step 109b brief, acceleration mode) | |
| Results in each group (Playbooks, Files) of one Library search. More matches show "More results: add a word to narrow the search". | 50 results | Suggested | Claude 2026-12-09 (step 109b brief, acceleration mode) | |
| Times one person may click "Ask Dela AI to suggest an area" in a day on Lawfecta's key. Counted per person per day (UTC). The suggestion made with a new draft is not counted. Members on their own key have no cap. | 20 suggestions | Suggested | Claude 2026-12-09 (step 109b review: the free suggestion needs a cap) | |
| Longest wait for Dela AI's area answer. After this the draft is kept without an area and the member chooses one. | 20 seconds | Suggested | Claude 2026-12-09 (step 109b review) | |
| Dela AI actions for one area suggestion. Lawfecta's key only. 0 means the suggestion is free; nothing is reserved or counted. Nothing on the member's own key. | 0 credits | Suggested | Claude 2026-12-09 (step 109b brief, question 1: it rides on a draft the member already pays for) | |
| Most items in one checklist. A checklist with more items cannot be approved. Dela AI keeps items short: one action each. | 100 items | Confirmed | Stacey 2026-12-08 (Library handoff, step 109c brief) | |
| Longest checklist item. A longer item is flagged by the quality check and blocks approval until it is shortened. | 200 characters | Confirmed | Stacey 2026-12-08 (Library handoff, step 109c brief) | |
| Choices for "Check this rule again every" under Timing. The numbers of months offered for a document's time rules. "No reminder" is always offered. A value that is not on this list is not saved. | 6, 12 | Suggested | Plan of 2026-12-12 (section W), waiting for Stacey's yes | |
| Most roles in one document. A document that already holds this many roles takes no more: the role picker says so and asks to remove one first. | 20 roles | Suggested | Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had | |
| Longest name of a role. A longer name is cut to this length when it is typed or saved, in a document and in the firm profile. | 60 characters | Suggested | Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had | |
| Most roles in a firm profile. When the firm profile already holds this many roles, "Save this role for the firm" is refused with a plain line that names the number. Saving the firm profile keeps the first roles up to this number. | 30 roles | Suggested | Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had | |
| Most time rules in one document. Time rules past this number are not saved. | 30 time rules | Suggested | Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had | |
| Most triggers in one document. Triggers past this number are not saved. | 20 triggers | Suggested | Claude 2026-12-13 (AI review, limits read from settings), waiting for Stacey; the number the code had | |
| Job titles for the member categories in the role picker. A category name and the job title its role gets, for example {"Paralegal Services":"Paralegal"}. A category that is not listed keeps its own name. | {} | Open | Plan of 2026-12-12 (section Y), waiting for Stacey's list | |
| Dela AI actions for one "Suggest milestones from the checklist". same_as_gig_draft means it costs what the gig draft costs (ai.credits.chat), read when it runs. A number here replaces it. Lawfecta's key only; nothing is counted on the member's own key. | same as gig draft | Confirmed | Stacey 2026-12-08 (step 109c brief, question 10: the same as drafting milestones today) | |
| Suggestions in one "What am I missing?" answer. Dela AI is asked for this many and the list is cut to it. Kept between 1 and 8. | 5 suggestions | Confirmed | Stacey 2026-12-11 | |
| Days a Library invitation link works. After this the invitation shows as expired and the administrator sends a new one. The link works once. | 14 days | Confirmed | Stacey 2026-12-11 | |
| Most Library invitations waiting at once in one Library. An administrator cancels one before sending another. Waiting invitations also hold a seat or a guest place. | 10 invitations | Confirmed | Stacey 2026-12-11 | |
| Dela AI actions for drawing a swimlane chart with Dela AI. "✦ Draw it with Dela AI" on a Workflow document. Lawfecta's key only; nothing on the member's own key. A chart Dela AI could not draw costs nothing. "Use my stages" is free. | 2 credits | Confirmed | Stacey 2026-12-13 (approved in the step 126 chat) | |
| Dela AI actions for one change to a swimlane chart in the chat. Each message sent in "Change the chart with Dela AI". Lawfecta's key only; nothing on the member's own key. An answer Dela AI could not use costs nothing. | 1 credits | Confirmed | Stacey 2026-12-13 (approved in the step 126 chat) | |
| Most lanes (roles) in one swimlane chart. "+ Lane" stops at this number, and a chart Dela AI draws is cut to it. | 12 lanes | Suggested | Claude 2026-12-13 (step 126 brief), waiting for Stacey | |
| Most stages (columns) in one swimlane chart. "+ Stage" stops at this number, and a chart Dela AI draws is cut to it. | 20 stages | Suggested | Claude 2026-12-13 (step 126 brief), waiting for Stacey | |
| Most boxes in one swimlane chart. Steps and decisions together. "+ Box" and "◇ Decision" stop at this number, and a chart Dela AI draws is cut to it. | 80 boxes | Suggested | Claude 2026-12-13 (step 126 brief), waiting for Stacey | |
| Most arrows in one swimlane chart. "→ Connect" stops at this number, and a chart Dela AI draws is cut to it. | 120 arrows | Suggested | Claude 2026-12-13 (step 126 brief), waiting for Stacey | |
| Longest text in one box of a swimlane chart. A longer text is cut to this length when it is typed or when Dela AI draws the chart. | 120 characters | Suggested | Claude 2026-12-13 (step 126 brief), waiting for Stacey | |
| Most documents under one Library heading. A heading is one process in order. A longer list is refused with a plain message; with the setting missing nothing is saved. | 50 documents | Open | Claude 2026-12-14 (step 127 brief, acceleration mode) | |
| Steps in one SOP before Dela AI suggests splitting it. An SOP with more steps than this gets a suggestion in the Review tab to split it into SOPs in one Playbook. Advice only: it never blocks approval. With the setting missing the suggestion is not made. | 15 steps | Confirmed | Stacey 2026-12-17 (step 134 brief, question 4: use your recommendations) | |
| Background writing: seconds the page waits for a quick answer before the writing goes to the background. A request that is refused at once (no firm profile, no name, the Library is full) still answers at once. Anything slower goes to the background. | 3 seconds | Open | Claude 2026-12-21 (step 143 release 2, acceleration mode) | |
| Background writing: seconds before a writing that has not finished is reported as failed. The member is told nothing was saved and can click the Generate button again. | 360 seconds | Open | Claude 2026-12-21 (step 143 release 2, acceleration mode) | |
| Background writing: seconds without a sign from the member's browser before Dela AI also sends the email. While a Dela AI page is open the browser checks every few seconds, and the member gets the pop-up and the notification. The email goes only when the member has left. | 20 seconds | Open | Claude 2026-12-21 (step 143 release 2, acceleration mode) | |
| Background writing: the wait shown to the member until Dela AI has measured real writings. With at least 3 finished writings, the wait shown is the middle value of the newest 20, rounded to 5 seconds. It was 60 until Stacey's agent report of 2026-12-22, where the real waits were 75 to 85 seconds. | 90 seconds | Open | Claude 2026-12-21 (step 143 release 2, acceleration mode); 90 since 2026-12-23 | |
| Background writing: seconds after the timeout in which a first writing may still end, so a new click waits for it and nothing is written twice. After this time a new click starts the writing again, unless the document was saved after all: then that document opens. | 240 seconds | Suggested | Claude 2026-12-23 (step 143 fix 1, AI review 144) | |
| Background writing: days a finished writing's record is kept before it is removed. The record holds the document's title and Dela AI's answer. The document itself stays in the Library; only the record of the writing is removed. | 30 days | Suggested | Claude 2026-12-23 (step 143 fix 1, AI review 144) | |
| Background writing: failed reads in a row before the page stops asking and tells the member to look in the Library or Notifications. The page asks every 4 seconds while Dela AI writes, so 5 is about 20 seconds without an answer. Dela AI writes on; only the page stops waiting. | 5 reads | Suggested | Claude 2026-12-23 (step 143 fix 1, AI review 144) | |
| Quick answers Dela AI asks for before it writes a draft from a chat. The points on the card "Quick answers before I write it" in Ask Dela AI. Each one is optional and "Write it now" is always there. With the setting missing the card is not shown and the draft is written at once. | 5 points | Suggested | Claude 2026-12-21 (step 142 brief, Stacey's go) | |
| Points one "Finish this with Dela AI" pass covers, and parts of the document it may change. What is left after that many is counted and stays for the next pass. All answers are added as one version and undone together. With the setting missing the pass is not offered. The ordinary chat beside a document keeps its own limit (documents.chat.max_parts). | 12 parts | Suggested | Claude 2026-12-21 (step 142 brief, Stacey's go) | |
| Dela AI actions to prepare the quick answers card before a draft from a chat (Lawfecta's key only). Dela AI actions used to prepare the quick answers card (0 = none). Stacey decides. Writing the draft counts as it always has. With the setting missing the card is not shown and the draft is written at once. If this goes above 0, change the help articles finish-a-draft-with-dela-ai and build-a-playbook-with-dela. On a member's own key or the firm's key this number does not apply (step 142 fix 1). | 0 credits | Confirmed | Stacey 2026-12-23 (keep 0; with a member's own AI key the call runs on that key, counts no action and has no daily number) | |
| Dela AI actions to prepare the questions of one "Finish this with Dela AI" pass (Lawfecta's key only). Dela AI actions used to prepare the questions of the finishing pass (0 = none). Stacey decides. Writing the answers into the document counts as one draft in the chat beside a document, as it always has. With the setting missing the pass is not offered. If this goes above 0, change the help articles finish-a-draft-with-dela-ai and build-a-playbook-with-dela. On a member's own key or the firm's key this number does not apply (step 142 fix 1). | 0 credits | Confirmed | Stacey 2026-12-23 (keep 0; with a member's own AI key the call runs on that key, counts no action and has no daily number) | |
| Times a day one member can have Dela AI prepare quick answers or finishing questions without using an action. How many times a day one member can have Dela AI prepare quick answers or finishing questions without using an action. Past that number the draft is written at once with no card, and the finishing pass asks its questions without Dela AI's suggestions. With the setting missing neither is offered. On a member's own key or the firm's key this number does not apply (step 142 fix 1). | 30 times | Confirmed | Stacey 2026-12-23 (keep 30; with a member's own AI key the call runs on that key, counts no action and has no daily number) | |

## 17. Community articles

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Longest community article, in characters (with its marks). About 3,000 words. | 20000 characters | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Shortest community article that can be published, in characters. A draft can be shorter. Counted without the marks. | 40 characters | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Pictures in one community article | 10 pictures | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Videos in one community article. YouTube, Vimeo and Loom only. | 5 videos | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Largest picture in a community article. PNG or JPG. | 5120 KB | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Article pictures one member can upload in a day. Counted per member per day (UTC). Stops Dela AI being used as free picture hosting. | 30 pictures | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Hours an uploaded picture shows before it is saved in an article. After that a picture shows to others only while a published article holds it. The author still sees pictures of their own drafts. Pictures of a deleted article are removed. | 24 hours | Suggested | Claude 2026-12-10 (step 114 brief, acceleration mode) | |
| Lawfecta Team reviews community articles before they go live. Match the website's Post Approval rule for Community Article (My Content > Edit Post Settings), which Dela AI cannot read. On: an article from Dela AI goes to the website as a draft and shows "Waiting for review" until the Team approves it in Manage Posts. | Yes | Confirmed | Stacey 2026-12-11 (step 117) | |

## 18. Promotions

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Longest promotion title, in characters | 100 characters | Confirmed | Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief) | |
| Longest promotion text, in characters. About 100 words. | 600 characters | Confirmed | Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief) | |
| Longest promotion code, in characters. Letters, numbers and dashes. | 30 characters | Confirmed | Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief) | |
| Latest end date of a promotion, in days from today. Every promotion has an end date, so none stays up forever. | 365 days | Confirmed | Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief) | |
| Current promotions one freelancer can have at a time. Ended and removed promotions do not count. | 5 promotions | Confirmed | Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief) | |

## 19. Talent profile

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Freelancer profile, new design: how many services the Overview shows before "All services". A whole number from 1 to 6. The Services tab always shows every service. | 3 services | Confirmed | Stacey 2026-12-24 (step 152 brief; suggested by Claude) | |
| Freelancer profile, new design: how many articles the Overview shows before "All articles". A whole number from 1 to 4. The newest come first. The Articles tab always shows every article. | 2 articles | Confirmed | Stacey 2026-12-24 (step 152 brief; suggested by Claude) | |
| Freelancer profile, new design: how many work samples the Overview shows before "View portfolio". A whole number from 1 to 6. The Portfolio tab always shows every sample. | 2 samples | Confirmed | Stacey 2026-12-25 (step 152, AI review 152; suggested by Claude) | |
| Freelancer profile, new design: how many promotions the right column shows. A whole number from 1 to 4. The Promotions tab always shows every promotion. | 2 promotions | Confirmed | Stacey 2026-12-25 (step 152, AI review 152; suggested by Claude) | |

## 20. Profile audit

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Profile audit: Dela AI actions for one audit run (Lawfecta's key only). Nothing is counted on the member's own key. A failed or unusable answer uses none. | 1 credits | Confirmed | Stacey 2026-12-24 (step 149 brief: each audit run uses a Dela AI action) | |
| Profile audit: Dela AI actions for each rewrite, each draft from answers and each "Try again" (Lawfecta's key only). Nothing is counted on the member's own key. A failed or unusable answer uses none. | 1 credits | Confirmed | Stacey 2026-12-24 (step 149 brief: "each one is one action") | |
| Profile audit: the points of each criterion (they add up to 100). Experience is the largest part (40). A criterion that does not apply leaves the total. | {'h1': 7, 'h2': 8, 's1': 5, 's2': 8, 's3': 7, 'e1': 12, 'e2': 7, 'e3': 7, 'e4': 8, 'e5': 6, 'k1': 6, 'k2': 4, 'd1': 5, 'p1': 5, 'p2': 3, 'p3': 2} points | Confirmed | Stacey 2026-12-24 (step 149 brief, the weights table: "It looks good") | |
| Profile audit: where each band of the score starts, and its name. Below 40 Getting started, 40 to 64 Taking shape, 65 to 84 Clear, 85 and above Strong. | {'min': 0, 'name': 'Getting started'}, {'min': 40, 'name': 'Taking shape'}, {'min': 65, 'name': 'Clear'}, {'min': 85, 'name': 'Strong'} | Confirmed | Stacey 2026-12-24 (step 149 brief, question 9; suggested by Claude) | |
| Profile audit: the most questions Dela AI asks for one part. Between 1 and 8. Any answer may be left empty. | 5 questions | Confirmed | Stacey 2026-12-24 (step 149 brief: "Up to 5 short questions"; suggested by Claude) | |
| Profile audit trial: the most sample profiles in one trial. A trial is started by the owner only and runs on Lawfecta's key. More samples than this are refused. | 12 profiles | Confirmed | Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude) | |
| Profile audit trial: the most fresh audits of each sample profile in one trial. Each run is one AI call for each sample. More runs than this are refused. | 5 runs | Confirmed | Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude) | |
| Profile audit trial: how often one step may ask the AI in all. A whole number from 1 to 10. The first try and the tries after an AI error, an unusable answer or a worker that stopped. A step that has used them all ends as failed. This is the most AI calls one step can cost. | 3 tries | Confirmed | Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude) | |
| Profile audit trial: minutes with no progress and no job before the worker queues the trial again. A whole number from 0 to 1440. A trial whose background jobs all died would otherwise stay running and block every new trial. 0 turns this off. | 10 minutes | Confirmed | Stacey 2026-12-24 (step 149b brief: "build the trial tool"; suggested by Claude) | |

## 21. Pipeline

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Claim listings: how long a listing read from the website counts as checked. Within this time a claim link is made from the kept copy, with no second read of the website. After it, the website is read again for that listing. | 24 hours | Open | Claude 2027-01-01 (step 82e) | |
| Claim listings: most listings read from the website for one claim plan in one go. The website is read 100 listings at a time. A plan with more listings than this is reported as not read completely. | 2000 listings | Open | Claude 2027-01-01 (step 82e) | |
| Pipeline: most prepared documents for one attorney. Three fills the Free plan's Library. SOPs and checklists count together. | 3 documents | Confirmed | Stacey 2026-12-31 (step 82e) | |
| Pipeline: minutes a running draft holds its expected cost. While Dela AI drafts a master document, its expected cost is set aside from the month's budget and a second draft of the same document is refused. This is the longest that lasts if the draft never ends. Keep it longer than the longest draft takes. Between 3 and 30. | 3 minutes | Suggested | Claude 2027-01-01 (AI review 172) | |
| Pipeline: the longest a running draft is counted as running, in minutes. A draft whose end never arrives (the server stopped in the middle) stops holding its expected cost and stops blocking a new draft of the same document after this long. Keep it longer than the longest draft takes. Between 5 and 120. | 30 minutes | Suggested | Claude 2027-01-02 (AI review 177) | |
| Pipeline: how many other documents of a set a new draft reads. Before Dela AI drafts a document of a set, it reads this many of the documents already drafted in that set, so the documents of one set agree with each other. More documents make each draft cost a little more. Between 0 and 12. 0 turns it off. | 6 documents | Suggested | Claude 2027-01-02 (AI review 177) | |
| Pipeline: how much text of the other documents a new draft reads. The most text, in characters, that Dela AI reads from the other documents of a set before it drafts a new one, so the documents of one set agree with each other. More text makes each draft cost a little more. Between 500 and 12000. | 3500 characters | Suggested | Claude 2027-01-02 (AI review 177) | |
| Pipeline: days before a kept help page is read again. When Dela AI reads a tool's help page for one prepared document, it keeps what it read and uses it for the next documents that name the same link. The same link then gives the same result, and the tool's site is read less often. A kept page is never deleted by itself. After this many days Dela AI reads the site again. If the site refuses at that point, the kept copy is still used. A team member can drop a kept page. | 30 days | Suggested | Claude 2027-01-02 (step 82e release A) | |
| Pipeline: AI budget for prepared documents in a month. The most Dela AI may spend on Lawfecta's AI key in one calendar month to draft master documents for attorney claim listings. All of it may be used in one day. Raise it to give room at once; lower it below what was spent and drafting stops until the 1st; 0 stops drafting. Copies to attorneys cost nothing. | 80 dollars | Confirmed | Stacey 2026-12-31 (step 82e) | |
| Pipeline: the expected cost of one prepared document, in cents. Before each draft Dela AI checks that this much of the month's budget is left. It also gives the "about how many more" figure on the Pipeline page. | $0.40 | Suggested | Claude 2027-01-01 (step 82e) | |
| Pipeline: most attorneys in one "apply" call of the Team connector | 100 attorneys | Suggested | Claude 2027-01-01 (step 82e) | |

## 22. On and off switches

Every switch starts Off. In the admin area each one can be set to Off, Lawfecta Team only, Access list, or Everyone.

| Switch | What has to happen before it goes on |
|---|---|
| Real money through Stripe (live keys) | G-PAYMENT and G-CONTRACT |
| Dela AI help | Step 2 |
| Flex Gigs open to public applicants | Step 4 |
| Google and Outlook calendar sync | Step 5 and Google app review |
| Meeting recording and transcripts | G-CONTRACT (consent wording) |
| Use transcripts to improve Dela AI | Separate opt-in and legal review |
| Free consultation export after a verified meeting | O-08 |
| Automatic milestone acceptance after 7 silent days | G-CONTRACT and G-REVIEW |
| Dispute case view, settlement offers and automatic outcomes (step 11) | G-CONTRACT (terms clause 6 reviewed by the lawyer) |
| Charge the attorney's fee with each milestone payment (step 14). New agreements only; signed ones keep their terms | Stacey turns it on after the first real payments |
| The compact workspace: sidebar, phone bottom bar with More, compact Home (step 15) | Stacey approves it on the site |
| Monthly recurring engagements | Step 6 |
| Limited automatic repeat hiring | O-05, all hard gates |
| Member webhooks | Step 7 |
| Automatic free trials | G-COMMERCIAL |
| Agency team: seats, invites, roles and agency proposals | Step 7d tested |
| Agencies post their own gigs, keep a bench and use Talent | Step 7d tested |
| Agency bench: bench agreements with a fee split (agencies on Freelancer Business) | Step 7d part 2 tested |
| Agencies hand parts of attorney engagements to subcontractors (disclosed in the agreement) | Step 7d tested |
| In-app purchase of extra agency seats | Dela AI bills seats itself |
| Automate or delegate: Dela AI finds steps in an approved document to automate or hand to a freelancer | Step 4d tested |
| The Get set up screen for attorneys | Step 4d tested |
| The Dela AI guide: a proactive chat on the Dashboard for attorneys and freelancers (step 13) | Stacey turns it on for Live |
| Approved documents open on a read-only "Approved version" page with "Edit a new draft" | Phase 4 part A tested |
| The Phase 4 AI helpers (checks before a commitment and writing helpers) | Phase 4 part B tested |
| The Appearance choice (Match my device, Light, Dark) in the account menu | Phase 4 part D tested |
| The client information check follows the sensitive data rule (client details allowed where the rule allows them) | Lawyer reviews the privacy policy and data handling |
| The new Library: browse by area and status, one search, Library areas (step 109a) | Stacey reviews it on the test site (step 109a) |
| Headings in the Library: group documents into one ordered process (step 127) | Stacey reviews it on the site (step 127) |
| Library: Dela AI suggests the area, source files by area, search inside files (step 109b; needs library_areas) | Stacey reviews it on the test site (step 109b) |
| Library: checklists, checklist runs, checklists linked to SOPs and on gigs (step 109c; needs library_areas) | Stacey reviews it on the test site (step 109c) |
| Checklists: "Generate with Dela AI" from the SOP, and headings inside a checklist (step 124; needs library_checklists) | Stacey reviews it on Lawfecta (www.lawfecta.co) with the step 124 check file |
| "Find it for me": Dela AI searches the web for a tool's help center and reads it (step 122c) | Stacey reads the step 122c check report first |
| Ask Dela AI: pick the tools for a playbook from the firm's tools and the tool list, search, "Add tool" (step 122d) | Stacey says who gets it (step 122d) |
| The plain-language Library: cards, plain categories, "What would you like to document?" | Stacey reviews it on computer and phone (step 8b Part B, question B10) |
| The daily Pro trial check: downgrade unpaid trials to Free (BD) | Stacey's read-only BD API check done, endpoints connected, then 3 clean dry-run days |
| New gig alerts for freelancers in the guide, by email and in Notices (step 13) | Stacey turns it on for Live |
| Refer and earn (member referral credit and affiliates) | Lawyer review of the program terms before everyone |
| Ask Dela AI builds a document as a conversation: questions about what is missing, and a button to generate it now (step 118a) | Stacey checks it on the site, then opens it to everyone |
| Ask Dela AI beside a document remembers the conversation, works on one step or section, asks one question at a time and writes a draft to add with one click (step 119h) | Stacey checks it on the site, then opens it to everyone |
| An open document shows an outline, Ask Dela AI beside the page, the four stages and a full screen (step 119a) | Stacey checks it on the site, then opens it to everyone |
| The independent review "Can someone new follow this?": an AI that knows nothing about the firm reads a document and lists what a new person could not follow (step 121) | Stacey checks it on the site, then opens it to everyone |
| Show a score out of 100 with the independent review (step 121). Off until the scoring has been compared with real readers | Stacey decides after the pilot |
| Dela AI uses the Lawfecta Team's training material and state rules for the category a chat is about (step 122b) | Stacey checks it on the site, then opens it to everyone |
| Ask Dela AI beside a document: "Add a picture" in the chat (step 125) | Stacey 2026-12-13: release when tests pass |
| Library: a workflow's "Start and end points" lists what starts it ("Starts when", including another document being finished), "Finished when" and "Next after this is done", and the links show on both documents (step 126) | Stacey checks it on the site with the Lawfecta Team, then opens it to everyone |
| From the chat to a finished draft: who the document is written for, quick answers before the draft and one finishing pass (step 142) | Stacey checks it on the site, then opens it to everyone |
| Profile audit by Dela AI: a freelancer's profile reviewed part by part, with rewrites and questions (step 149) | Stacey's agent check of step 149, then her word |
| Profile audit: the number, the points and the bands (step 149; needs profile_audit) | The trial of the score in the step 149 brief, then Stacey's word |
| Talent: the freelancer profile as an attorney sees it, new design (step 152) | Stacey 2026-12-24: UX/UI redesign; release only on her word, then the Lawfecta Team, the access list, everyone |
