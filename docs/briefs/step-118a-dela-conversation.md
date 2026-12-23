# Feature brief: Ask DELA builds a playbook as a conversation

Step: 118a (the first of three releases; 118b is the "Try DELA" box for the homepage, 118c the hand-off after sign-up)
Spec references: step 45 (the one next question), step 77 and 78 (the Ask DELA screens), step 79 (screenshots), step 2 (the recorder), step 96b-2 (reading a tool's help pages), step 2d (the document standard and its quality panel)
Status: approved to build. Stacey 2026-12-11 approved the plan ("approved, all as suggested") and added: "as stated right now the ai with DELA isnt converational. the ai should evaluate what attorneys give to ask Qs to flesh out more so the playbook can be complete but attorneys should be able to just 'generate playbook now' at anytime".

## Who
Attorneys and firm staff in Ask DELA, on every attorney plan. An agency that hires has a Library and gets it too. A freelancer with no Library does not.

## What
The attorney says what they want written down. DELA reads everything it was given (the words, attached files and screenshots, the firm profile, the firm's tools), says back what it understood, and asks about the most useful thing that is still missing. One question at a time, chosen from what the attorney said. There is no fixed list of questions.
- A card at the right, "Your playbook so far", lists the eight parts of a complete playbook and which ones DELA has.
- When the work happens on a screen, DELA offers ways to show it. They appear as buttons under its question: "Record my screen", "Upload screenshots", "Import from Scribe", "Talk", "Paste a tool's help link".
- "Generate playbook now" is under DELA's newest answer and on the card, from the first answer on. One click writes the playbook from the conversation and opens the draft. Parts DELA did not get show in the draft's quality panel.
Done is an attorney with a complete draft who never filled in a form.

## Where
https://www.lawfecta.co/dela?tab=delegate, in a conversation, behind the switch dela_conversation.
Browser: app/dela-app.js (convOn, dwBuild, dwGenerate, dwOffers, dwLinkForm, dwBubble, dwChat), shared/dela-core.js (styles). Server: supabase/functions/api/lib/ai/ask.ts (BUILD_RULES, readBuild), app.ts (aiSend). Database: migration 0280.

## When
DELA starts asking when the attorney describes a process to write down. It stops asking when every part that fits the work is covered, and says so. The attorney can generate at any moment before that.

## Why
Stacey: the chat takes one message and writes a playbook. A playbook written from one message has holes: no tools, no owner for a step, no test for "done". A few good questions fill them, and the attorney who is in a hurry is never held up.

## How it could go wrong
- DELA holds the playbook back until its questions are answered: its rules say never to refuse and never to say the attorney must answer first. The button does not depend on DELA's answer at all.
- The card says DELA has a part it does not have: the card is DELA's own judgment, read in code from one line and limited to eight fixed names. A name outside the list is dropped. The draft's quality panel is the real check.
- DELA's line shows as text: it is removed in code, also when the switch is off.
- A button for something the account does not have: each offered way is shown only when that button exists on this account (recorder, Scribe import, uploads, voice).
- Two clicks on "Generate playbook now" write two playbooks: one request ID until it succeeds; the server answers the second with the same draft.
- No firm profile yet: the draft route needs it once. The attorney is taken to the Library's own form with the chat carried along, as "Save as a playbook draft" did.
- The Library is full, or the DELA actions are used up: the same messages as when drafting from the Library.
- Free questions become free chat: a question is free only when DELA's answer ends with a question about the playbook, only among the first answers of a chat, and only up to a monthly number. Both are settings.
- The attorney pastes a help link behind a login, or a private address: the existing check of pasted links refuses it (step 96b-2).
- Sensitive data in an answer: the client information check runs on every message as before. DELA is told never to ask for client names or sensitive data.
- DELA writes the whole playbook in the chat: its rules say to point to the button, so the playbook goes through the document standard and its checks.

## Help article
"Build a playbook with DELA, one question at a time" (docs/help/articles/attorney/build-a-playbook-with-dela.md): attorneys, all plans, switch dela_conversation, screen Ask DELA.

## Settings and switches it uses
- Switch dela_conversation (new, off).
- ai.conversation.free_questions_per_chat (new, 8) and ai.conversation.free_questions_per_month (new, 60): Claude's suggestion, waiting for Stacey's word.
- Existing: ask_dela_workspace, dela_workspace_v2, document_standard, playbook_library, recorder, scribe_import, file_uploads, ai.chat_history, the DELA actions for drafting a document.

## Questions, and the answers
Stacey answered the plan's nine questions with "all as suggested" on 2026-12-11. The ones that touch 118a:
5. What does the conversation cost in DELA actions? **The questions are free, writing the playbook counts as it does today.**
6. Attorneys only? **Yes.**
Answered by Claude in acceleration mode:
a. A fixed interview or DELA's own judgment? **DELA's judgment** (Stacey's correction): it reads what it has and asks about the gap that matters most.
b. How does the attorney see progress? **A card with the eight parts**, the same eight the document form asks about.
c. Does "Generate playbook now" open the form first? **No. One click writes the draft.** The form only appears when the firm profile is missing.
d. How many questions are free? **8 in one chat, 60 in a month**, both settings. Stacey confirms or changes the numbers.
e. Does an answer with no question count? **Yes, one DELA action, as before.**
f. Does the recorder come back into the chat? **Not in this release.** "Record my screen" opens the recorder, which writes its own playbook. A later release can bring a recording back into the conversation.

## Success looks like
Owner login (stacey@lawfecta.com), Attorney workspace, the switch on the access list:
- A first message "I want a playbook for how we close a matter" gets an answer that says back what DELA understood and ends with one question. The card "Your playbook so far" shows.
- The answer says "This question did not count as a DELA action." and the meter does not move.
- Answering the question gets the next question about something else that is missing. Nothing is asked twice.
- "Generate playbook now" after the first answer opens a draft in the Library with the conversation's content.
- With the switch off, Ask DELA is as before.
