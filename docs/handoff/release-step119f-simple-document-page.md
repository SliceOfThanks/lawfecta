# Release hand-off: the simpler document page (dark mode, fewer things, the review score in view), version step 119f

Written 2026-12-12. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the page for an open document in the Library is simpler. The card "The Dela AI workflow", the line of links above the title, the "Area:" line, the large blue notice and the plan banner no longer show on this page. The area is named in the grey line under the title, and "Area" in the "More" menu opens the line where it is changed. The outline is closed at first. One short line, "Never enter sensitive data. What counts", sits above the document's text and above the chat box. The card "Can someone new follow this?" sits at the top of "Ask Dela AI" with the buttons "Run review" and "Run review again", the number out of 100, words beside it, "How the score works" and "See what to fix". The page follows dark mode. At the plan's limit for saved documents, "Generate playbook now" opens "Limit reached" at once.
- Version: step 119f
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: editor_workspace (the page), independent_review (the card) and independent_review_score (the number and its words). All are on for the Lawfecta Team only (state "staff"), for testing. Members see no change yet.
- Page: the Library (https://www.lawfecta.co/dela?tab=library), then open a document
- Numbers: the words beside the score, read from the setting review.independent.bands: 90 to 100 "Ready", 75 to 89 "Nearly ready", 50 to 74 "Needs work", below 50 "Not ready". While a blocking gap is open the words never read better than "Needs work".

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

Each change below is one line or paragraph of the article, in the order it appears (the summary line first, then "What it is", "How to use it", "Rules and common mistakes", "If something goes wrong").

Change 1.
- Old: summary: An open document shows an outline at the left and Ask Dela AI at the right, with the tabs "Chat", "Review" and "Checklist". A suggested edit shows under the section it changes, with "Accept" and "Reject". Two buttons show or hide the side parts, and "Full screen" gives the document the whole screen.
- New: summary: An open document shows Ask Dela AI at its right, with the review score at the top. "Outline" opens the list of sections at the left. A suggested edit shows under the section it changes, with "Accept" and "Reject". "Full screen" gives the document the whole screen.

Change 2.
- Old: A layout for an open document in your Library. The document is in the middle. **Outline** at the left lists its sections. **Ask Dela AI** at the right has three tabs: **Chat** (the chat about this document), **Review** (suggested edits and the check as someone new) and **Checklist** (the quality panel, with what must be fixed before approval, and its buttons). The header above the document shows its title, its type and version, whether it is a draft, and whether your changes are saved. Under it, a line shows where the document stands: **Build**, **Review**, **Approve**, **Delegate**. A formatting bar sits above the text. A suggested edit that waits for you shows in the document, under the section it changes.
- New: A layout for an open document in your Library. The document is in the middle. **Ask Dela AI** at the right shows the card **Can someone new follow this?** at its top, and has three tabs: **Chat** (the chat about this document), **Review** (suggested edits and the check as someone new) and **Checklist** (the quality panel, with what must be fixed before approval, and its buttons). **Outline** opens a list of the document's sections at the left. The header above the document shows its title, its type, its area and its version, whether it is a draft, and whether your changes are saved. Under it, a line shows where the document stands: **Build**, **Review**, **Approve**, **Delegate**. A formatting bar sits above the text. A suggested edit that waits for you shows in the document, under the section it changes.

Change 3.
- Old: 2. Look at the header at the top. It shows the document's title, a line with its type and version, a label such as "Draft", and a label that reads "Saved" once your changes are kept. At its right are **Save**, **Delegate** and **More**. Under the header, a line shows the four stages with the stage your document is in marked, a label such as "Build stage", and three buttons: **Outline**, **Ask Dela AI** and **Full screen**.
- Old: 3. In **Outline**, at the left of the page, click a section name. The page moves to that section. The section you are reading is marked as you scroll. A section with nothing in it says "Empty".
- Old: 4. In **Ask Dela AI**, at the right of the page, the tab **Chat** is open. Type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one.
- New: 2. Look at the header at the top. It shows the document's title, a line with its type, its area and its version, a label such as "Draft", and a label that reads "Saved" once your changes are kept. At its right are **Save**, **Delegate** and **More**. Under the header, a line shows the four stages with the stage your document is in marked, a label such as "Build stage", and three buttons: **Outline**, **Ask Dela AI** and **Full screen**.
- New: 3. Click **Outline** in the line above the document. A list of the document's sections opens at the left of the page. Click a section name. The page moves to that section. The section you are reading is marked as you scroll. A section with nothing in it says "Empty".
- New: 4. In **Ask Dela AI**, at the right of the page, the card **Can someone new follow this?** is at the top. Click **Run review** in it to have the document checked. After a review it shows the result, and **See what to fix** opens the list. Under the card, the tab **Chat** is open. Type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one.

Change 4.
- Old: 12. Click **More** at the top right to open **Comments**, **Activity**, **Versions**, **Files** or **Details**. On any of those pages, click **← Back to the document** to return.
- New: 12. Click **More** at the top right to open **Comments**, **Activity**, **Versions**, **Files** or **Details**. On any of those pages, click **← Back to the document** to return. **Area** in the same menu opens the line where you change the document's area.

Change 5.
- Old: - Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. This holds in the document and in Ask Dela AI.
- New: - Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. This holds in the document and in Ask Dela AI. The line "Never enter sensitive data. What counts" above the document and above the chat box opens this list.

Change 6.
- Old: - The outline does not show: click **Outline** in the line above the document.
- New: - The outline does not show: it is closed when you first open a document. Click **Outline** in the line above the document.
- New: - No area shows under the title, and a line asks you to choose one: pick an area in that line. A document needs an area before it can be approved.

### How the independent review score is worked out
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- For: attorneys
- Shows only when: switch independent_review_score is on
- File in this project: docs/help/articles/attorney/independent-review-score.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/independent-review-score.md)

Each change below is one line or paragraph of the article, in the order it appears (the summary line first, then "What it is", "How to use it", "Use it to full capacity", "If something goes wrong").

Change 1.
- Old: (nothing; these lines are added)
- New: revised: 28

Change 2.
- Old: summary: The independent review gives a document a number out of 100. It comes from eight review areas, each with a weight. This article lists the areas, the weights and what the number does not tell you.
- New: summary: The independent review gives a document a number out of 100. It comes from eight review areas, each with a weight. This article lists the areas, the weights, the words beside the number and what the number does not tell you.

Change 3.
- Old: After an independent review, the card **Can someone new follow this?** shows a box headed "Independent AI assessment" with a number out of 100 and the review's result beside it. The number is a measure of how complete the written instructions are for someone who has never done the work. It is worked out by Dela AI from the reviewer's findings with a fixed rule. The reviewer does not pick the number.
- New: After an independent review, the card **Can someone new follow this?** at the top of **Ask Dela AI** shows a number out of 100 with words beside it, such as "Nearly ready". The number is a measure of how complete the written instructions are for someone who has never done the work. It is worked out by Dela AI from the reviewer's findings with a fixed rule. The reviewer does not pick the number.

Change 4.
- Old: (nothing; these lines are added)
- New: The words beside the number follow it:
- New: - 90 to 100: Ready
- New: - 75 to 89: Nearly ready
- New: - 50 to 74: Needs work
- New: - Below 50: Not ready
- New: While a blocking gap is open, the words never read better than "Needs work", whatever the number.

Change 5.
- Old: 2. Find the card **Can someone new follow this?**. With the outline and Ask Dela AI beside the document, it is in **Ask Dela AI** at the right, on the tab **Review**.
- Old: 3. Click **Run independent review** and wait for the result.
- Old: 4. Read the box headed "Independent AI assessment": the number out of 100, and beside it the result, such as "Needs clarification".
- Old: 5. Rest the pointer on the small "i" next to the number, or click **How the score is worked out** under it, to read the rule in short.
- Old: 6. Open **How each area did** at the bottom of the card to see which of the eight areas are covered fully, in part or not at all.
- New: 2. Find the card **Can someone new follow this?**. It is at the top of **Ask Dela AI**, at the right of the document.
- New: 3. Click **Run review** in that card and wait for the result. After the document changes, the button reads **Run review again**.
- New: 4. Read the card: the number out of 100, and beside it the words, such as "Nearly ready".
- New: 5. Rest the pointer on the small "i" next to the number to read the rule in short. **How the score works** opens this article.
- New: 6. Click **See what to fix** in the card. The tab **Review** opens with the findings. Open **How each area did** at the bottom of the card there to see which of the eight areas are covered fully, in part or not at all.

Change 6.
- Old: - Read the result beside the number before the number itself. The result tells you whether anything blocks a new person.
- New: - Read the words beside the number before the number itself, then click **See what to fix**. The findings tell you whether anything blocks a new person.

Change 7.
- Old: - No number shows when the review is out of date or could not be completed. Click **Review again**.
- New: - No number shows when the review is out of date or could not be completed. Click **Run review again** in the card.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. Four plain pictures of the new page are in docs/images/step-119f (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/images/step-119f): the page in light and dark, and the score card in light and dark. They are for review, not for the help articles.

## 8. Consistency check
- Button and label names checked against app/dela-app.js: "Outline", "Ask Dela AI", "Full screen", "More", "Area", "Run review", "Run review again", "See what to fix", "See the review", "How the score works", "Never enter sensitive data. What counts", "Ready", "Nearly ready", "Needs work", "Not ready".
- Numbers read from the setting review.independent.bands (config/decisions.json): 90, 75, 50.
- The list above comes from the difference in docs/help/articles between the last released version (c3ae6e21) and this one. No file under docs/images/help changed.
