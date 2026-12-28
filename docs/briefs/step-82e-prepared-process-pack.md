# Feature brief: a prepared process pack for a pipeline attorney (several SOPs under a Library heading, with swimlane charts and checklists)

Step: 82e (adds to Step 82b, the document prepared for a pipeline attorney)   Spec references: docs/briefs/step-82-admin-pipeline-connector.md (release 82b), step-127-library-headings.md, step-134-sop-one-document.md, step-126-swimlane-editor.md, step-109c-library-checklists.md, step-124-checklist-generate-and-headings.md, migration 0162_pipeline_prefill.sql
Status: questions answered by Stacey on 2026-12-28. Not approved to build: Stacey 2026-12-28, "DO NOT BUILD ONLY PLAN". The build starts when she says to build.

Asked by Stacey 2026-12-28: "draft a brief, evaluate and plan how we can create with MCP connector for admin more thn 1 doc and include (1) headings in library (2) sops with swimline chart as needed (3) checklists".

This brief replaces an earlier draft of step 82e ("more than one prepared playbook"), which covered several documents only.

## Stacey's further decisions (2026-12-28, evaluating only, not building)

- The process she wants for claim listings, attorneys and freelancers: step 1, the listings are created in the Brilliant Directories back office from a CSV; step 2, the Lawfecta Team connector finishes the setup from a CSV (SOPs for attorneys, profile sections for freelancers).
- Who may prepare: "anyone with admin mcp should eb able to use the claim listing mcp". Every person who holds the Team connector (owner and Growth) prepares documents. This replaces the setting pipeline.growth_prepares in this brief: no separate switch for Growth.
- How the documents arrive: "THE PLAYBOOK/SOPS SHOULD BE ADDED FOR THE FIRM AS IF THEY GENERATED THEM (DOESNT NEED TO HAVE A CHAT LOG BUT CREATED SOPS)". No notice "Prepared for you by Lawfecta from your public website" on the document. The SOPs sit in the firm's Library like SOPs the firm made with Dela AI, with no chat behind them. Claude's reading, to confirm before a build: they arrive as drafts, as a document Dela AI writes for a member does, and the attorney approves them; nobody approves a firm's document for it.
- What the CSV for step 2 holds: the website member number is enough. The connector already reads the firm's website address from the listing, and the person's Claude opens that address and passes its text. A build would let the call take the member numbers of a whole sheet in turn.
- The daily cap (pipeline.prefill_per_day, 20) was Claude's proposal on 2026-11-24 against a runaway AI bill. It is Stacey's number to set.

Where this brief says "owner only", "Growth while the setting is Yes" or names the notice, these decisions come first.

## The AI budget for prepared documents (Stacey 2026-12-28, plan only)

Stacey: "i am using opus 5.6 via dela-admin setup and $80/mo is fine. we should able to use the entire allocation in one day if needed. i also need to be able to easily adjust the amount as needed to increase or lower the budget."

What changes from the rest of this brief: the stop is a budget in money for the month, not a count for the day. Where this brief says "the daily cap (pipeline.prefill_per_day, 20)", this section comes first.

How it works:
- One new setting, pipeline.prefill_budget_cents_month: 8000 (80 dollars, Stacey's number). Money is kept in whole cents.
- No daily limit. The whole month's budget can be used in one day. The setting pipeline.prefill_per_day is no longer read; it stays in the database so older code still runs after a rollback.
- The month is the calendar month in the time zone of quota.timezone. The count starts again on the 1st.
- What is counted: the real cost of every document the team prepared this month (SOPs and checklists), from the tokens Dela AI records for each call and the price for the model in the setting ai.price_cents_per_mtok. A call that failed after the AI answered is counted too, because it was paid for.
- To make that countable, these calls are recorded under their own task name, "pipeline_prefill". Today they are recorded as "chat" and cannot be told apart.
- Before each document, Dela AI checks that the budget has room for one more: the amount spent plus the average cost of the last 20 prepared documents (50 cents until there are any) must fit. If it does not, nothing is prepared and the answer says how much is left and when the month starts again. So the month can end a few cents under the budget and never over it by more than one document's difference from the average.
- A pack is checked document by document. If the budget runs out after document 1 of 3, document 1 is kept and the answer names what was left out.
- The model's price must be in the price table. Claude Opus 5.6 is not in it today, so its cost would be counted at the table's fallback price, which is too low. Before the release, Stacey confirms the price of Claude Opus 5.6 from Anthropic's price list and it is saved in ai.price_cents_per_mtok. If a model with no saved price ever runs, its cost is counted at the highest price in the table and the Pipeline page says so.

How Stacey changes the amount:
- Admin area (https://www.lawfecta.co/dela-admin), "Settings", section "Pipeline", the line "Pipeline: AI budget for prepared documents in a month". She types the dollars and saves. It applies to the next call. No release.
- Raising it gives room at once. Lowering it below what was already spent stops preparing until the 1st. Zero stops preparing.

Where the team sees it:
- Admin area, "Pipeline" page: a card "AI budget for prepared documents" with the budget, spent this month, left, and about how many more documents that covers at the current average.
- The connector: `pipeline_rules` gives the same four numbers, and every `playbook_prefill` answer ends with what is left this month.
- No email and no notice to Stacey when the budget is reached. The card and the tool's answer say it.

What 80 dollars covers (an estimate, from the usage records and the price of Claude Opus 5.5 as a stand-in until the Opus 5.6 price is saved): about 320 to 440 SOPs in a month, or about 100 to 145 attorneys with a pack of 3 SOPs.

What the budget is not: a limit at Anthropic. It is Dela AI's own count of what these calls cost. Other Dela AI work on the same key is not part of it.

Added to the build: the setting, the count, the check before each document, the card, the two tool answers, and tests (the budget refuses at the right cent; the whole budget in one day; a new month starts the count again; a changed setting applies to the next call; a model with no price is counted at the highest price). About half a working day more in release 1.

## Evaluation: where things stand today

What the Lawfecta Team connector prepares today (tool `playbook_prefill`, owner only):
- One SOP for each pipeline attorney, picked by a word in their practice area, drafted by Dela AI from the firm's public website text.
- It waits with the pipeline and goes into the attorney's Library as a draft the first time they open Dela AI.
- No Library heading, no swimlane chart, no checklist.
- The switch pipeline_prefill is off. Its gate is the lawyer's review of preparing content for people before they sign up.

What attorneys already have in the Library, on for everyone (checked 2026-12-28):

| Part Stacey asked for | Exists for attorneys | Switch | What the connector lacks |
|---|---|---|---|
| Headings in the Library (step 127) | Yes: a heading holds documents in order, "Step 2 of 3" | library_headings, everyone | Nothing creates a heading for prepared documents |
| SOP with swimlane chart (steps 126, 134) | Yes: "Use my steps" draws it with no AI; "Draw it with Dela AI" uses 2 actions | sop_one_document and swimlane_editor, everyone | "Use my steps" runs only in the page, so the server cannot draw a chart yet |
| Checklists (steps 109c, 124) | Yes: a Library type, linked to an SOP, "Generate with Dela AI" from the SOP | library_checklists and checklist_generate, everyone | The generator is tied to a signed-in member's click |

What this means:
- Every part exists. The work is joining them on the team's side: no new screen for attorneys.
- Three things need real building: one row for each attorney becomes several, the chart drawing moves to code the server can use, and the checklist generator gets a path that runs for the team.
- The Free plan holds 3 saved documents (att.playbooks_saved). A pack must fit, or part of it waits (question 4).
- Cost: each SOP and each checklist is one call on Lawfecta's own AI. A chart drawn from the steps costs nothing.
- It cannot reach attorneys until the lawyer's review opens the switch pipeline_prefill. It can be built and tested before that with the test attorney account.

## Who
- Stacey (owner) and Michelle (the team role "Growth"), each in her own Claude or ChatGPT through the Lawfecta Team connector (/mcp/admin). Stacey's answer 8: Michelle prepares packs too. Today preparing is owner only.
- Both see what was prepared on an attorney's record and on the Pipeline page.
- The attorney the pack is prepared for: any pipeline attorney, on any attorney plan (att_free, att_plus, att_pro, att_business). Freelancer and agency listings get none, as today.

## What
The owner prepares a "process pack" for one attorney in one call. A pack is:
1. **One Library heading**, named for the process (for example "New client intake"), in the area that fits (for example "Client intake & engagement").
2. **Up to 3 SOPs** under that heading, in the order the work is done. Each is drafted by Dela AI from the firm's public website text, to the document standard, as today.
3. **A swimlane chart on an SOP when it is needed**: when the SOP names two or more roles, the chart is drawn from its own steps, with no AI. An SOP done by one role gets no chart.
4. **A checklist for an SOP, only when the person preparing the pack asks for one for that SOP.** It is generated from that SOP, linked to it as its "Linked checklist", and placed right after it under the heading.

A pack holds at most 3 documents in all, SOPs and checklists together, so it fits the Free plan's Library. Three SOPs leave no room for a checklist; two SOPs leave room for one.

A single document prepared with no pack gets no heading. It sits in the Library under "Not under a heading", as today.

A pack has nothing to do with gigs. Creating a gig is separate from creating SOPs (Stacey's answer 9), so a pack never offers, drafts or suggests a gig.

Everything arrives as a draft, marked "Prepared for you by Lawfecta from your public website", with every step marked as Dela AI's suggestion. Nothing is approved, posted or sent. The attorney edits, approves or deletes each document as their own.

Done looks like: an attorney claims their listing, opens the Library and finds the heading "New client intake" with step 1 "Take in a new client" (an SOP with a chart), step 2 its checklist (because the team asked for one), and step 3 "Open a new family law matter". The team sees on the attorney's record which were opened and approved.

## Where
- Lawfecta Team connector:
  - `playbook_prefill` gets an optional field "documents": a list of up to 3 keys from the setting pipeline.practice_playbooks, in order. Left out, it prepares one SOP as today, with no heading. It also gets "heading" (the heading's name; left out, the pack setting names it) and "checklists" (the keys of the SOPs that get a checklist; left out, none).
  - `playbook_prefill` is shown to the role "Growth" while the setting pipeline.growth_prepares is Yes.
  - `playbook_prefill` "replace" replaces only the waiting document with the same key, with its chart and checklist.
  - `gig_draft_from_playbook` is not part of a pack and is not called by it. It stays an owner only tool. So that it still works when an attorney has several prepared SOPs, it gets an optional field "document" (the key); with several SOPs and no key, it answers with the list and changes nothing.
  - `attorney_record` lists every prepared document: title, key, kind (SOP or checklist), chart or no chart, waiting or delivered, opened, status.
- Admin area, "Pipeline" page (https://www.lawfecta.co/dela-admin?tab=pipeline): the attorney's row shows how many documents are prepared and how many were opened.
- The attorney's Library (https://www.lawfecta.co/dela?tab=library): the heading with its steps, each draft with the notice on top. No new screen.
- Server: one additive migration (several rows for each attorney, a kind and an order on each, a link from a checklist to its SOP, the pack settings). The chart drawing "Use my steps" moves from the page code into code the page and the server both use, so both draw the same chart. The checklist generator gets a team path that uses Lawfecta's AI and counts no member's actions.

## When
- Starts when the owner's agent calls `playbook_prefill`.
- The daily cap (pipeline.prefill_per_day, 20) counts each SOP and each checklist, for the whole team together. A call that would pass the cap prepares what fits, in order, and says what was left out.
- The pack is delivered the first time the attorney opens Dela AI with an attorney workspace: the heading is made, then the documents in order.
- If the Library has no room for all of it, SOPs go first in order, then checklists, and the rest waits and is tried again each time the attorney opens the Library.
- "Playbook made" is recorded when the first document is prepared. "Playbook opened" is recorded the first time anyone at the firm opens any of them.
- A waiting document can be replaced. Once it is in the attorney's Library it is theirs.

## Why
- For the attorney: they open Dela AI and see their own intake process laid out in order, with the chart that shows who does what and a checklist ready to run. Less to write before the first gig.
- For Lawfecta: each approved SOP is a possible gig, a checklist gives a gig a clear scope and milestones, and a fuller Library on day one gives the attorney a reason to stay past the trial.

## How it could go wrong
- The same document is prepared twice: one for each attorney and key. A second call with the same key is refused unless "replace" is set; the same request_id sent twice is kept once.
- A flood of drafts in a new Library: a pack holds at most 3 documents, a second pack for the same attorney is refused while the first has 3, and delivery never passes the plan's Library limit.
- Michelle runs up the AI bill: the daily cap counts her documents and Stacey's together, every prepared document is in "Team activity" with who did it, and the setting pipeline.growth_prepares turns her access off at the next call.
- A pack asks for a checklist that does not fit (3 SOPs and a checklist): refused before Dela AI runs, with the count in plain words.
- The attorney's own documents are crowded out: prepared drafts count toward the Library limit like any other, so the default pack fits the Free plan.
- A key that is not in the setting: refused with the list of keys. Dela AI never makes up a subject.
- The website does not cover a subject: the SOP is drafted from the template with every step marked as a suggestion. The check file reads one to see that nothing is invented about the firm.
- Client names or contact details in the website text: the same clean-up as today before the AI sees it, and again on what the AI writes, for SOPs and checklists.
- A chart that does not match the steps: it is drawn from the steps by the same code as "Use my steps", and the page already says when the steps changed after the chart was drawn.
- A checklist that does not match the SOP after the attorney edits the SOP: the checklist is a draft too; the SOP cannot be approved until its linked checklist is approved (step 109c), so the attorney sees both.
- Dela AI fails on document 2 of 3: document 1 is kept, the answer says which were prepared and which were not, and the same call can be sent again for the rest.
- The heading name already exists in the attorney's Library: the documents join that heading at the end; no second heading with the same name.
- The attorney turned the area off, or headings are switched off: the documents are delivered without a heading, in order of time.
- A rollback to older code: it expects one row for each attorney. The old function names keep answering with the first prepared SOP, so going back does not break.
- The role is taken away, or the switch is off: every call checks both at that moment.

## Help article
None new for members: nothing on a member's screen is new, and the notice on each draft says what it is. The articles "Group playbooks under a heading", "Swimlane chart" and the checklist articles already explain each part.
For the Lawfecta Team: a section "Prepare a process pack for an attorney" in the team's help article on the Team connector, hidden unless the switch pipeline_prefill is on.

## Settings and switches it uses
- New setting pipeline.pack_max_sops: most SOPs in one pack, 3 (Stacey's answer 2).
- New setting pipeline.pack_max_documents: most documents in one pack, SOPs and checklists together, 3 (answer 4, the Free plan's Library limit).
- New setting pipeline.pack_chart_min_roles: the fewest roles in an SOP for a chart to be drawn, 2 (answer 5).
- New setting pipeline.pack_headings: the heading name and Library area for each practice area key (proposed: "New client intake" in "Client intake & engagement" for every key today).
- New setting pipeline.growth_prepares: the role Growth may prepare documents and packs, Yes (answer 8).
- No setting for checklists: a checklist is prepared only for an SOP named in the call (answer 3).
- Existing: pipeline.practice_playbooks (the subjects; Stacey adds other firm work there, answer 1), pipeline.prefill_per_day (20), att.playbooks_saved (Free 3, Plus 15, Pro 50, Business no limit), library.heading_max_steps (50), library.checklist_max_items (100).
- Existing switches: pipeline_prefill (off, the lawyer's review), library_headings, sop_one_document, swimlane_editor, library_checklists, checklist_generate (all on for everyone).
- No price and no fee.

## Questions to make it better (all answered by Stacey, 2026-12-28)
1. What goes in a pack? **Practice area processes and other firm work, from a list kept in Settings** (pipeline.practice_playbooks).
2. How many SOPs? **3.**
3. A checklist for every SOP? **"NO ONLY WHEN INDICATED".** The person preparing the pack names the SOPs that get one. None by default.
4. Fit the pack to the Free plan's 3 documents? **Yes.** With answer 2 this means 3 documents in all: 3 SOPs, or 2 SOPs and 1 checklist, or 1 SOP and its checklist.
5. When is a chart needed? **When the SOP names two or more roles.**
6. Draw the chart from the steps or with Dela AI? **From the steps.** It is free and matches exactly.
7. Where does the checklist sit? **Linked to its SOP and also listed right after it under the heading.**
8. Can Michelle prepare packs? **Yes.**
9. Where does the gig offer show? **Nowhere in a pack.** "CREATING A GIG IS SEPERATE FROM CREATING PLAYBOOKS/SOPS". The existing owner tool `gig_draft_from_playbook` is left as it is and is not part of this step.
10. One heading per pack or per SOP? **One per pack**; a document prepared outside a pack sits under "Not under a heading".

To confirm in the build, before the first line of code: that a checklist counts toward att.playbooks_saved the same way an SOP does. If it does not, the Free plan has room for more, and pipeline.pack_max_documents is the only number to change.

## Plan
Two releases, each with its tests, its check file and its own release record. Neither turns on pipeline_prefill.

Release 1: several SOPs under a heading, with charts
1. Migration: several prepared documents for each attorney (one for each key), with an order and a kind; the pack settings; the old function names kept.
2. Move "Use my steps" into code shared by the page and the server, with a test that both draw the same chart from the same steps.
3. `playbook_prefill` takes "documents" and "heading"; each SOP is drafted as today; a chart is drawn when the SOP has two or more roles. The tool opens to the role Growth (pipeline.growth_prepares), with her documents in "Team activity".
4. Delivery: make the heading (or join the one with that name), deliver in order, respect the Library limit.
5. `attorney_record` and the Pipeline page read the list; `gig_draft_from_playbook` takes a key so it keeps working, and nothing else about gigs changes.
6. Tests: database, server and browser; a check file for the owner in Claude, then the test attorney's Library.

Release 2: checklists
1. A team path for the checklist generator (Lawfecta's AI, the same clean-up and limits as step 124, no member's actions counted).
2. `playbook_prefill` takes "checklists" (the SOPs that get one), prepares each checklist after its SOP and keeps the link; delivery creates the checklist, links it to the SOP and places it under the heading.
3. "replace" replaces an SOP together with its checklist.
4. Tests and a check file as in release 1, plus: the SOP cannot be approved before its checklist.

Before either reaches a real attorney: the lawyer's review that opens pipeline_prefill.

## Build plan: what it needs, what it takes, debugging, tests and time (2026-12-28, plan only)

### What it needs before the first line of code
- Stacey's word to build.
- The right starting point: the commit the site runs on that day, not main (main is behind the released code). The migration number is picked above the newest one then (0890 on 2026-12-28).
- One fact confirmed in the database: whether a checklist counts toward att.playbooks_saved the way an SOP does. It decides whether pipeline.pack_max_documents stays 3.
- The switch pipeline_prefill set to "Lawfecta Team only" for the tests, on Stacey's word. Real attorneys stay out until the lawyer's review.
- The test attorney (stacey+test-attorney@lawfecta.com, website member 2396) in the pipeline, with room in its Library.
- A login with the role Growth for the Growth test. Proposed: Stacey gives the role to the test agency account (stacey+test-agency@lawfecta.com, member 2399) on the "Lawfecta Team" page of the admin area. Michelle's working accounts are not used.
- Nothing in Stripe, nothing in Brilliant Directories, no widget to install, no price and no fee.

### What it takes: release 1 (several SOPs under a heading, with charts, and Growth's access)
| Work | Where |
|---|---|
| Several prepared documents for each attorney, each with a key, a kind and an order; the pack settings; the old function names kept so a rollback works | one additive migration |
| `playbook_prefill` takes "documents" and "heading"; refusals happen before Dela AI runs; a failure on document 2 keeps document 1 | supabase/functions/api/app.ts (teamPrefill) |
| The chart drawn from the steps on the server. The page's own drawing (slFromStages in app/dela-app.js) stays; the server gets the same logic, and one test feeds both the same SOPs and compares the charts | a new server file, app/dela-app.js untouched in behavior |
| Delivery: make or join the heading, deliver in order, respect the Library limit, keep the rest waiting | supabase/functions/api/app.ts (pipelineDeliver) |
| Growth may prepare while pipeline.growth_prepares is Yes; every prepared document in "Team activity" with who did it | migration, server |
| `attorney_record` and the Pipeline page show the list; `gig_draft_from_playbook` takes a key | server, admin/dela-admin.js |
| The team's help section "Prepare a process pack for an attorney" | docs/help/articles, a help migration |

### What it takes: release 2 (checklists when asked for)
| Work | Where |
|---|---|
| A team path for the checklist generator: Lawfecta's AI, the same clean-up and limits as the member's button, no member's actions counted | supabase/functions/api/app.ts (next to checklistGenerate) |
| `playbook_prefill` takes "checklists"; the checklist is prepared after its SOP and counts as one of the 3 documents | server, migration |
| Delivery creates the checklist, links it to its SOP and places it right after it under the heading | server |
| "replace" replaces an SOP together with its checklist | migration, server |
| The team's help section gains the checklist part | docs/help/articles |

### Debug protocol
1. Start clean: run the existing tests on the starting commit and see them pass before changing anything.
2. One bug, one failing test, one fix, in one commit whose message starts "Fix". No fix without the test that failed first.
3. Where to look, in this order:
   - The connector's answer: every answer carries a "Details:" block with the reason in plain words.
   - "Team activity" on the Pipeline page: what happened, to which member number, by whom.
   - The prepared rows in the database, by a plain select (waiting, delivered, which key, which kind).
   - The AI usage record for the call (answered, failed, which task).
   - The server function's logs in Supabase for the minute of the call.
4. The three places a pack can stop, and what each leaves behind:
   - Refused at the gate (cap, unknown key, role, switch): nothing is prepared and nothing is counted.
   - Dela AI fails on one document: the earlier documents are kept, the answer names what is missing, and the same call sent again finishes it.
   - Delivery cannot place a document (no room, the website or the Library busy): it stays waiting and is tried again the next time the attorney opens the Library.
5. Ways to stop it without a release: pipeline.pack_max_sops set to 1 (packs off, one SOP as today), pipeline.growth_prepares set to No (Growth out at the next call), the switch pipeline_prefill off (everything off).
6. Going back: the migrations only add, and the old function names still answer, so a rollback switches the page code and the server function back and nothing breaks.
7. A failed check from Stacey's agent: Claude reproduces it with its own browser test against the site, fixes it with a test, and runs that browser test again before sending a new check file, so the agent check is run once more and not in rounds.
8. Another chat released in between: merge the commit the site runs, run all tests again, and tell Stacey by the chat's title if two chats touch the same lines.

### Tests
| Kind | What it proves |
|---|---|
| Database (supabase/tests) | Several documents for one attorney; one for each key; 3 SOPs and 3 documents at most; the daily cap counts each document; "replace" touches only its own key; the old functions still answer; Growth allowed with the setting Yes and refused with No; a removed role refused |
| Server (supabase/functions/api/pipeline_test.ts) | Every refusal happens before Dela AI runs; the same request_id is kept once; a failure on document 2 keeps document 1; contact details and logins removed from SOPs and checklists; a chart only with two or more roles; no answer mentions a gig |
| Chart match | The server's chart equals the page's "Use my steps" chart for the same SOPs |
| Browser (tests/pw) | The attorney's Library shows the heading with its steps in order, the notice on each draft, the chart, the linked checklist, "Approve the checklist before approving this SOP", a lone document under "Not under a heading", delivery within the Free plan's limit; the Pipeline page shows the counts and "Team activity" |
| Project rules | tools/rules_check.py and the "Dela AI" name test |
| GitHub Tests | Everything above, on the commit to be released |
| AI review | Once for each release, just before it, with its "Must fix" items fixed or explained |
| Agent check | One check file for each release: the owner in Claude with the Team connector, then the test attorney's Library, then the admin Pipeline page, then "Check the results" for Growth |
| Pilot check | One line in docs/PILOT_CHECKS.md: the first real attorney who opens a prepared pack |

Every bug found on the way adds its own test to this list.

### Time from start to completion
An estimate from the size of the work, not a measurement.

| Stage | Working time |
|---|---|
| Preparation: starting commit, the limit fact, test accounts | half a day |
| Release 1: build and tests | one and a half to two days |
| Release 1: GitHub Tests, AI review, release, Stacey's agent check | half a day |
| Release 2: build and tests | one day |
| Release 2: GitHub Tests, AI review, release, Stacey's agent check | half a day |
| The AI budget (in release 1) | half a day |
| Total | four and a half to five and a half working days |

What makes it longer: a check that fails and needs a second run, another chat releasing to the same files, or a wait for Stacey's steps (the build word, the switch for the test, the Growth role, each agent check). What it does not include: the lawyer's review that opens pipeline_prefill for real attorneys, which has no date.

## Success looks like
Owner (stacey@lawfecta.com), in Claude with the Lawfecta Team connector:
- Preparing "default" and "family" for the test attorney, with a checklist for "default", answers with two SOP titles and one checklist title, all waiting, and says which SOP has a chart.
- Preparing three SOPs with no checklist answers with three SOP titles and no checklist.
- Preparing three SOPs with a checklist is refused before Dela AI runs: a pack holds 3 documents.
- Preparing "family" again is refused and names the one that exists; with "replace" it is replaced and the other documents are untouched.
- A key that is not on the list is refused with the list.
- Preparing one document with no "documents" field works as today and has no heading.
- `attorney_record` lists each prepared document with its kind and its own state.
- Nothing in any answer mentions a gig.

Test attorney (stacey+test-attorney@lawfecta.com):
- The Library (https://www.lawfecta.co/dela?tab=library) shows the heading "New client intake" with three steps in order: the first SOP, its checklist, the second SOP.
- A document prepared outside a pack sits under "Not under a heading".
- Each draft carries the notice "Prepared for you by Lawfecta from your public website" and every step is marked as Dela AI's suggestion.
- The first SOP's "Swimlane chart" section shows a chart with one lane for each role; an SOP with one role shows "(not drawn yet)".
- The first SOP's "Linked checklist" box shows the prepared checklist; approving the SOP before the checklist is refused with "Approve the checklist before approving this SOP".
- No prepared SOP shows "Post as a Flex Gig" because of the pack.

Owner (admin area, "Pipeline" page):
- The attorney's row shows 3 prepared and how many were opened, and the stage "Playbook opened".
- "Team activity" shows each prepared document with who prepared it.

Check the results:
- The role Growth prepares a pack through the connector; with pipeline.growth_prepares set to No her next call is refused (this needs a login with the role Growth; Michelle's working accounts are not used in tests unless Stacey says so).
- An attorney on the Free plan whose Library has room for one document gets the first SOP; the rest is delivered after room is made (owner prepares, test attorney opens).
- A member who is not on the team cannot reach either tool.
