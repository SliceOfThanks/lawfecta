# Pilot go-live: what is left, in order (2026-11-11)

The pilot runs on https://www.lawfecta.co, on the database it already had. Each step below that changes the site for good needs Stacey's yes at that moment.

## 1. Clear the test data (cannot be undone)
**DONE 2026-11-12, 20:09 UTC.** Stacey ran `tools/pilot_clear_money.sql` in the Supabase SQL Editor after confirming the backup of 12 Nov. Audit log row "pilot_money_cleared": agreements 5, milestones 7, payments 7, payouts 3, refunds 3, ledger lines 24, disputes 4, payout accounts 1, Stripe events 46, plus their versions, signatures, submissions, statements and offers. Left: agreements 12, milestones 15, people 7, gigs 27, proposals 19, documents 17. The live key and webhook secret went into Supabase the same day; `live_payments` is still off (DELA refuses a live key while it is off, lib/payments/stripe.ts). `fee_per_milestone` stays on.

**Changed 2026-11-12 (Stacey): only the test money is cleared.** Use `tools/pilot_clear_money.sql`; `tools/pilot_clear.sql` (described below) removes far more and is marked do not run. The money script removes every agreement that has a money record with everything belonging to it, all payments, payouts, refunds, ledger lines, disputes, payout accounts and stored Stripe events, and the saved test card on what remains. Accounts, plans, profiles, documents, files, gigs, proposals, messages and agreements without money stay. It checks every link between tables at the end and rolls back if one is broken. Local trial 2026-11-12 (after the engagements, disputes and monthly browser suites): agreements 6 to 3, payments 7 to 0, payouts 3 to 0, refunds 1 to 0, ledger 45 to 0, disputes 3 to 0, payout accounts 2 to 0, milestones 18 to 2; gigs 6, proposals 6, people 35 and documents 6 unchanged. On the site it would remove 5 of 17 agreements and 7 of 22 milestones (read-only count, 2026-11-12). Not run on the site.

Script: `tools/pilot_clear.sql`. Tried on a local copy on 2026-11-11: it refuses to run without its safety line, clears the work and money rows, and keeps the setup and the named accounts. It has NOT been run on the site.

On the site today (counts from 2026-11-11): 7 accounts, all made up except Stacey's.

| Account | BD member | What it is |
|---|---|---|
| Stacey Lake | 686 | The owner. Kept. |
| DELA Test Attorney | 687 | Old test person; the website account is gone (2026-12-09). Not a login. |
| DELA Test Freelancer | 688 | Old test person; the website account is gone (2026-12-09). Not a login. |
| (no name) | 690 | Old test person; the website account is gone (2026-12-09). Not a login. |
| Demo Account | 685 | Has no DELA side |
| Guide Test Firm (made up) | 999013 | Made by Claude for a test |
| Sample Freelancer (prepared) | 999000001 | Made by Claude for a test |

**Kept:** all 320 settings, the 62 switches, plans and plan features, the tech catalog (33 tools), the decision log, releases, the audit log, and the accounts Stacey names (person, sides and plans, staff role, access list entry, organization, profile).

**Removed:** every other account, and for every account: 17 documents and their 43 versions, 16 files, 26 gigs, 18 proposals, 16 agreements, 20 milestones, 5 payments, 2 payouts, 1 refund, 12 ledger rows, 3 disputes, 8 meetings, 280 notices, 636 background jobs, 494 sessions (everyone logs in again), AI chats and usage counts, guide events, trial runs, Stripe events.

**Not touched by the script:** files in Supabase storage (remove the test files there by hand, or leave them; nothing points at them afterwards), and everything in the Stripe sandbox.

**Stacey's instructions, 2026-11-11:** clearing is not a priority and must wait for her word. When it runs: every financial record of the test accounts is cleared (agreements, milestones, payments, payouts, refunds, ledger rows, disputes, Stripe ids such as the saved card and the payout account), and she keeps one attorney test account and one freelancer test account to go on testing with: DELA Test Attorney (BD 687) and DELA Test Freelancer (BD 688), next to her own (BD 686). So the keep list is `686,687,688`. After the live Stripe key goes in, the test freelancer sets up payouts again and the test attorney pays with a real card, because the sandbox ids are gone.

**Second local trial, 2026-11-13** (a copy with 92 made-up accounts, never the site): keeping three accounts (an owner, an attorney, a freelancer) left 3 people with their 3 workspaces and their profiles, all 329 settings and 64 switches, and 0 agreements, payments, payouts, refunds, ledger rows, disputes, payout accounts, documents and sessions. The trial found one gap, now fixed in the script: a kept setup record (a plan version, a settings change, a decision) can name a removed account as the person who made it; the script now moves those names to the owner. The saved test card and the test payout account live only in tables that are emptied. For the site the keep line is `686,687,688`.

**Before running:** a backup exists (Supabase, the Lawfecta AI project, Database, Backups), and Stacey has said which accounts to keep. Clear BEFORE the live Stripe key goes in: the test agreements, the test attorney's saved card and the test freelancer's payout account carry sandbox ids the live account does not know.

## 2. The live Stripe key and webhook (Stacey, in Supabase)
Stripe Connect is already set up on Lawfecta's live account. DELA needs its own key and webhook there:
- a secret key for DELA, saved as the Supabase secret `STRIPE_SECRET_KEY` (replacing the sandbox one)
- a webhook to `https://ojshgsxgsypbywtqhkch.supabase.co/functions/v1/api/stripe/webhook` with the 7 events in docs/STRIPE_SETUP.md, its signing secret saved as `STRIPE_WEBHOOK_SECRET`
- then the `live_payments` switch turned on in the admin area. Until it is on, DELA refuses a live key and says "Stripe is not connected yet".

**Also in step 2, before any real payment: set Stripe's payout schedule to Manual.** DELA holds each paid milestone on Lawfecta's Stripe balance until the attorney accepts it. With Stripe's usual automatic daily payout, that money goes to Lawfecta's bank the next day, and the later payout to the freelancer fails (seen in the sandbox on 2026-11-12, docs/HANDOFF.md section 1b-3). In the live Stripe account: Settings, then "Payouts" (under Business or Balances), "Payout schedule", choose "Manual". After that Stacey sends only Lawfecta's own fees to the bank, by hand. The admin Payments page (https://www.lawfecta.co/dela-admin, "Payments" tab, top of the page) shows a red notice while the schedule is not Manual, and shows Stripe's available balance next to the money DELA holds. Stripe also keeps its processing fee when a payment is refunded (about $4.87 on $157.50).

## 3. Three small real transactions (Stacey)
One payment, one payout, one refund, each compared with Stripe and the admin Payments tab.

## 4. Mark the site as live (the `environment` setting)
**DONE 2026-11-12, 20:40 UTC**, on Stacey's approval: `environment` is "live" (settings_history and audit log carry it), `confidential_materials` is off until a scanner is set up. Section 3 (three small real transactions) was skipped by her decision; check the first real payment against Stripe.

Changing it from "staging" to "live" is done in the database (the admin area locks this setting). What changes:

| What | Today (test) | After (live) | Recommendation |
|---|---|---|---|
| The yellow "Test site" label, top left | Shown | Gone | Wanted |
| Email subjects | Start with "[Test site]" | No prefix | Wanted |
| Text alerts to the team | Say "DELA staging" | Say "DELA live" | Wanted |
| Confidential materials uploads | Allowed without a virus scan | Refused until a virus scanner is set up (the setting `confidential.scan_provider` set to "http", with the Supabase secrets `CONF_SCAN_URL` and `CONF_SCAN_TOKEN`) | Keep the confidential materials switch off for the pilot, or set up a scanner first. Ordinary files and document images are not affected. |
| "Run the monthly renewal now" button (admin) | Works | Refused | Fine: it is a test tool |
| "Reset the test site" tool (admin) | Works | Refused | Wanted: it must never run on real data |
| Watching "Live" from the test site, release push and codes | Run every minute | Stop | Fine: there is no second site any more. The Releases tab becomes history only. |
| The admin label and Release Control | "Test mode on lawfecta.co", with a card "One site for the pilot" | "Live: lawfecta.co, real members", and Release Control says the site is Live | Done 2026-11-11: the wording names lawfecta.co and explains that the pilot runs on one site |
| The owner's test button on an engagement (member view) | Shown | Hidden | Wanted |

Do this after steps 1 to 3, so the label and the email prefix stay honest while testing.

## 5. Before members are invited
- Backups on and one restore drill (docs/RUNBOOK.md).
- An uptime monitor on the health address.
- The pilot members' BD member numbers on the access list (admin area).
- A short ChatGPT run on www.lawfecta.co with a real pilot-style account.
