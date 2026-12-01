HOW TO WORK (read this first; it saves time and credits)
1. Do only the numbered steps below, in order. Do not explore, do not open other menus, and do not look for other features.
2. When a step says "Go to", type that link into the browser's address bar and press Enter. Do not get there by clicking around.
3. Every button, box and link is named in quotes, exactly as the screen writes it, with where it is. First scroll to the card heading the step names, then look for the item.
4. If you cannot see it after scrolling to that heading: press Ctrl+F (Cmd+F on a Mac), type the name without the quotes, press Enter, and use the highlighted match. If it is still not there, take one screenshot, write FAIL for that step with what you saw, and go on to the next step. Never try more than this one other way.
5. When a step says DELA is writing or checking, wait up to 60 seconds without clicking anything else.
6. What every DELA page looks like:
   - A menu down the left side of the page, with a small picture and a name on each line. Freelancers see "Home", "Work", "Ask DELA", "Earnings", then "Notifications", "Meetings", "Profile" and "Subscription" (and "Agency" on some accounts; a freelancer who owns an agency also sees "Projects", "Library" and "Talent"), and at the bottom "Settings", "Help" and "Collapse sidebar". Attorneys see "Home", "Projects", "Ask DELA", "Library", then "Talent", "Notifications", "Meetings", "Files", "Get set up" (only until setup is finished), "Profile", "Subscription", and at the bottom "Settings", "Help" and "Collapse sidebar". The page you are on is pink with a dark red line at its left.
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
10. Report one line per step: the step number, PASS or FAIL, and a few words. Add a screenshot only to FAIL lines. At the end, list every FAIL, every message that was confusing, and anything that took longer than 60 seconds. Then put the whole report (every step line, the FAIL list and the notes) in a plain text file named DELA-test-report.txt and give me a link to download it.

WHAT THIS TEST CHECKS
A short re-check after fixes to the claim feature. Members 710 (Test Claim Freelancer) and 711 (Test Claim Attorney) claimed their listings earlier today; each has a 7-day trial that ends on December 7, 2026. This checks that the trial now shows on their Home and Subscription pages. Passwords: ClaimTest-710-ok for 710 and ClaimTest-711-ok for 711. The full claim page (codes, short password message, the band kept on each step) is checked by an automatic browser test, so it is not repeated here.

GROUP 1. Signed out. Go to https://www.lawfecta.co/logout first.

1. Go to: https://www.lawfecta.co/claim?m=710
   Expect: a white card with the heading "Claim your Lawfecta listing" and the line "This listing has already been claimed. Sign in on the website with its email address."

GROUP 2. Log in as member 710 (Test Claim Freelancer). Ask me to log in, and tell me the password is ClaimTest-710-ok.

2. Go to: https://www.lawfecta.co/dela?tab=subscription
   Find: the card labeled "Your current plan" at the top.
   Expect: next to "✓ Current plan" a grey "Trial" badge, and no "Set by the Lawfecta Team" badge. Under the plan facts, a green box: "Your 7-day Pro trial ends on Dec 7, 2026. After that you move to the Freelancer Free plan and keep everything you made. To keep Pro, upgrade before then."
3. Sign out.

GROUP 3. Log in as member 711 (Test Claim Attorney). Ask me to log in, and tell me the password is ClaimTest-711-ok.

4. Go to: https://www.lawfecta.co/dela?tab=subscription
   Find: the card labeled "Your current plan".
   Expect: a "Trial" badge and the green box "Your 7-day Attorney Pro trial ends on Dec 7, 2026. After that you move to the Attorney Free plan and keep everything you made. To keep Attorney Pro, upgrade before then."
5. Sign out.

At the end: say whether the green box text was exactly as written, and copy any wording that differed.
