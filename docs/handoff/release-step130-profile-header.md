# Release hand-off: the freelancer Profile header and status banner, version step 130

Written 2026-12-14. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

IMPORTANT: the feature is switched on for the Lawfecta Team and Lawfecta's test accounts only (switch profile_header on "Access list").
Add the new article to the outside knowledge base on the day the switch goes to "Everyone", not before,
and make the revision in section 4 on that same day.

## 1. What was released
- Feature: a new top of the freelancer Profile page while the freelancer edits it: "Edit profile", "Preview profile", "Help" and one status banner with a checklist inside it
- Version: steps 128 and 130, released together as one version (release commit 836dfe09b3dd87cbbe76018a3001cc2f68bec57b, release record 42, "steps-128-130")
- Where: Live (www.lawfecta.co)
- For: freelancers and agency owners (their own freelancer profile)
- Switch: profile_header, on "Access list" (the Lawfecta Team and Lawfecta's test accounts only) for admin testing
- In short: at the top of the Profile page, freelancers see at once whether attorneys can find them in Talent ("Hidden from Talent" or "Visible in Talent"), how many steps are complete, and one button for the next step. "View checklist" opens every step inside the banner, with "Edit", "View status" or "Update availability" on each row and "How matching works" at the bottom.
- Page: https://www.lawfecta.co/dela?tab=profile (Freelancer workspace)

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 1 (on the day the switch goes to "Everyone")
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Your Profile status banner
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- Place in the order: first in the section, before "Become match-ready"
- For: freelancers
- File in this project: docs/help/articles/freelancer/profile-status-banner.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/elegant-ride-9md0bb/docs/help/articles/freelancer/profile-status-banner.md)
- Numbers: {num:profile.availability_reconfirm_days} reads the setting profile.availability_reconfirm_days, 14 days on the site today. Write "14" in the outside copy.

## What this guide covers
How to read the status banner at the top of your Profile page, open its checklist, and use its button to take the next step toward match-ready.

## What it is
The top of the Profile page shows "Account / Profile" (click **Account** to open Settings), the title **Edit profile**, the line "Your freelancer profile. Save each section as you go.", and the buttons **Preview profile** and **Help**.

Just below sits the status banner. It has:
- A title: **Hidden from Talent**, **Visible in Talent**, **Matching paused** or **Checking status**.
- One sentence that says what is needed.
- A progress bar with how many steps are complete, for example "4 of 7 complete".
- **View checklist**, which opens the list of steps inside the banner.
- One main button for the next step.

## Why you would use it
- You see at once, without scrolling, whether attorneys can find you in Talent.
- The main button always takes you to the next thing you can do.
- The checklist shows every step that is left, so nothing is missed.

## How to use it
1. Open **Profile**. Read the banner title at the top of the page. **Visible in Talent** means attorneys can find and invite you. **Hidden from Talent** means a step is still missing.
2. Click the main button on the right of the banner. It names the first thing you can do:
   - **Continue setup**: opens the first required profile item that is still empty, with the cursor in its box. When that item is your services, the button says **Add services**.
   - **Start the LinkedIn check**: opens the LinkedIn check, so you can ask the Lawfecta Team to check your LinkedIn profile.
   - **Review details**: your LinkedIn check needs a correction or is out of date. Open it, read the reason, fix it and send it again.
   - **Confirm availability**: your availability is not confirmed yet, or your last confirmation ran out. It opens **Your availability** just below the banner.
   - **Update availability**: you chose **Not taking new work**. It opens **Your availability** so you can change your choice.
   - **View status**: the Lawfecta Team is checking your LinkedIn profile. There is nothing for you to do until they answer.
   - **Preview profile**: you are visible. It shows your profile the way attorneys see it.
   - **Contact support**: the Lawfecta Team paused matching on your account. It opens the support chat, or the Help page when the chat is not available.
   - **Retry**: Dela AI could not load your status. Click it to try again.
3. To see every step, click **View checklist** in the banner. There is one row for each required profile item, one for "LinkedIn check passed by the Lawfecta Team" and one for "Availability confirmed in the last 14 days". Steps that are not done come first, and the one that needs you now is highlighted. Click **Hide checklist** to fold the list again.
4. Click the link at the end of a row. **Edit** opens that profile item and puts the cursor in its box. **Start the LinkedIn check**, **View status** or **Review details** opens the LinkedIn check. **Update availability** opens **Your availability**.
5. In **Your availability**, click **Available for new work**, **Some hours only** or **Not taking new work**. The buttons in the banner only open these choices: your availability is saved when you click one of the three.
6. At the bottom of the checklist, click **How matching works** to read what match-ready means.

## The goal
The banner title says **Visible in Talent**, the sentence says "Attorneys can find and invite you." and the progress bar is full.

## Use it to full capacity
- Confirm your availability every 14 days to stay in Talent. When it runs out, the banner says "Confirm you're taking new work.", the date you last confirmed it and the day it ran out.
- Click **Preview profile** after a change to see your profile the way attorneys see it.
- Opening and closing the checklist keeps what you have typed in the form below, so you can check a step halfway through an edit.
- The checklist opens by itself the first time you visit while steps are left. Otherwise it starts folded. Once you click **View checklist** or **Hide checklist**, it opens or stays folded that way each time you come back.
- **Help** opens this guide in a new tab.

## Rules and common mistakes
- Choosing **Not taking new work** takes you out of Talent until you change it. The banner then says "You've chosen not to take new work." and its button is **Update availability**.
- While the Lawfecta Team is checking your LinkedIn profile, the banner says "The Lawfecta Team is reviewing your information." Wait for their answer. You do not need to send the check again.
- The checklist and the count list only the items your own account needs, so another freelancer can have a different number of steps.
- Editing your profile does not lift a pause. When the banner says **Matching paused**, contact the Lawfecta Team.

## If something goes wrong
- **"Checking status" and "We could not check your status.":** Dela AI could not load your status. Click **Retry**. If it keeps happening, reload the page.
- **"Matching paused" and "Matching is paused on your account. Contact the Lawfecta Team.":** click **Contact support**.
- **"Your LinkedIn check needs a correction.", followed by the Lawfecta Team's reason when they gave one:** click **Review details**, fix what the reason names and send the check again.
- **"Your LinkedIn check is out of date. Renew it.":** click **Review details** and send the check again.
- **The banner still says "Hidden from Talent" after a change:** click **View checklist** and look for a row that is not done.

## Related
- [Become match-ready](help:become-match-ready)
- [The LinkedIn check](help:linkedin-check)
- [How matching works](help:how-matching-works)
- [Your profile and how attorneys see it](help:your-live-profile)

## 4. Articles to revise

### Become match-ready
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/become-match-ready.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/elegant-ride-9md0bb/docs/help/articles/freelancer/become-match-ready.md)
- Why: with the new header on, the top of the Profile page no longer shows the badge "Visible in Talent" or "Not yet visible in Talent"; it shows the banner. Make this change only on the day the switch profile_header goes to "Everyone". In Dela AI the article is changed in the admin area, Help tab, on that day too (the file in this project keeps the old wording until then, so members without the switch read what they see).

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | Open **Profile**. At the top, the badge says **Visible in Talent** or **Not yet visible in Talent**. | Open **Profile**. At the top, the banner says **Visible in Talent** or **Hidden from Talent**, with how many steps are complete. Click **View checklist** to see every step. |

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. (The article has no pictures; Help Center pictures come later, when the switch is on for everyone and the layout from steps 128 and 129 is settled.)

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (3b87c3db, step 126d): two new files, docs/help/articles/freelancer/profile-status-banner.md (this one) and docs/help/articles/freelancer/choose-your-categories.md (step 128, in its own hand-off, docs/handoff/release-step128-services-skills.md); no article revised, removed or moved; no picture changed.
- [x] Every button and box name matches the screen (checked by tools/help_seed.py --check against app/dela-app.js, and by the browser test tests/pw/profile-header-test.js).
- [x] Every number comes from settings (profile.availability_reconfirm_days).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [x] No screenshots.
