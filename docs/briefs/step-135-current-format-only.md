# Feature brief: step 135, a new document is always saved in the current format

Step: 135   Spec references: docs/briefs/step-2d-document-standard.md (the current format), step 80c (moving an older document), step 119h (the document picker in "Related documents and links"), Stacey's words in the chat of 2026-12-17
Status: questions answered by Claude (acceleration mode). Stacey reviews the answers when the release is ready to test.

Stacey 2026-12-17: "i am more concerned the old layout isnt ever used to generate sops/checklists etc. what is th eplan to ensure this doesnt happen?" The plan had five parts. Her choice: "parts 1 and 3 - the other can go into 2027 evaluation roadmao". This step builds part 1 and part 3. Parts 2, 4a, 4b and 5 are in docs/ROADMAP.md under "2027 evaluation: one document screen".

## Who
Everyone who can add a document to a Library (the roles Editor and Administrator), on every plan, on the attorney side and in an agency's Library. Members see one change: a draft made from the document picker now opens in the screen with "Outline", the document and "Ask Dela AI".

## What
1. **Part 1, the open way is closed.** In a document, the card "Related documents and links" has "+ Add", then "A document from your Library". Typing a title that is not in the Library offers `Create "..." as a new draft`. The same search box opens under "Start and end points" when a document starts after "Another document is finished". That option saved the new draft in Dela AI's older format, so it opened on the older page, with no "Outline" and no "Ask Dela AI". It now saves the draft as an SOP in the current format, like "New document" does.
2. **Part 3, a lock where documents are saved.** The database refuses to save a new document, or a new version of a document, that is not in the current format. The three database functions that write a version (dela_pb_create, dela_pb_save and dela_doc_convert_done) each check it, and every other way to save goes through one of them. So a later build, from any chat, cannot save an older-format document by mistake: the save is refused and that build's tests fail, because the test database runs with the lock on (tools/dbtest.sh turns it on for every API test and browser test).
3. **The lock has its own switch, "current_format_lock".** It is created off, so the database change alone changes nothing. It is turned to "Everyone" as the last step of the release. Before going back to a version from before step 135, it is turned off again (see "How it could go wrong").
4. **No Dela AI action for a refused save.** The older "fill in my answers" path asks the database first and stops before Dela AI runs when its save would be refused. The create route reads its switch before Dela AI runs too, so a failed read spends nothing.

Done looks like: no way on the site makes a document in the older format, and the database holds that line by itself.

## Where
- The document page in the Library (https://www.lawfecta.co/dela?tab=library, then a document): the card "Related documents and links" near the bottom, and "Start and end points".
- The server route POST /playbooks/create (function pbCreate) and POST /playbooks/fill (function pbFill) in supabase/functions/api/app.ts.
- The database functions dela_pb_create, dela_pb_save and dela_doc_convert_done (migration 0680_current_format_lock.sql), with the new helper dela_doc_older_refused and the new switch current_format_lock.
- No screen, style or widget file changes. No email or notice.

## When
Every time a document or a version is saved. Part 1 (the create route writes the current format) follows the switch document_standard, which is on "Everyone" on the site. Part 3 (the lock) needs both switches on for the person: current_format_lock and document_standard. With document_standard off for a person (only in tests today) the older way still saves.

## Why
Stacey's test attorney opened a document in an older layout and could not tell which documents follow the new screen. Checking the site showed every document's current version is in the current format, and one way was still open that made a new older-format document. A member who hits it gets a document that looks like a different product and has no chat. The lock makes the rule hold without anyone having to remember it.

## How it could go wrong
- **Two clicks on the create option.** The request ID makes the second click return the same document ("duplicate"), as before. The duplicate answer comes before the lock, so a repeat is never refused.
- **The Library is full.** The plan's limit of saved documents still applies: nothing is created and the limit message shows, as before (checked by the browser test).
- **Sensitive data in the title or description.** The check for sensitive data runs before anything is saved, as before.
- **A description is sent with the request (the older "New playbook" form, reachable only with the switch off, or a crafted request).** Dela AI drafts as before, the draft is moved to the current format before it is saved, and it costs the same number of Dela AI actions.
- **An older-format document that already exists.** There are 8, all test documents from November 4 to 9. Their saved versions stay as they are and still open to read. A new version in the older format is refused. "Move to the current format" writes the current format, so it still works. Restoring an older version of a document that is now in the current format still works: the server moves the older words to the current format as it restores them (step 80c), and the API test proves it with the lock on. Restoring an older version of a document that is still in the older format is refused; "Move to the current format" comes first. No document on the site has a current version in the older format.
- **Going back to an older version of Dela AI.** The version from before step 135 still saves the picker's new draft in the older format. With the lock on, that older code would answer "That did not work (older_format)." on `Create "..." as a new draft`, and its "fill in my answers" on an older document would use a Dela AI action before the refusal. So the order for going back is: turn the switch current_format_lock off (admin area, "Switches"), then go back. The switch's own note says so, and so do the release notes. With the lock off the older code behaves exactly as it did.
- **Reading a switch fails.** The create route and "fill in my answers" stop with an error before Dela AI runs, whether the read fails or answers anything but yes or no. Nothing is spent and nothing is saved (API test).
- **"Move to the current format" asks the lock for the document's creator.** That database function has no "who clicked" of its own; it acts for the creator. With both switches on "Everyone" the answer is the same for everybody. If either switch were ever limited to a list of people, a conversion would follow the creator's place on that list. The server hands it a current-format body in every case, so nothing older can be saved either way.
- **The refusal has no sentence of its own.** If a screen ever sends an older-format save, the member sees "That did not work (older_format)." No screen can reach this for a real member after part 1, so the page file was left alone (another chat is changing it). One old case can (read on the site, 2026-12-17): a suggested change from November 5 that is still open, saved the older way, on "Send the welcome packet 2" in the old test library "DELA Test Attorney". Accepting it today would save an older-format version into a current-format document; with the lock on it is refused and nothing is saved. It is one of the 8 old test documents waiting for Stacey's word to delete, and no login she has can open it. New suggestions on a current-format document are always saved the current way. A sentence of its own is listed with part 4b in the roadmap.
- **A later migration replaces one of the three functions without the check.** supabase/tests/current_format_lock_test.sql fails when a function loses the check, or when any other database function starts writing a version (an insert or an update, with or without the schema name).
- **The switch document_standard is turned off.** The older way would save again for those people. It is on "Everyone"; turning it off is a decision for Stacey, and removing it as a way back is part 2 in the roadmap.
- **Another chat releases at the same time.** Step 134 (one process document) changes the SOP page, the chart, the Review tab and the exports in the same server file. This step touches two functions in that file (pbCreate and one line in pbFill) and no page file. The step 134 chat was told. Proposed order: step 135 first, then step 134 merges the live version. A trial merge of the two builds passed every database and API test. Step 134's two database files (0650, 0651) do not redefine a function that writes a version, so they cannot remove the lock.

## Help article
No change. "Link one document to the next" (docs/help/articles/attorney/link-workflows.md) already says: 'If it is not in your Library yet, click the line that starts with "Create" to make it as a new draft.' That stays true, word for word.

## Settings and switches it uses
No business numbers. One new switch, current_format_lock, added by migration 0680 and created off (like profile_menu, it lives in its migration and not in config/decisions.json, which the step 134 chat is changing). It also reads the switch document_standard ("Everyone" on the site).

## Questions to make it better (acceleration mode: Claude's recommended answers)
1. Should the lock be absolute, or follow a switch? **Its own switch, current_format_lock, and it also needs document_standard on for the person.** Both are on for everyone on the site after the release, so the lock holds for every member. Its own switch gives a safe way back (the AI review of this step asked for one, issue 119). An absolute lock would need about 40 older tests and their fixtures rewritten, in files other chats are changing now, for no gain to members. Removing document_standard as a way back is part 2 (2027).
2. What type is a draft made from the picker? **An SOP**, the same type the mover gives an older document. The attorney can change the type on the page.
3. Should the lock also rewrite the older-format versions already saved? **No.** Saved versions are history and never change. Stacey chose to delete the 8 old test documents instead of updating them.
4. Should the refusal get its own sentence on the page? **Not in this step.** No screen can reach it for a real member (the one old case, in an old test library, is under "How it could go wrong"), and the page file belongs to the step 134 chat this week. Listed with part 4b.
5. Should the older "New playbook" form and the older pages be removed now? **No. Stacey 2026-12-17: "the other can go into 2027 evaluation roadmao".**
6. Who turns the lock on? **It is the last step of the release, on Stacey's go:** the database change, then the server code, then the switch to "Everyone". Stacey can also turn it on or off herself in the admin area under "Switches".

## Success looks like
- The API test "Fix step 135" (supabase/functions/api/playbooks_test.ts) and the database test supabase/tests/current_format_lock_test.sql pass, and both fail on the version the site ran before (5937555b).
- The browser test tests/pw/doc-links-test.js: the draft made from the search is in the current format and opens with the "Outline".
- GitHub Tests pass.
- Stacey's check (docs/tests/step-135-current-format-chatgpt-prompt.md, two groups: the test attorney stacey+test-attorney@lawfecta.com makes and deletes one draft; the owner, whose Attorney workspace is on Attorney Free with 3 of 3 documents, tries the same in a full Library and must get "Limit reached" and no draft). Group 1: in a document, "Related documents and links", "+ Add" under "Comes next", "A document from your Library", type a new title, click `Create "..." as a new draft`, open the new draft: it shows "Outline" at the left and "Ask Dela AI" at the right, and no line about an older format.

## AI review of this step (GitHub issue 119) and what was done
- **Must fix, going back:** with the lock in the database, the older code's picker would be refused. Done: the lock has its own switch, created off, with the order for going back written in the switch's note, this brief and the release notes. Tested in the database test (lock off: the older save still works).
- **Must fix, restoring an older version into a current-format document:** it works (step 80c moves the words as it restores). Done: the API test now proves it with the lock on, and the wording above was corrected.
- **Should fix, drafts from files, source files and a chat on the new path:** done for a file and for a chat in the API test "Fix step 135". Source files go through the same lines and are covered by library_sources_test.ts when the document standard is on.
- **Should fix, the check that finds writers:** done. It now matches an insert or an update, with or without the schema name, and "Move to the current format" carries the guard and has its own test.
- **Worth knowing, a failed switch read:** done. No silent fallback; the switch is read before Dela AI runs.
- **Worth knowing, the fixed cost number in the test:** done. The test compares the new path's cost with the older path's cost.
- **Worth knowing, who may create:** done. Another firm and a reader of the Library are refused, nothing is saved and no Dela AI action is used.
- **Worth knowing, "Start and end points":** no new test. It opens the same search box with the same code (docPicker) and sends the same request as "Related documents and links", which the browser test covers.
- **Should fix soon, outside this step:** the read-only database hook (tools/sql_readonly_hook.py, from another chat) lets a plain select on the sign-in and storage tables run without asking Stacey. Not changed here; reported to Stacey with a suggested task.
- **Seen in passing, outside this step:** the picker sends the typed search words in the web address. Reported to Stacey with a suggested task.

## Second AI review, on the build with the switch (GitHub issue 120) and what was done
- **Must fix, almost every test ran with the lock off:** done. tools/dbtest.sh turns current_format_lock on after the database tests, so every API test and browser test runs as the site will. The whole API list passes that way with no test changed. What that shows, and what it does not, is measured under the third review below.
- **Should fix, a failed switch read had no test:** done. Both routes stop with an error when the read fails or answers nothing; the API test proves no Dela AI action is used and nothing is saved.
- **Should fix, the check file had one account and no misuse:** done in part. Group 2 (the owner, a full Library) was added. Two clicks at the same moment cannot be done by an agent; the API test and the database test prove two clicks make one document. An agency's Library is proven in the API test (the route is the same); no agency document is prepared on the site for an agent to open.
- **Should fix, the read-only hook and the sign-in tables:** outside this step (another chat's tool). A suggested task was left for Stacey.
- **Worth knowing, the conversion guard follows the creator:** explained under "How it could go wrong". No change.
- **Worth knowing, going back depends on a written note:** true. The note is in the switch's own line in the admin area, in STATUS.md and in the release notes. Making the Releases tab turn the switch off by itself means changing the release tools, which is not part of this step; it is listed with part 2 in the roadmap.
- **Worth knowing, a heavy read through the hook, and the hook's optional log:** outside this step; they belong to the hook's own task.

## Third AI review, on the commit to release (GitHub issue 121) and what was done
No "Must fix". The reviewers wrote that none of their items has to be fixed before the release.
- **Should fix, "every way of saving is proven" said more than the tests show:** true, and corrected. The lock only acts when the document standard is on, and the test database starts with the standard off, so a test that never turns the standard on proves nothing about the lock. Measured after a whole run of the API list with the lock on: current-format versions were saved by first drafts, files, Dela AI's chat (change and undo), Scribe and recorder imports, checklists, "Move to the current format", restoring a version, splitting, changing the type, Lawfecta's examples and accepted suggestions, and 32 documents were approved in the current format. Each of those has its own test that turns the standard on. One way had none: the connector for ChatGPT and Claude (its 3 test documents were all saved with the standard off). Added: a connector test with both switches on (an app saves a draft, saves it twice, asks Dela AI for a draft, suggests a change that an attorney accepts; every version is in the current format).
- **Should fix, the new path for source files had no test of its own:** done. A test in library_sources_test.ts turns the standard, the lock and the source files switch on: a draft from chosen files, a double click, a draft where Dela AI suggests the area, and a blank document with an area. Each is in the current format and the answer still carries the area and the files. This test fails on the version the site runs now.
- **Should fix, going back depends on a written note (raised by two reviewers):** not built here. The note is in the switch's own line in the admin area and in STATUS.md, and it goes into the release record, which is the text shown on the Releases tab. A guard in the Releases tab or in tools/promote.mjs changes the release tools, which every chat uses; it is on the roadmap as its own piece of work.
- **Should fix, the read-only hook and the sign-in tables:** outside this step. A suggested task was left for Stacey.
- **Worth knowing, the new server test changes switches for the whole test database and leaves documents behind:** the API test files run one after another, never side by side, and every test file in this list works that way. The step 135 tests put each switch back in a "finally" block.
- **Worth knowing, the database test reads the switch as found:** tools/dbtest.sh drops the test database and builds it again on every run, and the database tests run before the lock is turned on, so the check reads what migration 0680 created.
- **Worth knowing, the conversion guard follows the creator:** unchanged; see "How it could go wrong". Both switches are on "Everyone", and the server hands that function a current-format body in every case.
- **Worth knowing, the picker's search words in the web address, a heavy read through the hook, the hook's log file:** outside this step.
