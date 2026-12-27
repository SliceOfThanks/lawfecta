# Release hand-off: the swimlane chart after the third check, version step 126e

Written 2026-12-15. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: fixes and additions to the section "Swimlane chart" on Workflow documents, from Stacey's third check: "⛶ Full screen", lane names that stay in view while the chart scrolls (and stage names in full screen), scrolling while you drag near the edge, bigger click areas for the "×" marks and the words on arrows, the "Downloaded" message after "⤓ Download picture", no empty lanes in Dela AI's first drawing, the line "Drawn by Dela AI" only on Dela AI's own drawing, the Outline's "Empty" only while there is no chart, clearer waiting lines ("Checking your message..."), "All changes saved" in full screen, and a sideways page of its own for the chart in the PDF.
- Version: step 126e (commit 5937555b, release record 46)
- Released: 2026-12-16 at 16:23 UTC
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: swimlane_editor, still on "staff": the Lawfecta Team, and Lawfecta's test accounts since step 126b. Members do not see the chart until Stacey opens the switch.
- In short: a wide swimlane chart is now easy to work on: open it over the whole window, keep the lane names in view while you scroll, and drag a box to a stage that was out of sight. The chart also says more clearly what it is doing, Dela AI's first drawing has no empty lanes, and the PDF prints the chart on a sideways page.
- Page: the Library, https://www.lawfecta.co/dela?tab=library, then any Workflow document, section "Swimlane chart" about a third of the way down.
- Prices (from settings, unchanged): drawing with Dela AI uses 2 Dela AI actions, each chat change uses 1, none on the member's own AI key. "Use my stages", full screen and every change by hand are free.

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 1 ("Draw and change a swimlane chart")
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

The article is not public yet. While swimlane_editor is on "staff", Dela AI's own Help Center shows it only where the switch is on, and the HelpCrunch export keeps it with the guides that wait for their feature (exports/helpcrunch/add-later). The HelpCrunch copy (tools/helpcrunch_export.py) could not be built for this hand-off: the export stops on eight guides from other steps that have no section yet (for example "add-a-promotion" and "refer-and-earn"), which their own chats will place. Step 126e fixed the export's own mistake about this guide: since step 126 it listed the swimlane guide in a public section as well as holding it, and now it only holds it until the switch opens. If you already put the step 126 version of the article in the outside knowledge base, make the changes in section 4 there. If you did not, wait until the switch opens to members and then paste the whole article from section 4b.

## 3. Articles to create
None

## 4. Articles to revise

### Draw and change a swimlane chart
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: unchanged (after "Add pictures to a document safely", before "Export a document")
- For: attorneys
- File in this project: docs/help/articles/attorney/swimlane-chart.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/sweet-lamport-qdu7n9/docs/help/articles/attorney/swimlane-chart.md)
- Summary line: unchanged ("On a Workflow document, Dela AI draws the swimlane chart for you. Change it by chat, or by hand: drag boxes, add lanes and stages, connect steps. It saves with the document and shows in its exports.")
- Why: the chart got full screen, names that stay in view, scrolling while dragging, the "Downloaded" message, no empty lanes from Dela AI, the save line in full screen and the sideways PDF page.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What this guide covers | How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, fold the section away, and get the chart into your exports. | How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, open it full screen when it is wide, fold the section away, and get the chart into your exports. |
| How to use it, step 2 | ...and draws the lanes, stages, boxes and arrows. A line under the section's first line, marked "AI suggestion", then says... | ...and draws the lanes, stages, boxes and arrows. It gives a lane only to a role that does at least one step, so its drawing has no empty lane. A line under the section's first line, marked "AI suggestion", then says... (the rest of step 2 is unchanged) |
| How to use it, step 4 (was step 3), first bullet | Drag a box to another lane or stage. Or click the box and press an arrow key on your keyboard to move it one lane or one stage. Drag a lane name (at the left) or a stage name (at the top) to put it in another place. | Drag a box to another lane or stage. Or click the box and press an arrow key on your keyboard to move it one lane or one stage. Drag a lane name (at the left) or a stage name (at the top) to put it in another place. While you drag near the edge of the chart, the chart scrolls that way, so you can reach a stage that is out of sight. |
| How to use it, step 7 (was step 6) | Your changes save with the document. Watch for "All changes saved" at the top of the page. | Your changes save with the document. Watch for "All changes saved" at the top of the page; in full screen it shows beside **Exit full screen**. If it says "Not saved yet", keep the page open and make your next change: Dela AI tries to save again when you type. |
| How to use it, step 8 (was step 7) | Get a copy. **⤓ Download picture**, at the end of the row of buttons, saves the chart as a PNG picture. When you export the document from **More options** at the top right of the page, "Web page" and "PDF" show the chart as a picture, and "Word" and "Markdown" show it as a table: one row for each lane, one column for each stage. | Get a copy. **⤓ Download picture**, in the row of buttons just before **⛶ Full screen**, saves the chart as a PNG picture. Its file name is the document's title followed by "swimlane chart.png". A small message at the bottom of the screen then says "Downloaded" and the file name. When you export the document from **More options** at the top right of the page, under "Export": "PDF" opens a print view of the document in a new tab, where the chart has a page of its own, turned sideways and as wide as the page, and the rest of the document stays on upright pages; "Web page" shows the chart as a picture in the page, with a scroll bar when the chart is wide; "Word" and "Markdown" show it as a table: one row for each lane, one column for each stage. For a very wide chart, **⤓ Download picture** gives a full size picture. |
| Use it to full capacity, last bullet | The chart goes with the document through review and approval. People who can only read the document see the chart, "Chart as a list" and **⤓ Download picture**, without the buttons that change it. | The chart goes with the document through review and approval. People who can only read the document see the chart, "Chart as a list" and, under the chart, **⤓ Download picture** and **⛶ Full screen**, without the buttons that change it. |
| Rules and common mistakes, new bullet after "Changing the chart does not change the list of stages under it..." | (none) | A lane you add with "+ Lane", or ask for in the chat, stays even when it has no box yet. Only a drawing from "✦ Draw it with Dela AI" leaves out lanes with no box. |
| If something goes wrong, two new bullets after "Dela AI could not finish" | (none) | **Only a few stages fit on the screen:** click "⛶ Full screen", or scroll the chart sideways. The lane names stay at the left while you scroll. |
| (same place, second new bullet) | (none) | **"⤓ Download picture" says the picture could not be made:** try again. If it still fails, read the chart in words with "Chart as a list", under the chart, or export the document from "More options". |
| If something goes wrong, the bullet about a section with no buttons | **The section has no buttons to change the chart (only "⤓ Download picture"):** you can read this document but not edit it... | **The section has no buttons to change the chart (only "⤓ Download picture" and "⛶ Full screen"):** you can read this document but not edit it... (the rest is unchanged) |

Steps added or removed:
- Added as step 3 under "How to use it": "Give the chart room. Click **⛶ Full screen**, at the right end of the row of buttons above the chart, to open the chart over the whole window, with every button and the chat. The lane names stay at the left while the chart scrolls sideways, and in full screen the stage names also stay at the top while the chart scrolls down. To go back, click **Exit full screen** at the top right, or press the Escape key. If **+ Box**, **◇ Decision** or **→ Connect** is on, or a box for typing is open, the first Escape stops that and the second Escape leaves full screen."
- Because of the new step 3, the old steps 3 to 8 are now steps 4 to 9. Steps 5 ("Change it by chat"), 6 ("Check it in words") and 9 ("Fold it away") keep their words.
- No step was removed.

### 4b. The whole article as it is now, ready to paste
Title: Draw and change a swimlane chart

## What this guide covers
How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, open it full screen when it is wide, fold the section away, and get the chart into your exports.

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
- Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Dela AI refuses a message that has them and sends nothing. See [What never goes in Dela AI](help:sensitive-data).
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
- [The Library and the four document types](help:library-and-document-types)
- [Which document type should I use](help:which-document-type)
- [Export a document](help:export-a-document)
- [Add pictures to a document safely](help:pictures-in-documents)
- [What never goes in Dela AI (sensitive data)](help:sensitive-data)

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The article has no screenshots, and nothing changed in docs/images/help in this version.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff from step 126d, 3b87c3db, to this version: one file, docs/help/articles/attorney/swimlane-chart.md; nothing under docs/images/help).
- [x] Every button and box name matches the screen (checked against app/dela-app.js: "⛶ Full screen", "Exit full screen", "⤓ Download picture", "Chart as a list", "Change the chart with Dela AI", "All changes saved", "Not saved yet").
- [x] Every number comes from settings and matches config/decisions.json (ai.credits.swimlane_create 2, ai.credits.swimlane_change 1, swimlane.max_lanes 12, swimlane.max_stages 20, swimlane.max_boxes 80, swimlane.max_arrows 120, swimlane.box_chars 120).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [x] Every screenshot shows the released version (there are none).
