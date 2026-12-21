# Release hand-off: twelve Library areas, version 2e841c7

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: twelve Library areas, all on from the start; "Browse by area" lists only areas in use
- Version: 2e841c7 (release record 16, released 2026-12-11)
- Where: Live (www.lawfecta.co)
- For: attorneys (and agencies that keep a Library)
- Switch: library_areas, set to "Access list" (the Lawfecta Team and the access list accounts). Members outside the access list do not see Library areas yet.
- In short: the "Area" box on every playbook and file offers twelve areas: Client intake & engagement, Matter management, Legal research & drafting, Billing & finance, Firm operations, HR & training, Marketing & business development, IT & systems, Discovery & litigation, Filings & deadlines, Transactions & closings, Risk & compliance. All are on. DELA suggests an area from the same list. The list under "Browse by area" shows an area only when it holds a playbook (on the Files tab, a file). No playbook moved; four areas were renamed.
- Page: https://www.lawfecta.co/dela?tab=library

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 2
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

Note for HelpCrunch: these two articles are tied to the switch library_areas, which is still on "Access list". They are not in the HelpCrunch export yet (tools/helpcrunch_export.py has no place for them). If they are already in the outside knowledge base, make the changes below; if not, add them when the switch goes to "Everyone", using the full text in DELA's Help Center.

## 3. Articles to create
None

## 4. Articles to revise
### Choose your firm's Library areas
- Category: Attorney FAQs
- Section: DELA: Library and documents
- File in this project: docs/help/articles/attorney/choose-your-library-areas.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/festive-ritchie-677dzl/docs/help/articles/attorney/choose-your-library-areas.md)
- Why: the Library now has twelve areas, all on from the start, and "Browse by area" lists only areas that hold something.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| Summary | Library administrators choose which areas the firm's Library uses, turn optional areas on or off, and give every playbook an area so it can be found and approved. | Every firm's Library starts with twelve areas. Library administrators turn off the areas the firm does not use, and give every playbook an area so it can be found and approved. |
| What it is | Areas are the groups on the left of the Library, under **Browse by area**. Each playbook belongs to one area. Files can have an area too. | Areas are the groups on the left of the Library, under **Browse by area**. Each playbook belongs to one area. Files can have an area too. The list under **Browse by area** shows an area only when it holds a playbook (on the **Files** tab, a file), so empty areas stay out of the way. Every area that is turned on is offered in the **Area** box. |
| What it is | Every firm starts with four areas turned on:<br>- **Client intake:** inquiry follow-up, initial intake, conflict screening, consultation scheduling.<br>- **Matter management:** opening a matter, organizing documents, routing deadlines for review, closing a matter.<br>- **Billing:** time-entry cleanup, invoice preparation, billing review, collections follow-up.<br>- **Firm operations:** the shared inbox, vendors, purchasing and recurring office work. | Every firm starts with twelve areas, all turned on:<br>- **Client intake & engagement:** inquiry follow-up, initial intake, conflict screening, consultation scheduling, engagement letters and welcoming a new client.<br>- **Matter management:** opening a matter, organizing the matter file, client status updates, task handoffs, closing and archiving a matter.<br>- **Legal research & drafting:** research memos, cite checking, first drafts of letters, contracts, motions and briefs from templates, proofreading and formatting.<br>- **Billing & finance:** time-entry cleanup, invoice preparation, billing review, collections follow-up, trust accounting routines, bookkeeping and month-end.<br>- **Firm operations:** the shared inbox, phones and mail, vendors, purchasing and recurring office work.<br>- **HR & training:** recruiting steps, staff onboarding, training plans, reviews, time off, role handoffs and offboarding.<br>- **Marketing & business development:** content review, website and social posts, referral follow-up, newsletters, client reviews and event preparation.<br>- **IT & systems:** tool setup, access requests, device onboarding, backups, software changes and incident routing.<br>- **Discovery & litigation:** discovery requests and responses, document production, deposition preparation, exhibit and hearing binders, subpoenas and trial preparation.<br>- **Filings & deadlines:** court and agency e-filing, service of process, docketing and calendaring deadlines, deadline reminders and fixing a rejected filing.<br>- **Transactions & closings:** closing checklists, due diligence, entity formation, signature packets, real estate closings and post-closing follow-up.<br>- **Risk & compliance:** internal policy checks, conflict and ethics procedures, record retention, escalation paths and regular verification routines. |
| What it is | Four more areas are ready to turn on:<br>- **People and training:** staff onboarding, training plans, role handoffs and offboarding.<br>- **Technology and security:** tool setup, access requests, device onboarding and incident routing.<br>- **Marketing and business development:** content review, referral follow-up, newsletters and event preparation.<br>- **Risk and compliance:** internal policy checks, escalation paths and regular verification routines. | The same twelve areas are in the **Area** box on every playbook and file, and they are the areas DELA chooses from when it suggests an area for a new playbook. An area your firm turns off leaves all three places. |
| Why you would use it | - Areas you do not use stay out of the way. | - Areas you do not use can be turned off, so they stay out of the way. |
| How to use it | 3. **Turn an optional area on:** tick **On** beside the area, for example People and training. It appears in the list under **Browse by area** at once, and editors can choose it for new playbooks. No playbook changes.<br>4. **Turn an area off:** untick **On** beside the area. It is no longer offered for new playbooks or files. Playbooks and files that already use it keep it, and the area stays in the list under **Browse by area** for them until someone moves them to another area. | 3. **Turn an area off:** untick **On** beside an area your firm does not use, for example Discovery & litigation in a firm that does no court work. It is no longer offered for new playbooks or files, and DELA no longer suggests it. Playbooks and files that already use it keep it, and the area stays in the list under **Browse by area** for them until someone moves them to another area.<br>4. **Turn an area back on:** tick **On** beside the area. Editors can choose it in the **Area** box at once, and it appears under **Browse by area** when its first playbook is saved. No playbook changes. |
| Use it to full capacity | - Start with the four areas. Turn on an optional area when you have playbooks for it, for example People and training once you write your onboarding checklist. | - Leave all twelve areas on while your firm builds its Library. Turn an area off once you are sure the firm has no work for it, for example Transactions & closings in a litigation firm. |
| Where your older playbooks went | - Client intake and Client onboarding went to **Client intake**. | - Client intake and Client onboarding went to **Client intake & engagement**. |
| Where your older playbooks went | - Billing went to **Billing**. | - Billing went to **Billing & finance**. |
| If something goes wrong | (nothing; new lines) | - **An area is turned on but not under "Browse by area":** nothing is in it yet. Open a playbook and choose the area in the **Area** box under the title; the area then shows in the list. |
| If something goes wrong | (nothing; new lines) | - **Your firm needs an area that is not on the list:** firms cannot add their own areas yet. Choose the closest area, and tell the Lawfecta Team which area you are missing. |

Steps added or removed: in "How to use it", step 3 "Turn an optional area on" became "Turn an area off", and step 4 "Turn an area off" became "Turn an area back on" (full text in the table above). No step was added or removed.

### Find your way around the Library
- Category: Attorney FAQs
- Section: DELA: Library and documents
- File in this project: docs/help/articles/attorney/find-your-way-around-the-library.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/festive-ritchie-677dzl/docs/help/articles/attorney/find-your-way-around-the-library.md)
- Why: the Library now has twelve areas, all on from the start, and "Browse by area" lists only areas that hold something.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | - On the left, under **Browse by area**, is the list of your firm's areas. **All areas** is at the top. A firm starts with four areas: Client intake, Matter management, Billing and Firm operations. A Library administrator can turn on more. | - On the left, under **Browse by area**, is the list of the areas your firm has playbooks in. **All areas** is at the top. An area shows in this list once it holds a playbook (on the **Files** tab, once it holds a file), so the list stays short. A firm starts with twelve areas to choose from: Client intake & engagement, Matter management, Legal research & drafting, Billing & finance, Firm operations, HR & training, Marketing & business development, IT & systems, Discovery & litigation, Filings & deadlines, Transactions & closings, and Risk & compliance. A Library administrator can turn off the ones the firm does not use. |
| Why you would use it | - Playbooks are grouped by what the firm does, so a new team member finds the intake steps under Client intake. | - Playbooks are grouped by what the firm does, so a new team member finds the intake steps under Client intake & engagement. |
| How to use it | 2. **Browse by area:** in the list on the left under **Browse by area**, click an area, for example "Client intake". Click **All areas** to see every area again. The counts on the status buttons change to match the area you chose. | 2. **Browse by area:** in the list on the left under **Browse by area**, click an area, for example "Client intake & engagement". Click **All areas** to see every area again. The counts on the status buttons change to match the area you chose. |

Steps added or removed: None.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. Neither article has a screenshot.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help between eeb731b (the version before) and 2e841c7.
- [x] Every button and box name matches the screen (checked against app/dela-app.js and the browser tests).
- [x] No number from settings is used.
- [x] Every category and section name matches this project.
- [x] No screenshot is involved.
