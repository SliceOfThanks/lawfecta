# Feature brief: "Generate with Dela AI" on a new checklist, and headings inside a checklist

Step: 124   Spec references: Stacey 2026-12-13 (screenshot of "New checklist" opened from the SOP "Closing a matter"): "we need to add a 'generate with dela' button so it can read the sop they navigated here from and it auto creates the checklist and allows them to edit. we also need to have subchecklists (heading > checklist, heading > checklist)". Builds on step 109c (docs/briefs/step-109c-library-checklists.md).
Status: questions answered (acceleration mode), built

## Who
- Attorneys and agencies that hire, on every plan: Library editors and administrators (the people who can write a checklist today).
- Everyone who reads or runs a checklist sees its headings: team members on Team work, freelancers and agency members on a job.
- The Lawfecta Team: the switch only.

## What
1. "✦ Generate with Dela AI". On "New checklist", when the page was opened from an SOP's "Create a checklist", one button has Dela AI read that SOP as last saved and fill the form: a title (only when the box is empty), headings, and short items under each heading, each with "Required" and "Who does this". Nothing is saved. The member edits anything, then clicks "Save draft" as before. Done means: a filled form in seconds that the member trusts enough to edit and save.
2. Headings inside a checklist. The item list can hold headings. Every item under a heading belongs to it, until the next heading. "Add heading" puts a new heading at the end; on a heading: "Add item here", "Move up" and "Move down" (the heading moves with its items), "Remove heading" (its items stay and join the group above). Headings show wherever the items show: the checklist page, the approved version, the exports, a run, the gig's checklist card and the job's checklist card.

## Where
- Library (https://www.lawfecta.co/dela?tab=library): an SOP draft, "Linked checklist" card, "Create a checklist" opens "New checklist". The card on that page gets the "Generate with Dela AI" box at its top, above "Checklist title". The "Items" part gets "Add heading" beside "Add item".
- The checklist's own page (draft editor, read view, "Approved version").
- A run ("Use this checklist", Team work), the gig draft's "Checklist for this gig" card, the job page's "Checklist" card.
- Exports of a checklist (Word, PDF, Markdown, web page, spreadsheet).
- Admin: the switch only.

## When
- Generation starts only on the member's click. It never runs by itself.
- With items already typed, the click first asks in the page (no browser pop-up): "Replace the items" or "Keep my items".
- No reminders, no deadlines.

## Why
An attorney who just wrote an SOP has already said what the work is. Typing it again as a checklist is the step people skip, and an SOP without a checklist cannot show what was done. One click makes the checklist; headings make a long checklist readable and match how the work is really grouped (for example "Before closing", "Closing the file", "After closing"). For Lawfecta: more approved checklists means more gigs with a clear scope, fewer disputes and more repeat hiring.

## How it could go wrong
- The member is not an editor of this Library, or the SOP belongs to another firm: refused before Dela AI runs (not_found or not_allowed), nothing is counted.
- The SOP has no steps yet: refused with plain words ("Add steps to the SOP first"), nothing is counted.
- The document is not an SOP (a typed address): refused.
- Double click, or two tabs: the button is disabled while Dela AI works, and the request carries one id, so a repeat is counted once.
- Dela AI fails, answers nonsense, or the member has no Dela AI actions left: the form stays as it was, the reason is shown, and a failed or unusable answer is not counted. On the member's own AI key nothing is counted, and Lawfecta's key is never used as a backup.
- Dela AI writes too many items, long items, an unknown role, or "Attorney only" in an agency's Library: fixed in code before the form is filled (cut at library.checklist_max_items, shortened to library.checklist_item_max_chars at a word, unknown role becomes "Anyone", no "Attorney only" for an agency).
- The member typed items and clicks by mistake: the in-page question protects them; "Keep my items" changes nothing.
- Sensitive data: the SOP text goes through the same removal of client data and logins as every other text Dela AI gets; the notice stays above the items; the save runs the same sensitive-data check as before.
- A heading left empty: "Save draft" stops and says so. A heading with no item under it is not saved (the page says so under "Items").
- A heading longer than the item limit: the box stops at the limit, and the quality check blocks approval if one gets through another way.
- Older code after a rollback: the heading is one more word on each item ("section"). Older code ignores it and shows the flat list; nothing breaks. A save from older code drops the headings of that checklist.
- A run or a job that started before this release: its saved copy has no headings and shows as before.
- Milestones on a gig group the freelancer's items by milestone first; inside each milestone the headings show as small labels. Headings never change scope, milestones, ticking or money.
- Switch off: no button and no "Add heading". A checklist that already has headings still shows them and keeps them when edited.

## Help article
- "Write a checklist and link it to an SOP" (attorney, all plans, switch library_checklists): revised. New steps for "Generate with Dela AI" and for headings, written so they read true only when the member sees the button.
- "Run a checklist", "Add a checklist to a gig", "Use the checklist on your job": one sentence each about headings.

## Settings and switches it uses
- New switch `checklist_generate` (off at creation; needs `library_checklists`): the button and the heading controls. Set to "staff" at release; Stacey opens it to everyone after her check.
- `ai.credits.playbook`: the cost of one generation on Lawfecta's AI, the same as any document Dela AI drafts (a checklist drafted by Dela AI already costs this). No new number.
- `library.checklist_max_items`, `library.checklist_item_max_chars`: the item limit also limits a heading's length. No new number.
- `ai_generation`: Dela AI must be on for the member.
- No fee, price or payout number is touched. The platform fee stays 5% for attorneys, freelancers and agencies on every plan.

## Questions to make it better (answered by Claude, acceleration mode; Stacey can ask for a change)
1. Does the button save the checklist? Answer: no. It fills the form. The member edits and clicks "Save draft". That is what "allows them to edit" asks for, and nothing lands in the Library by accident.
2. Where does the button show? Answer: only on "New checklist" opened from an SOP, because that is the SOP Dela AI reads. A checklist started from "New playbook" has no SOP to read.
3. What does Dela AI read? Answer: the SOP as last saved: title, trigger, "Before you start", the steps with their roles and "Attorney decides", the quality check and "Done when". Never files, never other documents.
4. Does it replace what the member typed? Answer: it asks first, in the page. The typed title is always kept.
5. What does it cost? Answer: the same Dela AI actions as any document Dela AI drafts (ai.credits.playbook), nothing on the member's own key.
6. How deep do headings go? Answer: one level, heading then items, as Stacey wrote it.
7. Do headings count toward the item limit? Answer: no. Only items count.
8. Is a heading tickable or required? Answer: no. It is a label. Progress counts items.
9. How long can a heading be? Answer: the item limit (library.checklist_item_max_chars), so no new number is needed.
10. Do headings change the gig's milestones? Answer: no. Milestones stay the attorney's grouping; headings show inside them.
11. Who gets it first? Answer: the Lawfecta Team ("staff"), then everyone on Stacey's word.
12. The button's words? Answer: "✦ Generate with Dela AI", the product's name since step 120.

## Going back
Additive. Turn the switch checklist_generate off first. Older code ignores headings. Migration 0640 only adds a field to what two functions read. One thing to know (AI review, issue 93): while older code is in use, a member who edits and saves a checklist that has headings saves it as a flat list, so that newest version loses its headings (earlier versions keep them). After going back, tell members not to edit checklists with headings until the new version returns.

## Success looks like
Attorney (owner login, Attorney workspace):
- Opens an SOP draft, "Create a checklist": "New checklist" shows the box with "✦ Generate with Dela AI" and names the SOP.
- Clicks it: the form fills with a title, at least two headings and items under each; "Save draft" was not clicked and the Library has no new checklist yet.
- Edits an item, moves a heading down (its items go with it), removes a heading (its items stay), adds a heading and an item under it.
- With items in the form, clicks the button again: the question shows; "Keep my items" changes nothing; "Replace the items" replaces them and keeps the typed title.
- An empty heading stops "Save draft" with plain words. "Save draft" then saves, links the checklist to the SOP and shows the headings on the checklist page.
- Approves the checklist, "Start checklist": the run shows the headings with the tick boxes under them.
Check the results:
- An SOP with no steps: the button answers "Add steps to the SOP first".
- With the switch off: no button and no "Add heading"; the saved headings still show.
