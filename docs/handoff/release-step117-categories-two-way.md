# Release hand-off: a freelancer's categories match between the profile form and the public page, version step 117

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: a freelancer's categories (top category, sub category, sub sub category) match between the profile form and the public directory page
- Version: step 117
- Where: Live (www.lawfecta.co)
- For: freelancers and agencies

## 2. Summary of changes
- The categories on a freelancer's public page load into the profile form when it opens (Profile, "Services & skills", the line "Lawfecta categories").
- A change to the categories saved on the form shows on the public page, with its top category.
- The first time the two meet, the public page's categories are added to the form's, so nothing is lost.
- One help article has one line changed. No new article, no new picture.

## 3. Articles to create
None

## 4. Articles to revise
### Your profile form and your public page always match
- Audience (category): everyone. Kind: article. Shows only when the profile_two_way switch is on.
- File in this project: docs/help/articles/everyone/profile-and-public-page.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/cool-mendel-zmwsbz/docs/help/articles/everyone/profile-and-public-page.md)
- Section "Rules and common mistakes", the line before last.
- Old wording: "Your photo and your categories follow their own rules and are not changed by this."
- New wording, two lines in its place:
  - "For freelancers and agencies, your categories match too. The categories on your public page load into the form when it opens, and a change you save on the form shows on your public page with its top category. A public page with no categories never empties the categories on your form."
  - "Your photo follows its own rules and is not changed by this."

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None

## 8. Consistency check
- The names "Services & skills", "Lawfecta categories" and "Save and update my directory listing" were checked against app/dela-app.js.
- The list was taken from git diff of docs/help/articles and docs/images/help between step 116b (ab8c6c0) and step 117.
