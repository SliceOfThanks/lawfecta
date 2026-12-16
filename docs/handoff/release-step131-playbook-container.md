# Release hand-off: playbooks hold the whole process, version step 131

Written 2026-12-16. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the code of step 131 (app/dela-app.js), its settings (config/decisions.json) and the help article in this project.
Categories and sections are named exactly as the help articles in this project name them.

RELEASE COMMIT (the only line still to fill in at release): RELEASE_COMMIT

## 1. What was released
- Feature: the playbook holds the whole process, and checklists always used with an SOP or Workflow (step 131)
- Version: step 131
- Where: Lawfecta (www.lawfecta.co), for the Lawfecta Team and the people on its access list, Lawfecta's test accounts included. The switch playbook_container is "Off" at the release and goes to "Access list" once Claude has prepared the check's three TEST 131 documents.
- For: attorneys (every attorney plan: Free, Plus, Pro, Business), and agencies that hire freelancers (they use the same Library). Freelancers never see a firm's playbooks.
- Switch: playbook_container ("Library headings hold the whole process ("How we handle it", one document in several); checklists always used with an SOP or Workflow (step 131)"), "Off" at the release, then "Access list" (the Lawfecta Team and everyone on the access list, the four test accounts included). Members who are not on the access list see no change yet. The new article shows in Dela AI's Help Center only for people the switch reaches. In the outside knowledge base, publish it when Stacey opens the switch to every attorney ("Everyone"), or now as a draft. Stacey changes the switch in the admin area (https://www.lawfecta.co/dela-admin): under PLANS AND SETTINGS, click Switches; this switch is in the section "Other".
- In short: a playbook in the Library is now a container for one whole process, for example "New client intake". It has a name, what it covers, an owner role, an area, and its Policies, Workflows, SOPs and Checklists numbered in the order they are done. One document can sit in several playbooks, each with its own order. An optional section "How we handle it" holds the firm's judgment calls in five boxes. The old document type "Playbook" is no longer offered for new documents, and an older one can be moved into a playbook. An SOP or Workflow can be set to "Always use this checklist", so the checklist comes along by itself, with milestones grouped by Dela AI, on every gig and Team work assignment made from it.
- Page: the Library, https://www.lawfecta.co/dela?tab=library (tabs "Playbooks", "Documents" and "Files"; buttons "New playbook" and "New document"). A playbook's own page opens with "Open playbook".
- Numbers (from settings, config/decisions.json): up to 50 documents in one playbook (library.heading_max_steps); each box under "How we handle it" holds up to 4000 characters (library.guidance_max_chars); the owner holds up to 60 characters (library.owner_role_max_chars). No plan, limit, fee or price changed.
- Depends on: step 131 is the last release in the release train. Before it goes out it is merged with the version on Live at that moment and tested again. It is built on step 127 (headings in the Library), and today on step 133's release candidate (942ff192), which sits on the live step 130d (63d45302) with steps 107b, 124, 126d, 127, 128, 130 and 130c.
- Also in this release: two fixes to the document page members have (the editor workspace), in code that is already live. The line "Step N of M in ..." with "Previous step", "Next step" and "Also in:" now shows; it used to sit in a hidden line. It is at the very top of the document's page, above the box with "← Library" and the title. And the "Linked checklist" card now shows when "Ask Dela AI" is closed. No help article described the hidden line, so no other article changes for these fixes.

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 2 now, and 10 more when the switch opens to everyone (see section 4)
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### What a playbook holds
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: in Dela AI's Help Center it has sort 3 among the attorney Library articles (screen library), right after "Find your way around the Library" (also sort 3, first by title) and before "The Library and the four document types" (sort 4). In the outside knowledge base, put it in this section right after "Find your way around the Library". Add it when the switch reaches every attorney, or now as a draft; until then the HelpCrunch export (tools/helpcrunch_export.py) keeps it in add-later/.
- For: attorneys (every attorney plan), and agencies that hire
- Shows only when: switch playbook_container is on (help wave 63, migration 0471_help_playbook_container)
- Summary line: A playbook holds one whole process, such as new client intake: its Policies, Workflows, SOPs and Checklists in the order they are done, and how your firm handles the judgment calls. It can also make a checklist come with every gig and assignment.
- File in this project: docs/help/articles/attorney/what-a-playbook-holds.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/fervent-wright-8sajnk/docs/help/articles/attorney/what-a-playbook-holds.md)
- Links inside the article point to these articles by their slug in brackets. In the outside knowledge base, link each to the article with this title: find-your-way-around-the-library is "Find your way around the Library"; write-a-checklist-and-link-it-to-an-sop is "Write a checklist and link it to an SOP"; add-a-checklist-to-a-gig is "Add a checklist to a gig"; run-a-checklist is "Run a checklist"; library-roles is "Who can see and edit your Library"; dela-actions-and-usage is "Dela AI actions and your usage"; sensitive-data is "What never goes in Dela AI (sensitive data)".
- The numbers in the text below are the settings at the release (50, 4000 and 60). In Dela AI they are read from settings each time the article is shown.

The full article text, ready to paste (below the line, to the end of section 3):

---

## What this guide covers
What a playbook is in your Library, how to make one and put documents in it in order, how to write its "How we handle it" section, what to do with an older document of the Playbook type, and how to make a checklist come along every time an SOP or Workflow is used.

## What it is
A **playbook** holds one whole process from start to finish, for example "New client intake". It is the container. Inside it are the documents for that process, in the order they are done:
- **Policy:** a rule everyone follows, for example who may accept a new client.
- **Workflow:** the stages of the process as it passes between people.
- **SOP:** the exact steps of one task, for example "Run a conflict check on a new lead".
- **Checklist:** the items to tick off each time the work is done.

The documents are numbered: step 1, step 2, step 3. One document can sit in several playbooks. An SOP for a conflict check can be step 2 of "New client intake" and step 1 of "New matter for an existing client". Each playbook keeps its own order. When you open a document, a line at the top of its page says which step it is, for example "Step 2 of 5 in New client intake", with links to the previous step and the next step, and "Also in:" names the other playbooks that hold it. Click a playbook's name there to open it.

A playbook has a name, a short line under **What this playbook covers**, the role that owns the process, an area, and its documents under **Documents, in order**. It can also have an optional section, **How we handle it**, with five boxes for the judgment calls across the whole process:
- **Guiding principles:** what the firm cares about most, for example "Respond to every lead within one business day".
- **Hard limits:** what never happens, for example "Never quote a fee before the conflict check is clear".
- **Escalation:** who decides when something falls outside the steps.
- **Scripts and templates:** the words to use, for example how to decline a matter politely.
- **Examples:** real situations and how the firm handled them, with no client details.

The Library has three tabs under its title: **Playbooks**, **Documents** and **Files**. The line under the title reads "Firm playbooks and the documents inside them". **Playbooks** lists your playbooks, each with its documents numbered in order and an **Open playbook** button, and the documents that are in no playbook yet under **Not in a playbook** at the bottom, with their number, for example "Not in a playbook (3)". An SOP or Workflow that always brings its checklist shows "Always uses a checklist" on its row. **Documents** lists every document, with areas, status buttons and search, as the Library always has. **Files** holds your supporting files.

A playbook does not need approval. It arranges documents; each document keeps its own draft, review and approval. Putting a document in a playbook, or taking it out, makes no new version of the document.

## Why you would use it
- A process that takes several documents reads as one thing, in the right order.
- New staff start at step 1 and always know what comes next.
- The firm's judgment calls for the whole process sit in one place, next to the steps.
- A checklist set to "always" is never forgotten, and the gig's milestones are ready without extra clicks, so posting a gig is faster.

## How to use it
1. **Open the Library:** click **Library** in the menu (https://www.lawfecta.co/dela?tab=library). It opens on the **Playbooks** tab. To start the playbook in one area, click the area on the left under **Browse by area** first, for example "Client intake & engagement". A new playbook goes in the area on screen.
2. **Make a playbook:** at the top right of the Library, click **New playbook**. A panel opens at the top of the list. Type the name in **Playbook name**, for example New client intake, and a line in **What this playbook covers (optional)** if it helps. Click **Create playbook**. The playbook's own page opens.
3. **Set the owner and the area:** on the playbook's page, under **What this playbook covers**, click **Edit details**. Type the role that owns the process in **Owner**, for example Intake paralegal (a role, not a person's name), and choose the **Area**. Click **Save details**.
4. **Add documents:** further down the page, under **Documents, in order**, click **+ Add a document**. A box opens under **Find a document in the Library**. Type part of a document's name to narrow the list, then click **Add** beside each document you want. Each one goes to the end of the list, numbered in order. Click **Done** when you have added them all. A document already in another playbook stays there too.
5. **Write a new document for it:** to add a document you have not written yet, go back to the Library and click **New document**, beside **New playbook** at the top right. Click **Draft with Dela AI** and pick **Policy**, **Workflow** or **SOP**, or click **Checklist** to write a checklist by hand. You can also start with **Import a guide** or **Record a process**. Once it is saved, add it to the playbook as in step 4.
6. **Put them in order by dragging:** on the playbook's page, each document under **Documents, in order** has a handle with six dots on its left. Drag the handle up or down and drop the document where it belongs. The step numbers change at once.
7. **Put them in order without dragging:** click the handle with six dots (or move to it with the Tab key and press Enter). Choices open under the document: **Move up**, **Move down**, **Move to** (choose a step in the box, then click **Move**), **Take out of playbook** and **Close**. Taking a document out of the playbook deletes nothing: the document stays in the Library. To move a document into another playbook, use the same handle on the Library's **Playbooks** tab: it offers "Move to" with the name of each other playbook.
8. **Write "How we handle it" (optional):** further down the playbook's page, under **How we handle it (optional)**, fill in any of the five boxes: **Guiding principles**, **Hard limits**, **Escalation**, **Scripts and templates** and **Examples**. Leave empty the ones you do not need. Click **Save** under the boxes. The section shows again after a reload.
9. **Move an older Playbook document into a playbook:** documents of the older Playbook type keep working. Open one. Near the top of its page, the **Move into a playbook** card says "This type is no longer used for new documents." In the **Playbook** box, pick the playbook it belongs to (the box starts on **Choose a playbook**). To make a new one, click **Create a playbook**, type its name in **Name of the new playbook** and click **Create playbook**. Then click the **Move into a playbook** button under the box. Its text is added to the end of that playbook's "How we handle it"; nothing already there is replaced. Situations covered goes into Guiding principles, and so do Preferred approach and Acceptable fallbacks, each under its own line. Hard limits, Escalation, Scripts and templates and Examples go into the boxes with the same names.
10. **Archive the old document, or keep it:** the card then asks "Archive the old document?". Click **Archive it** to archive the old document, or **Keep it** to leave it in the Library. An archived document stays under "Recently deleted" at the bottom of the Library, where you can bring it back.
11. **Make a checklist always come with an SOP or Workflow:** open the SOP or Workflow. Find the **Linked checklist** card: click **Go to the linked checklist** just above the document, or scroll down to the card under the document. On a very wide screen with **Ask Dela AI** closed, the card is at the right, beside the document. If no checklist is linked yet, choose an approved one in **Choose a checklist** and click **Link checklist**. Then tick **Always use this checklist** in the same card. The line under it says the checklist is attached by itself to every gig and Team work assignment made from this document.
12. **Approve the document again:** the tick takes effect with the document's next approved version. If the document was approved, the page says it went back to draft. Approve the SOP or Workflow again. Until then, the card says "This takes effect with the next approved version." Gigs and assignments made before that keep what they were made with.
13. **See it on a gig:** open the approved SOP or Workflow. In the band under its title, click **Post a Flex Gig**. The **Delegate** tab of Ask Dela AI opens; click **Continue to the Flex Gig draft** at the bottom of it. On the gig draft, the **Checklist for this gig** card already holds the checklist, with a line such as: Attached because "Run a conflict check" always uses "Conflict check items". It names your own document and checklist. Items marked Attorney only are set to **Stays with the firm** and cannot be changed; all others start on **Freelancer does this**. When Dela AI has grouped the freelancer's items into milestones, the card says "Dela AI grouped the freelancer's items into milestones. Change anything before you post."
14. **Change what you need on the gig:** change who does any item that is not Attorney only, rename or move any milestone, or take the checklist off this one gig with **Remove checklist**. The card asks on the page "Remove the checklist from this gig? The checklist stays in your Library." Click **Remove it** to take the checklist off, or **Keep it** to leave it. Removing it from one gig changes nothing in the Library and nothing on your other gigs.
15. **See it in Team work:** open the approved SOP or Workflow and click **Post a Flex Gig** in the band under its title. At the bottom of the **Delegate** tab, open **Other ways to hand this off**, then click **Assign to your team** beside "Work for your own team." The checklist run is already started when the assignment is made. The person opens it in **Team work** and clicks **Resume checklist** in the **Checklist** card.

## The goal
Each process your firm runs is one playbook, its documents are numbered in the order they are done, its judgment calls sit under **How we handle it**, and the checklist that belongs to an SOP or Workflow comes along by itself on every new gig and Team work assignment made from it.

## Use it to full capacity
- Start the playbook with the Policy that sets the rules, then the Workflow, then the SOPs for each stage, and end with the checklist that confirms the work is done.
- Use one SOP in every playbook that needs it rather than copying it. You keep one approved version up to date, and every playbook shows the latest one.
- Keep step-by-step instructions in the SOP and the firm's judgment in **How we handle it**. A fork inside one task (if this, do that) belongs in the SOP's **Decision points and escalation**. Guidance for a whole situation belongs in the playbook.
- The old Playbook type is no longer offered for new documents. Under **New document**, **Draft with Dela AI** offers Policy, Workflow, SOP and Checklist. The page says: Looking for guidance on judgment calls? Add it to a playbook under "How we handle it".
- Readers of your Library (viewers and commenters) see playbooks, their order and **How we handle it**, without the handles, boxes or buttons to change them.
- With **Always use this checklist**, milestone grouping is part of Dela AI's gig draft, in the same one request. On Lawfecta's AI it uses the gig draft's Dela AI actions and no more. On your own AI key it uses no Dela AI actions, and if your key fails, Dela AI does not switch to Lawfecta's AI. See [Dela AI actions and your usage](help:dela-actions-and-usage).
- At signing, the checklist and its milestones as agreed are saved with the job, as for any gig with a checklist. See [Add a checklist to a gig](help:add-a-checklist-to-a-gig).

## Rules and common mistakes
- **Freelancers never see a firm's playbooks.** A gig carries only its own document and checklist. **How we handle it** is never shown to a freelancer. If a freelancer must follow a rule from it, put the rule in the SOP, or attach a Policy to the gig as reference.
- **Only editors, approvers and Library administrators change playbooks** and **How we handle it**. See [Who can see and edit your Library](help:library-roles).
- **One document appears once in one playbook.** You can add it to as many playbooks as you need, but not twice to the same one. A deleted document, or one from another firm, cannot be added.
- **Up to 50 documents in one playbook.** Make a second playbook for a longer process.
- **Each box under How we handle it holds up to 4000 characters.**
- **The owner holds up to 60 characters.** Write a role, such as Intake paralegal, not a person's name.
- **Always use this checklist works on SOPs and Workflows only**, and only with an approved checklist from your own firm's Library. An archived checklist cannot be linked or set to always.
- **Always use this checklist needs at least one item a freelancer can do.** A checklist whose items are all marked Attorney only could never be handed to a freelancer, so the tick is refused with a plain message. Change who does an item on the checklist first, approve the checklist, then tick the box again.
- **Ticking or clearing Always use this checklist on an approved document sends it back to draft.** People keep using the approved version until you approve it again.
- **Never put sensitive data in How we handle it.** No Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. The same check as for documents runs on it. Keep those in your firm's own storage and link to them. See [What never goes in Dela AI](help:sensitive-data).
- **Taking a document out of a playbook, or removing a playbook, deletes no document.** The documents stay in the Library; a document in no playbook shows under **Not in a playbook**. Removing a playbook does remove its **How we handle it** with it. To remove one, click the handle with six dots beside the playbook's name on the **Playbooks** tab, then **Remove playbook**. The card asks first: "Remove the playbook "New client intake"? Its documents stay in the Library, and "How we handle it" is removed with the playbook." Click **Remove playbook** again to remove it, or **Keep it**.

## If something goes wrong
- **"Someone changed this playbook a moment ago":** another person changed the same playbook at the same moment. The page now shows what is saved. Make your change again if you still want it.
- **You do not see "New playbook", the handles or "+ Add a document":** your Library role is Viewer or Commenter. Ask your Library administrator to make you an editor.
- **The checklist you want is not in "Choose a checklist":** it is still a draft or it is archived. Open it, approve it, then link it. See [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop).
- **You ticked "Always use this checklist" but a new gig has no checklist:** the document has not been approved again since you ticked it. Approve the SOP or Workflow again, then draft the gig again. A gig drafted before the approval keeps what it was drafted with; add the checklist there with **Use the checklist linked to this playbook**.
- **The checklist is attached but there are no milestones:** Dela AI could not group the items this time, or your Dela AI actions ran out. The checklist stays attached and no milestones are made up. Click **✦ Suggest milestones from the checklist** on the **Checklist for this gig** card to try again, or type your own milestones in **Milestones (private)**.
- **A document will not go into a playbook:** it is already in that playbook, it was deleted, or it belongs to another firm's Library. A document already in the playbook is not listed under **Find a document in the Library**.
- **"That is more documents than one playbook can hold. Make a second playbook for the rest.":** the playbook already holds 50 documents. Start a second playbook for the next part of the process.
- **"This checklist has no item a freelancer can do, so it cannot come along with gigs by itself. Change who does an item on the checklist first.":** every item on the linked checklist is marked Attorney only. Open the checklist, clear Attorney only on at least one item, approve the checklist, then tick **Always use this checklist** again.
- **"Link a checklist first. Then tick "Always use this checklist".":** no checklist is linked to this document yet. Choose one in **Choose a checklist** and click **Link checklist** first.
- **"Approve the checklist first. Then you can tick "Always use this checklist".":** the linked checklist is still a draft. Open it and approve it.
- **""Guiding principles" is too long. Keep each box to 4000 characters.":** one box under **How we handle it** is longer than the limit (the message names the box). Shorten it, or move the longer text into an SOP, and click **Save** again.
- **The Owner box stops taking letters:** it holds up to 60 characters. Type a short role name, such as Intake paralegal, and click **Save details**.
- **"That move was already sent once. Reload the page and try again.":** the page sent the same "Move into a playbook" for a different playbook. Reload the page, pick the playbook again and click **Move into a playbook**.
- **You clicked "Move into a playbook" twice:** the text is added once. If you see the same guidance twice, it came from two documents; delete the copy you do not need in **How we handle it**.
- **You do not see the "Linked checklist" card:** it shows on SOPs and Workflows only. A Policy or a Checklist has none.

## Related
- [Find your way around the Library](help:find-your-way-around-the-library)
- [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop)
- [Add a checklist to a gig](help:add-a-checklist-to-a-gig)
- [Run a checklist](help:run-a-checklist)
- [Who can see and edit your Library](help:library-roles)

---

## 4. Articles to revise
Two articles change now, in words that are right with the switch on or off. Only the sentences in the tables change; the rest of each article stays as it is.
- "Write a checklist and link it to an SOP" named the button **New playbook** as the way to start a checklist. With the switch on, **New playbook** makes a playbook and a checklist starts from **New document**.
- "Group playbooks under a heading" shows to the same people as playbook_container on "Access list", so all its readers then have playbooks instead of headings. A note at its top sends them to "What a playbook holds".

### Write a checklist and link it to an SOP
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/write-a-checklist-and-link-it-to-an-sop.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/fervent-wright-8sajnk/docs/help/articles/attorney/write-a-checklist-and-link-it-to-an-sop.md)
- Why: with the switch playbook_container on, "New playbook" makes a playbook, and a checklist is started from "New document".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| "How to use it", step 1, first sentence | 1. **Open the checklist page:** in the **Library**, click **New playbook** at the top right, then click **Checklist**. | 1. **Open the checklist page:** in the **Library**, click **New document** at the top right (or **New playbook**, if your Library has no **New document** button), then click **Checklist**. |

Steps added or removed: None

### Group playbooks under a heading
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/group-playbooks-under-a-heading.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/fervent-wright-8sajnk/docs/help/articles/attorney/group-playbooks-under-a-heading.md), from step 127
- Why: this article shows to the people the switch library_headings reaches ("Access list"). From the day playbook_container is on "Access list", all of them have playbooks instead of headings. Also, the line "Step 2 of 3 in ..." is now at the very top of a document's page.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| "What this guide covers", a new paragraph after its first line | (none) | If the line under **Library** reads "Firm playbooks and the documents inside them", your Library has playbooks instead of headings: there a heading is a playbook, and its buttons say playbook. Read What a playbook holds instead of this guide. (Link "What a playbook holds" to that article.) |
| "What it is", second paragraph, second sentence | When you open a playbook that is under a heading, the line under its title says, for example, **Step 2 of 3 in New client intake**, with links to the previous and next step. | When you open a playbook that is under a heading, a line at the very top of its page says, for example, **Step 2 of 3 in New client intake**, with links to the previous and next step. |

Steps added or removed: None

### Revised later, when the switch opens to everyone
The older articles below still describe the Library as it is without the switch, and stay right for every member the switch does not reach. When Stacey opens playbook_container to every attorney, they are revised in Dela AI first and a new hand-off lists each change, old and new wording:
- "Which document type should I use: SOP, workflow, playbook or policy?" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/attorney/which-document-type.md): the type "Playbook" is no longer offered for new documents; judgment calls go in a playbook under "How we handle it".
- "Find your way around the Library" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/attorney/find-your-way-around-the-library.md): the tabs "Playbooks", "Documents" and "Files", the buttons "New playbook" and "New document", the search box "Search documents and files" (now "Search playbooks and files"), and "Not in a playbook".
- "Group playbooks under a heading" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/attorney/group-playbooks-under-a-heading.md): with the switch on, the heading is the playbook itself, so this article is replaced by "What a playbook holds" or rewritten for it.
- The step 109c checklist articles: "Write a checklist and link it to an SOP", "Add a checklist to a gig" and "Run a checklist" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/attorney/), and the freelancer article "Use the checklist on your job" (docs/help/articles/freelancer/use-the-checklist-on-your-job.md): the "Linked checklist" card on Workflows too, "Always use this checklist", the line "Attached because ..." and the on-page question of "Remove checklist".
- "Choose your firm's Library areas" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/attorney/choose-your-library-areas.md): under "Use it to full capacity" it says to click the area before **New playbook**; with the switch on, a document starts from **New document**.
- "Have Dela AI write a checklist from an SOP, and group items under headings" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/attorney/generate-a-checklist-from-an-sop.md, from step 124): under "Use it to full capacity", "click **New playbook**, then **Checklist**, and use **Add heading**" becomes "click **New document** at the top right of the Library (or **New playbook**, if your Library has no **New document** button), then **Checklist**, and use **Add heading**". It cannot change in this release: its own seed (migration 0641) runs after this release's seed (0471) when a database is built new, so the change goes in a later help wave. In Dela AI's own Help Center it shows only to the Lawfecta Team for now (switch checklist_generate on "Lawfecta Team only").
- "Draft from your firm's files" (Attorney FAQs, Dela AI: Library and documents; docs/help/articles/everyone/draft-from-your-firms-files.md): it names the **New playbook** page, the button **Back to New playbook** and the search box **Search playbooks and files**; with the switch on, the page is **New document**, the button is **Back to New document** and the search box is **Search documents and files**.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None yet: taken from the site after release with tools/help_shots.mjs. There is no screenshot spec for this article yet.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help between the version on Live (63d45302, step 130d; step 133's candidate 942ff192 changes no help file) and this one (git diff 63d45302 -- docs/help docs/images/help: one new article, two articles revised, no picture). The articles of steps 124, 128, 130 and 130c came with their own releases and hand-offs. At the release this is checked again against the version then on Live.
- [x] Every button and box name matches the code of step 131: "Playbooks", "Documents", "Files", "New playbook", "New document", "Browse by area", "Not in a playbook (N)", "Open playbook", "Playbook name", "What this playbook covers (optional)", "Create playbook", "Edit details", "Owner", "Area", "Save details", "Documents, in order", "+ Add a document", "Find a document in the Library", "Add", "Done", "Move up", "Move down", "Move to", "Move", "Take out of playbook", "Close", "How we handle it (optional)", "Guiding principles", "Hard limits", "Escalation", "Scripts and templates", "Examples", "Save", "Step N of M in", "Previous step:", "Next step:", "Also in:", "Move into a playbook", "Choose a playbook", "Create a playbook", "Name of the new playbook", "Archive the old document?", "Archive it", "Keep it", "Linked checklist", "Choose a checklist", "Link checklist", "Always use this checklist", "Checklist for this gig", "Freelancer does this", "Stays with the firm", "Remove checklist", "Remove it", "✦ Suggest milestones from the checklist", "Milestones (private)", "Use the checklist linked to this playbook", "Remove playbook", "Resume checklist".
- [x] Steps 13 and 15 follow the editor workspace (on for everyone since 2026-12-13): "Post a Flex Gig" in the band under the document's title opens the "Delegate" tab of Ask Dela AI, with "Continue to the Flex Gig draft" and, under "Other ways to hand this off", "Assign to your team".
- [x] Every number comes from settings and matches config/decisions.json: 50 (library.heading_max_steps), 4000 (library.guidance_max_chars), 60 (library.owner_role_max_chars).
- [x] Every category and section name matches this project.
- [ ] Every screenshot shows the released version: no screenshots in this release.
