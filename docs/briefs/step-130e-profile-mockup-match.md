# Feature brief: the freelancer Profile editor matched to the mock-up (step 130e)

Step: 130e   Spec references: steps 130, 130c and 130d (docs/briefs/step-130-profile-header.md, docs/briefs/step-130c-profile-editor-refinement.md), Stacey's two mock-up pictures of 2026-12-20 ("Edit profile" with the checklist open, and with it closed)
Status: questions answered (Stacey 2026-12-20: "Build", after the comparison of the live page with the mock-up and three recommendations; the other questions answered by Claude in acceleration mode)

## Who
Freelancers and agency owners editing their own freelancer profile on the Profile page, on every plan (fl_free, fl_plus, fl_pro, fl_business). The Lawfecta Team and the four test accounts see it first. Attorneys are not affected.

## What
Steps 130 and 130c built the new top of the Profile page and the "Profile sections" menu. Set beside Stacey's mock-up, the page still differed in about 20 places. This step closes them:
- The banner counts the groups of the checklist ("4 of 5 complete"), has five groups, and says "Confirm your availability so attorneys can find you."
- Each row of the checklist has one action at the right. A group that is done shows no "Show N items". The "LinkedIn verification" row says "View status" once the check has passed. Done rows have a green circled tick. "How matching works" is a full row that folds, and "Show all requirements" sits inside it.
- The line under the title "Edit profile" is gone.
- The menu is one flat list in the mock-up's order: Basics, Services & skills, Experience, Work availability, Meeting hours, LinkedIn check, Documents, then "More": Articles, Promotions, Reviews. Work availability has a solid orange dot while it needs the member, and a done item has a solid green tick.
- "Services & skills" holds the categories, practice areas, tools and skills, and under them the services with prices.
- "Basics" holds the photo with the name beside it, "Change photo" at the right, "Fill from listing" at the top right, Headline and Summary with "Write with Dela AI" at the right of each label, one short line under Summary about client names, and "Save changes" at the bottom right. The name boxes open from "Edit name". "Work hours & agreement" and "Contact details" are folded boxes at the bottom of Basics.

Done looks like: the page reads like the mock-up in both of its states, and every box a member could reach before is still reachable.

## Where
Dela AI, Profile (https://www.lawfecta.co/dela?tab=profile), Freelancer workspace. Code: app/dela-app.js (profileHeader, pfMenu, drawProfile, formCard, field, writeWithDela), shared/dela-core.js (styles). Help: docs/help/articles/freelancer/profile-menu.md and profile-status-banner.md.

## When
Every time the Profile page draws for an account with both switches on. Nothing about saving changes.

## Why
The mock-up is shorter and calmer: one count a member can read at a glance, one action per row, seven places in the menu. Fewer things to read means more freelancers finish the profile and confirm availability, which is what puts them in Talent.

## How it could go wrong
- A group shows done while an item in it is missing. Rule: a group is done only when every item in it is done; "N of M" counts groups, and each group that is not done says which item is next and how many of its items are done.
- Time zone, hours a week and the agreement lose their place. Rule: they are counted in "Profile information", and their boxes sit in the folded box "Work hours & agreement" in Basics, which opens by itself when one of them is missing or when a link names one of them.
- A member cannot find where to change the name. Rule: "Edit name" sits right under the name; the boxes open by themselves when a name is missing.
- The public profile notice is read too late. Rule: the short line sits under Summary as in the mock-up, and Headline and Summary both carry it as their description, so a screen reader says it when the cursor enters either box.
- Two Save buttons in "Services & skills". Rule: one button, "Save changes", at the bottom of the part; it saves the whole profile, as every Save on this page does.
- A link elsewhere in Dela AI names a part that moved (Home rows, the checklist, the meeting hours note). Rule: every place keeps its id; the box around it opens and the cursor goes in the item's own box.
- The older layouts change by accident. Rule: every change is inside profile_header or profile_menu; with either off the page is as it was.

## Help article
- Revised: "Find your way around your Profile" (profile-menu, switch profile_menu): the flat menu, the new names, what moved into Basics and into "Services & skills", "Edit name", "Change photo", "Fill from listing", "Save changes".
- Revised: "Your Profile status banner" (profile-status-banner, switch profile_header): the count of groups, the five groups, one action per row, where "Show all requirements" is.
- The older guides that name the tab row or "Fill from my Lawfecta listing" stay as they are while profile_menu is not on "Everyone" (list in docs/PLAN.md); they are revised the day it opens.

## Settings and switches it uses
- profile_header and profile_menu (both on "Access list": the Lawfecta Team and the test accounts). No new switch: the step changes only what those two already draw.
- profile.required.freelancer and the availability days, read from the profile's state as before. No price, fee or limit.

## Questions to make it better
1. Count groups ("4 of 5") or items ("13 of 14")? Stacey 2026-12-20: groups, with time zone, hours a week and the agreement counted in "Profile information".
2. The menu? Stacey 2026-12-20: a flat list in the mock-up's order and names; the two services items merged into "Services & skills"; "Work hours & agreement" and "Contact details" inside Basics; Articles, Promotions and Reviews at the bottom under "More".
3. The name boxes? Stacey 2026-12-20: behind an "Edit name" link next to the name.
4. Where does "Show all requirements" go? Answer (Claude): inside "How matching works", under its text, so the checklist has one action per row as drawn.
5. Does a group that is not done still open its items? Answer: yes, "Show N items" stays on a group that is not done and has more than one item, because the member needs to see which items are left. A done group shows only its action.
6. The photo? Answer: "Change photo" (or "Add a photo" with none) at the right of the name opens the upload button and the ready-made pictures. With no photo it starts open, as since Michelle's sign-up test of 2026-12-04.
7. The public profile notice? Answer: one short line under Summary, "Your profile is public. Leave out client names, case details and confidential client information.", tied to both boxes for screen readers.
8. The Save button? Answer: "Save changes" at the right. The line "Every save updates your directory listing." stays just above it, so the name no longer has to say it.
9. "Next: ..." beside Save? Answer: not shown with the menu; the menu is beside the form.
10. The "?" field help and "Let Dela AI draft your headline, summary and services"? Answer: both stay. They are working help the mock-up does not draw, and the Help Center guides name them.
11. The pill "Required for matching" and the hint under "Fill from listing"? Answer: not shown with the menu. The menu's marks say what is needed, and the hint is the button's description (shown on hover, read by screen readers).
12. The page's cream background and plum headings? Answer: the title is larger, as drawn. The colors stay the app's own (Stacey 2026-11-19: burgundy stays), so the Profile does not look different from every other page.
13. The readiness card under "LinkedIn check" still counts items ("13 of 14 steps done"). Answer: unchanged in this step; it says "steps", the banner says groups "complete". Noted for Stacey.

## Success looks like
- In the mock-up's state (everything done but availability): "4 of 5 complete", five rows, "Work availability" highlighted with "Update availability", four rows with a green circled tick, "View status" on "LinkedIn verification", "How matching works" as the last row.
- The menu reads Basics, Services & skills, Experience, Work availability, Meeting hours, LinkedIn check, Documents, More, Articles, Promotions, Reviews, with the dot and the tick.
- Basics: name beside the photo, "Edit name", "Change photo", "Fill from listing", Headline, Summary, the short line, "Save changes" at the right.
- Every link that names an item still puts the cursor in that item's own box (tests/pw/profile-menu-test.js, profile-header-test.js).
- With profile_menu or profile_header off the page is as before (profiles-test, profile-tabs-test, categories-test stay green).
- A screenshot beside each of the two mock-up pictures.

## Built and tested (2026-12-21)
- Built as the answers above say. Browser tests: tests/pw/profile-menu-test.js (200 checks) and tests/pw/profile-header-test.js (150 checks), with the older layouts checked unchanged in profiles, profile-tabs and categories.
- Help: wave 80 (migration 0704) revises "Find your way around your Profile" and "Your Profile status banner".
- Check file: docs/tests/step-130e-profile-mockup-chatgpt-prompt.md.
- Not in this step: the public profile page a visitor sees, and the older guides listed in docs/PLAN.md under "Before profile_menu goes to Everyone".
- AI review (GitHub issue 126): the notice line under Summary also says that anyone can open the directory page; the tests and check file changes it asked for are in. Its wish to move the line above Headline is left for Stacey, because her mock-up has it under Summary.
