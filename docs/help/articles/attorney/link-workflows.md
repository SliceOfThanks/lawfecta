---
slug: link-workflows
title: Workflow links: what starts a workflow and what comes next
audience: attorney
wave: 48
kind: article
switch: workflow_links
screen: library
sort: 5
summary: Link a Workflow in your Library to what starts it (something that happens, or another document being finished) and to the document that comes next, so each process leads into the next one and the links show on both documents.
---
## What this guide covers
How to list what starts a Workflow, how to say what comes next when it is done, and where those links show: on the Workflow, on the other document and in exports.

## What it is
Every Workflow in your **Library** has a section called **Start and end points**. It has three parts:

- **Starts when:** a list of triggers. A trigger is something that happens, written as a sentence, or another document in your Library being finished. That can be the whole document or one stage, step or item of it. Any one trigger starts the Workflow, the same as the Trigger section of an SOP.
- **Finished when:** one sentence that says what finished looks like.
- **Next after this is done:** optional. The documents to follow when this Workflow is done, for example the next Workflow, an SOP or a checklist.

When anything is linked, a line at the top of the section shows the order, for example "New client intake → Open the matter → First invoice". The links show on both documents. If you choose an SOP as what comes next, that SOP shows your Workflow under **Related documents and links**, as **Comes before**.

## Why you would use it
- Your processes read as one chain, so a new person sees what leads into this work and what follows it.
- Nobody has to remember the order: the links are on both documents and in every export.
- When a document is archived or deleted, the link says so, so you know to fix it.

## How to use it
1. **Open the Workflow:** open your **Library** (https://www.lawfecta.co/dela?tab=library) and click the Workflow. If it is approved, click **Edit** at the top right to open a new draft. The approved version stays in use until you approve the draft.
2. **Find the section:** scroll down to **Start and end points**, the second section of the Workflow, under **Name and process owner**.
3. **Write what starts it:** under **Starts when**, type what happens in the box, for example "The client signs the engagement letter." To add more than one, click **+ Add a trigger** under the list.
4. **Add another trigger:** after you click **+ Add a trigger**, choose **Something happens** to type a sentence, or **Another document is finished** to pick a document.
5. **Pick the document:** after **Another document is finished**, a search box opens. Type part of a title or an ID and click the document in the list. You can pick a Workflow, an SOP, a checklist, a Playbook or a Policy. If it is not in your Library yet, click the line that starts with "Create" to make it as a new draft.
6. **Choose the point:** the new trigger has a box called **Starts when**. Leave it on **The whole document is completed**, or choose one stage, step or item of that document, for example "Stage 3: Send the engagement letter".
7. **Say when it is finished:** under **Finished when**, type one sentence, for example "The matter is open and the first invoice is sent."
8. **Add what comes next:** under **Next after this is done**, click **+ Add the next document**. Type part of a title or an ID and click the document. It shows as a row with its type, title, ID and a label "Approved" or "Draft". Click the title to open it in a new tab. Add as many as you need.
9. **Remove a link:** click "✕" at the right of the trigger or the row. The button changes to **Remove?**. Click it again within a few seconds to remove the link. If you wait, nothing is removed.
10. **Read the links from the other side:** under **Starts when**, a row that reads **Comes after** and a title means that document names this Workflow as what comes next. Under **Next after this is done**, a row that ends "starts when this is done" means that document starts when this Workflow is finished. Each says "Set in" and the title of the document where the link was made. To change one, open that document.
11. **Save:** click **Save** at the top right. The line at the top of **Start and end points** shows the order.

## The goal
**Start and end points** lists every trigger, the sentence under **Finished when** and the documents that come next. The line at the top reads like "Before → This workflow → Next". When you open the other document, it shows the link too.

## Use it to full capacity
- Build a chain: intake, then opening the matter, then the first invoice. Each Workflow names the next one, and each shows what it comes after.
- Start a Workflow from one stage of another, not only when the whole document is completed. A billing Workflow can start at the stage of the intake Workflow where the engagement letter is signed.
- Link a checklist as what comes next, so the person knows which list to run when the Workflow is done.
- Exports (Word, PDF and Markdown) list each trigger under **Starts when** and add a line "Next after this is done:" with the documents. See [Export a document](help:export-a-document).
- If you ask Dela AI to rewrite what starts the Workflow, the triggers that name another document stay in the list.
- Workflows you wrote before this change keep their sentence. It is now the first trigger under **Starts when**, so nothing is lost.

## Rules and common mistakes
- A Workflow can have up to {num:documents.triggers.max} triggers.
- You can only link documents in your own firm's Library, and the search lists only documents you can open.
- A document that was archived or deleted shows "No longer available". Remove the link, or pick another document.
- If a stage, step or item you chose was removed from the other document, the trigger says it no longer exists. Pick another one in the **Starts when** box.
- Two documents can name each other, for example A comes before B and B comes before A. Nothing breaks, but check that the order is the one you mean.
- Links only record the order. Finishing one Workflow does not start the next one for you, and no one is notified.
- When a freelancer you hired gets a copy of a Workflow, the copy never names your other documents. A trigger that names one reads "Another document of the firm is finished.", and the documents under **Next after this is done** are left out. The gig page leaves them out too, unless you attach that document to the gig under "Reference documents".
- Never put sensitive data in a document. See [What never goes in Dela AI](help:sensitive-data).

## If something goes wrong
- **You do not see "+ Add a trigger" or "+ Add the next document":** the Workflow is open to read. Click **Edit** at the top right, or ask the author for edit rights.
- **"That document is already under "Next after this is done".":** you picked a document that is already in the list. Nothing is added twice.
- **"No longer available" beside a link:** that document was archived or deleted. Remove the link with "✕", then **Remove?**.
- **The document you want is not in the search list:** type more of the title, or its ID. Only documents in your firm's Library are listed.
- **A "Comes after" row you do not want:** it was set in the other document. Open it from the link and remove it there.

## Related
- [Which document type should I use: SOP, workflow, playbook or policy?](help:which-document-type)
- [The Library and the four document types](help:library-and-document-types)
- [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop)
- [Export a document](help:export-a-document)
- [Work on a document with the outline and Ask Dela AI beside it](help:editor-workspace)
