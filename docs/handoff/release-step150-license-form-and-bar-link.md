# Release hand-off: the bar license pop-up repair and the link to the state bar profile, version step 150

Written 2026-12-24. This document lists every change to make in the outside knowledge base
(the FAQ help center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: (1) a repair of the pop-up "Add your bar license", (2) the new box "Link to your state bar profile (optional)"
- Version: step 150
- Where: Lawfecta (www.lawfecta.co)
- For: attorneys
- Switch: license_bar_link ("Bar license: an attorney can paste the link to their state bar profile"), set to Everyone. The repair has no switch.
- In short: an attorney whose license is not verified can now send it from the pop-up that opens at "Book a call", "Send message" or "Post the gig"; before, the "Send for the check" button could fall outside the pop-up on a laptop screen. When adding a license, an attorney can also paste the address of their own page on the state bar's website, so the Lawfecta Team can check the license sooner. The link is optional and does not replace the email check or the video call.
- Page: Profile, https://www.lawfecta.co/dela?tab=profile (card "License verification"), and the pop-up "Add your bar license"

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 1
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
None

## 4. Articles to revise

### Verify your bar license
- Category: For attorneys
- Section: Dela AI: Getting started
- File in this project: docs/help/articles/attorney/verify-your-license.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/upbeat-brown-2m1v48/docs/help/articles/attorney/verify-your-license.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=verify-your-license
- Why: a license can now carry a link to the attorney's state bar profile, and the pop-up's button is named.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What this guide covers | How to add your license, the two ways to show it is yours, and what happens next. | How to add your license, how to add the link to your state bar profile, the two ways to show the license is yours, and what happens next. |
| How to use it, step 4 (was step 4, now step 5) | 4. Under **How to show the license is yours**, choose the email check or the video call. | 5. Under **How to show the license is yours**, choose the email check or the video call. |
| How to use it, step 5 (now step 6) | 5. For the email check, enter an email on your bar record or at your firm's own domain, then click **Add the license**. | 6. For the email check, enter an email on your bar record or at your firm's own domain, then click **Add the license**. |
| How to use it, step 6 (now step 7) | 6. Open the email and click the link while signed in to Lawfecta. The Lawfecta Team then finishes the check. | 7. Open the email and click the link while signed in to Lawfecta. The Lawfecta Team then finishes the check. |
| Use it to full capacity, third bullet | - If you also hit a license check while posting a gig, sending a message or booking a call, Dela AI asks for it right there, so you can finish in one go. | - If you also hit a license check while posting a gig, sending a message or booking a call, Dela AI asks for it right there, so you can finish in one go. The pop-up "Add your bar license" has the same boxes, and its button is **Send for the check**. |

Steps added or removed:
- Added, How to use it, new step 4 (between the old steps 3 and 4): "4. If your state bar has a public page for you, copy its address from your browser and paste it in **Link to your state bar profile (optional)**. The Lawfecta Team opens it to check your license sooner. You can leave the box empty."
- Added, Use it to full capacity, new fourth bullet: "- Forgot the link? While your license is being checked, its row in the card **License verification** has the box **Link to your state bar profile (optional)**. Paste the address and click **Save the link**. To take the link off, empty the box and click **Save the link**."
- Added, Rules and common mistakes, new third bullet: "- The link to your state bar profile is a help for the Lawfecta Team. It does not show the license is yours, so you still confirm an email or have the video call."
- Added, Rules and common mistakes, new fourth bullet: "- Paste the address of a web page, for example one that starts with https://. Anything else is refused with "That does not look like a link to a web page.""
- Removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The article's one picture (docs/images/help/verify-your-license/1.png) points at the card "License verification" and the line "Add a license", which are where they were.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (one article changed, no picture).
- [x] Every button and box name matches the screen (checked in tests/pw/license-form-test.js and by tools/help_seed.py).
- [x] Every number comes from settings: the article names no number.
- [x] Every category and section name matches this project.
- [x] Every screenshot shows the released version: the one picture is unchanged and still correct.
