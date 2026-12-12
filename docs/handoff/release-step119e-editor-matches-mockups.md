# Release hand-off: the document page matches the mockups (header, "More" menu, formatting bar, short suggested edit card, review score), version step 119e

Written 2026-12-12. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the open document in the Library has a header (title, type and version line, "Draft" and "Saved" labels, "Save", "Delegate", "More"), a "More" menu in place of the row of tabs, a formatting bar ("B", "I", "U", "• List", "Link", "Undo"), a short suggested edit card with "Show the change", a green line about the approved version while a draft is open, and the score of the independent review as a number out of 100 with its explanation.
- Version: step 119e
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: editor_workspace (the look) and independent_review_score (the number). Both are on for the Lawfecta Team only (state "staff"), for testing. Members see no change yet.
- Page: the Library (https://www.lawfecta.co/dela?tab=library), then open a document
- Numbers: the eight weights of the score, read from the setting review.independent.weights: outcome and scope 15, start and what must be in place 15, roles and authority 15, steps and order 20, exceptions and escalation 15, timing 5, quality and completion 10, resources 5 (total 100).

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 2 (each is published in the outside knowledge base only when its switch is turned on for everyone; if it is not published there yet, publish the full new text from the file)
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### How the independent review score is worked out
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after "Check whether someone new could follow a document" (slug independent-review)
- For: attorneys
- Shows only when: switch independent_review_score is on (publish it in the outside knowledge base when Stacey turns the switch on for everyone)
- Summary line: The independent review gives a document a number out of 100. It comes from eight review areas, each with a weight. This article lists the areas, the weights and what the number does not tell you.
- File in this project: docs/help/articles/attorney/independent-review-score.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/independent-review-score.md)

Full text, ready to paste:

## What this guide covers
What the number on the card "Can someone new follow this?" means, how it is worked out from the eight review areas, and how to raise it.

## What it is
After an independent review, the card **Can someone new follow this?** shows a box headed "Independent AI assessment" with a number out of 100 and the review's result beside it. The number is a measure of how complete the written instructions are for someone who has never done the work. It is worked out by Dela AI from the reviewer's findings with a fixed rule. The reviewer does not pick the number.

The reviewer checks eight areas. Each has a weight, and the weights add up to 100:

- Outcome and scope: 15
- Start and what must be in place: 15
- Roles and authority: 15
- Steps and order: 20
- Exceptions and escalation: 15
- Timing: 5
- Quality and completion: 10
- Resources: 5

For each area the reviewer says whether the document covers it fully, in part, or not at all:

- Covered fully: the area counts with its whole weight.
- Covered in part: the area counts with half its weight.
- Missing, or the document contradicts itself: the area counts nothing.
- Does not apply to this document: the area is left out, and the number is worked out from the areas that remain.

The number is the weight earned, divided by the weight of the areas that apply, as a figure out of 100.

## Why you would use it
- You see at a glance how close a document is to something a new person can follow.
- You see which area costs the most, so you know what to write first.
- You can compare a document before and after you fix it.

## How to use it
1. Open your **Library** (https://www.lawfecta.co/dela?tab=library) and open a document.
2. Find the card **Can someone new follow this?**. With the outline and Ask Dela AI beside the document, it is in **Ask Dela AI** at the right, on the tab **Review**.
3. Click **Run independent review** and wait for the result.
4. Read the box headed "Independent AI assessment": the number out of 100, and beside it the result, such as "Needs clarification".
5. Rest the pointer on the small "i" next to the number, or click **How the score is worked out** under it, to read the rule in short.
6. Open **How each area did** at the bottom of the card to see which of the eight areas are covered fully, in part or not at all.
7. Fix the areas with the largest weight first, then click **Review again**.

## The goal
A number you can explain: every point comes from an area the reviewer checked against the document's own words.

## Use it to full capacity
- "Steps and order" has the largest weight. A document with clear, complete steps starts well.
- An area covered in part counts half. Finishing a half-covered area is often the quickest way to raise the number.
- Read the result beside the number before the number itself. The result tells you whether anything blocks a new person.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords.
- A blocking gap counts whatever the number says. A document can score high and still say "Needs essential information", for example when it does not say who approves the work.
- The score approves nothing. "Ready for attorney review" is not an approval either. Read the document yourself, then approve it in the usual way.
- The score measures whether the written instructions are complete for a newcomer. It does not check that the document is legally correct.
- No number shows when the review is out of date or could not be completed. Click **Review again**.

## If something goes wrong
- There is no number on the card: the score is not turned on for your account, the review is out of date, or the review could not be completed.
- The number went down after an edit: an area that was covered is now only partly covered, or contradicts another part. Open **How each area did** to see which.

## Related
- [Check whether someone new could follow a document](help:independent-review)
- [Work on a document with the outline and Ask Dela AI beside it](help:editor-workspace)

## 4. Articles to revise

### Work on a document with the outline and Ask Dela AI beside it
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- For: attorneys
- Shows only when: switch editor_workspace is on
- File in this project: docs/help/articles/attorney/editor-workspace.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/editor-workspace.md)

Change 1, "What it is", two sentences replace one.
- Old: A line above the document shows where it stands: **Build**, **Review**, **Approve**, **Delegate**.
- New: The header above the document shows its title, its type and version, whether it is a draft, and whether your changes are saved. Under it, a line shows where the document stands: **Build**, **Review**, **Approve**, **Delegate**. A formatting bar sits above the text.

Change 2, "How to use it", step 2.
- Old: Look at the line above the document. At the left it shows the four stages, and the stage your document is in is marked. At the right are three buttons: **Outline**, **Ask Dela AI** and **Full screen**.
- New: Look at the header at the top. It shows the document's title, a line with its type and version, a label such as "Draft", and a label that reads "Saved" once your changes are kept. At its right are **Save**, **Delegate** and **More**. Under the header, a line shows the four stages with the stage your document is in marked, a label such as "Build stage", and three buttons: **Outline**, **Ask Dela AI** and **Full screen**.

Change 3, "How to use it", step 5.
- Old: When a suggested edit waits, the outline marks its section with **Suggested edit**. Click that section. Under the section's text is a card headed **Dela AI suggested edit**, or **Suggested edit from** and a person's name. It shows the note, the wording **Now, in this document** at the left and the wording **Proposed** at the right.
- New: When a suggested edit waits, the outline marks its section with **Suggested edit**. Click that section. Under the section's text is a pink card headed **Dela AI suggested edit**, or **Suggested edit from** and a person's name. It shows a note that says what would change. Click **Show the change** in the card to see the wording **Now, in this document** at the left and the wording **Proposed** at the right.

Change 4, "How to use it", two steps added at the end, as steps 11 and 12.
- New step 11: To format text, click in one of the longer text boxes of the document, choose the words, and click **B** (bold), **I** (italic), **U** (underline), **• List** or **Link** in the bar above the document. **Undo** takes back your last change.
- New step 12: Click **More** at the top right to open **Comments**, **Activity**, **Versions**, **Files** or **Details**. On any of those pages, click **← Back to the document** to return.

Change 5, "If something goes wrong", one line replaced and one line added.
- Old: A suggested edit shows on the **Review** tab and not in the document: it changes a part that this kind of document does not show as a section. Decide it on the **Review** tab.
- New: A suggested edit card sits above the first section and says it changes a part this kind of document does not show: click **Reject** to clear it, then ask Dela AI again and name one of the sections in the outline.
- New line: A formatting button says to click in the text first: the cursor is not in a text box. Click in the text, choose the words, and click the button again. Short boxes such as a title or a role take plain words only.

### Check whether someone new could follow a document
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- For: attorneys
- Shows only when: switch independent_review is on
- File in this project: docs/help/articles/attorney/independent-review.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/independent-review.md)

Change 1, "How to use it", step 6.
- Old: Read the result at the top of the card: "Needs essential information", "Needs clarification", "Ready for attorney review" or "Review incomplete".
- New: Read the result at the top of the card: "Needs essential information", "Needs clarification", "Ready for attorney review" or "Review incomplete". When the score is turned on for your account, a box headed "Independent AI assessment" shows a number out of 100 with the result beside it. Rest the pointer on the small "i" next to the number, or click **How the score is worked out**, to see the rule.

Change 2, "Related", one line added at the end.
- New line: [How the independent review score is worked out](help:independent-review-score)

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The page is on for the Lawfecta Team only, and its screenshots are taken once Stacey's check passes, so they show the screen members will get.

## 8. Consistency check
- The list above is the real difference in docs/help/articles between the last released version (79bfab5f) and this one (git diff).
- Button and label names were checked against the rendered screen in the browser tests (tests/pw/playbooks-test.js): "More", "Comments", "Activity", "Versions", "Files", "Details", "← Back to the document", "Show the change", "Accept", "Reject", "Independent AI assessment", "How the score is worked out", "Run independent review", "Review again".
- The weights are read from the setting review.independent.weights.
