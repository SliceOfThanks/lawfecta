# Feature brief: one process document, the SOP (Workflows become SOPs, detail boxes, one "Review" tab)

Step: 134   Spec references: the document standard (docs/standards/law-firm-document-guide.txt), step 2d (the document types), step 119h (the document page), step 126 (the swimlane chart, docs/briefs/step-126-swimlane-editor.md), step 126 (Workflow links, docs/briefs/step-126-workflow-links.md), step 127 (Library headings), step 131 (the Playbook as a container, docs/briefs/step-131-playbook-container.md), Stacey 2026-12-16 and 2026-12-17 in the chat "DEBUG - Swim lane chart missing for attorneys"
Status: questions answered by Stacey 2026-12-17 ("Use your recommendations" for questions 1 to 5 and 7 to 10; question 6 in her own words). Not approved to build: Stacey 2026-12-16, "Do not build we are only planning". The build starts when she says to build, after steps 133 and 131 are released.

Mock-up Stacey reviewed (2026-12-17): https://claude.ai/artifact/NvviGApikTYYoXGsWovAAV

## What Stacey decided

- 2026-12-16: "we need to combine workflow and SOP, and that's a priority period. They should be called an SOP, not a workflow, because we'll just be calling it documenting your workflows into SOPs".
- 2026-12-16: the Playbook is the container of everything, in order. Policies stand alone. A checklist is attached to an SOP. Both are built in step 131 and are not part of this step.
- 2026-12-16: "What I'd wanna work on right now is workflows becoming documented SOP's". The checklist link is another chat's work.
- 2026-12-16: extra sections "can be a small container box with the info", for example KPIs, that "attorneys can elect to view", used by Dela AI "when it creates milestones, etc., for the freelancer that get hired and then also be included in the exports".
- 2026-12-17: "yes, one Review tab" in place of "AI review" and "Checklist".
- 2026-12-17: "The judgment guidance - these can just be SOPs, it doesnt need tis own doc type." Then "YES" to judgment guidance becoming SOPs as Claude described, and "REMOVE" for "How we handle it" on the Playbook (step 131, not released), so there is one home for this content: the SOP.

## Why this step exists

Stacey looked for the swimlane chart on an SOP as the test attorney and did not find it. The chart was built for the Workflow type only (step 126). On the site on 2026-12-16 there were 31 SOPs in 12 firms and 7 Workflows in 3 firms, all 7 drafts. Attorneys write SOPs. Two types for "how the work is done" confuse them, and the best tools sat on the type nobody uses.

## Who
- Attorneys, firm owners and firm staff who write and read documents in the Library, on every attorney plan (att_free, att_plus, att_pro, att_business), and agencies that hire.
- Library roles as today: Editors and Administrators change the document and its boxes. Readers and Commenters see the page and the boxes that are filled, with no editing tools.
- Freelancers: they read the copy of an SOP they were hired for, and its exports. They never draw a chart and never see a box the firm has not shared.
- The Lawfecta Team and the four test accounts first (switch on "staff").

## What
One document type for a process: the SOP. Four parts.

### Part A. The SOP page: seven sections, and the rest in boxes
The page holds what the person doing the task must read:
1. "Purpose"
2. "Trigger"
3. "Roles"
4. "Before you start"
5. "Steps" (with "Step info" and "Attorney decides", and optional phase labels that group steps, for example "Draft", "Review", "File and serve")
6. "Decision points and escalation"
7. "Done when"

Between "Steps" and "Decision points and escalation" sits the folded section "Swimlane chart" (step 126's editor, on SOPs): rows are roles, columns are phases, or the steps in order when the SOP has no phases. "Use my steps" draws it for free from the steps; "✦ Draw it with Dela AI" and "Change the chart with Dela AI" work as in step 126. "⛶ Full screen" as in step 126e.

Everything else lives in boxes under a new tab, "Details", in the "Ask Dela AI" pane:

| Box | Holds | Dela AI uses it for | Shared with the freelancer by default |
|---|---|---|---|
| "Linked checklist" | Step 131's card, moved here | The milestones | As step 131 decides |
| "Timing" | Deadline rules and target times | Due dates on milestones | Yes |
| "Quality check" | How the attorney reviews the work | What "accepted" means on each milestone | Yes |
| "KPIs" | How the firm measures the process | What good work looks like, in the gig description | No |
| "Scope" | Covers, does not cover | What the gig covers and leaves out | Yes |
| "Related documents" | Links, and "Next after this is done" | Named only when the firm attaches them (today's privacy rule) | Only when attached |
| "Scripts and templates" | Sample wording, emails, clauses | The wording a freelancer may use | Yes |
| "Examples" | Short made-up cases that show a good call | Not used | Yes |
| "Change log" | History | Not used | No |

How a box behaves:
- Closed: one line, its name and a summary ("KPIs · 3", "Timing · not added").
- Empty: "+ Add", with "Write it with Dela AI" inside.
- Open: the same editing as the section has today. Open or shut is remembered per person and per document.
- Each box that can be shared has the tick "Share with the freelancer". Off means Dela AI may use the box to write the gig and its milestones, and the box itself is left out of the freelancer's copy and of the gig page.
- An empty box never lowers the score and never blocks "Approve". A filled box is still checked.
- Every filled box is in the exports. The export window has a tick for each optional part, remembered for next time.
- The boxes load whether the "Ask Dela AI" pane is open or closed, and on a narrow screen they sit below the document at full width.

The Outline (left) has two groups: "On the page" (the seven sections and "Swimlane chart") and "More details" (the boxes, with a filled dot for a box that has content and an empty dot for one not added).

"Delegate" starts from the SOP's "KPIs" box when it is filled, so the attorney types KPIs once.

### Part B. "Workflow" is no longer a document type
- "New document" offers "Policy", "SOP" and "Checklist".
- Dela AI's type check for uploads, chat drafts and older documents no longer answers "Workflow".
- The word "workflow" stays in plain sentences ("document your workflows as SOPs").
- What a Workflow had moves into the SOP:

| Workflow part | In the SOP |
|---|---|
| "Starts when" | "Trigger" (both already use the same trigger list) |
| "Finished when" | "Done when" |
| Stages | Steps; the stage name becomes the step's phase label |
| Handoff of a stage | The step's own handoff line (step 102) |
| Target time of a stage | The "Timing" box |
| Linked SOP of a stage | The step's "uses" link |
| "Decision points" | "Decision points and escalation" |
| KPIs | The "KPIs" box, optional |
| "Next after this is done" | The "Related documents" box |
| Swimlane chart | The SOP's "Swimlane chart" section, kept as drawn |

### Part C. The Workflows that exist become SOPs
- Each Workflow is saved as an SOP in a new version, mapped by the table above. The page shows a note, "This document was a Workflow. It is now an SOP; nothing was removed.", until an editor closes it.
- The earlier version stays under "More options", "Versions". Nothing is deleted.
- A conversion keeps the document's id, its place in a Playbook, its linked checklist, its comments, its links from other documents and its status.
- An approved Workflow (none on the site today) keeps its approved version in use, and the SOP version is a draft for the attorney to approve, as any edit of an approved document.

### Part D. One "Review" tab
The "Ask Dela AI" pane has four tabs: "Chat", "Review", "Details", "Delegate". "AI review" and "Checklist" become "Review", with:
1. The score and "Review again".
2. "Must fix before approval (n)": the blocking quality checks of today's "Checklist" tab.
3. "Dela AI suggests (n)": today's "What to fix" from the AI review, and the non-blocking quality checks. Each with "Go to it" and "Fix with Dela AI".
4. "Changes waiting for your OK (n)": shown only when there are some, with "Accept" and "Reject".
5. Dela AI's open questions for the attorney, as today.
The number on the tab is the sum of groups 2 and 3. The "8 to fix" link beside the score opens this tab.

### Part E. Judgment guidance is an SOP (Stacey 2026-12-17)
The older document type "Playbook" (guidance for situations that need judgment) is not a type any more. Its content is an SOP:

| Judgment part | In the SOP |
|---|---|
| "Situations covered" | "Trigger" |
| "Guiding principles" | "Purpose" |
| "Preferred approach" | "Steps" |
| "Acceptable fallbacks" | "Decision points and escalation", written as what staff may do without asking |
| "Hard limits" | "Decision points and escalation", under its own heading "Never without the Attorney" |
| "Escalation" | "Decision points and escalation" |
| "Scripts and templates" | The "Scripts and templates" box |
| "Examples" | The "Examples" box |

- "Never without the Attorney" is always on the page, never in a box. It shows on every SOP that has an entry, a freelancer's copy always carries it, and the gig draft keeps those points with the firm.
- An older judgment document (3 on the site on 2026-12-16) shows "Change to an SOP": a new version mapped by the table, the old version kept under "Versions", nothing deleted. Step 131's "Move into a playbook" and the Playbook's "How we handle it" are to be removed from step 131 before it is released (Stacey 2026-12-17, "REMOVE"; told to the chat "Playbooks, SOPs, workflows, and checklists" the same day). If step 131 is released with them, this step removes them and moves any text already there into an SOP in that Playbook.
- The quality checks accept an SOP whose weight is in "Decision points and escalation": few steps are not a fault when decisions are written.

### Part F. How the chat decides what to make
Today Dela AI picks the type in the chat without asking, from four types (SOP, Workflow, Policy, the older Playbook), the button always says "Generate playbook now", and a checklist cannot come out of the chat. After this step:
- Decided by Stacey 2026-12-17 (with Parts B and E): the chat makes an SOP (work that is done, in steps or with decisions) or a Policy (a rule with no steps). It never makes a Workflow or the older Playbook type.
- Accepted by Stacey 2026-12-17 ("Accept chat changes"): Dela AI says the type before writing and the member can switch ("I will write this as an SOP, because it is a task done in steps."); the button names what it makes ("Generate SOP now", "Generate policy now"); when the member asks for a checklist, Dela AI writes the SOP and offers its linked checklist in the same chat, or a standalone checklist if they want no SOP; when the description covers several tasks, Dela AI suggests several SOPs in one Playbook.

Done looks like: an attorney opens any SOP, reads seven sections, draws its chart, opens "Details" for the rest, and hands it to a freelancer whose gig, milestones and copy carry what the boxes say.

## Where
- The document page in the Library (https://www.lawfecta.co/dela?tab=library, then an SOP): the page sections, the "Swimlane chart" section, the Outline at the left, the "Ask Dela AI" pane at the right with the tabs "Chat", "Review", "Details", "Delegate".
- "New document" in the Library.
- The gig draft made from an SOP ("Post a Flex Gig", the "Delegate" tab), the gig page, the freelancer's copy of the document, the exports ("Web page", "PDF", "Word", "Markdown", "Step checklist").
- Server: the document model (supabase/functions/api/lib/documents/model.ts), the swimlane routes (GET /documents/swimlane/info, POST /documents/swimlane, which answer not_a_workflow for an SOP today), the document save, the type check, the gig draft, the exports, the connector's document tools.
- Admin area: Switches (the new switch), Settings (the numbers below), Help.

## When
- Starts when an attorney opens an SOP with the switch on for them.
- The conversion of Workflows runs once, when the switch reaches a firm (see question 1), and is recorded on each document.
- Nothing ends: the layout is how an SOP looks from then on.
- Order of work: step 133 and step 131 are released first. This step is built on the version the site runs after step 131, because step 131 changes "New document", the Playbook and the "Linked checklist" card. The code archive is close to the file host's 50 MiB limit after step 131 and must be slimmed before this release.

## Why
- For the attorney: one kind of document to learn, a shorter page, and the chart, KPIs and timing on the documents they really write.
- For the freelancer and new staff: the page shows only what they need to do the task; the gig and milestones carry the timing and the quality bar.
- For Lawfecta: better SOPs make better gigs. The message "document your workflows as SOPs, group them in a Playbook" is one sentence. Fewer types means fewer help articles and fewer wrong choices at "New document".

## How it could go wrong
- A long SOP. A Workflow folded into one SOP can run to 40 steps. A non-blocking check under "Dela AI suggests" says when an SOP is over a set number of steps and suggests splitting it into SOPs in one Playbook. The number is a setting.
- A conversion loses something. The mapping is tested field by field; the old version stays in "Versions"; the conversion writes what it moved in the version note. A Workflow field with no home is never dropped: it goes to the nearest box as text.
- Two people, or two tabs, on a document while it is converted. The conversion saves through the document's normal save with the version it started from. A stale tab gets the usual "someone else changed this" message.
- Going back to older code. The conversion changes the type of existing documents, so older code would show a former Workflow as an SOP with no stages. This is the one change in the step that older code cannot undo. It goes in the release record's breaking list, or is split: release Part A first and convert in a later release, when Part A has been live and checked.
- A chart and steps that drift apart. The chart is drawn from the steps. When steps are added, removed or reordered after the chart was drawn, the section says the chart is behind the steps and offers "Update from my steps"; nothing changes without the click.
- A box holding the firm's private numbers reaches a freelancer. "Share with the freelancer" is off by default for "KPIs" and "Change log". The freelancer's copy, the gig page and the exports made for a freelancer are built on the server from the shared boxes only. A test proves a box that is off is in none of them.
- Dela AI quoting a box that is not shared. The gig draft may use an unshared box to shape milestones. The prompt tells it not to repeat the box's words or numbers, and the server checks the draft for each KPI's target text before it is shown.
- Sensitive data typed into a box or a chat. The same notice and the same check as every other field and helper: sensitive data is refused, nothing is sent to the AI and nothing is charged.
- Own AI key. "Write it with Dela AI" in a box and the chart use the member's key when they have one, and never silently fall back to Lawfecta's key.
- A locked document (over the plan's saved documents). The boxes and the chart show read-only, as the rest of the page.
- Read-only roles calling the routes directly. Refused on the server (not_allowed), as today.
- A document in a gig or an engagement while its layout changes. Running work keeps the version it was started from. Gigs already posted are not rewritten.
- The "Review" count changes meaning. Today the "AI review" tab and the "Checklist" tab each show a number. The one number is the sum, and the heading of each group shows its own, so nothing looks like it went missing.
- Dismissed advice. "Dismiss" on a suggestion is kept per document version, so it does not come back on every "Review again" and does come back when the text it was about changes.
- Help articles and check files that name "Workflow", "AI review" or the "Checklist" tab. All are revised in the same release, and the outside Help Center gets the hand-off document.
- The "Details" tab on a narrow screen and with the pane closed. Tested at both; step 131 had a fault of this kind with the "Linked checklist" card.
- Freelancer libraries. Freelancers' own documents follow the same type list, so a freelancer cannot make a Workflow either. Nothing else changes on the freelancer side.

## Help article
- New: "How an SOP page is laid out" (attorney, every attorney plan, the new switch): the seven sections, the "Details" boxes, "Share with the freelancer", the "Review" tab.
- Revised: "Draw and change a swimlane chart" (now on SOPs), "Which document type should I use", "Find your way around the Library", "What a playbook holds" (step 131), "Link workflows" (step 126), the checklist articles, and every article that names the Workflow type, the "AI review" tab or the "Checklist" tab (about 20). The exact list comes from the difference in docs/help/articles at release.
- All hidden or shown by the switch, with words that are right with the switch on or off until it is on for everyone.

## Settings and switches it uses
- New switch sop_one_document, created off; "staff" at release (the Lawfecta Team and the test accounts, by the same rule as swimlane_editor in migration 0392); "everyone" only on Stacey's word.
- Existing: swimlane_editor (the chart follows it on SOPs too), playbook_container (step 131), workflow_links (step 126).
- Existing numbers, unchanged: ai.credits.swimlane_create (2) and ai.credits.swimlane_change (1) for the chart on an SOP; swimlane.max_lanes, swimlane.max_stages, swimlane.max_boxes, swimlane.max_arrows, swimlane.box_chars; documents.kpi_min and documents.kpi_max; documents.time_rules.max; documents.triggers.max.
- New setting documents.sop_long_steps (the number of steps after which the "consider splitting" suggestion shows): 15, accepted by Stacey 2026-12-17 with the recommendations. It goes into config/decisions.json with the build, never into code.
- "Write it with Dela AI" in a box costs the existing ai.credits.improve_section (Stacey 2026-12-17, question 6). No new price.
- No price, fee, limit or deadline is written into code.

## Questions to make it better
Stacey 2026-12-17: "Use your recommendations". Each answer below marked "Recommended" is therefore her answer, including 15 steps for documents.sop_long_steps in question 4. Question 6 she answered in her own words.

1. Convert the existing Workflows automatically when the switch reaches a firm, or show each attorney a button "Change to an SOP"? Recommended: automatically. All 7 are drafts, and a button leaves two types on the screen for months.
2. Keep a Workflow's stage names as optional phase labels on steps? Recommended: yes. The chart's columns need them, and long SOPs read better in groups.
3. "KPIs": an optional box on the SOP, or dropped? Recommended: optional box, never required for approval. (Today a Workflow must have KPIs to be complete.)
4. Add the "this SOP is long, consider splitting it" suggestion? Recommended: yes, as advice that never blocks approval. What number of steps? Claude suggests 15, as a setting for Stacey to approve.
5. "Quality check": a box, or an eighth section on the page? Recommended: a box, shared with the freelancer by default. It is read by the reviewer more than by the doer.
6. Does "Write it with Dela AI" in a box cost Dela AI actions? ANSWERED by Stacey 2026-12-17: yes. Her rule: "every use of dela should use a dela action. 1 ongoing chat should be an action. starting something new is another". So each run of "Write it with Dela AI" in a box is something new and costs the setting ai.credits.improve_section (1 on the site on 2026-12-17). Nothing Dela AI does in this step is free: the chart drawn by Dela AI and each chat change keep their approved settings (ai.credits.swimlane_create, ai.credits.swimlane_change). "Use my steps" and "Update from my steps" use no AI and stay free. Decided by Stacey 2026-12-17, wider than this step: a chat costs 1 action for the whole conversation, not 1 for each answer (today ai.credits.chat is 1 for each answer). This changes how every member's actions are counted, so it is its own step with its own brief, not part of step 134, and no number or code changes until that step is built on her word. That brief must settle: what starts a new conversation ("New chat", a new document, a new day), whether the chart's chat follows the same rule (today ai.credits.swimlane_change is 1 for each change, approved 2026-12-13), and files and pictures in a chat (ai.credits.file is 2 for an answer that reads files). Stacey 2026-12-17: no limit on one conversation ("No limit"), after Claude said a very long chat costs Lawfecta more than 1 action brings in; that brief should still report what long chats cost once it is live, so she can look again. Still open: whether a member's own AI key still uses no actions, and whether the free questions in the chat beside a document and the free area suggestion (ai.credits.area, 0) should each cost an action.
7. "KPIs" shared with the freelancer: off by default with a tick, or always shared? Recommended: off by default.
8. Release in two parts (first the page, boxes, chart and "Review" tab for SOPs; then the removal of the Workflow type and the conversion), or all at once? Recommended: two parts, so the conversion, which older code cannot undo, goes out only after the new page has been checked.
9. The wide-view chart on a Playbook's page (its SOPs as boxes in order): in this step, or later? Recommended: later, as its own step after step 131 is live.
10. The switch for members: open it firm by firm from the access list, or for everyone at once after the check? Recommended: everyone at once, after Stacey's check passes, because a mixed state shows two layouts in the help.

## Success looks like
One check file, grouped by login. Claude prepares the documents on the site first and the file says what was prepared.

Log in as the test freelancer (stacey+test-freelancer@lawfecta.com):
- The copy of a prepared SOP on a prepared job shows the seven sections, the chart read-only, the shared boxes, and no "KPIs" box.
- The job's milestones carry the due dates from "Timing".

Log in as the test attorney (stacey+test-attorney@lawfecta.com):
- "New document" offers "Policy", "SOP", "Checklist".
- The former Workflow "New lead intake and consult booking" opens as an SOP, with the note, its stages as steps under phase labels, its chart as drawn, and the earlier version under "Versions".
- An SOP shows seven sections on the page; the Outline shows "On the page" and "More details".
- "Swimlane chart" on an SOP: "Use my steps" draws it; a step is added and the section offers "Update from my steps".
- "Details": a closed box shows its summary; "+ Add" opens an empty one; "KPIs" has "Share with the freelancer" unticked; the box stays open after a reload.
- With the "Ask Dela AI" pane closed and opened again, the boxes are there.
- "Review": the score, "Must fix before approval", "Dela AI suggests", and "Approve" off while a blocking item is open.
- A gig drafted from the SOP names the timing and the quality bar, and does not repeat a KPI target.
- The "PDF" export with "KPIs" ticked shows the box; unticked, it does not.
- A box with an SSN typed in: "Write it with Dela AI" is refused with the sensitive data notice, and a save takes the number out (the same as every other field of a document). The notice shows at the top of the boxes.

Log in as the owner (stacey@lawfecta.com), admin area:
- Switches shows sop_one_document; Settings shows the new numbers with status open.

Check the results:
- Test freelancer: the copy of the SOP made after the attorney ticked "Share with the freelancer" on "KPIs" now shows the box.

## Decided during the build of release 1 (2026-12-17)
- The switch is sop_one_document (migration 0650), off at release. At "staff" it also reaches the listed test accounts, as the swimlane chart does.
- "Timing" has no "Write it with Dela AI". Dela AI never makes up a deadline. The button is on empty "Scope", "Quality check" and "KPIs" boxes, and costs ai.credits.improve_section each run.
- Dela AI leaves every KPI target empty and drops an owner who is not a role of the SOP. The target is the firm's number.
- The route that writes a box never saves. The page puts the answer in the box and the usual autosave keeps it.
- "Share with the freelancer" is on "Timing", "Quality check", "Scope" (on by default) and "KPIs" (off by default). "Related documents" keeps today's rule (named only when attached to the gig) and has no tick. "Change log" is never shared and has no tick.
- An SOP saved before this release has no ticks. Its freelancer copy is handed over exactly as before until its next save, when the default ticks are written. The page says so on an approved SOP.
- The gig draft tells Dela AI which boxes are shared. A box that is not shared is for reading only, with the instruction never to quote it or give its numbers.
- "Delegate" does not start from the KPIs box yet. The delegation KPIs (turnaround days, accuracy, checklist, done) have another shape. Left for release 2.
- Which boxes an export leaves out is remembered on the browser, not in the document, because it is the choice of the person exporting.
- The chart on an SOP uses the phases of its steps as columns, or one column a step where no phase is named. The chart remembers the steps it was drawn from and the page says when they have changed.
- With the switch off nothing changes: the SOP page, the tabs "AI review" and "Checklist", the checks, the exports and the freelancer copy are the ones from before.
- The older help articles that name the tabs "AI review" and "Checklist" are revised when the switch goes to everyone, not before, so members never read about a screen they do not have. Until then the new article "How an SOP page is laid out" is shown only to people who have the switch.
- Waits for step 131 (its own chat): "Always use this checklist" in the "Linked checklist" box, the chat suggesting several SOPs in one Playbook, and the word "Playbook" for the container.


## Independent review of release 1 (GitHub issue 118, 2026-12-17)
Fixed, each with a test (supabase/functions/api/sop_one_test.ts, tests/pw/sop-one-test.js):
- A gig made from only some of the steps carried the timing even when "Share with the freelancer" was not ticked on "Timing". It now leaves it out.
- Dela AI could repeat a private box (a KPI, a quality check, a scope line, a time rule) in the gig text it wrote. The draft is now checked against the boxes that are not shared; when it repeats one, Dela AI's text is dropped and the plain draft from the SOP is used.
- The freelancer's copy of an SOP now follows the ticks in every place it is made, not only on the gig page.
- The price of "Write it with Dela AI" and the KPI limit come from settings only. A missing setting stops the button with a plain message; it never falls back to a number in code.
- Words typed in a box while Dela AI is writing are kept. Dela AI's answer is not put over them.
- On a team where one person has the new page and another does not, a save by the second person no longer changes the chart or the ticks.
- A save now cleans a KPI's target and baseline of sensitive data the same way it cleans every other box.
Kept as built, with the reason:
- "Scope" starts shared. The freelancer's Word file already carried it before this step, so nothing new is shown.
- At most 8 quality checks and 3 KPIs from "Write it with Dela AI": these shape Dela AI's answer and are not business numbers. The member can add more by hand up to the settings limit.
- Not tested with a member's own AI key: the box uses the same route to Dela AI as "Improve this section", which has that test.
For the release notes (corrected after the second review, issue 122): going back to a version from before step 134 loses nothing that is stored, but the older code does not know the "Share with the freelancer" ticks or an SOP's chart. From that moment a hired freelancer is shown "Timing", "Quality check" and "Scope" again even where the firm unticked them (as before step 134), and a save from the older page drops the ticks and the chart for that SOP. So once the switch is open to everyone, going back past step 134 needs Stacey's explicit OK; while only the Lawfecta Team and the test accounts have it, no member's choice is at stake.

## Second independent review, on the commit to release (GitHub issue 122, 2026-12-17)
Fixed, each with a test in supabase/functions/api/sop_one_test.ts or tests/pw/sop-one-test.js:
- The ticks and an SOP's chart are kept through every save on the server (a Dela AI edit, a restore, a fix), not only a save from the page.
- An SOP saved from the new page is judged by the new page's rules for every reader. Turning the switch off, or a colleague without the page, no longer blocks its export or its gig for a missing "Scope", "Quality check" or "Related links".
- A gig draft that Dela AI wrote and that repeats a private box is not charged, and the attorney gets a message saying why the gig starts from the SOP's own words.
- A price of 0 for "Write it with Dela AI" shows as "Uses no Dela AI actions." A gig draft follows a price of 0 as well.
- The sensitive data notice shows at the top of the boxes.
- When the attorney fills a box while Dela AI is writing, the message says how many actions the draft used.
- An unticked "Scope" is proven to stay out of a gig's public words (it was never copied there; the test now holds it).
Kept, with the reason:
- The check for repeated private words finds the same words, not a rewording. The help article now says so and tells the attorney to read the gig before posting.
- 8 quality checks and 3 KPIs from Dela AI stay in code, marked as a deliberate exception: they shape an answer and are not business numbers.
- Not added: a test of "Change the chart with Dela AI" on an SOP and a test with a member's own AI key on the box route. Both routes are the ones Workflows and "Improve this section" already use and test.

## Release 2: decided during the build (2026-12-18)
Stacey 2026-12-18: "build release 2 of step 134 while we wait - we do not need 'Old Workflows convert to SOPs automatically.'" So nothing converts by itself.
- Question: what happens to the Workflows and the older Playbook-type documents a firm already has? Answer (Claude, acceleration mode): they stay as they are, open and can be edited. A notice at the top of the page says it is an older document type and offers the button "Change to an SOP". That change is done in code, part by part, saved as a new version, with no Dela AI and no Dela AI actions.
- Question: one switch or the release 1 switch? Answer: a new switch, sop_two_types, off at release and then "Lawfecta Team". Release 1 can open to everyone without it.
- Question: are "Scripts and templates" and "Examples" shared with the freelancer? Answer: yes by default, each with its own tick, like "Scope".
- Question: where does "Never without the Attorney" live? Answer: on the page under "Decision points and escalation", never a box, always shared with the freelancer. A gig draft is told that no milestone hands those decisions over.
- Question: an SOP that is mostly judgment has few steps. Answer: the check "Steps (at least 3)" passes with at least one step when decision points and "Never without the Attorney" together have three or more lines.
- Question: does switching the type on the chat card cost an action? Answer: no. Counting actions per conversation is its own step.
- Question: what does "Delegate" take from the SOP? Answer: when nothing is saved there yet, the quality checklist starts from the "KPIs" box (name and target) and "What done means" from "Done when". Turnaround and accuracy numbers are not guessed.
- Waiting for step 131 (the Playbook container): several SOPs written from one chat into one Playbook, and "Always use this checklist". Until then Dela AI asks which task to write first.
- Help article: "SOP or Policy: the two types you write, and older Workflows and Playbooks" (sop-or-policy, switch sop_two_types). Older articles that name Workflow and Playbook as types are revised when the switch opens to everyone.

## Independent review of release 2 (GitHub issue 124, 2026-12-18)
Fixed before release, each with a test:
- "Change to an SOP" on an older Playbook-type document: "Scripts and templates" and "Examples" start not shared with a freelancer, and the notice says who sees what afterwards.
- "Change to an SOP" never drops words: a part that moves into a field that already holds words is added after them.
- A converted step gets its owner as the Accountable, so the new SOP is not blocked by the check "Exactly one Accountable (A) for every step" (found while fixing the export test).
- A chat edit by Dela AI that leaves "Never without the Attorney" out keeps the list, and Dela AI is always told never to drop or weaken a line.
- A gig draft: Dela AI is told never to copy those lines into the gig, and they are in the word check for the draft.
- Two clicks at once on "Change to an SOP" give one new version and no error. The button locks while it runs.
- With the switch turned off while a page is open, "Change to an SOP" is refused ("This page is out of date. Reload it and try again. Nothing was changed.") and uses no Dela AI actions.
- Tests made strict: the export, the "Type" list (under "More options", "Details"), what "Generate policy now" sends, and the chat through the server with the switch on.
Not changed, with the reason:
- The numbers 1 and 3 in the check for an SOP that is mostly judgment stay in code, marked "rules-ok:". They are part of what the check means, like the 3 in its name.
Before the switch opens to everyone:
- A browser test for the "Delegate" tab starting from the "KPIs" box (three cases).
- A test for the automatic typing of older-format playbooks (it runs only when the switch is at everyone).
- Going back past this version after the switch is on would show unticked scripts and examples to freelancers: written in the release record.
