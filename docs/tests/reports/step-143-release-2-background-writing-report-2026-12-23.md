# Step 143 release 2, background writing: agent report of 2026-12-23

Source: Stacey's agent (Claude built-in browser, 1440 x 900), owner account, Attorney workspace, Free plan, about 8:20 to 8:33 AM Pacific. Check file: docs/tests/step-143-release-2-background-writing-chatgpt-prompt.md. Also attached to release record 72. The step lines below are the agent's, shortened only where it repeated the check file.

## Result

13 PASS, 0 FAIL, 3 SKIPPED (steps 11, 12 and 13, as step 10 instructs, because the second SOP was already finished). The run stopped once at step 3 for the "Limit reached" pop-up and went on after the Library was cleared.

## Step lines

1. PASS. Owner logged in by hand.
2. PASS. Dela AI answered in about 25 seconds. "Generate SOP now" showed under the answer.
3. PASS, after one stop. First click: "Limit reached. You've saved 3 of 3 documents on Free. Upgrade to Plus to save more." Nothing was written. After the Library was cleared: "Checking what is left...", then the card "Quick answers before I write it" within about 12 seconds. Second click: "Writing your SOP..." faded; the box "Dela AI is writing your SOP", "Reading your conversation", the bar, the countdown. Last grey line at 2 and 6 seconds: "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready." At 10 seconds: "You can leave this page or close Lawfecta. Dela AI tells you when your SOP is ready: in the bottom left corner of the page, in Notifications, and by email if you have left." Left menu: "Writing your SOP", "0:00 so far", "0:04 so far", "0:08 so far".
4. PASS, one part NOT SEEN. "Projects" stayed open. The box "Your SOP is ready" showed in the bottom left corner with the title, "Open SOP" and the close button. Not seen: the menu box counting up while on Projects (the screenshots during the wait did not come back).
5. PASS. Newest notification: "Your SOP is ready", text: "Weekly office supply check and order" is written and saved in your Library. Open it to read it and make your changes. The pop-up was there again with the same title.
6. PASS. The close button removed the box. No document opened.
7. PASS. Home: no box after about 20 seconds.
8. PASS. The link showed the empty start screen. "Chats & pages", "Earlier chats", the chat "Test 143B. ..." opened with "Generate SOP now" and no writing box.
9. PASS. At about 8 seconds the last line already read "You can leave this page or close Lawfecta...", with "About 85 seconds left". On Home the menu box read "0:12 so far".
10. PASS on the "already finished" branch. About 25 seconds after the second click the chat opened for a moment and the page went by itself to the SOP in the Library. No other writing was started.
11. SKIPPED (SOP already finished).
12. SKIPPED.
13. SKIPPED.
14. PASS. The two newest notifications are both "Your SOP is ready", both for "Weekly office supply check and order", 8:31 AM and 8:28 AM.
15. PASS. Library, "Drafts 2": exactly two documents, both "Weekly office supply check and order", both "Draft". "2 of 3 playbooks".
16. PASS. Signed out.

## Asked for

- Countdown line from step 3: "About 90 seconds left"; four seconds later "About 85 seconds left".
- Title from step 4: "Weekly office supply check and order". About 70 seconds from the second click.
- Step 10: the SOP was already finished, about 25 to 30 seconds after the second click.

## Not tested in this run

- Leaving Lawfecta for another site while Dela AI writes, and coming back (steps 11 and 12).
- "Open SOP" in the pop-up (step 13).
- A click on the faded "Writing your SOP..." button.

## Messages that were confusing

- The countdown was far off for the second SOP: "About 85 seconds left", finished about 20 seconds later.
- The time in the left menu box ran a few seconds behind.
- "Keep this browser tab open..." shows for the first 6 to 10 seconds and says the opposite of the line that replaces it. (Fixed in fix 1.)
- Both SOPs have the same title, so the notifications and Library lines can be told apart only by the time.
- A click on the menu box after the SOP had finished went to the chat and then to the SOP by itself, with no message.
- The pop-up covers "Settings", "Help" and "Collapse sidebar" and the left edge of the page behind it.
- "Checking what is left..." does not say what is checked or that a card is about to open (step 142).
- A yellow bar "You have used 79 of your 99 Dela AI actions this month." appeared partway and moved the page down.
- "Limit reached" shows only after the click, though the yellow bar about the limit was on the page before.

## Changes made to the account

- Three test drafts "Opening and scanning the daily mail" archived at the owner's request. One was approved by a stray click before it was archived. All three are under "Recently deleted".
- Two new drafts "Weekly office supply check and order". Library at 2 of 3.
- One chat "Test 143B. ...", two notifications. Dela AI actions 74 to 83 of 99.
