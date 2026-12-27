# Feature brief: Ask Dela AI on the document page, seven fixes from Stacey's review

Step: 125   Spec references: step 119h (the guiding document chat), step 121 (the independent review and its score), step 2e (pictures in documents)
Status: questions answered (Stacey 2026-12-13 for the four that change behaviour or money; Claude for the rest, acceleration mode)

## Who
Attorneys on every plan who write a document (SOP, workflow, playbook, policy) and use "Ask Dela AI" beside it. Firm staff who may edit a document. Freelancers and agencies with a Library use the same chat on their side.

## What
Stacey used the chat on the workflow "New lead intake and consult booking" (2026-12-13) and reported:
1. The document page does not always use the full width of the screen.
2. There is no way to add a picture in the chat: to put it on a step, or to show Dela AI what a screen or a process looks like.
3. She said what should change ("attorney approves, Smith.ai receptionist handles the work, does all steps without attorney oversight") and Dela AI answered "I did not prepare a draft: nothing would change in that part."
4. Menu paths must be optional: a member does not have to add them, and the score is a little lower without them.
5. "No free questions left in this chat" means nothing to a member.
6. She gave the exact Helpwise steps; Dela AI should have checked them, added them and said what else in the document should change. It answered "I could not write that change."
7. The pills under each step are messy. Put them in a toggle.

Done looks like: a member answers Dela AI in plain words and gets a draft that changes every part the answer touches, with what else to look at next; a picture can be added in the chat; paths can stay blank; the page fills the screen; each step shows a tidy folded "Details".

## Where
The document page in the Library (www.lawfecta.co/dela?tab=library, a document open), the "Ask Dela AI" card beside the document, in the pop-out window and in full screen.

## When
Whenever a member works on a document with the chat. No deadlines.

## Why
The chat is the main way members finish a document. A chat that refuses plain answers wastes the member's time and makes Dela AI look broken. Pictures and real paths make SOPs a newcomer can follow, which is what members delegate with Flex Gigs.

## What was wrong in the code
- Issues 3 and 6: a draft could change only one part. When the chat was about a section (a review finding on the steps, or the process owner) and Dela AI wrote one step, the draft was thrown away ("could not write that change"); when the answer belonged to other parts (the roles, the owner and every step's RACI) the draft repeated the chosen part and was thrown away ("nothing would change"). Nothing tried again.
- After the 8 free questions in a chat, Dela AI was forced to write a draft with no question, which made those failures more likely.
- Issue 4: Dela AI wrote "[Add the menu path in your system]" for every unknown path, which counted as an open placeholder and as a missing path, and the independent reviewer could call a missing path "important".
- Issue 1: the document page kept the general page limit of 1120 pixels.
- Issue 7: every field of a step was printed as a pill.

## The build
1. Drafts that work. A draft may change several parts at once (each part checked as before; added together, undone together). A draft for one step is accepted when the chat is about the steps section. When Dela AI's draft cannot be used, Dela AI is told exactly why and tries once more, at no cost; only then does the member see a message. Every draft may name up to 3 other parts the answer affects, shown as "Work on ... next" buttons. Dela AI checks a path or workflow the member gives (order, buttons, gaps), puts it in the step's "Menu path and buttons", and splits it into steps when it is several actions.
2. Free questions. No limit of 8 in one chat: questions from Dela AI are free until the month's 60 are used (Stacey 2026-12-13). After that Dela AI writes drafts from what it knows. The line above the messages explains this in plain words, with a "?" tip.
3. Pictures in the chat. "Picture" beside "Talk" (PNG or JPG; its label for screen readers is "Add a picture"), through the same upload and client information check as pictures in a step. Dela AI sees the picture, and may place it on a step in a draft. Switch doc_chat_pictures.
4. Menu paths optional. Dela AI leaves an unknown path blank. A missing path is an optional item in the checklist and at most an "improvement" in the AI review, so the score drops a little and approval is never blocked. Dela AI asks about paths at most once in a chat, and "Skip paths" is remembered. The box reads "Menu path and buttons (optional)".
5. Step pills. "Attorney decides", "Not confirmed" and a help page link stay in view. Role, System, Where, Handoff, Target, SOP and Rule fold into "Step info (N)" ("Stage info (N)" in a workflow), a short labelled list when opened. It is not called "Details (N)" because "Details" already names the button that opens a step's edit panel, and two "Details" buttons on one step would be confusing (Claude 2026-12-13, built).
6. Full width. The document page uses the whole width of the screen.

## How it could go wrong
- A multi-part draft that quietly weakens an "Attorney decides" flag or moves an attorney's A: checked on the whole result, as for a one-part draft; only the Library administrator may add it.
- A part changed by someone else after the draft was written: the draft is added only when every part still reads as it did (all or nothing).
- Undo after someone else changed one of the parts: refused with what the part reads now, as today.
- A picture with client information: the existing check and blur run before Dela AI or anyone sees it; the sensitive data notice stays under the box.
- A picture from another document or another person: refused by the server.
- Too many pictures: capped per message by a setting; each picture under the size the AI accepts.
- The repair try charging twice: it is free when it fails, and a used draft is counted once.
- A member on their own AI key: pictures go to their key; never to Lawfecta's key.
- Two tabs: drafts are saved once per request id, as today.

## Help article
Revised in help wave 42 (migration 0411_help_step125.sql): "Work on a document with the outline and Ask Dela AI beside it" (docs/help/articles/attorney/editor-workspace.md): the chat's pictures, free questions, drafts that change several parts, the "Work on ... next" buttons, optional menu paths and the folded step details. Revised: "How the score works" (independent-review-score.md): a missing menu path lowers the score a little and never blocks.

## Settings and switches it uses
- ai.conversation.free_questions_per_month (60, unchanged).
- ai.conversation.free_questions_per_chat: no longer used for the document chat (Stacey 2026-12-13).
- documents.chat.max_parts (4): parts one draft may change.
- documents.chat.also_max (3): other parts Dela AI may suggest after a draft.
- documents.chat.images_per_message (3): pictures in one message.
- documents.images.* (existing): picture size and count limits.
- Switch doc_chat_pictures: pictures in the chat. Set to "everyone" at release (Stacey 2026-12-13: "Release when tests pass").

## Questions to make it better
1. After the 8 free questions in a chat, what should happen? Stacey: keep asking; questions stay free until the month's 60 are used; explain it in plain words.
2. When a step has no menu path? Stacey: blank allowed, a small score drop, never blocks.
3. The step pills? Stacey: folded, with a toggle to open.
4. Release? Stacey: release when tests pass.
5. How many parts may one draft change? Claude: 4 (setting documents.chat.max_parts). The Smith.ai answer needs the owner, the roles and the steps.
6. Should the whole steps list count as one part? Claude: yes, as today; a draft that rewrites many steps is one part.
7. Should a failed draft be retried automatically? Claude: once, free, with the exact reason.
8. Should "Work on ... next" change anything by itself? Claude: no. It changes nothing in the document. It opens the chat on that part as the part's ✦ button does, so Dela AI speaks first about that part; the member answers there (built this way, 2026-12-13).
9. Where does a picture go when Dela AI does not place it? Claude: nowhere in the document. It stays in the chat and can be added to a step by hand later.
10. Pictures per message? Claude: 3 (setting documents.chat.images_per_message).
11. Should the paths question come back after "Skip paths"? Claude: not in the same chat; a new chat may ask once.
12. Should the folded details remember being open? Claude: yes, for the open document, until the page is left.

## Success looks like
Owner login (stacey@lawfecta.com), Attorney workspace:
- The document page fills the screen with the outline and the chat open, closed and popped out.
- Each step shows "Step info (N)" folded; opened, it lists Role, System, Where and the rest with labels.
- In the chat, a plain answer that changes the owner, the roles and the steps gives one draft with several parts; "Add to playbook" adds them all; "Undo" takes them all back.
- A path typed in the chat for a step lands in that step's "Menu path and buttons", with "Work on ... next" buttons for related parts.
- "Picture" adds a picture to a message; Dela AI describes it; a draft can put it on a step.
- A step with no menu path can be approved; the score is a little lower, and the AI review lists the path as an improvement.
- The free questions line explains itself; no "in this chat" limit.
