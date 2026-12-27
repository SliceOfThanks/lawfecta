# Step 143 fix 1, leave Lawfecta while Dela AI writes: agent report of 2026-12-23

Source: Stacey's agent (built-in browser, 1366 x 800), owner account, Attorney workspace, about 11:59 to 12:08 Pacific. Check file: docs/tests/step-143-fix-1-leave-and-email-chatgpt-prompt.md. Also attached to release record 73.

## Result

10 of 10 steps PASS. No FAIL.

## Step lines

1. PASS. Owner logged in by Stacey.
2. PASS. Dela AI answered in about 21 seconds. "Generate SOP now" under the answer.
3. PASS. First click: "Checking what is left..." for about 6 seconds, then the card "Quick answers before I write it". Second click: "Writing your SOP..." faded. Box: "Dela AI is writing your SOP", "Reading your conversation", "About 90 seconds left". No grey line for the first 5.8 seconds, then the grey last line with the exact expected wording. "Keep this browser tab open" never showed (checked 10 times a second). Not confirmed by eye: the thin border and the filling bar.
4. PASS. Left for https://www.wikipedia.org 1.4 seconds after the grey line appeared. Stayed 3 minutes 1 second. No question about leaving the page (the pane never shows one, see note 1).
5. PASS. Home: the box "Your SOP is ready" about 6 seconds after loading, with the title, "Open SOP" and the close button. No "Writing your SOP" in the left menu.
6. PASS. Newest notification "Your SOP is ready", 12:04 PM: "Month-end close of the office books" is written and saved in your Library. Open it to read it and make your changes.
7. PASS. "Open SOP" opened the draft "Month-end close of the office books". The box was gone. Slow to open (note 3).
8. PASS. Exactly one document about the month-end close, Draft. Needed one click on "Drafts" (note 2).
9. PASS. The chat "Test 143F." opened with no writing box and no menu box.
10. PASS. Signed out.

## From the database, read by Claude the same day

The writing started 20:02:41 UTC and ended 20:04:49 UTC, 128 seconds later, with no sign from the browser after the start: the server wrote on after the member left. One email was queued at 20:04:49: "Your SOP is ready", "Your SOP is written and saved in your Library. Open Dela AI to read it and make your changes." No title in it.

## Things noticed

1. The browser pane never shows a "Leave site?" question for any site, so step 4 cannot prove Lawfecta asks none. Worth one check in a normal browser.
2. The Library opens on "Ready to use 0" with "Nothing is approved yet."; the new SOP is under "Drafts 3". A member told the SOP is "saved in your Library" lands on a list that looks empty.
3. After "Open SOP" the Library list showed for about 5 to 10 seconds before the document opened.
4. The pop-up covers "Settings", "Help" and "Collapse sidebar"; on Notifications also the left edge of the second notification.
5. The finished chat still shows two "Generate SOP now" buttons, with nothing saying this chat already has an SOP.
6. After the SOP was saved the yellow bar reads "You have reached a limit of your plan: Saved documents, 3 of 3 saved."
7. In "Chats & pages", long chat names are cut part way through the third line with no "...".
8. The page moved about 20 pixels while the card "Add the tech tools you use for this SOP" loaded, and the first click on "Generate SOP now" missed.
9. Two drafts have the same name, "Weekly office supply check and order" (from the earlier test).

## State left behind

One new chat "Test 143F. ...", one new draft. Library at 3 of 3. Dela AI actions 83 to 89 of 99. Signed out.
