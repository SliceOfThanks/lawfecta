# Step 143 release 1, the wait while Dela AI writes: agent report of 2026-12-22

Run by an agent in the Claude desktop app for Stacey, on release record 67 (commit fe33abb9; the site had moved to 971c0d6c with the switch chat_to_draft open to everyone). 12 of 14 steps passed. Steps 3 and 12 failed on faults in the check file, see "What Claude made of it" at the end.

```
DELA AI TEST REPORT
Step 143, release 1: status card and "Your SOP is ready" pop-up for "Generate SOP now"
Site: www.lawfecta.co
Account: stacey@lawfecta.com (owner), Attorney workspace
Run: Tuesday, December 22, 2026, about 10:38 PM to 10:57 PM Pacific
Browser: built-in browser in the Claude desktop app, page set to 1440 x 900

RESULT: 12 PASS, 2 FAIL (steps 3 and 12)

THE TWO TIMES
- Step 3 countdown line, word for word: "About 60 seconds left"
- Step 4 time from click to the SOP opening: about 80 seconds


STEP LINES

1. PASS. Login page opened, owner logged in.

2. PASS. Dela AI answered in about 20 seconds. "Generate SOP now" showed under the answer.

3. FAIL. The status card did not show right after the first click. Two things got in the way:
   a) First try: a pop-up said "Limit reached. You've saved 3 of 3 documents on Free. Upgrade to Plus to save more." with "Upgrade to Plus" and "Not now". Nothing was written. The owner approved clearing the three saved documents, and I archived them (see "Changes made to the account").
      Screenshot: step3-FAIL-limit-reached.jpg
   b) After the limit was cleared: the first click changed the button to "Checking what is left..." for about 15 seconds. Then a form opened under the answer titled "Quick answers before I write it" ("5 short answers will make the first draft more complete. Each one is optional."). The button went back to "Generate SOP now". No status card.
      Screenshot: step3-FAIL-quick-answers-form.jpg
   A second click on "Generate SOP now" started the writing, and from there everything in the step matched:
   - button read "Writing your SOP..." and was faded
   - new bordered box under the buttons: "Dela AI is writing your SOP" in bold, then "Reading your conversation", then a thin bar filling from the left, then "About 60 seconds left", then grey text "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready."
   - left menu, just above "Dela AI actions": small box "Writing your SOP" with "0:01 so far"

4. PASS. Countdown went 60, 45, 40, 30, 20, then "A few seconds left". Second line changed from "Reading your conversation" to "Writing the steps" to "Checking the draft against the document standard". At about 1:04 the line changed to "Taking a little longer than usual. Dela AI is still working." The page then changed by itself to the SOP "Opening and scanning the daily mail" in the Library. No pop-up in the bottom left corner. "Writing your SOP" box gone from the left menu. About 80 seconds from click to SOP.

5. PASS. "Ask Dela AI" in the left menu showed the same chat, with the message, the answer, and "Generate SOP now" under it.

6. PASS. Projects page opened and stayed open. "Writing your SOP" box stayed in the left menu and counted up (0:05, then 0:13). Same two clicks as step 3 were needed to start the writing. The countdown this time started at "About 80 seconds left".

7. PASS. Projects page did not change. White box with a dark red line on its left appeared in the bottom left corner: "Your SOP is ready" in bold, "Opening and scanning the daily mail" in grey, underlined "Open SOP", and a small "x" at the top right. "Writing your SOP" box gone. It showed within about 75 seconds of the click.

8. PASS. Talent page opened and the "Your SOP is ready" box was still in the bottom left corner.

9. PASS. Home page opened after the reload and the box was back in the bottom left corner with the same title.

10. PASS. "Open SOP" opened the SOP "Opening and scanning the daily mail" in the Library. The box was gone.

11. PASS. Home page opened. No "Your SOP is ready" box after about 9 seconds.

12. FAIL on "Find", PASS on "Do" and "Expect".
   Find: after going to https://www.lawfecta.co/dela?tab=delegate the chat from step 2 was not open. The page showed the empty start screen ("What would you like to get off your plate?"). The same thing happened one other time in this run when the link was loaded.
      Screenshot: step12-FAIL-chat-not-open.jpg
   Other way used: "Chats & pages" at the top right, then the chat "Test 143. Our receptionist opens the mail every morning..." under "Earlier chats". The chat opened with "Generate SOP now" under the answer.
   Do and Expect: writing started (again on the second click), I went to Projects, and the "Your SOP is ready" box showed after about 85 seconds. Clicking the "x" made the box disappear. The Projects page stayed open and no document opened.

13. PASS. Home page opened. No "Your SOP is ready" box after about 9 seconds.

14. PASS. Signed out from the initials button, "Sign out". The login page showed.


EVERY FAIL

- Step 3: the status card does not show on the first click of "Generate SOP now". First a plan limit pop-up blocked it. With the limit cleared, the first click runs "Checking what is left..." and opens the "Quick answers before I write it" form, and a second click is needed. This happened on all three SOPs.
- Step 12: loading https://www.lawfecta.co/dela?tab=delegate does not reopen the chat. It shows an empty Ask Dela AI page. The chat has to be reopened from "Chats & pages".


MESSAGES THAT WERE CONFUSING

- "Checking what is left..." on the button. Nothing says what is being checked or that a form is about to open. The page also scrolls down to the form by itself.
- After the "Quick answers before I write it" form opens, the button reads "Generate SOP now" again. It looks like the first click did nothing. A second "Generate SOP now" button also shows at the bottom of the "Your playbook so far" card on the right.
- "A few seconds left" was followed by "Taking a little longer than usual. Dela AI is still working." for about 20 more seconds.
- The first countdown number was not the same each time: "About 60 seconds left" on the first SOP, "About 80 seconds left" on the second.
- All three SOPs got the same title, "Opening and scanning the daily mail". The "Your SOP is ready" box and the Library list give no way to tell them apart.
- "Limit reached. You've saved 3 of 3 documents on Free." The limit only shows after the click. The yellow banner "You have reached a limit of your plan: Saved documents, 3 of 3 saved." was already on the page, but the "Generate SOP now" button looked ready to use.
- The button is "Archive", but archived documents are listed under "Recently deleted" in the Library.


ANYTHING THAT TOOK LONGER THAN 60 SECONDS

- Step 4: about 80 seconds from click to the SOP opening. The first estimate was 60 seconds.
- Step 7: the "Your SOP is ready" box showed within about 75 seconds.
- Step 12: the "Your SOP is ready" box showed after about 85 seconds.
- Not counted above: each SOP also had about 15 seconds of "Checking what is left..." before the writing could start.


OTHER NOTES

- Layout: at the built-in browser's normal narrow width the site showed its mobile layout, with the menu along the bottom and no left menu. I set the page to 1440 x 900 to get the left menu the steps describe.
- Left menu: this account shows "Home", "Projects", "Ask Dela AI", "Library", "Talent", "Meetings", "Get set up", "Community", "Members", "Profile", "Refer and earn", "Settings", "Help", "Collapse sidebar". It does not show "Notifications", "Files" or "Subscription". "Community", "Members" and "Refer and earn" are not in the test's list.
- "New chat" is an outlined button on the empty Ask Dela AI page. It is dark red only once a chat is open.
- Step 4: the Library list showed for a moment before the SOP page opened.
- The "Your SOP is ready" box covers "Help" and "Collapse sidebar" at the bottom of the left menu while it is showing.
- Library list: clicking the middle of a document card only highlighted it. Clicking the title opened it.
- "Dela AI actions" went from 59 of 99 at the start to 74 of 99 at the end. Each SOP used about 4 or 5.


CHANGES MADE TO THE ACCOUNT

- Archived, with the owner's approval, to clear the plan limit: "Closing a matter" (SOP), "Closing a matter" (Workflow), "Matter closing after final payment" (Playbook). They are under "Recently deleted (3)" in the Library. "Archive" was used, not "Delete draft". I did not test restoring them.
- "Closing a matter" (SOP) went from Version 10 to Version 11 when it was archived. The document had a notice, "Your changes from Dec 17, 2026, 5:06 PM are back in the document. They become a version when you click Save or leave the document." Those changes were saved as the new version.
- Added by the test: one chat ("Test 143...") and three draft SOPs, all titled "Opening and scanning the daily mail". The Library is at 3 of 3 saved documents again.
```

## What Claude made of it
- Step 3, part a: the owner's Attorney workspace is on Free and held 3 of 3 saved documents. The check file did not say so. It now tells the agent to stop and ask.
- Step 3, part b: the check file was written while the switch chat_to_draft (step 142) was off. It went to everyone on 2026-12-23, so the first click now opens "Quick answers before I write it" and the second click writes. Both features work together as built. The check file now says so in steps 3, 6 and 12.
- Step 12: a fresh load of the Ask Dela AI link shows the start screen, not the last chat. That is how the page has always worked. The check file now opens the chat from "Chats & pages".
- Seen working on the site: the status card, the stages, the countdown, the menu line, the pop-up on another page, after a reload, "Open SOP", the close button, sign-out.
- For a later build: the first countdown says 60 seconds and the real wait was 75 to 85; nothing shows what Dela AI is doing during "Checking what is left..." (about 15 seconds, step 142); the pop-up covers "Help" and "Collapse sidebar".
