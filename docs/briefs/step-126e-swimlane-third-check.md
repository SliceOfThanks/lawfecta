# Feature brief: step 126e, the swimlane chart after Stacey's third check

Step: 126e   Spec references: docs/briefs/step-126-swimlane-editor.md (the editor), step 126b and 126d (the test accounts), AI review issue 105 (four test gaps), Stacey's third check of 2026-12-14 (test attorney, code 3b87c3db, saved on release record 41)
Status: questions answered by Claude (acceleration mode). Stacey reviews the answers when the release is ready to test.

Stacey's third check passed 33 of 38 steps. Its notes found two display bugs, a picture download that shows no sign it worked, empty lanes from Dela AI, a busy message on a refused chat message, a chart that is hard to work on when it is wide, and a PDF chart too small to read. This step fixes those.

Scope (Stacey 2026-12-15): "Keep it to the fixes from my test report. Leave anything that overlaps with the Header chat or the Playbooks chat for tomorrow." Items 8 and 9 below move to tomorrow: item 8 changes the document save code the Playbooks chat is changing now, and item 9 (the four tests from AI review issue 105) is not from her report. Release order today: the Header chat, then the Promotions help fix, then this step.

## Who
Attorneys on any plan who can edit a Workflow document (Editor or Administrator of the Library), while the switch swimlane_editor reaches them (today: the Lawfecta Team and the test accounts). People who can only read the document see the same fixes to the chart, the list and the picture, without the editing tools.

## What
1. **The "Drawn by Dela AI" line shows only when Dela AI drew the chart.** Today the line "AI suggestion · Drawn by Dela AI. Check that the lanes match who really does the work." always shows, also on an empty chart and on a chart drawn by hand or from "Use my stages", because a style rule wins over the page's hide.
2. **The Outline says "Empty" only when the chart is empty.** Today the Outline (the list of sections at the left of the document) shows "Swimlane chart" with the flag "Empty" next to a chart with 16 boxes: it reads the chart's empty chat box as an empty section.
3. **"⤓ Download picture" says it worked.** After the download, the small box at the bottom of the screen says "Downloaded" and the file name, as Word and Web page do. If the picture cannot be made, it says so.
4. **Dela AI draws no empty lanes.** Dela AI is told to give a lane only to a role that does at least one step, and its first drawing loses any lane with no box. A lane you add by hand, or ask for in the chat, stays even when it is empty.
5. **A refused chat message does not flash "Dela AI is changing your chart...".** The tools lock at once. After a moment the line over the chart says "Checking your message..." (for "✦ Draw it with Dela AI": "Checking your workflow..."), because the server checks first; only after 3 seconds does it say "Dela AI is changing your chart..." (or "Dela AI is drawing your chart..."). On the live site the server refused the SSN message in 1.25 seconds, so a refused message shows only "Checking your message...", then the refusal.
6. **Room to work on a wide chart.**
   - A new button "⛶ Full screen", at the right end of the row of tools, opens the chart over the whole window, with every tool and the chat. "Exit full screen" (top right) or the Escape key brings it back.
   - The lane names stay at the left while the chart scrolls sideways, and in full screen the stage names stay at the top while it scrolls down.
   - While a box, a lane name or a stage name is dragged near the edge of the chart, the chart scrolls that way, so a box can be dragged to a stage that was out of sight.
   - The × beside a lane or stage name, and an arrow's label, are easier to click: their click area is bigger than the mark.
7. **A readable chart in the PDF.** The print view (More options, PDF) puts the chart on a page of its own, turned sideways (landscape), as wide as the page. The rest of the document stays on upright pages. The Web page export keeps the chart in the document, with a scroll bar when it is wide. Word and Markdown keep the table.
8. **Moved to tomorrow (Stacey 2026-12-15). No chart change is lost without a word.** If the switch stops reaching a person while the document is open (the Lawfecta Team turns it off, a test account is taken off the list), the server keeps the chart the document had, as before, and now its answer says so. The page then shows "Your chart changes were not saved: the swimlane chart is not turned on for your account now. The rest of the document was saved. Reload the page.", and the chart tools stop.
9. **Moved to tomorrow (Stacey 2026-12-15). The four tests from the AI review of 126d (issue 105):** sign-in with the switch off gives no editor; the reader check names the person and checks for false; a refused chart save says so (item 8); sign-in still works when the swimlane rule cannot be read.

## Where
The Library, a Workflow document, the section "Swimlane chart" (https://www.lawfecta.co/dela?tab=library, then the document). The Outline at the left of the document. More options, PDF (the print view). The Help Center article "Draw and change a swimlane chart".

## When
Every time the document is open. Full screen lasts until "Exit full screen", Escape, or leaving the document.

## Why
The third check showed the chart works, and showed where it is hard: on a 1400 pixel wide screen with the Outline and the review card open, only about two stages show at once, the lane names scroll out of sight, a box cannot be dragged to a stage out of view, and the PDF chart is too small to read. The two display bugs make the page say untrue things ("Drawn by Dela AI", "Empty"). Each fix makes the chart something an attorney can hand to a new paralegal or a freelancer.

## How it could go wrong
- **Full screen covers the site's own header or chat bubble, or leaves the page unable to scroll.** The full screen layer sits above everything and stops the page behind from scrolling; leaving full screen gives both back. Leaving the document while in full screen ends it.
- **Escape does two things.** In full screen, Escape first stops "+ Box", "◇ Decision" or "→ Connect" if one is pressed, and closes an open typing box; only a second Escape leaves full screen.
- **The keyboard is lost in full screen.** Opening it puts the keyboard on "Exit full screen"; Tab stays inside the chart; leaving puts the keyboard back on "⛶ Full screen".
- **Sticky names break the picture.** The picture and the exports are drawn from the chart itself, never from the moved names.
- **A drag scrolls forever.** The chart scrolls only while the pointer is within a short distance of its edge and a drag is going on, and stops at the chart's end.
- **The waiting moment hides real work.** Dela AI's work always shows "Dela AI is drawing your chart..." or "Dela AI is changing your chart..." after the short wait, and the tools are locked from the first moment, so nothing can be clicked twice.
- **Dropping empty lanes loses work.** Only Dela AI's first drawing ("✦ Draw it with Dela AI") is cleaned, and "↶ Undo this" brings back the chart from before. Lanes made by hand or in the chat are never dropped.
- **A landscape page breaks printing on a browser that does not know named pages.** Such a browser prints the chart upright as today.

## Help article
"Draw and change a swimlane chart" (docs/help/articles/attorney/swimlane-chart.md), Attorney, every plan, switch swimlane_editor. Revised for full screen, the lanes that stay in view, the scroll while dragging, the "Downloaded" message, empty lanes and the landscape PDF page. Shipped in help migration 0393 (help wave 52).

## Settings and switches it uses
No new business numbers. It uses the settings step 126 added (ai.credits.swimlane_create, ai.credits.swimlane_change, swimlane.max_lanes, swimlane.max_stages, swimlane.max_boxes, swimlane.max_arrows, swimlane.box_chars) and the switch swimlane_editor, which stays at "staff" (the Lawfecta Team and the test accounts) until Stacey opens it to members.

## Questions to make it better (acceleration mode: Claude's recommended answers)
1. Full screen or zoom? **Full screen now.** It gives the whole window to the chart and keeps the text at full size, so it stays readable and every click lands where it looks. Zoom (smaller text to see more) can come later if the pilot asks.
2. Should the lane names stay in view? **Yes**, at the left while the chart scrolls sideways, and the stage names at the top in full screen, where the chart scrolls down inside the window.
3. Should Dela AI's empty lanes go? **Yes, from its first drawing only.** Dela AI is told to leave out roles with no step, and any lane it still leaves empty goes. Lanes you make stay.
4. A PDF page turned sideways, or the chart split across pages? **Sideways, one page.** Splitting cuts arrows between pages. For a very wide chart, "⤓ Download picture" gives a full size picture, and the article says so.
5. Check for sensitive data in the page, or change what the busy line says? **Change what it says.** The server's check is the only check, so the page and the server never disagree about what is sensitive. The line first says "Checking your message..." and names Dela AI only after 3 seconds (the live refusal took 1.25 seconds; Dela AI's real changes took about 6 seconds).
6. What happens to chart changes after access ends? **Tomorrow (Stacey 2026-12-15).** The plan: the server keeps the older chart, as before, and says so; the page shows the message and stops the tools. It changes the document save code the Playbooks chat is changing now.
7. The three Library-wide findings (the address bar stays at the Library while a document is open, the plan's document limit shown only after "Draft it with Dela AI", and "All changes saved" next to "You have unsaved changes")? **Not in this step.** They belong to the Library and the document page, which other chats are changing now. They were sent to the Playbooks chat (step 131) and the Dela chat editing chat, to take or to give back.
8. Step 15 of the check (a box placed one stage to the right)? **Not a fault of the page.** The chart is drawn at its real size, so a click lands in the cell under it; the check's tool clicked by a scaled screenshot. The next check places the box and then checks its stage in "Chart as a list".

## Success looks like
- Local and GitHub Tests pass, with new checks that fail before the fixes: the "Drawn by Dela AI" line is not visible on an empty chart or on "Use my stages", and is visible after "✦ Draw it with Dela AI"; the Outline has no "Empty" next to a drawn chart and has it next to an empty one; "⤓ Download picture" shows "Downloaded" and the file name; Dela AI's first drawing has no empty lane; a refused message never shows the busy line; full screen opens, keeps every tool, closes with Escape and with "Exit full screen", and gives the keyboard back; lane names stay at the left after the chart scrolls; a drag near the right edge scrolls the chart; the print view has the landscape chart page.
- The Claude in Chrome check, as the test attorney (or the owner when that covers it), passes every step, including full screen and the "Downloaded" message.
