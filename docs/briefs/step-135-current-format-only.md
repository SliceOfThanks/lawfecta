# Feature brief: step 135, a new document is always saved in the current format

Step: 135   Spec references: docs/briefs/step-2d-document-standard.md (the current format), step 80c (moving an older document), step 119h (the document picker in "Related documents and links"), Stacey's words in the chat of 2026-12-17
Status: questions answered by Claude (acceleration mode). Stacey reviews the answers when the release is ready to test.

Stacey 2026-12-17: "i am more concerned the old layout isnt ever used to generate sops/checklists etc. what is th eplan to ensure this doesnt happen?" The plan had five parts. Her choice: "parts 1 and 3 - the other can go into 2027 evaluation roadmao". This step builds part 1 and part 3. Parts 2, 4a, 4b and 5 are in docs/ROADMAP.md under "2027 evaluation: one document screen".

## Who
Everyone who can add a document to a Library (the roles Editor and Administrator), on every plan, on the attorney side and in an agency's Library. Members see one change: a draft made from the document picker now opens in the screen with "Outline", the document and "Ask Dela AI".

## What
1. **Part 1, the open way is closed.** In a document, the card "Related documents and links" has "+ Add", then "A document from your Library". Typing a title that is not in the Library offers `Create "..." as a new draft`. The same search box opens under "Start and end points" when a document starts after "Another document is finished". That option saved the new draft in Dela AI's older format, so it opened on the older page, with no "Outline" and no "Ask Dela AI". It now saves the draft as an SOP in the current format, like "New document" does.
2. **Part 3, a lock where documents are saved.** The database refuses to save a new document, or a new version of a document, that is not in the current format. The two database functions that write a version (dela_pb_create and dela_pb_save) each check it, and every other way to save goes through one of them. So a later build, from any chat, cannot save an older-format document by mistake: the save is refused and that build's tests fail.
3. **No Dela AI action for a refused save.** The older "fill in my answers" path stops before Dela AI runs when its save would be refused.

Done looks like: no way on the site makes a document in the older format, and the database holds that line by itself.

## Where
- The document page in the Library (https://www.lawfecta.co/dela?tab=library, then a document): the card "Related documents and links" near the bottom, and "Start and end points".
- The server route POST /playbooks/create (function pbCreate) and POST /playbooks/fill (function pbFill) in supabase/functions/api/app.ts.
- The database functions dela_pb_create and dela_pb_save (migration 0680_current_format_lock.sql), with the new helper dela_doc_older_refused.
- No screen, style or widget file changes. No email or notice.

## When
Every time a document or a version is saved. The lock follows the switch document_standard, which is on "Everyone" on the site. With that switch off for a person (only in tests today) the older way still saves.

## Why
Stacey's test attorney opened a document in an older layout and could not tell which documents follow the new screen. Checking the site showed every document's current version is in the current format, and one way was still open that made a new older-format document. A member who hits it gets a document that looks like a different product and has no chat. The lock makes the rule hold without anyone having to remember it.

## How it could go wrong
- **Two clicks on the create option.** The request ID makes the second click return the same document ("duplicate"), as before. The duplicate answer comes before the lock, so a repeat is never refused.
- **The Library is full.** The plan's limit of saved documents still applies: nothing is created and the limit message shows, as before (checked by the browser test).
- **Sensitive data in the title or description.** The check for sensitive data runs before anything is saved, as before.
- **A description is sent with the request (the older "New playbook" form, reachable only with the switch off, or a crafted request).** Dela AI drafts as before, the draft is moved to the current format before it is saved, and it costs the same number of Dela AI actions.
- **An older-format document that already exists.** There are 8, all test documents from November 4 to 9. Their saved versions stay as they are and still open to read. A new version in the older format is refused. "Move to the current format" and restoring an older version into a current-format document both write the current format, so they still work. No document on the site has a current version in the older format.
- **The refusal has no sentence of its own.** If a screen ever sends an older-format save, the member sees "That did not work (older_format)." No screen can reach this after part 1, so the page file was left alone (another chat is changing it). A sentence of its own is listed with part 4b in the roadmap.
- **A later migration replaces dela_pb_create or dela_pb_save without the check.** supabase/tests/current_format_lock_test.sql fails when either function loses the check, or when any other database function starts writing a version.
- **The switch document_standard is turned off.** The older way would save again for those people. It is on "Everyone"; turning it off is a decision for Stacey, and removing it as a way back is part 2 in the roadmap.
- **Another chat releases at the same time.** Step 134 (one process document) changes the SOP page, the chart, the Review tab and the exports in the same server file. This step touches two functions in that file (pbCreate and one line in pbFill) and no page file. The step 134 chat was told. Proposed order: step 135 first, then step 134 merges the live version.

## Help article
No change. "Link one document to the next" (docs/help/articles/attorney/link-workflows.md) already says: 'If it is not in your Library yet, click the line that starts with "Create" to make it as a new draft.' That stays true, word for word.

## Settings and switches it uses
No business numbers. No new switch. It reads the switch document_standard ("Everyone" on the site).

## Questions to make it better (acceleration mode: Claude's recommended answers)
1. Should the lock be absolute, or follow the switch document_standard? **Follow the switch.** It is on for everyone on the site, so the lock holds for every member. An absolute lock would need about 40 older tests and their fixtures rewritten, in files other chats are changing now, for no gain to members. Removing the switch as a way back is part 2 (2027).
2. What type is a draft made from the picker? **An SOP**, the same type the mover gives an older document. The attorney can change the type on the page.
3. Should the lock also rewrite the older-format versions already saved? **No.** Saved versions are history and never change. Stacey chose to delete the 8 old test documents instead of updating them.
4. Should the refusal get its own sentence on the page? **Not in this step.** No screen can reach it, and the page file belongs to the step 134 chat this week. Listed with part 4b.
5. Should the older "New playbook" form and the older pages be removed now? **No. Stacey 2026-12-17: "the other can go into 2027 evaluation roadmao".**

## Success looks like
- The API test "Fix step 135" (supabase/functions/api/playbooks_test.ts) and the database test supabase/tests/current_format_lock_test.sql pass, and both fail on the version the site ran before (5937555b).
- The browser test tests/pw/doc-links-test.js: the draft made from the search is in the current format and opens with the "Outline".
- GitHub Tests pass.
- Stacey's check (owner account, attorney workspace): in a document, "Related documents and links", "+ Add" under "Comes next", "A document from your Library", type a new title, click `Create "..." as a new draft`, open the new draft from the Library: it shows "Outline" at the left and "Ask Dela AI" at the right, and no line about an older format.
