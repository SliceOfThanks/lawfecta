# Feature brief: the wait while Dela AI writes a document

Step: 143   Spec references: step 118a (the build conversation and "Generate ... now"), step 134 release 2 (SOP and Policy), step 96b (the first document of Get set up), step 109 (the left menu meter, the pattern for a box in the menu)
Status: approved to build (Stacey 2026-12-21: plan confirmed in the chat, then "go"). Release 1 released 2026-12-22 for the Lawfecta Team and the Access list (release record 67, commit fe33abb9, switch gen_progress on "Access list"). Release 2 built and prepared for release 2026-12-23 (help wave 96, check file, tests), not released: it waits for Stacey's word. Stacey 2026-12-23: "No only after release 2 do I want it to everyone", so both switches open to everyone together, after release 2 is checked. Release 2 released 2026-12-23 for the Lawfecta Team and the Access list (release record 72, commit 0861ec70, api 267, switch gen_background on "Access list").

## What Stacey reported (2026-12-21)
She clicked "Generate SOP now" on Ask Dela AI and sat on a faded "Writing your SOP..." button for over 60 seconds. Nothing said how long it would take, whether she could leave the page, or what to do next. "These are busy people and they need to be aware of the next steps."

## What was found
- The page did say "This takes about a minute", but only to a screen reader (a hidden status line). A sighted member saw the faded button and nothing else.
- The time is not fixed: Dela AI writes the draft, checks it against the document standard, and sometimes runs a second pass to fix what the check found.
- The page waits on one long request. A member who went to another Dela AI page was pulled into the Library when the draft arrived. A member who closed the tab never learned what happened.
- Dela AI did not record how long a writing takes.

## Who
Attorneys and firm staff who write a document with Dela AI, on every attorney plan. Agencies that hire use the same pages.

## What
The member always knows what Dela AI is doing, about how long is left, and whether they may leave. When the document is ready they are told wherever they are, with one click to open it.

## Where
- Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate): under the "Generate SOP now" / "Generate policy now" button of the newest answer, and in the card "Your playbook so far".
- The left menu, above the Dela AI actions meter.
- The bottom left corner of every Dela AI page (the "ready" pop-up).
- Get set up (https://www.lawfecta.co/dela?tab=start), the screen that writes the first document.
- Release 2: Notifications, and one email.

## When
It starts at the click on "Generate SOP now". It ends when the member opens the document or closes the pop-up.

## Why
A wait with no information reads as a broken page, and members leave or click again. Telling them the time and that they may go on working keeps them in Dela AI, and the "ready" pop-up brings them to the draft, which is where delegation starts.

## The two releases

### Release 1 (switch gen_progress): show the wait
- A card under the button: "Dela AI is writing your SOP", what it is doing ("Reading your conversation", "Writing the steps", "Checking the draft against the document standard"), a bar and a countdown ("About 45 seconds left").
- When it runs past the estimate: "Taking a little longer than usual. Dela AI is still working." It never sits at zero.
- "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready."
- A line in the left menu, "Writing your SOP" with the time so far. It opens the chat.
- The member may open other Dela AI pages. If they are elsewhere when the draft arrives, nothing opens over their work: a pop-up in the bottom left corner says "Your SOP is ready" with the title, "Open SOP" and an × to close. It stays until they open or close it. On the chat, the draft opens by itself as before.
- Closing or reloading the tab while Dela AI writes: the browser asks first.
- A failure while the member is elsewhere: the pop-up says "Your SOP could not be written", why, and "Open the chat".
- A click after a reload asks for the same document (the request ID is kept in the browser for that chat), so a second document is never written.
- The same countdown under the status line of the first document in Get set up.
- Browser code only, one switch. No server change.

### Release 2 (switch gen_background): leave freely. As built
- Dela AI writes in the background on the server (a job for each click, table doc_draft_jobs, migration 0707_draft_jobs). The member may reload, close the tab or leave Lawfecta.
- The page waits a few seconds for a quick answer (setting documents.draft_job.wait_seconds, 3), so what is refused at once (no firm profile, a full Library) is still answered at once. Then the last line of the card changes from "Keep this browser tab open..." to: "You can leave this page or close Lawfecta. Dela AI tells you when your SOP is ready: in the bottom left corner of the page, in Notifications, and by email if you have left." From then on the browser asks nothing when the tab is closed.
- After a reload the menu line "Writing your SOP" comes back by itself, with the time since the click, and the card comes back in its chat. Nothing is started again.
- When ready: on the chat the SOP opens by itself. Elsewhere the corner pop-up shows on whatever Dela AI page the member is on, in every tab, and at the next visit if they were away. It ends for every tab and browser when the member opens the SOP or closes it.
- One notification, "Your SOP is ready", with the title: '"<title>" is written and saved in your Library. Open it to read it and make your changes.' The email goes with it only when the member's browser gave no sign for 20 seconds (setting documents.draft_job.away_seconds), so a member still on the site gets no email.
- A failure: the notification and the pop-up read "Your SOP could not be written". A writing that has not finished after 360 seconds (setting documents.draft_job.timeout_seconds) is reported as failed: "Dela AI did not finish in time. Nothing was saved. Open the chat and click the button again."
- The countdown: the middle time of the newest 20 finished writings of all members, rounded to 5 seconds, once 3 are measured. Until then the setting documents.draft_job.estimate_seconds, 90 seconds.
- The same click again (two tabs, a reload, a second click) is the same job: one document. Step 142's quick answers travel with the job.
- With gen_background off, or when the server says "background_off", the page works as in release 1.
- One guide has one text, so gen_background must always be in the same state as gen_progress once help wave 96 (migration 0760) is on the site.
- Routes: POST /documents/draft/start, GET /documents/draft/jobs, POST /documents/draft/seen. A worker job (draft_job_check) reports a writing whose server process died.
- Not yet proven on the site: that the server keeps writing for a minute or more after it has answered the page (EdgeRuntime.waitUntil). PILOT_CHECKS 143W-3.

### The first countdown, 2026-12-23
Stacey's agent report of 2026-12-22: the first card said 60 seconds and the real waits were 75 to 85, so "Taking a little longer than usual" showed for about 20 seconds. The first guess is 90 seconds: in the browser (GEN_FIRST, release 1) and in the setting documents.draft_job.estimate_seconds (release 2). Tests: gen-wait-test.js section 14, gen-bg-test.js, draft_jobs_test.sql.

## How it could go wrong
- Two clicks, or a click after a reload: the same request ID, one document (release 1: kept in the browser per chat; release 2: one job per request on the server).
- The estimate is wrong: the countdown turns into "Taking a little longer than usual", never a false zero. The estimate is measured, not promised.
- The member is on another page when the draft arrives: nothing is opened over unsaved work; the pop-up waits.
- The plan's document limit is reached: checked before anything is written, as before; no card appears.
- The firm profile is missing: as before, the Library asks for it once.
- A screen reader: the stage is announced when it changes; the per-second countdown is not.
- Reduced motion: the spinner and the bar do not animate.
- The pop-up covers the bottom of the left menu: it has an ×, and sits above the phone's bottom bar.
- Release 2: the member's other tab also polls; the email is sent once; a notification is never sent twice; another member can never read or close someone's job; a failed notification never fails the document.
- Sensitive data: nothing new is typed or uploaded. The pop-up, the notification and the email carry only the document's title.
- Dela AI actions: counted exactly as before. Nothing new is charged.

## Help article
"While Dela AI writes your SOP" (docs/help/articles/attorney/while-dela-ai-writes-your-document.md), attorneys, all plans, switch gen_progress, screen delegate. Released as help wave 92 (migration 0708). Revised for release 2 as help wave 96 (migration 0760_help_gen_background, test supabase/tests/help_gen_background_test.sql): the writing runs in the background, a new step 6 for a member who closed the tab, the notification and the email, and "about a minute and a half" for the first countdown.

### Fix 1, 2026-12-23 (built, not released; it waits for Stacey's word)
What it corrects, each with a test that fails without the fix:
- Stacey 2026-12-23: "Yes, leave the title out of the email". The email "Your SOP is ready" says only that the SOP is written and saved, with its link. The notification inside Dela AI keeps the title.
- Stacey's agent report on release 2 (13 pass, 0 fail, 3 skipped): the card said "Keep this browser tab open..." for 6 to 10 seconds and then "You can leave this page...". With background writing on, the card now has no last line until the server has answered, then the right one.
- AI review 144: a writing reported as late is no longer written a second time while the first may still end (a wait of documents.draft_job.late_seconds, and a document already written is found first); the two switches cannot be set so that background writing reaches more people than the status card (dela_admin_set_switch answers with a plain reason); the page stops asking after documents.draft_job.poll_fails failed reads and says "We lost touch with Dela AI", and stops at once when the sign in ended; a writing that was running when gen_background was turned off still ends on the page; the plan limit notice says what to do; finished jobs are deleted after documents.draft_job.keep_days days, and a member's or firm's jobs go with them; the first countdown and the Get set up sentence come from the server's number.
- AI review 135: the reload test no longer waits a fixed 6 seconds; a second SOP from the same chat keeps the first pop-up (one pop-up for each document); the release 1 check file writes a policy.
Migrations 0765_draft_jobs_fix1, 0766_draft_jobs_cleanup_cron (Supabase only) and 0767_help_gen_fix1 (help wave 98). No migration that is on the site was changed.
Not done, and why: the Get set up countdown is not in a check file. It shows only to a member who has not finished "Get started", and the owner has. tests/pw/start-attorney-test.js checks the sentence and the first countdown against the server's number.
Follow-up check file for Stacey, to send after fix 1 is on the site: docs/tests/step-143-fix-1-leave-and-email-chatgpt-prompt.md (owner only, one login, one long test SOP, leaves Lawfecta for 3 minutes).

## Settings and switches it uses
- Switch gen_progress (release 1), off, then "Access list", then "Everyone".
- Switch gen_background (release 2), off, then "Access list", then "Everyone".
- Release 1 has no setting: the estimate is the middle one of this browser's last five writing times, and 90 seconds until one is measured (60 until 2026-12-23).
- Release 2: four settings, documents.draft_job.wait_seconds (3), timeout_seconds (360), away_seconds (20) and estimate_seconds (90), all proposed by Claude in acceleration mode and open for Stacey to change in the admin area (Settings, Library).
- Fix 1: three more settings, also proposed by Claude and open for Stacey to change: documents.draft_job.late_seconds (240: how long a writing reported as late may still end before a new click starts a new one), keep_days (30: how long a finished job is kept after it ended and was seen) and poll_fails (5: failed reads in a row before the page says "We lost touch with Dela AI").
- Fix 1: gen_background can never be set wider than gen_progress, and gen_progress never narrower than gen_background. Open gen_progress first; close gen_background first. gen_background may stay narrower.

## Questions to make it better (acceleration mode: Claude's answers, for Stacey to revise)
1. A countdown or a count-up? A countdown from the usual time, which turns into "Taking a little longer than usual" when it runs over. A count-up tells the member nothing about the end.
2. Where does the usual time come from? Release 1: this browser's own last five writings. Release 2: every member's real writings, from the server. No number is typed into the code as a promise.
3. May the member leave the chat in release 1? Yes, to any Dela AI page. Only the browser tab has to stay open, and the card says so.
4. Does the draft still open by itself? Only when the member is still on the chat. Elsewhere the pop-up waits, so nothing they are doing is replaced.
5. How long does the pop-up stay? Until "Open SOP" or the ×. A busy member may look away for a minute (Stacey 2026-12-21: bottom left corner, with a link).
6. Email when ready? Yes (Stacey 2026-12-21), only when the member has left the site.
7. "Review delegation tasks" and "Prepare gig draft" were named in the plan for the same card. Read in the code: both open a page at once and wait on nothing, so they need no card. The card is on the two real waits: the Generate button and the first document of Get set up.
8. Freelancers? They have no Ask Dela AI page (step 108). Their proposal and article drafts are short answers in place. Not part of this step.

## Success looks like
Release 1, owner account (Attorney workspace), switch on:
- Clicking "Generate SOP now" shows the card with a stage, a bar and a countdown, and the menu line.
- Opening "Projects" while it writes, then the pop-up "Your SOP is ready" in the bottom left corner; "Open SOP" opens the draft; the pop-up is gone.
- Staying on the chat: the draft opens by itself, no pop-up.
- With the switch off: the page is as before.
Browser test tests/pw/gen-wait-test.js covers these, the phone width, the failure pop-up, the reload and the keyboard.
9. Fix 1: a guard on the two switches, or a second held text for the guide? The guard. One guide has one text and one switch, so a held text cannot be shown for a second switch. The guard lives in the database, so going back to older code keeps it, and the guide already tells the member to wait for the card's last line.
10. Fix 1: when a writing ran past its time and the member clicks again, start a new writing or wait for the first? Wait for the first, for documents.draft_job.late_seconds (240 seconds), and open the document if it was written after all. A second writing would use Dela AI actions twice and could save two documents.
11. Fix 1: what does the card say before the server has answered? Nothing in its last line. Saying "Keep this browser tab open" and then "You can leave" confused Stacey's agent.
12. Fix 1: a second SOP from the same chat, replace the first pop-up or keep both? Keep both, newest on top: each is a different document.

## Change log entry, given to Stacey 2026-12-23 when both switches were opened to everyone (also at the top of docs/CHANGELOG.md)
Give this to Stacey in a code block and put it at the top of docs/CHANGELOG.md on the day she opens gen_progress and gen_background to everyone (CLAUDE.md, Stacey 2026-12-17; Stacey 2026-12-23: to everyone only after release 2). Set the date to that day.

### (date) · Version step 143 · Dela AI writes your SOP in the background and tells you when it is ready
For: attorneys (and agencies that hire). Freelancers: nothing changes.
Where: Live (www.lawfecta.co)

Summary: After you click "Generate SOP now" in a chat with Dela AI, the page used to show only a faded "Writing your SOP..." button for a minute or more, and you had to stay on it. Now a card under the button says what Dela AI is doing and about how long is left. Dela AI writes in the background, so you can open other pages, close the tab or leave Lawfecta. When the SOP is ready you are told with a small box in the bottom left corner of the page, a notification, and an email if you have left.

What is new:
- A status card under the button. On Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate), click "Generate SOP now" (or "Generate policy now") under Dela AI's newest answer. A card appears right under the button: "Dela AI is writing your SOP", what it is doing now ("Reading your conversation", "Writing the steps", "Checking the draft against the document standard"), a bar that fills, and a countdown such as "About 45 seconds left". Why it helps: you see that Dela AI is working and when to expect the draft.
- An honest countdown. The time is an estimate taken from how long Dela AI's latest writings really took, and about a minute and a half until enough are measured. If Dela AI needs longer, the line changes to "Taking a little longer than usual. Dela AI is still working." It never sits at zero.
- You can leave. After a few seconds the card says: "You can leave this page or close Lawfecta. Dela AI tells you when your SOP is ready: in the bottom left corner of the page, in Notifications, and by email if you have left." Open Projects, Talent or any other Dela AI page, reload the page, or close the browser tab. The writing goes on.
- A line in the left menu. While Dela AI writes, the left menu shows a small box "Writing your SOP" with the time so far, on every Dela AI page. Click it to go back to the chat.
- A "ready" box in the bottom left corner. If you are on another Dela AI page when the SOP is ready, nothing opens over your work. A small box appears in the bottom left corner: "Your SOP is ready", the SOP's title, and "Open SOP". Click "Open SOP" to go straight to the draft in your Library, or the × to close the box. It stays until you do one of the two, also after you reload the page and on your next visit. If you stayed on the chat, the SOP opens by itself as before.
- A notification. The bell at the top right of the page, and the Notifications page (https://www.lawfecta.co/dela?tab=notices), show "Your SOP is ready" with the SOP's title and a link to it.
- An email when you have left. If no Dela AI page of yours is open when the SOP is finished, Dela AI also sends you an email "Your SOP is ready" with a link. If you are still on the site you get the box and the notification, and no email.
- If something fails, the box and the notification say "Your SOP could not be written" and why, with "Open the chat" so you can try again. Clicking the button again asks for the same SOP, so a second one is never written. If Dela AI was only late, the card comes back and waits for it, or the SOP opens.
- If the page cannot reach Dela AI for a short time, a box says "We lost touch with Dela AI" and where to look: your Library or Notifications. Your SOP may still be written.
- Get set up (https://www.lawfecta.co/dela?tab=start): the screen that writes your first document shows a countdown under its status line. That screen still has to stay open until the document is ready.

Things to know:
- For the first few seconds after the click the card has no last line yet. Wait until it says "You can leave this page or close Lawfecta." before you close the tab.
- The email says your SOP is ready and has a link that opens it. It does not show the SOP's title.
- Each SOP has its own "ready" box. Two unopened SOPs show two boxes, the newest on top.
- The countdown is an estimate, not a promise.
- Dela AI writes one document at a time for you. A second "Generate SOP now" in another chat waits until the first is done.
- Writing an SOP uses Dela AI actions exactly as before. The card, the box, the notification and the email use none.
- If you use two workspaces, the menu line and the box show only in the workspace where you started the SOP.

Help Center: "While Dela AI writes your SOP" (https://www.lawfecta.co/dela?tab=help&article=while-dela-ai-writes-your-document)
