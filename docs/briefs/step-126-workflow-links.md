# Feature brief: Workflow links (what starts a workflow and what comes next)

Step: 126   Spec references: Library document types (step 119a), SOP Trigger and "Related documents and links" (step 119h)
Status: questions answered (acceleration mode, Claude's answers below), building

Asked by Stacey 2026-12-13.

## Who
Attorneys and their firm staff who write Workflows in the Library (every attorney plan: att_free, att_plus, att_pro, att_business), and Library guests with edit rights. Readers of a Workflow (staff, guests who can read) see the links. Freelancers see a Workflow only as the copy they get when hired; that copy never names another firm document. The Lawfecta Team sees it first, through the switch.

## What
On a Workflow in the Library, the section "Start and end points" gets three parts:
1. "Starts when": a list of triggers, exactly like an SOP's Trigger section. "+ Add a trigger" offers "Something happens" (type a sentence) or "Another document is finished" (a search box over the firm's Library; pick a workflow, SOP, checklist, playbook or policy; then a box "Starts when" chooses "The whole document is completed" or one stage, step or item of it). Any one trigger starts the workflow. Under the list, read only: documents that name this workflow as their next document show as "Comes after <title>", with "Set in <title>".
2. "Finished when": the sentence, as before.
3. "Next after this is done" (optional): "+ Add the next document" opens the same Library search. Each pick shows as a row (type, title, ID, Approved or Draft, opens in a new tab) with a remove button (click "✕", then "Remove?"). Under the rows, read only: documents whose trigger is this workflow show "<title> starts when this is done", with "Set in <title>".

At the top of the section, when anything is linked, a chain line: "<before> → <this workflow> → <next>".

The links show on both documents. Picking B as next on A shows on B as "Comes after A"; on an SOP B, under "Related documents and links", as "Comes before". Exports (Word, PDF, Markdown) list each trigger and "Next after this is done: ...". A freelancer's copy of a hired workflow says "Another document of the firm is finished." in place of a firm document's name.

Done looks like: an attorney opens a Workflow, sees what leads into it and what follows it, can add and remove those links in a few clicks, and finds the same links on the other documents and in the exports.

## Where
- The Library, a Workflow's document page: https://www.lawfecta.co/dela?tab=library, then the Workflow, section "Start and end points" (second section, under "Name and process owner").
- The other document's page: the "Start and end points" section of another Workflow, or "Related documents and links" of an SOP.
- Exports: Word, PDF and Markdown, from "More" on the document page.
- The freelancer's copy of a hired Workflow (the handoff copy).
- Admin area, Switches: workflow_links.
- Help Center: "Workflow links: what starts a workflow and what comes next" (docs/help/articles/attorney/link-workflows.md).

## When
- Starts when the attorney edits a Workflow (a draft, or a new draft from "Edit" on an approved one).
- The links are saved with the document version. They show on the other document from the next time it is opened.
- Nothing runs on a schedule. Finishing a Workflow does not start the next document in this step.
- Ends when a link is removed, or the other document is archived or deleted (then it shows "No longer available").

## Why
- For the member: processes read as one chain (intake, open the matter, first invoice), so a new person or a hired freelancer sees what leads in and what follows. Nobody has to remember the order.
- For Lawfecta: a firm with linked processes keeps more of its operations in the Library, writes the missing documents (the search can create a draft), and delegates whole chains as gigs, which means more engagements.

## How it could go wrong
- Link loops (A next is B, B next is A, or A starts when B is done and B starts when A is done): allowed and harmless. Nothing runs automatically, so a loop cannot repeat work. The chain line shows each document once.
- A linked document is archived or deleted: the link shows "No longer available" with no link to open, and the chain line leaves it out. The attorney removes it or picks another.
- A chosen stage, step or item was removed from the other document: the trigger says it no longer exists and asks to pick another; the box shows "Pick another stage" ("step" or "item" for other types).
- A guest or staff member without access to the other document: the document is never named to them (the reverse lookup returns only documents the person can open).
- The freelancer's copy leaking firm document names: the copy replaces the document triggers with one line, "Another document of the firm is finished.", and the "Starts when" words name no firm document either. Checked by an automated test.
- Ask Dela AI rewrites the "Starts when" sentence while a document trigger exists: the list of triggers is kept; only the typed sentence changes.
- Two people edit the same Workflow at once: the usual draft rules apply (one draft at a time, saved as versions).
- The same document picked twice as next: refused with "That document is already under "Next after this is done"."
- Too many links: triggers are capped by the setting documents.triggers.max; related links (including "Next after this is done") are capped at 30 in all.
- A document from another firm: the search lists only the firm's own Library, and the server checks the firm again on save.
- The switch is off: the section shows the two boxes "Starts when" and "Finished when" as before, and the saved links stay in the document.
- Old Workflows: their typed "Starts when" becomes the first trigger, so nothing is lost.

## Help article
"Workflow links: what starts a workflow and what comes next" (slug link-workflows), audience attorney, all plans, switch workflow_links, screen library, sort 5 (right after "Which document type should I use"). Seeded by supabase/migrations/0441_help_workflow_links.sql (help wave 48). Hidden until the switch is on.

## Settings and switches it uses
- Switch workflow_links (supabase/migrations/0440_workflow_links.sql, also in config/decisions.json). Starts off. The release sets it to "staff" (Lawfecta Team and the test accounts); Stacey checks it, then opens it to Everyone.
- Setting documents.triggers.max (most triggers in one document).
- No new database function: the reverse lookup dela_doc_linked_from already covers every document type.

## Questions to make it better
Acceleration mode (Stacey 2026-11-19): Claude answered with its recommended choice. Stacey can ask for a revision.

1. Should SOPs get the same?
   Answer: SOPs already have Trigger (with "Another document is finished") and "Comes next" under "Related documents and links" since step 119h. Unchanged.
2. What about checklists?
   Answer: a checklist can be picked as what starts a workflow or as what comes next. A checklist's own page gets no start and end section in this step (later if asked).
3. Can a workflow start after a single stage of another document?
   Answer: yes, any stage, step or item, or the whole document.
4. Does finishing one workflow start the next automatically (a task or a notification)?
   Answer: not in this step. The links record the order and show on both documents. Automatic hand-off is a later step if Stacey wants it.
5. More than one next document?
   Answer: yes, any number (up to 30 related links in all).
6. Which switch?
   Answer: workflow_links, staff first, then everyone on Stacey's word.
7. A document the person cannot open?
   Answer: never named. An archived or deleted document shows "No longer available".
8. Old workflows?
   Answer: their typed "Starts when" becomes the first trigger. Nothing is lost.

## Success looks like
Grouped by login, for the ChatGPT and Claude test prompts:
- Attorney (stacey@lawfecta.com, Attorney workspace): on a Workflow, add a "Something happens" trigger, add an "Another document is finished" trigger on a whole SOP and another on one stage of a second Workflow, write "Finished when", add two documents under "Next after this is done", remove one with "✕" then "Remove?", save, and see the chain line. Open each linked document and see "Comes after" (Workflow) or "Comes before" (SOP). Export to Word, PDF and Markdown and find each trigger and "Next after this is done". Try to add the same next document twice and see the refusal. Archive a linked document and see "No longer available".
- Freelancer (stacey@lawfecta.com, Freelancer workspace, on a prepared hired engagement): the copy of the Workflow says "Another document of the firm is finished." and names no firm document.
- Owner (admin area): the switch workflow_links is at "staff"; the article shows in the Help Center only while the switch reaches the person.
