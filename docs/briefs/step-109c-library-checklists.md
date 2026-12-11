# Feature brief: Library checklists, checklist runs and checklists on gigs

Step: 109c   Spec references: docs/reviews/library-2026-12-08/handoff.txt (sections "Linking a checklist to an SOP", "Running a linked checklist", "Roles and permissions", "Versions and runs", data table rows "SOP checklist link" and "Checklist item and run"), plan docs/briefs/step-109-library-plan.md (approved by Stacey 2026-12-08), Stacey's description of gig checklists (2026-12-08, quoted under "What")
Status: questions answered (acceleration mode), approved to build

## Who
- Attorneys and agencies that hire, on every plan: Library editors write checklists, approvers approve them, readers run them.
- The firm's team members who get Team work or recurring work from an SOP.
- Freelancers and agency members hired on a gig that carries a checklist.
- The Lawfecta Team: the switch only.

## What
A checklist is an evergreen Library document, kept once and reused. It never carries ticks itself. Each use is its own run.

1. Write and approve a checklist. A new Library type "Checklist" next to SOP: a title, an area, and short items. Each item has stable ID, text, "Required" or "Optional", and who does it (anyone, a named role, or "Attorney only"). Same path as other playbooks: draft, review, approve, versions.
2. Link a checklist to an SOP. On an SOP draft, section "Linked checklist" under the steps: "Add checklist" (pick an approved checklist of the same firm, the SOP's area first, or "Create checklist" in place), "Require checklist for completion" (starts off), "Change checklist", "Use newer version", "Remove checklist". The link pins the checklist version and is approved with the SOP version. An SOP cannot be approved while its linked checklist has no approved version ("Approve the checklist before approving this SOP").
3. Run a checklist. From Team work or recurring work made from that SOP: "Start checklist" opens the run for that assignment or occurrence, "Resume checklist" returns to the same run. From an approved checklist directly: "Start new checklist" makes a standalone run. Ticks save one by one. "Complete checklist" refuses while required items are open and names the next one. A completed run is a dated, read-only record. A required checklist must be complete before the assignment is marked done. Recurring work starts fresh each time.
4. Checklists on gigs (Stacey 2026-12-08, the governing description):
   - Attach it while drafting the gig. Pick a checklist from the Library or bring in the one linked to the SOP being used. Choose which items belong in the freelancer's scope and which stay with the firm.
   - Let DELA suggest milestones from that scope. DELA groups related items around a deliverable or handoff. The attorney sees the items under each suggested milestone and moves them before approving the gig.
   - Give the freelancer the checklist inside the job. The agreed checklist version is saved with the job. The freelancer checks off work as they go and picks up where they left off. The attorney sees progress by milestone. The milestone is submitted for review through the usual flow. Edits to the Library checklist are used on future gigs. The next job starts fresh.
   - Her example: an intake checklist (create a matter record, organize received documents, list what is missing, prepare a packet for attorney review). DELA proposes "Matter set up" for the first two items and "Intake packet ready for review" for the last two.

## Where
- Library (/dela?tab=library): "New playbook" page gets the type "Checklist"; the checklist's own page (items, linked SOPs the member may open, "Start new checklist", past runs the member may see); the SOP page (section "Linked checklist", and the checklist beside the steps on wide screens, below with a jump link on narrow ones).
- Team work and recurring work pages: "Start checklist" or "Resume checklist" on an assignment.
- Post a New Gig (the gig draft): card "Checklist for this gig" with the per-item choice "Freelancer does this" or "Stays with the firm", and "✦ Suggest milestones from the checklist" with items listed under each milestone and a "Move to" list on every item.
- The job page for both sides: card "Checklist" with progress per milestone.
- Admin: the switch only.

## When
- A run starts when the assignee clicks "Start checklist", or, on a gig, when the agreement is signed by both sides.
- A run ends at "Complete checklist". On a gig there is no separate completion step: the milestone review is the end.
- No reminders in this step.

## Why
The SOP says how. The checklist records what was done, by whom and when. Attached to a gig, it tells the freelancer exactly what is theirs, gives DELA a sound basis for milestones, and shows the attorney progress without asking. Clearer scope means fewer disputes and more repeat hiring.

## How it could go wrong
- Two people tick the same item, or one person double clicks: each item change sends the wanted state and the revision it was based on; the second gets the saved state back, nothing is lost and nothing is duplicated.
- Start clicked twice, or by two people: one run per assignment occurrence and per job (unique key); the second click resumes.
- The checklist is edited or archived while a run is open: the run keeps its pinned version and items. An archived or trashed checklist cannot start new runs of its own, but work already assigned with it as a required checklist can still start and complete its run from the pinned version, so a required checklist never blocks work forever.
- The SOP's link changes (another checklist, a newer version, Required turned on) after work was assigned: each Team work assignment and each gig keeps the link of the SOP approval it was created under (review fix). Only new work gets the new link.
- A freelancer tries to tick an item that stays with the firm, or an attorney-only item: refused at the moment of the action. Only a verified attorney of the firm records an attorney-only item.
- A freelancer not hired on the job, another firm, a removed team member: not_found or not_allowed, checked on every read and action.
- A member whose plan ended: the plan drops to the free plan, and their place in the Library (viewer, editor, administrator) does not depend on the plan, so they still open, run and tick the checklists their role allows. A closed account cannot sign in at all (every route answers 401). Tested in the API tests (review fix round 2).
- A freelancer sees the firm's internal items before hiring: before the agreement is signed, the gig shows only the checklist's title and the number of items in the freelancer's scope. Items that stay with the firm are never shown to the freelancer.
- An attorney moves every item out of a milestone, or attaches a checklist with no freelancer items: the page says so and the gig cannot be posted with an empty freelancer scope while a checklist is attached.
- Sensitive data typed into an item or a note: items go through the same sensitive-data check as other playbook text, and the notice shows where people type. Runs have no free-text notes in this step, so nothing sensitive can be typed into a run.
- The checklist must never stand in the way of money: open items give a warning at "Submit for review" and show on the attorney's review. They never block submitting, accepting, paying, refunds or disputes.
- DELA's milestone suggestion fails or the member has no DELA actions left: the attorney groups items by hand; nothing is lost.
- "Suggest milestones" clicked twice at the same moment, or in two tabs: the first request claims the gig's checklist in one locked database step before DELA runs; the second answers "busy" without asking DELA, so it costs one DELA action (review fix round 2). A colleague changes the checklist while DELA works: the member still gets DELA's grouping, marked not saved, with the checklist as it is now, and "Use these milestones" saves it with one click. The DELA action is not given back in that case, because the answer was delivered.
- The cost setting: ai.credits.milestones_from_checklist is a whole number, or "same_as_gig_draft" (ai.credits.chat as it is). 0 is a real value: DELA runs and nothing is counted. A missing or wrong setting is refused before DELA runs (the member sees "DELA's AI is still being set up. Please try again later.") and nothing is charged. On the member's own key nothing is counted, and Lawfecta's key is never used as a backup.
- The checklist limits (library.checklist_max_items, library.checklist_item_max_chars) are read in one place. A missing setting is shown plainly (approval waits, the checklist page says so); no number is typed into the code as a backup.
- The freelancer on a job does not have checklists turned on (the switch is on for a list that does not include them): they cannot see the items, so their submissions save no open items and the attorney's review shows no warning for them. The attorney's job card says "The freelancer on this job does not have checklists turned on yet, so they cannot tick items here."
- A viewer of the Library (below editor) never sees the titles of draft or in-review checklists or SOPs on a checklist's page or an SOP's link card; the same rule as Library search.
- Switch turned off with runs open: runs stay stored and read-only pages are hidden; turning it back on shows them again. Completion of an assignment is not gated while the switch is off.

## Help article
- "Write a checklist and link it to an SOP" (attorney, all plans, switch library_checklists).
- "Run a checklist" (attorney audience, covers team members; switch library_checklists).
- "Add a checklist to a gig" (attorney, switch library_checklists).
- "Use the checklist on your job" (freelancer, switch library_checklists).

## Settings and switches it uses
- Switch `library_checklists` (off at creation; needs `library_areas`). Set to the Lawfecta Team and test accounts at release.
- `library.checklist_max_items` (100): most items in one checklist.
- `library.checklist_item_max_chars` (200): longest item text.
- `ai.credits.milestones_from_checklist` (same cost as the existing gig milestone draft; read that setting, do not copy its number).
- No fee, price or payout number is touched. The platform fee stays 5% for attorneys, freelancers and agencies on every plan.

## Questions to make it better (answered by Claude, acceleration mode; Stacey can ask for a change)
1. Is a checklist a new kind of playbook record or a new table? Answer: a playbook record with type "checklist", so it gets areas, versions, review, approval, search, export and permissions for free.
2. Who may run a checklist? Answer: anyone who may read the approved checklist and holds the assignment (or, for a standalone run, any reader).
3. Can ticks be undone? Answer: yes while the run is open, by the person who may tick that item; each change is a new history line. A completed run is read-only.
4. Does a required checklist block the assignment's completion? Answer: yes for Team work and recurring work, as the handoff says. On gigs it never blocks anything; it warns.
5. One checklist per gig or several? Answer: one per gig in this step.
6. What does the freelancer see before hiring? Answer: the title and how many items are theirs. The items open when the agreement is signed.
7. Can the attorney change the gig's checklist after posting? Answer: only while the gig has no signed agreement. After signing, the saved copy on the job is fixed.
8. Who ticks items that stay with the firm? Answer: the attorney side on the job page; they are shown to the firm only.
9. Monthly engagements? Answer: a fresh run each period, the old ones kept as records.
10. Does DELA's milestone grouping spend DELA actions? Answer: yes, the same as drafting milestones today, from the same setting, with the same own-key rules.
11. Does "Complete checklist" exist on gigs? Answer: no. Progress is shown per milestone and the milestone review closes the work.
12. Notes or attachments on a run item? Answer: not in this step (keeps sensitive data out of runs).
13. Does a checklist count toward the Library's limit of saved playbooks? Answer: yes. A checklist is a Library document like any playbook, so it counts toward the same plan limit, and a full Library refuses a new checklist with the same message and "See plans" as a new playbook.
14. When does a monthly engagement's month get its run? Answer: when that month's period is paid. A renewal still in draft or due has no run yet, and the job page shows the current paid month.
15. Can an agency's checklist have "Attorney only" items? Answer: no. An agency's Library is on the freelancer side, so nobody could tick them. The choice is hidden and refused on save.
16. Does "Use these milestones" set each milestone's share of the price? Answer: no. It saves the milestone titles only; amounts are set in the proposal as before.
17. Can the attorney take every item away from the freelancer after posting? Answer: no. A posted gig keeps at least one item for the freelancer. Removing the whole checklist stays possible until the agreement is signed.

## Going back
Before going back past this version, turn the switch library_checklists off. The older version does not know the checklist type. The database now refuses any save that would change a record's type into or out of a checklist (two guards in migration 0238: one on new versions, one on the record's type), so the older version cannot save a checklist as an SOP: such a save fails with "checklist_type_fixed" and the checklist stays as it was. Members should still leave checklists alone while the older version runs, because their edits there would not save.

## Success looks like
Attorney (editor and approver):
- Creates a checklist with four items, one attorney-only, approves it; an SOP links it, marked required; the SOP cannot be approved before the checklist is.
- Starts Team work from the SOP for a team member; cannot mark it done while required items are open.
- Drafts a gig from the SOP: the linked checklist is offered; marks one item "Stays with the firm"; "✦ Suggest milestones from the checklist" returns two milestones with the items under them (the intake example gives "Matter set up" and "Intake packet ready for review"); moves one item; posts.
- After the freelancer works: sees "2 of 3 done" per milestone and who ticked what; ticks the firm's own item.
Team member:
- Opens the assignment, "Start checklist", ticks two items, leaves, comes back with "Resume checklist" and finds them ticked; "Complete checklist" names the open required item; cannot tick the attorney-only item.
Freelancer:
- Before hiring sees only the title and the count. After signing sees their items grouped by milestone, ticks, reloads and finds the ticks; never sees the firm's items; at "Submit for review" with an open item gets the warning and can still submit.
Check the results:
- A later edit of the Library checklist does not change the running job or the open run.
- Another firm and a freelancer not on the job get nothing.
- With the switch off every page is as before.
