# Feature brief: step 126c, a linked document is named only to someone who may open it

## Decision (Stacey 2026-12-14): dropped
Stacey chose to drop 126c after the review. Nothing of it is on the site, and the code is out of the branch (revert d4a5768e).
- Why: a role covers the whole Library, so the only firm reader who can open a document but not one it links to is a non-administrator, and only when that linked document is in the trash. That person could read the title before it went to the trash. Freelancers already see no Library link of a Workflow, and another firm's document is taken off on save.
- What the review found in the built change: a suggested edit made from the hidden view would write "A document you cannot open" over the saved name for good; administrators would lose the names of trashed documents; and the name would still reach the reader in about eight other places (working copy, chat cards and answers, open suggestions, the approved view, Library search, the firm's gig page).
- If it comes back: it must be one rule applied to every way a document leaves the api, with the save keeping the stored words, as new commits (never by merging 55c643c9 again).

The brief as it was written before the build follows.

## Who
Firm members who read, export or save a Workflow or SOP that links to another Library document they may not open. For example, an editor reads a Workflow whose next document went to the trash, which only the administrator may open. Freelancers are covered already: their copy and the gig page leave out every Library link of a Workflow (step 126 fixes).

## What
Before workflow_links goes to everyone (AI reviews 83 and 86): the words saved about a linked document are shown only to a reader who may open that document. Those words are its title, its document ID and the step it starts after. That covers "Next after this is done" and every Related link, and every "Starts when" or "Trigger" entry that names another document, along with the sentence written from those entries.
- A link the reader may not open reads "A document you cannot open". A trigger reads "Another document", for example "Another document is completed." or "Step 4 of Another document is done."
- The reference keeps its place, so the checklist can still flag it, and the step number stays.
- When that reader saves the document, the server puts the saved words back, so nothing is lost and nothing the reader was shown overwrites them.
- The same rule covers the document page, an older version, every export file and what a connector reads.

## Where
Server only (supabase/functions/api): refsSeen in lib/documents/model.ts. app.ts uses it on the document read, the version read, docOut (exports and connectors) and docSettleRefs (the save puts the words back). There is no change to the browser and no migration.

## When
After step 126 (live, switch workflow_links "staff"), before the switch goes to everyone.

## Why
A title can say something the firm keeps from some of its own people, for example "Partner merger plan". A link to a document should never tell someone more about it than they may open.

## How it could go wrong
- A reader saves and the saved title is replaced by "A document you cannot open". The save matches the link by document and kind and puts the saved words back. Tested through the api.
- The "Starts when" sentence still names the document. It is written again from the list after the words are hidden. Tested.
- An export names it. docOut hides it. Tested through the api with a Markdown export.
- What Ask Dela AI reads (a chat beside the document) still carries the saved words. The person chatting can edit the document, and the AI's answer is saved through the same save, which keeps the words. The AI could still say the title in its reply. This is left as it is for now and noted in the release.

## Help article
None. The article "Link a workflow to what starts it and what comes next" already says that a freelancer sees no Library link. The rare case of a firm member who may not open a linked document needs no new step. Changing the article would need a new help migration, and this fix ships as code only.

## Settings and switches it uses
None. It runs wherever the links show (workflow_links for "Next after this is done", and as before for SOP triggers and Related links).

## Questions to make it better
Acceleration mode: Claude answered with its recommended choice.
1. What should a link the reader may not open say? Answer: "A document you cannot open", plain and true. A trigger says "Another document", as a trigger with no title always did.
2. Should the step number stay? Answer: yes. A number says nothing about the document, and "Step 4 of Another document is done." reads better than "Step of Another document is done."
3. Should the reference be removed instead? Answer: no. It stays, so the checklist can tell the owner it needs attention, and a save by someone else never loses it.

## Success looks like
An editor who may not open the linked document sees no title, ID or step text on the page, in an older version or in an export. After that editor saves, the administrator still sees the link named as before.
