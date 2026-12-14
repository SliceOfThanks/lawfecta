# Release hand-off: headings in the Library, version RELEASE_SHA

Written 2026-12-14. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the code of step 127 (app/dela-app.js) and its settings.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: headings in the Library (step 127): group playbooks into one ordered process
- Version: RELEASE_SHA
- Where: Live (www.lawfecta.co), for the Lawfecta Team and the test accounts only for now
- For: attorneys, and agencies that hire freelancers (they use the same Library). Freelancer libraries do not have headings.
- Switch: library_headings ("Headings in the Library: group documents into one ordered process (step 127)"), on for the Lawfecta Team and the test accounts. The new article shows in Dela AI's Help Center only for people the switch reaches. In the outside knowledge base, publish it when Stacey opens the switch to every attorney, or now as a draft.
- In short: Library editors put policies, SOPs, workflows and checklists under one heading, numbered in the order the work is done. They choose playbooks with checkboxes and arrange them by dragging or with the "Move up", "Move down" and "Move to" buttons. A playbook under a heading shows "Step 2 of 3 in <heading>" with links to the previous and next step.
- Page: the Library, Playbooks tab (https://www.lawfecta.co/dela?tab=library)
- Limit: up to 50 playbooks under one heading (setting library.heading_max_steps). A heading name is up to 80 characters, its description up to 280.

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 1
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Group playbooks under a heading
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after "Choose your firm's Library areas" and before "Invite someone to your Library". In Dela AI it has sort 10 among the attorney Library articles (screen library); "Invite someone to your Library" also has sort 10 and comes after it by title.
- For: attorneys (every attorney plan: Free, Plus, Pro, Business), and agencies that hire
- Switch: library_headings
- Summary line: Editors put policies, SOPs, workflows and checklists under one heading, in the order they are done, so everyone sees they are one process. Choose them with checkboxes and arrange them by dragging.
- File in this project: docs/help/articles/attorney/group-playbooks-under-a-heading.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/funny-curie-7bwmk5/docs/help/articles/attorney/group-playbooks-under-a-heading.md)
- Links inside the article point to these articles by title: "Find your way around the Library", "Who can see and edit your Library", "What never goes in Dela AI (sensitive data)", "Choose your firm's Library areas", "Library and document types" (in this project its title is "The Library and the four document types").

The full article text, ready to paste (below the line, to the end of section 3):

---

## What this guide covers
How to make a heading in the Library, put playbooks under it in order, change the order, take a playbook out, and rename or remove a heading.

## What it is
A heading groups playbooks that belong to one process, such as new client intake. The playbooks under it are numbered steps: step 1, step 2, step 3. Everyone in the Library sees the heading and the numbers, so they know which playbook comes first and which comes next.

Headings show in the Library list, above the playbooks that are not under a heading. Those sit under **Not under a heading**. When you open a playbook that is under a heading, the line under its title says, for example, **Step 2 of 3 in New client intake**, with links to the previous and next step.

A playbook sits under one heading at a time. Putting it under a heading does not change the playbook: no new version, and its area and status stay as they are.

## Why you would use it
- A process that takes several playbooks reads as one, in the right order.
- New staff and freelancers see where to start and what comes next.
- The Library stays tidy as it grows: related playbooks sit together.

## How to use it
1. **Open the Library:** click **Library** in the menu. To put the heading in one area, click the area on the left under **Browse by area** first, for example "Client intake".
2. **Make a heading:** near the top of the list, to the right of the area's name, click **New heading**. Type the name in **Heading name**, for example New client intake. Add a line in **Short description (optional)** if it helps, for example Run these in order. Click **Create heading**. The heading appears above the list.
3. **Choose playbooks with the checkboxes:** click **Select**, beside **New heading**. A checkbox appears in front of each playbook. Tick the playbooks for the heading. The bar above the list says how many are selected, for example "3 selected".
4. **Add them to the heading:** in that bar, click **Add to a heading**. Choose the heading, or choose **A new heading** and type its name. Click the button under the list, for example "Add 3 playbooks" (it says how many). They go to the end of the heading in the order they appear on the screen, numbered 1, 2, 3.
5. **Change the order by dragging:** each playbook has a handle with six dots on its left. Drag the handle up or down and drop the playbook where it belongs. Drop it on the top half of a playbook to put it before that one, on the bottom half to put it after. You can also drag a playbook onto another heading, or onto **Not under a heading** to take it out.
6. **Change the order without dragging:** click the handle with six dots (or move to it with the Tab key and press Enter). Choices open under the playbook: **Move up**, **Move down**, **Move to** another heading, and **Take out of heading**. Click one. The step numbers update at once.
7. **Rename, move or remove a heading:** click the handle with six dots to the left of the heading's name. Choose **Rename heading**, **Move heading up**, **Move heading down** or **Remove heading**. Removing asks you first, on the page: click **Remove heading** again to confirm, or **Keep it**. You can also drag a heading's handle onto another heading to change the order of headings.
8. **Fold a heading:** click the heading's name to hide its playbooks, and click it again to show them.
9. **Close the checkboxes:** click **Done selecting** when you are finished.

## The goal
Each process your firm runs has its own heading, its playbooks are numbered in the order they are done, and anyone who opens one of them sees which step it is and what comes next.

## Use it to full capacity
- Start a heading with the checklist or SOP that opens the process, then add the rest in order.
- A heading can hold playbooks of every type: policies, SOPs, workflows and checklists.
- A heading shows all its steps in **All areas**. In one area, it shows the steps that belong to that area, with their numbers kept.
- Under **Ready to use**, **Drafts** or **Needs your review**, a heading shows only the steps in that view. A line under it says, for example, **Showing 2 of 3 steps. The others are in another status or area.** The numbers stay the same in every view.
- To take several playbooks out at once, click **Select**, tick them and click **Take out of heading**.
- See [Find your way around the Library](help:find-your-way-around-the-library) for areas, status views and search.

## Rules and common mistakes
- **One heading at a time.** Adding a playbook to a heading takes it out of the heading it was under.
- **Up to 50 playbooks under one heading.** Make a second heading for a longer process.
- **A heading needs a name** of up to 80 characters. The description is optional, up to 280 characters.
- **Only editors and administrators change headings.** Viewers and commenters see the headings and the numbers, without handles or checkboxes. See [Who can see and edit your Library](help:library-roles).
- **Removing a heading deletes nothing.** Its playbooks stay in the Library, under **Not under a heading**.
- **Never upload sensitive data.** Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, and logins and passwords stay in your firm's own storage. Link to them instead. See [What never goes in Dela AI](help:sensitive-data).

## If something goes wrong
- **You do not see "Select" or "New heading":** only editors and administrators of this Library have them. Ask your Library administrator to change your role.
- **"Someone changed this heading a moment ago":** another person changed the same heading at the same moment. The list now shows the saved order. Make your change again if you still want it.
- **"That heading or playbook is no longer here":** someone removed the heading, or deleted the playbook, while your page was open. The list now shows what is saved.
- **"Give the heading a name":** the name box is empty. Type a name and click the button again.
- **"That is more playbooks than one heading can hold":** the heading is full. Make a second heading for the rest.
- **A playbook you expect is missing from a heading:** it may be in another status or area. Click **All areas**, then each status button, to find it.

## Related
- [Find your way around the Library](help:find-your-way-around-the-library)
- [Choose your firm's Library areas](help:choose-your-library-areas)
- [Who can see and edit your Library](help:library-roles)
- [Library and document types](help:library-and-document-types)

---

## 4. Articles to revise

### Find your way around the Library
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/find-your-way-around-the-library.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/funny-curie-7bwmk5/docs/help/articles/attorney/find-your-way-around-the-library.md)
- Why: it now points to the new article on headings. Nothing else in it changed, and its summary line did not change.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| "Use it to full capacity", after the last line ("See Choose your firm's Library areas to turn on more areas.") | (nothing) | - When a process takes several playbooks, editors can put them under one heading, numbered in order. See [Group playbooks under a heading](help:group-playbooks-under-a-heading). |
| "Related", at the end of the list (after "Who can see and edit your Library") | (nothing) | - [Group playbooks under a heading](help:group-playbooks-under-a-heading) |

In the outside knowledge base, make both links point to the new article "Group playbooks under a heading".

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. No screenshots were made in this release: the project is at jsDelivr's size limit, so no new pictures were added.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff 23ec8a53 -- docs/help docs/images/help: one new article, two lines added to one article, no picture).
- [x] Every button and box name matches the code of step 127: "Select", "Done selecting", "New heading", "Heading name", "Short description (optional)", "Create heading", "Cancel", "N selected", "Add to a heading", "Take out of heading", "Clear", "Add N playbooks to a heading", "A new heading", "Name of the new heading", "Add N playbooks", "Move up", "Move down", "Move to <heading>", "Close", "Rename heading", "Save heading", "Move heading up", "Move heading down", "Remove heading", "Keep it", "Not under a heading", "Step N of M in <heading>", "Previous step:", "Next step:", "Showing X of Y steps. The others are in another status or area."
- [x] Every number comes from settings and matches config/decisions.json: 50 playbooks under one heading (library.heading_max_steps). The 80 and 280 character limits are the heading name and description boxes.
- [x] Every category and section name matches this project.
- [ ] Every screenshot shows the released version: no screenshots in this release.
