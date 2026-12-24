# The "How to work" block for every ChatGPT and Claude test

Every test prompt starts with this block, word for word, right after the line. It stops the agent from searching and exploring, which uses up credits (Stacey 2026-11-05).

Rules for writing test steps:
- The name on screen is "Dela AI" (Stacey 2026-12-11, step 120). Buttons and headings read "Ask Dela AI", "Dela AI actions" and so on. A check file written before 2026-12-11 names them with the old name: fix the names before reusing it.
- Only logins that work today (Stacey 2026-12-09). Before a check file is sent, each account it names is looked up in the sessions table, counting only sign-ins from a browser (user_agent not empty): no such sign-in in the last 7 days means the account is not used, unless Stacey says in that chat that she has it. A row in the people table proves nothing; Dela AI keeps a person after the website account is gone. Use the owner account (stacey@lawfecta.com, Attorney and Freelancer workspaces) whenever it covers the test. On 2026-12-09 the accounts with a sign-in since 2026-12-02 were: stacey@lawfecta.com, hello@teamlawfecta.com, michelle@teamlawfecta.com and mich@legalstacey.com. stacey+dela-attorney@lawfecta.com, stacey+dela-freelancer@lawfecta.com and every hello+...@legalstacey.com account had none since 2026-12-01, and Stacey's website connector confirmed the same day that none of them exists on www.lawfecta.co: never name them. michelle@teamlawfecta.com (2386) and hello@teamlawfecta.com (2387) exist but are Michelle's working accounts on the Lawfecta Team: not for tests unless Stacey says so.
- LOGINS FOR TESTS, the one list (Stacey 2026-12-09). The database holds the same list: test_accounts rows whose note starts "USE FOR TESTS". Use only these:
  - stacey@lawfecta.com, the owner (Attorney and Freelancer workspaces, admin area). Use it whenever it covers the test.
  - stacey+test-attorney@lawfecta.com: test attorney, Attorney Pro (website member 2396)
  - stacey+test-freelancer@lawfecta.com: test freelancer, Freelancer Pro (2397)
  - stacey+test-freelancer2@lawfecta.com: second test freelancer, Freelancer Free (2398)
  - stacey+test-agency@lawfecta.com: test agency owner, Freelancer Business (2399); it makes its agency through Dela AI's agency steps
  The four test accounts all signed in from a browser on 2026-12-09. Members never see them in Talent or recommendations; there they see only each other and the admins, so a check that needs a gig or a freelancer uses one made by another test account. They never pay and pass Dela AI's checks automatically.
- NEVER USE IN TESTS: michelle@teamlawfecta.com and hello@teamlawfecta.com (Michelle's working accounts, unless Stacey says so); stacey+dela-attorney@lawfecta.com, stacey+dela-freelancer@lawfecta.com and every hello+...@legalstacey.com account (they do not exist); the 47 old test and sample people whose test_accounts note starts "DO NOT USE IN TESTS". A new test account goes on the list above and into test_accounts in the same step.
- One login per account per test (Stacey 2026-11-05). Group every step by login: each account logs in once, does all its steps, and signs out. When one account has to answer another (an invitation, a counter-offer, a signature), Claude prepares that earlier state on the test site before the test (and says so at the top of the prompt), so no account comes back for a second turn. A last "Check the results" group may only look, never act, and still uses each login once.
- Each step has up to four lines: "Go to" (the exact link), "Find" (the card heading, how far down the page, left or right), "Do" (the exact button or box name in quotes and what it looks like), "Expect" (what should appear).
- Name every button exactly as the screen writes it, including symbols (for example "🖼 Add image", "← Library").
- Give the direct link whenever a page has one, so the agent types it instead of clicking around.
- No phone-width checks in agent tests. Claude's browser tests cover the phone.
- No step that asks the agent to "find" or "check" something without saying where it is.
- Tests that can run at the same time get separate items to work on (named in the prompt), so the two agents never change the same thing.
- Claude in Chrome uses Stacey's own Chrome and its logins. During a Claude test, nothing else in that Chrome may use www.lawfecta.co: a page load in another tab switches the login for every tab (track B, 2026-11-05: a question went out as the owner and was lost). Best: a separate Chrome profile only for Claude tests.
- Claude in Chrome quietly cancels browser OK/Cancel pop-ups. Claude tests tell Claude to make the page answer OK by itself before a (POP-UP) step: it runs window.confirm = () => true and window.prompt = () => "Test" in the page. ChatGPT's browser handles these pop-ups itself.

---

HOW TO WORK (read this first; it saves time and credits)
1. Do only the numbered steps below, in order. Do not explore, do not open other menus, and do not look for other features.
2. When a step says "Go to", type that link into the browser's address bar and press Enter. Do not get there by clicking around.
3. Every button, box and link is named in quotes, exactly as the screen writes it, with where it is. First scroll to the card heading the step names, then look for the item.
4. If you cannot see it after scrolling to that heading: press Ctrl+F (Cmd+F on a Mac), type the name without the quotes, press Enter, and use the highlighted match. If it is still not there, take one screenshot, write FAIL for that step with what you saw, and go on to the next step. Never try more than this one other way.
5. When a step says Dela AI is writing or checking, wait up to 60 seconds without clicking anything else.
6. What every Dela AI page looks like:
   - A menu down the left side of the page, with a small picture and a name on each line. Freelancers see "Home", "Work", "Earnings", "Community", then "Meetings" and "Profile" (and "Agency" on some accounts; a freelancer who owns an agency also sees "Projects", "Library" and "Talent"), and at the bottom "Settings", "Help" and "Collapse sidebar". Attorneys see "Home", "Projects", "Ask Dela AI", "Library", then "Talent", "Meetings", "Get set up" (only until setup is finished), "Community", "Profile", and at the bottom "Settings", "Help" and "Collapse sidebar". Notifications open from the bell in the top bar, and "Subscription" is inside "Settings". The page you are on is pink with a dark red line at its left.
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

## The file is the whole prompt (Stacey 2026-11-19, a hard rule)
A check file Stacey receives is sent to the agent whole, exactly as it is. She does not copy a part of it and does not edit it. So the file holds only the prompt: no title for her, no "what it covers", no "before you paste", no line to copy below. Anything she must do herself (turn a switch on, log in when asked) is said to her in the chat message that sends the file, never inside the file. The copy in docs/tests is the same whole-file prompt with TEST_PASSWORD; notes about a check go in a separate file beside it, named "...-chatgpt-notes.md".
