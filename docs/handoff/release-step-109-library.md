# Release hand-off: the new Library (areas, one search, source files, checklists), version step 109 (109a, 109b, 109c)

Written 2026-12-10. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the new Library: browse by area, three status views, one search over playbooks and files (also inside their text), a "New playbook" page, DELA's suggested area, source files for a draft, and checklists (written once in the Library, linked to an SOP, run in Team work or on their own, attached to a gig and ticked off on the job).
- Version: step 109, released in three parts: 109a (code a4e3964), 109b (code 0e488d4), 109c (code 93008f8, database updates 0243 and 0244).
- Where: Live, Lawfecta (www.lawfecta.co), shown only to the Lawfecta Team and the test accounts. It is not open to all members yet.
- For: attorneys, and agencies that hire (they have a Library). Freelancers get the checklist on a job.
- Switch: library_areas, library_sources and library_checklists, each set to "list" (the Lawfecta Team and the access list). Publish the articles below in the outside knowledge base only when Stacey opens the switches to everyone.
- In short: members find the firm's approved playbook or file in one or two clicks by area, status or search. DELA can draft a playbook from the firm's own files and suggest its area. A checklist is kept once in the Library and every use gets its own copy to tick, in Team work, on its own, or on a gig's job, where the freelancer ticks items by milestone and the attorney sees the progress.
- Page: Library, https://www.lawfecta.co/dela?tab=library ; a gig draft and a job under Projects, https://www.lawfecta.co/dela?tab=projects ; the freelancer's job under Work, https://www.lawfecta.co/dela?tab=work

## 2. Summary of changes
- Articles to create: 7
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
### Find your way around the Library
- Category: Attorney FAQs
- Section: DELA: Library and documents
- Place in the order: after "Library and document types"
- For: attorneys
- Short description: Find the firm's approved playbook or file in one or two clicks: browse by area, pick a status, search playbooks and files in one box, and start a new playbook three ways.
- Shows in DELA only when the switch library_areas is on for the member.
- File in this project: docs/help/articles/attorney/find-your-way-around-the-library.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/find-your-way-around-the-library.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
How the Library page is laid out, how to find a playbook or a file by area, status or search, how to start a new playbook, and how to give a playbook its area.

## What it is
The **Library** holds your firm's playbooks and the files that support them. Under the title it says "Firm playbooks and their supporting files".
- Two tabs sit under the title on the left: **Playbooks** and **Files**.
- The search box **Search playbooks and files** sits on the right, level with the tabs. It searches both tabs at once.
- The button **New playbook** sits at the top right.
- On the left, under **Browse by area**, is the list of your firm's areas. **All areas** is at the top. A firm starts with four areas: Client intake, Matter management, Billing and Firm operations. A Library administrator can turn on more.
- Above the list of playbooks are three status buttons, each with a count: **Ready to use**, **Drafts** and **Needs your review**.

Every playbook belongs to one area. A file can have an area too, but it does not need one.

## Why you would use it
- You reach the firm's current approved version at once, without reading through drafts.
- Playbooks are grouped by what the firm does, so a new team member finds the intake steps under Client intake.
- One search finds the playbook and the form it uses, even when they sit on different tabs.

## How to use it
1. **Open the Library:** click **Library** in the menu. It opens on the **Playbooks** tab with **Ready to use** selected, so you see the playbooks your firm has approved.
2. **Browse by area:** in the list on the left under **Browse by area**, click an area, for example "Client intake". Click **All areas** to see every area again. The counts on the status buttons change to match the area you chose.
3. **Pick a status:** above the list, click **Ready to use** for approved playbooks, **Drafts** for playbooks still being written, or **Needs your review** for playbooks waiting for your decision.
4. **Open a playbook:** click its row. At the top of the playbook is a line of links, for example "Library / Matter management / Open a new visa matter". Click **Library** in that line to return. You come back to the same tab, area, status and search, with the row you opened still in view.
5. **Search:** click in **Search playbooks and files** at the top right and type a word, for example "visa". The page shows **Search results** with two groups, **Playbooks** and **Files**. Each row shows its area and status. Click **Clear search** on the right to go back to the list.
6. **Start a new playbook:** click **New playbook** at the top right. The **New playbook** page offers three choices: **Draft with DELA** (describe the process, and add files for DELA to draft from if you like), **Import a guide** (start from a document or a Scribe guide you already have) and **Record a process** (walk through the task on screen). If you chose an area under **Browse by area** before you clicked **New playbook**, the new playbook goes into that area. The page either says which area, or shows it already chosen in an **Area** box at the top of the page, where you can change it. Where your Library has DELA's area suggestions and you start without an area, DELA suggests one once the draft is made, and the words **Suggested by DELA** sit beside the **Area** box on the playbook. You can set or change the area later in the **Area** box on the playbook. Click **Back to Library** to leave without starting.
7. **Change a playbook's area:** open the playbook. Under the title, choose a new area in the **Area** box. Changing the area does not make a new version; it is kept in the playbook's history.
8. **Use the Files tab:** click **Files** next to **Playbooks**. The area you chose stays chosen. Click **Add files** at the top right of the list to upload. The link **Storage and Trash** is on this tab too. Editors and administrators also see **Recordings** there and under the list of playbooks.

On a narrow screen, the area list becomes a box named **Area** above the list. Choose an area there.

## The goal
You open the right approved playbook, or the file it uses, in one or two clicks, and you come back to the same place in the Library when you are done.

## Use it to full capacity
- Work from **Ready to use** when you do the task. A playbook there is approved by your firm. DELA checks how a playbook is written, not whether it is legally correct.
- Check **Needs your review** each day if you approve playbooks. The count shows how many wait for you.
- Use **Drafts** to finish what you started. A playbook with an approved version and a draft being changed shows under both **Ready to use** and **Drafts**.
- Search by a playbook's ID (for example MAT-01), a word from its title, its area or its type.
- Click the area under **Browse by area** before you click **New playbook**, so the new playbook starts in that area. It saves a step later, because a playbook needs an area before it can be approved.
- Keep blank forms and examples on the **Files** tab with the same area as the playbook that uses them, so the search shows them side by side.
- See [Choose your firm's Library areas](help:choose-your-library-areas) to turn on more areas.

## Rules and common mistakes
- **An approval needs an area.** A playbook without an area cannot be approved. DELA shows "Choose an area for this playbook before it is approved." Choose one in the **Area** box under the title, then approve again. An approved playbook that has no area keeps working; the area is asked for at its next approval.
- **What you see depends on your Library role.** Counts, rows and search results only include the playbooks and files you may open. Viewers and commenters do not see **New playbook** and cannot change an area. See [Who can see and edit your Library](help:library-roles).
- **Never upload sensitive data.** Before you click **Add files**, check the file has no Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Keep those in your firm's own storage and put a link in the playbook instead. You tick that the files have no sensitive data before each upload. See [What never goes in DELA](help:sensitive-data).
- Search always finds the title, ID, area, type and purpose of playbooks, and the name and area of files. Where your Library also searches inside playbooks and files, a result shows a short passage with the word you typed, even when the word is only inside the file.

## If something goes wrong
- **Nothing under "Ready to use" yet:** your firm has not approved a playbook yet. Click **Drafts** to finish one, or ask the person who approves playbooks to look at **Needs your review**. A new firm with only a draft sees "Continue your first draft".
- **An area is empty:** no playbook you can open is in that area with that status. Try another status button, or click **All areas**. If matches sit in another area, the page offers **Change area**. Editors can start a playbook for an empty area with **New playbook**.
- **You cannot see "New playbook":** your Library role is Viewer or Commenter. Ask your Library administrator to make you an editor.
- **"Someone changed this a moment ago":** another person changed the same playbook while you were changing its area. The saved value is shown again. Choose the area again if you still want the change.
- **"Choose an area for this playbook before it is approved.":** pick an area in the **Area** box under the title, then approve.
- **A playbook shows under "Needs an area":** it came from before areas existed, or no area was chosen. Only editors see this list. Open it and choose an area.

## Related
- [Choose your firm's Library areas](help:choose-your-library-areas)
- [Create a document](help:create-a-document)
- [Import from Scribe](help:import-from-scribe)
- [Record a process](help:record-a-process)
- [Files](help:files)
- [Who can see and edit your Library](help:library-roles)

### Draft from your firm's files
- Category: Attorney FAQs
- Section: DELA: Library and documents
- Place in the order: after "Find your way around the Library"
- For: attorneys, and agencies that hire
- Short description: Let DELA draft a playbook from files already in your Library, see which files it used, let DELA suggest the area, and search the words inside playbooks and files.
- Shows in DELA only when the switch library_sources is on for the member.
- File in this project: docs/help/articles/everyone/draft-from-your-firms-files.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/everyone/draft-from-your-firms-files.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
How to choose source files for a new playbook so DELA drafts from your firm's own forms and guides, how to see later which files a playbook came from, how DELA suggests a playbook's area, and how to search the words inside playbooks and files.

## What it is
This guide is for attorneys, and for agencies that hire, which have a Library of their own on the freelancer side. Freelancers without an agency have no Library, so this does not apply to them.

Four parts of the **Library** work together:
- **Source files (optional):** on the **New playbook** page, under **Area**, you can tick files from that area. **Draft with DELA** then drafts from them. There is a most you can tick for one draft; the page tells you the number.
- **Sources:** a card on a playbook that lists the files DELA drafted it from, with each file's version and the date it was used.
- **Suggested by DELA:** when you start a playbook without choosing an area, DELA reads it and suggests one. The words **Suggested by DELA** sit beside the **Area** box until a person chooses.
- **Search:** the box **Search playbooks and files** also finds words inside playbooks and inside your firm's files, and shows where each result matched.

## Why you would use it
- DELA's draft follows how your firm already works, because it reads your firm's own guides and forms.
- Anyone can check later which files a playbook was drafted from.
- New playbooks land in an area without extra clicks, and you can always change it.
- You find a playbook or a form by a word you remember from inside it, not only by its title.

## How to use it
1. **Open New playbook:** in the **Library**, click **New playbook** at the top right. If you had an area chosen under **Browse by area**, it is already chosen in the **Area** box.
2. **Give it a title (optional):** type a short title in **Playbook title**, for example "Open a new visa matter". DELA uses it to suggest the best files.
3. **Choose the area first:** pick an area in the **Area** box. Until you do, the page says "Choose an area to see its files."
4. **Tick source files:** under **Source files (optional)**, DELA lists the files in that area that fit your title best. Each row shows the file name, its kind and how DELA can use it (for example "Word guide" or "PDF form"). Tick the box next to each file you want. When you reach the most for one draft, the page says so and the other boxes turn grey until you untick one.
5. **Find more files:** click **Find more in this area** under the list. Type in **Search files in this area** to narrow the list, and use **Next page** and **Previous page** to move through it. A file you tick there joins the list above.
6. **Changed the area by mistake?** If you change the **Area** after ticking files, the files are left out and the page names them. Click **Restore previous area** to bring back the area and the files.
7. **Draft:** click **Draft with DELA**, then fill in the form as usual and click **Draft it with DELA**. The form names the files DELA drafts from.
8. **Check what was used:** the new playbook opens with a box that says which files DELA drafted from and which it left out, with the reason for each. Further down, the **Sources** card keeps that list.
9. **Use a file in a draft from the Files tab:** click **Files**, open a file, and click **Use in a draft**. The **New playbook** page opens with the file's area chosen and the file ticked.
10. **Check DELA's area:** on a playbook DELA placed, the words **Suggested by DELA** sit beside the **Area** box. Click **Why DELA suggested it** to read DELA's reason. To change it, choose another area in the **Area** box. Your choice replaces DELA's.
11. **Answer DELA's question:** if DELA was unsure, the playbook asks "Which area fits this playbook?" with two areas to pick from. Click one, or click **Choose another area** to use the **Area** box. If DELA could not suggest an area, click **Ask DELA to suggest an area**, or choose one yourself. The button is not there once someone cleared the area by hand, because DELA never replaces a person's choice.
12. **Search inside playbooks and files:** type at least 2 letters in **Search playbooks and files** at the top right. Results come in two groups, **Playbooks** and **Files**, and each says where it matched, for example "Found in the text", with the words around the match. Editors can tick **Include drafts and archived** to search those too. Click **Clear search** to go back to the list.

## The goal
Your new playbook is drafted from the right firm files, sits in the right area, and shows on its **Sources** card exactly which files it came from.

## Use it to full capacity
- Type a clear title before you choose the area. DELA ranks the suggested files by how well they match it.
- Keep each form and guide in the same area as the playbooks that use it. Files without an area are never offered as source files.
- Choose the area yourself when you know it. A person's choice always wins: DELA never changes an area someone chose, even if its answer arrives later.
- Use **Search playbooks and files** with a word from inside a document, such as a form name or a system your firm uses.
- See [Find your way around the Library](help:find-your-way-around-the-library) for areas, statuses and the Files tab.

## Rules and common mistakes
- **Never upload sensitive data.** Files you upload and pick as sources must not hold Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Keep those in your firm's own storage and link to them. See [What never goes in DELA](help:sensitive-data).
- **Only usable files are offered.** A file waiting for a check for client information, still being checked, with no readable text, without an area, or in an area that is turned off cannot be a source file. Its page in the **Files** tab says why.
- **There is a most per draft.** The **New playbook** page shows how many files one draft can use.
- **Files belong to your own firm.** In another firm's Library, search shows that firm's playbooks only, and says "Files are searched only in your own firm's Library."
- **Viewers and commenters** see the **Sources** card and DELA's area, and search approved playbooks. They cannot start a playbook or change an area. See [Who can see and edit your Library](help:library-roles).
- DELA checks how a playbook is written, not whether it is legally correct. Your firm approves it.

## If something goes wrong
- **"Choose fewer source files. One draft can use up to ...":** the most per draft was lowered after you ticked files. Click **Back to New playbook**, untick a file, and draft again.
- **"DELA cannot use any of the source files you chose, and there is nothing else to draft from.":** every file you ticked was moved, held or removed since. The page lists each file and why. Click **Back to New playbook**, untick those files, and choose others or draft without files. Nothing was used from your DELA actions.
- **A file shows "This file is waiting for a check for client information.":** someone needs to check the file first. Untick it to remove it from the list.
- **The box after the draft says a file was left out:** DELA drafted without that file, for the reason shown (for example "not in the chosen area"). You can add the file's content to the playbook yourself.
- **A file on the Sources card says "No longer available":** the file was removed after the draft, or it is waiting for a check for client information. The card keeps its name so you know where the playbook came from.
- **"DELA could not suggest an area just now. Choose one from the list.":** choose the area in the **Area** box, or try **Ask DELA to suggest an area** again later.
- **"DELA has suggested an area as many times as it can today. Choose the area from the list.":** there is a daily most for **Ask DELA to suggest an area** when DELA runs on Lawfecta's AI. Choose the area in the **Area** box. With your own AI key there is no daily most.
- **"Someone changed this a moment ago" when you choose an area:** someone else changed the playbook while you were choosing. DELA's own area answer never causes this message. The saved area is shown again; choose yours again if you still want it.
- **"Type at least 2 letters to search.":** add another letter.
- **"More results: add a word to narrow the search.":** there were more matches than the page shows. Add a word.

## Related
- [Find your way around the Library](help:find-your-way-around-the-library)
- [Choose your firm's Library areas](help:choose-your-library-areas)
- [Files](help:files)
- [Who can see and edit your Library](help:library-roles)
- [What never goes in DELA](help:sensitive-data)

### Write a checklist and link it to an SOP
- Category: Attorney FAQs
- Section: DELA: Library and documents
- Place in the order: after "Draft from your firm's files"
- For: attorneys
- Short description: Write a checklist in your Library once, approve it, and link it to an SOP so people tick it off each time they follow the SOP.
- Shows in DELA only when the switch library_checklists is on for the member.
- File in this project: docs/help/articles/attorney/write-a-checklist-and-link-it-to-an-sop.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/write-a-checklist-and-link-it-to-an-sop.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
How to write a checklist in the Library, approve it like any playbook, link it to an SOP, and make it required before work on that SOP is marked done.

## What it is
A checklist is a short list of items to tick off each time a piece of work is done, such as "Create the matter record" or "List what is missing". It lives in your **Library** next to your SOPs and Workflows and goes through the same draft, review and approval.

The checklist in the Library is the master copy. Nobody ticks it. Each time someone uses it (in Team work, on its own, or on a gig's job) they get their own copy to tick, and the next time starts fresh.

Each item has:
- its text, kept short (one action);
- **Required** or optional;
- **Who does this**: Anyone, Attorney only, or one of your firm's roles (such as Paralegal).

An item marked Attorney only can be ticked only by a verified attorney who is an editor or administrator of your firm's Library (or who assigned the work), and the tick is recorded with their name. An agency's Library does not offer Attorney only, because nobody on the freelancer side can tick it.

## Why you would use it
- Your team does the same steps the same way every time, and nothing is forgotten.
- You keep one checklist up to date, and every new use picks up your latest approved version.
- A required checklist stops work from being marked done while an item is still open.

## How to use it
1. **Open the checklist page:** in the **Library**, click **New playbook** at the top right, then click **Checklist**. If you had an area chosen under **Browse by area**, it is already in the **Area** box.
2. **Name it:** type a short name in **Checklist title**, for example "New client intake".
3. **Write the items:** under **Items**, type the first item in the box "Item 1". Click **Add item** for each next item. The counter under **Items** shows how many items you have, the most a checklist can have, and the longest an item can be.
4. **Set each item:** under each item, leave **Required** ticked or untick it for an optional item, and choose who does it in **Who does this**. Use **Move up** and **Move down** to change the order, and **Remove** to take an item out.
5. **Save:** click **Save draft** at the bottom of the card. The checklist's own page opens as a draft.
6. **Approve it:** on the checklist's page, in the **Quality check** card, click **Send for review**, or click **Approve** if you approve playbooks in your firm. Once approved, the items show as a plain numbered list with **Required** or **Optional** and who does each one.
7. **Link it to an SOP:** open the SOP. Scroll to the **Linked checklist** card (beside the document on a wide screen; on a narrow screen click **Go to the linked checklist** at the top). Choose the checklist in **Choose a checklist** and click **Link checklist**. Checklists from the SOP's area are listed first.
8. **Make it required (optional):** tick **Required before the work is marked done** in the same card.
9. **No checklist yet?** Click **Create a checklist** in the **Linked checklist** card. The checklist page opens with the SOP's area chosen. When you click **Save draft**, it is linked to the SOP and you go back to the SOP. Approve the checklist before you approve the SOP.
10. **Approve the SOP again:** linking, changing or removing a checklist sends an approved SOP back to draft. Approve the SOP again to put the change in use. People keep the approved version until then.

## The goal
The SOP's **Linked checklist** card shows your checklist with its version and number of items, and anyone who follows the SOP in Team work gets their own copy to tick.

## Use it to full capacity
- Keep items short and checkable: one action each, with a clear finish.
- Mark firm-only decisions, such as a conflict check, as Attorney only.
- To change an approved checklist, open it and click **Edit a new draft**. The approved version stays in use until the new one is approved. When it is, each SOP that links to it shows **Use the newer version** in its **Linked checklist** card.
- To use a different checklist, choose it in **Choose a checklist** and click **Change checklist**. To unlink it, click **Remove link**. Work already assigned keeps the checklist it was assigned with; the change applies to work assigned after you approve the SOP again.
- A checklist is a Library document: it counts toward your plan's saved playbooks, like an SOP.
- Attach the same checklist to a gig. See [Add a checklist to a gig](help:add-a-checklist-to-a-gig).

## Rules and common mistakes
- **Never put sensitive data in a checklist.** No Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. See [What never goes in DELA](help:sensitive-data).
- A checklist has a most number of items and a longest item, set by Lawfecta. The page shows both.
- An SOP cannot be approved while its linked checklist is still a draft.
- A checklist stays a checklist. Another playbook cannot be turned into one.
- Readers and viewers of your Library see the linked checklist's title. Only editors and administrators change the link. See [Who can see and edit your Library](help:library-roles).

## If something goes wrong
- **"Enter a checklist title.":** type a name in **Checklist title**.
- **"Add at least one item.":** type at least one item before you click **Save draft**.
- **"Item 2 is longer than ... characters":** shorten that item. Split a long item into two.
- **"Approve the checklist before approving this SOP.":** click **Open the checklist** next to the message, approve the checklist, then approve the SOP.
- **"This checklist is archived...":** choose another checklist in **Choose a checklist**, or ask your Library administrator to restore it.
- **"Someone changed this a moment ago":** someone else changed the same thing first. The saved version is shown again; make your change again if you still need it.

## Related
- [Run a checklist](help:run-a-checklist)
- [Add a checklist to a gig](help:add-a-checklist-to-a-gig)
- [Assign work to your team](help:team-work)
- [Find your way around the Library](help:find-your-way-around-the-library)
- [What never goes in DELA](help:sensitive-data)

### Run a checklist
- Category: Attorney FAQs
- Section: DELA: Library and documents
- Place in the order: after "Write a checklist and link it to an SOP"
- For: attorneys
- Short description: Tick off a checklist in Team work or on its own, see who ticked each item and when, and complete it. A required checklist must be complete before the work is marked done.
- Shows in DELA only when the switch library_checklists is on for the member.
- File in this project: docs/help/articles/attorney/run-a-checklist.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/run-a-checklist.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
How to start a checklist, tick its items, pick up where you left off and complete it, both in Team work and straight from the checklist's page.

## What it is
Each time a checklist is used, DELA makes a copy of the approved version to tick. This copy is called a run. A run shows:
- each item with a tick box, and whether it is required;
- how many items are done, for example "3 of 5 done";
- who ticked or unticked each item, and when.

Every tick is saved at once. When everything required is ticked, **Complete checklist** closes the run. A completed run is a dated record that cannot change.

## Why you would use it
- Nobody has to remember the steps: they tick them off as they go.
- You can see exactly what was done, by whom and when.
- A required checklist stops work from being submitted before it is complete.

## How to use it
1. **In Team work:** open **Team work** and click the assignment. If its SOP has a linked checklist, the **Checklist** card sits beside **The steps** (under them on a narrow screen, with **Go to the checklist** at the top).
2. **Start it:** the person the work is assigned to clicks **Start checklist**. Next time, the button reads **Resume checklist** and opens the same run.
3. **Tick items:** tick the box next to each item as you finish it. The count, for example "2 of 5 done", changes at once. Each item shows who ticked it and when.
4. **Attorney only items:** an item marked **Attorney only** is greyed out for anyone who is not a verified attorney. Any verified attorney who is an editor or administrator of your firm's Library can tick it from the same card, and so can a verified attorney who assigned the work. The item shows the name of the attorney who ticked it and when.
5. **Complete it:** click **Complete checklist**. If a required item is still open, DELA names it and moves you to its box. When the run is complete, it says **Completed on** and the date.
6. **Submit the work:** click **Submit for review** as usual. If the checklist is required and not complete, DELA says "Complete the checklist before marking this work done." with a **Resume checklist** link to it.
7. **On its own:** open an approved checklist in the **Library**. In the **Use this checklist** card, click **Start checklist**. Each click starts a new run. Earlier runs are listed under **Runs**; click **Resume** or **Open** to go back to one.

## The goal
The run says **Completed on** with the date, every required item is ticked with who ticked it and when, and the work can be submitted.

## Use it to full capacity
- Keep the checklist open in Team work while you work: each tick is saved, so you can close the page and resume later.
- Use the keyboard: Tab moves between the boxes, Space ticks one, and Enter on **Complete checklist** completes the run.
- Use **Start checklist** on the checklist's page for work that is not assigned, such as a quick daily check.
- To change the items for future runs, edit the checklist in the Library. See [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop).

## Rules and common mistakes
- Only the person the work is assigned to ticks the items in Team work, and only the person who started a run ticks it on its own. Others with access can see it.
- An **Attorney only** item can be ticked only by a verified attorney who is an editor or administrator of your firm's Library (or who assigned the work). The person the work is assigned to cannot tick it unless they are such an attorney. Each tick is recorded with the attorney's name.
- A run uses the checklist version linked when the work was assigned. If the SOP's link changes later and the SOP is approved again, work already assigned keeps its own checklist, and new work gets the new one.
- If the checklist is archived or moved to the trash after the work was assigned, the assignee can still start and complete the run from the version the work was assigned with.
- Never type sensitive data anywhere in DELA. See [What never goes in DELA](help:sensitive-data).

## If something goes wrong
- **"Someone else changed this checklist a moment ago. It is shown again as saved.":** someone ticked or unticked the same item first, perhaps you in another tab. The run is shown as saved; tick the item again if you still need to.
- **"... is required and still open. Tick it before you complete the checklist.":** tick the named item, then click **Complete checklist** again.
- **"Only a verified attorney of the firm can tick this item.":** ask an attorney of your firm to tick it.
- **"Only the person this work is assigned to can do this.":** only the assignee ticks Team work items.
- **"Complete the checklist before marking this work done.":** click **Resume checklist** next to the message and finish the required items.

## Related
- [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop)
- [Assign work to your team](help:team-work)
- [Add a checklist to a gig](help:add-a-checklist-to-a-gig)

### Add a checklist to a gig
- Category: Attorney FAQs
- Section: DELA: Library and documents
- Place in the order: after "Run a checklist"
- For: attorneys
- Short description: Attach a Library checklist to a gig, choose which items the freelancer does, let DELA suggest milestones from them, and follow the freelancer's progress on the job.
- Shows in DELA only when the switch library_checklists is on for the member.
- File in this project: docs/help/articles/attorney/add-a-checklist-to-a-gig.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/add-a-checklist-to-a-gig.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
How to attach a checklist while you draft a gig, split its items between the freelancer and your firm, let DELA group the freelancer's items into milestones, and follow the progress once the job starts.

## What it is
The **Checklist for this gig** card sits on the gig draft, under **Budget, deadline and milestones**. You attach a checklist from your **Library**, then choose for each item **Freelancer does this** or **Stays with the firm**.

When you and the freelancer both sign, the checklist as it is then is saved with the job. The freelancer ticks their items on the job, grouped by milestone, and you see their progress. Your firm ticks its own items. Later edits to the Library checklist apply to your next gigs, never to a signed job.

## Why you would use it
- The freelancer knows exactly what is in their scope, item by item.
- DELA turns the items into milestones around a deliverable or handoff, so you do not have to.
- You see progress by milestone without asking.

## How to use it
1. **Open the gig draft:** in **Projects**, open the gig. Scroll to the **Checklist for this gig** card, under **Budget, deadline and milestones**.
2. **Attach a checklist:** click **Use the checklist linked to this playbook** if the gig's SOP has one, or click **Choose a checklist from the Library**, pick it in the **Checklist** list and click **Attach checklist**.
3. **Choose who does each item:** for each item, choose **Freelancer does this** or **Stays with the firm**. An Attorney only item always stays with the firm. The card shows how many items are for the freelancer.
4. **Let DELA suggest milestones:** click **✦ Suggest milestones from the checklist**. DELA groups the freelancer's items into milestones and shows each milestone with its items under **Suggested milestones**.
5. **Move items:** to put an item under another milestone, choose it in that item's **Move to** list.
6. **Use them:** click **Use these milestones**. The milestones go into **Milestones (private)**, each item is kept under its milestone, and the gig is saved. Click **Dismiss** to keep your own milestones instead.
7. **Post the gig:** click **Post the gig** as usual.
8. **Follow the job:** once you both sign, the gig's card says **Saved with the job**. Open the gig's **Agreement and work** tab. The **Checklist** card shows the freelancer's items by milestone with "done" counts, who ticked each and when, and your firm's own items to tick.
9. **Review a milestone:** if the freelancer submitted a milestone with required items still open, the submission says "Checklist items still open when this was submitted:" with the list. It is a warning to help your review; you decide.

## The goal
The job's **Checklist** card shows each milestone with its items and progress, and your firm's items ticked by your firm.

## Use it to full capacity
- Keep your firm's own checks, such as a conflict check, as **Stays with the firm**. The freelancer never sees them.
- Before hiring, freelancers see only the checklist's title and how many items are theirs. The items show once they are hired.
- If a newer version of the checklist is approved before you sign, click **Use the newer version** on the card. Check who does each item again afterwards.
- For a monthly engagement, each month gets a fresh copy once that month is paid, and earlier months are listed under **Earlier months**.
- **Use these milestones** fills in the milestone names only. The amounts are set with the freelancer's proposal and the agreement, as for any gig.

## Rules and common mistakes
- A gig with a checklist needs at least one item for the freelancer before it can be posted. Choose one, or click **Remove checklist**. Once the gig is posted, at least one item stays with the freelancer; you can still remove the whole checklist until both of you sign.
- If a milestone of the job is canceled, its items show under **Not under a milestone** on the job's **Checklist** card.
- **Suggest milestones from the checklist** uses DELA actions on Lawfecta's AI, the same as DELA's gig draft, and none on your own AI key. Only the freelancer's items are sent to the AI.
- After both signatures the checklist on the job is fixed. Edit the Library checklist for your next gigs.
- A checklist never holds up payment: an open item is a warning on the submission, never a block.
- Never put sensitive data in a checklist. See [What never goes in DELA](help:sensitive-data).

## If something goes wrong
- **"Choose at least one checklist item for the freelancer, or remove the checklist...":** set at least one item to **Freelancer does this**, then click **Post the gig** again. On a posted gig, keep at least one item with the freelancer, or click **Remove checklist**.
- **"Someone changed this a moment ago":** the card was changed in another tab or by a colleague. It shows the saved choices again; make your change again.
- **DELA could not suggest milestones:** nothing changed. Try again, or type your milestones in **Milestones (private)**.
- **Your Library has no approved checklist yet:** write one first. See [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop).

## Related
- [Post a gig](help:post-a-gig)
- [Write a checklist and link it to an SOP](help:write-a-checklist-and-link-it-to-an-sop)
- [Run a checklist](help:run-a-checklist)
- [Use the checklist on your job](help:use-the-checklist-on-your-job)

### Choose your firm's Library areas
- Category: Attorney FAQs
- Section: DELA: Library and documents
- Place in the order: last in the section, after "Automate or delegate"
- For: attorneys
- Short description: Library administrators choose which areas the firm's Library uses, turn optional areas on or off, and give every playbook an area so it can be found and approved.
- Shows in DELA only when the switch library_areas is on for the member.
- File in this project: docs/help/articles/attorney/choose-your-library-areas.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/choose-your-library-areas.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
For Library administrators: how to turn areas on and off, what happens to playbooks and files when an area is turned off, and how to clear the "Needs an area" list.

## What it is
Areas are the groups on the left of the Library, under **Browse by area**. Each playbook belongs to one area. Files can have an area too.

Every firm starts with four areas turned on:
- **Client intake:** inquiry follow-up, initial intake, conflict screening, consultation scheduling.
- **Matter management:** opening a matter, organizing documents, routing deadlines for review, closing a matter.
- **Billing:** time-entry cleanup, invoice preparation, billing review, collections follow-up.
- **Firm operations:** the shared inbox, vendors, purchasing and recurring office work.

Four more areas are ready to turn on:
- **People and training:** staff onboarding, training plans, role handoffs and offboarding.
- **Technology and security:** tool setup, access requests, device onboarding and incident routing.
- **Marketing and business development:** content review, referral follow-up, newsletters and event preparation.
- **Risk and compliance:** internal policy checks, escalation paths and regular verification routines.

You choose the areas in **Library settings**, in the card **Areas**. Only Library administrators see this card.

## Why you would use it
- The Library matches the work your firm really does, so people find the right playbook quickly.
- Areas you do not use stay out of the way.
- Every playbook has a clear home, which an approval needs.

## How to use it
1. **Open Library settings:** click **Library** in the menu. Scroll to the bottom of the Library page. Under the list of playbooks is a row of links; click **Library settings**, beside **What am I missing?**. If you do not see it, you are not a Library administrator.
2. **Find the Areas card:** scroll down to the card **Areas**. Each area has a tick box **On** beside its name.
3. **Turn an optional area on:** tick **On** beside the area, for example People and training. It appears in the list under **Browse by area** at once, and editors can choose it for new playbooks. No playbook changes.
4. **Turn an area off:** untick **On** beside the area. It is no longer offered for new playbooks or files. Playbooks and files that already use it keep it, and the area stays in the list under **Browse by area** for them until someone moves them to another area.
5. **Move playbooks out of an area you turned off:** in the Library, click the area under **Browse by area**, open each playbook and choose a new area in the **Area** box under the title.
6. **Clear "Needs an area":** under **Browse by area**, click **Needs an area**. Open each playbook in the list and choose an area in the **Area** box under the title. When the list is empty, every playbook has a home.

## The goal
Your Library shows only the areas your firm uses, every playbook sits in one of them, and the **Needs an area** list is empty.

## Use it to full capacity
- Start with the four areas. Turn on an optional area when you have playbooks for it, for example People and training once you write your onboarding checklist.
- Clear **Needs an area** soon after the switch to areas. A playbook there cannot be approved again until it has an area.
- Ask your editors to click the area under **Browse by area** before they click **New playbook**. The new playbook then starts in that area, and they can change it in the **Area** box on the playbook.
- Give forms and examples on the **Files** tab the same area as the playbooks that use them, so a search shows them together.
- See [Find your way around the Library](help:find-your-way-around-the-library) for how your team browses and searches.

## Rules and common mistakes
- **One area always stays on.** The Library needs at least one area for new playbooks, so the last area that is on cannot be turned off.
- **Turning an area off does not move anything.** Playbooks and files keep the area until someone moves them. Nothing is deleted, and links to playbooks keep working.
- **Only administrators change areas in Library settings.** Editors can change the area of a playbook; viewers and commenters cannot. See [Who can see and edit your Library](help:library-roles).
- **Approval needs an area.** A playbook without an area is refused at approval with "Choose an area for this playbook before it is approved."
- **Never upload sensitive data with files.** Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, and logins and passwords stay in your firm's own storage. Link to them instead. See [What never goes in DELA](help:sensitive-data).

## Where your older playbooks went
Playbooks made before areas were placed from their old category:
- Client intake and Client onboarding went to **Client intake**.
- Matter management, Documents and filing, and Closing a matter went to **Matter management**.
- Billing went to **Billing**.
- Firm administration went to **Firm operations**.

A playbook with no old category has no area. It shows under **Needs an area**, which only editors and administrators see. An approved playbook without an area keeps working; its area is asked for at its next approval.

## If something goes wrong
- **You cannot see "Library settings" or the Areas card:** only Library administrators can. Ask your Library administrator to change your role.
- **"On" ticks itself again:** it is the last area that is on. The card says "Keep at least one area turned on. Turn on another area first." Tick **On** beside another area, then untick this one.
- **An area you turned off still shows under "Browse by area":** playbooks or files still use it. Move them to another area and it leaves the list.
- **"Someone changed this a moment ago":** another person changed the same setting or playbook at the same moment. The saved value is shown again. Make your change again if you still want it.
- **An area is missing from the Area box on a playbook:** it is turned off. Turn it on in the card **Areas**, or choose another area.

## Related
- [Find your way around the Library](help:find-your-way-around-the-library)
- [Who can see and edit your Library](help:library-roles)
- [Create a document](help:create-a-document)
- [Import from Scribe](help:import-from-scribe)
- [Record a process](help:record-a-process)
- [Files](help:files)

### Use the checklist on your job
- Category: Freelancer FAQs
- Section: DELA: Delivering and getting paid
- Place in the order: after "Deliver a milestone"
- For: freelancers
- Short description: Tick off the attorney's checklist on your job as you work, milestone by milestone, and pick up where you left off.
- Shows in DELA only when the switch library_checklists is on for the member.
- File in this project: docs/help/articles/freelancer/use-the-checklist-on-your-job.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/freelancer/use-the-checklist-on-your-job.md)

In the text below, a link written as (help:name) points to the help article with that name; link it to the same article in the outside knowledge base.

## What this guide covers
How to use the checklist an attorney saved with your job: tick items as you finish them, follow your progress by milestone, and submit a milestone.

## What it is
Some attorneys attach a checklist to a gig. Before you are hired, the gig shows only its title and how many items are yours, for example "Checklist: New client intake, 4 items for you".

Once you and the attorney both sign, the job has a **Checklist** card with your items grouped by milestone. Every tick is saved at once. The attorney sees your progress. Items the firm keeps for itself are not shown to you.

## Why you would use it
- You know exactly what the attorney expects for each milestone.
- You can stop and come back: your ticks are kept.
- The attorney sees your progress without asking you for updates.

## How to use it
1. **Open the job:** in **Work**, open the job. Scroll to the **Checklist** card, under the milestones.
2. **Read your items:** each milestone has its own heading, such as "Milestone 1: Matter set up", with its items and a count such as "1 of 2 done".
3. **Tick as you go:** tick the box next to an item when it is finished. The count changes at once. Untick it if you ticked it by mistake.
4. **Come back later:** when you open the job again, your ticks are still there.
5. **Submit a milestone:** write your **Completion statement** and click **Submit for DELA's check** as usual. If a required item of that milestone is still open, DELA lists it first.
6. **Decide:** click **Go back to the checklist** to finish the item, or **Submit anyway** to send the milestone now. The attorney then sees which items were open.

## The goal
Every item of the milestone is ticked when you submit it, and the attorney sees the milestone's count as done.

## Use it to full capacity
- Tick items as you finish them, not all at the end. The attorney sees steady progress.
- Mention in your **Completion statement** anything you could not do and why, especially an item you leave open.
- On a monthly engagement, each month starts a fresh checklist once that month is paid. Earlier months are listed under **Earlier months**.
- If a milestone is canceled, its items show under **Not under a milestone**.

## Rules and common mistakes
- You see and tick only your own items. The firm's items stay with the firm.
- The checklist is the one agreed when you signed. Changes the attorney makes later in their Library do not change your job.
- An open item never stops you from submitting. It is a warning the attorney sees.
- Never put sensitive data in DELA. See [What never goes in DELA](help:sensitive-data).

## If something goes wrong
- **"Someone else changed this checklist a moment ago. It is shown again as saved.":** the item was changed in another tab. Tick it again if you still need to.
- **The job's checklist does not show:** the attorney attached no checklist, or the job is not signed by both of you yet.
- **"This job is closed, so its checklist can no longer change.":** the job is completed or canceled.

## Related
- [Deliver a milestone](help:deliver-a-milestone)
- [The Work page](help:the-work-page)
- [What never goes in DELA](help:sensitive-data)

## 4. Articles to revise
None.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
None. The seven new articles have no pictures yet. tools/help_shots.mjs takes them from the site, and the place this release was built from cannot open www.lawfecta.co, so the pictures are a follow-up (listed in docs/PLAN.md).

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

HelpCrunch copy: tools/helpcrunch_export.py now lists the three Library switches as not open to everyone, so these seven articles go to exports/helpcrunch/add-later when the copy is built. The copy could not be rebuilt on 2026-12-10: the tool stops because five guides from other releases have no section yet (claim-your-listing, refer-and-earn, dela-helpers-for-freelancers, draft-a-proposal-with-dela, draft-an-article-with-dela). Use the full article text in section 3 of this document until those are placed. When the Library switches are opened to everyone, the three switch names are taken out of HELD_SWITCHES in that tool and the articles are placed in the sections named above.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last version before step 109 (git diff from the commit before 219d593). Two other differences in that range belong to other releases and are not part of this one: "DELA actions and usage" (revised) and "DELA helpers for freelancers" (new).
- [x] Every button and box name matches the screen (checked against app/dela-app.js at 93008f8).
- [x] Every number comes from settings: the articles name no fixed number; the page shows the most items per checklist, the longest item and the most source files per draft from settings.
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [ ] Every screenshot shows the released version: no screenshots yet, see section 7.
