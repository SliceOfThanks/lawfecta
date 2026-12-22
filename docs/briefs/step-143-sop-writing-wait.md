# Feature brief: the wait while Dela AI writes a document

Step: 143   Spec references: step 118a (the build conversation and "Generate ... now"), step 134 release 2 (SOP and Policy), step 96b (the first document of Get set up), step 109 (the left menu meter, the pattern for a box in the menu)
Status: approved to build (Stacey 2026-12-21: plan confirmed in the chat, then "go"). Release 1 released 2026-12-22 for the Lawfecta Team and the Access list (release record 67, commit fe33abb9, switch gen_progress on "Access list"). Release 2 built, not released.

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

### Release 2 (switch gen_background): leave freely
- Dela AI writes in the background on the server. The member may close the tab or Lawfecta.
- The card says so: "You can leave this page."
- When ready: the corner pop-up on whatever Dela AI page they are on, also the next time they open Dela AI if they were away; a notification; and one email "Your SOP is ready" when they have left the site. A member still on the site gets no email.
- The estimate becomes the real middle time of the last writings of all members.
- A writing that never ends is reported as failed after a set time, with "Try again".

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
"While Dela AI writes your SOP" (docs/help/articles/attorney/while-dela-ai-writes-your-document.md), attorneys, all plans, switch gen_progress, screen ask. Revised with release 2.

## Settings and switches it uses
- Switch gen_progress (release 1), off, then "Access list", then "Everyone".
- Switch gen_background (release 2), off, then "Access list", then "Everyone".
- Release 1 has no setting: the estimate is the middle one of this browser's last five writing times, and "about a minute" until one is measured.
- Release 2: ai.draft_job.* settings for the short wait before "pending", the time after which a writing counts as failed, how long without a sign of the member counts as "left", and the estimate used until three writings are measured.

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

## Change log entry, held until the switch gen_progress is open to everyone
Give this to Stacey in a code block and put it at the top of docs/CHANGELOG.md on the day she opens the switch to everyone (CLAUDE.md, Stacey 2026-12-17).

### 2026-12-21 · Version step 143 release 1 · See what Dela AI is doing, and how long is left, while it writes your SOP
For: attorneys (and agencies that hire). Freelancers: nothing changes.
Where: Live (www.lawfecta.co), for the accounts on the access list until the Lawfecta Team opens it to everyone

Summary: After you click "Generate SOP now" in a chat with Dela AI, the page used to show only a faded "Writing your SOP..." button for a minute or more. Now a card under the button says what Dela AI is doing and about how long is left, and tells you that you can keep working. When the SOP is ready and you are on another page, a small box in the bottom left corner says so, with a link that opens it.

What is new:
- A status card under the button. On Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate), click "Generate SOP now" (or "Generate policy now") under Dela AI's newest answer. A card appears right under the button: "Dela AI is writing your SOP", what it is doing now ("Reading your conversation", "Writing the steps", "Checking the draft against the document standard"), a bar that fills, and a countdown such as "About 45 seconds left". You no longer have to guess whether the page is working.
- An honest countdown. The time is an estimate taken from how long your last SOPs took in this browser, and about a minute the first time. If Dela AI needs longer, the line changes to "Taking a little longer than usual. Dela AI is still working." It never sits at zero.
- You can keep working. The card says: "Keep this browser tab open. You can open other pages in Dela AI or work in other tabs: Dela AI tells you here when your SOP is ready." Open Projects, Talent or any other Dela AI page while it writes. The left menu shows a small box "Writing your SOP" with the time so far; click it to go back to the chat.
- A "ready" box in the bottom left corner. If you are on another Dela AI page when the SOP is ready, nothing opens over your work. A small box appears in the bottom left corner: "Your SOP is ready", the SOP's title, and "Open SOP". Click "Open SOP" to go straight to the draft in your Library, or the × to close the box. It stays until you do one of the two, also after you reload the page. If you stayed on the chat, the SOP opens by itself, as before.
- A warning before you close the tab. If you close or reload the browser tab while Dela AI is still writing, the browser asks first.
- If something fails while you are on another page, the corner box says "Your SOP could not be written", why, and "Open the chat" so you can try again. Clicking the button again asks for the same SOP, so a second one is never written.
- Get set up (https://www.lawfecta.co/dela?tab=start): the screen that writes your first document shows the same countdown under its status line.

Things to know:
- The browser tab has to stay open until the SOP is ready. Being able to close the tab and still be told (with a notification and an email) is the next release of this step.
- The countdown is an estimate, not a promise.
- Writing an SOP uses Dela AI actions exactly as before. Nothing new is counted.
- The corner box remembers a finished SOP only in the browser you used.

Help Center: "While Dela AI writes your SOP" (https://www.lawfecta.co/dela?tab=help&article=while-dela-ai-writes-your-document)
