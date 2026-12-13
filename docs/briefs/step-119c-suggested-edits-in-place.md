# Feature brief: suggested edits beside the section they change

Step: 119c (the third of four releases from the handoff "DELA Intelligent SOP Editor", Stacey 2026-12-11; 119a was the layout, 119b the Ask Dela AI pane with its tabs, 119d is asking Dela AI about one section)
Spec references: step 119a (the editor workspace), step 47 and step 75 (change review, the page "Playbook Changes & Version Approval"), step 61 (who approves), step 80 (the document page)
Status: approved to build. Stacey 2026-12-12 approved the plan in this chat ("yes: Step 119c"). Released together with the fixes to the conversation (step 118a) that her check of 2026-12-11 asked for.

## Who
Attorneys and firm staff who open a document in the Library, on every attorney plan, and an agency with a Library. Someone who can only read a document sees that a section has a suggested edit and what it says, with no buttons.

## What
A suggested edit shows in the document, right under the section it changes. The card says who suggested it ("Dela AI suggested edit" or "Suggested edit from" and the person's name), the note, the wording now and the wording proposed, and has "Accept" and "Reject". The outline marks the section "Suggested edit". The "Review" tab of Ask Dela AI keeps the full list.

One suggestion from Dela AI can change several sections. It shows a card at each of them, marked "Part of one suggestion (3 sections)", and each card says that "Accept" and "Reject" decide the whole suggestion.

Nothing about deciding changes. "Accept" saves a new draft version and approves nothing. The same people may decide as today: an editor or the administrator for a Dela AI suggestion; the author or the Library administrator for a comment's suggestion; only the administrator for one that removes an attorney decision.

## Where
The Library, an open document on the "Document" tab (https://www.lawfecta.co/dela?tab=library), with the editor workspace on. In the document itself under each section, in the "Outline" at the left, and on the "Review" tab of "Ask Dela AI" at the right.

## When
Whenever the open document has a suggested edit that is waiting. A suggestion that was made for an older version of the document says so and can only be rejected, because the wording it compared against is gone.

## Why
Stacey's handoff: review belongs next to the words under review. Today the attorney reads a list of suggestions on another tab or another page and has to find the section in their head. With the card under the section, the attorney reads the section, reads the proposal and decides, in one place.

## How it could go wrong
- An attorney could think "Accept" approves the document. Every card says: "Accepting saves a new draft version. It approves nothing."
- A suggestion that changes three sections could be accepted from one card without the attorney seeing the other two. The card says how many sections it changes and that the decision covers all of them, and "See the whole suggestion" opens the "Review" tab.
- Changes the attorney typed and that are not saved as a version yet could be replaced when a suggestion is accepted. "Accept" is refused while there are such changes, with a message that says why. "Reject" changes no wording, so it works, and what was typed is kept.
- Two clicks, or two people deciding at once: the server decides a suggestion once; the second answer is "already decided" and the page reloads.
- A suggestion for a section this document type does not show (for example KPIs): it stays on the "Review" tab only, so nothing is hidden.
- Someone who may not decide sees the card and no buttons, with the line that says who decides. The server refuses the decision in any case.
- Small screens: the card is one column and the two wordings stack.
- The page "Playbook Changes & Version Approval" (step 75) stays. The "Review" tab links to it with "Compare all changes".

## Help article
The existing article "Work on a document with the outline and Ask Dela AI beside it" (docs/help/articles/attorney/editor-workspace.md) gains a section on suggested edits. Switch editor_workspace.

## Settings and switches it uses
Switch editor_workspace (the same switch as 119a and 119b; today on for the Lawfecta Team only). No numbers. No change on the server and no change to the database: the browser already receives each suggestion with the part it changes.

## Questions, and the answers
Acceleration mode: Claude answered these with its recommended choice. Stacey can ask for a change.
1. Its own switch, or the editor workspace's? Answer: the editor workspace's. It is one screen, and a second switch would give a half-built editor.
2. Accept one section of a suggestion that changes several? Answer: no, not in this step. A suggestion is decided whole, as today, because Dela AI wrote its parts to fit together. The card says so before the click.
3. What happens to a suggestion made for an older version? Answer: it says "Made for version N. The document has changed since, so it cannot be accepted." and keeps "Reject" only, so the attorney can clear it. (The plan said "no buttons"; without "Reject" the card could never be cleared.)
4. Colors? Answer: the wording now and the wording proposed in Dela AI's grey boxes, as on the other comparison screens, with the "Changed", "New" and "Removed" labels. No pink.
5. Does the old "Review changes" card stay on the "Review" tab? Answer: the list with "Accept" and "Reject" shows there, and the link to the page "Playbook Changes & Version Approval" stays as "Compare all changes".
6. Should the outline count suggestions per section? Answer: one mark, "Suggested edit", is enough; the "Review" tab has the count.

## Success looks like
- With the switch off, an open document is as before.
- With it on, a waiting suggestion shows under the section it changes, the outline marks that section, and "Review" lists it.
- "Accept" from the card saves one new draft version, approves nothing, and the card is gone. "Reject" removes the card and changes no wording.
- Two fast clicks decide once.
- A suggestion for several sections shows at each, and one decision clears them all.
- Someone who may not decide sees no buttons.
- A suggestion for an older version cannot be accepted.

## After the AI review (issue 58)
Fixed before release: the lock against two fast clicks is on from the click itself; a suggestion from a colleague is treated like one from Dela AI when the page has unsaved changes; the server, not the browser, decides whether a chat is building a playbook; the second try's AI use is always recorded; a question with "e.g." in it is not cut short.
Left open, written down in docs/PLAN.md: browser tests for who sees the buttons (a reader, an editor who is not the administrator), a test that places a card under every kind of section, and a test for the second try failing.
Going back to the version before this one also needs the two help articles put back to their earlier text in the admin Help tab.
