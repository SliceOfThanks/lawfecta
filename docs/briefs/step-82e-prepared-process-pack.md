# Feature brief: claim listings in two steps (website import, then the Team connector finishes the setup)

Step: 82e (adds to Step 82, the Lawfecta Team connector)   Spec references: docs/briefs/step-82-admin-pipeline-connector.md (82b, 82c), step-82d-growth-claim-listings.md, step-127-library-headings.md, step-134-sop-one-document.md, step-126-swimlane-editor.md, step-109c-library-checklists.md, step-124-checklist-generate-and-headings.md, migrations 0162, 0163, 0189, 0197, 0202
Status: FINAL PLAN. Every question answered by Stacey on 2026-12-28. Not approved to build: Stacey 2026-12-28, "DO NOT BUILD ONLY PLAN" and "WE ARE NOT BUILDING JUST EVALUATING". The build starts when she says to build.

This is the final plan. It replaces the earlier drafts of this brief.

## Stacey's decisions (all 2026-12-28)

| # | Decision | Her words |
|---|---|---|
| 1 | Claim listings are made in two steps: the Brilliant Directories back office from a CSV, then the Team connector from a CSV | "STEP 1 BD BACKEND VIA CSV, THEN STEP 2 MCP CONNECTOR TO CREATE PLAYBOOKS AND FINALIZE SETUP VIA CSV" |
| 2 | The connector manages every listing on a claim plan, whoever created it | "YES ANY USING THE CLAIM LISTING SUBSCRIPTION" |
| 3 | Which website plans are claim plans is set in Settings, with attorneys, freelancers and agencies each on their own | "IN SETTINGS NEED TO BE ABLE TO SET WHICH MEMBERSHIP PLANS ARE CLAIM" |
| 4 | The details for SOPs and profiles come from the CSV. Nobody reads a website in the chat | "WE WILL UPLOAD INT HE CSV TO THE CONNECTOR THE DETAILS NEEDED" |
| 5 | A listing needs no website | "THE LISTING SHOULD BE ABLE TO BE CREATED USING THE CSV WE UPLOAD" |
| 6 | SOPs are written before outreach | "before outreach because we are cold emailing them telling them we set it up" |
| 7 | Up to 3 SOPs for an attorney, and not always 3 | "3", "we wont be doing 3 everytime" |
| 8 | They fill the Free plan's Library; the attorney can delete them | "Yes, they can delete them as needed" |
| 9 | A pack fits the Free plan: 3 documents in all | "Yes." |
| 10 | A checklist only when asked for | "NO ONLY WHEN INDICATED" |
| 11 | A chart when the SOP names two or more roles, drawn from the steps | "From the steps. It is free and matches exactly." |
| 12 | The checklist is linked to its SOP and listed right after it under the heading | answer 7 |
| 13 | One heading for a pack; a lone document sits under "Not under a heading" | "One per pack, OTHERWISE UNDER THE UNLISTED/UNCATEGORIZED ONES" |
| 14 | SOPs arrive as the firm's own drafts, with no "Prepared by Lawfecta" notice and no chat behind them | "ADDED FOR THE FIRM AS IF THEY GENERATED THEM (DOESNT NEED TO HAVE A CHAT LOG BUT CREATED SOPS)"; drafts, answer 4 |
| 15 | Everyone with the Team connector can do all of it | "anyone with admin mcp should eb able to use the claim listing mcp" |
| 16 | No gig offer. Gigs are separate | "CREATING A GIG IS SEPERATE FROM CREATING PLAYBOOKS/SOPS" |
| 17 | Subjects: practice area processes and other firm work, from a list in Settings that Claude drafts and she edits | answers 1 and 3 |
| 19 | No lawyer's review is needed before this is turned on | "no we do not need attorney to review we can unrestricted create claim listings" |
| 18 | The AI budget is 80 dollars a month on Claude Opus 5.6, usable in one day, changed in Settings | "$80/mo is fine. we should able to use the entire allocation in one day if needed" |

## Revision of 2027-01-01 (Stacey, plan only): the workflow, a website plugin, and the agents

Stacey's words: "for attornreys (1) attorneys - upload csv in BD and it populates as a claim listing in dela (2) via mcp we call the connector for attorneys and generate playbook headings, and sops and checklists ,may upload csv with info on the cration of these items to automate it-- FOR FREELANCERS (1)upload csv in BD and it populates as a claim listing in dela (2) public link created". She also asked to evaluate a Brilliant Directories plugin or widgets for this, and how many agents the build needs. Not approved to build.

### What already works (checked in the code, 2027-01-01)
- A member imported in the back office on a claim plan already shows in the admin area, "Pipeline" page, card "Profile links", list "Claim listings", with "Open" and "Copy link". Dela AI reads that list from the website by plan (profileLinks in the server function).
- The public link exists for every such listing: the site address followed by /claim?m= and the member number. The old website profile address also lands there (widget DELA-ClaimButton).
- So the freelancer workflow (import, then a public link) needs no build. What is missing for freelancers is only a way to get all the links at once.
- For attorneys the imported listing shows in that list but is not in the pipeline until someone adds it, and the SOP tool writes one SOP with a notice.

### What the build adds to the plan above
- Release 1 gains "Read new listings from the website": the list Dela AI already reads by plan is kept, every attorney listing on an attorney claim plan joins the pipeline as "Listing built" from that one read, and claim links and the import check use the kept copy. About 200 single reads of the website are saved for 200 attorneys. A button "Read new listings from the website" on the Pipeline page and a connector tool `claim_import_check` start it.
- Release 1 gains the public links in bulk: `claim_links_status` and the "Profile links" card give a table of member number, name, kind and public link that can be copied into a sheet, for freelancers, agencies and attorneys.
- Releases 2 and 3 are unchanged: headings, SOPs and charts from the setup CSV, then checklists.

### A Brilliant Directories plugin or widgets: evaluated, not in this build
- The import itself is the website's own tool and needs nothing from us.
- What a plugin could add: (a) a team-only page on the website with one button that sends the new claim listings to Dela AI straight from the website's database, signed like DELA-Auth, so no website API call is used at all; (b) a check of the CSV before import (columns, emails, people who asked not to be listed); (c) the claim state shown in the back office.
- Why not now: the one list read in release 1 costs a handful of API calls for 200 listings, so (a) saves little; (b) duplicates `claim_import_check`; (c) is on the Pipeline page. A widget that reads the website's database depends on the website's internals and is one more thing Stacey installs by hand.
- Decision recorded as Claude's recommendation: no plugin in releases 1 to 3. Option (a) stays open as a later step if the API count after release 1 is still a concern.

### Agents for the build
- 3 build agents, split by file so they never edit the same file: database (migrations and their tests), server (the connector tools in the server function and their tests), screens (the admin page, help articles, CSV templates, browser tests). In each release the database agent goes first, then server and screens together.
- 1 review agent for each release, started fresh with only the difference, before the project's own "AI review" run (one run for each release, three in all).
- 1 debug agent, started only when a failing test is not explained within the hour. None standing.
- The chat that starts them coordinates, merges and records the release. Five agents at most, never more than three at once.
- GitHub Tests: one push for each release candidate, and document saves marked so that no run starts.

### Time to the Lawfecta Team
An estimate, not a measurement. With the agents above: release 1 one working day, release 2 two working days, release 3 one working day, so about four working days from the word to build until all three are on for the Lawfecta Team, and one day until the first. Without agents the earlier figure stands (five and a half to seven). Each release also waits for one agent check run by Stacey.

### Correction of 2027-01-01 (Stacey): website categories do not apply to attorneys
Stacey: "for attorneys the way you set up does not work because top categories dont apply to them". The website's top categories are freelancer service types (Paralegal Services, Law Clerk Services, Virtual Assistant & Admin Support and the like); practice areas such as Family Law sit under them as sub categories of a service. An attorney listing has no top category.
- Today the SOP subject is picked from the listing's top category, so every attorney gets the default subject ("Take in a new client").
- In this plan the attorney's practice area comes only from the setup CSV (column practice_area), never from a website category. Empty means no practice area, and a "matter_opening" SOP is then worded in general terms. The rule "Empty: the listing's category" in the attorney CSV table below no longer applies.
- The pipeline keeps the practice area from the setup CSV, so the Pipeline page and `attorney_find` can filter by it.
- The attorney import file for the website has no profession_name and no services column.
- Correction, Stacey 2027-01-01: the website import needs a top category. Attorney rows carry profession_name "Attorneys" (the existing top category, ID 49) and no services column. Dela AI still takes an attorney's areas of law only from the Attorneys sheet, never from this category.

### The attorney setup CSV by area of law (Stacey 2027-01-01, plan only)
Stacey: "for attorneys since we cant choose top category evaluate define and plan how wen we connect via mcp what the csv we upload need to have to ensure we create the items petr the law firms area of law(s)". This section replaces the table "The setup CSV for attorneys" below.

Evaluation
- Dela AI already drafts from firm facts: practice areas (a list), states, size, roles and systems (the FirmFacts the drafting prompt takes). Today the team tool fills only one practice area, from a website category an attorney does not have, and the state.
- An attorney's own profile in Dela AI holds practice areas (up to 20) and states. A claimed account starts with both empty.
- So the setup CSV must carry the areas of law itself, for the firm and for each document.

Shape: one row for each SOP. An attorney with three SOPs has three rows with the same bd_member_id. Each row names its own area of law, so a firm with two areas gets an SOP for each.

| Column | Required | Rule |
|---|---|---|
| bd_member_id | Yes | The website member number. |
| firm_practice_areas | Yes, on the firm's first row | Every area of law the firm practices, separated by a semicolon. Names from the list below. |
| states | No | Two-letter states where the firm practices, separated by a semicolon. Empty: the listing's state. |
| firm_size | No | solo, 2-5, 6-20 or 21+. |
| roles | No | Who works at the firm, separated by a semicolon. Two or more roles give the SOP a chart. |
| software | No | The tools the firm uses, separated by a semicolon. |
| heading | No | The Library heading for this attorney's documents. Empty: the area of law when every row has the same one, otherwise "Firm processes". |
| sop_subject | Yes | One key from the subject list. |
| practice_area | For a subject marked "by area" | One area from firm_practice_areas. Empty for a general subject. |
| focus | No | A narrower matter type inside the area, for example "Divorce / Dissolution". Free text, 80 characters. |
| sop_title | No | Your own title. Empty: the subject's title worded for the area, for example "Open a new family law matter". |
| checklist | No | yes writes a checklist for this SOP. Empty: none. |
| details | No | How this firm does this work. Up to 6,000 characters. |

The firm columns are read from the attorney's first row; later rows may repeat them or leave them empty.

The list of areas of law (new setting pipeline.practice_areas, Stacey edits it): Family Law; Civil Litigation; Criminal Defense; Personal Injury; Mass Tort Litigation; Bankruptcy; Estate Planning; Probate & Trust Administration; Business / Corporate Law; Real Estate Law; Immigration Law; Employment Law; Intellectual Property; Landlord Tenant Law; Worker Compensation; Administrative Law; Education Law; Insurance Defense. These are the 18 names the website already uses under "Paralegal Services" (Stacey's category export of 2027-01-01), so an attorney's area matches the freelancers who serve it. It is a Dela AI setting; no website category is created or changed. A name not on the list is refused with the closest names offered.

Subjects, and whether each is written by area: new_consult (by area), intake (by area), matter_opening (by area), discovery (by area), closing_matter (by area), conflict_check (general), legal_research (general), billing (general). The setting pipeline.practice_playbooks holds this mark for each subject.

What the area of law changes
- The title and the wording of the SOP and its checklist: the documents, parties, forms and stages that area uses, and the focus when given.
- The document's own "practice area" and "jurisdiction" fields in the Library.
- The heading name.
- The attorney's profile after they claim: practice areas and states are filled from the CSV, for the attorney to change.
- The pipeline: the Pipeline page and `attorney_find` filter by area.

What it must not do: state a deadline, a filing fee, a statute or a court rule as fact. Dela AI writes "per your court's rules" or a step to look it up, and every step stays marked as its suggestion until the attorney confirms it.

Checks before any AI runs, each refused with the row number and the reason: an area not on the list; a "by area" subject with no practice_area; a practice_area not in firm_practice_areas; more than 3 documents for one attorney (SOPs and checklists together); the same subject and area twice; an unknown subject.

Adds about half a working day to release 2.

### Headings by CSV, tools with help centers, and master documents (Stacey 2027-01-01, plan only)
Stacey: "(1)attorneys - in the library we can add sop/checklists to headings and need to be able to allocate that via the csv and mcp (2) for attorneys we need to be able to add technology tools and link the helpcenters in csv so when SOP's are drafted it adds context (3) we should be able to bulk add attorneys in one area of law and have master SOPs created that get added to all of them ... we upload 50 family law attorneys, in MCP we uploas csv and note what sop/checklist etc we want to draft and it drafts then adds the same SOP for all members listed in the csv". This section replaces "The attorney setup CSV by area of law" above where the two differ. Not approved to build.

Evaluation (checked in the code)
- Library headings hold SOPs, checklists and policies as numbered steps, and a document with no heading shows under "Not under a heading" (step 127). The team tool cannot place a document under a heading today.
- Dela AI already learns a firm's tools: a list of tools for each firm ("Your firm's tools"), a confirmed help address for each tool, one shared note for each tool written from its help pages or from the Lawfecta Team's materials when the help site blocks readers, and document steps tagged "From Clio's help page" (steps 96b-2 and 96b-3). The team tool does not use any of it today.
- Each document is one AI call today, so 50 attorneys with 3 documents are 150 calls. A master written once and copied is 3.

The design: two sheets uploaded together through the connector

Sheet 1, "Documents": one row for each master document. A "set" is a named group of documents that every attorney assigned to it receives.

| Column | Required | Rule |
|---|---|---|
| set | Yes | A name for the group, for example "Family Law starter". |
| type | Yes | sop or checklist. |
| subject | Yes | A key from the subject list, or "custom" with a title. |
| title | For custom | The document's title. Empty: the subject's title worded for the area. |
| practice_area | For a subject written by area | One area from the list of areas of law. |
| focus | No | A narrower matter type, free text. |
| heading | No | The Library heading this document sits under. Empty: "Not under a heading". Several headings in one set are allowed. |
| order | No | Its place under the heading: 1, 2, 3. Empty: the order of the rows. |
| checklist_for | For a checklist | The title or subject of the SOP in the same set that it belongs to; it is linked to that SOP. |
| roles | No | The roles the document names, separated by a semicolon. Two or more give an SOP its chart. |
| tools | No | The tools the document uses, separated by a semicolon, by the name in the Tech catalog. |
| tool_help | No | For a tool Dela AI does not know: the tool's name, an equals sign and its help center address, several separated by a semicolon. |
| details | No | How the work is done. Up to 6,000 characters. |

Sheet 2, "Attorneys": one row for each attorney.

| Column | Required | Rule |
|---|---|---|
| bd_member_id | Yes | The website member number. |
| sets | Yes | The set or sets this attorney receives, separated by a semicolon. |
| firm_practice_areas | No | The firm's areas of law. Empty: the areas of the documents in its sets. |
| states | No | Empty: the listing's state. |
| tools | No | The firm's own tools, saved to "Your firm's tools" when they claim. Empty: the tools of its sets. |

An attorney who needs a document of their own gets a set with one attorney in it. There is one way in, not two.

How it runs (three connector steps, one prompt can run all three)
1. Check: both sheets are checked before any AI runs. Refused with the row and the reason: an unknown set, subject, area or tool without a help address; a checklist whose SOP is not in the set; a set that gives one attorney more documents than pipeline.pack_max_documents; an attorney not in the pipeline or already claimed.
2. Draft the masters: Dela AI writes each document of each set once. The answer lists each master with its title, heading, steps and a preview. Masters are kept (new table) with who drafted them and can be drafted again.
3. Apply: each attorney receives a copy of every master in their sets, under the headings and in the order given, waiting for their claim. No AI runs. Applying is refused until the team has said the masters are good; the prompt can say "apply without review" to do both at once.
Masters are kept by set name. A later sheet that names an existing set and brings no Documents rows applies the kept masters to new attorneys at no AI cost.

Tools and help centers
- A tool named in "tools" that the Tech catalog or the confirmed help addresses know: its shared note is given to the drafting as material, and steps that follow it carry the tag "From <tool>'s help page" with the link, as for any attorney's document.
- A tool given in "tool_help": the address is saved as confirmed (the team gave it), Dela AI reads it once with its safe reader and keeps one shared note for every firm. A help site that blocks readers is reported in the answer; the team adds materials on the Tech catalog page, and the document is drafted without that tool's note in the meantime.
- On claim, the attorney's tools are saved to "Your firm's tools" on their Profile, so their later documents and gigs use them.
- Dela AI never reads a help center more than once for the same tool in a run, and the readings count against the AI budget.

What does not change: drafts with no notice; no gig offer; the areas of law list; charts from the steps; no deadline, fee, statute or court rule stated as fact; the cap of 3 documents for each attorney (pipeline.pack_max_documents), which Stacey can raise in Settings; documents beyond the attorney's plan limit wait.

Claude's choices, open to revision by Stacey: two sheets; masters reviewed before they are applied unless the prompt says otherwise; masters kept for reuse; the cap stays at 3.

Cost: 50 attorneys with a set of 3 documents are 3 AI calls (under 1 dollar at the reported price) in place of 150 (about 27 to 38 dollars).

Releases, revised: 1 the listings (unchanged); 2 sets of master SOPs, headings by CSV, tools and help centers, areas of law, the budget, team access; 3 checklists in sets, linked to their SOP. Estimate with the agents: one, three and one and a half working days, five and a half in all.

## Release 1 as built (2027-01-01, acceleration mode: Claude's questions and answers)

Stacey 2027-01-01: "build step 82e". Release 1 is built on the site's commit c91f4570 (release record 96). Migration 0930_claim_imported.

What it does:
- Settings, section Pipeline: "Claim listings: the website plan numbers that are claim plans, for each kind of listing" (claim.plans_by_kind). Attorneys, freelancers and agencies each have their own list of plans. The pipeline follows it. The two older settings are no longer read, except as the starting values.
- Pipeline page, card "Profile links": the button "Read new listings from the website". One list read of the website for each claim plan. Each new listing is kept in Dela AI, checked for duplicates and for people who asked not to be listed, and every attorney listing joins the pipeline as "Listing built". The list has a "Kind" column, a kind filter and "Copy the list for a sheet" (member number, kind, name, company, city, state, public link).
- Team connector: two new tools. claim_import_check does the same read and answers with the counts, the flagged listings and each new listing's public link. claim_public_links lists kept listings with their public links, from Dela AI's copy, with no website read.
- claim_listing_fix, claim_listing_remove and claim_links_make now work on a listing imported in the back office. A claim link for a listing read in the last 24 hours (claim.import_fresh_hours) needs no second website read.

Questions Claude answered:
1. Change the shape of the old setting claim.plan_ids, or add a new one? A new one (claim.plans_by_kind). Older code keeps working if a release is rolled back.
2. Where are imported listings kept? In the same table as listings Dela AI creates, in an "import" batch, so every claim tool works on them. They do not count toward the daily limit on listings Dela AI creates.
3. Is the same website a duplicate? No. Two attorneys at one firm share a website. A duplicate is the same email, or the same name and state.
4. What happens to a flagged listing? It is kept and reported. Nothing on the website is changed. Someone who asked not to be listed is kept out of the pipeline, and the team is told to take the listing down.
5. A plan named under two kinds? It counts once, for the first of attorney, freelancer, agency. A company on a freelancer claim plan is an agency.
6. A listing taken down before and active again on the website? Reported, and left taken down in Dela AI.
7. A Brilliant Directories plugin? Not built. The list read covers it with no code on the website.
8. Who may run the read? The owner, and the role Growth while the setting "Growth manages claim listings" is Yes. Same rule as the other claim tools.
9. How many website calls? One for each claim plan per 100 listings. Three plans with under 100 listings each is three calls.

Tests: supabase/tests/claim_import_test.sql, supabase/functions/api/pipeline_test.ts (the step 82e test), tests/pw/pipeline-test.js (the Profile links card). Check file: docs/tests/step-82e-claim-import-and-sets-check.md.

Only real use can prove: the website's list by plan returns the fields the read uses (name, company, city, state, email, listing type, sign-up date) for members imported by CSV (docs/PILOT_CHECKS.md 82e-1).

## Release 2 as built (2027-01-01, acceleration mode: Claude's questions and answers)

Releases 1 and 2 go out together as one version: one GitHub Tests run and one AI review in place of two of each (Stacey wants both kept low).

What it does:
- Five tools on the Team connector, for the owner and the role Growth: sop_set_check (both sheets checked before any AI), sop_set_draft (one master SOP for each call, inside the month's budget), sop_set_status, sop_set_apply (copies to attorneys, no AI), sop_set_withdraw (takes back copies that still wait).
- A master is kept by set name and document (subject, area of law, title or focus). The same row again costs nothing; replace: true drafts it again.
- The draft is written from the sheet: subject, area of law, focus, roles, tools and the details. No website text. Contact details, client names and passwords are removed before the AI and again after.
- A tool's help center page is read (no AI) and given to the AI as material. The Lawfecta Team's own note on a tool is used first when there is one. A page that cannot be read is said so.
- Two or more roles in the steps: a swimlane chart drawn from the steps, with no AI.
- A copy waits until the attorney claims. It lands in their Library as their own draft ("First draft by Dela AI"), under the heading from the sheet (made when the firm has none by that name), in the sheet's order, with the firm's states. No "Prepared for you by Lawfecta" notice and no gig offer. The first opening is still "playbook opened".
- The budget: pipeline.prep_budget_dollars (80). Spend is recorded for each AI call in pipeline_spend, in millionths of a dollar, append-only. The month is the calendar month in Pacific time. The card "AI budget for prepared documents" on the Pipeline page shows budget, spent, left, about how many more, and the sets.
- Settings, section Pipeline: the budget, the expected cost of one document (40 cents), most documents for one attorney (3), most attorneys in one copy call (100), the areas of law (18), the subjects (8). The price of Claude Opus 5.6 ($4 in, $20 out for a million tokens) is added to the price list.
- The older one-document tool (playbook_prefill) stays as it was, owner only, with its notice. It keeps to its own rows.
- The switch pipeline_prefill covers both. Its condition (a lawyer's review) is marked as met by Stacey's words of 2026-12-31.

Questions Claude answered:
1. One call drafts how many documents? One. A draft takes up to a minute and a connector call must stay short. Claude in the chat calls once for each row.
2. Are help center pages read with AI? No. The page text is fetched and handed to the draft as material. It costs nothing by itself.
3. What if the help page cannot be read? The draft goes ahead with the tool's name only, and the answer says so.
4. What makes two rows the same document? The same set, type, subject, area of law and title or focus. Letter case in the set name does not matter.
5. Is a set's text different for each firm? No. Only the states are filled in for each copy. A firm that needs its own wording gets its own set.
6. Where do the firm's areas of law and states go? Into the pipeline record. They are not written to the attorney's profile at claim: saving a profile can push to the website listing, and that needs Stacey's word.
7. What if the attorney's plan has no room? The copy stays waiting and is tried again at their next visit. The most for one attorney is 3, which fits Free.
8. Can a copy be taken back? Yes, while it waits. One that is in the attorney's Library is theirs.
9. Does the old daily count of 20 still apply? Only to the older one-document tool. Sets use the monthly budget.
10. A failed draft? Its tokens are still counted against the budget, nothing is kept, and the answer says what it cost.
11. Where does a finished draft show in the Library? Under "Needs your review", like any first draft by Dela AI.
12. Checklist rows? Built as release 3, below.

Release 3 as built (2027-01-01), going out with releases 1 and 2:
- A row of the Documents sheet with type "checklist" names its SOP in "checklist_for" (that SOP's subject or title, in the same set). A checklist is made only where the sheet asks for one.
- Dela AI writes the checklist from the SOP's master, with the same instructions as the Library's "make a checklist from this SOP". The SOP is drafted first. The cost counts against the same budget.
- The checklist takes the SOP's heading and order. Its copy arrives right after the SOP under that heading and is linked to the SOP (not required). It counts as one of the attorney's 3 documents.
- Refused with plain words: no checklist_for, no SOP of the set by that subject or title, more than one that fits (add the area of law), the SOP not drafted yet.
- Questions Claude answered: is the link "required"? No, the attorney decides that. What if linking fails? Both documents are still delivered and the attorney can link them by hand.
- Migration 0932_pipeline_set_checklists. Tests in the same three test files.

Tests: supabase/tests/pipeline_sets_test.sql, supabase/functions/api/pipeline_test.ts (the "sets of master documents" test), tests/pw/pipeline-test.js (the budget card and the set document). The guide for the team with the prompts: docs/templates/sop-sets-guide.md, with docs/templates/sop-set-documents.csv and docs/templates/sop-set-attorneys.csv.

## Who
- Stacey (owner) and everyone with the team role "Growth" (Michelle), each in her own Claude or ChatGPT through the Lawfecta Team connector (/mcp/admin).
- The people listed: attorneys, freelancers and agencies with a claim listing on Lawfecta (www.lawfecta.co).
- A claimed attorney, on any attorney plan (att_free, att_plus, att_pro, att_business), who finds the SOPs in their Library.

## What

### Step 1: the listings are made on the website
The team imports a CSV in the Brilliant Directories back office. Each row goes on the claim plan for its kind (today: attorney 15, freelancer 6, agency 16). Dela AI is not part of this step.

### Step 2: the Team connector finishes the setup from a CSV
In one Claude chat, the person attaches the setup CSV and the connector does four things.

1. **Checks the imported listings** (new tool `claim_import_check`). It takes the website member numbers and, for each: confirms it is active and on a claim plan, looks for a duplicate (same name and state, same email, an email a Dela AI member already has), and looks for a person who asked not to be listed. Attorneys join the pipeline as "Listing built". A problem comes back in plain words; nothing is changed on the website.
2. **Attorneys: writes the SOPs** (`playbook_prefill`, changed). For each row: up to 3 SOPs chosen from the subject list, written by Dela AI from the details in the row. A chart is drawn on an SOP that names two or more roles. A checklist is written for an SOP only when the row asks for one. Two or more documents sit under one Library heading, in order.
3. **Freelancers and agencies: fills the profile** (`claim_prepare_save`, as today): headline, summary, experience, education, skills, software, practice areas, services, promotions, articles.
4. **Makes the claim links** (`claim_links_make`, as today) for the outreach email. The team sends the email from its own tool and records it with `outreach_mark`.

### What the attorney gets
- The SOPs wait until the attorney claims. The first time they open Dela AI, the documents are in their Library as drafts, like SOPs they made with Dela AI: no notice on top, no chat. Each step is marked as Dela AI's suggestion until they confirm it, as on any draft Dela AI writes. They edit, approve or delete each one.
- Where they came from is kept in the audit and shown to the team only.

### The setup CSV for attorneys
| Column | Rule |
|---|---|
| bd_member_id | Required. The website member number. |
| sops | Up to 3 subject keys from the list, in order, separated by a semicolon. Empty: "intake". |
| checklists | The subject keys that get a checklist. Empty: none. |
| heading | The heading's name. Empty: "New client intake" when every SOP is an intake subject, otherwise "Firm processes". Not used for a single document. |
| practice_area | The firm's practice area, for the wording of the SOPs. Free text, for example Family Law. Not taken from a website category. Empty: none. |
| roles | Who works at the firm, for example "Attorney; Paralegal; Intake specialist". |
| software | The tools the firm uses. |
| details | Free text about how the firm works: who it serves, how clients reach it, what happens first. Up to 6,000 characters. |

A pack holds at most 3 documents, SOPs and checklists together. Dela AI writes only from what the row holds. With few details the SOP follows the subject's standard steps, and nothing about the firm is invented. No contact details, client names or sensitive data.

### The setup CSV for freelancers and agencies
bd_member_id, headline, summary, experience, education, skills, software, practice_areas, then for each service (up to 8): service_title, service_for_whom, service_price_from, service_price_to, service_unit (hour or project); for each promotion (up to 3): promotion_title, promotion_text, promotion_code, promotion_ends; for each article (up to 3): article_title, article_text. A template file ships with the build (docs/templates/claim-setup-freelancers.csv, and docs/templates/claim-setup-attorneys.csv for attorneys).

### The subject list (Claude's draft for Stacey to edit, kept in the setting pipeline.practice_playbooks)
| Key | SOP title | Library area |
|---|---|---|
| new_consult | Handle a new consult request | Client intake & engagement |
| conflict_check | Run a conflict check | Client intake & engagement |
| intake | Take in a new client | Client intake & engagement |
| matter_opening | Open a new matter, worded for the practice area (family, injury, estate, immigration, criminal, or general) | Matter management |
| legal_research | Assign and review legal research | Legal research & drafting |
| discovery | Prepare and track discovery | Discovery & litigation |
| closing_matter | Close a matter | Matter management |
| billing | Prepare and send monthly invoices | Billing & finance |

Each subject also holds what starts it and what done looks like, as the six subjects do today. Stacey adds, renames or removes subjects in Settings, under "Pipeline".

## Where
- Brilliant Directories back office: the member import (step 1).
- The Lawfecta Team connector:
  - New: `claim_import_check` (member numbers, up to 50), `prefill_status` (what was written, what is waiting, what failed, the budget left).
  - Changed: `playbook_prefill` takes rows from the setup CSV (up to 50 in a call) and no longer needs a website address or website text. Dela AI writes them a few at a time in the background, as it creates listings today. It is shown to everyone with the Team connector.
  - Changed: `claim_listing_fix`, `claim_listing_remove`, `claim_listing_read`, `claim_prepare_save` and `claim_links_make` work on every unclaimed listing on a claim plan, whoever created it.
  - Changed: `attorney_record` lists every document written for the attorney. `pipeline_rules` gives the claim plans and the budget.
  - Unchanged and outside this step: `gig_draft_from_playbook`.
- Admin area, "Pipeline" page (https://www.lawfecta.co/dela-admin?tab=pipeline): a card "AI budget for prepared documents" (budget, spent this month, left, about how many more documents); a card "Prepared documents" (member, titles, waiting or delivered, opened, who prepared it); "Team activity" shows each check and each document with who did it.
- Admin area, "Settings", section "Pipeline": the claim plans for each kind, the subject list, the budget, the pack size.
- The attorney's Library (https://www.lawfecta.co/dela?tab=library): the heading with its steps, or the single document under "Not under a heading". No new screen.

## When
- Step 2 runs whenever the team has imported listings. SOPs are written then, before outreach.
- Documents wait until the attorney claims and opens Dela AI. They are delivered in order: the heading, then each document. If the Library has no room for all, SOPs go first and the rest waits and is tried again each time the Library is opened.
- A waiting document can be replaced by sending its row again with "replace". Once it is in the attorney's Library it is theirs.
- "Playbook made" is recorded when the first document is written; "Playbook opened" when anyone at the firm first opens one.

## Why
- For the team: one import, one sheet, one chat. No waiting on the owner, no reading websites.
- For the attorney: the cold email can truthfully say their SOPs are set up, and on claiming they see their own process in order with a chart of who does what.
- For Lawfecta: each approved SOP is a possible gig, and a Library that is not empty on day one gives a reason to stay.

## How it could go wrong
- An import in the back office sends the website's own welcome email or sets a known password: checked once before the first real import, with a connector prompt for Stacey (part of release 1).
- A listing on the wrong plan: `claim_import_check` says which kind each listing is and refuses one that is not on a claim plan.
- A person who asked not to be listed is imported again: `claim_import_check` names them, and the team takes the listing down with `claim_listing_remove`, which now works on imported listings.
- The same row sent twice: one document for each attorney and subject; a second is refused unless "replace" is set; the same request_id is kept once.
- A row asks for more than 3 documents, or an unknown subject: refused before Dela AI runs, with the reason.
- Thin details: the SOP follows the subject's standard steps; nothing is invented about the firm. The check file reads one.
- Contact details, client names or logins in the details: removed before Dela AI sees the text and again from what it writes.
- Dela AI fails on document 2 of 3: document 1 is kept, `prefill_status` names what is missing, and sending the row again finishes it.
- The budget runs out in the middle of a sheet: what was written is kept, the rest is not started, and the answer says how much is left and when the month starts again.
- Someone uses the whole budget in a day: allowed (decision 18). "Team activity" shows who, and the budget is raised or lowered in Settings.
- An attorney never claims: the documents wait and are never shown to anyone. The budget spent on them is not returned (decision 6).
- An attorney on the Free plan finds the Library full: by decision 8 they delete what they do not want or upgrade.
- An attorney is surprised by documents they did not write: there is no notice (decision 14), so the outreach email says it, and a help article explains it.
- The attorney's Library has that heading name already: the documents join it at the end.
- A claimed listing: every team tool stops; it belongs to the member.
- The role is taken away, or the switch is off: every call checks both at that moment.
- A rollback to older code: the migrations only add, and the old function names keep answering.

## Help article
- For attorneys: "Starter SOPs in your Library" (audience attorney, every plan, shown when the switch pipeline_prefill is on): what they are, that they are drafts to edit, approve or delete, and how the Library limit counts them.
- For the Lawfecta Team: "Claim listings with Claude" rewritten for the two steps, with both CSV templates and the exact prompts. docs/handoff/claim-listings-connector.md is replaced at the same time.

## Settings and switches it uses
- claim.plan_ids, changed: for each kind (attorney, freelancer, agency) a list of website plan numbers. Today one number each: 15, 6, 16. Stacey edits it in Settings, under "Pipeline". The second list, pipeline.claim_plan_ids, is no longer read; the pipeline follows the attorney list.
- pipeline.practice_playbooks: the subject list above.
- New pipeline.pack_max_sops: 3. New pipeline.pack_max_documents: 3. New pipeline.pack_chart_min_roles: 2.
- New pipeline.prefill_budget_cents_month: 8000 (80 dollars). No daily count: pipeline.prefill_per_day is no longer read.
- ai.price_cents_per_mtok: gains Claude Opus 5.6. Price lists report 4 dollars for a million tokens in and 20 dollars out, the same as Claude Opus 5.5; it is confirmed on Anthropic's own price page before the release.
- Existing: att.playbooks_saved (Free 3, Plus 15, Pro 50, Business no limit), library.heading_max_steps (50), library.checklist_max_items (100), claim.prepare_limits.
- Switches: pipeline_prefill (off; see "The switch" below), claim_listings and claim_in_dela (on for everyone), library_headings, sop_one_document, swimlane_editor, library_checklists, checklist_generate (on for everyone).
- No price and no fee.

## The AI budget
- 80 dollars for the calendar month, counted from the real tokens of every SOP and checklist the team had written, at the model's saved price. The count starts again on the 1st.
- Before each document Dela AI checks there is room for one more (the average of the last 20, 50 cents until there are any). No room: nothing is written, and the answer says what is left.
- These calls are recorded under their own task name, "pipeline_prefill", so they can be counted.
- Stacey changes the amount in the admin area (https://www.lawfecta.co/dela-admin), "Settings", section "Pipeline", the line "Pipeline: AI budget for prepared documents in a month". It applies to the next call. Zero stops the writing.
- At the reported price, 80 dollars covers about 320 to 440 SOPs. It is Dela AI's own count, not a limit at Anthropic, and other Dela AI work on the same key is outside it.

## The switch
Writing documents for attorneys is behind the switch pipeline_prefill, which is off. When it was made (2026-11-24), the condition written on it was a review by Stacey's own lawyer of preparing content about people before they sign up.

Stacey 2026-12-28: "no we do not need attorney to review we can unrestricted create claim listings". The review is no longer a condition. The switch's written condition is replaced in release 2, and the switch is turned on for the Lawfecta Team when release 2 has passed its check. Until release 2 the switch stays off, because the tool behind it today is the old one: owner only, one SOP, with the "Prepared by Lawfecta" notice.

## Questions to make it better
All answered; see "Stacey's decisions". One thing Stacey does when she is ready, which does not hold up the build:
1. Edit the subject list.

## Plan
Three releases, each with its tests, its check file and its release record.

Release 1: every claim listing is the team's to manage
- claim.plan_ids as lists for each kind; the pipeline follows it.
- The claim tools work on every unclaimed listing on a claim plan.
- `claim_import_check`.
- The connector prompt for Stacey that checks the back office import.
- Useful on its own: freelancer and agency listings can then follow the whole two-step process.

Release 2: SOPs from the CSV
- Several documents for each attorney, with a subject, a kind and an order.
- `playbook_prefill` takes rows with details; no website; written in the background; `prefill_status`.
- The subject list; headings; charts from the steps (the server gets the page's drawing logic, with a test that both draw the same chart).
- Drafts with no notice; where they came from kept in the audit.
- Open to everyone with the Team connector.
- The monthly budget, its setting, its card and the Opus 5.6 price.
- The two help articles and the CSV templates.

Release 3: checklists
- A team path for the checklist generator.
- The "checklists" column; the checklist linked to its SOP and placed after it under the heading.
- "replace" replaces an SOP together with its checklist.

### What it needs before the first line of code
- Stacey's word to build.
- The commit the site runs on that day as the starting point, not main. The migration number is picked above the newest one then.
- The switch pipeline_prefill set to "Lawfecta Team only" for the tests, on Stacey's word.
- The test attorney (stacey+test-attorney@lawfecta.com, member 2396) in the pipeline, with room in its Library.
- A login with the role Growth for the Growth test. Proposed: the test agency account (stacey+test-agency@lawfecta.com, member 2399), given the role on the "Lawfecta Team" page. Michelle's working accounts are not used.
- Nothing in Stripe, no widget to install.

### Debug protocol
1. Start clean: run the existing tests on the starting commit and see them pass.
2. One bug, one failing test, one fix, in one commit whose message starts "Fix".
3. Where to look, in order: the connector's answer and its "Details:" block; "Team activity"; `prefill_status`; the prepared rows in the database by a plain select; the AI usage record for the call; the server function's logs for that minute.
4. The places a row can stop: refused at the gate (nothing written, nothing counted); the budget (nothing more started); Dela AI fails on one document (the earlier ones kept); delivery has no room (it waits and is tried again).
5. Ways to stop it without a release: the budget set to zero; pipeline.pack_max_sops set to 1; the switch pipeline_prefill off.
6. Going back: the migrations only add and the old function names answer, so a rollback switches the page code and the server function back.
7. A failed agent check: Claude reproduces it with its own browser test against the site, fixes it with a test, and runs that test again before sending a new check file, so the agent check runs once more and not in rounds.
8. Another chat released in between: merge the commit the site runs, run all tests again, and tell Stacey by the chat's title if two chats touch the same lines.

### Tests
| Kind | What it proves |
|---|---|
| Database | Plan lists for each kind; a listing on any claim plan is manageable and a claimed one is not; one document for each attorney and subject; 3 SOPs and 3 documents at most; "replace" touches only its own; the budget refuses at the right cent, allows the whole month in one day, and starts again on the 1st; the old functions still answer; Growth allowed, a removed role refused |
| Server | `claim_import_check` finds duplicates and people who asked not to be listed; every refusal happens before Dela AI runs; the same request_id is kept once; a failure on document 2 keeps document 1; contact details and logins removed; a chart only with two or more roles; no website needed; no answer mentions a gig; a model with no saved price is counted at the highest price |
| Chart match | The server's chart equals the page's "Use my steps" chart for the same SOPs |
| Browser | The attorney's Library shows the heading and steps in order, drafts with no notice, the chart, the linked checklist, "Approve the checklist before approving this SOP", a lone document under "Not under a heading"; the Pipeline page shows the budget card, the prepared documents and "Team activity" |
| Project rules | tools/rules_check.py and the "Dela AI" name test |
| GitHub Tests | Everything above, on the commit to be released |
| AI review | Once for each release, just before it |
| Agent check | One check file for each release, grouped by login |
| Pilot checks | The first real import checked; the first real attorney who opens prepared SOPs |

### Time from start to completion
An estimate from the size of the work, not a measurement.

| Stage | Working time |
|---|---|
| Preparation | half a day |
| Release 1: build, tests, release, agent check | one to one and a half days |
| Release 2: build, tests, release, agent check | three to three and a half days |
| Release 3: build, tests, release, agent check | one to one and a half days |
| Total | five and a half to seven working days |

What makes it longer: a check that fails and needs a second run, another chat releasing to the same files, or a wait for one of Stacey's steps.

## Success looks like
Owner (stacey@lawfecta.com), in Claude with the Lawfecta Team connector:
- `claim_import_check` on listings made in the back office says each one's kind, names a duplicate and a person who asked not to be listed, and adds the attorneys to the pipeline.
- `claim_listing_fix` changes the city of a listing made in the back office.
- An attorney row with "intake; matter_opening" and a checklist for "intake" is accepted; `prefill_status` then shows two SOPs and one checklist waiting, and which SOP has a chart.
- A row with three SOPs and a checklist is refused before Dela AI runs: a pack holds 3 documents.
- A row with no details and no website is written, from the subject's standard steps.
- The same row again is refused and names what exists; with "replace" only that document is replaced.
- Every answer ends with the budget left this month; no answer mentions a gig.
- A freelancer row fills the profile sections of a listing made in the back office.

Test attorney (stacey+test-attorney@lawfecta.com):
- The Library (https://www.lawfecta.co/dela?tab=library) shows the heading with three steps in order: the first SOP, its checklist, the second SOP.
- Each is a draft with no "Prepared by Lawfecta" notice, and each step is marked as Dela AI's suggestion.
- The first SOP's "Swimlane chart" section shows a chart with one lane for each role.
- Approving the SOP before its checklist is refused with "Approve the checklist before approving this SOP".
- A single prepared document sits under "Not under a heading".

Owner (admin area):
- "Pipeline" shows the card "AI budget for prepared documents" with the budget, spent and left, and the prepared documents with who prepared them.
- "Settings", section "Pipeline": changing the budget applies to the next call; adding a plan number to a kind makes a listing on that plan a claim listing.

Check the results:
- The role Growth runs every step through the connector (the test agency account with the role Growth).
- With the budget set to 1 dollar, the sheet stops after the documents that fit, and the answer says what is left.
- A member who is not on the team cannot reach any of these tools.

## AI review 171 (2027-01-01, the one review of this release)

https://github.com/SliceOfThanks/lawfecta/issues/171

Must fix, fixed before the release, each with a test:
- The free text of a Documents row (details, focus, title) was kept as typed. It is now cleaned before anything is saved or sent: logins and passwords, ID and account numbers, contact details and client names.

Must fix, not in this release:
- An attorney can pay under 5% after a change order signed before the first payment. This is in the fee code already on the site (step 156), it is the first item of the plan's next work, and this release does not touch that code.

Should fix, fixed, each with a test:
- Someone who asked not to be listed gets no claim link (claim_listings.asked_out, dela_claim_asked).
- Only an attorney claim plan marks a pipeline entry "listing built".
- ID and account numbers are taken out of what the AI reads and writes.
- The same document is not drafted twice at once (a draft that started in the last three minutes answers "already being drafted").
- A model with no saved price counts at the highest price in the list.
- A sheet longer than one call takes (60 document rows, 500 attorney rows) is refused in words.
- "Copy the list for a sheet" says "Copied" only when the browser did copy.

Left open, with the reason:
- The budget is checked before a draft, not set aside: two people drafting at the same moment can pass $80 by the cost of one draft. Small, and the card shows the true spend.
- The new numbers are not in config/decisions.json yet (the same gap as step 156's six limits). They are settings, read from Settings.
- The budget setting is in dollars, as Stacey types it. The spend is kept in whole millionths of a dollar.
- The draft is logged in the AI usage log as a chat of the team member: the log's list of task names is fixed by a database rule, and a new name needs its own migration.
- "Copy the list for a sheet" copies public profile links and has no warning column. The warning shows in the read's result and on the claim link.
- A claim link made within 24 hours of a read does not read the website again. The claim page reads it when the link is opened.
- Agreements above about $28,600 (step 156's open item).
- More tests the review asks for: one plan failing in a read, more than 200 listings, a full Library at first visit, the Growth refusal in the browser test.
