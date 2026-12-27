# Feature brief: from the Dela AI chat to an SOP that feels finished

Step: 142   Spec references: step 118a (the build conversation), step 121 (the independent review), step 119f (the score), step 122 (the guided conversation), step 125 (the chat beside a document)
Status: releases 1 to 3 built behind the switch chat_to_draft (Stacey 2026-12-21: "go"). Release 4 is not built and waits for Stacey's decision on the scale. Answers used are under "Answers used for the build" at the end.

## What Stacey reported (2026-12-21)
She described her intake process to Dela AI, answered its questions, clicked "Generate playbook now", and the draft opened with "50/100, Needs work, See what to fix (11)". After that much chatting it did not feel like progress. Attorneys will leave at this screen.

## What happened in her session (read from the site's database, 2026-12-21)
The document is "Website form intake and consultation booking" (draft, version 1). The chat has 18 messages.

- She gave 9 answers in 11 minutes (19:20 to 19:30 UTC). Each answer waited 10 to 20 seconds for the next question.
- When she clicked "Generate playbook now", the chat itself still listed three open points: what happens after the second unanswered call, what the Filevine note should say, how the intake is marked finished. Nothing on the screen told her that three short answers were left.
- The review ran 30 seconds after the draft was made. All eight review areas came back "covered in part". Eight areas in part is exactly 50 with the scoring rule, whatever the weights.
- The 11 findings, by where they came from:
  - 3 are the chat's own open points, written into the draft as "[To confirm: ...]" and then found by the reviewer. Two of them count as blocking.
  - 1 is a step Dela AI added that she never described ("Mark the intake finished"), with a placeholder in it. It is one of the two blocking findings.
  - 1 is the booking link's location (blocking). The chat asked what the link does and never asked where it is.
  - 1 is "Audience field is empty". She said in her first message that Smith.ai does the work. Nothing carried that into the document.
  - 2 are points she had answered: how a new form is noticed ("It shows up in Filevine") and what may be said on the call (she answered "Not applicable").
  - 4 are points the chat never raised: how to reach the attorney, a declined call or wrong number, forms that arrive after hours, access to the calendar.

## What the site's numbers say (29 scored reviews, 2026-12-12 to 2026-12-21)
- The first score of a draft averages 57 to 60. The highest ever is 83. Four of 29 reviews reached 75. None reached 90, the lowest score for "Ready".
- Six of the eight areas come back "covered in part" in about 9 of 10 reviews (outcome 28 of 29, resources 27, roles 26, exceptions 25, quality 25).
- "Who the document is written for" was empty in 29 of 29 reviews. The reviewer is told to report that as a gap, so every document loses half of the "Outcome and scope" area (7.5 points) before anything else is read.
- A review lists 7 findings on average.

## The five causes
1. **The chat and the reviewer use different lists.** The chat tracks eight parts (trigger, steps, roles, tools, timing, attorney, done, problems). The reviewer scores eight other areas (outcome and audience, start and access, roles and how to reach them, steps, exceptions, timing, quality, resources and where they are). The chat can say "ready" while the reviewer still has six questions.
2. **What the chat knows does not reach the document.** The audience, a "Not applicable" answer, and the fact that an outside service does the work are known in the chat and missing on the page. The reviewer reads only the page (by design, step 121), so it asks again.
3. **The draft makes its own findings.** Open points become placeholders, and Dela AI adds closing steps nobody described. The reviewer then counts each as a gap, often a blocking one.
4. **The scale has three steps.** An area with one small gap and an area that is mostly empty both count half. A first draft lands near 50, and fixing one of two gaps in an area does not move the number.
5. **The screen leads with the deficit.** The first thing after the chat is a low number, an amber "Needs work" and a count of 11. The chat's three leftover questions, the two findings that block and the optional ones all look the same. The way out is one finding at a time: "Work on this with Dela AI", Send, answer, add the draft, eleven times, and the number changes only after a save and a new review.

## Who
Attorneys and firm staff who write a document with Dela AI, on every attorney plan. Agencies that hire use the same pages.

## What
The member describes a process once. When the draft opens, it reads as a good first draft, the screen says what was done, and what is left is a short list they can finish in one sitting of about three minutes. Done: the first score of a chat-built SOP is usually 75 or higher, and the member reaches "Ready for attorney review" without opening findings one by one.

## Where
- Ask Dela AI (https://www.lawfecta.co/dela?tab=ask): the build conversation and "Generate playbook now".
- A document's page in the Library (https://www.lawfecta.co/dela?tab=library): the card "Can someone new follow this?" at the top of "Ask Dela AI", the tabs "Chat" and "Review".
- Admin area: one new report (release 4).

## When
It starts when a member describes work to write down. It ends when the document is approved.

## The plan, in four releases
Each release sits behind the switch chat_to_draft (new, off, then "Access list", then "Everyone").

### Release 1: stop the findings that should never appear
- **Written for.** Dela AI sets the document's "written for" value from the chat (here: Intake specialist) and names the doer consistently. When the chat does not say who does the work, that is one of its first questions.
- **"Not applicable" is written down.** An answer of "Not applicable" or "no special rules" becomes a plain line in the document (for example "No firm script: the receptionist uses the answering service's own greeting"), so the page states it and the reviewer does not ask again.
- **Answers are kept as given.** "It shows up in Filevine" goes into the Trigger section in her words. A test checks that every answer in the chat is in the draft.
- **No invented steps.** Dela AI may not add a closing or tracking step the member did not describe. It may suggest one in the chat.
- **Open points are shown as the chat's leftovers.** A "[To confirm]" point from the chat shows on the card as "3 answers left from your chat" with the three questions, apart from the review's findings, and never as a blocking finding.
- **The card speaks of progress first.** On a first draft: "Your draft is written: 9 steps and 6 decision rules, from your 9 answers." Then what is left, in three groups with their own counts: "Needed before anyone can start", "Worth answering", "Optional". The number stays, under these lines.

### Release 2: finish in the chat, before the draft
- **One list.** The chat checks what it has against the reviewer's eight areas as well as its own eight parts, so "ready" means the same thing in both places.
- **"Quick answers" card.** When the member clicks "Generate playbook now" with points still open, one card shows them all at once (five at most, each a short box or choices to click), with "Write it now" beside it. One screen, one wait, in place of five turns. The button never refuses.
- **Dela AI suggests the usual answer.** For common gaps (a declined call, a wrong number, a form that arrives after hours, how to reach the attorney) the card offers a suggested line with "Use this", "Change it" and "Does not apply". A suggestion the member did not confirm stays marked as Dela AI's suggestion in the draft. Never for a legal deadline, a court rule or an ethics rule.
- **Where things live.** Whenever the member names a link, template, form or folder, Dela AI asks once where it is kept, with "Paste the link" and "I will add it later".

### Release 3: finish after the draft in one pass
- **"Finish this with Dela AI".** One button on the card. Dela AI goes through what is left as one short conversation: one question per point with its suggested answer and the buttons "Use this", "Does not apply" and "Later". "Does not apply" asks for nothing more and writes the stated line.
- **One change, one review.** The answers are added to the document as one change the member accepts once, and the review runs once at the end.
- **Before and after.** The card then reads, for example, "50 to 86. 9 of 11 answered. 2 left for later."

### Release 4: a number that moves, and a way to watch it (needs Stacey's approval of the numbers)
- **A finer scale.** An area "covered in part" counts by its worst open finding: only optional points open, most of its weight; an important gap, a little over half; a blocking gap, a small part. Proposed in settings: 85, 60 and 30 percent. The reviewer stays independent and the weights and the words beside the number do not change.
- **Report in the admin area.** For chat-built documents: how many chats reach a draft, the first score, the score after the finishing pass, minutes from first message to approval, and how many are approved. This shows the drop-off Stacey expects, with numbers.

## Why
The first draft is the moment a new attorney decides whether Dela AI saves time. Members who finish a document can approve it, hand it off and post a Flex Gig from it. Members who stop at "Needs work (11)" do none of that.

## How it could go wrong
- A higher number from softer scoring instead of a better document. Releases 1 to 3 change the document and the path; only release 4 changes the arithmetic, and a blocking gap still caps the words at "Needs work".
- Dela AI's suggested answers taken as the firm's practice. They stay marked as suggestions until the member confirms, and are never offered for legal rules or deadlines.
- "Does not apply" used to silence real gaps. The line is written into the document, so the attorney who approves reads it.
- The quick answers card feeling like a form. Five points at most, every one optional, "Write it now" always there.
- The reviewer learning about the firm through the back door. Nothing from the chat is sent to it; everything goes through the document's own words.
- Sensitive data typed into the new boxes. The notice "Never enter sensitive data" shows on the card and in the pass.
- Two clicks on "Generate playbook now" or "Finish this with Dela AI": one draft, one change (same request id).
- A member out of DELA actions in the middle of the pass: what was answered is kept and added.

## Help article
Revise "How the independent review score is worked out", "Check whether someone new could follow a document" and "Work on a document with the outline and Ask Dela AI beside it". One new article, "Finish a draft with Dela AI", attorney, all plans, switch chat_to_draft.

## Settings and switches it uses
- Switch chat_to_draft (new, off).
- review.independent.weights and review.independent.bands (unchanged).
- New, proposed: review.independent.partial_credit {optional: 85, important: 60, blocking: 30}; documents.chat.quick_answers_max (5); documents.chat.finish_max_parts (12; documents.chat.max_parts stays 4 for the ordinary chat).

## Questions to make it better
1. On a first draft, should the number stay on the card under the progress lines, or stay hidden until the member has done the finishing pass once? Recommended: keep it, under the progress lines.
2. Is one "quick answers" card before the draft acceptable, given your wish of 2026-12-12 for one question at a time? Recommended: yes, only at "Generate playbook now", five points at most, always skippable.
3. May Dela AI suggest the usual answer for common gaps, marked as its suggestion until confirmed? Recommended: yes, never for legal rules or deadlines.
4. Do you approve the finer scale (85, 60, 30 percent of an area's weight)? It changes a number members see, so it waits for your word.
5. Does the finishing pass count as one DELA action or one per answer? This is a plan limit, so it is your decision. Recommended: one for the whole pass.
6. Should "Smith.ai receptionist" style outside services get their own "written for" value (for example "Outside service")? Recommended: yes, added to the list.

## Success looks like
- A chat-built SOP opens with "written for" filled in, no step the member did not describe, and no finding about a point the member answered or marked "Not applicable".
- With points open, "Generate playbook now" shows the quick answers card; "Write it now" still writes the draft at once.
- The card on a first draft leads with what was written, then three groups with counts.
- "Finish this with Dela AI" ends in one change and one review, and the card shows the score before and after.
- Misuse: a second click, sensitive data in a box, "Does not apply" on a blocking gap (written into the document, still shown to the approver), a member with no DELA actions left.
- Target on the site after release 3: a median first score of 75 or more on chat-built SOPs, five or fewer points left at first open, and the finishing pass done in under five minutes.

## Answers used for the build (2026-12-21)
Stacey said "go" with no changes, so the build used the recommended answer to questions 1, 2, 3 and 6.
- Question 4 (a finer scale): not built. It changes a number members see, so it waits for Stacey's words.
- Question 5 (how the finishing pass counts against Dela AI actions): not decided, so no new charge ships (AI review of the step, 2026-12-21). Preparing the quick answers card and preparing the questions of the finishing pass use no Dela AI action: each has its own setting, ai.credits.quick_answers and ai.credits.finish_plan, both 0 and open for Stacey's decision. One member can have them prepared for free 30 times a day (setting documents.chat.free_checks_per_day, proposed); past that the draft is written with no card and the pass asks its questions without suggestions. If Stacey sets a cost above 0, the preparation is skipped when the member's actions would not cover it and the write that follows. Writing the finishing pass into the document counts as one draft in the chat beside a document (setting ai.credits.playbook), as any draft there does today. A pass that only sets who the document is written for uses no action.

## Two more causes found while building
- The server never received what the chat had settled. The page sent the conversation as plain text and nothing else, so "does not apply" and the open points were lost. The draft now reads the saved chat and its build card.
- A long chat lost its newest answers: the page kept the first 20,000 characters. The server now keeps the newest part.

## What it costs today, which the finishing pass replaces
Each fix made in the chat beside a document is one draft (setting ai.credits.playbook) plus a review. Eleven findings fixed one at a time is up to eleven drafts. The finishing pass is one draft.

## What was built
- Switch chat_to_draft (off at release). Settings documents.chat.quick_answers_max, documents.chat.finish_max_parts, ai.credits.quick_answers, ai.credits.finish_plan and documents.chat.free_checks_per_day. Migrations 0720, 0721, 0722 (help wave 84).
- Release 1: the draft reads the chat's build card; "written for" is saved on the document (body.audience) and the review uses it; "Outside service" is a new choice; a point marked not applicable is written as a sentence; open points are marked once as "[To confirm: ...]"; no invented steps; the card says what was written and sorts what is left into four groups.
- Release 2: the card "Quick answers before I write it" after "Generate SOP now" (route POST /ai/chat/quick-answers). It never blocks writing. No suggestion for a legal deadline, court rule, statute or ethics rule.
- Release 3: "Finish this with Dela AI" (routes POST /documents/finish/plan and the finish mode of POST /playbooks/chat): one point at a time, one change, one undo, the score before and after.
- Help: "Finish a draft with Dela AI" (new) and four revised articles.
- Tests: chat_to_draft_test.ts (21), chat_to_draft_finish_test.ts (15), chat_to_draft_test.sql, tests/pw/c2d-quick-test.js (53 checks), tests/pw/c2d-finish-test.js (70 checks).

## Found by the tests after the parts were joined
Undo of a finishing pass left "written for" in place. Fixed before release (lib/documents/guide.ts undoPatch, lib/documents/model.ts carryPeople); the two tests that caught it now pass.

## Changed after the AI review of the step (2026-12-21)
- No new charge: the two preparation calls read their own settings (0), a missing setting turns the feature off, and a daily number caps the free preparations (table ai_free_checks, migration 0721).
- Every text of a finish request that is told to Dela AI goes through the sensitive data check, each answer's title included, and an answer that points at no placeholder or finding of the document is dropped.
- A kept plan of a finishing pass is cleared out after a day and is not handed back once the document has a newer version.
- Not done: giving an action back when the page went on without the quick answers. At 0 nothing is lost. At a cost above 0 it would let a request read the card and then report it as unused, so it is left for the decision on the charge.

## Stacey's decisions (2026-12-23) and fix 1
- Daily number of free preparations: keep 30. Cost of preparing the questions: keep 0. The finishing write: counts as today. Finer score scale: left out for now, decided after real use.
- Her rule for all three: "If they've brought their own key, the AI should run through that and they should be able to use it unlimited." Built in fix 1: on an own key or the firm's key no daily number applies and no action is counted.
- Questions Claude answered for fix 1 (acceleration mode): a score that did not go up is said in words, with both numbers kept (not hidden); the card counts "messages in the chat" (it never counted answers); "Ready to approve." stays true and names the card's open points.
