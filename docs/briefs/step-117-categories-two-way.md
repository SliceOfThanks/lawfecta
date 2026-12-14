# Feature brief: a freelancer's categories match between the profile form and the public page

Step: 117   Builds on: step 17 (categories), step 115 (one profile), step 116 (the two-way match)
Status: built in acceleration mode. Stacey 2026-12-11: "IF THIS MEANS TOP CAT, SUB, AND SUBSUB CHANGED IN FORMS BOXES AND FRONT END - yes load the categories into the form automatically".

## Who
Freelancers and agencies (the Freelancer workspace), on every plan. Attorneys have no categories on their profile.

## What
The categories on the profile form ("Lawfecta categories", in "Services & skills") and the categories on the public directory page are the same list.
- When the form opens, the sub categories and sub sub categories on the public page load into the form. The top category is the one above them.
- A change saved on the form goes to the public page: the top category of the first pick, and every pick as a sub category.
- A change made on the public page shows in the form the next time it opens, with the line "Updated from your public page: Categories".

## Where
Profile (https://www.lawfecta.co/dela?tab=profile), "Services & skills", the line "Lawfecta categories".

## When
Reading happens each time the form opens. Sending happens on every save.

## Why
One profile. Attorneys search Talent by category and browse the directory by category; both must show the same thing.

## How it could go wrong
- A member transferred from the old site has many categories on the public page and few in DELA, and a save replaces the long list: the first time, the page's categories are ADDED to the form's (neither place loses one). A save made before the form ever opened does not send categories over a page that holds other ones.
- The public page has no categories (or the website answers without them): the form's categories are never emptied by that.
- The website holds a category DELA does not know: it is left out of the form (dela_categories_clean), as in step 17, and every save sends it back with the form's categories, so it stays on the page.
- The page or DELA's category list cannot be read at the moment of a save: the categories are held back, the rest of the save goes out.
- The two lists together are more than profile.categories_max: the form's own come first, then the page's up to that number, and the line at the top of the form says how many did not fit.
- AI review issue 52 (fixed before release): unknown categories kept, a failed lookup holds, sending needs the two-way switch, the new setting name, the limit.
- The website allows one top category; DELA allows picks under more than one: the public page gets the top of the first pick, every pick is still sent as a sub category.
- The website does not accept the category values: nothing else on the save is lost, and DELA's read-back shows it (PILOT_CHECKS 117-1).
- The same guards as step 116: nothing is read while a save is on its way or failed, or when the other workspace owns the listing.

## Settings and switches it uses
- profile_two_way (on for everyone): the reading.
- bd.categories_match (new, on, migration 0275): the sending, on her words above. It works only while profile_two_way is on for the member. The step 17 setting bd.push_categories stays off: earlier versions read it and would send without the guards below, so going back a version stops the sending by itself.
- profile.categories_max (existing): the most categories a profile holds.

## Questions, and how Claude answered them (acceleration mode)
1. First match, DELA and the page differ: which wins? **Neither. They are added together**, so nothing transferred from the old site is lost.
2. Does an empty public page empty the form? **No.**
3. Does removing every category on the form empty the public page? **No, not yet.** The website needs a top category. A member who wants none asks the Lawfecta Team.
4. Attorneys? **No change.** They have no categories on the profile.
5. A new switch? **No.** The existing switch and the existing setting cover it.

## Success looks like
- Test freelancer: pick a category, save, and DELA's read-back of the public page holds it.
- Change it on the form, save: the read-back changes.
