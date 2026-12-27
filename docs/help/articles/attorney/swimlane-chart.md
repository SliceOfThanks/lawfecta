---
slug: swimlane-chart
title: Draw and change a swimlane chart
audience: attorney
wave: 47
revised: 52, 76, 83
kind: article
switch: swimlane_editor
screen: library
sort: 28
summary: On an SOP or a Workflow, Dela AI draws the swimlane chart for you, or you draw it free from your own steps. What each button does and when to use it. The chart saves with the document and shows in its exports.
---
## What this guide covers
What each button of the swimlane chart does and when to use it, on an SOP or a Workflow.

## What it is
A swimlane chart is a map of the work. Each lane (a row) is a role, such as "Paralegal". Each column is a stage, or on an SOP a phase of your steps. Each box is a piece of work, in the lane of the role that does it. Arrows show what comes next, a diamond is a decision, and an orange box with ⚖ is where the attorney decides.

The section "Swimlane chart" is on every SOP, under "Steps", and on every Workflow, under "Start and end points". See [How an SOP page is laid out](help:sop-page-layout).

## Why you would use it
- New team members see at a glance whose lane they are in and where the attorney decides.
- Dela AI draws a first chart in under a minute.
- The chart saves with the document and shows in its exports.

## How to use it
1. In the **Library** (https://www.lawfecta.co/dela?tab=library), open an SOP or a Workflow and scroll to the section "Swimlane chart". If it is folded shut, click **Show** at the right of its heading.
2. Draw the chart with "✦ Draw it with Dela AI" or "Use my steps" ("Use my stages" on a Workflow). Then change it with the buttons under them, by dragging, or by chat under the chart.
3. Your changes save by themselves. Watch for "All changes saved" at the top of the page.

![The buttons above the swimlane chart on an SOP](shot:swimlane-chart/1.png)

A grey button is waiting for something:
- "✎ Edit" and "🗑 Delete" wait for a click on a box or an arrow, and "⚖ Attorney decides" for a click on a box.
- "↶ Undo" waits for a change, and "↷ Redo" for an undo.
- "+ Stage" waits for a lane, "+ Box" and "◇ Decision" for a lane and a stage, "→ Connect" for two boxes, and "⤓ Download picture" for a lane.
- While Dela AI works on the chart, every button that changes it is grey.

### Draw the chart
- **✦ Draw it with Dela AI**: Dela AI reads the document and draws the whole chart. Use it for a first chart or to start over. It uses {num:ai.credits.swimlane_create} Dela AI actions (none on your own AI key). Its drawing is marked "AI suggestion": check that the lanes match who really does the work.
- **Use my steps**: on an SOP, draws the chart from your steps, free. One box for each step, joined by arrows; one lane for each role; one column for each phase (or for each step, when no phase is named). A step the attorney decides becomes an orange ⚖ diamond, and a step with no role goes in the lane "No role set".
- **Update from my steps**: the same button once the chart has boxes. It draws the whole chart again, so changes you made by hand go; it asks first. Use it after you change your steps, or when the line "Your steps changed since this chart was drawn." shows.
- **Use my stages**: on a Workflow, draws the chart from your stages, free. One lane for each role and one column for each stage.

### Add to the chart
- **+ Lane**: adds a row for a role that has no lane yet. Type the name and press Enter.
- **+ Stage**: adds a column for a stage the chart does not show. Type the name and press Enter.
- **+ Box**: adds a missing step. Click it, then the cell (a lane and a stage) where the step goes, and type its words.
- **◇ Decision**: adds a diamond the same way, where the work goes one of two ways.
- **→ Connect**: adds an arrow to show what happens next. Click it, then the box the arrow starts from, then the box it goes to.

### Change what you clicked
- **✎ Edit**: changes the words of the box or arrow, for example "yes" or "no" on a decision's arrow.
- **⚖ Attorney decides**: marks the box orange with ⚖, so your team sees where the work waits for the attorney. Click it again to take the mark away.
- **🗑 Delete**: removes the box or arrow. To remove a whole lane or stage, click the × beside its name.

### Undo
- **↶ Undo**: takes back your last change. Use it right after a mistake.
- **↷ Redo**: brings back the change you took back.

### Share or enlarge
- **⤓ Download picture**: saves the chart as a PNG picture, for an email, a slide or a print.
- **⛶ Full screen**: opens the chart over the whole window, with every button and the chat. Use it when the chart is wider than the page. Click **Exit full screen** at the top right, or press Escape, to go back.

### Under the chart
- **Change the chart with Dela AI**: type a change and click **Send**, for example: Move "Run conflict check" to the Intake specialist lane. Best for big changes, such as a new lane with several steps moved into it. Each change uses {num:ai.credits.swimlane_change} Dela AI action (none on your own AI key).
- **↶ Undo this**: on a line in the chat, puts the chart back as it was before that change. If you changed the chart since, it asks first, because those changes go too.
- **Chart as a list**: the chart in words, lane by lane and stage by stage. Use it to check the chart before you approve the document.
- **Attached pictures** (on a Workflow only): add your firm's own chart from Visio or Lucidchart, if you have one. Exports show it after the chart.

### On the section's heading
- **Hide** and **Show**: fold the section shut, and open it again. Beside the heading, a short line says how many lanes and boxes the chart has, or "(not drawn yet)".

### Without a button
- Drag a box to another lane or stage. Drag a lane or stage name to put it in another place.
- Double-click a box, a lane or stage name, or an arrow to change its words.
- Click a box, then drag from the blue dot at its right to another box to connect them.

## The goal
Every role that does part of the work has a lane, every box is in the right place, and the attorney's decisions are marked. "Chart as a list" reads like the work you would explain to a new team member.

## Use it to full capacity
- Let Dela AI draw first, then drag the few boxes it put in the wrong lane.
- On an SOP, give each step its role, and group steps with "Start a phase here" (under "More actions" on a step). "Use my steps" then draws one column for each phase.
- Keys: click a box and press an arrow key to move it one lane or stage, or Delete to remove it. Ctrl+Z undoes and Ctrl+Y redoes (Cmd on a Mac).
- Exports ("More options", then "Export"): "PDF" gives the chart its own page, turned sideways; "Web page" shows it as a picture; "Word" and "Markdown" show it as a table.

## Rules and common mistakes
- Name lanes after roles, never people.
- Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Before Dela AI draws or changes the chart, it checks your message, the document and the chart, and stops if it sees sensitive data. Nothing is sent. See [What never goes in Dela AI](help:sensitive-data).
- The chart and your steps or stages do not change each other. To draw the chart again, click "Update from my steps" on an SOP or "Use my stages" on a Workflow.
- Replacing a chart you have, or removing a lane or stage that has boxes, asks first. You can undo all of them.
- A chart holds at most {num:swimlane.max_lanes} lanes, {num:swimlane.max_stages} stages, {num:swimlane.max_boxes} boxes and {num:swimlane.max_arrows} arrows. A box holds at most {num:swimlane.box_chars} characters.
- Undo works while the page is open. After a reload, earlier versions are under "More options", "Versions".
- Only an Editor or the Administrator of the Library can change the chart. Others see the section once a chart is drawn: the chart, "Chart as a list", "⤓ Download picture" and "⛶ Full screen".

## If something goes wrong
- **"✦ Draw it with Dela AI" says there is nothing to draw:** on an SOP, add a step first; a title is not enough. On a Workflow, give it a title or add a stage.
- **The chat says there is no chart yet:** draw one first, with "✦ Draw it with Dela AI" or "Use my steps" ("Use my stages" on a Workflow).
- **Dela AI could not finish:** try again in a minute. A try that gives no chart uses no Dela AI actions.
- **You are out of Dela AI actions:** "Use my steps", "Update from my steps", "Use my stages" and every change by hand still work, and cost nothing.
- **It says "Not saved yet":** keep the page open and make your next change. Dela AI tries to save again.
- **"⤓ Download picture" says the picture could not be made:** try again, or use "Chart as a list" or an export.
- **"Use my steps" says "A chart holds at most ...":** group your steps with "Start a phase here" for fewer columns, or use fewer roles for fewer lanes, then try again.
- **"The chart tools could not load":** reload the page.
- **There are no buttons to change the chart:** if the document is approved and in use, click "Edit" at the top of the page to start a new draft. Otherwise you can read this document but not edit it, or it is read-only on your plan ("🔒 Upgrade to edit this document").

## Related
- [The Library and the four document types](help:library-and-document-types)
- [How an SOP page is laid out](help:sop-page-layout)
- [Export a document](help:export-a-document)
- [Add pictures to a document safely](help:pictures-in-documents)
- [What never goes in Dela AI (sensitive data)](help:sensitive-data)
