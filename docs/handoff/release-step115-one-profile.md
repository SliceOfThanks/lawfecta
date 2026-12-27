# Release hand-off: one profile (every save updates the directory listing), version step 115

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: one profile. Every save of the profile form updates the member's public directory listing.
- Version: step 115
- Where: Live (www.lawfecta.co)
- For: both (attorneys, freelancers and agencies)
- Switch: none of its own. It follows the existing switch bd_profile_sync, which is on.
- In short: The profile form has one save button, "Save and update my directory listing", and every save updates the public directory listing. The tick box "Also update my Lawfecta directory listing", the button name "Save to DELA only" and the button "Fill from my Lawfecta listing" are removed. In "Get started", each screen finished with "Continue" also updates the listing. No existing listing was changed by the release: a listing changes the next time its profile is saved.
- Page: Profile (https://www.lawfecta.co/dela?tab=profile) and Get started (https://www.lawfecta.co/dela?tab=start)

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 2
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
None

## 4. Articles to revise

### Services and prices that win work
- Category: Freelancer FAQs
- Section: DELA: Profile and matching
- File in this project: docs/help/articles/freelancer/services-and-prices.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/cool-mendel-zmwsbz/docs/help/articles/freelancer/services-and-prices.md)
- Why: there is no longer a choice between saving to DELA only and saving to the listing. Every save updates the listing.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| Step 4 | Save. **Save and update my directory listing** also updates your Lawfecta listing. | Click **Save and update my directory listing**. Every save updates your public profile. |

Steps added or removed: None

### Get started in five short screens
- Category: Freelancer FAQs
- Section: this project's HelpCrunch list (tools/helpcrunch_export.py) does not place this article in a section yet. If it is already in the outside knowledge base, change it where it is. If it is not there, skip it: it shows in DELA's own Help Center.
- File in this project: docs/help/articles/freelancer/get-started-freelancer.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/cool-mendel-zmwsbz/docs/help/articles/freelancer/get-started-freelancer.md)
- Why: members have one profile, so the article no longer speaks of a separate "Lawfecta listing", and each finished screen is now saved to the profile.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| Step 1 | On the first screen, **Tell DELA about your work**, check your name. If you filled in your Lawfecta listing, DELA has already put your name, company, place and About text here, so you do not type them again. Or use **Paste my LinkedIn About** or **Paste my resume**. | On the first screen, **Tell DELA about your work**, check your name. Details you already gave Lawfecta (your name, company, place and About text) are here already, so you do not type them again. Or use **Paste my LinkedIn About** or **Paste my resume**. |
| Step 2 | A photo on your listing shows here by itself. With no photo yet, click **Upload a photo** or pick one of the ready-made pictures under **Add a photo**. | Your profile photo shows here by itself. With no photo yet, click **Upload a photo** or pick one of the ready-made pictures under **Add a photo**. |
| The list of rules under the steps, the line about photos | A photo you upload in DELA, a ready-made picture you choose, or the default picture after **Use the default picture**, stays. A new photo on your listing only replaces an earlier listing photo. | A photo you upload here, a ready-made picture you choose, or the default picture after **Use the default picture**, stays. |
| The same list, a new line right after the line about photos | (no line) | Each screen you finish is saved to your profile, so nothing is lost if you stop and come back. |

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The existing pictures of these two articles show nothing that changed.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (step 114, commit 7c774c0).
- [x] Every button and box name matches the screen ("Save and update my directory listing", "Continue", "Upload a photo", "Add a photo", "Use the default picture").
- [x] Every number comes from settings and matches config/decisions.json (this change has no numbers).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [x] Every screenshot shows the released version (none changed).
