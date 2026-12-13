# Release hand-off: a conversation with Dela AI, the document workspace and the independent review, version steps 118a, 119a, 119b and 121

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: three parts for attorneys. (1) Ask Dela AI builds a playbook as a conversation, with "Generate playbook now" at any time. (2) A workspace around an open document: "Outline" at the left, "Ask Dela AI" at the right with the tabs "Chat", "Review" and "Checklist", four stages above the document and "Full screen". (3) The card "Can someone new follow this?" runs an independent review by a reviewer that is given only the document's own words.
- Version: steps 118a, 119a, 119b and 121
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: dela_conversation, editor_workspace and independent_review. Each is off for members and on for the Lawfecta Team only (state "staff"), for testing. A fourth switch, independent_review_score (a score out of 100), is off for everyone.
- In short: an attorney describes a task, Dela AI asks about what is missing one question at a time, and the attorney generates the playbook whenever they like. An open document can be worked on with its outline and Ask Dela AI beside it. Before approving or delegating, the attorney can ask an independent reviewer whether a new person could follow the document from the page alone.
- Page: Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate) and the Library (https://www.lawfecta.co/dela?tab=library)
- Numbers, read from settings: questions that complete a playbook are free up to 8 in one chat and 60 in a month (settings ai.conversation.*, waiting for Stacey's confirmation). The articles do not state these numbers.

## 2. Summary of changes
- Articles to create: 3 (each is published only when its switch is turned on for everyone)
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Build a playbook with Dela AI, one question at a time
- Category: Platform Overview
- Section: Dela AI
- Place in the order: after "Ask Dela AI" (slug ask-dela)
- For: attorneys
- Shows only when: switch dela_conversation is on (publish it in the outside knowledge base when Stacey turns the switch on for everyone)
- File in this project: docs/help/articles/attorney/build-a-playbook-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/build-a-playbook-with-dela.md)
- Summary line: Tell Dela AI what you want written down. It asks about what is missing, one question at a time, and you can click "Generate playbook now" whenever you like.

## What this guide covers
How to turn a task into a playbook by talking it through with Dela AI, and how to generate the playbook at any point.

## What it is
A conversation in Ask Dela AI. You describe a task your firm does. Dela AI says back what it understood and asks about the most useful thing it still does not know. It asks one question at a time and picks each question from what you told it. A card at the right, **Your playbook so far**, shows which parts of a complete playbook Dela AI has.

## Why you would use it
- A playbook written from one sentence has holes. A few short answers fill them.
- You do not fill in a form. Most answers are a few words or one click.
- You are never held up. **Generate playbook now** works from the first answer on.

## How to use it
1. Open **Ask Dela AI** (https://www.lawfecta.co/dela?tab=delegate).
2. In the message box in the middle of the page, type the task you want written down. For example: "I want a playbook for how we close a matter." Click **Send**.
3. Read Dela AI's answer. It says what it understood and ends with one question. Under the question you may see suggested answers. Click one to put it in the message box, or type your own, then click **Send**.
4. When the work happens on a screen, Dela AI offers ways to show it under **Show Dela AI instead of typing**: **Record my screen**, **Upload screenshots**, **Import from Scribe**, **Talk**, or **Paste a tool's help link**. Use one, or keep typing.
5. Look at the card **Your playbook so far** at the right of the page. Each part says "Dela AI has this" or "Not yet".
6. Click **Generate playbook now** whenever you are ready. The button is under Dela AI's newest answer and at the bottom of the card. Dela AI writes the playbook and opens the draft in your Library. This takes about a minute.

## The goal
A draft playbook in your Library that already names your tools, who does each step, what the attorney decides and what done looks like. You review it and approve it there. Nothing is approved or shared from the chat.

## Use it to full capacity
- Answer in your own words. Dela AI asks about what you left vague, so a short honest answer is enough.
- If Dela AI got something wrong, click **Correct Dela AI's understanding** under its answer and say what is different.
- Paste the help link of a tool Dela AI does not know. The tool joins your firm's tools, Dela AI reads its public help pages, and the steps of your playbook name the real menus.
- Generate early if you are short on time. Parts Dela AI did not get show in the draft's quality panel, and you can add them there later.
- A question Dela AI asks to complete your playbook does not count as a Dela AI action, up to a limit in each chat and each month. Writing the playbook counts as it always has. You still need at least one Dela AI action left for Dela AI to answer at all.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Describe the process with made-up examples.
- Dela AI does not write the full playbook in the chat. The button writes it, so it goes through your firm's document standard and its checks.
- A help link must be a public help or support page. A page behind a login is refused.
- The first playbook asks for your firm profile once. Dela AI takes you to that form and keeps your conversation.

## If something goes wrong
- "Fill in your firm profile first. Dela AI asks it once.": save the firm profile on the page that opens, then draft from there. Your chat is carried along.
- A message that your Library is full, or that your Dela AI actions are used up: the page says what your plan includes and how to get more.
- Dela AI asks about something you already said: click **Correct Dela AI's understanding** and say so, or click **Generate playbook now**.

## Related
- [Create a document](help:create-a-document)
- [Record a process](help:record-a-process)
- [Import from Scribe](help:import-from-scribe)
- [Your firm's tools](help:your-firms-tools)
- [Check a document's quality](help:quality-check)

### Check whether someone new could follow a document
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after "Check a document's quality" (slug quality-check)
- For: attorneys
- Shows only when: switch independent_review is on (publish it in the outside knowledge base when Stacey turns the switch on for everyone)
- File in this project: docs/help/articles/attorney/independent-review.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/independent-review.md)
- Summary line: The card "Can someone new follow this?" runs an independent review. A reviewer that knows nothing about your firm reads the document's own words and lists what a new person could not do from the page.

## What this guide covers
How to run the independent review on a document, read what it found, fix a gap with Ask Dela AI, and set aside a finding that does not apply to your firm.

## What it is
Dela AI has two readers with two jobs. **Ask Dela AI** knows your firm and helps you write. The **independent review** knows nothing about your firm. It is given only this document's own text as last saved, the names of its sections, and who you say it is written for. It is never given your firm profile, your firm's tools, Dela AI's chats, other documents, comments or earlier reviews. It reads the page as a qualified person on their first day would, and reports what they could not do from the page alone. It changes nothing in your document.

## Why you would use it
- You know your firm too well to see what the page leaves out. The reviewer does not.
- You find the gaps before a freelancer or a new hire does.
- Each gap comes with the question a new person would ask, so you know what to write.

## How to use it
1. Open your **Library** (https://www.lawfecta.co/dela?tab=library) and open a document.
2. Find the card **Can someone new follow this?** with the badge "Independent review". With the outline and Ask Dela AI beside the document, it is in **Ask Dela AI** at the right, on the tab **Review**. Otherwise it is in the column at the right of the document.
3. Read **What the reviewer is given** on the card. It says how much of the document is sent and what is left out, such as pictures.
4. In the box **Written for**, pick who will follow this document, for example "Paralegal". Leave it on "Not stated" if it is for anyone qualified.
5. Click **Run independent review**. If you have changes that are not saved, the button reads **Save and review** and saves first.
6. Read the result at the top of the card: "Needs essential information", "Needs clarification", "Ready for attorney review" or "Review incomplete".
7. Read each finding. It names the section, quotes the words it is about (or says that nothing in that part covers the point), says why it matters, gives the question a new person would ask, and says what the document needs to state. Findings marked "Blocking" come first.
8. Click **Go to section** on a finding to move the page to that section.
9. Click **Ask Dela AI to help fix this** to hand the finding to Ask Dela AI. Dela AI knows your firm, so it can propose the missing words as a suggestion. Nothing changes until you accept it.
10. If a finding does not apply to your firm, click **Does not apply**, type why, and click **Save reason**. The finding stays on the record with your reason.
11. After you edit the document, the card says the review is out of date. Click **Review again**.

## The goal
A document a qualified stranger can follow from the page alone, checked by a reader who cannot fill the gaps from what your firm already knows.

## Use it to full capacity
- Run it before you send a document for review and again before you delegate the work.
- Open **How each area did** at the bottom of the card to see the eight areas the reviewer checks: outcome and scope, start and what must be in place, roles and authority, steps and order, exceptions and escalation, timing, quality and completion, and resources.
- Use the question under each finding as the first line of your fix: answer it in the document.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords.
- "Ready for attorney review" is not an approval. Read the document yourself, then approve it in the usual way.
- The reviewer reads words only. It does not open links, files or pictures, so a step that depends on a picture needs the words too.
- A review counts as one Dela AI action. A document that is too short to review is not sent and uses no action.

## If something goes wrong
- The card says "Review incomplete": the document is too short, or the reviewer's answer could not be used. Add the steps and click **Review again**.
- The card says the review is out of date: the document changed after the review. Click **Review again**.
- You have no Dela AI actions left: the card tells you. Your earlier review stays on the card.

## Related
- [Work on a document with the outline and Ask Dela AI beside it](help:editor-workspace)
- [Check a document's quality](help:quality-check)

### Work on a document with the outline and Ask Dela AI beside it
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after "Check whether someone new could follow a document"
- For: attorneys
- Shows only when: switch editor_workspace is on (publish it in the outside knowledge base when Stacey turns the switch on for everyone)
- File in this project: docs/help/articles/attorney/editor-workspace.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/kind-hawking-94js0v/docs/help/articles/attorney/editor-workspace.md)
- Summary line: An open document shows an outline at the left and Ask Dela AI at the right, with the tabs "Chat", "Review" and "Checklist". Two buttons show or hide them, and "Full screen" gives the document the whole screen.

## What this guide covers
How to move around a document with the outline, keep Ask Dela AI beside the page, and choose how much of the screen the document gets.

## What it is
A layout for an open document in your Library. The document is in the middle. **Outline** at the left lists its sections. **Ask Dela AI** at the right has three tabs: **Chat** (the chat about this document), **Review** (suggested edits and the check as someone new) and **Checklist** (the quality panel, with what must be fixed before approval, and its buttons). A line above the document shows where it stands: **Build**, **Review**, **Approve**, **Delegate**.

## Why you would use it
- You jump to a section with one click.
- You ask Dela AI about the document without leaving the page you are editing.
- You hide what you do not need and write with the whole screen.

## How to use it
1. Open your **Library** (https://www.lawfecta.co/dela?tab=library) and open a document.
2. Look at the line above the document. At the left it shows the four stages, and the stage your document is in is marked. At the right are three buttons: **Outline**, **Ask Dela AI** and **Full screen**.
3. In **Outline**, at the left of the page, click a section name. The page moves to that section. The section you are reading is marked as you scroll. A section with nothing in it says "Empty".
4. In **Ask Dela AI**, at the right of the page, the tab **Chat** is open. Type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one.
5. Click the tab **Review** to see the suggested edits that wait for you and the card **Can someone new follow this?**. A number on the tab says how many items wait.
6. Click the tab **Checklist** to see the quality panel: what is missing, what must be fixed before approval, and the buttons to save, send for review and approve. A number on the tab says how many items block approval.
7. Click **Outline** or **Ask Dela AI** in the line above the document to hide that part. Click it again to bring it back. This gives four ways to see the page: both, outline only, Ask Dela AI only, or the document alone.
8. Click **Full screen** to hide Dela AI's menus and give the document the whole screen. Click **Exit full screen**, or press Esc, to go back.

## The goal
You write and review in one place: the document in the middle, the map of it at the left, and Dela AI at the right when you want help.

## Use it to full capacity
- Dela AI remembers which parts you show, in this browser, for the next document you open.
- On a small screen, **Outline** and **Ask Dela AI** open over the document one at a time. Click **Close** in the part, or pick a section, to return to the document.
- A message you are typing to Dela AI stays in the box while you edit the document or look at the other tabs.
- With **Ask Dela AI** hidden, the quality panel and the card **Can someone new follow this?** show beside the document instead.
- Use the outline's "Empty" marks as a to-do list before you send the document for review.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. This holds in the document and in Ask Dela AI.
- The four stages show where the document stands. They do not approve anything. Approval is still the author's or a Library administrator's click on **Approve**.
- Hiding **Ask Dela AI** does not delete the conversation.

## If something goes wrong
- Your browser does not go to full screen: Dela AI still hides its menus around the document. Click **Exit full screen** to bring them back.
- The outline does not show: click **Outline** in the line above the document.
- Your changes were not saved: the page says so at the top, next to the document's version. Click **Save**.

## Related
- [Create a document](help:create-a-document)
- [Check a document's quality](help:quality-check)
- [Build a playbook with Dela AI, one question at a time](help:build-a-playbook-with-dela)

## 4. Articles to revise
None.

Note for later: when the switch independent_review is turned on for everyone, the articles "Check a document's quality" (quality-check) and the handoff kit article still describe the earlier button "✦ Check as someone new". They are correct while the switch is off. Their revision will be listed in the hand-off document of the release that turns the switch on.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
None. The three features are on for the Lawfecta Team only, and screenshots are taken from the site once Stacey's check has passed. They will be listed in the hand-off document of the release that turns each switch on.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (three new files, no changed files, no pictures).
- [x] Every button and box name matches the screen (checked against app/dela-app.js and the browser tests).
- [x] Every number comes from settings and matches config/decisions.json.
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [ ] Every screenshot shows the released version: no screenshots in this release.
