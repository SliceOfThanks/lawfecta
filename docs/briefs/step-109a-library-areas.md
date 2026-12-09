# Feature brief: the new Library, navigation and areas

Step: 109a   Spec references: docs/reviews/library-2026-12-08/handoff.txt (Stacey's "Library Build Handoff", 2026-12-08), screens 1.png to 7.png beside it, plan docs/briefs/step-109-library-plan.md (approved by Stacey 2026-12-08)
Status: questions answered (acceleration mode), approved to build

## Who
Attorneys and agencies that hire, on every plan. Inside a Library: readers, editors, approvers and the Library administrator (the existing Library roles). The Lawfecta Team turns the switch.

## What
The Library opens on approved playbooks. A member finds the firm's procedure by area and status, searches playbooks and files in one box, and starts a new playbook from one page with three ways to begin. A Library administrator chooses which areas the firm uses. Done looks like: the member reaches the right playbook or file in one or two clicks and comes back to the same place.

## Where
The Library page (/dela?tab=library): tabs "Playbooks" and "Files", the "Browse by area" list on the left, the status buttons "Ready to use", "Drafts", "Needs your review", the search box, the "New playbook" page, the playbook page (line of links at the top, Area under the title), and Library settings, card "Areas".

## When
Every time a member opens the Library. The area of a playbook is chosen when it is created or edited, and it must be set before an approval.

## Why
Stacey's handoff: members should find the current approved version at once, and the Library should be organised by what the firm does. Areas are also what the next two steps build on (DELA choosing an area, source files by area, checklists).

## How it could go wrong
- A reader sees counts or titles of playbooks they may not open. Counts, rows and search results all come from the same permission-filtered list.
- Two people change the area at once, or change it while a new version is saved. The change carries the playbook's last change time; a stale change is refused and the page shows the saved value.
- An administrator retires an area that playbooks still use. The area stays visible where playbooks use it, is not offered for new ones, and the last enabled area cannot be turned off.
- A playbook without an area is approved. The approval is refused with a message that points at the Area box.
- An area key typed into a direct request that the firm has not enabled. Refused on the server.
- The switch is off. The Library looks and works exactly as before.
- A double click on "Enable". The same state is saved once.

## Help article
"Find your way around the Library" (attorney, every plan, switch library_areas, screen library) and "Choose your firm's Library areas" (attorney, every plan, switch library_areas). The existing Library articles stay for members with the switch off.

## Settings and switches it uses
Switch library_areas (created off; the Lawfecta Team and test accounts at release). No number is needed in this step.

## Questions to make it better
1. Which step number? Answer: 109 (105 to 108 were used by other work since the plan was written).
2. How do the seven old categories map to the areas? Answer: Client intake and Client onboarding to Client intake; Matter management, Documents and filing and Closing a matter to Matter management; Billing to Billing; Firm administration to Firm operations. The old name is kept on the playbook for the administrator. A playbook with no category gets no area and shows under "Needs an area" for editors.
3. "Document" or "playbook"? Answer: "playbook" inside the new Library, as on the approved screens. Other pages keep their words for now.
4. Does a firm with nothing saved see four areas or all eight? Answer: the four from the screens; the other four are optional in Library settings.
5. Does a file need an area? Answer: no. Files keep their folder; the area is optional and "All areas" shows files without one.
6. Does changing the area make a new version? Answer: no. It is a detail of the playbook, recorded in the audit history.
7. Does an approved playbook without an area stop working? Answer: no. It stays available; the area is asked for at the next approval.
8. What does search cover in this step? Answer: title, ID, area, type and purpose of playbooks, and the name and area of files. The words inside files come with step 109b.
9. Where do "Recordings", "Trash" and the plan limit go? Answer: Recordings and Trash are links on the Files tab and under the playbook list; the plan limit line stays at the bottom.
10. Do the prototype's "Create sample draft" and "Approve sample playbook" buttons exist? Answer: no, they are prototype words. The real buttons keep their current names.

## Success looks like
- First visit lands on "Playbooks", "Ready to use".
- Area and status counts match what the signed-in person may open.
- Searching "visa" shows the playbook under "Playbooks" and the form under "Files"; "Clear search" brings the list back.
- Opening a playbook and going back restores tab, area, status, search and the row that was open.
- An administrator turns on "People and training"; it appears in the list and no playbook changes.
- A playbook without an area cannot be approved until one is chosen.
- With the switch off, nothing changed.
