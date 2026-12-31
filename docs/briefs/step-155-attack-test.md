# Feature brief: the attack test of 2026-12-31 and its fixes

Step: 155   Spec references: Safety rules in CLAUDE.md (money in cents, idempotent commands, no fallback to Lawfecta's key), docs/RUNBOOK.md
Status: built and tested on a local copy. NOT released: migration 0900 and the server function wait for Stacey's words.

## Who
Every member, and the Lawfecta Team. Nothing new appears on a screen. An attorney who hits the new Library invitation limit reads one new sentence.

## What
Stacey 2026-12-31: "act as a hacker who has my source code, a free account and way too much free time. break my app, fix what broke, then prove it's fixed." Five attack tracks ran against a throwaway local database built from the migrations, with made-up accounts: sign-in and public routes, access between members, payments, the database and AI costs, and bad input. Nothing touched www.lawfecta.co, the Lawfecta AI project in Supabase, or Stripe.

## Where
- supabase/migrations/0900_attack_fixes.sql (one new table rate_hits, six new settings, eleven functions replaced, three grants removed)
- supabase/functions/api/app.ts, lib/tools/pages.ts, lib/files/check.ts, lib/playbooks/model.ts, app/dela-app.js
- Tests: supabase/functions/api/attack_fixes_test.ts (19 attacks that worked before and fail now), tests/lib/attack_harness.ts

## When
Once, before more members arrive. Run again before each large release.

## Why
The worst finding let two accounts working together take money out of Lawfecta's Stripe balance. Others let one account run Lawfecta's AI key without limit.

## What was found and fixed (worst first)
1. Critical. A payment page opened for a $50 milestone stayed payable after both people signed a change order raising it to $1,500. Paying the old $52.50 marked the $1,500 milestone paid, and acceptance paid the freelancer $1,425. Fixed: a payment that no longer matches its milestone, or arrives after the milestone or agreement closed, is counted as received and refunded in full at once, the team is alerted, and the next payment page is made for the current amount.
2. High. Repeating an AI request with the same request id ran the AI again on Lawfecta's key and counted nothing, even with no Dela AI actions left. Fixed: one repeat stays uncounted (a double click or two tabs, as before); every repeat after that counts.
3. High. Reviews, conduct checks, file checks and the public past-review form ran Lawfecta's AI with no count and no limit, one of them with no login. Fixed: a daily ceiling on Lawfecta's key per member and per visitor address (settings).
4. Medium. A web page written to be slow held the background worker for two minutes for 30 KB. Fixed: the page reader walks the text once.
5. Medium. A 200 KB Word or Excel file that unpacks to hundreds of MB was unpacked in memory. Fixed: refused before unpacking above 30 MB.
6. Medium. An agreement of about $2,900 or more with two or more milestones could not be signed (a number overflowed). Fixed.
7. Medium. Canceling while a paid milestone waited on requested changes left the money held with no way out. Fixed: cancel is refused there, as it already is while work is under review; the dispute path stays open.
8. Medium. The claim-code lock was dodged by asking for a new code, and the listing owner could be emailed codes without end. Fixed: wrong tries count across codes, five codes per listing per day (setting).
9. Medium. The connector's consent screen could show "chatgpt.com" for a return address that led elsewhere. Fixed: such addresses are refused. Registrations from one address are limited per hour (setting).
10. Medium. A person removed from a firm's team could still open and act on work assigned to them. Fixed.
11. Medium. Library invitations could email one stranger again and again. Fixed: daily limits per address and per member (settings).
12. Low. Requests far over their size limit were read whole before being refused. Fixed.
13. Low. The older playbook CSV wrote cells that start like a formula. Fixed.
14. Low. Profile photos and firm logos kept the camera's hidden data (place, device). Fixed.
15. Low. A draft job could carry another firm's id; three older database functions were closed to "public" only. Fixed.

## Found and not fixed (Stacey decides)
- A member removed on the website keeps a connected AI app's access until its token ends.
- /start/draft: the free first draft can be taken several times in parallel (the daily ceiling now bounds it).
- Garbage values (a null byte, a huge number) give "server error" on about 110 routes where "bad request" would be right. No data is exposed.
- Slow contact-detail patterns on a 20,000 character article (about 1.5 seconds each).
- Old Stripe Checkout pages are not closed at Stripe when a change order is signed. The fix above refunds a late payment; closing the page would avoid the charge.
- Plan limits fl.promotions_active, fl.services_active, fl.pitches and calendar.connections looked unenforced (not confirmed).
- Ask Dela AI in a message thread reads the other person's messages beside the member's profile; a planted instruction was not proven to work.
- A confidential code in an email subject is written to the log while email.sender is "log".

## How it could go wrong
- A limit set too low stops honest members. Every limit is a setting; 0 turns the AI ceilings off.
- An honest attorney who pays an old page after a change order is charged and refunded. They get a notice that says why.
- The migration replaces eleven functions. Each was copied from the newest definition and changed in the named place only; all 1,400 API tests and all database tests pass with it.

## Help article
None. No feature is added. The Library invitation limit is one sentence on the invite form.

## Settings and switches it uses
New settings, all suggested numbers for Stacey to confirm: claim.codes_per_day 5, ai.lawfecta.calls_per_member_per_day 600, ai.lawfecta.calls_per_visitor_per_day 30, connector.registrations_per_hour 120 (AI apps such as ChatGPT register for many members from the same few addresses, so this one is set high), library.invite_emails_per_day 30, library.invite_emails_per_address_per_day 3. No switch.

## Questions to make it better (answered by Claude, acceleration mode)
1. Refund a late payment or apply it toward the new amount? Refund in full. Money never counts for an amount the payer did not agree to.
2. Charge every repeat of a request id? No. One repeat stays free, because double clicks and two tabs are honest and older tests fix that promise.
3. Cancel during "changes requested": refund, pay, or refuse? Refuse. The work was delivered, so who gets the money is a dispute question.
4. Release it without asking? No. Stacey said to ask before changing the database.

## Success looks like
- supabase/functions/api/attack_fixes_test.ts: 19 passed with the fixes; on the code and database as they were, the attacks succeed and the tests fail.
- tools/dbtest.sh passes with migration 0900; the full API suite passes.
- After release: a real change order with an open payment page on the site (docs/PILOT_CHECKS.md).
