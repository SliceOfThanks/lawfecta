# Release hand-off: suggested edits beside their section, and fixes to the conversation with Dela AI, version step 119c with fixes to step 118a

Written 2026-12-12. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: (1) A suggested edit shows in an open document under the section it changes, with "Accept" and "Reject"; the outline marks that section "Suggested edit". (2) Fixes to the conversation that builds a playbook in Ask Dela AI: the card "Your playbook so far" shows from the first answer, each answer ends with one question, a part that does not fit says "Does not apply", and "Generate playbook now" writes the playbook right after the firm profile is saved.
- Version: step 119c, with fixes to step 118a
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: editor_workspace (part 1) and dela_conversation (part 2). Both are off for members and on for the Lawfecta Team only (state "staff"), for testing.
- Page: the Library (https://www.lawfecta.co/dela?tab=library) and Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate)
- Numbers: none stated in the articles.

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 2 (each is published in the outside knowledge base only when its switch is turned on for everyone; if it is not published there yet, publish the full new text from the file)
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
None

## 4. Articles to revise

### Work on a document with the outline and Ask Dela AI beside it
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- For: attorneys
- Shows only when: switch editor_workspace is on
- File in this project: docs/help/articles/attorney/editor-workspace.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/editor-workspace.md)

Change 1, the summary line.
- Old: An open document shows an outline at the left and Ask Dela AI at the right, with the tabs "Chat", "Review" and "Checklist". Two buttons show or hide them, and "Full screen" gives the document the whole screen.
- New: An open document shows an outline at the left and Ask Dela AI at the right, with the tabs "Chat", "Review" and "Checklist". A suggested edit shows under the section it changes, with "Accept" and "Reject". Two buttons show or hide the side parts, and "Full screen" gives the document the whole screen.

Change 2, "What this guide covers".
- Old: How to move around a document with the outline, keep Ask Dela AI beside the page, and choose how much of the screen the document gets.
- New: How to move around a document with the outline, keep Ask Dela AI beside the page, decide a suggested edit right where it applies, and choose how much of the screen the document gets.

Change 3, "What it is", add one sentence at the end of the paragraph.
- New sentence: A suggested edit that waits for you shows in the document, under the section it changes.

Change 4, "Why you would use it", add one line after "You ask Dela AI about the document without leaving the page you are editing."
- New line: You read a suggested edit next to the words it changes, and accept or reject it there.

Change 5, "How to use it". Two steps are added after step 4, and the steps after them are renumbered: old step 5 becomes step 7, old 6 becomes 8, old 7 becomes 9, old 8 becomes 10.
- New step 5: When a suggested edit waits, the outline marks its section with **Suggested edit**. Click that section. Under the section's text is a card headed **Dela AI suggested edit**, or **Suggested edit from** and a person's name. It shows the note, the wording **Now, in this document** at the left and the wording **Proposed** at the right.
- New step 6: In that card, click **Accept** to put the proposed wording into the document, or **Reject** to leave the document as it is. Accepting saves a new draft version. It approves nothing.
- Step 7 (was 5), old: Click the tab **Review** to see the suggested edits that wait for you and the card **Can someone new follow this?**. A number on the tab says how many items wait.
- Step 7, new: Click the tab **Review** to see every suggested edit that waits for you in one list, and the card **Can someone new follow this?**. A number on the tab says how many items wait.

Change 6, "Use it to full capacity", add two lines at the end.
- New line: One suggestion from Dela AI can change several sections. Each of them shows a card that says "Part of one suggestion" and how many sections it changes. **See the whole suggestion** in the card opens the **Review** tab with all of it.
- New line: To compare every waiting change side by side on one page, click **Compare all changes** on the **Review** tab.

Change 7, "Rules and common mistakes", add three lines at the end.
- New line: **Accept** and **Reject** decide the whole suggestion, also when it changes several sections. Read every card of it first.
- New line: Accepting a suggested edit is not approval. The document stays a draft until its author or a Library administrator clicks **Approve**.
- New line: Who may decide is unchanged: an editor or the administrator decides a suggestion from Dela AI; the author or the administrator decides a suggestion from a comment; only the administrator accepts one that removes an attorney decision. Without that right you see the card and no buttons.

Change 8, "If something goes wrong", add two lines after "The outline does not show: click **Outline** in the line above the document."
- New line: A card says the suggestion was made for an earlier version: the document changed after it was written, so it cannot be accepted. Click **Reject** to clear it, and ask Dela AI again on the **Chat** tab if you still want the change.
- New line: A suggested edit shows on the **Review** tab and not in the document: it changes a part that this kind of document does not show as a section. Decide it on the **Review** tab.

### Build a playbook with Dela AI, one question at a time
- Category: Platform Overview
- Section: Dela AI
- For: attorneys
- Shows only when: switch dela_conversation is on
- File in this project: docs/help/articles/attorney/build-a-playbook-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/build-a-playbook-with-dela.md)

Change 1, "How to use it", step 5.
- Old: Look at the card **Your playbook so far** at the right of the page. Each part says "Dela AI has this" or "Not yet".
- New: Look at the card **Your playbook so far** at the right of the page. It shows from Dela AI's first answer on. Each part says "Dela AI has this" or "Not yet". A part that does not fit your task says "Does not apply".

Change 2, "Rules and common mistakes", the last line.
- Old: The first playbook asks for your firm profile once. Dela AI takes you to that form and keeps your conversation.
- New: The first playbook asks for your firm profile once. Dela AI takes you to that form, and when you save it, Dela AI writes your playbook from the conversation.

Change 3, "If something goes wrong", the first line.
- Old: "Fill in your firm profile first. Dela AI asks it once.": save the firm profile on the page that opens, then draft from there. Your chat is carried along.
- New: A page headed "One thing first: your firm profile" opens when you click **Generate playbook now**: choose your firm size, fill in what you know and click **Save and continue**. Dela AI then writes your playbook from the conversation and opens the draft. **Back to the conversation** at the top returns to the chat without writing anything.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. Screenshots for both articles are taken when the switches are turned on for everyone, so they show what members see.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (two revised articles, no new pictures).
- [x] Every button and card name was checked against the member app's code (tools/help_seed.py --check) and the local browser test.
- [x] No numbers are stated. The platform fee is not mentioned and is unchanged: 5% on every plan.
- [x] The sensitive data rule is in both articles, unchanged.
