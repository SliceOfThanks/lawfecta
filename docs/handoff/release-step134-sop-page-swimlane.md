# Release hand-off: the new SOP page and the swimlane chart, version step 134

Written 2026-12-18. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the new SOP page (seven sections on the page, boxes under "Details", one "Review" tab) and the swimlane chart on Workflows and SOPs
- Version: step 134 (release records 48 and 49)
- Where: Live, Lawfecta (www.lawfecta.co)
- For: attorneys, and agency owners who keep a Library
- Switches: "sop_one_document" and "swimlane_editor", both on "Everyone" since 2026-12-18
- In short: an SOP's page now keeps seven sections and its swimlane chart on the page. Timing, Quality check, KPIs, Scope, Related documents, the Change log and the linked checklist are small boxes under a new "Details" tab in "Ask Dela AI". The tabs "AI review" and "Checklist" are one tab, "Review", on every document. Every Workflow and every SOP has a section "Swimlane chart" that Dela AI can draw and that can be changed by hand or by chat.
- Page: a document in the Library, https://www.lawfecta.co/dela?tab=library

## 2. Summary of changes
- Articles to create: 2
- Articles to revise: 6
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

The list comes from the difference in docs/help/articles and docs/images/help between the last version released to everyone (7c2e752d) and this one. The article "Draw and change a swimlane chart" existed in Dela AI since step 126 but was held back from the outside knowledge base until its feature opened to everyone, so it is listed here as new.

## 3. Articles to create
### How an SOP page is laid out
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after the article "Create a document"
- For: attorneys
- Summary line: An SOP keeps seven sections and its swimlane chart on the page. Timing, Quality check, KPIs, Scope, Related documents and the Change log are small boxes under "Details". One "Review" tab shows what to fix.
- File in this project: docs/help/articles/attorney/sop-page-layout.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/sop-page-layout.md)

## What this guide covers
Where each part of an SOP is on its page, how to open and fill the boxes under "Details", how to choose what a hired freelancer sees, how to group steps into phases and draw the swimlane chart from them, and where to find what to fix before you approve.

## What it is
An SOP (standard operating procedure) is the document that says how one piece of work is done at your firm, step by step. Its page has three parts, side by side on a wide screen.

- **Outline**, at the left. Under "On the page" it lists the sections of the document. Under "More details" it lists the boxes. A full dot beside a box means it holds something. An empty dot means it has not been added.
- The document, in the middle. It has seven sections, in this order: "Purpose", "Trigger", "Roles", "Before you start", "Steps", "Decision points and escalation" and "Done when". The section "Swimlane chart" sits between "Steps" and "Decision points and escalation".
- **Ask Dela AI**, at the right, with the tabs **Chat**, **Review**, **Details** and **Delegate**.

The seven sections are what a person needs to read to do the work right. Everything else is a box under **Details**: "Linked checklist", "Timing", "Quality check", "KPIs", "Scope", "Related documents" and "Change log". "Linked checklist" is where the checklist attached to this SOP shows, or "not linked" when there is none (see Write a checklist and link it to an SOP (the article "Write a checklist and link it to an SOP")). A box is a small card that stays folded to one line until you open it. Every box is optional. An empty box is never a fault of the document and never stops approval.

A filled box is still used when it is folded. Dela AI reads it when it drafts a gig and its milestones, and an export includes it.

## Why you would use it
- The page stays short. A new team member or a freelancer reads the seven sections and can start, without scrolling past parts they do not need.
- Nothing is lost. Deadlines, checks and your firm's numbers stay with the SOP, one click away.
- You decide what leaves the firm. Each box that can go to a freelancer has its own tick, and KPIs stay private unless you say otherwise.
- One place shows what to fix. The **Review** tab lists what stops approval first, then Dela AI's advice.

## How to use it
1. Open an SOP: go to the **Library** (https://www.lawfecta.co/dela?tab=library) and click the document. The document is in the middle of the page, **Outline** is at the left and **Ask Dela AI** is at the right. If you do not see **Ask Dela AI**, click the button **Ask Dela AI** at the top right of the page, in the row with "Outline", "Full screen" and "Save".
2. Fill in the seven sections on the page, from "Purpose" at the top to "Done when" at the bottom. Click the words of a section and type.
3. Open the boxes. In **Ask Dela AI**, at the right, click the tab **Details**, the third tab. The boxes are listed one under the other. Each shows its name and one line, for example "Timing · 2 time rules" or "KPIs · not added". Click a box to open it, and click its top line again to fold it. You can also click a box's name under "More details" at the bottom of **Outline**, at the left: it opens **Details** with that box open.
4. Fill a box by hand. Open it and type, as you would in a section. In "KPIs", click **+ Add a KPI** at the bottom of the box and fill in its name, what it measures, your target, where the number comes from, its owner and how often it is reviewed. An SOP holds at most 5 KPIs.
5. Or let Dela AI write a first draft of a box. In an empty "Scope", "Quality check" or "KPIs" box, click **✦ Write it with Dela AI** at the bottom of the box. Dela AI reads your SOP and fills the box. It uses 1 Dela AI action each time, or none on your own AI key. Read what it wrote and change what is not right. Dela AI leaves every KPI target empty, because the target is your firm's number to set. "Timing" has no such button: Dela AI never makes up a deadline.
6. Choose what a freelancer sees. At the bottom of the boxes "Timing", "Quality check", "KPIs" and "Scope" is the tick **Share with the freelancer**. It starts ticked for "Timing", "Quality check" and "Scope", and not ticked for "KPIs". The line under the tick says who sees the box. When a box is not shared, Dela AI may still read it to shape a gig and its milestones, in general words, and does not hand the box to the freelancer. The "Change log" is your firm's own record and is never shared.
7. Group steps into phases, if the work has them. In "Steps", click the three dots at the right of a step (it reads "More actions" when you point at it), then click **Start a phase here**. A phase name appears above that step: type it, for example "Draft" or "File and serve". The steps under it belong to that phase until the next phase name. To take a name away, open the same menu and click **Remove the phase name**. Phases are optional.
8. Draw the chart. Scroll to the section "Swimlane chart", under "Steps". Click **Use my steps** to draw it from your steps at no cost: one lane for each role, and one column for each phase, or for each step where no phase is named. Or click **✦ Draw it with Dela AI**. You can then change the chart by hand or by chat. See Draw and change a swimlane chart (the article "Draw and change a swimlane chart").
9. Keep the chart up to date. When you change the steps after the chart was drawn from them, a line in the section says "Your steps changed since this chart was drawn." Click **Update from my steps** to draw it again, or change the chart by hand.
10. See what to fix. In **Ask Dela AI**, click the tab **Review**, the second tab. The number on the tab is how many things there are to look at. At the top is "Must fix before approval", with the things that stop approval. Under it are "Suggestions (optional)" and "Dela AI suggests", which are advice. "Changes waiting for your OK" appears only when Dela AI has proposed a change to the text that waits for your "Accept" or "Reject".
11. Choose what your exports include. At the bottom of the **Details** tab, click **What an export includes** and untick any box you want left out of your exports. Then export from **More options** at the top right of the page. See Export a document (the article "Export a document").

## The goal
An SOP that a person who has never done the task can follow from the page alone, with the deadlines, checks and numbers your firm needs kept in the boxes. You can tell it worked when the seven sections read cleanly from top to bottom, "Must fix before approval" shows nothing, and each box you care about has a full dot in **Outline**.

## Use it to full capacity
- Write the steps first. "Use my steps", "✦ Write it with Dela AI" and the gig draft all read the steps, so good steps make everything after them better.
- Use "Quality check" even when the SOP is short. It tells a freelancer how their work will be checked before they start, and Dela AI uses it for the gig's milestones.
- Keep KPIs to the two or three numbers you would really look at each month. Leave them unshared unless the freelancer needs the number to do the work.
- When an SOP grows past 15 steps, the **Review** tab suggests splitting it. A long SOP is harder to follow and harder to hand off. Split it into two SOPs at a natural handoff, for example where the work passes to another role.
- Folded boxes still count. You do not need to open a box for Dela AI or an export to use it.

## Rules and common mistakes
- Roles, never people's names, in steps, phases and KPI owners. Write "Paralegal", not the person who is your paralegal today.
- Never enter sensitive data in a section, a box or the chat: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Link to it in your firm's own storage instead. See What never goes in Dela AI (the article "What never goes in Dela AI (sensitive data)").
- Dela AI's draft of a box is a suggestion. Read it before you approve the SOP.
- A box that is not shared is not shown to the freelancer. Do not put in the seven sections anything you want kept inside the firm.
- When Dela AI drafts a gig from the SOP, it reads every filled box. If its wording repeats a box that is not shared, that wording is not used: the gig starts from the SOP's own words, a message says so, and no Dela AI action is used. This check catches the same words, not a rewording, so read the gig before you post it.
- Never enter sensitive data in a box: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Link to your firm's own storage instead. A number that looks like one of these is taken out when the SOP is saved.
- For an SOP approved before this page arrived, the freelancer's copy follows the "Share with the freelancer" ticks from the next time the SOP is saved and approved. Until then it is handed over as it was before.
- Changing the steps does not redraw the chart by itself, and changing the chart does not change the steps.
- An empty box is never exported, whatever is ticked under "What an export includes". Your choice there is remembered on this browser.
- Only people who can edit the document (an Editor or the Administrator of the Library) can fill a box or change a tick. People who can only read the document see the boxes that hold something.

## If something goes wrong
- **You do not see the "Details" tab:** the document is not an SOP. Policies and Checklists do not have these boxes.
- **You do not see "Ask Dela AI" at the right:** click the button "Ask Dela AI" at the top right of the page. On a narrow screen the boxes are also under the document, below the heading "More details".
- **"✦ Write it with Dela AI" says to add a step first:** write at least one step, so Dela AI has something to read.
- **There is no "✦ Write it with Dela AI" in a box:** the box already holds something, or it is "Timing", "Related documents" or "Change log", which Dela AI does not write.
- **Dela AI could not finish:** try again. A try that gives nothing uses no Dela AI actions.
- **You are out of Dela AI actions:** filling a box by hand, "Use my steps" and every tick still work, and cost nothing.
- **A box you filled is missing from an export:** open **Details**, click "What an export includes" at the bottom and tick the box.

## Related
- Draw and change a swimlane chart (the article "Draw and change a swimlane chart")
- The Library and the four document types (the article "The Library and the four document types")
- Export a document (the article "Export a document")
- What never goes in Dela AI (sensitive data) (the article "What never goes in Dela AI (sensitive data)")

### Draw and change a swimlane chart
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after the article "Add pictures to a document safely"
- For: attorneys
- Summary line: On a Workflow or an SOP, Dela AI draws the swimlane chart for you. Change it by chat, or by hand: drag boxes, add lanes and stages, connect steps. It saves with the document and shows in its exports.
- File in this project: docs/help/articles/attorney/swimlane-chart.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/swimlane-chart.md)

## What this guide covers
How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, open it full screen when it is wide, fold the section away, and get the chart into your exports.

## What it is
Every Workflow document in your **Library** has a section **Swimlane chart**, about a third of the way down the document, between "Start and end points" and "Stages, handoffs, target times and linked SOPs". An SOP has the same section, between "Steps" and "Decision points and escalation". On an SOP the chart is drawn from its steps: the free button reads **Use my steps**, each lane is a role, and each column is a phase, or a step where no phase is named. Everything else on this page works the same way on an SOP. See How an SOP page is laid out (the article "How an SOP page is laid out").

A swimlane chart is a map of the workflow. Each lane (a row) is a role, for example "Paralegal" or "Attorney". Each column is a stage, for example "Inquiry" or "Conflicts". Each box is a piece of work, placed in the lane of the role that does it and the column of the stage it belongs to. Arrows show what happens next.

- A plain box is a step. A diamond is a decision, with arrows labeled for example "yes" and "no". A rounded box is where the workflow starts or ends.
- An orange box with ⚖ is a point where the attorney decides.

The section folds open and shut. When it is shut, its heading says how many lanes and boxes the chart has, or "(not drawn yet)".

## Why you would use it
- A new team member or a freelancer sees at a glance whose lane they are in, what comes before them and where the attorney decides.
- Dela AI draws a first chart in under a minute, so you never start from a blank page or redraw it in another program.
- The chart stays with the document. When the workflow changes, you change the chart in the same place, and every export shows the current one.

## How to use it
1. Open a Workflow document: go to the **Library** (https://www.lawfecta.co/dela?tab=library) and click the document. Scroll about a third of the way down to the section **Swimlane chart**. If it is folded shut, click **Show** at the right of the heading **Swimlane chart** to open it.
2. Draw the chart. Under the section's first line, click **✦ Draw it with Dela AI**. Dela AI reads the document's roles, start and end points and stages, and draws the lanes, stages, boxes and arrows. It gives a lane only to a role that does at least one step, so its drawing has no empty lane. A line under the section's first line, marked "AI suggestion", then says "Drawn by Dela AI. Check that the lanes match who really does the work." It uses 2 Dela AI actions, or none on your own AI key. To draw it for free from your own stages instead, click **Use my stages**, next to it: one lane for each role, one column for each stage, in the order of your stages.
3. Give the chart room. Click **⛶ Full screen**, at the right end of the row of buttons above the chart, to open the chart over the whole window, with every button and the chat. The lane names stay at the left while the chart scrolls sideways, and in full screen the stage names also stay at the top while the chart scrolls down. To go back, click **Exit full screen** at the top right, or press the Escape key. If **+ Box**, **◇ Decision** or **→ Connect** is on, or a box for typing is open, the first Escape stops that and the second Escape leaves full screen.
4. Change it by hand with the buttons in the row above the chart:
   - Drag a box to another lane or stage. Or click the box and press an arrow key on your keyboard to move it one lane or one stage. Drag a lane name (at the left) or a stage name (at the top) to put it in another place. While you drag near the edge of the chart, the chart scrolls that way, so you can reach a stage that is out of sight.
   - **+ Lane** adds a lane and **+ Stage** adds a stage. Type the name and press Enter.
   - **+ Box** or **◇ Decision**, then click the cell (a lane and a stage) where it goes, and type its words.
   - Double-click a box, a lane name, a stage name or an arrow to change its words. Or click a box and then **✎ Edit**.
   - **→ Connect**, then click the box the arrow starts from and then the box it goes to. Or click a box and drag from the blue dot at its right to the other box.
   - Click a box, then **⚖ Attorney decides** to mark it orange as the attorney's decision. Click it again to take the mark away.
   - Click a box or an arrow, then **🗑 Delete** (or press the Delete key). The × beside a lane or stage name removes that lane or stage.
   - **↶ Undo** and **↷ Redo** take back or bring back your last changes.
5. Change it by chat. Under the chart, in the box **Change the chart with Dela AI**, type what to change, for example: Move "Run conflict check" to the Intake specialist lane. Click **Send**. Dela AI changes the chart and says in a sentence what it did. Each change uses 1 Dela AI action, or none on your own AI key. If you do not like a change, click **↶ Undo this** on Dela AI's answer. If you changed the chart again since, it asks first, because those later changes go too.
6. Check it in words. Click **Chart as a list**, under the chart, to see every lane and its boxes, stage by stage, and every arrow.
7. Your changes save with the document. Watch for "All changes saved" at the top of the page; in full screen it shows beside **Exit full screen**. If it says "Not saved yet", keep the page open and make your next change: Dela AI tries to save again when you type.
8. Get a copy. **⤓ Download picture**, in the row of buttons just before **⛶ Full screen**, saves the chart as a PNG picture. Its file name is the document's title followed by "swimlane chart.png". A small message at the bottom of the screen then says "Downloaded" and the file name. When you export the document from **More options** at the top right of the page, under "Export": "PDF" opens a print view of the document in a new tab, where the chart has a page of its own, turned sideways and as wide as the page, and the rest of the document stays on upright pages; "Web page" shows the chart as a picture in the page, with a scroll bar when the chart is wide; "Word" and "Markdown" show it as a table: one row for each lane, one column for each stage. For a very wide chart, **⤓ Download picture** gives a full size picture.
9. Fold it away. Click **Hide**, at the right of the heading **Swimlane chart**, to shut the section, and **Show** to open it again. Dela AI remembers your choice for this document in this browser.

## The goal
A chart that shows how the work really moves through your firm: every role that does part of the work has a lane, every stage has a column, every box is in the right place, and the attorney's decisions are marked. You can tell it worked when "Chart as a list" reads like the workflow you would explain to a new team member.

## Use it to full capacity
- Draw first, then fix. Let Dela AI draw the chart, then drag the few boxes it put in the wrong lane. That is faster than drawing from nothing.
- Use the chat for big changes: "Add a lane for the billing coordinator and move every invoice step into it", "Split the Engagement stage into Send and Sign". Use dragging for small ones.
- Write your stages first. A Workflow whose stages name a role and a stage draws a better chart, by Dela AI and by **Use my stages** alike.
- Keep your own drawing too. If your firm already has a chart from Visio or Lucidchart, open "Attached pictures", at the bottom of the section under the chat, and add it there. In exports, those pictures come after the chart.
- The chart goes with the document through review and approval. People who can only read the document see the chart, "Chart as a list" and, under the chart, **⤓ Download picture** and **⛶ Full screen**, without the buttons that change it.

## Rules and common mistakes
- Roles, never people's names. Name a lane "Paralegal", not the person who is your paralegal today.
- Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Dela AI refuses a message that has them and sends nothing. See What never goes in Dela AI (the article "What never goes in Dela AI (sensitive data)").
- Changing the chart does not change the list of stages under it, and changing the stages does not redraw the chart. To redraw from your stages, click **Use my stages** again.
- A lane you add with "+ Lane", or ask for in the chat, stays even when it has no box yet. Only a drawing from "✦ Draw it with Dela AI" leaves out lanes with no box.
- "✦ Draw it with Dela AI" and "Use my stages" ask before they replace a chart you already have. Removing a lane or a stage that has boxes asks too. You can undo all of them.
- A chart holds at most 12 lanes, 20 stages, 80 boxes and 120 arrows, and a box holds at most 120 characters.
- Undo works while the page is open. After you reload the page, an earlier version of the document, with its chart, is under **More options**, "Versions".
- Only people who can edit the document (an Editor or the Administrator of the Library) can change the chart.

## If something goes wrong
- **"✦ Draw it with Dela AI" says there is nothing to draw:** give the document a title or add a stage first.
- **The chat says there is no chart yet:** draw one first with "✦ Draw it with Dela AI" or "Use my stages".
- **Dela AI could not finish:** try again. A try that gives no chart uses no Dela AI actions.
- **Only a few stages fit on the screen:** click "⛶ Full screen", or scroll the chart sideways. The lane names stay at the left while you scroll.
- **"⤓ Download picture" says the picture could not be made:** try again. If it still fails, read the chart in words with "Chart as a list", under the chart, or export the document from "More options".
- **You are out of Dela AI actions:** "Use my stages" and every change by hand still work, and cost nothing.
- **A button is grey:** click a box or an arrow first ("✎ Edit", "⚖ Attorney decides" and "🗑 Delete"), or add a lane first ("+ Stage", "+ Box" and "◇ Decision"). "→ Connect" needs two boxes. When the chart is full, a message at the bottom of the screen names the limit (see above).
- **The section has no buttons to change the chart (only "⤓ Download picture" and "⛶ Full screen"):** you can read this document but not edit it, or your plan saves fewer documents and this one is read-only ("🔒 Upgrade to edit this document").

## Related
- The Library and the four document types (the article "The Library and the four document types")
- Which document type should I use (the article "Which document type should I use: SOP, workflow, playbook or policy?")
- Export a document (the article "Export a document")
- Add pictures to a document safely (the article "Add pictures to a document safely")
- What never goes in Dela AI (sensitive data) (the article "What never goes in Dela AI (sensitive data)")

## 4. Articles to revise
### The quality check, RACI, KPIs and review dates
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/quality-check.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/quality-check.md)
- Why: The tabs "AI review" and "Checklist" in "Ask Dela AI" are now one tab, "Review". Its first heading reads "Must fix before approval".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | The **Quality check** card on each document lists what must be fixed before approval ("Required before approval") and what would make it better ("Suggestion"). With the outline and Ask Dela AI beside the document, the same checks are on the **Checklist** tab of Ask Dela AI, under "Fix before approval" and "Suggestions (optional)". The **Details** panel holds the card "Who does what" (the RACI chart: who is Responsible, Accountable, Consulted and Informed for each step), the KPIs (for Workflows) and the review dates. | The **Quality check** card on each document lists what must be fixed before approval ("Required before approval") and what would make it better ("Suggestion"). With the outline and Ask Dela AI beside the document, the same checks are on the **Review** tab of Ask Dela AI, under "Must fix before approval" and "Suggestions (optional)". The **Details** panel holds the card "Who does what" (the RACI chart: who is Responsible, Accountable, Consulted and Informed for each step), the KPIs (for Workflows) and the review dates. |
| How to use it, step 1 | 1. Open a document. Scroll to the card **Quality check**. With the outline and Ask Dela AI beside the document, click the tab **Checklist** in **Ask Dela AI**, at the right of the document, instead. One line at its top says whether the document can be approved. | 1. Open a document. Scroll to the card **Quality check**. With the outline and Ask Dela AI beside the document, click the tab **Review** in **Ask Dela AI**, at the right of the document, instead. One line at its top says whether the document can be approved. |
| How to use it, step 2 | 2. Read each item. Click **Fix it** on an item to let Dela AI fix it, or edit the text yourself. On the tab **Checklist**, each row also has **Work on this with Dela AI**, which opens the chat with the item ready, and **Go to it** when the item is about one place in the document. | 2. Read each item. Click **Fix it** on an item to let Dela AI fix it, or edit the text yourself. On the tab **Review**, each row also has **Work on this with Dela AI**, which opens the chat with the item ready, and **Go to it** when the item is about one place in the document. |
| How to use it, step 3 | 3. On the card **Quality check**, use **✦ Explain these findings** if an item is unclear. The tab **Checklist** does not have that button: click **Work on this with Dela AI** on the row and ask there. | 3. On the card **Quality check**, use **✦ Explain these findings** if an item is unclear. The tab **Review** does not have that button: click **Work on this with Dela AI** on the row and ask there. |
| How to use it, step 5 | 5. When nothing is left under "Required before approval", click **Approve**. On the tab **Checklist**, nothing may be left under "Fix before approval", and the button is **Approve this document**, under **Next step**. The line under it says which version becomes the approved one. | 5. When nothing is left under "Required before approval", click **Approve**. On the tab **Review**, nothing may be left under "Must fix before approval", and the button is **Approve this document**, under **Next step**. The line under it says which version becomes the approved one. |
| If something goes wrong | - **Approve, or Approve this document, stays grey:** something under "Required before approval" (on the "Checklist" tab: "Fix before approval") is left, or a picture has not been checked for client information. On the "Checklist" tab, the line under the button says which. | - **Approve, or Approve this document, stays grey:** something under "Required before approval" (on the "Review" tab: "Must fix before approval") is left, or a picture has not been checked for client information. On the "Review" tab, the line under the button says which. |

Steps added or removed: None

### Review, approve and versions
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/review-approve-versions.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/review-approve-versions.md)
- Why: The tabs "AI review" and "Checklist" in "Ask Dela AI" are now one tab, "Review". Its first heading reads "Must fix before approval".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 3 | 3. Suggested changes wait in **Suggested edits**. Click **Accept** or **Reject**. With the outline and Ask Dela AI beside the document, each one shows under the section it changes, and all of them are on the tab **AI review** of Ask Dela AI, under "Changes waiting for your OK". | 3. Suggested changes wait in **Suggested edits**. Click **Accept** or **Reject**. With the outline and Ask Dela AI beside the document, each one shows under the section it changes, and all of them are on the tab **Review** of Ask Dela AI, under "Changes waiting for your OK". |
| How to use it, step 4 | 4. When the draft is ready, click **Send for review** or **Approve**. With the outline and Ask Dela AI beside the document, both buttons are on the tab **Checklist** of Ask Dela AI, under **Next step**, and the second one reads **Approve this document**. | 4. When the draft is ready, click **Send for review** or **Approve**. With the outline and Ask Dela AI beside the document, both buttons are on the tab **Review** of Ask Dela AI, under **Next step**, and the second one reads **Approve this document**. |

Steps added or removed: None

### How a document moves from draft to delegated: Build, Review, Approve, Delegate
- Category: Attorney FAQs
- Section: not in the outside knowledge base yet (its feature is on the hold list of another step); make the change when it is added
- File in this project: docs/help/articles/attorney/document-stages.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/document-stages.md)
- Why: The tabs "AI review" and "Checklist" in "Ask Dela AI" are now one tab, "Review". Its first heading reads "Must fix before approval".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | The AI review is something else. The card "Can someone new follow this?" and the "AI review" tab, both in Ask Dela AI at the right of the document, show what Dela AI found when it read the document as someone new would, and a score when your account has one. They help you while you build. They do not move the document to another stage, and they are separate from stage 2, where a person reads it. | The AI review is something else. The card "Can someone new follow this?" and the "Review" tab, both in Ask Dela AI at the right of the document, show what Dela AI found when it read the document as someone new would, and a score when your account has one. They help you while you build. They do not move the document to another stage, and they are separate from stage 2, where a person reads it. |
| How to use it, step 6 | 6. **Use the same buttons in the checklist:** in **Ask Dela AI**, at the right of the document, click the **Checklist** tab and scroll to the bottom, to the heading **Next step**. **Send for review** and **Approve this document** are there, each with a line that says what it does. They do the same as the buttons at the top. | 6. **Use the same buttons in the Review tab:** in **Ask Dela AI**, at the right of the document, click the **Review** tab and scroll to the heading **Next step**. **Send for review** and **Approve this document** are there, each with a line that says what it does. They do the same as the buttons at the top. |
| How to use it, step 7 | 7. **Fix what stops approval:** when something must be fixed first, the line under the steps says how many things there are, for example "2 things to fix before approval.", and **Send for review** and **Approve** are off. Click **See them**, at the end of that sentence. The **Checklist** tab opens at the heading **Fix before approval**. Fix each item, then click **Save** at the top right of the document. | 7. **Fix what stops approval:** when something must be fixed first, the line under the steps says how many things there are, for example "2 things to fix before approval.", and **Send for review** and **Approve** are off. Click **See them**, at the end of that sentence. The **Review** tab opens at the heading "Must fix before approval". Fix each item, then click **Save** at the top right of the document. |
| Use it to full capacity | - The "Checklist" tab lists optional suggestions under "Suggestions (optional)". They do not stop approval. Each one makes the steps easier for someone new. | - The "Review" tab lists optional suggestions under "Suggestions (optional)". They do not stop approval. Each one makes the steps easier for someone new. |
| Rules and common mistakes | - A document cannot be sent for review or approved while the "Checklist" tab lists something under "Fix before approval". | - A document cannot be sent for review or approved while the "Review" tab lists something under "Must fix before approval". |
| Rules and common mistakes | - The score from the AI review does not approve anything, and a low score does not stop approval. Only the items under "Fix before approval" do. | - The score from the AI review does not approve anything, and a low score does not stop approval. Only the items under "Must fix before approval" do. |

Steps added or removed: None

### Work on a document with the outline and Ask Dela AI beside it
- Category: Attorney FAQs
- Section: not in the outside knowledge base yet (its feature is on the hold list of another step); make the change when it is added
- File in this project: docs/help/articles/attorney/editor-workspace.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/editor-workspace.md)
- Why: The tabs "AI review" and "Checklist" in "Ask Dela AI" are now one tab, "Review". Its first heading reads "Must fix before approval".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | A layout for an open document in your Library. The document is in the middle. **Ask Dela AI** at the right shows the card **Can someone new follow this?** at its top, and has three tabs: **Chat** (the chat about this document), **AI review** (the review as someone new, with what to fix, and the text changes that wait for your OK) and **Checklist** (what must be fixed before approval, and the buttons for the next step). **Outline** is a list of the document's sections at the left. The header above the document shows its title, its type, its area and its version, whether it is a draft, and whether your changes are saved. Under it, a line shows where the document stands: **Build**, **Review**, **Approve**, **Delegate**. A formatting bar sits above the text. A suggested edit that waits for you shows in the document, under the section it changes. The page uses the full width of your screen. | A layout for an open document in your Library. The document is in the middle. **Ask Dela AI** at the right shows the card **Can someone new follow this?** at its top, and has these tabs: **Chat** (the chat about this document) and **Review** (what must be fixed before approval, the buttons for the next step, the review as someone new, and the text changes that wait for your OK). An SOP also has the tab **Details** (see How an SOP page is laid out (the article "How an SOP page is laid out")). **Outline** is a list of the document's sections at the left. The header above the document shows its title, its type, its area and its version, whether it is a draft, and whether your changes are saved. Under it, a line shows where the document stands: **Build**, **Review**, **Approve**, **Delegate**. A formatting bar sits above the text. A suggested edit that waits for you shows in the document, under the section it changes. The page uses the full width of your screen. |
| How to use it, step 10 | 10. Click the tab **AI review** to see the review as someone new, in four parts: **Result**, **What to fix**, **How Dela AI reviews this document** and **About this review**. The last two are closed until you click them. When text changes wait for your decision, they are listed at the top of the tab under "Changes waiting for your OK", with their number. The number on the tab counts the things to fix that are still open. | 10. Click the tab **Review**. One line at the top says whether the document can be approved, for example "2 things to fix before approval." or "Ready to approve." Under "Must fix before approval" and **Suggestions (optional)**, each row has **Work on this with Dela AI**, which opens the chat with the item ready, and **Go to it** when the item is about one place in the document. **About these checks** says what the checks look at. Under **Next step** are **Send for review** and **Approve this document**, each with a line that says what it does. |
| How to use it, step 11 | 11. Click the tab **Checklist**. One line at the top says whether the document can be approved, for example "2 things to fix before approval." or "Ready to approve." Under **Fix before approval** and **Suggestions (optional)**, each row has **Work on this with Dela AI**, which opens the chat with the item ready, and **Go to it** when the item is about one place in the document. **About this checklist** says what the checks look at. Under **Next step** are **Send for review** and **Approve this document**, each with a line that says what it does. A number on the tab says how many items block approval. | 11. Scroll down in the same tab to "Dela AI suggests". It holds the review as someone new, in four parts: **Result**, **What to fix**, **How Dela AI reviews this document** and **About this review**. The last two are closed until you click them. When text changes wait for your decision, they are listed under it, under "Changes waiting for your OK", with their number. |
| Use it to full capacity | - One suggestion from Dela AI can change several sections. Each of them shows a card that says "Part of one suggestion" and how many sections it changes. **See the whole suggestion** in the card opens the **AI review** tab with all of it. | - One suggestion from Dela AI can change several sections. Each of them shows a card that says "Part of one suggestion" and how many sections it changes. **See the whole suggestion** in the card opens the **Review** tab with all of it. |
| Use it to full capacity | - To compare every waiting change side by side on one page, click **Compare all changes** on the **AI review** tab, under "Changes waiting for your OK". | - To compare every waiting change side by side on one page, click **Compare all changes** on the **Review** tab, under "Changes waiting for your OK". |
| Rules and common mistakes | - The four stages show where the document stands. They do not approve anything. Approval is still the author's or a Library administrator's click on **Approve this document**, on the **Checklist** tab. | - The four stages show where the document stands. They do not approve anything. Approval is still the author's or a Library administrator's click on **Approve this document**, on the **Review** tab. |

Steps added or removed: None (steps 10 and 11 were rewritten; both are in the table)

### Check whether someone new could follow a document
- Category: Attorney FAQs
- Section: not in the outside knowledge base yet (its feature is on the hold list of another step); make the change when it is added
- File in this project: docs/help/articles/attorney/independent-review.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/independent-review.md)
- Why: The tabs "AI review" and "Checklist" in "Ask Dela AI" are now one tab, "Review". Its first heading reads "Must fix before approval".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What this guide covers | How to run the independent review on a document, read what it found on the tab "AI review", fix a gap with Ask Dela AI, and set aside a finding that does not apply to your firm. | How to run the independent review on a document, read what it found on the tab "Review", fix a gap with Ask Dela AI, and set aside a finding that does not apply to your firm. |
| How to use it, step 2 | 2. Find the card **Can someone new follow this?**. With the outline and Ask Dela AI beside the document, it is at the top of **Ask Dela AI**, at the right of the document, and the review itself is on the tab **AI review** under it. The tab has four parts: **Result**, **What to fix**, **How Dela AI reviews this document** and **About this review**. Otherwise the card is in the column at the right of the document, with the badge "Independent review", and holds the same four parts. | 2. Find the card **Can someone new follow this?**. With the outline and Ask Dela AI beside the document, it is at the top of **Ask Dela AI**, at the right of the document, and the review itself is on the tab **Review** under it, under "Dela AI suggests". It has four parts: **Result**, **What to fix**, **How Dela AI reviews this document** and **About this review**. Otherwise the card is in the column at the right of the document, with the badge "Independent review", and holds the same four parts. |
| Use it to full capacity | - The number on the tab **AI review** counts the things to fix that are still open, the same number as beside **What to fix**. | - The number on the tab **Review** counts what there is to look at in the tab. |

Steps added or removed: None

### How the independent review score is worked out
- Category: Attorney FAQs
- Section: not in the outside knowledge base yet (its feature is on the hold list of another step); make the change when it is added
- File in this project: docs/help/articles/attorney/independent-review-score.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/beautiful-wright-ewjag3/docs/help/articles/attorney/independent-review-score.md)
- Why: The tabs "AI review" and "Checklist" in "Ask Dela AI" are now one tab, "Review". Its first heading reads "Must fix before approval".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 6 | 6. Click **See what to fix** in the card. The number beside it counts the findings that are still open. It reads "See the review" when nothing is left to fix. The tab **AI review** opens. Open **How each area did** at the bottom of **What to fix** there to see which of the eight areas are covered fully, in part or not at all. | 6. Click **See what to fix** in the card. The number beside it counts the findings that are still open. It reads "See the review" when nothing is left to fix. The tab **Review** opens, at "Dela AI suggests". Open **How each area did** at the bottom of **What to fix** there to see which of the eight areas are covered fully, in part or not at all. |
| Use it to full capacity | - Menu paths are optional. A menu path is the clicks and buttons inside a system, for example "Clio Manage > Matters > Dates". A step that names a system but has no menu path lowers the "Resources" area a little: at most it is covered in part, and the finding is an improvement, never a blocking or important one. On the **Checklist** tab it shows under **Suggestions (optional)** as "Menu paths in your systems (optional)". To add one, open **Details** on the step and fill in "Menu path and buttons (optional)", or tell Dela AI the path in the chat. | - Menu paths are optional. A menu path is the clicks and buttons inside a system, for example "Clio Manage > Matters > Dates". A step that names a system but has no menu path lowers the "Resources" area a little: at most it is covered in part, and the finding is an improvement, never a blocking or important one. On the **Review** tab it shows under **Suggestions (optional)** as "Menu paths in your systems (optional)". To add one, open **Details** on the step and fill in "Menu path and buttons (optional)", or tell Dela AI the path in the chat. |

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The two new articles have no pictures yet, and no picture of another article shows the old tabs.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last version released to everyone (7c2e752d).
- [x] Every button and box name matches the screen (the code of the released version, and Stacey's ChatGPT check of 2026-12-18 for the SOP page).
- [x] Every number comes from settings: read from the site on 2026-12-18 (5 KPIs, 15 steps, 1 and 2 Dela AI actions, 12 lanes, 20 stages, 80 boxes, 120 arrows, 120 characters).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [x] Every screenshot shows the released version (none).

Note: tools/helpcrunch_export.py places both new articles in "Dela AI: Library and documents". The export itself stops today on eight guides of other steps that have no section yet, so the HelpCrunch copy was not rebuilt; the full text of both new articles is in section 3.
