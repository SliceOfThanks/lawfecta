# Feature brief: claim your listing in DELA

Step: 101   Spec references: step 82c (claim listings from a reviewed sheet, migration 0163), step 82a (pipeline stage "Claimed", migration 0161), step 100 (website verified in Talent, migration 0188), step 53 (public profile design), Pro trial (trial.days, migration 0068)
Status: questions answered by Stacey 2026-11-30; building

## Who
- People with a claim listing who have not signed up: freelancers, attorneys and agencies. Today they sit on website plan 6 "Claim Listing" or 15 "Attorney Claim Listing".
- The Lawfecta Team (owner and "growth"), who sends the claim links.
- Attorneys searching Talent, who later find the freelancers and agencies who claimed.

## What
Today a claim listing opens the old website profile page and is claimed with the website's own claim button. The person then stays on the "Claim Listing" plan, which DELA does not know, so they cannot use DELA.

With this step:
1. The team sends each person their own link to a DELA claim page.
2. The page shows their listing in DELA's design, with "This is me, claim it" and "Remove me".
3. DELA emails a 6-digit code to the email on the listing. Only that inbox can claim.
4. The person chooses their own password on the same page.
5. DELA moves them to the Free plan of their side, starts the 7-day Pro trial, signs them in and opens DELA.
6. Their DELA profile is filled in from the listing. They show in Talent under the same rules as everyone. Attorneys never show in Talent.

Done looks like: a freelancer clicks the link in the team's email, types the code, picks a password, and is on their DELA Profile page within two minutes, on Free with the Pro trial running.

## Where
- Website: one new page, /claim (public, no menu, noindex), holding a small new widget DELA-Claim. Link sent: /claim?c=CODE.
- DELA: the Profile page (freelancer) or Home (attorney) after the claim.
- Email: the 6-digit code (Brevo, through the mail adapter).
- Admin area, Pipeline page: "Claim links" card (make links for a batch or for website member numbers, copy them, see who opened and who claimed).
- Team connector: a new tool claim_links (owner and "growth" can read; owner makes them).

## When
- Starts when the team makes a link. The team sends it from their own outreach tool; DELA sends no outreach.
- The link works until the listing is claimed, taken down, or made inactive on the website (answer 3). A used or dead link shows a plain message and how to ask for help.
- The email code works for claim.code_minutes (proposed 15), 5 tries, then a wait of 30 minutes.
- Ends when the listing is claimed (the link stops working) or removed.

## Why
Claim listings are the growth plan's front door. Today the claim looks like the old site and leaves people stuck outside DELA. Carrying them straight into DELA, on a trial, with a ready profile, turns a listing into a working member and a freelancer attorneys can find.

## How it could go wrong
- Someone forwards the link: the email code still goes only to the listing's email.
- The listing has a placeholder email (claim.placeholder_domain): no code can reach the person. The page says "Contact us to claim this listing" and the team sends a link after changing the email.
- Wrong or old code, too many tries, a used link, an expired link: each gets its own plain message; nothing changes.
- Two tabs or two clicks: the claim runs once (request id, and the listing is locked while it runs).
- The person is already a member with another account: the claim stops and asks them to sign in to that account, so nobody gets two accounts.
- The person already used a Pro trial on that side: no second trial; they land on Free.
- The website does not answer while moving the plan: nothing is half done; the page says to try again in a few minutes.
- Someone guesses links: codes are long and random, only a hash is kept, and a limit for each address in a minute applies.
- The listing was taken down, or the person asked never to be listed: the link shows "This listing is no longer available."
- "Remove me" by someone else: it also needs the email code.
- Contact details: the claim page never shows the listing's email or phone.
- Confidential data: the profile notice appears where they type, as on every DELA page.

## Help article
"Claiming your Lawfecta listing" (freelancers, attorneys, agencies; all plans; switch claim_in_dela). Lawfecta Team: "How claim links work" on the Pipeline page.

## Settings and switches it uses
- New switch claim_in_dela, off until Stacey approves.
- New settings: claim.code_minutes (15), claim.code_tries (5), claim.free_plans (kind to website plan and trial plan: freelancer 3 and fl_pro, attorney 5 and att_pro, agency 3 and fl_business).
- Existing: trial.days (7), claim.plan_ids, claim.placeholder_domain, site.url, emergency.pause (email).
- No price and no fee.

## Questions to make it better
1. Agencies: when an agency claims, which plan is underneath and which plan is the 7-day trial? (Recommended: Freelancer Free underneath with an Agency Business trial, since Agency Business is the agency plan.)
2. Password: may DELA set the password the person types on the claim page on their website account? (Recommended: yes. The other way is the website's "forgot password" email, which is one more step and often lands in spam.)
3. How long should a claim link work? (Recommended: 60 days.)
4. The about 443 older claim listings from the member move: should the team be able to make links for them too, by website member number? (Recommended: yes.)
5. The old website profile page of a claim listing: leave it as it is (the rule that the current site stays unchanged), or add a "Claim this in DELA" button to it? (Recommended: leave it. The link we send is the way in.)
6. Attorneys who claim: start their pipeline stage "Claimed" at that moment and put any playbook prepared for them into their Library at their first DELA visit, as step 82b already does? (Recommended: yes.)
7. Before the switch goes on, does the lawyer's review of listing people who have not signed up (the gate on claim_listings) also cover the claim page and its email? (Recommended: send both to the lawyer together.)

## Stacey's answers (2026-11-30)
1. Agencies: **Agency Business trial**, on Freelancer Free underneath, so an agency falls back to Free when the trial ends.
2. Password: **yes, if DELA can set one, but claiming must not need a password.** So the claim is the email code only. After the claim the page offers "Choose a password" (DELA sets it on the website account through the website's API and never keeps it), because the website asks for a password to sign in to DELA. "Skip for now" is always there.
3. Link life: **until the team takes the listing down or the member is made inactive in the website's admin area.** No expiry date. DELA reads the member's website status each time the link is opened.
4. Older claim listings: **yes**, the team can make links for them by website member number.
5. Profile page: **"Don't worry about the old site, just here."** On this site, a claim listing's own website profile page gets a "Claim this listing" button that opens the DELA claim page for that member. It still needs the email code. Nothing changes on the old site.
6. Attorneys: **yes**, "Claimed" at the moment of the claim, and a playbook prepared for them goes into their Library on their first DELA visit (step 82b, as built).
7. Lawyer review: **yes**, the claim page and its email go to the lawyer together with claim listings.

Changes from the draft above that follow from the answers: no claim.link_days setting; the profile-page button opens /claim?m=MEMBER (works only for a member on a claim plan); claim.free_plans holds agency as Freelancer Free with the trial plan fl_business.

## Success looks like
Freelancer (a claim listing on Staging):
- Opens the link: sees their listing in DELA's design, no email or phone shown.
- Wrong code: plain message. Right code and a password: lands on the DELA Profile page, on Free, Pro trial running, profile filled from the listing.
- Opens the same link again: "This listing has already been claimed. Sign in."
Attorney (a claim listing on Staging):
- Claims the same way and lands on Home on Attorney Free with the Pro trial. Does not appear in Talent. The pipeline shows "Claimed".
Agency: claims and gets the plans from question 1.
Misuse: expired link, five wrong codes, a forwarded link from another browser, "Remove me", a listing with a placeholder email, an email that is already a member.
Owner, admin area, Pipeline: makes links for a batch, copies one, sees opened and claimed dates.
