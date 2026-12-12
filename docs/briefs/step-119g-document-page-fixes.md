# Feature brief: step 119g, the document page after Stacey's look of 2026-12-12

Step: 119g   Spec references: docs/briefs/step-119f-simple-document-page.md, step-121-independent-reviewer.md
Status: approved to build (Stacey approved the plan in chat, 2026-12-12)

## Who
Attorneys and their teams who open a document in the Library with the editor workspace on. Today that is the Lawfecta Team only (switches on "staff").

## What
Stacey opened an approved document as the owner and found:
1. "Appearance" (Match my device, Light, Dark) was gone from the account menu.
2. Two scrollbars in the "Ask Dela AI" card.
3. The document chat repeated her request back to her. It did not guide.
4. No way to edit the document.
5. No way to get a score under "Review"; the score should make itself.
6. "Area" in "More" opened a line at the top left. It should be a dropdown in the header.
7. "Export" sat at the bottom of the checklist. It should be in "More".

What was behind each:
1. A click on "Attorney" or "Freelancer" got a short member record back, without the appearance choice.
2. The card scrolled and the message list inside it scrolled too.
3. The chat sends one message with no memory, and its instructions tell it to word everything as a suggestion.
4 and 5. Her account is a viewer on that document ("Estate Planning Document Organization (QA)"), so the page rightly offered no editing and no review, but said neither. For an editor, "Edit a new draft" was only in the green notice.

## Where
https://www.lawfecta.co/dela?tab=library, any document.

## Release 1 (this brief's first build)
- The full member record is read after a side switch, so "Appearance" stays in the menu.
- The "Ask Dela AI" card is as tall as the screen and does not scroll. Only the messages scroll, with a thin bar. "Send" stays at the bottom. The support bubble is hidden on this page.
- The header: "View only" for a reader; "Edit" for an editor of an approved document in use; the area as a dropdown between the status and "Delegate"; "Export" in "More".
- The independent review runs by itself when a document is opened without a current review and each time it is saved. It counts as a review run by hand (1 Dela AI action, none on the member's own key). "Automatic review" under "Review" turns it off; then "Run review" does it.

## Release 2
- The document chat keeps the conversation, asks which section to work on, asks one question at a time, drafts text with "Add to playbook" and "Change it", and can add a new section.

## How it could go wrong
- An automatic review after every save could spend actions on nothing: a save that changes nothing the reviewer reads is answered from the review already made (no AI call, no action).
- Two reviews at once: one runs at a time, and once per saved version.
- No actions left: the card says the automatic review did not run and that nothing was used. No pop-up.
- A reader cannot run a review or change the area: the area shows as words, and the card says an editor can run the review.
- The support chat must stay reachable: "Support" and the Help page still open it.

## Help article
On hold: Stacey asked for no Help Center changes and no change log entries until she says (2026-12-12). The articles to revise then: editor-workspace, independent-review, independent-review-score.

## Settings and switches it uses
editor_workspace, independent_review, independent_review_score, library_areas, appearance_choice. No new number. The person's choice for the automatic review is kept in person_review_auto (migration 0333).

## Questions to make it better (answered)
1. Does an automatic review count against Dela AI actions? Stacey: yes, as today, with a switch under "Review" to turn the automatic review off.
2. Where does "Area" go? Stacey: always shown, a dropdown between the status pill and "Delegate".
3. Where does "Export" go? Stacey: its own place in "More".
4. Does "Add to playbook" change the document directly? Claude's choice, told to Stacey: yes, with "Undo".
