# Release hand-off: from a chat to an SOP that feels finished, version step 142

Written 2026-12-23. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: quick answers before Dela AI writes a draft from a chat, a review card that says what was written and what is left, and "Finish this with Dela AI"
- Version: step 142 (with step 142 fix 1)
- Where: Lawfecta (www.lawfecta.co), Live
- For: attorneys
- Switch: chat_to_draft, on for everyone since 2026-12-23
- In short: after an attorney clicks "Generate SOP now" in Ask Dela AI, a card named "Quick answers before I write it" can ask up to 5 short questions first, so the draft has fewer gaps. When the draft opens, the card "Can someone new follow this?" first says what was written and what is left, above the score. The button "Finish this with Dela AI" asks about each open point, one at a time, and writes all the answers into the document as one change.
- Page: Ask Dela AI, https://www.lawfecta.co/dela?tab=ask, and the Library, https://www.lawfecta.co/dela?tab=library

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 4
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Finish a draft with Dela AI
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: sort 28, after "How the independent review score is worked out" (sort 27)
- For: attorneys
- File in this project: docs/help/articles/attorney/finish-a-draft-with-dela-ai.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/bold-brown-ve6xjx/docs/help/articles/attorney/finish-a-draft-with-dela-ai.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=finish-a-draft-with-dela-ai
- Summary line: A draft written from a chat opens with what was written and a short list of what is left. Answer a few quick questions before Dela AI writes, then finish the rest in one pass and add it to the document as one change.

## What this guide covers
How to answer the last open points before Dela AI writes your draft, how to read what is left on the card "Can someone new follow this?", and how to finish what is left in one pass.

## What it is
Three things that work together when you write a document from a chat in Ask Dela AI.

**Quick answers before I write it** is a card in Ask Dela AI. It shows when you click "Generate SOP now" (or "Generate policy now" or "Generate playbook now") while points are still open. It lists a few short questions in one place, so you answer them on one screen in place of one chat turn each. Every answer is optional.

The card **Can someone new follow this?**, at the top of **Ask Dela AI** beside the open draft, starts with what was written, for example "Your draft is written: 9 steps and 6 decision rules, from your 9 messages in the chat." Under it, "What is left:" lists what is still open, in up to four groups:

- "3 answers left from your chat": points the chat left open. Each one stands in the document as a marked gap, such as "[To confirm: ...]", "[Attorney to verify: ...]" or "[Add where this lives]".
- "2 needed before anyone can start": gaps the independent review found that would stop a new person from doing the work.
- "5 worth answering": gaps the review found that a new person would ask about, and points to check with a person.
- "1 optional": improvements. The document works without them.

A group with nothing in it is not shown. A review finding about a gap from your chat is counted in the first group only. When nothing is open, the card reads "Nothing is left to answer." The number out of 100 stays on the card, under these lines.

**Finish this with Dela AI** is a button on that card. It opens the finishing pass: Dela AI takes you through what is left, one point at a time, then writes all your answers into the document as one change that you add once.

## Why you would use it
- You see what the chat produced before you see what is missing.
- You answer what is left in one sitting, where before you opened one finding at a time.
- Most answers are one click: Dela AI suggests a usual answer, and "Does not apply" is always there.
- The document changes once and is reviewed once, and the card shows the score before and after.

## How to use it
1. Open **Ask Dela AI** (https://www.lawfecta.co/dela?tab=ask) and describe the work you want written down. Answer Dela AI's questions as in [Build a playbook with Dela AI, one question at a time](help:build-a-playbook-with-dela).
2. Click "Generate SOP now", under Dela AI's newest answer or at the bottom of the card **Your playbook so far** at the right of the page. For a moment the button reads "Checking what is left...".
3. If points are still open, the card **Quick answers before I write it** shows under Dela AI's newest answer. Its first line says how many there are, for example "3 short answers will make the first draft more complete. Each one is optional." If nothing is open, Dela AI writes the draft at once and you go on at step 6.
4. Answer the questions you want to answer. Each question has its own block in the card, and you can answer it in one of four ways: click one of the choices under the question; click **Use this** beside the line that starts "Dela AI suggests:"; type in the box that reads "Type your answer"; or click **Does not apply**. An answered question reads "Your answer:" with your words, or "Marked: does not apply". Click **Change** beside it to answer again.
5. Click **Write it with these answers** at the bottom of the card. To skip the questions, click **Write it now** beside it. Dela AI writes the draft and opens it in your Library. This takes about a minute.
6. In the open draft, find the card **Can someone new follow this?**. It is at the top of **Ask Dela AI**, at the right of the document. You can also get there from your **Library** (https://www.lawfecta.co/dela?tab=library): open the document. On a first draft from a chat the first line says what was written, for example "Your draft is written: 9 steps and 6 decision rules, from your 9 messages in the chat."
7. Read "What is left:" under that line. Each group has its own line with a count, for example "3 answers left from your chat" and "2 needed before anyone can start". The number out of 100 is under these lines.
8. Click **Finish this with Dela AI** in the card. The tab **Chat** under the card shows the finishing pass in place of the chat. While it loads it reads "Dela AI is preparing your questions...".
9. Answer the point on the screen. The line at the top counts them, for example "Point 2 of 9". Under it are the group the point belongs to, the question, and "In:" with the section of the document it is about. Answer in one of these ways: click **Use this** beside "Dela AI suggests:"; click one of the choices; type in the box that reads "Type your answer" and click **Save answer**; click **Does not apply**; or click **Later** to leave the point open for another time. The next point then shows. **Back** returns to the point before.
10. If the document does not say who it is written for, the first point asks "Who will follow this document?". Click the choice that fits, for example "Paralegal" or "Outside service". Dela AI makes no suggestion for this point.
11. After the last point, read the line that sums up your answers, for example "9 of 11 answered. 2 left for later." Click **Write these into the document** under it. **Cancel** closes the pass and changes nothing.
12. Dela AI answers in the chat with one draft that holds all the changes. Read it, then click **Add to playbook** on the draft card. All parts are added together as one new draft version. **Undo** takes all of them back.
13. Wait for the review of the new version. With "Review after every save" on, it runs by itself. With it off, click **Run review again** in the card. The card then shows the score before and after, for example "Was 50 at version 1. Now 86." When the score did not go up, the line says that your answers are in the document and gives both numbers: the review reads the new wording too and can find new points in it.

## The goal
A draft that states every answer you gave, with nothing left under "needed before anyone can start", and a card that shows how far the document came, such as "Was 50 at version 1. Now 86." The document is still a draft. You read it and approve it in the usual way.

## Use it to full capacity
- Answer the quick answers card before the draft is written. A point answered there is in the first draft and never shows as a gap.
- Use "Does not apply" for a point that truly has no place in your firm's work. It is one click and asks for nothing more.
- Read Dela AI's suggestion before you use it. It is a usual answer for work of this kind. Change the words if your firm does it differently: type your own answer in the box.
- Click **Later** for a point you need to ask someone about. It stays in "What is left:", and you can run **Finish this with Dela AI** again when you know the answer.
- Start with the first two groups. "Answers left from your chat" and "needed before anyone can start" are what a new person would be stopped by.
- The first point of the pass can set who the document is written for. The review then reads the document as that person would. You can change it later on the tab **Review**, under **How Dela AI reviews this document**.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. The line "Never enter sensitive data. What counts" shows on the quick answers card and in the finishing pass. Answer with made-up examples, never with a client's details.
- Dela AI's suggestion is a suggestion until you use it. Only an answer you clicked, typed or marked goes into the document. A point you did not answer stays open.
- Dela AI never suggests a legal deadline, a court rule, a statute or an ethics rule. For such a point there is no "Dela AI suggests:" line. Type the answer yourself, or leave it for the attorney to verify.
- "Does not apply" is written into the document as a plain sentence at the place it belongs. Whoever approves the document reads that sentence and can disagree with it.
- The review still reads only the document. Nothing from your chat or from the finishing pass is given to the reviewer. An answer counts in the review because it is now written on the page.
- Nothing is added to the document until you click **Add to playbook**. Adding saves a new draft version. It approves nothing.
- Writing your answers into the document counts against your Dela AI actions as one change in the chat beside a document does. Today, preparing the questions, on the quick answers card and at the start of the pass, does not use a Dela AI action. On Lawfecta's AI, the questions are prepared a set number of times a day.
- With your own AI key, the questions and the writing run on your key. No Dela AI action is counted, and the daily number does not apply.
- The before and after line shows only when an earlier version of the document was reviewed with a score, and the newest review is of the document as it stands now.
- **Finish this with Dela AI** shows only when you may edit the document, something is left, and the review on the card is of the document as it stands now.

## If something goes wrong
- No quick answers card shows after you click "Generate SOP now": nothing was open, or the questions could not be prepared. Dela AI writes the draft anyway. The button never holds you up.
- You clicked "Generate SOP now" a second time while the card was showing: Dela AI writes the draft at once. One draft is written, never two.
- The draft could not be written after you answered the quick answers: your answers are kept. Click **Write it with these answers** again.
- The pass says "Nothing is left to answer." and closes: every point is answered or set aside. There is nothing to do.
- The pass shows questions with no "Dela AI suggests:" line on any of them: the suggestions could not be prepared this time. Answer in your own words. Questions that come without suggestions do not use a Dela AI action.
- A message says your Dela AI actions are used up when you click **Write these into the document**: your answers are kept on the screen. The message says what your plan includes and how to get more. Click the button again when you have actions.
- There is no **Finish this with Dela AI** button: the card says the document changed since the review. Click **Run review again**, then look at the card again. The button is also not there when you can read the document but not edit it, or while a review is running.
- The card has no line that starts "Your draft is written:": that line shows only on the first version of a document that was made from a chat.

## Related
- [Build a playbook with Dela AI, one question at a time](help:build-a-playbook-with-dela)
- [How the independent review score is worked out](help:independent-review-score)
- [Check whether someone new could follow a document](help:independent-review)
- [Work on a document with the outline and Ask Dela AI beside it](help:editor-workspace)

## 4. Articles to revise

### How the independent review score is worked out
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/independent-review-score.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/bold-brown-ve6xjx/docs/help/articles/attorney/independent-review-score.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=independent-review-score
- Why: the article now names the quick answers card, the lines "Your draft is written" and "What is left:", and "Finish this with Dela AI"

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | (new line, nothing before) | When the line "What is left:" shows on the card, it stands above the number and sorts what is still open into up to four groups: "answers left from your chat" (points the chat left open, marked in the document, for example "[To confirm: ...]"), "needed before anyone can start" (blocking findings), "worth answering" (important findings and points to check with a person) and "optional" (improvements). On the first version of a document made from a chat, a line above it says what was written, for example "Your draft is written: 9 steps and 6 decision rules, from your 9 answers." These lines change nothing in how the number is worked out. See [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai). |
| How to use it, step 4 | 4. Read the card: the number out of 100, and beside it the words, such as "Nearly ready". | 4. Read the card: the number out of 100, and beside it the words, such as "Nearly ready". When "What is left:" shows above the number, read it first. Each of its lines counts one group of open points, for example "2 needed before anyone can start". |
| How to use it, step 8 | (new line, nothing before) | 8. When **Finish this with Dela AI** shows in the card, you can click it in place of fixing each area yourself. Dela AI asks about what is left, one point at a time, and writes all your answers into the document as one change that you add once. After the next review, a line above the number shows the score before and after, for example "Was 50 at version 1. Now 86." |
| Use it to full capacity | (new line, nothing before) | - Say who the document is written for. A document that does not say so loses part of the "Outcome and scope" area. When "What is left:" shows on the card, Dela AI fills this in from your chat when you said who does the work, and the finishing pass asks "Who will follow this document?" first when it is still empty. You can also pick it on the tab **Review**, under **How Dela AI reviews this document**. "Outside service" is one of the choices, for work an answering service or another outside provider does. |
| Rules and common mistakes | (new line, nothing before) | - The line "Was 50 at version 1. Now 86." (with your own numbers) compares the newest review with the newest earlier review of the same document that has a score. It does not show while the number on the card is from an earlier version. |
| Related | (new line, nothing before) | - [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai) |
| How to use it, step 8 | 8. When **Finish this with Dela AI** shows in the card, you can click it in place of fixing each area yourself. Dela AI asks about what is left, one point at a time, and writes all your answers into the document as one change that you add once. After the next review, a line above the number shows the score before and after, for example "Was 50 at version 1. Now 86." | 8. When **Finish this with Dela AI** shows in the card, you can click it in place of fixing each area yourself. Dela AI asks about what is left, one point at a time, and writes all your answers into the document as one change that you add once. After the next review, a line above the number shows the score before and after, for example "Was 50 at version 1. Now 86." When the score did not go up, the line says that your answers are in the document and gives both numbers. |

Steps added or removed: see the rows marked "(new line, nothing before)" or "(line removed)". No other step changed.

### Check whether someone new could follow a document
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/independent-review.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/bold-brown-ve6xjx/docs/help/articles/attorney/independent-review.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=independent-review
- Why: the article now names the quick answers card, the lines "Your draft is written" and "What is left:", and "Finish this with Dela AI"

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 4 | 4. Click **How Dela AI reviews this document**, just above **About this review**, to open it. In the box **Who will follow this document?**, pick who will follow this document, for example "Paralegal". Leave it on "Not stated" if it is for anyone qualified. The switch **Review after every save** in the same part reviews the document each time it is saved. | 4. Click **How Dela AI reviews this document**, just above **About this review**, to open it. In the box **Who will follow this document?**, pick who will follow this document, for example "Paralegal", or "Outside service" when an answering service or another outside provider does the work. Leave it on "Choose who (recommended)" if it is for anyone qualified. When "What is left:" shows on the card at the top of Ask Dela AI, a document written from a chat can already say who it is written for, and the review uses that when you pick nothing here. The switch **Review after every save** in the same part reviews the document each time it is saved. |
| How to use it, step 7 | 7. Read **What to fix**. The number beside the heading counts the findings that are still open. They are grouped under "Blocking", "Important", "Check with a person" and "Improvement", in that order. The first blocking finding is open. Click any other finding to open it. An open finding names the section, shows under "What the document says" the words it is about (or says that nothing in that part covers the point), under "A new person would ask" the question, and under "What to add" what the document needs to state. | 7. Read **What to fix**. The number beside the heading counts the findings that are still open. They are grouped under "Blocking", "Important", "Check with a person" and "Improvement", in that order. The first blocking finding is open. Click any other finding to open it. An open finding names the section, shows under "What the document says" the words it is about (or says that nothing in that part covers the point), under "A new person would ask" the question, and under "What to add" what the document needs to state. A finding with the small tag "From your chat" beside its group is about a point your chat left open, which stands in the document as a marked gap such as "[To confirm: ...]". |
| How to use it, step 9 | 9. Click **Work on this with Dela AI** on a finding to hand it to Ask Dela AI. The tab **Chat** opens with the finding ready in the message box, and the page moves to the finding's section. Click **Send**. Dela AI knows your firm, so it can propose the missing words as a suggestion. Nothing changes until you accept it. **Work through these with Dela AI**, at the top of **What to fix**, does the same for the first blocking finding, or for the first finding when none is blocking. | 9. Click **Work on this with Dela AI** on a finding to hand it to Ask Dela AI. The tab **Chat** opens with the finding ready in the message box, and the page moves to the finding's section. Click **Send**. Dela AI knows your firm, so it can propose the missing words as a suggestion. Nothing changes until you accept it. **Work through these with Dela AI**, at the top of **What to fix**, does the same for the first blocking finding, or for the first finding when none is blocking. When **Finish this with Dela AI** shows in the card **Can someone new follow this?** at the top of Ask Dela AI, click it to fix the findings in one pass in place of one finding at a time: Dela AI asks about each open point in turn and writes all your answers into the document as one change. See [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai). |
| Related | (new line, nothing before) | - [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai) |

Steps added or removed: see the rows marked "(new line, nothing before)" or "(line removed)". No other step changed.

### Work on a document with the outline and Ask Dela AI beside it
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/editor-workspace.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/bold-brown-ve6xjx/docs/help/articles/attorney/editor-workspace.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=editor-workspace
- Why: the article now names the quick answers card, the lines "Your draft is written" and "What is left:", and "Finish this with Dela AI"

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 4 | 4. In **Ask Dela AI**, at the right of the page, the card **Can someone new follow this?** is at the top. If the document has no review yet, click **Run review** in it to have the document checked. After a review it shows the result, and **See what to fix** opens the list. Under the card, the tab **Chat** is open. In an empty chat the message box is near the top, with buttons under it to start: **Make this more specific**, **Find what is missing**, **Add a section** and, when the review found something, **Fix what the review found**. Click one, or type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one. | 4. In **Ask Dela AI**, at the right of the page, the card **Can someone new follow this?** is at the top. If the document has no review yet, click **Run review** in it to have the document checked. After a review it shows the result, and **See what to fix** opens the list. When **Finish this with Dela AI** shows in the card, it takes you through what is left one point at a time and adds your answers as one change (see [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai)). Under the card, the tab **Chat** is open. In an empty chat the message box is near the top, with buttons under it to start: **Make this more specific**, **Find what is missing**, **Add a section** and, when the review found something, **Fix what the review found**. Click one, or type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one. |

Steps added or removed: see the rows marked "(new line, nothing before)" or "(line removed)". No other step changed.

### Build a playbook with Dela AI, one question at a time
- Category: Attorney FAQs
- Section: Dela AI: Ask Dela AI
- File in this project: docs/help/articles/attorney/build-a-playbook-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/bold-brown-ve6xjx/docs/help/articles/attorney/build-a-playbook-with-dela.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=build-a-playbook-with-dela
- Why: the article now names the quick answers card, the lines "Your draft is written" and "What is left:", and "Finish this with Dela AI"

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 8 | 8. Click "Generate SOP now" or "Generate policy now" whenever you are ready. The button is under Dela AI's newest answer and at the bottom of the card. Dela AI writes the playbook and opens the draft in your Library. This takes about a minute. | 8. Click "Generate SOP now" or "Generate policy now" whenever you are ready. The button is under Dela AI's newest answer and at the bottom of the card. Dela AI writes the playbook and opens the draft in your Library. This takes about a minute. When the card **Quick answers before I write it** shows under Dela AI's newest answer after your click, points are still open: go on at step 9. Otherwise you are done here. |
| How to use it, step 9 | (new line, nothing before) | 9. In the card **Quick answers before I write it**, answer the questions you want to answer. Every one is optional. For each question, click one of its choices, click **Use this** beside the line that starts "Dela AI suggests:", type in the box that reads "Type your answer", or click **Does not apply**. Click **Change** beside an answered question to answer it again. Then click **Write it with these answers** at the bottom of the card. **Write it now**, beside it, writes the playbook without the answers. |
| Use it to full capacity | (new line, nothing before) | - When the card **Quick answers before I write it** shows, a few clicks there save you fixes later: a point answered on the card is written into the first draft. A point you leave open is marked in the draft, for example "[To confirm: ...]", and you can finish it there (see [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai)). |
| Rules and common mistakes | (new line, nothing before) | - On the card **Quick answers before I write it**, Dela AI's suggestion is a suggestion until you click **Use this**. Dela AI never suggests a legal deadline, a court rule, a statute or an ethics rule. **Does not apply** is written into the playbook as a plain sentence, so whoever approves it can read it. Today, preparing the card does not use a Dela AI action. Writing the playbook counts as it always has. |
| If something goes wrong | (new line, nothing before) | - The button reads "Checking what is left..." after your click: Dela AI is looking for open points. If there are none, or the check does not work, it writes the playbook at once. |
| Related | (new line, nothing before) | - [Finish a draft with Dela AI](help:finish-a-draft-with-dela-ai) |

Steps added or removed: see the rows marked "(new line, nothing before)" or "(line removed)". No other step changed.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
None. The five articles of this release have no screenshot of the new card or the finishing pass yet.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help for step 142 (commits ba33fbdf to be837507, and f2ce9f51 to the released commit 971c0d6c): one new article, four revised, no image changed.
- [x] Every button and box name matches the screen (checked against app/dela-app.js and the browser tests tests/pw/c2d-quick-test.js and tests/pw/c2d-finish-test.js).
- [x] Every number comes from settings and matches config/decisions.json: up to 5 quick questions (documents.chat.quick_answers_max). The articles name no price or fee.
- [ ] Every category and section name matches this project: taken from earlier hand-off documents for the same articles. The section of "Build a playbook with Dela AI, one question at a time" was named two ways in earlier hand-offs, so check it where the article sits today.
- [ ] Every screenshot shows the released version: no screenshots yet.
