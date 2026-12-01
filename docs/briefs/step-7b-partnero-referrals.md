# Feature brief: Refer and earn, with Partnero for affiliates (step 103)

Step: 103 (roadmap 7b Part 1, now, on the live site www.lawfecta.co). Part 2 (spending credit at DELA checkout) comes with payments in Step 6.
Spec references: plans (Step 1), payments (Step 6), safety rules in CLAUDE.md (money in cents, append-only history, switches off)
Status: built (Stacey 2026-11-30: "Use your suggestions for the answers and start building", plus a widget on the member dashboard and a menu item)

## What changed after reviewing the build (2026-11-30)
- DELA is live on one site, www.lawfecta.co, and every plan sends members to /dela after login. So the main place for Refer and earn is inside DELA: a "Refer and earn" item in the menu (the menu item Stacey asked for), its page (/dela?tab=refer) and a card on Home. The card for the website's own member dashboard (widget DELA-Refer-Card) is the dashboard widget she asked for.
- A paid plan is any website plan that gives a DELA plan above Free (Plus, Pro, Business on either side, plus the aliases and custom plans), read from DELA's own plan map. No list of plan numbers to keep up to date.
- The affiliate's first payment reported to Partnero is the monthly price of that DELA plan.
- Member credit is kept in DELA's own credit ledger, not in Partnero. Partnero is used for outside affiliates (their portal, commission and payouts), which needs one Partnero program.
- Partnero's site and docs cannot be reached from the build sandbox, so the Partnero connection ships switched off (setting referrals.partnero_sync) and is checked once the account exists.
- The website only gets additions: the dashboard card and a public page /invite. The sign up form is not changed; a referral code can be typed on the Refer and earn page instead.

## Answers used (Stacey: "use your suggestions")
1. What earns a reward now: a new member's paid BD membership (Silver or Gold), still paid after 30 days. Later: DELA paid plans.
2. Both programs: affiliates (cash, in Partnero) and members (credit, in DELA).
3. Members: $25 credit to the member who refers and $25 to the new member, per paid sign up, cap $500 per person per side per year, final after 30 days, credit expires 12 months after DELA opens. Affiliates: 20% of the first payment, set in Partnero.
4. Affiliates: anyone applies in Partnero, Stacey approves.
5. Yes to additions only: Partnero's script goes on the new /invite page, not the whole site.
6. Gateway unknown: DELA tells Partnero about the first payment itself when the referred member is seen on a paid plan for 30 days.
7. Yes to a referral code, typed in the Refer and earn card (no change to the BD sign up form).
8. Affiliate payouts through Partnero (PayPal or Wise).
9. No Partnero account assumed yet.
10. Yes, credit is recorded in DELA's own ledger from day one.
11. Each side keeps its own credit.
12. Credit is spent on DELA plans only.
13. A lawyer reviews the program terms before the program opens to everyone.

## Who
- Every BD member (not only DELA testers): gets a Refer and earn card on their dashboard and a Refer and earn page.
- New members invited by a member: get welcome credit.
- Affiliates: outside partners in Partnero, cash commission.
- Lawfecta Team: switches the program on, watches referrals, rejects or reverses, corrects credit, blocks misuse.

## What
- Card (DELA Home and the website dashboard): "Give $25, get $25", the member's link with a Copy button, credit so far, and a link to the full page.
- Refer and earn page (/dela?tab=refer, from the new menu item): pick the side you refer from (Attorney, Freelancer or both), a link per side, how it works, the people you referred and where each one stands, credit per side, and the terms.
- Invite page (/invite?ref=CODE): "Stacey invited you to Lawfecta", a Join button and a Log in link. It remembers the code in this browser for 60 days.
- New member: the Home card in DELA (or the website card) asks "Were you invited?" with the code filled in from the invite page (or typed), and the side they will use. Saving it links the two people.
- Reward: when the new member has been on a paid plan for 30 days, both get credit on their own side, and both get a notice and an email.
- Affiliates: the visit from a Partnero link is remembered by Partnero's own script on /invite. DELA links the new member to the affiliate and tells Partnero about the first payment.
- Admin Referrals tab: totals, every referral, every credit entry, approve or reject a flagged referral, reverse a reward, correct credit, block a person.

## Where
- DELA (www.lawfecta.co/dela): "Refer and earn" in the menu, its page, and a card on Home.
- Website (www.lawfecta.co): widget DELA-Refer-Card on the member dashboard, widget DELA-Invite on a new public page /invite (with Partnero's script once the account exists), and optionally a "Refer and earn" link in the website's member menu to /dela?tab=refer.
- DELA api: /refer/start, /refer/me, /refer/sides, /refer/claim, /refer/code, and /admin/referrals.
- Admin area: Members, Referrals.
- Supabase: tables referral_codes, referrals, referral_blocks, credit_ledger (append-only). Secret PARTNERO_API_KEY, entered by Stacey when the Partnero account exists.
- Help Center: the article "Refer and earn", shown only while the switch is on.

## When
- Invite visit: the code is kept in the browser for 60 days (referrals.cookie_days).
- A new member can claim within 30 days of their BD sign up (referrals.claim_window_days).
- Each time the new member opens DELA or their website dashboard, DELA sees their website plan from the signed login. Paid on two visits at least 30 days apart (referrals.hold_days) means the reward is earned. Back on a free plan resets the wait.
- Not earned within 120 days of the claim (referrals.qualify_within_days): the referral expires.

## Why
- Every member becomes a reason for the next one to join, on both sides, before DELA launches.
- Credit waits for DELA, so people have a reason to come back on launch day.
- Rewards are paid only for members who stayed on a paid plan, so the program grows with income.

## How it could go wrong
- Referring yourself, or a second account with the same email: refused.
- An existing member trying to claim: refused after the claim window.
- Claiming twice, or two tabs at once: one referral per new member, ever (database unique key).
- Typos and made-up codes: refused with a plain message; codes are random and hard to guess.
- One code used by many new accounts in a day: past 10 claims a day (referrals.max_claims_per_code_per_day) new claims wait for a Lawfecta Team review.
- New member downgrades or refunds before 30 days: no reward. After a reward, the Lawfecta Team can reverse it; the reversal is a new negative entry, never an edit.
- Cap reached: the reward is cut to what is left of the yearly cap, and the notice says so.
- Blocked person: no new link, no new claims, no rewards.
- Program off: the website card hides itself, DELA shows nothing, the invite page still lets people join.
- Emergency pause (all): the card and page pause like the rest of DELA.
- Partnero down or not set up: DELA keeps working; sale messages wait in the job queue and retry.
- Switch off or limited to the Lawfecta Team: the website card stores nothing about other members.
- Attorney ethics: rewards are for referring someone to Lawfecta's membership, never for referring a client or a legal matter. The terms say so, and need a lawyer's review before the switch goes to everyone.
- Privacy: other people's names show as first name only. The invite page shows only the inviter's first name.

## Settings and switches it uses
Section "Refer and earn" in config/decisions.json: referrals.attorney.referrer_cents, referrals.attorney.friend_cents, referrals.freelancer.referrer_cents, referrals.freelancer.friend_cents, referrals.cap_cents_per_year, referrals.hold_days, referrals.claim_window_days, referrals.qualify_within_days, referrals.max_claims_per_code_per_day, referrals.affiliate_commission_bps, referrals.credit_expiry_months, referrals.credit_use, referrals.cookie_days, referrals.landing_path, referrals.signup_path, referrals.partnero_sync.
Switch: referrals (off, staff, list, everyone). Off until Stacey turns it on; "everyone" waits for the lawyer's review of the terms.

## Success looks like
- A member opens the dashboard card, copies a link, and the link opens the invite page with their first name.
- A new test member who used the link sees the code filled in, picks a side, and saves. The referrer sees them as "Joined, waiting for a paid plan".
- On a paid plan, then 30 days later still paid: both get $25 on their own side, once, with a notice.
- Self-referral, same email, existing member, unknown code and a second claim are all refused in plain words.
- The 11th claim on one code in a day waits for review.
- Reversing a reward adds negative entries and the balances drop; nothing is edited or deleted.
- Credit never mixes between sides.
- With the switch off, the website card hides and DELA shows no menu item or Home card.
- The admin Referrals tab shows every referral and credit entry, and every action is in the audit log.
