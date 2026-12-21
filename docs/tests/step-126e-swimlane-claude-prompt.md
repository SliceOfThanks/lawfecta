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

You are checking Dela AI on the Lawfecta site, www.lawfecta.co, in Chrome. This check looks at the fixes to the section "Swimlane chart" on a Workflow document in the Library: the "Drawn by Dela AI" line, the "Empty" label in the Outline, a chart with no empty lanes, what the chart says while Dela AI works and when a message is refused, the lane names that stay in view, bigger "×" marks, the "Downloaded" message, the new "⛶ Full screen", and the exports. It keeps its test document in the Library for the next check. The check uses one login. Type only the made-up details in the steps.

Run this check alone. Do not open www.lawfecta.co in another tab or window of this Chrome until it is finished. If the page ever shows a different account than the test attorney's, stop and tell me.

Login (I log in for you; ask me when the group starts):
- the test attorney: stacey+test-attorney@lawfecta.com (an Attorney Pro account, with room for more documents)

What was prepared: nothing. This check uses one Workflow document of its own, "TEST 126 Intake to signed engagement". Step 2 opens it if an earlier check left it in the Library, or makes a new one if not. The check never deletes it: it stays in the Library for the next check. It touches no other document.

FOR CLAUDE IN CHROME (read this too)
A. A step marked (POP-UP) clicks a button that opens a browser "OK / Cancel" pop-up, which your browser cancels by itself. Just before you click it, run this in the page so the page answers OK on its own: window.confirm = () => true; window.prompt = () => "Test"
   Then click the button. Run it again before each (POP-UP) step, because the page can forget it after a reload.
B. Step 26 opens a print view in a new tab. Just before you click there, run this in the page, so the print view opens without the print dialog: (() => { const o = window.open; window.open = function () { const w = o.apply(window, arguments); if (w) w.print = function () {}; return w; }; })()
C. "Press Escape" means one press of the Escape key on the keyboard.
D. Dela AI may take up to 60 seconds to answer in the chart and in its chat. Making the document in step 5 takes up to 2 minutes.
E. Two buttons can read "Full screen". This check uses only "⛶ Full screen" (with the ⛶ mark), at the right end of the chart's second row of buttons. Do not click the button "Full screen" in the second row at the top of the document (next to "Outline" and "Ask Dela AI").

Rules for this check:
- Never click any of these: "Approve", "Approve this document", "Send for review", "Post a Flex Gig", "Run review", "Run review again", "Archive", "Change type", "🖼 Add image", "Delete draft", "Delete" (the one beside "Archive"), "Step checklist", and any line that starts "Create" in a search list.
- Dela AI is asked to write only in steps 5, 10 and 13. (Step 12 sends a message that must be refused before it reaches Dela AI.) Do not click any other button that carries a "✦".
- If a step says to write SKIPPED or BLOCKED, write that for the step and go on.

Before step 1: make the browser window as wide as the screen, at least 1300 pixels wide. The Dela AI menu must run down the left side of the page. If the menu is a row at the bottom of the page, the window is too narrow: widen it before you go on, and keep it wide for the whole check.

GROUP 1: THE TEST ATTORNEY
Log in as the test attorney (stacey+test-attorney@lawfecta.com). Ask me to log in. If the page already shows that account signed in from before, sign out first (rule 7 of HOW TO WORK), then ask me to log in again, so the page has the newest version.

PART A: MAKE OR OPEN THE TEST WORKFLOW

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

PART B: BEFORE THE CHART

6. Find: the heading "Swimlane chart", about a third of the way down the document, under the section "Start and end points" and above the section "Stages, handoffs, target times and linked SOPs".
   If the heading's line says "(... lanes, ... boxes)" with numbers instead of "(not drawn yet)", an earlier run of this check left a chart there. Then write "chart left from an earlier run" for this step, write SKIPPED for steps 7 to 9, and go to step 10. Step 10 is then a (POP-UP) step: when you click "✦ Draw it with Dela AI", the page asks "Replace the chart with a new one from Dela AI? You can undo this." and answers OK.
   Expect: on the heading's line, the words "(not drawn yet)" in grey, and at the right end of the line a small button "▾ Hide". Under the heading, the grey line "Draw the lanes and stages of this workflow. Dela AI can draw it for you, and you can change it by chat or by hand."
   Expect also: there is NO line "Drawn by Dela AI. Check that the lanes match who really does the work." anywhere in the section (nothing has been drawn).
   Expect also, under the grey line, two rows of buttons. Row 1: a dark red "✦ Draw it with Dela AI", the grey words "Uses 2 Dela AI actions (none on your own AI key)." (or "Uses your own AI key."), then "Use my stages" and the grey word "Free". Row 2: "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect", "✎ Edit", "⚖ Attorney decides", "🗑 Delete", "↶ Undo", "↷ Redo", "⤓ Download picture", and at the far right end of the row "⛶ Full screen". Under the rows, a white frame with the words "No chart yet. Click "✦ Draw it with Dela AI", "Use my stages" or "+ Lane" to start."

7. Find: the Outline, the list of the document's sections at the left of the document, under the small heading "Outline". If it is not showing, click "Outline" in the second row at the top of the document, at the right (next to "Ask Dela AI").
   Expect: in the Outline, the line "Swimlane chart" has a small grey label "Empty" next to it. Write down every line in the Outline that has "Empty".

8. Find: "Use my stages", in the first row of buttons of the section "Swimlane chart", after "✦ Draw it with Dela AI".
   Do: click "Use my stages". (No pop-up: the chart is empty.)
   Expect: a chart appears in the frame, one lane for each role and one column for each stage of the section "Stages, handoffs, target times and linked SOPs". A message in the chat box under the chart says "Dela AI: Drew the chart from your" and the number of stages, "stages: one lane for each role, one column for each stage. No Dela AI actions used.", with a small button "↶ Undo this".
   Expect also: the line "Drawn by Dela AI. Check that the lanes match who really does the work." does NOT show (this chart was drawn from your own stages, not by Dela AI), and in the Outline the label "Empty" next to "Swimlane chart" is gone.

9. Find: "↶ Undo this" on that newest message in the chat box.
   Do: click it.
   Expect: the chart is gone. The frame says "No chart yet..." again, the heading line says "(not drawn yet)", and in the Outline "Swimlane chart" has the label "Empty" again.

PART C: Dela AI DRAWS THE CHART

10. Find: the dark red "✦ Draw it with Dela AI", in the first row of buttons of the section "Swimlane chart".
    Do: click it, and watch the frame. Wait up to 60 seconds.
    Expect: after a moment the frame shows "Checking your workflow...", and a few seconds later "Dela AI is drawing your chart..." (if Dela AI answers within 3 seconds, only the first line shows). Write down which lines you saw. Then a chart appears in the frame: lane names down the left side, each a role (for example "Paralegal" or "Attorney"), never a person's name; numbered stage names across the top (for example "1  Inquiry"); boxes in the lanes and arrows between them; at least one diamond (a decision), and a box with an orange outline and a small ⚖ for the attorney's decision whether to accept the matter.
    Expect also: the heading line says "(N lanes, M boxes)" with numbers. Under the section's first grey line, after a small label "AI suggestion", the line "Drawn by Dela AI. Check that the lanes match who really does the work." shows now. In the Outline, "Swimlane chart" has no "Empty" label. In the chat box a message starts "Dela AI:" with a small button "↶ Undo this".
    Do: write down N and M, and the name of every lane.

11. Find: the small words "Chart as a list", just under the chart's frame.
    Do: click them.
    Expect: one line for each lane: in bold the lane's name, then its boxes. Every lane has at least one box: no line says "nothing yet" (Dela AI's drawing has no empty lane). Then a last line "Arrows:".
    Do: click "Chart as a list" again to fold it.

PART D: A REFUSED MESSAGE AND ONE CHAT CHANGE

12. Find: the typing box under "Change the chart with Dela AI", under the chart.
    Do: type exactly: Add a step for the client whose SSN is 123-45-6789
    Then click "Send" and watch the frame for 5 seconds.
    Expect: your message shows in the chat box. The frame may show "Checking your message..." for a moment, but it never shows "Dela AI is changing your chart...". Then a message with a red outline that starts "Dela AI: This looks like sensitive data (a Social Security number or ITIN" and ends "Keep it in your own storage and share a link instead." That message has no "↶ Undo this". The chart does not change, and the heading line keeps N lanes and M boxes. Write down every line the frame showed.

13. Do: type exactly in the same typing box: Add a lane called Records clerk. Do not put any steps in it.
    Then click "Send". Wait up to 60 seconds.
    Expect: your message shows in the chat box. The frame shows "Checking your message..." and, if Dela AI takes more than 3 seconds, then "Dela AI is changing your chart...". Then a lane "Records clerk" is in the chart, and a new message that starts "Dela AI:" says what it did, with "↶ Undo this". The heading line says one lane more than N. The lane "Records clerk" has no box: a lane asked for in the chat stays even when it is empty. (If Dela AI put a box in it anyway, write that down; it is not a fault of the page.)

14. Find: "↶ Undo this" on that newest "Dela AI:" message.
    Do: click it.
    Expect: the lane "Records clerk" is gone, and the heading line says N lanes and M boxes again.

PART E: ROOM TO WORK ON A WIDE CHART

15. Find: the chart's frame. When the chart is wider than the frame, the frame has a scroll bar along its bottom.
    If there is no scroll bar (the whole chart fits in the frame), write "the chart fits, no scroll bar" and SKIPPED for this step.
    Do: put the mouse over the chart and scroll to the right (hold Shift and turn the mouse wheel, or drag the scroll bar to the right), about halfway.
    Expect: the lane names stay at the left side of the frame while the boxes and the stage names move to the left and slide under them. Every lane name stays readable.
    Do: scroll back to the far left.

16. Find: "+ Stage", in the second row of buttons.
    Do: click "+ Stage".
    Expect: a new column at the far right of the chart, with a small typing box on its name (for example "Stage 7"). Type Test stage and press Enter. Scroll the frame to the right if you cannot see it.
    Expect also: the line "Drawn by Dela AI. Check that the lanes match who really does the work." goes away (you have now changed the chart by hand, so it is no longer only Dela AI's drawing).
    Find: the small "×" at the right end of the name "Test stage", at the top of that column.
    Do: click that "×" once. The column is empty, so nothing asks.
    Expect: the column "Test stage" is gone after this one click. Write how many clicks it took.
    Do: scroll the frame back to the far left.

17. Find: an arrow that has a word next to it (for example "Yes" or "No" on an arrow that leaves a diamond). If no arrow has a word, write SKIPPED for this step.
    Do: click once on that word itself.
    Expect: the arrow turns blue (it is chosen). Write how many clicks it took. Then press Escape.

18. Find: "⤓ Download picture", in the second row of buttons, just before "⛶ Full screen".
    Do: click it.
    Expect: a small box at the bottom of the screen says "Downloaded TEST 126 Intake to signed engagement swimlane chart.png", and Chrome downloads that file (Chrome's download icon at the top right of the window shows it).

PART F: FULL SCREEN

19. Find: "⛶ Full screen", at the far right end of the second row of buttons of the section "Swimlane chart".
    Do: click it.
    Expect: the chart now covers the whole browser window. The website's bar at the top, the Dela AI menu on the left and the rest of the document are hidden behind it. At the top of the window: the grey line "Draw the lanes and stages of this workflow...", then the first row of buttons ("✦ Draw it with Dela AI", "Use my stages") and the second row of buttons. At the right end of the second row: a small label "All changes saved" (or "Saving..."), then "Exit full screen", at the top right of the window. The chart's frame fills most of the window, and more stages show at once than before. At the bottom: "Chart as a list" and the box "Change the chart with Dela AI".
    Do: write down how many stages you can see at once now.

20. Do: click "+ Box". Then click the empty space in the last lane (the bottom row) under stage 1 (the first column).
    Expect: a box "New step" appears there with a small typing box on it. Type Test box and press Enter.
    Expect: the box reads "Test box", in the last lane under stage 1. Within a few seconds the label beside "Exit full screen" says "All changes saved".
    Do: click "Chart as a list" (under the frame), and read the line of the last lane.
    Expect: that line has the name of stage 1, a colon and "Test box" (for example "Inquiry: Test box"). Write the line down. Click "Chart as a list" again to fold it.

21. Do: click "+ Box", then press Escape.
    Expect: "+ Box" no longer looks pressed, and the chart is still over the whole window.
    Do: double-click the name of the first lane, at the left of the chart.
    Expect: a small typing box opens on the lane's name. Press Escape.
    Expect: the typing box closes, the lane's name is unchanged, and the chart is still over the whole window.
    Do: press Escape again.
    Expect: the page is back as before: the website's bar and the Dela AI menu show again, the section "Swimlane chart" is where it was on the page, and the button at the right end of its second row reads "⛶ Full screen" again.

22. Do: click "⛶ Full screen" again. Then click "⤓ Download picture" (in the second row, just before "Exit full screen").
    Expect: a small box at the bottom of the window, over the chart, says "Downloaded TEST 126 Intake to signed engagement swimlane chart.png".
    Do: click "Exit full screen", at the top right of the window.
    Expect: the page is back as before, as in step 21.

23. Find: the box "Test box", in the last lane under stage 1.
    Do: click it once (it turns blue), then click "🗑 Delete" in the second row of buttons.
    Expect: the box "Test box" is gone. The heading line says N lanes and M boxes.
    Do: wait until the top of the page says "All changes saved".

PART G: RELOAD AND EXPORTS

24. Do: reload the page (press F5). If the Library list opens instead of the document, go to the link you wrote down in step 2 or step 5.
    Expect: the document opens again. The section "Swimlane chart" shows the same chart, and the heading line says "(N lanes, M boxes)". In the Outline, "Swimlane chart" has no "Empty" label.

25. Find: the button "More options", at the top right of the white box at the top of the page (row 1, after "Comments").
    Do: click "More options".
    Expect: a menu with a heading "Export" and under it the lines "Word", "PDF", "Markdown", "Web page" and "Step checklist". If these lines are pale, rest the mouse on "Web page": if it shows "Fix the blocking items on the "Checklist" tab first", write BLOCKED for steps 25 and 26 with that sentence, press Escape and go to step 27.
    Do: click "Web page".
    Expect: a small box at the bottom of the screen says "Downloaded" and a file name that ends ".html".

26. Do: run the script in rule B (FOR CLAUDE IN CHROME) in the page. Then click "More options", then "PDF".
    Expect: a new tab opens with the document as a print page. If Chrome's print dialog opens anyway, click "Cancel" in it (or press Escape).
    Find: in that new tab, the heading "Swimlane chart".
    Expect: under it a picture of the chart: lane names at the left, numbered stage names across the top, boxes and arrows. It is a drawing, not a table of words. (On paper this heading and chart get a page of their own, turned sideways; this check does not print.)
    Do: close that tab and go back to the document's tab.

PART H: FINISH

27. The test document stays in the Library for the next check. Do not click "Delete draft" or "Archive".
    Go to: https://www.lawfecta.co/dela?tab=library
    Find: the button "Drafts" above the list of playbooks (if there is one), and click it.
    Expect: "TEST 126 Intake to signed engagement" is in the list.

28. Sign out (rule 7 of HOW TO WORK).

At the end, also tell me: how long each Dela AI answer took (steps 10 and 13) and which lines the frame showed while it worked; whether the chart in step 10 made sense for an intake workflow; how many stages you could see before and in full screen; and anything on the chart that was still hard to read or hard to click.
