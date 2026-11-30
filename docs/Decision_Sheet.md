# DELA Decision Sheet

Version DS-1.1, updated 2026-11-30. Built from config/decisions.json.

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
| Plus | $19 | $12 | 4% | Confirmed | |
| Pro | $49 | $29 | 3.5% | Confirmed | |
| Business (firm / agency) | $99 | $59 | 3% | Confirmed | |

- Yearly prices: Yearly price is 10 times the monthly price (two months free). Status: Confirmed. Your decision: ______

## 2. Plan limits

### Attorney side

| Limit | Free | Plus | Pro | Business | Status | Your decision |
|---|---|---|---|---|---|---|
| Open Flex Gigs at one time | 1 | 3 | 10 | No cap | Confirmed | |
| Saved playbooks | No cap | No cap | No cap | No cap | Confirmed | |
| Team seats included | 1 | 1 | 1 | 3 | Confirmed | |

- Open Flex Gigs at one time: No numerical cap still keeps anti-spam and security safeguards.
- Team seats included: Business includes three seats, owner included. Extra seats are $15 a month each.

### Freelancer side

| Limit | Free | Plus | Pro | Business | Status | Your decision |
|---|---|---|---|---|---|---|
| Proposals sent per month (per month) | 5 | 20 | 50 | No cap | Confirmed | |
| Published services at one time | 3 | 5 | 10 | No cap | Open | |
| Running promotions at one time | 0 | 1 | 3 | No cap | Confirmed | |
| Approved pitches to attorneys per month (per month) | 3 | 10 | 25 | 100 | Confirmed | |
| Agency team seats included | 1 | 1 | 1 | 3 | Confirmed | |

- Proposals sent per month: Business has no monthly cap but keeps spam and rate limits. Matches stay visible when the allowance runs out.
- Published services at one time: Question 1: original 1/3/10 or revised 3/5/10. Revised shown (recommended).
- Approved pitches to attorneys per month: Separate from the proposal allowance.
- Agency team seats included: Business includes three seats, owner included. Extra seats are $15 a month each.

### Both sides (each side counts its own)

| Limit | Free | Plus | Pro | Business | Status | Your decision |
|---|---|---|---|---|---|---|
| Weighted AI credits per month on Lawfecta's key (per month) | 25 | 100 | 300 | 1000 | Open | |
| Playbook exports per month (per month) | 0 | 2 | 5 | 15 | Open | |
| Connected calendars (Google or Outlook) | 1 | 2 | 5 | 10 | Open | |
| Webhook endpoints | 1 | 2 | 5 | 10 | Confirmed | |
| File storage | 250 | 1000 | 5000 | 20000 | Open | |
| Bring your own AI key (OpenAI or Claude) | Yes | Yes | Yes | Yes | Confirmed | |

- Weighted AI credits per month on Lawfecta's key: Provisional until costs are validated. Credits are weighted by AI cost; they are not a number of playbooks or conversations. Calls on the member's own key do not use credits.
- Playbook exports per month: Free members still earn the consultation export and the engagement playbook, and can buy single exports.

## 3. Engagement money

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Minimum platform fee per side, per engagement. Charged once per engagement, not per milestone. | $10 | Confirmed | C-26 | |
| When the attorney fee is charged | engagement start | Suggested | 1A section 20 | |
| How the freelancer fee is spread. Spread across milestones in whole cents; leftover cents go on the last milestone. | proportional rounding on last | Suggested | 1A section 9 | |
| Smallest engagement allowed | $250 | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Longest fixed-fee engagement | 90 days | Open | Decision Register v1.1, question 2 (90 days recommended) | |
| Longest funded money can wait for acceptance before a Lawfecta Team review | 45 days | Needs a gate | O-02 and G-PAYMENT; suggestion by Claude, needs a payments lawyer | |
| Hourly billing. Not part of launch. | No | Confirmed | C-12 | |
| Payment provider | stripe connect | Confirmed | C-24 | |
| Stripe mode. Stays test until Stacey turns on the live_payments switch. | test | Needs a gate | Stacey 2026-10-25 | |

## 4. Trials and allowances

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Free trial length | 7 days | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Which plan the trial unlocks | pro | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| When the trial starts. New registrations only, one trial per member. When it ends, trial-only extras stop and the member keeps their data and active work. | registration | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |
| Trials go to members who register on or after. Members who registered before this date do not get a trial. | 2026-11-01 | Open | Decision Register v1.1 says new registrations only; the start date is a suggestion by Claude | |
| Monthly allowances reset on | calendar month | Open | O-10; suggestion by Claude | |
| Time zone for resets and deadlines | America/Los Angeles | Open | O-10; Claude guessed Pacific time. Please confirm Lawfecta's time zone. | |
| Do proposals to an attorney's direct invitation use the allowance?. Free answers to invitations encourage fast replies. | No | Open | O-10; suggestion by Claude | |
| When a withdrawn proposal gives the allowance back | only if gig canceled or materially changed | Open | O-10; suggestion by Claude | |
| Buying extra AI credits | No | Confirmed | C-28 | |
| Buying extra proposals. Later only. | No | Confirmed | C-10 | |
| Price of one standalone export | $9 | Open | C-28; price is a suggestion by Claude | |
| Extra team seat on Business, per month. Annual price for extra seats and whether seats add AI, storage or integration allowances are still open. | $15 | Confirmed | Stacey, Decision Register v1.1 (2026-10-26) | |

## 5. Flex Gigs and proposals

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| How long a gig stays open | 14 days | Confirmed | C-11 | |
| Attorney reminders on days | 10, 13 | Confirmed | C-11 | |
| Extensions allowed | 1 | Confirmed | C-11 | |
| Length of the extension | 14 days | Confirmed | C-11 | |
| Reminders before an extended gig closes (days before) | 4, 1 | Suggested | 1A section 15 | |
| Days proposals stay actionable after a gig closes | 7 days | Confirmed | C-11 | |
| Allow more than one hire per gig by default | No | Suggested | C-11 | |

## 6. Milestones, review and recurring work

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Passing score for the DELA milestone check | 90 out of 100 | Confirmed | C-13 | |
| Days the attorney has to review | 7 days | Confirmed | C-13 | |
| When the review clock starts | submission marked complete and notice delivered | Open | Decision Register v1.1, question 3 (A recommended) | |
| Cost to the freelancer for a human review | $0 | Open | Decision Register v1.1, question 4 (B recommended: one free review per milestone) | |
| Target days for a human review | 5 business days | Open | O-04 and O-11 | |
| Automatic acceptance when the attorney stays silent. Built behind the admin_acceptance_timeout switch. | switch | Needs a gate | C-13 and G-CONTRACT | |
| Renewal reminder, days before billing | 3 days | Confirmed | C-16 | |
| Automatic retries after a failed renewal | 2 | Confirmed | C-17 | |
| Days between renewal retries | 2, 5 | Open | Decision Register v1.1, question 5 (A recommended: day 2 and day 5) | |
| Days a failed renewal stays paused before it ends | 14 days | Open | Decision Register v1.1, question 5 | |
| How monthly money is released to the freelancer | parties choose monthly or split | Open | Decision Register v1.1, question 6 (C recommended) | |

## 7. Exports and playbooks

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Free consultation export after a verified attended meeting | 1 per attorney and freelancer pair | Open | C-04 and O-08; the count is a suggestion by Claude | |
| What proves a meeting happened | vectera attendance or both confirm | Open | O-08; suggestion by Claude | |
| When a hire earns the engagement playbook | first milestone accepted | Open | C-04; suggestion by Claude to stop fake minimum-price hires | |
| Anonymous public share links | No | Confirmed | C-30 | |
| Playbook marketplace commission (Phase 1C) | 15% | Confirmed | C-31 | |

## 8. Profiles, reviews and risk

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Freelancers reconfirm availability every | 14 days | Suggested | 1A section 7 | |
| Recent activity window | 30 days | Suggested | 1A section 7 | |
| When reviews publish | immediately | Confirmed | C-18 | |
| Days a reviewer can edit a review | 14 days | Open | 1A section 24; suggestion by Claude | |
| After a first lost chargeback | manual reinstatement review | Confirmed | C-19 | |
| After a second verified chargeback. Counting rules need a lawyer. | termination review | Needs a gate | C-20 | |
| Dispute notice period | 14 calendar days | Confirmed | C-22 | |
| Lawfecta-funded freelancer protection | No | Confirmed | C-21 | |

## 9. Platform rules decided by Stacey

| Item | Suggested value | Status | Where it comes from | Your decision |
|---|---|---|---|---|
| Confidential client information. Notice where people type or upload, plus a warning when text looks like client information. | not allowed member responsible | Confirmed | Stacey 2026-10-25 | |
| Booking outside Lawfecta | No | Confirmed | Stacey 2026-10-25 | |
| Native booking syncs with Google and Outlook. Which plans get it is in the limits table (connected calendars). | Yes | Confirmed | Stacey 2026-10-25 | |
| AI used on Lawfecta's key | openai | Confirmed | Stacey 2026-10-25 | |
| Keys members can bring | openai, anthropic | Confirmed | Stacey 2026-10-25 | |
| Online meetings | vectera | Confirmed | Stacey 2026-10-25 | |
| Recording a meeting | both people consent | Needs a gate | Stacey 2026-10-25; some states require everyone's consent | |
| Using transcripts to improve DELA | separate opt in | Needs a gate | C-02 and Stacey 2026-10-25 | |
| Talk of taking work off the platform. No automatic penalty. | flag for lawfecta team review | Confirmed | Stacey 2026-10-25 | |
| Who sends DELA email | bd if possible else brevo | Open | Stacey 2026-10-25; Claude is checking whether BD can be triggered from Supabase | |
| Who can open DELA. Change to everyone when a phase launches. | access list | Confirmed | Stacey 2026-10-25 | |

## 10. Refer and earn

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
| BD plan IDs that count as a paid membership. Update when BD plans change. | 7, 8 | Suggested | BD report 2026-10-28 (Silver 7, Gold 8) | |
| First payment DELA reports to Partnero for an affiliate's referral, by BD plan ID. Partnero works out the commission from this. | 7: $17, 8: $35 | Suggested | BD report 2026-10-28 (monthly prices) | |
| Affiliate commission on the first payment (set in Partnero; kept here as the record) | 20% | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Months after DELA opens before unused referral credit expires | 12 months | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| What referral credit can be spent on. Never cash, never paid out, not transferable. | dela plans | Confirmed | Stacey 2026-11-30 (use Claude's suggestions) | |
| Days a browser remembers an invite code | 60 days | Suggested | Claude 2026-11-30 | |
| Page invite links open. A new public page on the BD site. | /invite | Suggested | Claude 2026-11-30 | |
| BD page where new members join. The BD session confirms the real address. | /join | Open | Claude 2026-11-30 | |
| Tell Partnero about affiliate referrals and first payments. Turn on after the Partnero account exists and PARTNERO_API_KEY is in Supabase. | No | Open | Claude 2026-11-30 | |

## 11. On and off switches

Every switch starts Off. In the admin area each one can be set to Off, Lawfecta Team only, Access list, or Everyone.

| Switch | What has to happen before it goes on |
|---|---|
| Real money through Stripe (live keys) | G-PAYMENT and G-CONTRACT |
| DELA AI help | Step 2 |
| Flex Gigs open to public applicants | Step 4 |
| Google and Outlook calendar sync | Step 5 and Google app review |
| Meeting recording and transcripts | G-CONTRACT (consent wording) |
| Use transcripts to improve DELA | Separate opt-in and legal review |
| Free consultation export after a verified meeting | O-08 |
| Automatic milestone acceptance after 7 silent days | G-CONTRACT and G-REVIEW |
| Monthly recurring engagements | Step 6 |
| Limited automatic repeat hiring | O-05, all hard gates |
| Member webhooks | Step 7 |
| Automatic free trials | G-COMMERCIAL |
| Refer and earn (member referral credit and affiliates) | Lawyer review of the program terms before everyone |
