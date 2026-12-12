# Feature brief: the document editor matches Stacey's mockups

Step: 119e   Spec references: Stacey's handoff "DELA Intelligent SOP Editor, Product and UX Handoff" and her three mockups of 2026-12-12; steps 119a, 119b, 119c, 121
Status: approved to build (Stacey approved the plan on 2026-12-12)

## Who
Attorneys and firm staff who write and review documents in the Library, on every attorney plan. Freelancers read a document in a gig as a page that cannot be edited. Shown only with the switch editor_workspace on (today: the Lawfecta Team).

## What
The editor already has the parts of the mockups (outline, Ask Dela AI with "Chat", "Review" and "Checklist", four stages, four views, full screen, suggested edits in the document). This step makes the screen look and read like the mockups:
1. Header: the title, a line with the type, the area and the version, a status pill, a "Saved" or "Not saved" pill, the green line "Approved version N remains in use until this draft is approved.", the stages "Build → Review → Approve → Delegate" and a pill with the current stage.
2. The row of tabs above the document goes away. One "More" menu holds "Comments", "Activity", "Versions", "Files" and "Details".
3. Three columns in one card: "Outline", the document, "Ask Dela AI".
4. A formatting bar above the document: bold, italic, underline, list, link, undo. Pictures, headings, tables and video stay on the small bar that appears at a text box when you click in it (built in steps 80b and 88), so the top bar stays as short as the mockup. The exports already carry the formatting (steps 80b and 88, tested in documents_model_test.ts), so the server did not change.
5. Under each step, its role and its tool as small labels.
6. The suggested edit card is short: the note, "Accept", "Reject", and "Show the change", which opens the wording now and the wording proposed.
7. The score of the independent review shows as a large number out of 100, with a tooltip and a link to a help article on how it is worked out.

## Where
Library (https://www.lawfecta.co/dela?tab=library), an open document. Exports from the document's "More" menu or "Details". The freelancer's read view of a document in a gig.

## When
Whenever a document is open. Nothing is timed.

## Why
Stacey's mockups are the screen she wants members to see. One calm screen with the document in the middle keeps an attorney writing, and the score with its explanation shows at a glance how close the document is to something a new person can follow.

## How it could go wrong
- Formatting marks reach Dela AI or the independent reviewer and change their answers: both keep receiving plain words.
- Formatting breaks older versions or the comparison of versions: the text is stored in the same fields as today, as Markdown, and compared as text.
- Pasted web content brings scripts or hidden styling: the editor takes pasted content as plain text, as the article editor does today.
- Sensitive data: the notice stays where people type.
- "Accept" clicked without reading: the card says what changes, "Show the change" is one click, and accepting only saves a draft version.
- The score is read as an approval: the tooltip and the help article say that a blocking gap counts whatever the number says and that the score approves nothing.
- A page reached only from the old tab row gets lost: every one of them is in "More", with its count.
- Someone with the switch off: they see the screen as it was.

## Help article
New: "How the independent review score is worked out" (attorney, tied to independent_review_score). Revised: "Work on a document with the outline and Ask Dela AI beside it", "Check whether someone new could follow a document", "Export a document".

## Settings and switches it uses
Switches: editor_workspace, independent_review, independent_review_score (goes from off to "staff", Stacey 2026-12-12: "turn it on"). Setting: review.independent.weights (the eight weights, adding up to 100; unchanged). No new business number.

## Questions to make it better
Stacey answered these on 2026-12-12:
1. Where do the old tabs go? Answer: a "More" menu.
2. The formatting bar? Answer: yes. Members must be able to edit with it, the app already has a formatting editor to reuse, exports must show the formatting and the headings, and gigs do not need it because a freelancer opens a page that cannot be edited.
3. The suggested edit card? Answer: short, and it opens on click.
4. The score? Answer: turn it on. It follows the scoring matrix in her reviewer handoff, and it needs a tooltip and a link to a help article that explains the matrix.

Acceleration mode: Claude answered these with its recommended choice. Stacey can ask for a change.
5. Who sees the score now? Answer: the Lawfecta Team only (the switch goes to "staff"), like the other three switches of this work. Stacey opens it to members.
6. The words beside the number (the mockup says "Nearly ready")? Answer: the reviewer's own result, "Needs essential information", "Needs clarification" or "Ready for attorney review". Her handoff gives no score bands, and a band is a business number, so none is invented. If Stacey gives the bands, they go in as a setting.
7. The button name (the mockup says "Run new-hire simulation")? Answer: it stays "Run independent review", the name released in step 121 from her reviewer handoff.
8. Which parts of a document take formatting? Answer: the long text parts (purpose, scope, trigger, timing, done when, step instructions, notes). Titles, roles and tool names stay plain.
9. Underline has no Markdown mark. Answer: it is stored as the mark the article editor already uses, and shows in every export except plain Markdown, where it shows as plain words.

## Success looks like
- The three mockup states (the workspace, full screen, the four views) match side by side in screenshots.
- "More" opens each of the five pages and comes back to the document.
- Bold, a list and a link typed with the bar are there after saving and reopening, in the freelancer's read view, and in the Word, PDF and web page exports.
- The short card shows the note and the two buttons; "Show the change" opens the comparison; the rules of step 119c still hold.
- The score shows with its tooltip and the link opens the help article; with the score switch off there is no number.
- With editor_workspace off, the document page is unchanged.
