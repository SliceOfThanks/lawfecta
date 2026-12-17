# Release hand-off: the swimlane chart on Workflow documents, version step 126

Written 2026-12-13. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: on a Workflow document, the section "Swimlane chart" now holds a chart that Dela AI draws ("✦ Draw it with Dela AI") or that is drawn free from the document's stages ("Use my stages"). The attorney changes it by chat ("Change the chart with Dela AI") or by hand: drag boxes, add lanes, stages, boxes and decisions, connect boxes with arrows, mark the attorney's decisions, undo and redo. The section folds open and shut. The chart saves with the document, shows as a picture in the Web page and PDF exports and as a table in the Word and Markdown exports, and downloads as a PNG picture. Pictures drawn elsewhere (Visio, Lucidchart) can still be attached under "Attached pictures".
- Version: step 126
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: swimlane_editor, set to "staff" (the Lawfecta Team only) at the release. Members do not see it until Stacey opens the switch.
- In short: an attorney can have Dela AI draw the swimlane chart of a Workflow in under a minute, then fix it by chat or by dragging, and every export shows the current chart.
- Page: the Library, https://www.lawfecta.co/dela?tab=library, then any Workflow document, section "Swimlane chart" about a third of the way down.
- Prices (approved by Stacey 2026-12-13): drawing with Dela AI uses 2 Dela AI actions, each chat change uses 1, none on the member's own AI key. "Use my stages" and every change by hand are free.

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

Publish the new article only when the swimlane_editor switch is opened to members. While the switch is on "staff", members cannot see the feature, and Dela AI's own Help Center hides the article from them too.

## 3. Articles to create

### Draw and change a swimlane chart
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after "Add pictures to a document safely", before "Export a document"
- For: attorneys
- File in this project: docs/help/articles/attorney/swimlane-chart.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/sweet-lamport-qdu7n9/docs/help/articles/attorney/swimlane-chart.md)
- Summary line: On a Workflow document, Dela AI draws the swimlane chart for you. Change it by chat, or by hand: drag boxes, add lanes and stages, connect steps. It saves with the document and shows in its exports.

## What this guide covers
How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, fold the section away, and get the chart into your exports.

## What it is
Every Workflow document in your **Library** has a section **Swimlane chart**, about a third of the way down the document, between "Start and end points" and "Stages, handoffs, target times and linked SOPs".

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
2. Draw the chart. Under the section's first line, click **✦ Draw it with Dela AI**. Dela AI reads the document's roles, start and end points and stages, and draws the lanes, stages, boxes and arrows. A line under the section's first line, marked "AI suggestion", then says "Drawn by Dela AI. Check that the lanes match who really does the work." It uses 2 Dela AI actions, or none on your own AI key. To draw it for free from your own stages instead, click **Use my stages**, next to it: one lane for each role, one column for each stage, in the order of your stages.
3. Change it by hand with the buttons in the row above the chart:
   - Drag a box to another lane or stage. Or click the box and press an arrow key on your keyboard to move it one lane or one stage. Drag a lane name (at the left) or a stage name (at the top) to put it in another place.
   - **+ Lane** adds a lane and **+ Stage** adds a stage. Type the name and press Enter.
   - **+ Box** or **◇ Decision**, then click the cell (a lane and a stage) where it goes, and type its words.
   - Double-click a box, a lane name, a stage name or an arrow to change its words. Or click a box and then **✎ Edit**.
   - **→ Connect**, then click the box the arrow starts from and then the box it goes to. Or click a box and drag from the blue dot at its right to the other box.
   - Click a box, then **⚖ Attorney decides** to mark it orange as the attorney's decision. Click it again to take the mark away.
   - Click a box or an arrow, then **🗑 Delete** (or press the Delete key). The × beside a lane or stage name removes that lane or stage.
   - **↶ Undo** and **↷ Redo** take back or bring back your last changes.
4. Change it by chat. Under the chart, in the box **Change the chart with Dela AI**, type what to change, for example: Move "Run conflict check" to the Intake specialist lane. Click **Send**. Dela AI changes the chart and says in a sentence what it did. Each change uses 1 Dela AI action, or none on your own AI key. If you do not like a change, click **↶ Undo this** on Dela AI's answer. If you changed the chart again since, it asks first, because those later changes go too.
5. Check it in words. Click **Chart as a list**, under the chart, to see every lane and its boxes, stage by stage, and every arrow.
6. Your changes save with the document. Watch for "All changes saved" at the top of the page.
7. Get a copy. **⤓ Download picture**, at the end of the row of buttons, saves the chart as a PNG picture. When you export the document from **More options** at the top right of the page, "Web page" and "PDF" show the chart as a picture, and "Word" and "Markdown" show it as a table: one row for each lane, one column for each stage.
8. Fold it away. Click **Hide**, at the right of the heading **Swimlane chart**, to shut the section, and **Show** to open it again. Dela AI remembers your choice for this document in this browser.

## The goal
A chart that shows how the work really moves through your firm: every role that does part of the work has a lane, every stage has a column, every box is in the right place, and the attorney's decisions are marked. You can tell it worked when "Chart as a list" reads like the workflow you would explain to a new team member.

## Use it to full capacity
- Draw first, then fix. Let Dela AI draw the chart, then drag the few boxes it put in the wrong lane. That is faster than drawing from nothing.
- Use the chat for big changes: "Add a lane for the billing coordinator and move every invoice step into it", "Split the Engagement stage into Send and Sign". Use dragging for small ones.
- Write your stages first. A Workflow whose stages name a role and a stage draws a better chart, by Dela AI and by **Use my stages** alike.
- Keep your own drawing too. If your firm already has a chart from Visio or Lucidchart, open "Attached pictures", at the bottom of the section under the chat, and add it there. In exports, those pictures come after the chart.
- The chart goes with the document through review and approval. People who can only read the document see the chart, "Chart as a list" and **⤓ Download picture**, without the buttons that change it.

## Rules and common mistakes
- Roles, never people's names. Name a lane "Paralegal", not the person who is your paralegal today.
- Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Dela AI refuses a message that has them and sends nothing. See [What never goes in Dela AI](help:sensitive-data).
- Changing the chart does not change the list of stages under it, and changing the stages does not redraw the chart. To redraw from your stages, click **Use my stages** again.
- "✦ Draw it with Dela AI" and "Use my stages" ask before they replace a chart you already have. Removing a lane or a stage that has boxes asks too. You can undo all of them.
- A chart holds at most 12 lanes, 20 stages, 80 boxes and 120 arrows, and a box holds at most 120 characters.
- Undo works while the page is open. After you reload the page, an earlier version of the document, with its chart, is under **More options**, "Versions".
- Only people who can edit the document (an Editor or the Administrator of the Library) can change the chart.

## If something goes wrong
- **"✦ Draw it with Dela AI" says there is nothing to draw:** give the document a title or add a stage first.
- **The chat says there is no chart yet:** draw one first with "✦ Draw it with Dela AI" or "Use my stages".
- **Dela AI could not finish:** try again. A try that gives no chart uses no Dela AI actions.
- **You are out of Dela AI actions:** "Use my stages" and every change by hand still work, and cost nothing.
- **A button is grey:** click a box or an arrow first ("✎ Edit", "⚖ Attorney decides" and "🗑 Delete"), or add a lane first ("+ Stage", "+ Box" and "◇ Decision"). "→ Connect" needs two boxes. When the chart is full, a message at the bottom of the screen names the limit (see above).
- **The section has no buttons to change the chart (only "⤓ Download picture"):** you can read this document but not edit it, or your plan saves fewer documents and this one is read-only ("🔒 Upgrade to edit this document").

## Related
- [The Library and the four document types](help:library-and-document-types)
- [Which document type should I use](help:which-document-type)
- [Export a document](help:export-a-document)
- [Add pictures to a document safely](help:pictures-in-documents)
- [What never goes in Dela AI (sensitive data)](help:sensitive-data)

## 4. Articles to revise
None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. No picture was added, replaced or removed (the project's file host is near its size limit, so this release adds no pictures).

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff from the site's 2c500088: one new article for step 126. The other two changed articles, "editor-workspace" and "independent-review-score", belong to step 125 and are listed in its own hand-off. No picture changed).
- [x] Every button and box name matches the screen (checked against app/dela-app.js and the rendered section in tests/pw/swimlane-test.js).
- [x] Every number comes from settings and matches config/decisions.json (ai.credits.swimlane_create 2, ai.credits.swimlane_change 1, swimlane.max_lanes 12, swimlane.max_stages 20, swimlane.max_boxes 80, swimlane.max_arrows 120, swimlane.box_chars 120).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [x] No screenshot is affected.
