You are checking a new part of the Lawfecta Team connector in Claude and one card in the DELA admin area on www.lawfecta.co. The Lawfecta Team can now upload a sheet of claim listings through the connector, and DELA creates the good rows on the website at once. The team can then correct a listing, write its profile sections, make its claim link and take it down. A new "Team activity" card shows what happened each day. Only the owner takes part. The check creates two made-up test listings and takes both down again at the end.

Part 1 uses the "Lawfecta Team" connector in this Claude chat (its tools start with names like claim_batch_check and team_activity). Part 2 uses the browser. If the Lawfecta Team connector's tools are not available in this chat, stop and tell me.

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

The sheet for this check. It has four rows: two good ones, one with no email address, and one that repeats the first row's website.

```csv
kind,first_name,last_name,company,city,state,country,website,category,description,source_url,email
attorney,Avery,Testcheck,Testcheck Family Law,Austin,TX,US,https://avery-testcheck-82d.example.com,,Family law firm in Austin. Made-up test listing.,https://avery-testcheck-82d.example.com/about,avery@avery-testcheck-82d.example.com
freelancer,Blair,Testcheck,,Dallas,TX,US,https://blair-testcheck-82d.example.com,,Litigation paralegal in Dallas. Made-up test listing.,https://blair-testcheck-82d.example.com,blair@blair-testcheck-82d.example.com
freelancer,Casey,Noemail,,Waco,TX,US,https://casey-noemail-82d.example.com,,Bookkeeper for small firms. Made-up test listing.,https://casey-noemail-82d.example.com,
attorney,Avery,Again,Testcheck Family Law,Austin,TX,US,https://avery-testcheck-82d.example.com,,Same website as the first row.,https://avery-testcheck-82d.example.com/about,again@avery-testcheck-82d.example.com
```

1. Do: call the tool team_activity with no day.
   Expect: an answer that says how many things happened today and the time zone. Write the number down (it may be 0).

2. Do: call the tool claim_batch_check with the four rows of the sheet above (one object per row, the column names as keys, empty cells left out), note "Check 82d", and request_id "check-82d-1".
   Expect: the answer starts "Checked 4 rows: 2 ready, 1 with problems, 1 duplicates." and then says "DELA is creating the 2 ready listings on the website now, a few at a time." Write down the batch ID it gives.

3. Do: call claim_batch_check again with exactly the same rows and the same request_id "check-82d-1".
   Expect: the same batch ID as step 2, and nothing new is created.

4. Wait 2 minutes. Do: call claim_batch_status with the batch ID from step 2.
   Expect: the status is "done". Row 1 (Avery Testcheck) and row 2 (Blair Testcheck) are "created", each with a website member number. Row 3 (Casey Noemail) has the problem "Every row needs an email address." Row 4 (Avery Again) is a duplicate. No row shows an email address. Write down the member numbers: Avery is A, Blair is B. If the status is not "done" yet, wait 1 more minute and call it once more.

5. Do: call claim_listing_fix with bd_member_id A and city "Round Rock".
   Expect: "Changed city on listing A." (with A's number).

6. Do: call claim_listing_fix with bd_member_id B and description "Write to blair@blair-testcheck-82d.example.com for help."
   Expect: an error that says the description holds contact details. Nothing changed.

7. Do: call claim_prepare_save with request_id "check-82d-p1" and one listing: bd_member_id B, sections: headline "Litigation paralegal for small firms in Dallas", summary "I help small firms meet discovery deadlines. Made-up test listing.", and one service with title "Discovery responses, first draft", for_whom "Small firms with a deadline coming up", price_from_cents 4500, price_to_cents 6500, unit "hour".
   Expect: "Saved 1. They show on the claim page now."

8. Do: call claim_listing_read with bd_member_id B.
   Expect: the prepared sections include the headline "Litigation paralegal for small firms in Dallas", with a status that shows it is approved. No email address or phone number appears.

9. Do: call claim_links_make with bd_member_ids [A, B].
   Expect: two lines, one for each member number, each with a link to the DELA claim page. Do not open the links and do not share them.

10. Do: call claim_batch_check with one row: kind "attorney", first_name "Drew", last_name "Phonecheck", company "Phonecheck Law", city "Austin", state "TX", country "US", website "https://drew-phonecheck-82d.example.com", source_url "https://drew-phonecheck-82d.example.com", email "drew@drew-phonecheck-82d.example.com", phone "512-555-0100", and request_id "check-82d-2".
    Expect: "Checked 1 rows: 0 ready, 1 with problems" and the row's problem says "Columns DELA does not take: phone". Nothing is created.

11. Do: call team_activity with no day.
    Expect: more entries than the number from step 1. Among them, each with "who" as the owner's name: claim_batch_checked (twice), claim_batch_approved, claim_listing_created for A and for B (with their member numbers), claim_listing_fixed for A, claim_prepared_saved (naming B), and claim_link_made for A and for B. No email address appears anywhere.

12. Do: call claim_listing_remove with bd_member_id A and reason "Made-up test listing, check 82d". Then call it again with bd_member_id B and the same reason.
    Expect: both answers say "Taken down, and remembered so they are not listed again."

13. Do: call claim_batch_check with only the first row of the sheet above (Avery Testcheck) and request_id "check-82d-3".
    Expect: the row is a duplicate with a problem that says this person or firm asked not to be listed. Nothing is created.

## Part 2: the admin area (owner)

Log in as the owner.

14. Go to https://www.lawfecta.co/dela-admin?tab=pipeline
    Find: the card titled "Team activity", near the top of the page.
    Expect: the "Day" box shows today's date. A table has the columns "Time", "Member #", "What happened" and "Who". Lines include "Claim listing created", "Claim listing corrected", "Profile sections written", "Claim link made" and "Claim listing taken down (asked not to be listed)", with A's and B's numbers in "Member #", and the owner's name under "Who" with "Owner" under the name.

15. Find: the "Day" box in the same card. Do: change it to January 1, 2026.
    Expect: "Nothing happened on this day."

16. Find: the card titled "Listing batches", below "Team activity".
    Expect: the first line of the table has the owner's name under "Uploaded by". The lines from this check show "Done" (the batch from step 2) and "Waiting to be created" (the batches from steps 10 and 13, which had no ready rows), with their counts under "Rows".

17. Find: the card titled "Prepared listings", further down the page.
    Expect: a line for member B showing "Showing since" and today's date. REVIEW: is it clear from this card that sections show on the claim page at once? Answer in one sentence.

18. REVIEW: on this page at the normal window size, can every button in every card be seen and clicked without scrolling sideways? Answer yes or no, and name any button that is cut off.

Sign out of the admin area.
