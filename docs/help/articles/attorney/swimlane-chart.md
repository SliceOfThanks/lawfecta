---
slug: swimlane-chart
title: Draw and change a swimlane chart
audience: attorney
wave: 47
revised: 52, 76
kind: article
switch: swimlane_editor
screen: library
sort: 28
summary: On a Workflow or an SOP, Dela AI draws the swimlane chart for you. Change it by chat, or by hand: drag boxes, add lanes and stages, connect steps. It saves with the document and shows in its exports.
---
## What this guide covers
How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, open it full screen when it is wide, fold the section away, and get the chart into your exports.

## What it is
Every Workflow document in your **Library** has a section **Swimlane chart**, about a third of the way down the document, between "Start and end points" and "Stages, handoffs, target times and linked SOPs". An SOP has the same section, between "Steps" and "Decision points and escalation". On an SOP the chart is drawn from its steps: the free button reads **Use my steps**, each lane is a role, and each column is a phase, or a step where no phase is named. Everything else on this page works the same way on an SOP. See [How an SOP page is laid out](help:sop-page-layout).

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
2. Draw the chart. Under the section's first line, click **✦ Draw it with Dela AI**. Dela AI reads the document's roles, start and end points and stages, and draws the lanes, stages, boxes and arrows. It gives a lane only to a role that does at least one step, so its drawing has no empty lane. A line under the section's first line, marked "AI suggestion", then says "Drawn by Dela AI. Check that the lanes match who really does the work." It uses {num:ai.credits.swimlane_create} Dela AI actions, or none on your own AI key. To draw it for free from your own stages instead, click **Use my stages**, next to it: one lane for each role, one column for each stage, in the order of your stages.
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
5. Change it by chat. Under the chart, in the box **Change the chart with Dela AI**, type what to change, for example: Move "Run conflict check" to the Intake specialist lane. Click **Send**. Dela AI changes the chart and says in a sentence what it did. Each change uses {num:ai.credits.swimlane_change} Dela AI action, or none on your own AI key. If you do not like a change, click **↶ Undo this** on Dela AI's answer. If you changed the chart again since, it asks first, because those later changes go too.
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
- Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Dela AI refuses a message that has them and sends nothing. See [What never goes in Dela AI](help:sensitive-data).
- Changing the chart does not change the list of stages under it, and changing the stages does not redraw the chart. To redraw from your stages, click **Use my stages** again.
- A lane you add with "+ Lane", or ask for in the chat, stays even when it has no box yet. Only a drawing from "✦ Draw it with Dela AI" leaves out lanes with no box.
- "✦ Draw it with Dela AI" and "Use my stages" ask before they replace a chart you already have. Removing a lane or a stage that has boxes asks too. You can undo all of them.
- A chart holds at most {num:swimlane.max_lanes} lanes, {num:swimlane.max_stages} stages, {num:swimlane.max_boxes} boxes and {num:swimlane.max_arrows} arrows, and a box holds at most {num:swimlane.box_chars} characters.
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
- [The Library and the four document types](help:library-and-document-types)
- [Which document type should I use](help:which-document-type)
- [Export a document](help:export-a-document)
- [Add pictures to a document safely](help:pictures-in-documents)
- [What never goes in Dela AI (sensitive data)](help:sensitive-data)
