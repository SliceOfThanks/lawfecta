# Release hand-off: checklists, "Generate with Dela AI" and headings, version step 124

Written 2026-12-14. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: "Generate with Dela AI" on a new checklist opened from an SOP, and headings inside a checklist
- Version: step 124
- Where: Live, Lawfecta (www.lawfecta.co)
- For: attorneys (and agency owners who keep a Library)
- Switch: checklist_generate, set to "Lawfecta Team only". It needs library_checklists, which is on for everyone.
- In short: on "New checklist" opened from an SOP, the box "Let Dela AI write it from the SOP" has the button "Generate with Dela AI". Dela AI reads the SOP and fills in the title, the headings and the items; nothing is saved until the member clicks "Save draft". Any checklist can group its items under headings with "Add heading".
- Page: the Library, https://www.lawfecta.co/dela?tab=library (open an SOP, "Go to the linked checklist", "Create a checklist")

Hold: do not publish the new article in the outside knowledge base until Stacey opens the switch checklist_generate to everyone. Until then members cannot see the button or "Add heading".

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Have Dela AI write a checklist from an SOP, and group items under headings
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: right after "Write a checklist and link it to an SOP"
- For: attorneys
- File in this project: docs/help/articles/attorney/generate-a-checklist-from-an-sop.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/relaxed-curie-jhwpun/docs/help/articles/attorney/generate-a-checklist-from-an-sop.md)
- Short description: On a new checklist opened from an SOP, Dela AI reads the SOP and fills in the title, the headings and the items for you to edit. Headings group a checklist's items into parts.

## What this guide covers
How to have Dela AI write a checklist from the SOP you came from, how to change what it wrote before you save, and how to group the items of any checklist under headings.

## What it is
Two things on the checklist page in your **Library**.

**Generate with Dela AI.** When you open a new checklist from an SOP, a box at the top of the page reads "Let Dela AI write it from the SOP". One click has Dela AI read the SOP as last saved and fill in the checklist title, the headings and the items. Nothing is saved. You read each item, change what you need, and save the draft yourself.

**Headings.** A checklist can be split into parts, each with a heading and its own items, for example "Before closing" with three items and "After closing" with two. Headings show wherever the checklist shows: on the checklist's page, on the copy people tick, on a gig and in an export.

## Why you would use it
- You get a first draft of the checklist in seconds instead of retyping the SOP's steps.
- The checklist follows the SOP's order and its parts, so the two match.
- Headings make a long checklist easy to scan and to tick in stages.

## How to use it
1. **Open the SOP:** in the **Library** (https://www.lawfecta.co/dela?tab=library), open the SOP the checklist is for.
2. **Start the checklist from the SOP:** click **Go to the linked checklist** above the document, or scroll down to the **Linked checklist** card under the document, and click **Create a checklist**. The page "New checklist" opens, with a link back to the SOP at the top.
3. **Generate:** in the box "Let Dela AI write it from the SOP", at the top of the card, click **Generate with Dela AI**. The button reads "Dela AI is reading the SOP..." while it works.
4. **Read the result:** a green line under the button says how many items and headings Dela AI wrote. The **Checklist title**, the headings and the items under **Items** are now filled in. A title you typed yourself is kept.
5. **Edit the items:** change any item's text, untick **Required** for an optional item, and choose who does it in **Who does this**. Use **Move up**, **Move down** and **Remove** on an item as on any checklist.
6. **Edit the headings:** change a heading's name in its box ("Heading 1", "Heading 2"). Under a heading, click **Add item here** to add an item to that part, **Move up** or **Move down** to move the heading with its items, or **Remove heading** to take the heading out and keep its items.
7. **Add your own:** at the bottom of the list, click **Add item** for one more item or **Add heading** for a new part.
8. **Try again (optional):** click **Generate again with Dela AI** for a new draft. Because the list has items, the page asks first. Click **Replace the items** to take the new draft, or **Keep my items** to leave the list as it is.
9. **Save:** click **Save draft** at the bottom of the card. The checklist is saved as a draft, linked to the SOP, and you go back to the SOP. Approve the checklist before you approve the SOP.

## The goal
The SOP's **Linked checklist** card shows your new checklist, and the checklist's page shows its items in parts, each under its heading.

## Use it to full capacity
- Headings work on every checklist, also one you write by hand: click **New playbook**, then **Checklist**, and use **Add heading**.
- Save the SOP before you generate. Dela AI reads the SOP as last saved, so words you typed and did not save are not read.
- Dela AI marks an item as Attorney only where the SOP says an attorney must decide or sign. Check each of these: you decide who does what.
- Items above the first heading belong to no heading. That is fine for a short opening part.
- A run in progress keeps the items and headings it started with. A new run uses your latest approved version.

## Rules and common mistakes
- **Never put sensitive data in a checklist.** No Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. See [What never goes in Dela AI](help:sensitive-data).
- Dela AI's draft is a suggestion. Read every item before you approve the checklist. Nothing Dela AI writes is approved by itself.
- Generating uses Dela AI actions on Lawfecta's AI, the same as any document Dela AI drafts. With your own AI key it uses none.
- The button shows only on a new checklist opened from an SOP. A checklist opened another way has no SOP to read.
- A checklist has a most number of items, set by Lawfecta. If Dela AI has more, the extra ones are left out and the green line says how many. Headings do not count as items.
- Headings go one level deep: a heading holds items, not other headings.
- A heading with no items under it is not saved.

## If something goes wrong
- **"This SOP has no steps yet...":** add steps to the SOP, save it, then generate.
- **"Heading 2 has no name...":** type a name in that heading's box, or click **Remove heading**. Its items stay.
- **"Heading 2 is longer than ... characters":** shorten the heading to a few words.
- **You have no Dela AI actions left:** the page tells you. Write the items by hand, or generate after your actions renew.
- **Dela AI could not write the checklist just now:** nothing changed on the page. Click **Generate with Dela AI** again in a moment.
- **The checklist misses a step:** click **Add item here** under the right heading and type it. Dela AI works from the SOP's words, so a step the SOP does not name is not in the draft.

## Related
- [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop)
- [Run a checklist](help:run-a-checklist)
- [Add a checklist to a gig](help:add-a-checklist-to-a-gig)
- [What never goes in Dela AI](help:sensitive-data)

## 4. Articles to revise
None.

Note: "Write a checklist and link it to an SOP" was not changed in this release, because its text must stay true for members who do not have the new feature yet. When the switch opens to everyone, that article gets one line pointing to the new article; a later hand-off will list it.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
None. No picture was added in this release: the project's file host limits the repository to 50 MB and it is at 49.9 MB.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff from the site version 1cd34495: one new article, no picture).
- [x] Every button and box name matches the screen (checked by tools/help_seed.py against the member app's code, and on a rendered screen with the site's switches).
- [x] Every number comes from settings and matches config/decisions.json (the article names no number; the item limits are read on the page from library.checklist_max_items and library.checklist_item_max_chars).
- [x] Every category and section name matches this project.
- [x] No screenshot to check.
