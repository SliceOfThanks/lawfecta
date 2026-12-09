# Plan: the new Library (areas, one search, source files, linked checklists)

## Context

Stacey sent the "Lawfecta DELA Library Build Handoff" (2026-12-08) and seven screens of the approved prototype. It asks for a browse-first Library: Playbooks and Files tabs, a "Browse by area" rail, three status views with counts (Ready to use, Drafts, Needs your review), one search over playbooks and files, one "New playbook" chooser (Draft with DELA, Import a guide, Record a process), AI that places a draft in an area, a source file picker limited to the area, and checklists that link to an SOP and are run per assignment.

DELA already has most of the machinery. The Library at `/dela?tab=library` (step 8b Part B, switch `library_workspace`) has documents, versions, review and approval, files, Scribe import, the recorder, Team work and the three status words. So this is a reshaping of the existing Library plus three new things (areas, source provenance, checklists). The handoff itself says to map to existing storage first and to build in three steps. Nothing existing is removed; the new Library sits behind a new switch that starts off.

Acceleration mode applies: each step gets its brief with my own questions and recommended answers, then build, test, release, and Stacey gets the questions and answers with the test prompt.

## How it is built (Stacey 2026-12-08)

- Built end to end in this session: all three steps (109a, 109b, 109c), tested, released and switched on for the Lawfecta Team and test accounts. Stacey runs ONE ChatGPT test at the very end that covers the whole new interface. No test prompt per step.
- The building is done by subagents running on Opus 5.5 (Agent tool, model "opus"), one piece at a time so they never edit the same file at once (`app/dela-app.js` and `app.ts` are single large files):
  1. 109a database and API, then 109a front end, then 109a tests.
  2. The same three for 109b, then for 109c.
  3. Help articles, briefs and the test prompt in parallel with the tests, since they touch other files.
- Each subagent gets the handoff text, this plan, the exact files and functions to reuse, and the repo rules (CLAUDE.md, rules_check, migration conventions). I read every diff it returns myself and do not take its report on trust.
- Quality gates before anything reaches the site, for each step: `tools/rules_check.py`, the SQL, API and browser tests locally, the GitHub "Tests" run green, an independent review subagent (Opus 5.5) that gets only the diff and the handoff and hunts for bugs, permission leaks and missed acceptance tests, a fix round with a test for each bug found, then the "AI review" workflow. I then walk every step of the final ChatGPT prompt myself in a browser against the site and fix what fails, so Stacey's one run is a confirmation.
- One release per step in order (so a problem is easy to place), each behind its switch.

## What stays and is reused

- Tables `playbooks`, `playbook_versions`, `playbook_activity`, `playbook_files`, `playbook_imports` (0015), `files`, `file_folders`, `file_texts` (0014), `team_assignments` and steps (0153).
- API: `library()` (app.ts 1189, `GET /library`), `/playbooks/*`, `/documents/*`, `/files/*`, `/recordings/*`, `/imports/*`, `/scribe/*`; `runAi()`, `sensitive()`, `dela_audit`, `dela_pb_role`, `dela_pb_limit`, `request_id` idempotency.
- Front end in `app/dela-app.js`: `cardState` (status and one action per row), `newDocument`, `newPlaybook`, `startScribe`, `openImport`, `recordView`, `recordingsCard`, `openPlaybook`, `openTeam` (Library settings), `suggestMissing`, `wsGo` (scroll restore), `modal`, `aiNotice`, `D.infoNotice`; CSS in `shared/dela-core.js` (`D.CSS`, `.lib-*` at 971).
- `lib/documents/cards.ts` (`PLAIN_GROUPS`, `purposeLine`) and `lib/documents/model.ts` (`LIFECYCLE`, document types).

## Step 109a: navigation and areas (first release)

Switch `library_areas` (created off, set to the Lawfecta Team and test accounts at release). While off, the Library looks as it does today.

Database, one additive migration (0233 and 0234; 0232 went to the usage step released the same night):
- `library_area_catalog`: stable key, label, description, examples, sort order, starts enabled. Seeded with the eight areas from the handoff (four enabled, four optional).
- `library_org_areas`: org, area key, enabled, retired_at. A firm with no rows gets the four defaults. Guard: at least one area stays enabled.
- `playbooks.area_key`, `playbooks.area_method` (manual, ai, migrated, carried), `playbooks.area_from` (the old category label, kept for the administrator). `files.area_key` (optional).
- Backfill from the seven old categories: INT and ENG to client_intake, MAT, DOC and CLS to matter_management, BIL to billing, ADM to firm_operations. Anything else stays without an area ("Needs an area", editors only).
- Functions: `dela_lib_areas(org)`, `dela_lib_area_set` (administrator: enable, retire), `dela_pb_area_set` and `dela_file_area_set` (edit access, key must be enabled, guarded by the record's current revision, audit event, no new version). Approval refuses a playbook without an enabled area when the switch is on (reason `needs_area`). RLS on, no public policies, grants to service_role only.

API (`supabase/functions/api/app.ts`, new `lib/library/areas.ts`):
- `GET /library` adds `areas`, each playbook's `area_key`, and counts per area and status worked out from the same permission-filtered rows as the list.
- `POST /library/areas`, `POST /playbooks/area`, `POST /files/area`.

Front end (`app/dela-app.js`, new `drawLibraryAreas()` chosen in `drawLibrary` when the switch is on; CSS added to `D.CSS` under a `.lib2` scope with the handoff's colour tokens, mapped onto the app's existing tokens where they match):
- Title "Library", line "Firm playbooks and their supporting files", "New playbook" button, tabs "Playbooks" and "Files" as links with aria-current, one search box in both tabs.
- Area rail ("Browse by area", "All areas", enabled areas, "Needs an area" for editors); becomes a labelled "Area" picker at narrow width.
- Status chips "Ready to use", "Drafts", "Needs your review" with counts; "Ready to use" selected first; compact rows (title, area and type, tool when known, status in words) built on `cardState`. A playbook with an approved version and an open draft shows in both views. Empty states: "Continue your first draft", "Change area" when matches sit elsewhere.
- Search results grouped under "Playbooks" and "Files" with "Clear search" (title, ID, area and purpose in this step; file text arrives in 109b).
- "New playbook" page with the three choices, each opening the existing flow, with Title and Area fields first. "Back to Library" and "Other ways to start".
- Detail view: breadcrumb (Library, area, title), Area shown under the title with a change control for editors. Going back restores tab, area, status, search and focus on the row.
- Files tab: the existing files list inside the same shell, area filter, "Add files" (existing upload with the sensitive-data notice and tick), storage and Trash as secondary links, saved recordings reachable here.
- Library settings gets an "Areas" card for the Library administrator.
- Wording inside the new Library is "playbook", as in the approved screens. Prototype-only labels ("Create sample draft", "Approve sample playbook") are not used; the real buttons keep their current names.

## Step 109b: AI area and source files

- `lib/library/classify.ts`: given the enabled areas (key, definition, examples) and the task title, purpose and planned steps, returns an enabled key or empty, a short reason, and clear or ambiguous. Runs through `runAi()` (same credit and BYOK rules, never a silent fallback). Used by Draft with DELA, "Create a draft from this chat", Scribe and file imports and recorder conversions. A manual choice always wins, also over a late answer. Ambiguous saves as "Needs an area" with one question, then the picker.
- "Suggested by DELA" beside the Area field; audit event for AI and manual assignment.
- Source picker "Source files (optional)" under Area: `GET /library/sources?area=&q=&page=`, at most three suggestions and three selections, only ready, screened, readable files of that area the member may open; "Find more in this area"; messages for no area, no files, changed area ("Restore previous area"), file no longer available. The server rechecks every file at generation.
- Table `playbook_sources` (playbook, version, file, used_at, area at use), append-only, shown as "Sources" on the playbook; "Related files" keeps using `playbook_files`.
- "Use in a draft" on a file's detail view.
- `GET /library/search`: server search over permitted playbooks and files including file text, one row per record, approved version first, option to include drafts and archived for editors.

## Step 109c: checklists and runs

- New Library type "Checklist" beside SOP: items with stable IDs, required or optional, role (including attorney only), with the same draft, review, approve and version path.
- `playbook_checklist_links` (SOP version, checklist, checklist version, required flag; one per SOP version, same firm, approved target needed for approval). Editor section "Linked checklist": add, create in place, change, use newer version, remove.
- `checklist_runs` (org, occurrence key unique, pinned SOP and checklist versions, state, assignee or team assignment) and `checklist_run_items` (run, item, state, actor, time, revision; one current state per run and item). Start and resume are idempotent on the occurrence key; item updates send the wanted state and expected revision; completion is one transaction and refuses while required items are open; only an authorized attorney records an attorney-only item.
- Runs open from Team work assignments and recurring work, and standalone from an approved checklist. A required checklist gates the assignment's completion.
- A checklist is evergreen and reusable (Stacey 2026-12-08): one approved checklist can be linked to many SOPs and attached to many gigs. Each use is its own run; the checklist itself never gets ticks on it. A new version of the checklist does not change runs already started.
- Checklists on gigs, as Stacey described on 2026-12-08 (this is the governing description; the bullets under it are how it is built):
  1. Attach while drafting the gig. On the gig draft page, card "Checklist for this gig": "Choose a checklist from the Library", or "Use the checklist linked to this playbook" when the SOP has one. Every item then has a choice: "Freelancer does this" or "Stays with the firm". Attorney-only items start on "Stays with the firm" and cannot be given to the freelancer. Only the freelancer's items form the gig's scope.
  2. DELA suggests milestones from that scope. "✦ Suggest milestones from the checklist" groups related items around a deliverable or a handoff, names each milestone, and shows the items under each one. The attorney moves items between milestones ("Move to" list and up/down buttons, keyboard friendly), renames, adds or removes a milestone, then posts the gig. Example to test with: an intake checklist (create a matter record, organize received documents, list what is missing, prepare a packet for attorney review) should come back as "Matter set up" (first two) and "Intake packet ready for review" (last two).
  3. The freelancer gets the checklist inside the job. The agreed checklist (version, scope choices, item to milestone grouping) is saved with the job when the agreement is signed. The freelancer ticks items as they go and picks up where they left off; the attorney sees progress per milestone ("3 of 5 done") and the firm's own items. The milestone is submitted for review through the usual flow. Later edits to the Library checklist apply to future gigs only; the next job starts fresh.
  - Stored as a snapshot: `gig_checklists` holds the checklist id, pinned version, each item's scope (freelancer or firm) and milestone; at signing it is copied to the engagement's run so a later gig edit or Library edit cannot change a running job.
  - A gig is already made from one approved playbook (`gigs.playbook_id`, `playbook_version`, 0028). When that SOP has a linked checklist, the gig draft carries it in. On the gig draft page the attorney can also add, change or remove a checklist ("Checklist for this gig"), picking any approved checklist of the firm. Table `gig_checklists` (gig, checklist, pinned version, required flag).
  - Attorney-only items and anything marked internal never show in the public gig. Before hiring, freelancers see only the checklist's title and item count; the items open to the hired freelancer once the agreement is signed, the same rule as the rest of the confidential scope.
  - When the agreement is signed, one run is created for that engagement (occurrence key = the engagement, so start and resume always find the same run). The freelancer sees "Checklist" on the engagement page, ticks items with native checkboxes, and can undo while the run is open. The attorney sees the same run read-only with who ticked what and when, and records the attorney-only items.
  - Each item can belong to a milestone. When a required checklist has open required items for a milestone, "Submit for review" on that milestone says which items are still open. It is a warning the freelancer can see and the attorney sees on the submission; it never blocks payment, acceptance, refunds or disputes, which keep their existing flows.
  - AI milestones: when DELA drafts a gig from a playbook with a checklist, the checklist items (text, required flag, order, section headings) go into the milestone prompt. DELA groups consecutive items into milestones, names each milestone from its group, and writes each milestone's deliverables from its items, and saves which items sit under which milestone. The attorney can move an item to another milestone before posting. Uses the existing gig drafting AI call (`draft_gig_from_playbook` path in app.ts, `lib/gigs/model.ts`, `normalizeMilestones`), same credits and BYOK rules.
  - Monthly engagements get a fresh run each period.
- Hiring, signing, funding and payout flows are otherwise untouched.
- Wide screens show the checklist beside the steps; narrow screens stack it with a jump link. Native checkboxes, progress in text, polite status announcements.

## For every step

- Brief in `docs/briefs/step-109x-*.md` from `docs/briefs/TEMPLATE.md`, with questions and my answers.
- Help articles in `docs/help/articles/attorney/` with `switch: library_areas` (and later switches), seeded through `tools/help_seed.py`.
- New switches and settings (suggestion count, selection limit, page size) in the migration and in `config/decisions.json` (`tools/decisions.py --check`). No fee, price or limit hard-coded.
- Tests: `supabase/tests/library_areas_test.sql`, `supabase/functions/api/library_areas_test.ts`, `tests/pw/library-areas-test.js` (and the same trio for 109b and 109c), all listed in `.github/workflows/tests.yml`; the existing Library tests keep passing with the switch off.
- `tools/rules_check.py` clean; STATUS.md, docs/PLAN.md and docs/PILOT_CHECKS.md updated; AI review workflow run before recording.
- Release as docs/SESSION_HANDOFF.md section 5 describes (read the live code_version first, migration checked by hash, `dela_code_release`, function deploy, health), switch to the Lawfecta Team and test accounts only. Opening it to everyone waits for Stacey's word.
- One ChatGPT test prompt for the whole build, `docs/tests/step-109-library-chatgpt-prompt.md`, written after 109c is on the site: it starts with the "How to work" block, is grouped by login (each account logs in once), has the states prepared beforehand (sample playbooks, files per area, an approved checklist, an assignment with a run), and covers the handoff's acceptance tests for all three steps, mistakes and misuse included.

## Verification

- `tools/local_tests.sh db`, `api`, `browser` locally, then the GitHub "Tests" run on the branch.
- Playwright walks the handoff's acceptance list for the step: first visit lands on Ready to use; counts follow area and access; "visa" finds the SOP and the form under separate headings; back restores context and focus; an administrator enables "People and training"; a playbook without an area cannot be approved; keyboard-only pass and 320 px width.
- After release: health check, open `/dela?tab=library` as the test attorney with the switch on and off, and screenshots in light and dark for the contrast targets.

## Assumptions I am making (say so if any is wrong)

1. Three releases in the handoff's order, one after another in this session, with one ChatGPT test at the end.
2. The seven old categories map to the four starting areas as listed above; the old label is kept for the administrator.
3. The Library says "playbook" in the new design; other pages keep their current words for now.
4. The new Library goes out behind `library_areas`, visible to the Lawfecta Team and test accounts first.
