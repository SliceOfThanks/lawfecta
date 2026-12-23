# Feature brief: the editor workspace

Step: 119a (the first of four releases from the handoff "DELA Intelligent SOP Editor", Stacey 2026-12-11; 119b is the Ask DELA pane with its tabs, 119c suggested edits beside the section they change, 119d asking DELA about one section)
Spec references: step 80 (the document page), step 47 (change review), step 55 (the check as someone new), step 60 (the seven-step path), step 61 (who approves), step 2d (the document standard)
Status: approved to build. Stacey 2026-12-11 approved the plan in this chat and decided: the editor is built before the homepage "Try DELA" box; the editor's header shows four stages (Build, Review, Approve, Delegate); the 86/100 score belongs to the "Can someone new follow this?" reviewer, which has its own handoff and its own step; the button "✦ Check as someone new" keeps its name until that step.

## Who
Attorneys and firm staff who open a document in the Library, on every attorney plan. An agency with a Library gets it too. Anyone who can only read a document gets the outline and the stages, with the page read-only as today.

## What
An open document is laid out in three parts. The document is in the middle, as it is today. "Outline" at the left lists the document's own sections; a click goes to a section, the section being read is marked, and a section with nothing in it says "Empty". "Ask DELA" at the right is today's chat about this document. A line above the document shows the four stages with the current one marked, and three buttons: "Outline", "Ask DELA" and "Full screen". The two first buttons give four ways to see the page. Done: the attorney moves around a long document with one click and asks DELA without leaving the page.

## Where
The Library, an open document on the "Document" tab (https://www.lawfecta.co/dela?tab=library). All five document types that use the document page. Checklists have their own page and are unchanged.

## When
It shows when the switch is on and the document uses the document page. The layout the attorney chose is kept in that browser. Full screen ends when the attorney clicks "Exit full screen", presses Esc or leaves the document.

## Why
The handoff's point is that review, questions and writing belong on one screen. Most of its parts already exist in DELA on separate tabs. This step puts the first of them side by side without touching saving, versions or approval, so nothing that works today can break. It makes the playbook a member gets from the conversation (step 118a) pleasant to finish, which is what leads to an approved playbook and then to delegation.

## How it could go wrong
- The stage line could look like an approval. It only reads the document's record: a draft is "Build", a document sent for review is "Review", an approved one is at "Delegate". It has no buttons and changes nothing.
- A redraw of the page could lose what the attorney was typing to DELA. The text is carried over each redraw.
- Full screen could trap the attorney without DELA's menus. Leaving the document, Esc and "Exit full screen" all put the menus back. If the browser refuses its full screen, DELA still hides its own menus and the button still brings them back.
- A small screen cannot hold three columns. Under about 1000px the outline and Ask DELA open over the document one at a time, each with "Close".
- A browser that blocks storage: the layout lasts for the visit and nothing fails.
- Two people in one document: unchanged, the bar "Someone else changed this document" works as before.
- The chat beside the page counts as a DELA action exactly like the "Chat" tab, and refuses sensitive data the same way.

## Help article
"Work on a document with the outline and Ask DELA beside it" (docs/help/articles/attorney/editor-workspace.md), attorneys, every plan, switch editor_workspace.

## Settings and switches it uses
Switch editor_workspace (off). No numbers. No server change: migration 0282 adds the switch, 0283 the help article.

## Questions, and the answers
Acceleration mode: Claude answered these with its recommended choice. Stacey can ask for a change.
1. Which stage is marked for a draft that also has an older approved version? Answer: "Build", because the page being edited is the draft. The approved version, when viewed, shows "Delegate".
2. When is "Approve" marked? Answer: never on its own in this step. A document is either still in review or approved; DELA has no record of "being approved". "Approve" shows as done once the document is approved.
3. Rename "Related links" to "Resources" as in the mockup? Answer: no. The outline uses the section names of the document standard as they are, so the outline and the page always say the same thing.
4. All document types or only SOPs? Answer: all that use the document page.
5. Remember the layout per browser or per account? Answer: per browser, with no server change. Per account can follow if members ask.
6. Section states beyond "Empty" (has a suggested edit, has an open question)? Answer: in step 119c, when a suggestion names its section.
7. Undo and redo buttons, and moving sections? Answer: not built. The browser's own undo works in each box, versions restore a whole document, and the document standard fixes the order of sections.
8. The mockup's colors? Answer: the layout as drawn, in DELA's own colors.

## Success looks like
- With the switch off, an open document is as before.
- With it on: the four stages with the right one marked; the outline lists the document's sections in order; a click goes there and marks it; scrolling marks the section being read.
- "Outline" and "Ask DELA" hide and show their part; the choice is the same after the page is loaded again.
- A message being typed to DELA survives a redraw.
- "Full screen" hides DELA's menus; "Exit full screen" and leaving the document bring them back.
- On a narrow screen both parts start closed and open one at a time over the document.
- Saving, the quality panel, versions and approval behave as before.
