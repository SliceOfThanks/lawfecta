# ChatGPT test: notices that open the right place, To do, and the daily summary (step 98, 2026-11-29; rerun after the fixes)

Step 98, from Stacey's notes "DELA Updates 11-28-26". Three logins, 21 steps, on a desktop-size browser window.
Rerun after the fixes of 2026-11-29 (STATUS.md, Step 98, "Fixes"): the LinkedIn card keeps its answer under the button, the same address sent again says it is already checked, a new made-up address goes to the Team, the admin area stops when the browser was just used by another member, the bell panel no longer moves while it opens, and a link to an item that is gone says so at once and keeps saying it.
What changes on the site during the test: the test freelancer sends a new LinkedIn check with a made-up address and the owner marks it done, so the freelancer ends LinkedIn verified with that made-up address. The owner turns the daily summary off in notifications and back on. Nothing is signed, paid or sent to a member.

What Claude prepared: the fixes are released. The test freelancer's LinkedIn check is verified before the test starts.

Before you paste this:
1. No password is in the prompt. You log in yourself each time ChatGPT reaches the login page (point 2). The ready copy says "I type the password myself" where this GitHub copy says TEST_PASSWORD.
2. Each time ChatGPT reaches the login page: click "Take over", log in with the account it names, hand control back and type: I'm logged in, continue.
3. Keep the browser window wide (a normal desktop window).
4. Don't use www.lawfecta.co in other tabs while it runs.
5. If the run stops before step 10, the test freelancer is left waiting for a LinkedIn check. Open the admin area, To do, click "Do it now" on that line, tick both boxes and click "Checked".

Paste everything below the line into ChatGPT in agent mode.

---

You are checking DELA on the Lawfecta site, www.lawfecta.co. Everything here is made up. Do only what the steps say. Do not sign, pay or send anything other than what a step names.

Logins (I log in for you each time):
- test freelancer: stacey+dela-freelancer@lawfecta.com, password TEST_PASSWORD
- test attorney: stacey+dela-attorney@lawfecta.com, password TEST_PASSWORD
- owner (admin area): stacey@lawfecta.com

HOW TO WORK (read this first; it saves time and credits)
1. Do only the numbered steps below, in order. Do not explore, do not open other menus, and do not look for other features.
2. When a step says "Go to", type that link into the browser's address bar and press Enter. Do not get there by clicking around. Always use the address exactly as written, with www.
3. Every button, box and link is named in quotes, exactly as the screen writes it. First scroll to the card heading the step names, then look for the item.
4. If you cannot see it after scrolling to that heading: press Ctrl+F (Cmd+F on a Mac), type the name without the quotes, press Enter, and use the highlighted match. If it is still not there, take one screenshot, write FAIL for that step with what you saw, and go on to the next step.
5. Messages after you click appear for a few seconds in a small dark box at the bottom of the screen. Read them right away. Some messages also stay on the page, under the button you clicked or at the top of the page; the step says where.
6. The admin area (https://www.lawfecta.co/dela-admin) has a menu on the left. Its first three lines are "To do", "Release Control" and "Guide".
7. To sign out of the member area: click the round button with your initials at the far right of the top bar, then "Sign out". To sign out of the admin area: click the button with the owner's name at the top right, then "Sign out".
8. The login page has a reCAPTCHA you cannot complete. Each time you reach https://www.lawfecta.co/login, stop and ask me to log in, naming the account. Wait until I say I'm logged in.
9. Never type real client information. Use only the made-up details in the steps.
10. Report one line per step: the step number, PASS or FAIL, and a few words. Add a screenshot only to FAIL lines. At the end, list every FAIL, every message that was confusing, and anything that took longer than 60 seconds. Then put the whole report in one code block so I can copy it.

Steps

TEST FREELANCER (log in once)
1. Go to: https://www.lawfecta.co/login and ask me to log in as the test freelancer.
2. Go to: https://www.lawfecta.co/dela?tab=profile
   Find: near the top of the Profile page, two tabs, "Public profile" and "Matching & verification".
   Do: click "Matching & verification".
   Find: the card titled "LinkedIn check", below the card whose heading starts "Match-ready:".
   Expect: a LinkedIn address with a green label "Verified" at its right, a box "LinkedIn profile address" and an outlined button "Send for a new check". Write the LinkedIn address you see.
3. Mistake on purpose. In the box "LinkedIn profile address", delete what is there and type: example.com/me
   Do: click "Send for a new check".
   Expect: under the button, a line that says "Paste your LinkedIn profile address. It looks like linkedin.com/in/your-name." It stays there. The label next to the address still says "Verified".
4. The same address again. In the box "LinkedIn profile address", delete what is there and type the LinkedIn address you wrote down in step 2.
   Do: click "Send for a new check".
   Expect: under the button, a line that starts "This LinkedIn address is already checked and verified. Nothing new was sent." The label still says "Verified".
5. A new address. In the box "LinkedIn profile address", delete what is there and type: https://www.linkedin.com/in/dela-fictional-test-freelancer-2
   (If the address you wrote in step 2 already ends in "freelancer-2", type https://www.linkedin.com/in/dela-fictional-test-freelancer-3 instead.)
   Do: click "Send for a new check".
   Expect: the message "Sent to the Lawfecta Team", and under the button the line "Sent to the Lawfecta Team. You get a notice when the check is done." The card now shows the new address, and the label next to it says "Waiting for the Lawfecta Team".
   Find: at the top of the same tab, the card whose heading starts "Match-ready:".
   Expect: a label at its right that says "Waiting for a check".
6. Misuse. Go to: https://www.lawfecta.co/dela-admin
   Expect: a page titled "Lawfecta Team only". No To do list, no menu on the left. It either says "You are signed in as" with the test freelancer's details, or it says "This browser last used DELA as" with the test freelancer's first name. Write which one. Do NOT click "This is my Lawfecta Team account".
7. Go to: https://www.lawfecta.co/dela?tab=home and sign out of the member area (HOW TO WORK, point 7).

OWNER
8. Go to: https://www.lawfecta.co/login and ask me to log in as the owner.
9. Go to: https://www.lawfecta.co/dela?tab=home
   Find: the bell at the top right of the page.
   Do: click the bell. Wait until the panel shows "Recent updates" (it says "Loading..." first).
   Expect: a panel titled "Notifications". Under "Recent updates" a notice titled "A freelancer LinkedIn profile is waiting for a check", with the words "Open the check" under it. If there are two with that title, use the top one (the newest).
   Do: click the notice's TITLE (the bold words), not the "Open the check" words.
   Expect: the admin area opens on the page "Verification". The address contains tab=verify and item=. One check in the card "Freelancer LinkedIn checks" has a pink outline around it, and the page has scrolled to it. It names the test freelancer and the address from step 5. Write the name.
   (If instead you see a page "Lawfecta Team only" that says "This browser last used DELA as": click "This is my Lawfecta Team account", write that you saw it, and go on.)
10. Mistake on purpose. In the outlined check, do not tick anything.
    Do: click "Checked".
    Expect: the message "Tick both: the name matches, and LinkedIn shows its verified badge." The check stays in the list.
    Do: in the same outlined check, tick "The name on LinkedIn matches" and "LinkedIn shows its verified badge", then click "Checked".
    Expect: the message "Saved and the freelancer was told". The check leaves the list.
11. Find: the menu on the left, first line "To do".
    Do: click "To do".
    Expect: the page heading "To do", a grey line that says the target is 2 working days, and a card titled "Waiting on the Team (" with a number. The test freelancer's LinkedIn check is NOT in this card.
    Write: the number in the heading, and for each line its first words (for example "License check:" or "Agency business check:") and the label on its right (for example "Waiting 3 working days, over the target").
12. Only if the "Waiting on the Team" card has at least one line: click "Do it now" on the first line.
    Expect: the page for that check opens ("Verification" or "Agencies") and that item has a pink outline. Do NOT press any button there.
    Then click "To do" in the left menu again.
    If the card has no lines, write "nothing waiting" and go on.
13. Misuse of a link. Go to: https://www.lawfecta.co/dela-admin?tab=verify&item=00000000-0000-0000-0000-000000000000
    Expect: the page "Verification" loads, and within about 10 seconds a line at the top of the page says "That item is no longer waiting. It may have been done already." The line stays there. The page does not break.
14. Go to: https://www.lawfecta.co/dela-admin?tab=todo
    Find: the card titled "Daily summary".
    Expect: either "The latest," with a date and a paragraph that starts "Last 24 hours:", or the line "No daily summary yet." Under it two tick boxes, "Show it in my notifications" and "Send it to me by email", and a button "Save my choices". Write whether each box is ticked.
15. Do: untick "Show it in my notifications" (leave "Send it to me by email" as it is). Click "Save my choices".
    Expect: a message that starts "Saved." and says how the summary arrives.
    Do: reload the page (press F5 or Cmd+R).
    Expect: "Show it in my notifications" is still unticked.
16. Put it back. Tick "Show it in my notifications" again, make "Send it to me by email" the same as you wrote in step 14, and click "Save my choices".
    Expect: a message that starts "Saved." Both boxes are as you wrote them in step 14.
17. Go to: https://www.lawfecta.co/dela?tab=notices
    Expect: the page "Notifications" with a list of notices.
    Do: find any notice with a button at its right (for example "Open the check", "Open To do" or "Open the agency check"). Click the notice's TITLE, not the button.
    Expect: the page the button names opens. Write which notice you clicked and where it went.
18. Sign out of the admin area (HOW TO WORK, point 7).

TEST ATTORNEY
19. Go to: https://www.lawfecta.co/login and ask me to log in as the test attorney.
20. Go to: https://www.lawfecta.co/dela?tab=notices
    Expect: the page "Notifications". No notice has a button "Open the check", "Open To do" or "Open the agency check".
    Do: find any notice with a button at its right. Click the notice's TITLE, not the button.
    Expect: a page of the attorney's own DELA opens (for example a gig or Projects), never the admin area. Write which notice you clicked and where it went.
21. Misuse. Go to: https://www.lawfecta.co/dela-admin?tab=todo
    Expect: the page "Lawfecta Team only". No To do list.
    Go to: https://www.lawfecta.co/dela?tab=home and sign out of the member area.

Check the results (tell me in your report)
- Did every notice you clicked open by its title, without using its button?
- Did anything in steps 9 to 17 show a member's private details to the attorney or the freelancer?
- In step 6, which line did the "Lawfecta Team only" page show?
