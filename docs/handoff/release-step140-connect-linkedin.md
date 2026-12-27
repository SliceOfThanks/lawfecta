# Release hand-off: Connect LinkedIn, version step 140

Written 2026-12-18. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: Connect LinkedIn, a way for a freelancer to pass the LinkedIn check by signing in to LinkedIn
- Version: step 140 (release commit ed4703be85b8b61704bc7528ef780a1af0b9c794, release record 49)
- Where: Live (www.lawfecta.co)
- For: freelancers and agency owners (their own freelancer profile)
- Switch: linkedin_connect, on "Everyone" since 2026-12-18
- In short: the "LinkedIn check" card on the freelancer Profile page has a new button, "Connect LinkedIn". It opens LinkedIn's own sign-in page. When the name on LinkedIn matches the name on the Dela AI profile and the typed address shows that last name, the check passes at once and the card shows "Verified". Anything else goes to the Lawfecta Team to check by hand, as before. The by-hand button "Ask for the check" stays.
- Page: https://www.lawfecta.co/dela?tab=profile (Freelancer workspace, the tab "Matching & verification", the card "LinkedIn check")

## 2. Summary of changes
- Articles to create: 1 ("Pass the LinkedIn check with Connect LinkedIn")
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Pass the LinkedIn check with Connect LinkedIn
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- Place in the order: right after "The LinkedIn check" and before "Your live profile"
- For: freelancers
- File in this project: docs/help/articles/freelancer/connect-linkedin.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-meitner-5t5w4c/docs/help/articles/freelancer/connect-linkedin.md)
- Summary line: Sign in to LinkedIn from your Dela AI profile and the LinkedIn check passes at once when the names match. No waiting for the Lawfecta Team, and no ID or passport.
- Numbers: 2 business days comes from the setting verify.target_business_days, 15 minutes from verify.linkedin_connect_minutes and 5 tries from verify.linkedin_connect_tries_per_day, as they are on the site on 2026-12-18. The text below already holds them.
- Links: the three lines under "Related" and the link in "Use it to full capacity" point to these Dela AI guides: The LinkedIn check, Become match-ready, Send proposals while your check runs. Point them to the same articles in the outside knowledge base. "Send proposals while your check runs" is not open to everyone yet: leave that line out until it is.

## What this guide covers
How to pass the LinkedIn check in about a minute by signing in to LinkedIn, and what happens when the names do not match.

## What it is
**Connect LinkedIn** is a button in the **LinkedIn check** card on your profile. It opens LinkedIn's own sign-in page. LinkedIn then tells Dela AI the name on your account. When it is the same as the name on your Dela AI profile, and the address you typed is your own profile, your check passes right away.

LinkedIn shares your name and profile photo with Dela AI. Dela AI keeps only your name. Dela AI never sees your LinkedIn password, never posts anything, and keeps no access to your account.

## Why you would use it
- You are verified the same day, without waiting for the Lawfecta Team.
- Attorneys can find you in Talent sooner.
- You share no ID documents.

## How to use it
1. Open **Profile**, then the tab **Matching & verification**.
2. In the card **LinkedIn check**, type your address in **LinkedIn profile address**. It looks like linkedin.com/in/your-name.
3. If you changed anything else on your profile, save it first. You leave the page for a moment.
4. Click **Connect LinkedIn**. LinkedIn's sign-in page opens.
5. Sign in on LinkedIn and allow Dela AI to see your name and photo.
6. You come back to your Dela AI profile. The card says the check has passed and shows **Verified**.

## The goal
The **LinkedIn check** card shows your address with **Verified**, and you get the notice "Your LinkedIn profile is checked".

## Use it to full capacity
- Use the same first and last name on Dela AI and on LinkedIn before you start. A short form such as Joe for Joseph is fine.
- Cannot sign in to LinkedIn on this computer? **Ask for the check** sends your address to the Lawfecta Team, who check it by hand, usually within 2 business days.
- After the check, confirm your availability so you are match-ready (see Become match-ready).

## Rules and common mistakes
- The name on LinkedIn must match your name on Dela AI. If it does not, nothing is refused: the Lawfecta Team checks it by hand and you get a notice.
- Type the address of your own LinkedIn profile. An address that does not show your last name, or one another member uses, is checked by hand by the Lawfecta Team.
- One LinkedIn account passes the check for one Dela AI member.
- Already verified? Your check stays verified unless a new sign-in passes. To change your LinkedIn address, type it in and click **Send for a new check**.
- You have 15 minutes to finish the sign-in, and 5 tries a day.
- Never type your LinkedIn password into Dela AI. You type it only on LinkedIn's own page.

## If something goes wrong
- **"The LinkedIn sign-in was cancelled. Nothing changed."** You pressed Cancel on LinkedIn. Click **Connect LinkedIn** to try again.
- **"That LinkedIn sign-in ran out or was used already."** It took too long, or the page was opened from an old link. Click **Connect LinkedIn** to start again.
- **"The name on LinkedIn is not the same as the name on your Dela AI profile"**: the Lawfecta Team will check it by hand. You do not need to do anything.
- **"The LinkedIn address you typed does not show that name"** or **"another Dela AI member already uses that LinkedIn address"**: the Lawfecta Team will check it by hand. You do not need to do anything.
- **"Your LinkedIn check is still verified and nothing changed."** You were verified already and the new sign-in could not confirm the new address. Click **Send for a new check** to have the Lawfecta Team look at the new address.
- **"Dela AI could not reach LinkedIn just now."** Try again in a few minutes, or click **Ask for the check**.
- **"Save your profile first"**: save your changes, then click **Connect LinkedIn**.

## Related
- The LinkedIn check
- Become match-ready
- Send proposals while your check runs

## 4. Articles to revise
None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff 3014dca to ed4703b: one new file, docs/help/articles/freelancer/connect-linkedin.md; no pictures).
- [x] Every button and box name matches the screen (app/dela-app.js, linkedinCard, and shared/dela-core.js for the messages).
- [x] Numbers were read from settings on the site on 2026-12-18.
- [ ] The HelpCrunch copy (exports/helpcrunch) was not rebuilt: tools/helpcrunch_export.py stops on eight guides of other features that have no section yet. The full text above is the copy to paste.
