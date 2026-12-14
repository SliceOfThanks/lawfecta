You are checking Dela AI on the Lawfecta site, www.lawfecta.co. This check covers one release, step 131: the card "AI models" in the admin area. On it the owner sees which AI runs Dela AI, chooses the OpenAI model and the Claude model from lists, says which one is the main AI, and can let the secondary AI step in when the main AI fails. The check also covers mistakes (saving with nothing changed), that testing a model saves nothing, and that everything is put back as it was at the end.

Run this check alone. While it runs, nobody else uses www.lawfecta.co with the owner account, in any other tab or browser.

Login (I log in for you; ask me when the group starts):
- the owner: stacey@lawfecta.com (it has an Attorney workspace and the admin area; the whole check uses this one account)

What was prepared: nothing. For about ten minutes during this check, Dela AI answers for every member come from Claude instead of OpenAI. Steps 14 to 16 put the choices back exactly as step 1 found them. If the check stops early, tell me, so I can put them back myself.

Made-up details for this check (never type anything else): the reason "Step 131 check" and the question "Make a short checklist for opening a new matter. Use no client details."

---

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

GROUP 1: THE OWNER, ADMIN AREA, THEN ATTORNEY WORKSPACE, THEN THE ADMIN AREA AGAIN
Log in as the owner (stacey@lawfecta.com). Ask me to log in.

1. Go to: https://www.lawfecta.co/dela-admin?tab=aifiles
   Find: the page heading "AI and files". Right under it is a green or red note, and under that the first white card, titled "AI models".
   Expect: the card "AI models" starts with a line that begins with the bold words "Now running." and reads like: "Main AI: OpenAI, gpt-5.4-mini. Secondary AI: Claude, claude-opus-5-5 (off). Speech to text: gpt-transcribe." Write down this whole line, word for word. You need it again in step 16.
   Also write down: any red box inside the card "AI models", word for word (for example a line about a key that is not in Supabase secrets, or about a price). If a red box says "Lawfecta's Claude key (ANTHROPIC_API_KEY) is not in Supabase secrets", write FAIL for this step, stop the whole check here and tell me.

2. Find: in the card "AI models", from top to bottom, these names in bold with a box under each: "Main AI", "OpenAI model", "Claude model", "Speech to text model", "If the main AI fails, use the secondary", "Reason for the change". Under them are two buttons: the dark red "Save AI models" and the outlined "Refresh the list now".
   Expect: all six names and both buttons are there. Next to the box under "OpenAI model" and next to the box under "Claude model" there is an outlined button "Test this model" (two in all).

3. Find: the outlined button "Refresh the list now", near the bottom of the card "AI models".
   Do: click it. Wait up to 30 seconds.
   Expect: a small box at the bottom of the screen that reads like "OpenAI: 40 models. Claude: 12 models." (the numbers will differ). Write down the message. Then, in grey text under the two buttons, a sentence that ends with "Last refresh: Claude ...; OpenAI ...." with today's date.

4. Find: the dropdown box under "OpenAI model".
   Do: click it to open the list, read it, then press the Esc key so nothing changes.
   Expect: a list of model names that all start with "gpt-". The one chosen is the same OpenAI model as in the line you wrote down in step 1. No name in the list contains "transcribe", "whisper", "embedding", "image" or "tts". Write down the first five names.

5. Find: the dropdown box under "Claude model".
   Do: click it to open the list, read it, then press the Esc key so nothing changes.
   Expect: a list of Claude models, each written as a name and then its code in brackets, for example "Claude Opus 5.5 (claude-opus-5-5)". Write down the first five lines, and say whether any line ends with "- New" or "- No longer offered".

6. Find: the dropdown box under "Speech to text model".
   Do: click it to open the list, read it, then press the Esc key so nothing changes.
   Expect: only speech models (for example "gpt-transcribe", "whisper-1"). No Claude model is in this list.

7. Find: the button "Test this model" next to the box under "OpenAI model".
   Do: click it. Wait up to 60 seconds.
   Expect: under the box "If the main AI fails, use the secondary", a green box that starts with bold words like "OpenAI (gpt-5.4-mini-2026-03-17) answered in 1.2 seconds:" followed by one short sentence. Write down the bold words.

8. Find: the button "Test this model" next to the box under "Claude model".
   Do: click it. Wait up to 60 seconds.
   Expect: the green box now starts with bold words like "Claude (claude-opus-5-5) answered in 2.1 seconds:" followed by one short sentence. Write down the bold words. If the box is red instead, write down what it says, write FAIL, and skip to step 16.

9. Do: press F5 to load the page again, and wait for the card "AI models".
   Expect: the "Now running." line is word for word the same as in step 1. Testing a model saved nothing.

10. Find: the dark red button "Save AI models".
   Do: click it without changing anything.
   Expect: a small box at the bottom of the screen: "Nothing changed."

11. Find: the dropdown box under "Main AI" and the box under "Reason for the change".
   Do: choose "Claude" in the box under "Main AI". Type Step 131 check in the box under "Reason for the change". Click "Save AI models".
   Expect: a small box at the bottom of the screen: "Saved. Dela AI uses these choices from the next request." The "Now running." line now starts "Main AI: Claude," and continues "Secondary AI: OpenAI," with the same two models as before, and still "(off)". Write down the new line.

12. Go to: https://www.lawfecta.co/dela?tab=ask
   Find: the top bar. If it shows two small buttons "Attorney" and "Freelancer", click "Attorney" and wait 5 seconds. Then find the button "New chat" near the top of the page and click it. Then find the large message box (its grey hint reads "Type here, or press Talk and say it" or "Ask a follow-up or describe the result you need...").
   Do: type Make a short checklist for opening a new matter. Use no client details. and click the dark red button "Send". Wait up to 60 seconds. If Dela AI asks a question back instead of answering, that also counts.
   Expect: Dela AI answers in plain words within 60 seconds. There is no red error message. Write down the first ten words of the answer.

13. Go to: https://www.lawfecta.co/dela-admin?tab=aifiles
   Find: in the card "AI models", below the grey text, the small heading "Which model answered, last 7 days (Lawfecta's key)" with a table under it. Its columns are "AI", "Model", "Requests", "Failed", "Answered by the secondary".
   Expect: the table has a row whose "AI" is "Claude", with "Requests" 2 or more (the test question of step 8 and the answer of step 12). Write down every row of the table.

14. Find: the dropdown box under "If the main AI fails, use the secondary".
   Do: choose "Yes". Type Step 131 check in the box under "Reason for the change". Click "Save AI models".
   Expect: "Saved. Dela AI uses these choices from the next request." The "Now running." line now ends its second sentence with "(steps in when the main AI fails)." instead of "(off).".

15. Do: choose "No" in the box under "If the main AI fails, use the secondary". Choose "OpenAI" in the box under "Main AI". Type Step 131 check, put back in the box under "Reason for the change". Click "Save AI models". No pop-up appears.
   Expect: "Saved. Dela AI uses these choices from the next request."

16. Do: press F5 to load the page again, and wait for the card "AI models".
   Expect: the "Now running." line is word for word the same as the line you wrote down in step 1. If it is not, write FAIL, write down the line as it is now, and tell me at once.

17. Go to: https://www.lawfecta.co/dela?tab=ask
   Find: the button "New chat" near the top of the page; click it. Then the large message box.
   Do: type Make a short checklist for opening a new matter. Use no client details. and click "Send". Wait up to 60 seconds.
   Expect: Dela AI answers within 60 seconds, with no red error message. Dela AI is back on OpenAI and still works.

Sign out: click the round button with your initials at the far right of the top bar, then click "Sign out", the last line in the menu that opens.

CHECK THE RESULTS
Nothing more to open. In your report, after the step lines, add: the "Now running." line from step 1, the one from step 11 and the one from step 16; the message from step 3; the bold words from steps 7 and 8; and every row of the table from step 13.
