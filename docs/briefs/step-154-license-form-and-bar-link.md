# Feature brief: the bar license pop-up that could not be sent, and the link to the state bar profile

Step: 150   Spec references: Step 3 (profiles and verification), step 96b (the license asked in place)
Status: questions answered by Claude (acceleration mode), built and tested

Stacey 2026-12-24, with a screenshot of the pop-up "Add your bar license": "(1) bug fix, when an attorney isnt verified and clicks on "book a call" this pops up but i cannot submit. (2) attorneys should also be able to paste the link to their state bar profile (CA has public links, etc)"

## Who
- Attorneys on every plan (att_free, att_plus, att_pro, att_business) whose bar license is not verified yet.
- The Lawfecta Team, who check each license on the state bar's own website.
- Freelancers are not touched.

## What
1. The fix. An attorney whose license is not verified clicks "Book a call", "Send message" or "Post the gig" and gets the pop-up "Add your bar license". On a laptop-size window the form is taller than the window. It ran out of the bottom of the white card, and the buttons "Not now" and "Send for the check" lay over the page behind the pop-up, where they could not be used. Done means: the form scrolls inside the card, and the title and the two buttons stay in view at every window size.
2. The link. When adding a license, the attorney can paste the address of their own page on the state bar's website in the box "Link to your state bar profile (optional)". The Lawfecta Team sees the link on the license card and opens it, in place of searching the state bar's lookup. Done means: the link is saved with the license, the attorney can add, change or clear it while the license is being checked, and the Team sees it with the website's name.

## Where
- The pop-up "Add your bar license" (opened from a freelancer's profile in Talent by "Send message" or "Book a call", and from a gig by "Post the gig").
- The Profile page, https://www.lawfecta.co/dela?tab=profile, card "License verification": the box in "Add a license", and on each license that is being checked, with the button "Save the link".
- The admin area, https://www.lawfecta.co/dela-admin?tab=verify, card "Attorney licenses": the link, its website name and a caution on the license's card, and each change in "History".

## When
The link is given with the license or any time while the license is "pending" or "needs more". Once the license is decided (verified, not verified, withdrawn), the link stays as it was.

## Why
- The fix: an attorney who cannot send the license cannot write to a freelancer, book a call or post a gig. That stops a hire at its first step.
- The link: California and other states give every attorney a public page. A pasted link takes the Team straight to the record, so the check is quicker and a wrong match (two attorneys with one name) is less likely.

## How it could go wrong
- Someone pastes a link to a page that is not the state bar's, made to look like it. The link is never proof: the card shows the website's name in plain words and says "Check that the website is the state bar's own before you rely on it. The link does not show the license is theirs." The email check or the video call is still required, and "Verify" still needs how the attorney showed it is theirs.
- A harmful link (javascript:, data:, a sign-in inside the address, a number address, a name inside a private network). Only http and https links to a named website are kept. Quotes, spaces and angle brackets are refused. The server never opens the link. The admin link opens in a new tab and tells the other website nothing about the admin area.
- A link pasted without "https://" in front: it is added, not refused.
- A link over 500 letters: refused, never cut short and saved.
- Two clicks on "Save the link": the same link twice is one change. Changes are limited each day (setting verify.link_changes_per_day).
- Another member tries to change the link: refused, the license is found only for its own attorney.
- The switch is off: the box is not shown, and a link sent anyway is left out without refusing the license.
- Sensitive data: a link is not sensitive data. The pop-up still says "We never ask for ID documents."
- The fix on a small phone window: the buttons stay inside the card (checked at 390 by 600).

## Help article
"Verify your bar license" (docs/help/articles/attorney/verify-your-license.md, attorneys, switch attorney_verification) is revised: a new step 4 for the link, how to add it later with "Save the link", and two rules. Migration 0871.

## Settings and switches it uses
- Switch license_bar_link (new): the link box. Set to Everyone at the release, because Stacey asked for the feature in her own words and the box is optional.
- Setting verify.link_changes_per_day (new, 10, suggested): changes of the link on one license in a day.
- The fix has no switch: it is a repair of a screen every attorney already has.

## Questions to make it better (answered by Claude, acceleration mode; Stacey can ask for a change)
1. Does the link count as proof that the license belongs to the member? No. A public page proves the license exists, not who is typing. The email check or the video call stays required.
2. Is the link required? No, optional. Many state bars have no public page with its own address.
3. Only links on a list of state bar websites? No. The list would need upkeep for more than 50 bars, and a missing one would block a real attorney. The Team reads the website name before relying on the link.
4. Does Dela AI open the link and read the page? No. The server never opens a pasted link. The Team opens it.
5. Where does the box go? Under "Name exactly as on the state bar record", in the pop-up and in "Add a license" on the Profile page.
6. Can the attorney add the link after sending the license? Yes, on the Profile page while the license is being checked.
7. Who sees the link? The attorney and the Lawfecta Team. Freelancers and the public profile do not.
8. Switch state at the release? Everyone. The fix reaches everyone at once in any case.

## Success looks like
- At a window of 751 by 693 (Stacey's screenshot) and 390 by 600, "Send for the check" is inside the pop-up and a click lands on it; the form scrolls inside the card.
- A bad link is refused under its box; a good one is saved with the license; the license still waits for the Team.
- The Profile page shows the link on the license, and "Save the link" changes it.
- The admin card shows the link, the website name and the caution.
- Tests: supabase/tests/license_bar_link_test.sql, supabase/functions/api/profiles_test.ts (step 154), tests/pw/license-form-test.js.

## Follow-up 154b, 2026-12-26 (after release 90)
From AI review 161 ("Should fix soon") and the agent's check of 2026-12-26 (13 of 13 steps pass, docs/tests/reports/step-154-license-form-report-2026-12-26.md):
- The license history keeps the full link: "link_set" and "link_removed" keep the new link and the one it replaced, "added" keeps the link that came with the license (migration 0872). Why: an earlier link could not be read back once it was replaced.
- verify.link_changes_per_day (10, suggested) is listed in config/decisions.json, section "Profiles, reviews and risk".
- In the pop-up "Add your bar license" a refusal is written in the error color (note F of the check: it looked like the grey hint).
- Tests added: the pop-up opened from "Book a call" while a license is being checked, with "OK" inside the pop-up; the history lines; a freelancer and a member on hold cannot save a link; the fixed wait in the browser test replaced.
- Question, waiting for Stacey (asked 2026-12-26): does the link box need the sensitive data notice? Claude suggests no. A state bar profile address is public and holds none of the sensitive kinds; the box refuses a link that carries a name and password. Stacey can ask for the notice.
- Not changed, for Stacey to decide: a link that names a side (side=attorney) offers the switch to that workspace with a card instead of switching by itself (step 113), and on the Profile page it shows no card at all (note A of the check).

