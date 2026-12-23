# Release hand-off: the profile form and the public page always match, version step 116

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the profile form and the public directory page always match (two-way)
- Version: step 116
- Where: Live (www.lawfecta.co)
- For: both (attorneys, freelancers and agencies)
- Switch: profile_two_way, on "Access list" at release (the test accounts and the Lawfecta Team). Stacey turns it to "Everyone" after her check. Add the article to the outside knowledge base only once it is on "Everyone".
- In short: A member has one profile. A change saved on the profile form in DELA shows on the public directory page. A change saved on the public page shows in the form the next time the form opens, with a line that names the boxes. A box cleared on the form is cleared on the public page.
- Page: Profile (https://www.lawfecta.co/dela?tab=profile)

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Your profile form and your public page always match
- Category: Platform Overview
- Section: this project's HelpCrunch list (tools/helpcrunch_export.py) keeps this article under "add later" until the switch is on "Everyone". Then place it in "Getting started with DELA", after "Settings and account".
- Place in the order: see the line above
- For: attorneys, freelancers and agencies
- Shows only when: the profile_two_way switch is on for the member
- Summary line: You have one profile. A change you save on the profile form shows on your public directory page, and a change you save on your public page shows on the form.
- File in this project: docs/help/articles/everyone/profile-and-public-page.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/cool-mendel-zmwsbz/docs/help/articles/everyone/profile-and-public-page.md)

## What this guide covers
How the profile form in DELA and your public Lawfecta directory page stay the same, and what happens when you change either one.

## What it is
You have one profile. You can change it in two places: the profile form in DELA, and the editor on your public directory page. Whatever you save in one place shows in the other.

## Why you would use it
- You never have to type the same thing twice.
- Attorneys and visitors always see what you last saved.
- You can take something off your public page by clearing the box on the form and saving.

## How to use it
1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). The form opens with what your public page shows now.
2. Change any box on the form.
3. Scroll to the bottom of the form and click **Save and update my directory listing**. Your public page is updated.
4. Look at the **Directory listing** card. It says when your listing was updated.
5. If you changed your public page on the website instead, open **Profile** again. A line at the top of the form names the boxes that were updated from your public page.

## The goal
One profile that reads the same everywhere, without extra work.

## Use it to full capacity
- Clear a box on the form and save to remove it from your public page. Open your public page after to check, and tell the Lawfecta Team in **Help** if it is still there.
- Use the "✦" helpers on the form to draft your text, then save once.

## Rules and common mistakes
- A change shows in the other place only after you save it.
- Bold text and pictures you add on the form stay on the form. Your public page shows the words.
- If you change your About, Experience or Education on your public page, the form takes the new words, and the bold text and pictures in that box on the form are replaced by them.
- Text on your public page that looks like sensitive or client information is not copied into the form. The form tells you when that happens.
- For freelancers and agencies, your phone, website, LinkedIn address and booking link are never shown on your public page.
- Your photo and your categories follow their own rules and are not changed by this.
- Your profile is public. Do not include confidential client information, client names or case details.

## If something goes wrong
- **Your public page did not change:** look at the **Directory listing** card on the form. If it says your listing could not be updated, your profile is still saved. Open **Help** and tell the Lawfecta Team.
- **The form shows older words than your public page:** close the form and open **Profile** again. The form reads your public page each time it opens.

## Related
- [Services and prices that win work](help:services-and-prices)

## 4. Articles to revise
None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (step 115, commit da878ea).
- [x] Every button and box name matches the screen ("Profile", "Save and update my directory listing", "Directory listing", "Help").
- [x] Every number comes from settings and matches config/decisions.json (this change has no numbers).
- [x] Every category and section name matches this project.
- [x] Every screenshot shows the released version (none).
