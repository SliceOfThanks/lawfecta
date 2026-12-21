# Feature brief: the freelancer Profile editor, closer to the mock-up (step 130c)

Step: 130c   Spec references: step 130 brief (docs/briefs/step-130-profile-header.md), step 129 brief (profile tabs), step 128 brief (Categories & skills), Stacey's mock-ups of 2026-12-14 (collapsed and expanded "Edit profile"), the design review "Dela-AI-Profile-Mockup-UX-Review" of 2026-12-14
Status: questions answered (acceleration mode, Stacey 2026-11-19)

## Who
Freelancers and agency owners editing their own freelancer profile on the Profile page. Every plan (fl_free, fl_plus, fl_pro, fl_business). The Lawfecta Team tests it first. Attorneys are not affected.

## What
Stacey sent the step 130 test report (35 of 35 passed) with a design review of the live page against her mock-up. The review keeps the header, the banner and all the matching rules, and asks for a refinement pass:
- Phase A: one Help control. The separate "Learn more about this page" link above the header is not shown on the freelancer Profile with the new header; "Help" opens the same guide beside the page.
- Phase B: a compact checklist. The banner's checklist shows milestones (Work availability, Profile information, Services & skills, Professional experience, Work hours & agreement, LinkedIn verification) instead of 14 separate rows. The count stays the true "N of M". Each milestone opens to show its own items with their own Edit links, and "Show all requirements" opens them all.
- Phase C: one profile menu. A single "Profile sections" menu at the left (with icons and status marks) replaces the row of tabs, the inner section menu and the availability card above the page. Basics holds the photo, the name, Headline and Summary together, each with "Write with Dela AI", and one Save button. Every existing part stays reachable: Categories & skills, Services, Experience & education, Work hours & agreement, Work availability, Meeting hours, LinkedIn check, Contact details, Profile documents, Articles, Promotions and Reviews.
- Phase D: screenshots compared with the mock-up in three account states (many items missing, only availability missing, match-ready), and keyboard checks (Tab order, focus, Enter and Space).

Done looks like: a freelancer sees at once whether attorneys can find them, the one next thing to do, and where to edit each part of the profile, from one menu.

## Where
Dela AI, Profile tab (https://www.lawfecta.co/dela?tab=profile), Freelancer workspace. Code: app/dela-app.js (drawProfile, formCard, profileHeader, learnMore), shared/dela-core.js (styles), admin/dela-admin.js (the switch in the Profile group), a switch migration and a Help Center wave.

## When
Every time the Profile page draws. The checklist and the menu only change what is shown; saving works exactly as before.

## Why
New freelancers with the most missing items got the longest checklist, and the page had three ways to move around (tabs, the inner menu and the availability card). The mock-up asks for one menu and a short list of milestones, so members reach the next edit without hunting. It helps Lawfecta because more freelancers become match-ready.

## How it could go wrong
- A milestone shows done while one of its items is missing. Rule: a milestone is done only when every item in it is done, and the count always counts items, never milestones.
- A required item that a later setting adds has no milestone. Rule: an unknown item goes to "Profile information", so it is always listed.
- The agreement is hidden by the grouping. Rule: it stays its own item with its own Edit link inside "Work hours & agreement".
- Opening a milestone or the checklist loses typed work or saves. Rule: opening and closing only change what is shown; nothing redraws and nothing is sent.
- A link elsewhere in Dela AI points at a part of the profile that moved (Home cards, checklist links, "Your availability", the LinkedIn check, services, articles). Rule: every place keeps its id, and the menu opens the part that holds it.
- Two menus at once. Rule: with profile_menu on there is no tab row and no inner menu; with it off the page is exactly as before (profile_tabs on or off).
- Status marks on optional parts. Rule: only parts with a required item, Work availability and the LinkedIn check get a mark.
- A screen reader cannot tell the state. Rule: marks have words ("needs attention", "done"), milestone buttons say expanded or collapsed, the current menu item has aria-current.

## Help article
- New: "Find your way around your Profile" (freelancer, every plan, switch profile_menu, screen profile, wave 66): the menu, its groups and marks, Basics, and where each part went.
- Revised: "Your Profile status banner" (switch profile_header, wave 66): the milestones, "Show all requirements", and "Help" opening the guide beside the page.
- Older articles that name the tabs (step 129's waves 60 and 70, held) stay as they are while profile_menu is not on "Everyone"; the day it opens to everyone, they are revised in the same step.

## Settings and switches it uses
- New switch profile_menu (off; "Access list" for the admin test, freelancer side only). Admin area, Switches, Profile group.
- profile_header (on "Access list" since step 130): the milestones and the single Help control follow it.
- profile.required.freelancer (which items exist) and profile.availability_reconfirm_days (read through the profile's state) as before. No price, fee or limit.

## Questions to make it better (answered by Claude, acceleration mode; Stacey can ask for a change)
1. Show the mock-up's 5 rows and "4 of 5"? Answer: no. The count stays the true count of the account's items ("2 of 14"). The list shows 6 milestones, each with its items inside, as the review asks.
2. Which milestones? Answer: Work availability (availability confirmed); Profile information (first name, last name, headline, summary, and any profile item a later setting adds); Services & skills (practice areas, at least one service, tech tools); Professional experience (experience, education); Work hours & agreement (time zone, hours a week, the agreement); LinkedIn verification (LinkedIn profile address, the LinkedIn check). Availability gets its own milestone, as in the mock-up, because it has its own button and repeats every 14 days.
3. Are milestones open or folded? Answer: folded, like the mock-up. The milestone that needs attention is highlighted, says what is next ("Next: Headline") and its button goes straight to that item. Each milestone has its own "Show items" control, and "Show all requirements" opens every milestone at once.
4. What does "Help" open now? Answer: the guide for this page in the help panel beside the page (the same panel "Learn more about this page" opened), with "Open in Help Center" for a full page. The separate "Learn more about this page" link is not shown on the freelancer Profile with the new header.
5. One menu or tabs? Answer: one "Profile sections" menu at the left, behind a new switch profile_menu, so it can be tested and turned off on its own. It replaces the tab row (step 129) and the inner menu. With the switch off, nothing changes.
6. How is the menu grouped? Answer: "Your profile": Basics, Categories & skills, Services, Experience & education, Contact details, Profile documents. "Getting matched": Work availability, Work hours & agreement, LinkedIn check. "Meetings": Meeting hours. "More on your listing": Articles, Promotions, Reviews. Services sits under "Your profile" because "At least one service" is required for matching. A part shows only when its feature is on, as today.
7. Which marks? Answer: an orange mark on a part with a required item still empty, a clock on Work availability while it is not confirmed, a green tick on Work availability when confirmed and on LinkedIn check when passed, and "in progress" while the Lawfecta Team checks. No mark on optional parts.
8. What is in Basics? Answer: the photo with the member's name and "Freelancer" and the photo buttons, first and last name side by side, Headline and Summary (each with "Write with Dela AI"), the public profile notice, and "Fill from my Lawfecta listing" at the top right. Summary is no longer a separate part. "Edit: Summary" still puts the cursor in the Summary box.
9. "Save changes" as in the mock-up? Answer: no. The button keeps its exact effect in its name, "Save and update my directory listing" (the review allows either; the explicit name is already tested and clear).
10. What happens to the column "Visibility & publishing" at the right? Answer: not shown with the menu. The banner says whether attorneys can find the member, "Preview profile" is at the top, and the directory listing lines move under the Save button.
11. Where does "Your availability" go? Answer: into "Work availability" in the menu. The banner's availability buttons open it and put the cursor on the first choice; they still never save.
12. What is in "LinkedIn check"? Answer: the LinkedIn check card first, then the readiness card that was on the "Matching & verification" tab.
13. "Meeting schedule" or "Meeting hours"? Answer: "Meeting hours" in the menu, as in the mock-up, so it reads apart from "Work availability". The card inside keeps its title "Your availability for meetings".
14. The report saw "Unsaved changes" while a save was running. Answer: the line now says "Saving..." while a save runs.
15. Attorney side? Answer: unchanged.

## Success looks like
- The banner shows 6 milestones folded, the right one highlighted, its button opens the right box; each milestone opens to show its items with their Edit links; "Show all requirements" opens them all; the count is the true "N of M" (tests/pw/profile-header-test.js).
- "Help" opens the guide beside the page; no "Learn more about this page" link on the freelancer Profile with the new header.
- With profile_menu on: one menu, no tab row; every part opens from the menu; marks match the state; Basics has Headline and Summary together; "Edit: Summary" focuses Summary; "Confirm availability" opens "Work availability" and sends nothing; Home links and the LinkedIn check link open the right part (tests/pw/profile-menu-test.js).
- With profile_menu off: the page is as before (profiles-test, profile-tabs-test, categories-test, workspace-test, start-test, articles-card-test stay green).
- Screenshots of the three states compared with the mock-up; Tab order, focus and Enter/Space checked.

## After the release: fixes held for the next version (2026-12-15)
These are on the branch only, not on the site. They go out with whatever Stacey's test of step 130c finds, and only on her go.
- Commit e4b19501: a required item the page has no name for reads in words ("court admissions", as Home says it), and "Add a photo" puts the cursor on the photo button with the menu on and off.
- A review of e4b19501 found older faults in where links put the cursor. They are on the page members have today, so they are fixed in every layout:
  1. After "Preview profile", a link on Home showed the preview, and its jump waited until "← Back to the profile form". A link to a place in the profile now closes the preview first.
  2. With the menu off, a link that names an item ("Headline", "Summary" on Home, the next-step card's "Add it now", the reminder email's link) put the cursor on the first control of the section: the field help "?" or "Fill from my Lawfecta listing". It now goes in the item's own box, as with the menu.
  3. A link that names only the form (Headline, first and last name, LinkedIn profile address, firm name) missed the box when another part of the form was open. The part that holds the box now opens first.
  4. The readiness card's "Add it" did the same for attorneys and for freelancers without the new header. It now puts the cursor in the item's own box on both sides.
  5. The meeting hours note "Your profile says your time zone is ..." has "Open my profile", which opened the form at the top. It now opens "Work hours & agreement" with the cursor in "Time zone".
- Tests: tests/pw/profile-menu-test.js, block "Links that name an item put the cursor in that item's own box, in every layout". Each check failed on e4b19501 and passes with the fix.
- A second review of those fixes (commit 681e0877) found six small points. All six are fixed the same way, each with a check that fails on 681e0877 and passes now:
  1. A link that names an item opened the right tab and section a moment after the page was drawn, so the old tab showed first (attorneys, and the layout members have today). The tab and the section now open as the page is drawn.
  2. A link that names no item ("See all details in my profile", "Continue setup" with nothing missing, the tip's "Open my profile") opened the section used last and lost the cursor. It now opens Basics with the cursor in it.
  3. A required item with no box of its own (a later setting, such as "court admissions") put the cursor in the section used last. It now opens Basics, where the menu marks it.
  4. An attorney's "Tech tools you use", when a setting makes it required, did nothing from Home. It now opens "Profile" at the tech tools.
  5. The meeting hours note's "Open my profile" drew the whole page again, so a meeting time zone just picked and not saved was lost. It now opens the profile's "Time zone" on the same page, and the meeting time zone stays as picked.
  6. "Finish your profile", "Open your profile" and "Set up your profile and verification" (the older Home pages), "Open your profile" (what Dela AI reads), "Open my profile and availability" (Work) and "Finish my profile" (Get started) showed the preview when "Preview profile" was left open. They now open the form. The left menu and the account menu keep the Profile as it was left.
  - Since 681e0877, the readiness card's "Start the license check" puts an attorney's cursor in the license form's first box (the state), so Enter no longer folds the form away. A check covers it, and one more covers the next-step card's "Add it now" in the older layout.
  - These six are commit a085fb7a (GitHub Tests run 49596634113 passed).
- A third review (workflow wf_8dc6721c-914, on a085fb7a) confirmed three more small points in the page and four in the test. They are fixed the same way, each with a check that fails on a085fb7a and passes now:
  1. The meeting time zone picked and not saved still went back when the page was drawn again: after a save of the profile (which the note asks for), a photo, "Fill from my Lawfecta listing" or the availability buttons. Everything changed on "Your availability for meetings" and not saved (time zone, lengths, days and hours, days off) now stays until "Save availability", for this person and side only, and the line by "Save availability" says "Unsaved changes" until then, as the profile form's line does.
  2. More buttons showed the preview when "Preview profile" was left open: Home's "Update my profile" (Quick actions), the Meetings page's "Open my Profile", and on Get started "I will fill in my profile myself" and "Open my Profile" (after a problem). They now open the form. The Meetings button opens the meeting card its words name.
  3. A link that names no item put the cursor on the first control of the part: "Fill from my Lawfecta listing" for "See all details", "Add a license" for an attorney's "Verify license" (Enter folded the form away), or a license's "Ask for a video call instead" for "Open the check" (Enter sent the request). The cursor now goes in the first box of the part (First name, the state box), or on the part's heading when it has no box. "Your availability" keeps the cursor on its first choice, as the banner's "Confirm availability" says. The banner's own links follow the same rule. The "Practice areas" box is the part itself and folds, so its own title line takes the cursor, as since step 128: the first version of this rule (5736ed61) put the cursor on the title's text, GitHub Tests caught it, and the commit after it puts it back.
  - In the test: the browser's time zone is fixed (UTC), so the time zone checks never pass only because of the computer's zone; the attorney's first-draw check opens "Firm & verification" first; the first-draw checks also look at the section drawn (Summary in the older layout, Basics with the menu); and the final clean-up puts back flex_gigs, the attorney's required list, Jo's time zone and meeting times, and the items added to Jo's and Abe's missing.
- Released as step 130d on 2026-12-15 at 22:26 UTC (commit 63d45302, release record 44), for every member. AI review issue 114 found that not every button in point 2 of the third review had its own check when it was released (on Get started "I will fill in my profile myself", "Finish my profile" and "Open my Profile" after a problem, and the older Home and Settings buttons). Those checks, and the review's other test points, came after the release in bc83c802 (tests only). They found one more button of the older Home ("Open your profile" on its "Your profile" and "Services" rows) that still shows a preview left open; no member has the older Home, and it goes to the next Profile chat (Stacey 2026-12-15: "New profile work goes in a new chat").
- Not changed yet, noted in docs/PLAN.md: the server's "Updated from your public page" notice can name a box by its code (booking_link, country, zip); it needs an api deploy. The Help Center note for Free plans names "Draft an article", which Free plans may not have; to be worded before profile_menu goes to Everyone.
