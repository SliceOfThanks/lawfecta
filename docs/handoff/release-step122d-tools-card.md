# Release hand-off: the tools card in Ask Dela AI, version step 122d

Written 2026-12-13. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the tools card of Ask Dela AI was renamed and gained a "Hide" and "Show" toggle, a pill for every tool with an X, clear groups, a tool picker (search, a list by category, "Add tool") and a plain notice for help sites that cannot be read. The page no longer jumps while Dela AI reads a help center.
- Version: step 122d
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: tool_picker (the picker), set to everyone at the release. The card itself needs tool_reading (everyone). "Find it for me" inside the card stays on tool_web_search (the Lawfecta Team only).
- In short: while building a playbook with Dela AI, an attorney can choose the tools the work uses from a list, see at a glance which tools have their help center attached, take a tool off the playbook, and fold the card away.
- Page: Ask Dela AI, https://www.lawfecta.co/dela?tab=delegate

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 1
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
None

## 4. Articles to revise

### Build a playbook with Dela AI, one question at a time
- Category: Platform Overview
- Section: Dela AI
- File in this project: docs/help/articles/attorney/build-a-playbook-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-gates-qwk1zg/docs/help/articles/attorney/build-a-playbook-with-dela.md)
- Why: the card "Your tools' help pages" was renamed, can be folded, and has a tool picker; and the rule for when "Find it for me" uses a Dela AI action is now stated in full.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| "How to use it", step 5 | When you name a tool Dela AI has no help pages for, the card **Your tools' help pages** shows under the answer. Paste the link to the tool's help center and click **Read this link**. If you do not have the link, click **Find it for me**: Dela AI searches the web for the tool's help center and reads it. The button says how many Dela AI actions it uses before you click. | When you name a tool Dela AI has no help pages for, a card shows under the answer. Its name starts with **Add the tech tools you use for this** and ends with the kind of document, for example "playbook" or "workflow". Paste the link to the tool's help center and click **Read this link**. If you do not have the link, click **Find it for me**: Dela AI searches the web for the tool's help center and reads it. The button says how many Dela AI actions it uses before you click. Click **Hide** at the top right of the card to fold it to one line, and **Show** to open it again. Where the card has a search box, you can also choose your tools yourself: type a name in the box and click a match, or pick one from the list under it, where your firm's tools come first. For a tool that is not listed, type its name and click **Add tool**. A tool you choose is put in the message box as a sentence; nothing is sent until you click **Send**. |
| "Rules and common mistakes", the line that starts "**Find it for me** uses a Dela AI action" | **Find it for me** uses a Dela AI action only when Dela AI finds the help site and reads it. A search that finds nothing uses none. | **Find it for me** uses a Dela AI action when Dela AI finds the tool's help site. A search that finds nothing uses none. Some help sites do not let automatic readers in: the action is still used, the card lists the tool under "Cannot be read automatically", and the Lawfecta Team adds what Dela AI needs to know about it. |

The rest of that line ("With your own AI key, the search runs on your key and uses no Dela AI actions.") did not change.

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. No picture was added, replaced or removed (the project's file host is at its size limit, so this release adds no pictures).

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff 024f62ad..HEAD: one article, two passages).
- [x] Every button and box name matches the screen (checked against app/dela-app.js and the rendered card in tests/pw/playbooks-test.js).
- [x] Every number comes from settings and matches config/decisions.json (none in the changed text).
- [x] Every category and section name matches this project.
- [x] No screenshot is affected.
