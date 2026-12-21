# Release hand-off: the swimlane chart article, button by button, version step 126f

Written 2026-12-21. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the Help Center article "Draw and change a swimlane chart", rewritten button by button. It starts with three short steps and Stacey's picture of the chart's buttons, then a list of what each grey button waits for, then one bullet for each button in eight groups: "Draw the chart", "Add to the chart", "Change what you clicked", "Undo", "Share or enlarge", "Under the chart", "On the section's heading", "Without a button". Each bullet says what the button does, then when and why to use it. The chart itself, its buttons, its prices and its limits did not change.
- Version: step 126f (commit 9ddd83845f580ae04d35b719c0f7633c606c6938), help wave 83 (migration 0710_help_swimlane_buttons.sql)
- Released: 2026-12-21 about 22:55 UTC, after Stacey's go (release record 60)
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: swimlane_editor, on "Everyone" since 2026-12-18 (unchanged). Every attorney sees the new article as soon as the release is live. Freelancers do not see it.
- In short: an attorney who needs one button of the swimlane chart finds it in a few seconds, next to a picture of the buttons, and reads what it does and when to use it. The article covers SOPs and Workflows, SOPs first. It is shorter: about 2,050 words before, about 1,740 now.
- Page: the article in Dela AI's Help Center, https://www.lawfecta.co/dela?tab=help&article=swimlane-chart. The chart it explains: the Library, https://www.lawfecta.co/dela?tab=library, then any SOP (the section "Swimlane chart", under "Steps") or Workflow (under "Start and end points").
- Prices (from settings, read 2026-12-21, unchanged): drawing with Dela AI uses 2 Dela AI actions, each chat change uses 1, none on the member's own AI key. "Use my steps", "Update from my steps", "Use my stages", full screen and every change by hand are free.

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 1 ("Draw and change a swimlane chart")
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 1 (add Stacey's picture of the chart's buttons)

The list comes from the difference in docs/help/articles and docs/images/help between the version on Live before this release (fcef57fb, step 130f, release 59) and this one: one article and one new picture, nothing else. If the article is already in the outside knowledge base, it has the text of help wave 76 (version 3): the old wording below is that text. If it is not there yet, add it as a new article with the full text in section 4b, in the place named below.

The HelpCrunch copy of this article is ready: exports/helpcrunch/articles/41-swimlane-chart.html (https://github.com/SliceOfThanks/lawfecta/blob/claude/sweet-lamport-qdu7n9/exports/helpcrunch/articles/41-swimlane-chart.html) and its picture exports/helpcrunch/images/swimlane-chart-1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/sweet-lamport-qdu7n9/exports/helpcrunch/images/swimlane-chart-1.png). Open the article file in a browser and click "Copy article" to paste the article with its headings, bold words and numbers. It was made with the steps of the export tool (tools/helpcrunch_export.py) for this one article, because the full export still stops on guides from other steps that have no section yet. So the export's list pages (index.html and index.csv) do not list it yet, and its "Previous" and "Next" links follow the new order, which the rest of that folder will match when the whole export is made again. The "Numbers" line at its top shows 2026-11-30, the date of the first export; the swimlane numbers in it were read from the site's settings on 2026-12-21.

## 3. Articles to create
None

## 4. Articles to revise

### Draw and change a swimlane chart
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: unchanged (after "Add pictures to a document safely", before "Export a document")
- For: attorneys
- Title: unchanged
- File in this project: docs/help/articles/attorney/swimlane-chart.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/sweet-lamport-qdu7n9/docs/help/articles/attorney/swimlane-chart.md)
- Why: Stacey tested the chart on an SOP on 2026-12-21 and asked for the article to be neatly organized, clear and informative but succinct, with bullets that say what each button does, why, when and what for, and for her picture of the buttons above that part, with no other picture. The chart did not change.

**Replace the whole text.** The article is largely rewritten: every section of its body changed. In HelpCrunch, replace the article's whole text with section 4b, replace its short description with the new summary line (main change 1), and add the picture (section 7). The title, category, section and place stay the same.

Numbers below are filled in with the values from the site's settings, read on 2026-12-21. Links to other articles are written as in Dela AI: [words](help:article).

Main changes:
1. The summary line (the short description).
   - Old: "On a Workflow or an SOP, Dela AI draws the swimlane chart for you. Change it by chat, or by hand: drag boxes, add lanes and stages, connect steps. It saves with the document and shows in its exports."
   - New: "On an SOP or a Workflow, Dela AI draws the swimlane chart for you, or you draw it free from your own steps. What each button does and when to use it. The chart saves with the document and shows in its exports."
2. "How to use it" in 3 steps, with the picture and the grey buttons. Old: nine numbered steps (in full in 4a, under "How to use it"). New: three steps, then Stacey's picture, then what each grey button waits for:
   - New step 1: "In the **Library** (https://www.lawfecta.co/dela?tab=library), open an SOP or a Workflow and scroll to the section "Swimlane chart". If it is folded shut, click **Show** at the right of its heading."
   - New step 2: "Draw the chart with "✦ Draw it with Dela AI" or "Use my steps" ("Use my stages" on a Workflow). Then change it with the buttons under them, by dragging, or by chat under the chart."
   - New step 3: "Your changes save by themselves. Watch for "All changes saved" at the top of the page."
   - Then the picture (section 7), then "A grey button is waiting for something:" with these 4 bullets, word for word:
     - "✎ Edit" and "🗑 Delete" wait for a click on a box or an arrow, and "⚖ Attorney decides" for a click on a box.
     - "↶ Undo" waits for a change, and "↷ Redo" for an undo.
     - "+ Stage" waits for a lane, "+ Box" and "◇ Decision" for a lane and a stage, "→ Connect" for two boxes, and "⤓ Download picture" for a lane.
     - While Dela AI works on the chart, every button that changes it is grey.
3. One bullet for each button, in 8 groups, under "How to use it". Old: the buttons were explained inside old steps 2 to 9. New (in full in 4b):
   - "Draw the chart": "✦ Draw it with Dela AI", "Use my steps", "Update from my steps", "Use my stages"
   - "Add to the chart": "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect"
   - "Change what you clicked": "✎ Edit", "⚖ Attorney decides", "🗑 Delete"
   - "Undo": "↶ Undo", "↷ Redo"
   - "Share or enlarge": "⤓ Download picture", "⛶ Full screen"
   - "Under the chart": "Change the chart with Dela AI", "↶ Undo this", "Chart as a list", "Attached pictures"
   - "On the section's heading": "Hide", "Show"
   - "Without a button": three bullets on dragging, double-clicking and the blue dot.
4. The sensitive data line ("Rules and common mistakes", second bullet). It now names biometric data and says Dela AI checks the message, the document and the chart.
   - Old: "Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Dela AI refuses a message that has them and sends nothing. See [What never goes in Dela AI](help:sensitive-data)."
   - New: "Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Before Dela AI draws or changes the chart, it checks your message, the document and the chart, and stops if it sees sensitive data. Nothing is sent. See [What never goes in Dela AI](help:sensitive-data)."
5. "If something goes wrong" adds "A chart holds at most ..." and "The chart tools could not load", and "Edit" on an approved document.
   - New answer: "**"Use my steps" says "A chart holds at most ...":** group your steps with "Start a phase here" for fewer columns, or use fewer roles for fewer lanes, then try again."
   - New answer: "**"The chart tools could not load":** reload the page."
   - Old last answer: "**The section has no buttons to change the chart (only "⤓ Download picture" and "⛶ Full screen"):** you can read this document but not edit it, or your plan saves fewer documents and this one is read-only ("🔒 Upgrade to edit this document")."
   - New last answer: "**There are no buttons to change the chart:** if the document is approved and in use, click "Edit" at the top of the page to start a new draft. Otherwise you can read this document but not edit it, or it is read-only on your plan ("🔒 Upgrade to edit this document")."

Other changes (each section's old and new text is in 4a):
- "What it is", "Why you would use it", "The goal" and "Use it to full capacity" are shorter. "Use it to full capacity" now holds the keys (Ctrl+Z and Ctrl+Y are new in the article) and the exports.
- "Rules and common mistakes": the bullet about lanes with no box was taken out, and the last bullet now says what others see once a chart is drawn.
- "If something goes wrong": new answer "It says "Not saved yet""; "nothing to draw" now says that an SOP needs a step and a title is not enough; the answers "Only a few stages fit on the screen" and "A button is grey" were taken out.
- "Related": "Which document type should I use" was replaced by "How an SOP page is laid out".

Steps added or removed:
- "How to use it" had nine numbered steps; it now has three, followed by the picture, the list of grey buttons and one bullet for each button.
- New step 1 is old step 1, shorter, for an SOP or a Workflow.
- New step 2 is a short form of old step 2 (drawing), and points to the buttons and the chat for changes.
- New step 3 is old step 7 (saving), shorter.
- Old steps 3 to 6, 8 and 9 are no longer numbered steps.
- Where the content of each old step is now:
  - Old step 2 (draw the chart): new step 2, and the bullets under "Draw the chart".
  - Old step 3 (full screen): "⛶ Full screen" under "Share or enlarge".
  - Old step 4 (change it by hand): the bullets under "Add to the chart", "Change what you clicked", "Undo" and "Without a button", and the "Keys" bullet in "Use it to full capacity".
  - Old step 5 (change it by chat): "Change the chart with Dela AI" and "↶ Undo this" under "Under the chart".
  - Old step 6 (check it in words): "Chart as a list" under "Under the chart".
  - Old step 7 (saving): new step 3, and the answer "It says "Not saved yet"" in "If something goes wrong".
  - Old step 8 (get a copy): "⤓ Download picture" under "Share or enlarge", and the "Exports" bullet in "Use it to full capacity".
  - Old step 9 (fold it away): "Hide" and "Show" under "On the section's heading".

### 4a. For the record: each section, old and new wording, in full
You do not need this part to update HelpCrunch: replacing the whole text with 4b makes every one of these changes. It is here so each change can be checked. In the article's order; the old wording is version 3, the text on Live and in the outside knowledge base now.

#### What this guide covers
What changed: Now one sentence about the buttons, on an SOP or a Workflow.

Old wording:

> How to draw the swimlane chart of a Workflow with Dela AI or from your own stages, change it by chat or by hand, open it full screen when it is wide, fold the section away, and get the chart into your exports.

New wording:

> What each button of the swimlane chart does and when to use it, on an SOP or a Workflow.

#### What it is
What changed: Shorter. One paragraph says what a lane, a column, a box, an arrow, a diamond and an orange box with ⚖ are, and one says where the section is on an SOP and on a Workflow. The rounded start and end box is no longer described. The line beside the section's heading (how many lanes and boxes) is now under "On the section's heading".

Old wording:

> Every Workflow document in your **Library** has a section **Swimlane chart**, about a third of the way down the document, between "Start and end points" and "Stages, handoffs, target times and linked SOPs". An SOP has the same section, between "Steps" and "Decision points and escalation". On an SOP the chart is drawn from its steps: the free button reads **Use my steps**, each lane is a role, and each column is a phase, or a step where no phase is named. Everything else on this page works the same way on an SOP. See [How an SOP page is laid out](help:sop-page-layout).
>
> A swimlane chart is a map of the workflow. Each lane (a row) is a role, for example "Paralegal" or "Attorney". Each column is a stage, for example "Inquiry" or "Conflicts". Each box is a piece of work, placed in the lane of the role that does it and the column of the stage it belongs to. Arrows show what happens next.
>
> - A plain box is a step. A diamond is a decision, with arrows labeled for example "yes" and "no". A rounded box is where the workflow starts or ends.
> - An orange box with ⚖ is a point where the attorney decides.
>
> The section folds open and shut. When it is shut, its heading says how many lanes and boxes the chart has, or "(not drawn yet)".

New wording:

> A swimlane chart is a map of the work. Each lane (a row) is a role, such as "Paralegal". Each column is a stage, or on an SOP a phase of your steps. Each box is a piece of work, in the lane of the role that does it. Arrows show what comes next, a diamond is a decision, and an orange box with ⚖ is where the attorney decides.
>
> The section "Swimlane chart" is on every SOP, under "Steps", and on every Workflow, under "Start and end points". See [How an SOP page is laid out](help:sop-page-layout).

#### Why you would use it
What changed: The same three points, each in one short sentence. The first now speaks of new team members (it named freelancers too).

Old wording:

> - A new team member or a freelancer sees at a glance whose lane they are in, what comes before them and where the attorney decides.
> - Dela AI draws a first chart in under a minute, so you never start from a blank page or redraw it in another program.
> - The chart stays with the document. When the workflow changes, you change the chart in the same place, and every export shows the current one.

New wording:

> - New team members see at a glance whose lane they are in and where the attorney decides.
> - Dela AI draws a first chart in under a minute.
> - The chart saves with the document and shows in its exports.

#### How to use it
What changed: Nine numbered steps became three short steps, then the picture, a list of what each grey button waits for, and one bullet for each button in eight groups (main changes 2 and 3). "Steps added or removed" above says where each old step went.

Old wording:

> 1. Open a Workflow document: go to the **Library** (https://www.lawfecta.co/dela?tab=library) and click the document. Scroll about a third of the way down to the section **Swimlane chart**. If it is folded shut, click **Show** at the right of the heading **Swimlane chart** to open it.
> 2. Draw the chart. Under the section's first line, click **✦ Draw it with Dela AI**. Dela AI reads the document's roles, start and end points and stages, and draws the lanes, stages, boxes and arrows. It gives a lane only to a role that does at least one step, so its drawing has no empty lane. A line under the section's first line, marked "AI suggestion", then says "Drawn by Dela AI. Check that the lanes match who really does the work." It uses 2 Dela AI actions, or none on your own AI key. To draw it for free from your own stages instead, click **Use my stages**, next to it: one lane for each role, one column for each stage, in the order of your stages.
> 3. Give the chart room. Click **⛶ Full screen**, at the right end of the row of buttons above the chart, to open the chart over the whole window, with every button and the chat. The lane names stay at the left while the chart scrolls sideways, and in full screen the stage names also stay at the top while the chart scrolls down. To go back, click **Exit full screen** at the top right, or press the Escape key. If **+ Box**, **◇ Decision** or **→ Connect** is on, or a box for typing is open, the first Escape stops that and the second Escape leaves full screen.
> 4. Change it by hand with the buttons in the row above the chart:
>    - Drag a box to another lane or stage. Or click the box and press an arrow key on your keyboard to move it one lane or one stage. Drag a lane name (at the left) or a stage name (at the top) to put it in another place. While you drag near the edge of the chart, the chart scrolls that way, so you can reach a stage that is out of sight.
>    - **+ Lane** adds a lane and **+ Stage** adds a stage. Type the name and press Enter.
>    - **+ Box** or **◇ Decision**, then click the cell (a lane and a stage) where it goes, and type its words.
>    - Double-click a box, a lane name, a stage name or an arrow to change its words. Or click a box and then **✎ Edit**.
>    - **→ Connect**, then click the box the arrow starts from and then the box it goes to. Or click a box and drag from the blue dot at its right to the other box.
>    - Click a box, then **⚖ Attorney decides** to mark it orange as the attorney's decision. Click it again to take the mark away.
>    - Click a box or an arrow, then **🗑 Delete** (or press the Delete key). The × beside a lane or stage name removes that lane or stage.
>    - **↶ Undo** and **↷ Redo** take back or bring back your last changes.
> 5. Change it by chat. Under the chart, in the box **Change the chart with Dela AI**, type what to change, for example: Move "Run conflict check" to the Intake specialist lane. Click **Send**. Dela AI changes the chart and says in a sentence what it did. Each change uses 1 Dela AI action, or none on your own AI key. If you do not like a change, click **↶ Undo this** on Dela AI's answer. If you changed the chart again since, it asks first, because those later changes go too.
> 6. Check it in words. Click **Chart as a list**, under the chart, to see every lane and its boxes, stage by stage, and every arrow.
> 7. Your changes save with the document. Watch for "All changes saved" at the top of the page; in full screen it shows beside **Exit full screen**. If it says "Not saved yet", keep the page open and make your next change: Dela AI tries to save again when you type.
> 8. Get a copy. **⤓ Download picture**, in the row of buttons just before **⛶ Full screen**, saves the chart as a PNG picture. Its file name is the document's title followed by "swimlane chart.png". A small message at the bottom of the screen then says "Downloaded" and the file name. When you export the document from **More options** at the top right of the page, under "Export": "PDF" opens a print view of the document in a new tab, where the chart has a page of its own, turned sideways and as wide as the page, and the rest of the document stays on upright pages; "Web page" shows the chart as a picture in the page, with a scroll bar when the chart is wide; "Word" and "Markdown" show it as a table: one row for each lane, one column for each stage. For a very wide chart, **⤓ Download picture** gives a full size picture.
> 9. Fold it away. Click **Hide**, at the right of the heading **Swimlane chart**, to shut the section, and **Show** to open it again. Dela AI remembers your choice for this document in this browser.

New wording:

> 1. In the **Library** (https://www.lawfecta.co/dela?tab=library), open an SOP or a Workflow and scroll to the section "Swimlane chart". If it is folded shut, click **Show** at the right of its heading.
> 2. Draw the chart with "✦ Draw it with Dela AI" or "Use my steps" ("Use my stages" on a Workflow). Then change it with the buttons under them, by dragging, or by chat under the chart.
> 3. Your changes save by themselves. Watch for "All changes saved" at the top of the page.
>
> [Put the picture here: swimlane-chart-1.png (see section 7). Caption under it: "The buttons above the swimlane chart on an SOP"]
>
> A grey button is waiting for something:
> - "✎ Edit" and "🗑 Delete" wait for a click on a box or an arrow, and "⚖ Attorney decides" for a click on a box.
> - "↶ Undo" waits for a change, and "↷ Redo" for an undo.
> - "+ Stage" waits for a lane, "+ Box" and "◇ Decision" for a lane and a stage, "→ Connect" for two boxes, and "⤓ Download picture" for a lane.
> - While Dela AI works on the chart, every button that changes it is grey.
>
> ### Draw the chart
> - **✦ Draw it with Dela AI**: Dela AI reads the document and draws the whole chart. Use it for a first chart or to start over. It uses 2 Dela AI actions (none on your own AI key). Its drawing is marked "AI suggestion": check that the lanes match who really does the work.
> - **Use my steps**: on an SOP, draws the chart from your steps, free. One box for each step, joined by arrows; one lane for each role; one column for each phase (or for each step, when no phase is named). A step the attorney decides becomes an orange ⚖ diamond, and a step with no role goes in the lane "No role set".
> - **Update from my steps**: the same button once the chart has boxes. It draws the whole chart again, so changes you made by hand go; it asks first. Use it after you change your steps, or when the line "Your steps changed since this chart was drawn." shows.
> - **Use my stages**: on a Workflow, draws the chart from your stages, free. One lane for each role and one column for each stage.
>
> ### Add to the chart
> - **+ Lane**: adds a row for a role that has no lane yet. Type the name and press Enter.
> - **+ Stage**: adds a column for a stage the chart does not show. Type the name and press Enter.
> - **+ Box**: adds a missing step. Click it, then the cell (a lane and a stage) where the step goes, and type its words.
> - **◇ Decision**: adds a diamond the same way, where the work goes one of two ways.
> - **→ Connect**: adds an arrow to show what happens next. Click it, then the box the arrow starts from, then the box it goes to.
>
> ### Change what you clicked
> - **✎ Edit**: changes the words of the box or arrow, for example "yes" or "no" on a decision's arrow.
> - **⚖ Attorney decides**: marks the box orange with ⚖, so your team sees where the work waits for the attorney. Click it again to take the mark away.
> - **🗑 Delete**: removes the box or arrow. To remove a whole lane or stage, click the × beside its name.
>
> ### Undo
> - **↶ Undo**: takes back your last change. Use it right after a mistake.
> - **↷ Redo**: brings back the change you took back.
>
> ### Share or enlarge
> - **⤓ Download picture**: saves the chart as a PNG picture, for an email, a slide or a print.
> - **⛶ Full screen**: opens the chart over the whole window, with every button and the chat. Use it when the chart is wider than the page. Click **Exit full screen** at the top right, or press Escape, to go back.
>
> ### Under the chart
> - **Change the chart with Dela AI**: type a change and click **Send**, for example: Move "Run conflict check" to the Intake specialist lane. Best for big changes, such as a new lane with several steps moved into it. Each change uses 1 Dela AI action (none on your own AI key).
> - **↶ Undo this**: on a line in the chat, puts the chart back as it was before that change. If you changed the chart since, it asks first, because those changes go too.
> - **Chart as a list**: the chart in words, lane by lane and stage by stage. Use it to check the chart before you approve the document.
> - **Attached pictures** (on a Workflow only): add your firm's own chart from Visio or Lucidchart, if you have one. Exports show it after the chart.
>
> ### On the section's heading
> - **Hide** and **Show**: fold the section shut, and open it again. Beside the heading, a short line says how many lanes and boxes the chart has, or "(not drawn yet)".
>
> ### Without a button
> - Drag a box to another lane or stage. Drag a lane or stage name to put it in another place.
> - Double-click a box, a lane or stage name, or an arrow to change its words.
> - Click a box, then drag from the blue dot at its right to another box to connect them.

#### The goal
What changed: Shorter, with the same aim.

Old wording:

> A chart that shows how the work really moves through your firm: every role that does part of the work has a lane, every stage has a column, every box is in the right place, and the attorney's decisions are marked. You can tell it worked when "Chart as a list" reads like the workflow you would explain to a new team member.

New wording:

> Every role that does part of the work has a lane, every box is in the right place, and the attorney's decisions are marked. "Chart as a list" reads like the work you would explain to a new team member.

#### Use it to full capacity
What changed: Four bullets now: draw first and then fix; on an SOP, roles and phases ("Start a phase here"); the keys (Ctrl+Z and Ctrl+Y are new in the article); and the exports. The chat and "Attached pictures" are now under "Under the chart", and what people who cannot edit see is now under "Rules and common mistakes".

Old wording:

> - Draw first, then fix. Let Dela AI draw the chart, then drag the few boxes it put in the wrong lane. That is faster than drawing from nothing.
> - Use the chat for big changes: "Add a lane for the billing coordinator and move every invoice step into it", "Split the Engagement stage into Send and Sign". Use dragging for small ones.
> - Write your stages first. A Workflow whose stages name a role and a stage draws a better chart, by Dela AI and by **Use my stages** alike.
> - Keep your own drawing too. If your firm already has a chart from Visio or Lucidchart, open "Attached pictures", at the bottom of the section under the chat, and add it there. In exports, those pictures come after the chart.
> - The chart goes with the document through review and approval. People who can only read the document see the chart, "Chart as a list" and, under the chart, **⤓ Download picture** and **⛶ Full screen**, without the buttons that change it.

New wording:

> - Let Dela AI draw first, then drag the few boxes it put in the wrong lane.
> - On an SOP, give each step its role, and group steps with "Start a phase here" (under "More actions" on a step). "Use my steps" then draws one column for each phase.
> - Keys: click a box and press an arrow key to move it one lane or stage, or Delete to remove it. Ctrl+Z undoes and Ctrl+Y redoes (Cmd on a Mac).
> - Exports ("More options", then "Export"): "PDF" gives the chart its own page, turned sideways; "Web page" shows it as a picture; "Word" and "Markdown" show it as a table.

#### Rules and common mistakes
What changed: Shorter bullets. The sensitive data bullet changed (main change 4). The bullet about lanes with no box was taken out. The last bullet now says what others see once a chart is drawn.

Old wording:

> - Roles, never people's names. Name a lane "Paralegal", not the person who is your paralegal today.
> - Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, or logins and passwords. Dela AI refuses a message that has them and sends nothing. See [What never goes in Dela AI](help:sensitive-data).
> - Changing the chart does not change the list of stages under it, and changing the stages does not redraw the chart. To redraw from your stages, click **Use my stages** again.
> - A lane you add with "+ Lane", or ask for in the chat, stays even when it has no box yet. Only a drawing from "✦ Draw it with Dela AI" leaves out lanes with no box.
> - "✦ Draw it with Dela AI" and "Use my stages" ask before they replace a chart you already have. Removing a lane or a stage that has boxes asks too. You can undo all of them.
> - A chart holds at most 12 lanes, 20 stages, 80 boxes and 120 arrows, and a box holds at most 120 characters.
> - Undo works while the page is open. After you reload the page, an earlier version of the document, with its chart, is under **More options**, "Versions".
> - Only people who can edit the document (an Editor or the Administrator of the Library) can change the chart.

New wording:

> - Name lanes after roles, never people.
> - Never enter sensitive data in the chat or in a box: no Social Security or ITIN numbers, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Before Dela AI draws or changes the chart, it checks your message, the document and the chart, and stops if it sees sensitive data. Nothing is sent. See [What never goes in Dela AI](help:sensitive-data).
> - The chart and your steps or stages do not change each other. To draw the chart again, click "Update from my steps" on an SOP or "Use my stages" on a Workflow.
> - Replacing a chart you have, or removing a lane or stage that has boxes, asks first. You can undo all of them.
> - A chart holds at most 12 lanes, 20 stages, 80 boxes and 120 arrows. A box holds at most 120 characters.
> - Undo works while the page is open. After a reload, earlier versions are under "More options", "Versions".
> - Only an Editor or the Administrator of the Library can change the chart. Others see the section once a chart is drawn: the chart, "Chart as a list", "⤓ Download picture" and "⛶ Full screen".

#### If something goes wrong
What changed: Nine answers now (main change 5). New: "It says "Not saved yet"", ""Use my steps" says "A chart holds at most ..."" and ""The chart tools could not load""; the last answer starts with "Edit" for an approved document. "Nothing to draw" now says that an SOP needs a step and a title is not enough. Taken out: "Only a few stages fit on the screen" and "A button is grey" (the list under the picture now says what each grey button waits for).

Old wording:

> - **"✦ Draw it with Dela AI" says there is nothing to draw:** give the document a title or add a stage first.
> - **The chat says there is no chart yet:** draw one first with "✦ Draw it with Dela AI" or "Use my stages".
> - **Dela AI could not finish:** try again. A try that gives no chart uses no Dela AI actions.
> - **Only a few stages fit on the screen:** click "⛶ Full screen", or scroll the chart sideways. The lane names stay at the left while you scroll.
> - **"⤓ Download picture" says the picture could not be made:** try again. If it still fails, read the chart in words with "Chart as a list", under the chart, or export the document from "More options".
> - **You are out of Dela AI actions:** "Use my stages" and every change by hand still work, and cost nothing.
> - **A button is grey:** click a box or an arrow first ("✎ Edit", "⚖ Attorney decides" and "🗑 Delete"), or add a lane first ("+ Stage", "+ Box" and "◇ Decision"). "→ Connect" needs two boxes. When the chart is full, a message at the bottom of the screen names the limit (see above).
> - **The section has no buttons to change the chart (only "⤓ Download picture" and "⛶ Full screen"):** you can read this document but not edit it, or your plan saves fewer documents and this one is read-only ("🔒 Upgrade to edit this document").

New wording:

> - **"✦ Draw it with Dela AI" says there is nothing to draw:** on an SOP, add a step first; a title is not enough. On a Workflow, give it a title or add a stage.
> - **The chat says there is no chart yet:** draw one first, with "✦ Draw it with Dela AI" or "Use my steps" ("Use my stages" on a Workflow).
> - **Dela AI could not finish:** try again in a minute. A try that gives no chart uses no Dela AI actions.
> - **You are out of Dela AI actions:** "Use my steps", "Update from my steps", "Use my stages" and every change by hand still work, and cost nothing.
> - **It says "Not saved yet":** keep the page open and make your next change. Dela AI tries to save again.
> - **"⤓ Download picture" says the picture could not be made:** try again, or use "Chart as a list" or an export.
> - **"Use my steps" says "A chart holds at most ...":** group your steps with "Start a phase here" for fewer columns, or use fewer roles for fewer lanes, then try again.
> - **"The chart tools could not load":** reload the page.
> - **There are no buttons to change the chart:** if the document is approved and in use, click "Edit" at the top of the page to start a new draft. Otherwise you can read this document but not edit it, or it is read-only on your plan ("🔒 Upgrade to edit this document").

#### Related
What changed: "Which document type should I use" was replaced by "How an SOP page is laid out".

Old wording:

> - [The Library and the four document types](help:library-and-document-types)
> - [Which document type should I use](help:which-document-type)
> - [Export a document](help:export-a-document)
> - [Add pictures to a document safely](help:pictures-in-documents)
> - [What never goes in Dela AI (sensitive data)](help:sensitive-data)

New wording:

> - [The Library and the four document types](help:library-and-document-types)
> - [How an SOP page is laid out](help:sop-page-layout)
> - [Export a document](help:export-a-document)
> - [Add pictures to a document safely](help:pictures-in-documents)
> - [What never goes in Dela AI (sensitive data)](help:sensitive-data)

### 4b. The whole article as it is now, ready to paste
Copied from the current file, with the numbers filled in. Paste from "What this guide covers" to the end of "Related". The line in square brackets marks where the picture goes (section 7); it is not part of the text. In HelpCrunch, link the words of each [words](help:article) link to the article of that name, listed under "Related", or paste the HelpCrunch copy named in section 2, which already writes them as the article's title in bold.

Title: Draw and change a swimlane chart

Short description: On an SOP or a Workflow, Dela AI draws the swimlane chart for you, or you draw it free from your own steps. What each button does and when to use it. The chart saves with the document and shows in its exports.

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

[Put the picture here: swimlane-chart-1.png (see section 7). Caption under it: "The buttons above the swimlane chart on an SOP"]

A grey button is waiting for something:
- "✎ Edit" and "🗑 Delete" wait for a click on a box or an arrow, and "⚖ Attorney decides" for a click on a box.
- "↶ Undo" waits for a change, and "↷ Redo" for an undo.
- "+ Stage" waits for a lane, "+ Box" and "◇ Decision" for a lane and a stage, "→ Connect" for two boxes, and "⤓ Download picture" for a lane.
- While Dela AI works on the chart, every button that changes it is grey.

### Draw the chart
- **✦ Draw it with Dela AI**: Dela AI reads the document and draws the whole chart. Use it for a first chart or to start over. It uses 2 Dela AI actions (none on your own AI key). Its drawing is marked "AI suggestion": check that the lanes match who really does the work.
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
- **Change the chart with Dela AI**: type a change and click **Send**, for example: Move "Run conflict check" to the Intake specialist lane. Best for big changes, such as a new lane with several steps moved into it. Each change uses 1 Dela AI action (none on your own AI key).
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
- A chart holds at most 12 lanes, 20 stages, 80 boxes and 120 arrows. A box holds at most 120 characters.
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

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots

| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Add | docs/images/help/swimlane-chart/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/sweet-lamport-qdu7n9/docs/images/help/swimlane-chart/1.png). In the HelpCrunch copy its file name is swimlane-chart-1.png (exports/helpcrunch/images/swimlane-chart-1.png). | "Draw and change a swimlane chart" (Attorney FAQs, Dela AI: Library and documents), under "How to use it": right after step 3, above the list "A grey button is waiting for something:" and the heading "Draw the chart". | No annotation. It is Stacey's own picture of the buttons above the chart on an SOP (1112 x 378 pixels), added as she sent it, with no marks. Stacey asked for no other picture in this article. | The buttons above the swimlane chart on an SOP (the same words are the caption under the picture) |

- The picture shows the screen of 2026-12-21: the cost line "Uses 2 Dela AI actions (none on your own AI key)." from the setting ai.credits.swimlane_create, and an SOP whose chart already has boxes, so it shows "Update from my steps" with "Free" (on an SOP with no chart yet the button reads "Use my steps"). If that price or a button changes, the article's words follow the settings, but the picture does not: Stacey sends a new picture for the same file, and it is replaced in HelpCrunch too.
- This is the only picture in the article. tools/help_shots.mjs lists it as a supplied picture and never takes it again.
- In HelpCrunch, upload the file with HelpCrunch's picture button (exports/helpcrunch/HOW-TO-IMPORT.md, step 3). A pasted copy loads the picture from the released version of Dela AI's code (9ddd8384), which has it; if it still does not show, upload the file as above.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff from fcef57fb, step 130f, the version on Live before this release, to this version: docs/help/articles/attorney/swimlane-chart.md and the new docs/images/help/swimlane-chart/1.png; nothing else). The old wording is version 3 of the article (commit 1ad3085c, help wave 76).
- [x] Every button and box name matches the screen. Each name quoted here is copied from the article, and was checked against app/dela-app.js and Stacey's picture: "✦ Draw it with Dela AI", "Use my steps", "Update from my steps", "Use my stages", "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect", "✎ Edit", "⚖ Attorney decides", "🗑 Delete", "↶ Undo", "↷ Redo", "⤓ Download picture", "⛶ Full screen", "Exit full screen", "Change the chart with Dela AI", "Send", "↶ Undo this", "Chart as a list", "Attached pictures", "Hide", "Show", "Edit" (at the top of an approved document), "No role set", "AI suggestion", "Your steps changed since this chart was drawn.", "All changes saved", "Not saved yet", "A chart holds at most ...", "The chart tools could not load", "🔒 Upgrade to edit this document", "(not drawn yet)", "Start a phase here", "More actions"; the keys Ctrl+Z and Ctrl+Y (Cmd on a Mac). python3 tools/help_seed.py --check passes.
- [x] Every number comes from settings and matches config/decisions.json (ai.credits.swimlane_create 2, ai.credits.swimlane_change 1, swimlane.max_lanes 12, swimlane.max_stages 20, swimlane.max_boxes 80, swimlane.max_arrows 120, swimlane.box_chars 120; read from the site's settings on 2026-12-21 and kept in docs/help/helpcrunch/numbers.json).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py, SECTIONS: "Attorney FAQs", "Dela AI: Library and documents", between "pictures-in-documents" and "export-a-document").
- [x] Every screenshot shows the released version (Stacey's picture of 2026-12-21; see the note in section 7 on the cost line).
