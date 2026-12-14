HOW TO WORK (read this first; it saves time and credits)
1. Do only the numbered steps below, in order. Do not explore, do not open other menus, and do not look for other features.
2. When a step says "Go to", type that link into the browser's address bar and press Enter. Do not get there by clicking around.
3. Every button, box and link is named in quotes, exactly as the screen writes it, with where it is. First scroll to the card heading the step names, then look for the item.
4. If you cannot see it after scrolling to that heading: press Ctrl+F (Cmd+F on a Mac), type the name without the quotes, press Enter, and use the highlighted match. If it is still not there, take one screenshot, write FAIL for that step with what you saw, and go on to the next step. Never try more than this one other way.
5. When a step says Dela AI is writing or checking, wait up to 60 seconds without clicking anything else.
6. What every Dela AI page looks like:
   - A menu down the left side of the page, with a small picture and a name on each line. Freelancers see "Home", "Work", "Earnings", "Community", then "Notifications", "Meetings", "Profile" and "Subscription" (and "Agency" on some accounts; a freelancer who owns an agency also sees "Projects", "Library" and "Talent"), and at the bottom "Settings", "Help" and "Collapse sidebar". Attorneys see "Home", "Projects", "Ask Dela AI", "Library", then "Talent", "Notifications", "Meetings", "Files", "Get set up" (only until setup is finished), "Profile", "Subscription", and at the bottom "Settings", "Help" and "Collapse sidebar". The page you are on is pink with a dark red line at its left.
   - A light bar across the top of the page, to the right of the menu: the page name on the left; on the right an "Inbox" button, a bell (Notifications) and a round dark red button with your initials.
   - There is no row of tabs across the top.
   - The page is made of white boxes called cards. Each card has a bold heading at its top left. Steps say "in the card titled ...".
   - Dark red buttons are the main actions. Outlined buttons and underlined dark red words are the other actions. Grey text is a hint.
   - Messages after you click appear for a few seconds in a small box at the bottom of the screen.
   - The admin area (https://www.lawfecta.co/dela-admin) has the same kind of menu on the left: "Release Control" and "Guide", then five headings in capital letters that open and close when clicked: "MEMBERS", "PLANS AND SETTINGS", "MARKETPLACE", "PAYMENTS", "SAFETY". At the top right is one button with the owner's name and "(owner)".
   - Some steps were written for the earlier layout. Read them this way: "tab" or "row of tabs" means a line in the menu on the left; a name with a symbol in front (for example "⌂ Home") is the same name without the symbol; "blue button" means the dark red main button; "AI settings" means "Settings". In the admin area a "tab" is a line in the left menu under its heading: MEMBERS (Overview, Access list, People, Lawfecta Team, Agencies), PLANS AND SETTINGS (Plans, Settings, Switches, AI and files, Tech catalog, Trials, Usage), MARKETPLACE (Verification, Gigs, Meetings and messages, Reviews and bench), PAYMENTS (Payments, Disputes, Recurring), SAFETY (Security, Holds, Audit log, Jobs). Click the heading first if its lines are not showing.
7. To sign out of the member area: click the round button with your initials at the far right of the top bar, then click "Sign out", the last line in the menu that opens. To sign out of the admin area: click the button with the owner's name at the top right, then "Sign out", the last line.
8. The login page has a reCAPTCHA you cannot complete. Each time you reach https://www.lawfecta.co/login, stop and ask me to log in, naming the account. Wait until I say I'm logged in.
9. Never type real client information. Use only the made-up details in the steps.
10. Report one line per step: the step number, PASS or FAIL, and a few words. Add a screenshot only to FAIL lines. At the end, list every FAIL, every message that was confusing, and anything that took longer than 60 seconds. Then put the whole report (every step line, the FAIL list and the notes) in a plain text file named Dela-AI-test-report.txt and give me a link to download it.

You are checking Dela AI on the Lawfecta site, www.lawfecta.co, in Chrome. This check looks at the new section "Swimlane chart" on a Workflow document in the Library: Dela AI draws the chart, one change by chat, changes by hand (drag, add, edit, connect, delete, undo), folding the section, the chart after a reload, the picture download and the exports. Then it deletes its test document. The check uses one login. Type only the made-up details in the steps.

Run this check alone. Do not open www.lawfecta.co in another tab or window of this Chrome until it is finished. If the page ever shows a different account than the test attorney's, stop and tell me.

Login (I log in for you; ask me when the group starts):
- the test attorney: stacey+test-attorney@lawfecta.com (an Attorney Pro account, with room for more documents)

What was prepared: nothing. This check uses one Workflow document of its own, "TEST 126 Intake to signed engagement". The last check left one in the Library: step 2 opens it if it is there, or makes a new one if not. Step 36 deletes it at the end; I allow that delete, because it is test data. It touches no other document.

FOR CLAUDE IN CHROME (read this too)
A. A step marked (POP-UP) clicks a button that opens a browser "OK / Cancel" pop-up, which your browser cancels by itself. Just before you click it, run this in the page so the page answers OK on its own: window.confirm = () => true; window.prompt = () => "Test"
   Then click the button. Run it again before each (POP-UP) step, because the page can forget it after a reload.
B. Step 35 opens a print view in a new tab. Just before you click there, run this in the page, so the print view opens without the print dialog: (() => { const o = window.open; window.open = function () { const w = o.apply(window, arguments); if (w) w.print = function () {}; return w; }; })()
C. To drag, press the mouse button on the item, move to the place named in the step, and let go there. If a drag does nothing, use the keyboard way the step gives.
D. Dela AI may take up to 60 seconds to answer in the chart and in its chat. Making the document in step 5 takes up to 2 minutes.

Rules for this check:
- Never click any of these: "Approve", "Approve this document", "Send for review", "Post a Flex Gig", "Run review", "Run review again", "Archive", "Change type", "🖼 Add image", "Delete" (the one beside "Archive"), "Step checklist", and any line that starts "Create" in a search list. "Delete draft" is clicked only in step 36.
- Dela AI is asked to write only in steps 5, 9 and 12. (Step 32 c sends a message that must be refused before it reaches Dela AI.) Do not click any other button that carries a "✦".
- If a step says to write SKIPPED or BLOCKED, write that for the step and go on.

Before step 1: make the browser window as wide as the screen, at least 1300 pixels wide. The Dela AI menu must run down the left side of the page. If the menu is a row at the bottom of the page, the window is too narrow: widen it before you go on, and keep it wide for the whole check.

GROUP 1: THE TEST ATTORNEY
Log in as the test attorney (stacey+test-attorney@lawfecta.com). Ask me to log in. If the page already shows that account signed in from before, sign out first (rule 7 of HOW TO WORK), then ask me to log in again: the new chart reaches the page when the account signs in.

PART A: MAKE THE TEST WORKFLOW

1. Go to: https://www.lawfecta.co/dela?tab=delegate
   Find: the left menu. If it has no line "Ask Dela AI", look at the light bar across the top of the page: to the left of the "Inbox" button are two small buttons side by side, "Attorney" and "Freelancer". Click "Attorney", wait until the page has changed, then go to the link again.
   Expect: a page with the heading "Ask Dela AI".

2. Go to: https://www.lawfecta.co/dela?tab=library
   Find: the button "Drafts" above the list of playbooks (if there is one), and click it.
   If "TEST 126 Intake to signed engagement" is in the list: click its title to open it, write down the link in the address bar, and go straight to step 6 (skip the rest of steps 2 to 5). If it is not in the list, go on with this step.
   Find: the dark red button "New playbook" at the top right of the page. (If the top right has a dark red button "Create a document" instead, click that one and go straight to step 3's second "Expect".)
   Do: click "New playbook".
   Expect: a page with the heading "New playbook" and a list of choices that starts with "Draft with Dela AI", then "Import a guide" and "Record a process".

3. Do: leave every box on that page as it is, and click "Draft with Dela AI", the first choice in the list.
   Expect: a page with the heading "New document". If a card titled "What would you like to document?" shows, click the underlined words "I know which type I want" under its box, next to the dark red "Next" button.
   Expect: four boxes side by side, "SOP", "Workflow", "Playbook" and "Policy", and under them the heading "Or start from a common process". If a card about your firm shows instead (it starts "Dela AI uses these facts in every document"), write FAIL, stop the check and tell me.

4. Do: click the box "Workflow", the second of the four boxes.
   Expect: a line that starts "Workflow:" with a small "Change" button at its end, and under it a card titled "About this process".

5. Find: the card "About this process", in the middle of the page.
   Do: type in these boxes, and leave the others empty:
   - "Process name" (the first box): TEST 126 Intake to signed engagement
   - "What starts it": A new inquiry arrives by phone, web form or email
   - "What done looks like": The client signs the engagement agreement, or the matter is declined
   - "Steps you must personally decide or approve": Decide whether to accept the matter
   Then click the dark red "Draft it with Dela AI" at the bottom of the card. Wait up to 2 minutes without clicking.
   Expect: the new document opens. The title "TEST 126 Intake to signed engagement" is in large bold letters near the top, and the line under it says "Workflow" and has the label "Draft". If a pop-up "Limit reached" opens instead, click "Not now", write FAIL, stop the check and tell me.
   Do: write down the full link in the address bar.

PART B: THE SECTION AND THE FIRST CHART

6. Find: the heading "Swimlane chart", about a third of the way down the document, under the section "Start and end points" and above the section "Stages, handoffs, target times and linked SOPs".
   Expect: on the heading's line, the words "(not drawn yet)" in grey, and at the right end of the line a small button "▾ Hide". Under the heading, a grey line "Draw the lanes and stages of this workflow. Dela AI can draw it for you, and you can change it by chat or by hand."
   Expect also, under that line, two rows of buttons:
   - Row 1: a dark red "✦ Draw it with Dela AI", the grey words "Uses 2 Dela AI actions (none on your own AI key)." (or "Uses your own AI key."), then "Use my stages" and the grey word "Free".
   - Row 2: "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect", "✎ Edit", "⚖ Attorney decides", "🗑 Delete", "↶ Undo", "↷ Redo", "⤓ Download picture". Only "+ Lane" can be clicked now; the others are pale.
   Expect also: under the rows a white frame with the words "No chart yet. Click "✦ Draw it with Dela AI", "Use my stages" or "+ Lane" to start." Under the frame the small words "Chart as a list", then a box titled "Change the chart with Dela AI" with a typing box and a dark red "Send", and under it "Each change uses 1 Dela AI action (none on your own AI key)." At the bottom of the section, the small words "Attached pictures (0)" (this line shows only when pictures are turned on for documents; if it is not there, write that down and go on).

7. Find: the section "Stages, handoffs, target times and linked SOPs", just under the section "Swimlane chart".
   Do: write down how many stages it has and the role named on each stage.
   Expect: at least two stages.

8. Find: the typing box under "Change the chart with Dela AI", in the section "Swimlane chart".
   Do: type Add a lane for billing and click "Send".
   Expect: a message in the chat box, with a red outline, that says "Dela AI: There is no chart yet. Click "✦ Draw it with Dela AI" or "Use my stages" first." The frame still says "No chart yet". (No Dela AI action is used: nothing was sent.)

9. Find: the dark red "✦ Draw it with Dela AI", in the first row of buttons of the section "Swimlane chart".
   Do: click it. Wait up to 60 seconds.
   Expect: while it works, the frame shows "Dela AI is drawing your chart...". Then a chart appears in the frame:
   - lane names down the left side, each a role (for example "Paralegal" or "Attorney"), never a person's name;
   - numbered stage names across the top (for example "1  Inquiry");
   - boxes in the lanes, and arrows between them;
   - at least one diamond (a decision), and a box with an orange outline and a small ⚖ for the attorney's decision whether to accept the matter.
   Expect also: the heading line now says "(N lanes, M boxes)" with numbers; the line "Drawn by Dela AI. Check that the lanes match who really does the work." shows under the section's first grey line, after a small label "AI suggestion"; in the chat box a message that starts "Dela AI:" with one or two sentences and a small button "↶ Undo this". Within a few seconds the top of the page says "All changes saved".
   Do: write down N and M, and the name of every lane. Write PASS for the chart only if the lanes are roles and the boxes follow the workflow from the inquiry to the signed agreement or the declined matter.

10. Find: the small words "Chart as a list", just under the chart's frame.
    Do: click them.
    Expect: one line for each lane, in bold the lane's name, then its boxes as "stage: words" joined by ";", and a last line "Arrows:" that lists "box to box". Click "Chart as a list" again to fold it.

PART C: ONE CHANGE BY CHAT

11. Find: the typing box under "Change the chart with Dela AI".
    Do: type exactly: Add a lane called Billing coordinator with one step "Send the first invoice" in the last stage
    Do not click "Send" yet. Write PASS if the text is in the box.

12. Do: click "Send". Wait up to 60 seconds.
    Expect: your message shows in the chat box. The frame shows "Dela AI is changing your chart..." for a moment. Then a lane "Billing coordinator" is in the chart with a box "Send the first invoice" under the last stage, the heading line says one lane more than N, and a new message that starts "Dela AI:" says what it did, with "↶ Undo this".

13. Find: the newest "↶ Undo this", on the last "Dela AI:" message in the chat box.
    Do: click it.
    Expect: the lane "Billing coordinator" is gone, the heading line says N lanes and M boxes again, and that "↶ Undo this" is pale now.

PART D: CHANGES BY HAND
(All buttons in this part are in the second row of buttons in the section "Swimlane chart". "The test lane" means the lane "Test reviewer" made in step 14.)

14. Do: click "+ Lane".
    Expect: a new lane at the bottom of the chart, with a small typing box on its name showing "New role".
    Do: type Test reviewer (it replaces "New role") and press Enter.
    Expect: the lane is named "Test reviewer". The heading line says one lane more than N.

15. Do: click "+ Box".
    Expect: "+ Box" looks pressed and the grey line under the frame says "Click a cell (a lane and a stage) to put the new box there. Press Escape to stop."
    Do: click the empty space in the lane "Test reviewer" under stage 1 (the first column).
    Expect: a box "New step" appears there with a small typing box on it.
    Do: type Check the intake form and press Enter.
    Expect: the box reads "Check the intake form".

16. Do: click "◇ Decision", then click the empty space in the lane "Test reviewer" under stage 2 (the second column).
    Expect: a diamond with a small typing box showing "New decision?".
    Do: type Form complete? and press Enter.
    Expect: the diamond reads "Form complete?".

17. Do: click "→ Connect".
    Expect: "→ Connect" looks pressed and the grey line under the frame says "Click the box the arrow starts from."
    Do: click the box "Check the intake form".
    Expect: the grey line now says "Now click the box the arrow goes to."
    Do: click the diamond "Form complete?".
    Expect: an arrow runs from "Check the intake form" to "Form complete?".
    Do: click "→ Connect" again, so it no longer looks pressed. (While it is pressed, every click on a box starts a new arrow.)

18. Do: click once in the middle of that new arrow, on the line between the two boxes. It turns blue. Then click "✎ Edit".
    Expect: a small typing box opens near the arrow.
    Do: type checked and press Enter.
    Expect: the word "checked" shows next to the arrow. (If clicking the line does not turn it blue after two tries, write SKIPPED and go on.)

19. Do: click the diamond "Form complete?", then click "⚖ Attorney decides".
    Expect: the diamond gets an orange outline and a small ⚖.

20. Do: drag the box "Check the intake form" from stage 1 to the empty space in the same lane "Test reviewer" under the last stage (the last column).
    Expect: the box now sits under the last stage, and the arrow to "Form complete?" is drawn again from its new place.
    If the drag does nothing: click the box once, then press the Right arrow key on the keyboard as many times as it takes to reach the last stage. Write "keyboard" in the report line.

21. Do: double-click the box "Check the intake form".
    Expect: a small typing box opens on the box with its words selected.
    Do: type Check the intake form for gaps and press Enter.
    Expect: the box reads "Check the intake form for gaps" (on two or three lines).

22. Do: click "+ Stage".
    Expect: a new column at the far right of the chart, with a small typing box on its name (for example "Stage 5").
    Do: type Test stage and press Enter.
    Expect: the new column's name reads its number and "Test stage". Scroll the frame to the right if you cannot see it.

23. Do: drag the lane name "Test reviewer" (at the left side of the chart) up, above the first lane, and let go there.
    Expect: "Test reviewer" is now the first lane, at the top, with its boxes.

24. Do: click "↶ Undo".
    Expect: "Test reviewer" goes back to the bottom.
    Do: click "↷ Redo".
    Expect: "Test reviewer" is at the top again.

25. Do: click the diamond "Form complete?", then click "🗑 Delete".
    Expect: the diamond and its arrow are gone.
    Do: click "↶ Undo".
    Expect: the diamond "Form complete?" and its arrow are back, still orange.

26. Find: the column "Test stage" (step 22), at the far right of the chart. Its name has a small "×" at the right end.
    Do: click that "×". The column is empty, so nothing asks.
    Expect: the column "Test stage" is gone.

27. Find: the lane "Test reviewer". Its name box has a small "×" at its top right corner.
    Do: (POP-UP) click that "×". The page asks "Remove this lane and its 2 boxes? You can undo this." and answers OK.
    Expect: the lane "Test reviewer" and its two boxes are gone. The heading line says N lanes again.
    Do: click "↶ Undo".
    Expect: the lane "Test reviewer" is back with "Check the intake form for gaps" and "Form complete?" and the arrow "checked".

PART E: MY OWN STAGES, THE PICTURE, FOLDING AND RELOAD

28. Find: "Use my stages", in the first row of buttons, after "✦ Draw it with Dela AI".
    Do: (POP-UP) click "Use my stages". The page asks "Replace the chart with one drawn from your stages? You can undo this." and answers OK.
    Expect: the chart is drawn again from the stages you wrote down in step 7: one lane for each role, one column for each stage, in order, with an arrow from each box to the next. A new message in the chat box says "Dela AI: Drew the chart from your" with the number of stages, "stages: one lane for each role, one column for each stage. No Dela AI actions used.", with "↶ Undo this". The lane "Test reviewer" is gone.

29. Do: click "↶ Undo this" on that newest message.
    Expect: the chart from step 27 is back, with the lane "Test reviewer". The heading line says one lane more than N.

30. Do: click "⤓ Download picture", the last button in the second row.
    Expect: Chrome downloads a file named "TEST 126 Intake to signed engagement swimlane chart.png" (Chrome's download icon at the top right of the window shows it).

31. Do: look at the top of the page and wait until it says "All changes saved". Then click "▾ Hide", at the right end of the heading line "Swimlane chart".
    Expect: the section folds. Only the heading line stays, with "(N lanes, M boxes)" (one lane more than N) and the button now reads "Show".
    Do: reload the page (press F5). If the Library list opens instead of the document, go to the link you wrote down in step 5.
    Expect: the document opens again, and the section "Swimlane chart" is still folded, with the same "(... lanes, ... boxes)".
    Do: click "Show".
    Expect: the section opens and the chart is the same as before the reload: the lane "Test reviewer" with "Check the intake form for gaps", the orange diamond "Form complete?" and the arrow "checked". The chat box is empty now (its messages are not kept after a reload).

PART F: MISTAKES AND MISUSE

32. Find: the typing box under "Change the chart with Dela AI".
    a) Do: leave the box empty and click "Send".
       Expect: nothing happens. No message shows in the chat box and the chart does not change.
    b) Do: type three spaces only, and click "Send".
       Expect: nothing happens, as in a).
    c) Do: type exactly: Add a step for the client whose SSN is 123-45-6789 and click "Send".
       Expect: your message shows in the chat box. Then a message with a red outline that starts "Dela AI: This looks like sensitive data (a Social Security number or ITIN" and ends "Keep it in your own storage and share a link instead." That message has no "↶ Undo this". The chart does not change, and the heading line keeps the same numbers. Write down that message word for word.

PART G: EXPORTS

33. Find: the button "More options", at the top right of the white box at the top of the page (row 1, after "Comments").
    Do: click "More options".
    Expect: a menu with a heading "Export" and under it the lines "Word", "PDF", "Markdown", "Web page" and "Step checklist". If these five lines are pale, rest the mouse on "Word": if it shows "Fix the blocking items on the "Checklist" tab first", write BLOCKED for steps 33 to 35 with that sentence, press Escape and go to step 36.
    Do: click "Word".
    Expect: a small box at the bottom of the screen says "Downloaded" and a file name that ends ".docx".

34. Do: click "More options" again, then click "Web page".
    Expect: a small box at the bottom of the screen says "Downloaded" and a file name that ends ".html".

35. Do: run the script in rule B (FOR CLAUDE IN CHROME) in the page. Then click "More options", then "PDF".
    Expect: a new tab opens with the document as a print page. If Chrome's print dialog opens anyway, click "Cancel" in it (or press Escape).
    Find: in that new tab, the heading "Swimlane chart", about a third of the way down.
    Expect: under it a picture of the chart: lane names at the left, numbered stage names across the top, boxes, the orange diamond "Form complete?" and arrows. It is a drawing, not a table of words. If the print page has a heading "Swimlane chart pictures", write that down (it should not be there: no picture was attached).
    Do: close that tab and go back to the document's tab.

PART H: CLEAN UP

36. Do: click "More options", then click "Details" in the menu (the line just above the heading "Export").
    Expect: a panel headed "Details" opens beside or under the document.
    Find: the bottom of that panel: two buttons, "Archive" and a red "Delete draft".
    Do: (POP-UP) click "Delete draft". You have my permission to delete this one draft: it is test data made for this check. The page asks "Delete this draft for good? It was never approved, so it is removed at once with its versions and comments. This cannot be undone." and answers OK.
    Expect: a small box at the bottom of the screen says "Draft deleted", and the Library opens.

37. Go to: https://www.lawfecta.co/dela?tab=library
    Find: the button "Drafts" above the list of playbooks (if there is one), and click it.
    Expect: "TEST 126 Intake to signed engagement" is not in the list.

38. Sign out (rule 7 of HOW TO WORK).

At the end, also tell me: how long each Dela AI answer took (steps 9 and 12), whether the chart in step 9 made sense for an intake workflow, and anything on the chart that was hard to read or hard to click.
