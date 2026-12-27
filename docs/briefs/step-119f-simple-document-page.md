# Feature brief: the simple document page (dark mode, fewer things, the score in view)

Step: 119f   Spec references: Stacey's mockups of 2026-12-12 and her words of 2026-12-12 after seeing the page in dark mode ("too many words, too many buttons, too many things", "I don't see the scoring matrix"); her third check of 2026-12-12 (TEST3); steps 119a to 119e, 121
Status: approved to build (Stacey approved the plan on 2026-12-12)

## Who
Attorneys and firm staff who open a document in the Library, on every attorney plan. A first-time user is the person to design for. Shown only with the switch editor_workspace, which is on for the Lawfecta Team only.

## What
One calm page that reads the same in light and dark and looks like the mockup.
1. Dark mode: the header, the "More" menu, the outline, the "Ask Dela AI" card, the formatting bar, the suggested edit card and the score follow the theme. Before, they were white boxes with text that could not be read.
2. Off the page: the 7-step card "The Dela AI workflow", the line of links "Library / area / title", the "Area" line, the big blue notice about sensitive data, and the plan limit banner.
3. The area reads in the grey line under the title ("SOP · ADM-90 · Firm operations · Version 1"). "Area" in the "More" menu opens the line where it is changed. The line still shows by itself when no area is chosen yet, because approval needs one.
4. The sensitive data rule stays where people type, in one line: "Never enter sensitive data. What counts", once above the document and once above the chat box. A click opens the full list.
5. The chat starts with one sentence: "Ask a question or ask for a change. Nothing changes until you accept it."
6. First view: the document with "Ask Dela AI" at its right. The outline is closed until "Outline" is clicked. What a person chooses is remembered in their browser.
7. The score in view: a card "Can someone new follow this?" at the top of the "Ask Dela AI" card, on every tab. It shows the number out of 100 and words ("Ready", "Nearly ready", "Needs work", "Not ready"), or one button, "Run review" ("Run review again" when the document changed). "See what to fix" opens the "Review" tab.
8. From check 3: at the plan's limit for saved documents, "Generate playbook now" opens "Limit reached" at once. The page no longer says "Writing your playbook..." first.

## Where
The Library (https://www.lawfecta.co/dela?tab=library), an open document. Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate) for the limit.

## When
Every time a document is opened with the switch on. The score card changes when a review is run or the document changes.

## Why
The working parts are right, and the page still asked too much of a first-time reader. A simple page is what gets an attorney to finish a playbook and delegate it.

## How it could go wrong
- An area is required before approval: with the "Area" line hidden, a person could not choose one. The line shows by itself when no area is chosen, and when approval is refused for want of one.
- The sensitive data rule must stay where people type: the one-line notice is on the page twice, and every check on what is typed still runs.
- A high score with a blocking gap: the words never read better than "Needs work" while a blocking gap is open, and the status of the review still says so.
- No bands in settings: the number shows with the review's own status, never with made-up words.
- Two fast clicks on "Generate playbook now" at the limit: one pop-up, nothing written, no Dela AI action used.
- Someone who liked the outline open: one click on "Outline" and the browser remembers it.
- With the switch off the old page is unchanged, including the workflow card, the line of links and the notice.

## Help article
No new article. Revised: "Work on a document with the outline and Ask Dela AI beside it" (editor-workspace, switch editor_workspace) and "How the independent review score is worked out" (independent-review-score, switch independent_review_score).

## Settings and switches it uses
- Switches: editor_workspace, independent_review, independent_review_score (all "staff").
- New setting review.independent.bands (config/decisions.json, migration 0331): ready 90, nearly_ready 75, needs_work 50. Stacey 2026-12-12.
- Existing: review.independent.weights, the plan's limit for saved documents (unchanged).

## Questions to make it better
Asked and answered by Stacey on 2026-12-12:
1. What comes off the page? The 7-step workflow card, the breadcrumb and "Area" lines, and the big blue notice. The three buttons "Outline", "Ask Dela AI" and "Full screen" stay.
2. What shows first? The document and "Ask Dela AI". The outline is closed.
3. Which numbers get which words? 90 to 100 "Ready", 75 to 89 "Nearly ready", 50 to 74 "Needs work", below 50 "Not ready".
Answered by Claude (acceleration mode), for Stacey to revise:
4. Where does the area go? Into the line under the title, with "Area" in the "More" menu to change it.
5. Does a blocking gap change the words? Yes, never better than "Needs work".
6. Does the plan limit banner stay on this page? No. The limit still shows when an action needs it.

## Success looks like
One check as the owner, on a draft that already exists (the account is at its saved-document limit): the page in light and in dark; nothing from the "off the page" list shows; the area in the line under the title; the one-line notice; the score card with "Run review", then a number and words; reject, accept and "Versions"; one formatting bar; and "Limit reached" at once from "Generate playbook now".

## After the AI review (2026-12-12, issue 61)
- Must fix, done: the score card no longer breaks the page for someone who cannot run a review. They see the card with no button.
- Done: one review for two quick clicks on "Run review"; a saved-document limit of 0 means no limit; the words behind "What counts" come from the notice in settings; "Area" is in the "More" menu also when a document is opened by its link.
- Kept as built: the plan banner does not show on the document page (question 6, Claude's own answer). Stacey can reverse it.
- Released as b2361dd0. The four pictures of the page are not in the project: the project is at the file host's 50 MB limit.
