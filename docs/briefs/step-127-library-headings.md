# Feature brief: headings in the Library (one ordered process)

Step: 127   Spec references: Library plan (docs/briefs/step-109-library-plan.md), Library areas (step 109a), Library roles (step 8c)
Status: questions answered by Claude in acceleration mode (Stacey 2026-11-19); built; Stacey can ask for a revision

## Who
Attorneys on every attorney plan (Free, Plus, Pro, Business) and their firm's Library editors, approvers and administrators. Agencies that hire use the same Library (switch agency_hiring). Readers (viewers and commenters) see the headings and numbers. Freelancer libraries do not get headings.

## What
Stacey 2026-12-14, with a picture of the Library ("Client intake & engagement", Ready to use 3): an attorney makes a heading and puts policies, SOPs, workflows and checklists under it in the order they are done (step 1, step 2, step 3), so everyone knows they are one process. They choose playbooks with checkboxes and arrange them by drag and drop.

Done looks like: the firm's intake process shows as one heading, "New client intake", with its checklist as step 1, the conflict check SOP as step 2 and the matter opening SOP as step 3. A team member opening step 2 sees "Step 2 of 3 in New client intake" with links to the steps before and after.

## Where
- DELA, Library page (https://www.lawfecta.co/dela?tab=library), Playbooks tab, the list under the status buttons. "Select" and "New heading" sit to the right of the area's name.
- The playbook page: the line under the title (beside the area) shows the step and links to the previous and next step.
- Admin area, Switches: "Headings in the Library: group documents into one ordered process (step 127)". Settings: "Most documents under one Library heading" (50, open).

## When
Any time an editor organizes the Library. A heading lasts until someone removes it. Removing a heading or deleting a playbook takes it out of the order; the other steps are numbered again.

## Why
A firm's process is often several playbooks: a checklist, then an SOP, then another SOP. Today they sit alphabetically, mixed with everything else in the area. A heading shows the order, helps new staff and freelancers start at the right step, and makes the Library tidier as it grows. It also prepares for delegating a whole process as one gig later.

## How it could go wrong
- Two editors change the same heading at once: each change carries the heading's last saved time; the second is refused with "Someone changed this heading a moment ago" and the page shows the saved order.
- A double click on "Create heading": the request id makes it one heading.
- A playbook from another firm, a deleted playbook or the same playbook twice: refused.
- A reader or a person from another firm calls the API directly: refused (not_allowed or not_found); the role is checked again at the moment of each change.
- A freelancer library: headings are not offered (not_found).
- A heading in an area that is turned off: refused with a plain message.
- More than the limit under one heading: refused with "That is more playbooks than one heading can hold".
- Readers who may not open a step: that step is left out of what they see; a heading with nothing they can open is hidden.
- A status view (Drafts, Needs your review) shows only some steps: numbers are kept and a line says how many are elsewhere.
- Drag and drop does not work for a keyboard user or an agent test: every move is also in the "Move to" menu on the handle (Move up, Move down, Move to, Take out of heading).
- Switch off: the Library looks exactly as before; headings stay saved.
- No browser OK/Cancel pop-ups: "Remove heading" asks on the page ("Remove heading" or "Keep it").

## Help article
"Group playbooks under a heading" (docs/help/articles/attorney/group-playbooks-under-a-heading.md), audience attorney, every plan, switch library_headings, screen library. One sentence and a link added to "Find your way around the Library".

## Settings and switches it uses
- Switch library_headings (created off; turned on for the Lawfecta Team and the test accounts at release).
- Setting library.heading_max_steps = 50 (open, proposed by Claude). Read by the database; no number in code.
- Works inside the new Library (switch library_areas).

## Questions to make it better
Acceleration mode: Claude answered with its recommended choice. Stacey can ask for a change.
1. Which plans? All attorney plans (Free to Business) and agencies that hire. Freelancer libraries do not get it.
2. Who can change headings? Editors, approvers and the Library administrator. Viewers and commenters see them only.
3. Can one playbook sit under two headings? No, one at a time, so step numbers and counts stay clear. A checklist used in two processes can be linked from an SOP instead.
4. Does a heading belong to an area? Yes, the area where it was made. A playbook from another area can still be a step and shows its own area.
5. Does grouping change a playbook? No new version, no change of area or status. One audit line for each change.
6. Removing a heading? Its playbooks stay in the Library under "Not under a heading". Nothing is deleted.
7. Can a whole heading be delegated as one gig? Not in this step. Proposed as the next step if Stacey wants it.
8. Limit per heading? 50 playbooks (setting library.heading_max_steps, open).

## Success looks like
- An editor makes a heading, ticks three playbooks, adds them, and sees them numbered 1, 2, 3 in screen order.
- Dragging a step, or "Move up" in its menu, changes the numbers at once and after a reload.
- Dragging a step to "Not under a heading" takes it out; the rest are renumbered.
- A second heading takes a playbook from the first.
- Rename, fold, move a heading up or down, remove with "Keep it" and then "Remove heading": the playbooks stay.
- The playbook page shows "Step 2 of 3 in ..." with previous and next links.
- Drafts and Needs your review keep the numbers and say how many steps are elsewhere.
- A reader sees headings and numbers without handles, checkboxes or "New heading".
- With the switch off the Library is unchanged.

## Review follow-up (AI review issue 90, 2026-12-14)
- A heading name or description with sensitive data (an ID number, an account number, a password) is refused with a plain reason, and nothing is saved. Everyone in the Library reads headings and the log keeps them.
- The Help Center article reads the step limit from the setting library.heading_max_steps instead of writing the number.
- The 80 characters for a heading name and 280 for a description stay fixed in code: they are field sizes, like every other title box in Dela AI, not business numbers.
