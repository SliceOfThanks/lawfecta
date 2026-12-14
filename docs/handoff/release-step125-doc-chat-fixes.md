# Release hand-off: Ask Dela AI beside a document, seven fixes, version step 125

Written 2026-12-13. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the code of step 125.
Categories and sections are named exactly as the help articles in this project name them.
Released 2026-12-14 as commit 23ec8a537f806dd11533f550fd84235f0d57ce19 (with step 112b), api function 242, release record 32.

## 1. What was released
- Feature: Ask Dela AI beside a document: drafts that change several parts, pictures in the chat, free questions by the month, optional menu paths, folded step info, full width
- Version: step 125 (23ec8a53)
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: the chat itself is under guided_document_chat (on for everyone). Pictures in the chat are under doc_chat_pictures, set to "everyone" at the release.
- In short: In the chat beside a document, Dela AI can now change several parts of the document in one draft, tries again by itself when a draft does not work, and says which other parts your answer affects. You can show it a picture of a screen. Free questions are counted by the month only. Menu paths are optional. Each step's role, system and the like fold into one button, and the page uses the whole width of the screen.
- Page: your Library (https://www.lawfecta.co/dela?tab=library), open any document

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 2
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
None

## 4. Articles to revise

### Work on a document with the outline and Ask Dela AI beside it
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/editor-workspace.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/intelligent-gates-ylk9cq/docs/help/articles/attorney/editor-workspace.md)
- Why: the chat beside a document gained several-part drafts, "This may also affect:", pictures, free questions by the month, the folded step info, and the page now uses the full width.
- The summary line of the article did not change.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| "What this guide covers" | How to move around a document with the outline, keep Ask Dela AI beside the page, decide a suggested edit right where it applies, and choose how much of the screen the document gets. | How to move around a document with the outline, keep Ask Dela AI beside the page, add a draft from the chat (with pictures, and several parts at once), decide a suggested edit right where it applies, and choose how much of the screen the document gets. |
| "What it is", the last sentences | A suggested edit that waits for you shows in the document, under the section it changes. | A suggested edit that waits for you shows in the document, under the section it changes. The page uses the full width of your screen. |
| "Why you would use it", after the last line | (nothing) | - You show Dela AI a picture of a screen, and it can put the picture on the step where it belongs.<br>- One answer from you can fix several parts of the document at once. |

Steps added: three new steps after step 4. The old steps 5 to 12 become steps 8 to 15, with their wording unchanged.
- New step 5: In the chat, Dela AI may answer with a draft. The draft card shows the new wording, **Show what it replaces** for the wording it replaces, and **Add to playbook** and **Change it**. Click **Add to playbook** to put the draft into the document as a new draft version, or **Change it** and type what to change. Once added, **Undo** puts the part back. A draft can change several parts at once. Its card then says "Changes 3 parts. They are added together and undone together." (with its number) and shows each part with its own wording. **Add to playbook** adds all of them, and **Undo** takes all of them back.
- New step 6: Under a draft, Dela AI may list other parts your answer affects, under "This may also affect:", each with one line on why. Click the button that starts with "Work on" and names the part, for example "Work on Step 4 next", to move the chat to that part. Dela AI then starts on it, as when you click that part's ✦ button.
- New step 7: To show Dela AI a picture, click **Picture** beside **Send** under the message box and choose a PNG or JPG file. The **Review image** window opens: use **Blur** to hide anything private, write a caption, tick "This image contains no client information, passwords or account numbers." and click **Save image**. The picture shows above the message box with an "x" to remove it. Type your message and click **Send**, or click **Send** with the box empty to send the picture alone. You can add up to 3 pictures to one message. Dela AI reads the picture, and can put it on a step in a draft. The picture goes into the document only when you add that draft. A picture you take off with the "x", one the client information check holds, and every picture of a chat you clear with **Clear it** are deleted for good. A short question from Dela AI about a message with pictures is not a free question: on Lawfecta's key it uses 1 Dela AI action, because a picture costs much more to read.

Steps removed: None

Lines added under "Use it to full capacity", after the line that starts "**Details** on a step opens under that step":
- Under each step, its role, system, menu path, handoff and the like are folded into one button, **Step info (3)** (in a workflow, **Stage info (3)**), with the number of facts it holds. Click it to see them as a short list with labels. Click it again to fold them. "Attorney decides" and "Not confirmed" stay in sight.
- When Dela AI needs one more fact, it asks a short question. Those questions are free, up to 60 each month. When 10 or fewer are left, a line above the chat says how many, for example "8 free questions from Dela AI left this month." Click the **?** beside it to read what it means. When they are used, Dela AI writes a draft from what you told it instead of asking, and lists what it assumed. A draft you add uses 1 Dela AI action.
- Give Dela AI a path in your own words, for example "open the right Helpwise inbox > create email > select the saved reply > send". Dela AI checks the order and the buttons, puts the clicks in the step's menu path, and says what else it changes.

Lines added under "Rules and common mistakes", after the line "Hiding **Ask Dela AI** does not delete the conversation.":
- A picture in the chat follows the same rules as a picture in a step: blur names, numbers and anything private before you save it. A picture Dela AI's check thinks may show client information is not added to your message.
- A draft from the chat approves nothing. **Add to playbook** saves a new draft version.

Lines added under "If something goes wrong", at the end:
- The chat says "Dela AI's check thinks this picture may show client information, so it was not added to your message. The picture was deleted.": blur the private parts in **Review image** and add the picture again.
- The chat says "Add at most 3 pictures to one message.": send the message with the pictures you have, then add the next ones to a new message.
- The chat says "Use a PNG or JPG picture.": save the screenshot as a PNG or JPG file and add it again.
- The chat says "A picture is too large for Dela AI to read.": use a smaller picture, for example a screenshot of one part of the screen.
- There is no **Picture** button: pictures in the chat are not turned on for your account yet, or you can read the document but not edit it.

### How the independent review score is worked out
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/independent-review-score.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/intelligent-gates-ylk9cq/docs/help/articles/attorney/independent-review-score.md)
- Why: menu paths are optional. A missing one lowers the score a little and never blocks approval.

Lines added under "Use it to full capacity", at the end:
- Menu paths are optional. A menu path is the clicks and buttons inside a system, for example "Clio Manage > Matters > Dates". A step that names a system but has no menu path lowers the "Resources" area a little: at most it is covered in part, and the finding is an improvement, never a blocking or important one. On the **Checklist** tab it shows under **Suggestions (optional)** as "Menu paths in your systems (optional)". To add one, open **Details** on the step and fill in "Menu path and buttons (optional)", or tell Dela AI the path in the chat.

Lines added under "Rules and common mistakes", after the line that starts "The score measures whether the written instructions are complete":
- A missing menu path never blocks approval. Dela AI never invents one: when you did not give a path, the box stays empty.

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The project is at jsDelivr's size limit, so no new pictures were added.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff from 46e4a48f).
- [x] Every button and box name matches the code of step 125: "Picture", "Send", "Review image", "Blur", "Save image", "Add to playbook", "Change it", "Undo", "Show what it replaces", "This may also affect:", "Work on ... next", "Step info (N)", "Stage info (N)", "Menu path and buttons (optional)", "Menu paths in your systems (optional)", "Suggestions (optional)".
- [x] Every number comes from settings and matches config/decisions.json: 60 free questions a month (ai.conversation.free_questions_per_month), 3 pictures a message (documents.chat.images_per_message). The free questions line shows from 10 left (documents.chat.free_left_show). A message with pictures is never a free question while documents.chat.pictures_free is off (the default).
- [x] Every category and section name matches this project.
- [ ] Every screenshot shows the released version: no screenshots in this release.
