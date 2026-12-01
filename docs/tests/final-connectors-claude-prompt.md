You are running the final check of DELA's two connectors in this Claude chat, and of one admin page on www.lawfecta.co. Part 1 uses the "Lawfecta Team" connector (tools named like claim_batch_check and team_activity). Part 2 uses the "Lawfecta DELA" member connector (tools named like lawfecta_whoami). Part 3 uses the browser. Only the owner takes part. The check creates two made-up test listings on the website and takes both down again in Part 1.

If either connector's tools are not available in this chat, stop and tell me which one.

Every connector answer has a first part in plain words and may have a second part that starts "Details:". Judge each step by the plain-words part unless the step says otherwise.

Logins (I log in for you each time):
- owner (admin area): stacey@lawfecta.com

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

## Part 1: the Lawfecta Team connector (owner)

The sheet for this check (four rows: two good ones, one with no email, one repeating the first row's website):

```csv
kind,first_name,last_name,company,city,state,country,website,category,description,source_url,email
attorney,Morgan,Finalcheck,Finalcheck Estate Law,Austin,TX,US,https://morgan-finalcheck-dela.example.com,,Estate planning firm in Austin. Made-up test listing.,https://morgan-finalcheck-dela.example.com/about,morgan@morgan-finalcheck-dela.example.com
freelancer,Riley,Finalcheck,,Dallas,TX,US,https://riley-finalcheck-dela.example.com,,Litigation paralegal in Dallas. Made-up test listing.,https://riley-finalcheck-dela.example.com,riley@riley-finalcheck-dela.example.com
freelancer,Sam,Noemailfinal,,Waco,TX,US,https://sam-noemail-dela.example.com,,Bookkeeper for small firms. Made-up test listing.,https://sam-noemail-dela.example.com,
attorney,Morgan,Twice,Finalcheck Estate Law,Austin,TX,US,https://morgan-finalcheck-dela.example.com,,Same website as the first row.,https://morgan-finalcheck-dela.example.com/about,twice@morgan-finalcheck-dela.example.com
```

1. Do: call team_activity with no day.
   Expect: the first line says how many entries there are today and the time zone, followed by one line per entry, each with a time, often a member number, what happened and who. Write down the number of entries.

2. Do: call claim_batch_check with the four rows above (one object per row, the column names as keys, empty cells left out), note "Final check", request_id "final-check-1".
   Expect: the answer starts "Checked 4 rows: 2 ready, 1 with problems, 1 duplicate." and lists each row on its own line: Row 1 (attorney) Morgan Finalcheck: ready; Row 2 (freelancer) Riley Finalcheck: ready; Row 3 (freelancer) Sam Noemailfinal: invalid. Every row needs an email address.; Row 4 (attorney) Morgan Twice: duplicate, with the reason. Then "DELA is creating the 2 ready listings on the website now". Write down the batch ID.

3. Wait 2 minutes. Do: call claim_batch_status with that batch ID.
   Expect: "Batch ... is done:" with the counts (2 created, 1 with problems, 1 duplicates), then one line per row. Rows 1 and 2 say "created, website member" and a number. Rows 3 and 4 show their problems. No row shows an email address. Write down Morgan's member number as M and Riley's as R. If the status is not "done" yet, wait 1 more minute and call it once more.

4. Do: call claim_listing_fix with bd_member_id M and city "Round Rock".
   Expect: "Changed city on listing M."

5. Do: call claim_prepare_save with request_id "final-check-p1" and one listing: bd_member_id R, sections: headline "Litigation paralegal for small firms in Dallas", summary "I help small firms meet discovery deadlines. Made-up test listing.", and one service with title "Discovery responses, first draft", for_whom "Small firms with a deadline coming up", price_from_cents 4500, price_to_cents 6500, unit "hour".
   Expect: exactly "Saved 1. They show on the claim page now." and nothing about an owner approving them.

6. Do: call claim_listing_read with bd_member_id R.
   Expect: it says "prepared, showing on the claim page", then "Prepared sections:" with the line "headline: Litigation paralegal for small firms in Dallas", the summary, and "services: Discovery responses, first draft". No email or phone appears.

7. Do: call claim_links_make with bd_member_ids [M, R].
   Expect: two lines, one per member number, each with a link to the DELA claim page. Do not open or share them.

8. Do: call claim_batch_check with one row: kind "attorney", first_name "Drew", last_name "Phonefinal", company "Phonefinal Law", city "Austin", state "TX", country "US", website "https://drew-phonefinal-dela.example.com", source_url "https://drew-phonefinal-dela.example.com", email "drew@drew-phonefinal-dela.example.com", phone "512-555-0100", request_id "final-check-2".
   Expect: "Checked 1 row: 0 ready, 1 with problems, 0 duplicates." (it says "1 row", not "1 rows"), then the row's line, which includes "Columns DELA does not take: phone", then "No row was ready, so nothing was created."

9. Do: call team_activity with no day.
   Expect: more entries than in step 1, one per line. Among them, each naming the owner as who: "claim batch checked" (twice from this check), "claim batch approved", "claim listing created" for M and for R, "claim listing fixed" for M, "claim prepared saved" for R, "claim link made" for M and for R. No email address appears.

10. Do: call claim_listing_remove with bd_member_id M and reason "Made-up test listing, final check". Then the same for R.
    Expect: both say "Taken down, and remembered so they are not listed again."

11. Do: call claim_batch_check with only the first row of the sheet (Morgan Finalcheck) and request_id "final-check-3".
    Expect: "Checked 1 row: 0 ready, 0 with problems, 1 duplicate." and the row's line says this person or firm asked not to be listed. Nothing is created.

12. Do: call claim_listing_fix with bd_member_id M and city "Austin".
    Expect: an error, because M was taken down. Nothing changes.

## Part 2: the Lawfecta DELA member connector

13. Do: call lawfecta_whoami.
    Expect: your name, member number 686, the side the connection uses, the AI in use and credits left. It does not say "Freelancer tools ... come in a later DELA update".

14. Do: call get_my_profile.
    Expect: a short description of the profile on that side and what is missing, with no error.

15. Do: call list_my_threads, then list_my_meetings.
    Expect: each answers in plain words (a list, or that there is nothing yet), with no error. Do not call any tool that saves or sends anything.

## Part 3: the admin area (owner)

Log in as the owner.

16. Go to https://www.lawfecta.co/dela-admin?tab=pipeline
    Find: the first card on the page, right under the page heading.
    Expect: it is "Team activity". The "Day" box shows today's date. The table has "Time", "Member #", "What happened" and "Who". Lines include "Claim listing created", "Claim listing corrected", "Profile sections written", "Claim link made" and "Claim listing taken down (asked not to be listed)" with M's and R's numbers, and the owner's name with "Owner" under it. Every line under "What happened" starts with a capital letter.

17. Find: the "Day" box in the same card. Do: change it to January 1, 2026.
    Expect: "Nothing happened on this day." The page stays on the "Team activity" card and does not jump to another card.

18. Find: the card titled "Listing batches", further down the page.
    Expect: the line for "Final check" shows the owner's name under "Uploaded by" and "Done" as its state. The two later lines from steps 8 and 11 say "Nothing to create" (not "Waiting to be created").

19. Find: the card titled "Prepared listings", further down.
    Expect: a line for R showing "Showing since" with today's date.

20. REVIEW: at this window size, can every button in every card on this page be seen and clicked without scrolling sideways? Answer yes or no, and name any button that is cut off.

Sign out of the admin area.
