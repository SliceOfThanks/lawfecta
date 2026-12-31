# Lawfecta Dela AI roadmap

**Merged 2026-12-23 (Stacey: "Merge the roadmap").** This is the one roadmap. Before this date the roadmap sections were spread over the branches of many chats; each section below is carried word for word from the branch that held its fullest text, and nine items that were only in docs/PLAN.md, a brief or a research paper now have an entry. The evaluation of every item is docs/handoff/roadmap-2027-evaluation-2026-12-23.md.

**The site.** There is one site: Lawfecta (www.lawfecta.co). It is live and has real members and real payments. It is not a test site.

**Rules for this file.**
- A new roadmap item goes into Part 3 with its date and Stacey's words, and gets a line in Part 1 (public) or Part 2 (internal), or both.
- A chat that adds an item on its own branch says so in its STATUS.md, so the item reaches this file when the branch is merged.
- Nothing here has a date or an order yet. The suggested order is in the evaluation document, section 5.
- Every item gets a feature brief with its questions for Stacey before it is built.

## Part 1: the public roadmap

What members would want to know is coming. Rules for anything shown to members: no dates; no prices, reward amounts or limits; no provider names; nothing that points at a fault. Three groups: "Coming soon" (built, being finished), "Planned" (decided, not built), "Exploring" (being evaluated, may not happen). An item Stacey marked "for consideration" or "evaluation" stays under "Exploring" until she confirms the build.

| Group | No. | Item | Suggested wording for members |
|---|---|---|---|
| Coming soon | P1 | The Help Center for every member | A Help Center inside Dela AI, with guides for every page and answers from Dela AI. |
| Coming soon | P2 | Refer and earn | Invite colleagues to Lawfecta and earn credit. |
| Coming soon | P3 | Link one document to the next | Connect your documents, so finishing one leads into the next. |
| Coming soon | P4 | "Find it for me" | Dela AI finds and reads the help pages for the tools your firm uses. |
| Coming soon | P5 | Features built and held behind a switch | One line each, when Stacey opens it. |
| Planned | P6 | Playbooks that hold the whole process, with checklists that come along | Playbooks that hold your SOPs, policies and checklists in order, and checklists that follow the work when you hire. |
| Planned | P7 | A smoother Dela AI chat | A cleaner Dela AI chat: it stays in view as it grows, and you can start over. |
| Planned | P8 | Bookmark notices for freelancers | Freelancers see when an attorney saves their profile. |
| Planned | P9 | "Save draft" when posting a gig | Save a gig you have started and finish it later. |
| Planned | P10 | Firms create their own Library areas | Add your own areas to your Library. |
| Planned | P11 | Better on a phone | Improvements for phones and small screens. |
| Planned | P12 | One profile, finished | Preview your profile exactly as attorneys see it. |
| Planned | P13 | Community articles | Get a message when your article is published, and add a cover picture. |
| Planned | P14 | A guide to every AI helper for attorneys | Listed with the Help Center (P1). |
| Exploring | P15 | Dela AI draws the swimlane chart with the draft | Have Dela AI draw the swimlane chart as it drafts your SOP. |
| Exploring | P16 | Team seats for law firms | Add your team to your firm's Lawfecta account. |
| Exploring | P17 | One-time login sharing inside an engagement | A safer way to give a freelancer access to your firm's tools. |
| Exploring | P18 | Automations from the Dela AI chat | None until Stacey decides it goes on the roadmap. |
| Exploring | P19 | Connect the tools you already use | Connect Dela AI to the tools your firm already uses. |
| Exploring | P20 | Smaller items from the later phases | One line each, when its brief is approved. |

## Part 2: the internal roadmap

Our own work. None of it is shown to members.

| No. | Item |
|---|---|
| I1 | The end of the free period, and the old site's members (steps 90b, 91, 92) |
| I2 | Onboarding review |
| I3 | The new Library review |
| I4 | Help Center tasks |
| I5 | One document screen |
| I6 | Direct links open the right workspace |
| I7 | Confirm a new sign-in email |
| I8 | Leftovers from the AI reviews of steps 122 and 122d |
| I9 | Fixes that are known and waiting (Playbook entry items 6 and 7, the phone fix 124c, the Releases tab guard) |
| I10 | Community articles, behind the scenes |
| I11 | The analytics dashboard in Brilliant Directories |
| I12 | Refer and earn, before launch |
| I13 | Dates and housekeeping |
| I14 | Keep this file as the one roadmap |

## Part 3: every entry in full

The line "Roadmap:" under each heading says where the entry sits in Part 1 and Part 2.

### 2027 review: Help Center (Stacey 2026-11-29: "only do the tooltips and anything that is critical - otherwise add it to roadmap for 2027 review")
Roadmap: Public, Coming soon (P1), and Internal (I4).

State on 2026-12-23: the switch help_center is on the access list.

The member side of the Help Center is built and on the site for the access list (92 guides, Learn more on pages and in the "?" tips). Left for the 2027 review, none built:
- Turn the Help Center on for everyone (admin area, Switches page, "Help Center"), Stacey's call after the pilot.
- Run the first Help Center check (docs/tests/step-99-help-center-chatgpt-prompt.md); it has no report yet.
- See Ask DELA answer a "how do I" question from the guides on Lawfecta's real AI key (PILOT_CHECKS 99-1).
- A test freelancer with no agency, so the refusal of an agency owner's guide can be checked on the site (covered by automated tests today).
- "Learn more" in a tip opened in the first second after a page loads: load the member's guide list earlier, so it shows at once.
- The glossary guide's "Use it to full capacity" could mention "Learn more" in the tips (a wording change in the admin Help Center tab, no release).
- Retake the guide pictures after a release that changes a screen (tools/help_shots.mjs), and reminders when a guide is due for review.
- More "?" tips: about 40 more words from docs/help/EVALUATION.md, each with its guide.
- The help panel's top row on very narrow screens (under about 360 px): "Help" overlaps "Open in Help Center" and "Close" wraps (seen in the tips check, 2026-11-30). Every button works.
- One guide to every AI helper for attorneys (Stacey 2026-12-09: "add to 2027 roadmap to evaluate and build the same helper guide for attorneys"). Freelancers have theirs since step 108c: "DELA's AI helpers for freelancers" (docs/help/articles/freelancer/dela-helpers-for-freelancers.md). Evaluate first: list every helper an attorney has (Ask DELA, the document helpers such as "✦ Help me create a document", "✦ Improve this section" and "✦ Check these steps", the gig helpers such as "✦ Check the scope" and "✦ Suggest a fair offer", "✦ Compare these proposals", "✦ AI tools" in a conversation, "✦ Check this for me" on an agreement, "✦ Help me write a review", and the question box on the Help page), check which guides already cover each one (ask-dela, create-a-document, check-the-scope, quality-check, compare-proposals-and-hire, automate-or-delegate), and decide whether one guide is enough or attorneys need one per area (documents, hiring, messages). Then build it with the same layout: what each helper is, what it does, when to use it, how to use it, the rules and what the messages mean. A help article only, no screen change.

### 2027 launch: Refer and earn (Stacey 2026-12-01: "add the launch of this to 2027. Nobody except the administrator should be able to see this information or have this menu button or be able to use this until we evaluate and launch it on the roadmap in 2027")
Roadmap: Public, Coming soon (P2), and Internal (I12).

State on 2026-12-23: the switch referrals is on "staff".

Refer and earn (step 103, brief docs/briefs/step-7b-partnero-referrals.md) is built, tested (checks 103 and 103b) and on the site, with the switch referrals at "staff". Today only the owner holds a Lawfecta Team role, so only Stacey sees the menu item "Refer and earn", its page, the Home card, the website dashboard card, the Help Center guide and the admin Referrals page. Every other member sees none of it, and the website card stores nothing about them. Invite links already shared say "This invite link is not active, but you can still join Lawfecta."
- Until the launch: do not give anyone else a Lawfecta Team role without first deciding whether they may see Refer and earn (the "staff" setting lets every Team role in). Do not change the switch.
- 2027 evaluation: reward amounts and the yearly cap (settings referrals.*), the lawyer's review of "The rules" card, whether to add outside affiliates (a Partnero account, the secret PARTNERO_API_KEY, the setting referrals.partnero_sync and Partnero's script on /invite), and spending credit at DELA checkout (credit_use dela_plans).
- 2027 launch: set the switch to "everyone", run the ChatGPT checks again (docs/tests/refer-and-earn-chatgpt-prompt.md, then 103b), and tell members.

### 2027: Ask Dela AI, the playbook chat (Stacey 2026-12-13, from her real chat after step 122d: "add to 2027 roadmap")
Roadmap: Public: items 1 to 4 Planned (P7), item 5 Coming soon (P3).

Seen by Stacey while building the workflow "New consult intake follow-up" at https://www.lawfecta.co/dela?tab=delegate. Nothing here is built. Each item gets a feature brief with its questions for Stacey before it is built.
1. Evaluate a scroll box for the chat. Today every question and answer makes the page longer, so a long chat becomes a long page and the message box, the tools card and "Your playbook so far" move far apart. Evaluate first (the chat in a box of fixed height that scrolls by itself, the message box always in view, the cards at the right staying in place), then decide.
2. The black bar over the message box. Clicking "Correct Dela AI's understanding" under an answer puts "That is not quite right." in the message box and shows a large black tip ("Write what Dela AI got wrong and click Send. This corrects this chat only; it changes no playbook and no instruction.") on top of the box, so the member cannot see what they type. Show that sentence as a small line under the box instead, or let it go away on the first key.
3. A "Start over" or "Clear chat" button. A member who went wrong has no way to begin again in the same place. Decide whether it empties this chat or opens a new one and keeps the old one under "Chats & pages", and ask before anything is lost.
4. "Review delegation tasks". Under Dela AI's answer this button does not feel useful in a playbook chat. Review what it does and who uses it; then remove it from the playbook chat, rename it or give it a clear result.
   Note of 2026-12-23 on item 5: partly built the next day as step 126, Workflow links ("Starts when", including another document being finished, "Finished when", "Next after this is done", the links on both documents). It is on the site for the Lawfecta Team only (switch workflow_links on "staff"). Asked for before "everyone" (AI review 83): hide a linked document's saved title from a Library reader who cannot open it, and browser tests for an archived next document, a removed stage, "Create" from the next search and the trigger limit. Since step 134 no new Workflow can be made, so the links need a fresh look for SOPs; decide in the brief for the Playbook as the container whether links between SOPs stay a separate feature or become the order inside a Playbook. Still not built from item 5: "Create the next workflow" from a finished chat, and the list in Ask Dela AI when a workflow is done.
5. Connect one playbook or workflow to the next. A workflow has "Start and end points" ("Starts when", "Finished when"). The attorney needs a drop-down that lists every playbook, workflow, SOP and policy of the firm, to say "when this one is finished, that one starts" (and the other way round, "this one starts when that one is finished"). From the same place, when the next one does not exist yet, "Create the next workflow" starts a new chat with Dela AI that already knows where the first one ended. In Ask Dela AI the list shows when a workflow is done, so the attorney can pick the next one or create it. The goal is a knowledge base whose documents lead into each other. To decide in the brief: where the link shows (the editor, the Library, the swimlane chart), what happens when a linked document is renamed, retired or deleted, and how a chain of documents is shown.

### 2027: "Find it for me" for every member (added 2026-12-23 from the switches)
Roadmap: Public, Coming soon (P4). Internal work first: items 1 to 3 of "2027, to consider: leftovers from the AI reviews of steps 122 and 122d".

"Find it for me" (step 122c): Dela AI searches the web for a tool's help center and reads it. Built and on the site for the Lawfecta Team only (switch tool_web_search on "staff").
- Before it opens to members: items 1 to 3 of the AI review leftovers below (limits typed into the code, a cost that can never be 0, "try again tomorrow").
- Then Stacey's word to set the switch to "everyone".

### Built and held behind a switch (read on the site 2026-12-23)
Roadmap: Public, Coming soon (P5): each needs Stacey's decision to open it or hold it.

| Feature | Switch | Open to on 2026-12-23 |
|---|---|---|
| From the chat to a finished draft (step 142) | chat_to_draft | Nobody (off) |
| The wait card while Dela AI writes (step 143) | gen_progress | Access list |
| Freelancer Profile page in tabs (step 129) | profile_tabs | Lawfecta Team |
| Team work: assign a document to your own team (step 73) | team_assignments | Access list |
| Handoff kit (steps 55 to 59) | handoff_kit | Access list |
| Connect a Scribe account (step 76) | scribe_connect | Access list |
| Services and Promotions pages, and the Blog (step 83) | master_pages | Access list |
| Dela AI uses Lawfecta's training material and state rules (step 122b) | dela_training | Lawfecta Team |

Opened since this table was first written: "Settings in three tabs, AI options in plain words" (step 143, switch settings_tabs) is on "everyone" since 2026-12-23.

Off, from the later phases: calendar_sync, meeting_recording, multiple_hires, confidential_materials. These are not ready to open.

### 2027 consideration: the Playbook as the container, and checklists that always come along (Stacey 2026-12-18: "Add what's remaining here to 2027 roadmap for consideration")
Roadmap: Public, Planned once Stacey confirms the build (P6). Items 6 and 7 are Internal (I9).

Asked by Stacey on 2026-12-14: "the playbook should be the master that contains the workflows, that contains the SOPs, that contains the policies and checklists", and when an attorney hires a freelancer, the milestones come from the checklist the attorney chose to use every time that SOP is used. Built as step 131 in the chat "Playbooks, SOPs, workflows, and checklists". It passed GitHub Tests (run 49686650825 on fd962271), but Stacey's check was never sent and it was never released. Nothing of it is on the site.
Where the build is: the branch claude/fervent-wright-8sajnk, last commit of the build fd962271 (2026-12-16; the commits after it change only STATUS.md, docs/PLAN.md, docs/ROADMAP.md, docs/CHANGELOG.md and docs/PILOT_CHECKS.md). The brief docs/briefs/step-131-playbook-container.md holds Stacey's answers. The build has migrations 0470_playbook_container and 0471_help_playbook_container (never applied to the site), the switch playbook_container and the browser test tests/pw/playbook-container-test.js. The mock-up Stacey asked for on 2026-12-14, "Library mockup: playbooks as containers" (five screens: the Library, a playbook, an SOP, a gig and "New document"), is at https://claude.ai/artifact/Y12ugWXXHHB9pi9j738Xtu, private to Stacey's account. It was drawn before the decisions of 2026-12-17.
Written for a release that did not happen, so they still describe "How we handle it", "Move into a playbook" and Workflows: the help article "What a playbook holds", the check file docs/tests/step-131-playbook-container-chatgpt-prompt.md, the hand-off docs/handoff/release-step131-playbook-container.md, the change log entry "2026-12-14 · Version step 131" in the branch's docs/CHANGELOG.md and the rows 131-1 to 131-3 in its docs/PILOT_CHECKS.md. Write them again for the rebuild. Never send that check file or paste that change log entry.
What the branch carries besides step 131: it was built on the site's step 130d (63d45302) with step 133's release candidate merged in (942ff192, merge 55aa775b). So it also holds step 133 (choose the AI models, branch claude/loving-allen-s9f0ti, migration 0620_ai_model_choice) and bcac82e0, a copy of the step 116 profile fix 30645b31. Neither was on the site on 2026-12-18. Step 131's own changes are git diff 942ff192 fd962271 (30 files, that profile fix included); a diff against the live code mixes in step 133.
Why it was not released: step 134 (one process document: new documents are an SOP or a Policy, and Workflows and older judgment documents get "Change to an SOP") went live first, on 2026-12-18, and changed the same screens. A trial merge of the live code (e3d18b64) into the branch on 2026-12-18 left 10 files in conflict, app/dela-app.js and supabase/functions/api/app.ts among them.
Left to consider in 2027. Each item gets a feature brief with Stacey's answers before it is built, on the version the site runs then:
1. The Playbook as the container. A Library heading (step 127) becomes a Playbook: its name, what it covers, an owner (a role, not a person's name), its area, and its documents in order (SOPs, policies and checklists). One document can sit in several playbooks. The Library gets the tabs "Playbooks" and "Documents" and the list "Not in a playbook"; "New playbook" makes a playbook and "New document" makes a document. A document's page shows "Step 2 of 5 in" the playbook's name, with the previous and the next step and "Also in:" for its other playbooks. Removing a playbook keeps its documents in the Library.
2. "Always use this checklist" on an SOP. The checklist linked to the SOP comes along by itself with every gig and Team work assignment made from that SOP, and the gig says why ("Attached because ..."). The attorney can still remove it from one gig. A checklist whose items are all "Attorney only" cannot be always used, because a freelancer could do none of it.
3. Milestones from that checklist, by themselves. The site already has a way to do it by hand (step 109c): on the gig draft's card "Checklist for this gig", "Use the checklist linked to this playbook", then "✦ Suggest milestones from the checklist". What is new: when the checklist comes along by itself, Dela AI groups the freelancer's items into the gig's milestones in the gig draft's own call (one charge). If that fails, the checklist stays attached and the card offers the button as today.
4. Already decided by Stacey, to keep: the checklist comes along by itself and can be removed from one gig (2026-12-14); the Library heading becomes the Playbook (2026-12-14); one document can sit in several playbooks (2026-12-14); judgment guidance is an SOP with no type of its own (2026-12-17, done in step 134); "How we handle it" on a playbook is removed (2026-12-17, "REMOVE"), and with it "Move into a playbook" on an older judgment document, which added that document's sections to "How we handle it".
5. What the rebuild changes from the branch: build it again on the live version instead of merging the branch as it is. Leave out "How we handle it" (its five boxes and the setting library.guidance_max_chars) and "Move into a playbook". Leave out the Workflow parts too: since step 134 no new Workflow can be made, and an existing one becomes an SOP only when its editor clicks "Change to an SOP". Nothing is converted by itself (Stacey 2026-12-18), so the brief decides what a playbook does with a Workflow nobody changed (for example, whether it gets "Always use this checklist" or must be changed to an SOP first).
   - Step 134 left three things for this work (its STATUS.md line "Waits for step 131" and docs/briefs/step-134-sop-one-document.md): "Always use this checklist" in its "Linked checklist" box (item 2), the word "Playbook" for the container (item 1), and its own chat change that Stacey accepted on 2026-12-17 ("Accept chat changes"): when a description covers several tasks, Dela AI suggests several SOPs in one playbook. Step 131 never built that chat change. Until the container exists, Dela AI asks which task to write first.
   - Stacey held these step 126e (swimlane) items on 2026-12-15 because they overlap this work, "after step 131 is live" (the swimlane chat's docs/PLAN.md): the refused-save message when the switch stops reaching a person mid-session, the four tests from AI review issue 105, and the Library-wide items (the address bar, "3 of 3" before the draft form, "All changes saved" beside "You have unsaved changes"). With step 131 moved to 2027, ask Stacey whether they still wait for it.
6. Two bugs in the live code, still there in e3d18b64 (the version the site ran on 2026-12-18). Claude found them on 2026-12-15 while checking step 131's check file against the screens. Each can go out on its own before 2027:
   - The line "Step 2 of 5 in" a heading's name (step 127) does not show on a document's page in the editor, because it is placed inside the area line, which the editor hides unless that line holds an error or Dela AI's question about the area.
   - The "Linked checklist" card on an SOP loads only once the page has a row of tabs. In the editor the only row of tabs belongs to the "Ask Dela AI" pane, so with that pane closed the card does not load. Since step 134 the card goes into the SOP page's "Linked checklist" box, so with "Ask Dela AI" closed that box under "More details" keeps the line "Loading the linked checklist..." and never fills, whether a checklist is linked or not. "Ask Dela AI" starts closed on a phone-width window, and on a wider one it stays closed once the person has turned it off.
   - The fixes are in commit 0e6d3a72 on the branch, but neither goes out by copying that commit. Its step line change applies to the live app/dela-app.js. Its "Linked checklist" change does not, because step 134 rewrote ckSopDecorate (the fix there: mark the drawing on the page's ".dp-grid" instead of waiting for a row of tabs). Its browser checks are part 8 of tests/pw/playbook-container-test.js, a step 131 file that is not in the live code and that also checks "Also in:" and "Always use this checklist". A fix that goes out alone needs its own check in a live test file that fails before the fix: tests/pw/library-headings-test.js for the step line, tests/pw/sop-one-test.js or tests/pw/library-checklists-test.js for the card.
7. A safety check for help articles, commit e7b42133 on the branch: tools/help_seed.py refuses a revision whose seed migration runs before the seed of the article it revises, because a new database runs migrations in file-name order and would keep the old text. It can be carried into any build.
8. Left open by the build, for the 2027 brief. From the AI review of the branch (GitHub issue 116; the branch's docs/PLAN.md, "Needs work"): the name and description limits (80 and 280 characters) become settings for headings and playbooks alike, because step 127's live code sets them in code (migration 0460_library_headings and the heading boxes on the Library page) instead of reading them from settings; keep what was typed after "Someone changed this playbook a moment ago."; a clear message when "Move to" stops halfway; drive the real gig draft in the browser test instead of the stand-in milestones line; an agency owner in the api test. The real-use checks are rows 131-1 to 131-3 in the branch's docs/PILOT_CHECKS.md. When the container opens to everyone, revise the help articles "Which document type should I use", "Find your way around the Library", "Group playbooks under a heading", "Write a checklist and link it to an SOP" and the other checklist articles, "Choose your firm's Library areas", "Draft from your firm's files" and "Have Dela AI write a checklist from an SOP, and group items under headings". Later, Stacey's choice with a brief first: delegate a whole playbook as one gig.

### 2027: tell a freelancer when an attorney bookmarks them (Stacey 2026-11-12)
Roadmap: Public, Planned (P8).

Tell a freelancer when an attorney bookmarks them; being seen shows progress and value on the platform. In 2026 bookmarks are silent. Bookmarks use the system the website (Brilliant Directories) already has (docs/briefs/step-18-talent-marketplace.md, answer 7). To decide in the brief: whether the attorney is named, and how often notices go out.

### 2027 build: "Save draft" on step 1 of Post a New Gig (Stacey 2026-11-18, step 44, question 1: "Add for 2027 build")
Roadmap: Public, Planned (P9).

Today nothing is stored before Dela AI writes the draft, and the page says so. Real saving needs a stored record of an unfinished step 1 (document, type, budget, deadline, details) that survives closing the browser, a way to reopen it from Projects, and deleting it. Brief of the step it came from: docs/briefs/step-44-new-gig-step-1.md. Not built.

### 2027: firms create their own Library areas (Stacey 2026-12-10)
Roadmap: Public, Planned (P10).

Revisit the area list after we see how firms use it; let attorneys create their own areas. Today a firm has twelve areas (step 113, docs/briefs/step-113-twelve-library-areas.md), and the Library administrator can turn single areas on or off (Library settings, "Areas"). Until then the help article says to choose the closest area and tell the Lawfecta Team. Not built.

### 2027: the Talent filters on a phone (Stacey 2026-11-17: "REVISIT IN 2027")
Roadmap: Public, Planned (P11).

A slide-up Filters panel on a phone (docs/briefs/step-29-talent-simpler-results.md). The filters open in place under the search row until then. Not built. The other phone items are "the SOP's Linked checklist card on a phone" below and the help panel's top row in the Help Center entry.

### 2027: the SOP's "Linked checklist" card on a phone (Stacey 2026-12-14: "The phone fix (124c): ADD TO 2027 ROADMAP")
Roadmap: Public, Planned (P11), and Internal (I9): the fix is written and held.

Seen in Stacey's second check of step 124 on 2026-12-14, when the agent's browser was narrow. On a screen narrower than about 800 pixels, an SOP's page shows no "Linked checklist" card and no "Go to the linked checklist" link, for drafts and approved SOPs alike, so a member on a phone cannot link, create, change or remove a checklist from the SOP. On a computer it works. The fault is older than step 124.
- Not released in 2026, on Stacey's word. Until then: link and create checklists on a computer. Check files for the Library say to use a window at least 1280 pixels wide.
- The fix is already written and tested (fix 124c): commit e4717f3d on branch claude/relaxed-curie-jhwpun, one line in app/dela-app.js (function ckSopDecorate started its first request from the page's tab list, and the phone layout of the document page has none) and a phone-width test in tests/pw/checklist-generate-test.js that fails without it. No migration, no api change.
- 2027: merge what is live, run the tests again, look at the card on a real phone (where it sits on the page, whether the jump link is easy to find), then release on Stacey's word with its change log entry.

### 2027: one profile (Stacey 2026-12-11: "add to roadmap for 2027 a better experience with ensuring the info in the backend reflects in their profile")
Roadmap: Public, Planned (P12).

Rewritten 2026-12-23: most of this entry was built in December 2026, so it now lists what is done and what is left.

Goal: a member has one profile. Everything entered in Dela AI always shows on the public profile attorneys see, and what a member changes in the website's own profile editor comes back into Dela AI, so the two never differ.

Done in 2026:
- Step 115 (docs/briefs/step-115-one-profile.md): the button "Fill from my Lawfecta listing" is removed, the tick box and "Save to DELA only" are removed, and every save and every finished sign-up screen updates the directory listing. No existing listing was changed (Stacey 2026-12-11): a listing updates the next time its profile is saved, by the member or by Michelle inside Dela AI.
- Step 116 (docs/briefs/step-116-profile-two-way.md), built early on Stacey's word of 2026-12-11 ("anytime they edit the form fields or do the wysiwyg on the profile front end they match exactly and always reflect one another if changed and saved"): website edits come back into the form and a cleared box is cleared on the page. The switch profile_two_way is on "everyone" (read 2026-12-23).
- Step 117: a freelancer's categories match between the profile form and the public page.

Left for 2027:
- The photo and the categories in the same match as the other boxes (the profile photo changed in Dela AI is not sent: setting bd.photo_push is off; categories wait on bd.push_categories).
- Asking the member before a website edit replaces a formatted box.
- Boxes Dela AI has that the listing has no place for (services and prices, task skills, hours, time zone, capacity): decide for each whether the listing shows it, and build it.
- A person with both workspaces has one listing; today only the workspace of their website plan updates it.
- One preview that shows exactly what attorneys see on the website and in Talent.
- Real use still to see: PILOT_CHECKS 115-1, 115-2 and 116-3.

### 2027: community articles, after steps 114 and 117 (Stacey 2026-12-11: "Let's only release anything that's critical at this point. Anything else can be added to the 2027 roadmap.")
Roadmap: Public, Planned (P13): the message and the cover picture. Internal (I10): the rest.

The article editor (step 114) and the Team's review (step 117) are live for everyone. Left for 2027:
- A daily clean-up of article pictures that were uploaded but never saved in an article. Today they stop showing after 24 hours but stay stored.
- A separate secret for signing article picture links (today the links are signed with an existing secret). Stacey adds the new secret in Supabase herself.
- Follow a plan's own "Post Moderation" choice on the website (post_approval_data15) when it is not "default". Today every plan is "default" and the DELA setting articles.review decides.
- A message to the member when the Team approves or declines an article. Today the label changes to "Published" or "Held by the Lawfecta Team" the next time "Your articles" opens.
- A cover picture for articles on the website's list pages (pilot check 114-3).
- The "Your articles" card intro says "DELA publishes them on the Lawfecta website and on your profile under Articles." Say they go to the Lawfecta Team first (ChatGPT check of step 117, 2026-12-11). The labels, the editor and the help article already say so.
- The "Publish again" button's screen-reader name is "Publish <title>"; make it "Publish again <title>".
- Delete taking the website post away for good, if Stacey changes her answer (pilot check 114-9; today the post stays hidden in Manage Posts).

### 2027 evaluation: Dela AI draws the swimlane chart when it drafts an SOP (Stacey 2026-12-21: "Add to the 2027 roadmap for evaluation and consideration to do this")
Roadmap: Public, Exploring (P15).

Seen by Stacey as the test attorney on 2026-12-21: Dela AI drafted the SOP "Website form intake and consultation booking" (INT-08), and its "Swimlane chart" section stayed empty, with "Empty" beside it in the Outline. Today the chart is drawn only when the attorney clicks "✦ Draw it with Dela AI" (2 Dela AI actions, none on the member's own AI key) or "Use my steps" (free) in that section. Her words: "we would need to add it in the Dela chat. An option when they're generating their SOP or their playbook or whatever. A button advising if they want the swim lane Chart automatically generated, and then also have a section in their settings where they could toggle it on and off to always have one generated or to ask every time." Nothing here is built. It gets a feature brief with its questions for Stacey before it is built.
1. In the Dela AI chat. When Dela AI is ready to draft a document that has a swimlane chart, the card with "Generate SOP now" also offers to draw the chart with it, and says what that costs. The same offer comes with "Draft with Dela AI" in the Library.
2. A setting the member chooses once. A section on the member's "Settings" page (https://www.lawfecta.co/dela?tab=ai, where the Dela AI choices already are) with a toggle: always draw the chart when Dela AI drafts a document, or ask each time. It starts on "ask each time".
3. To decide in the brief:
   - How the chart is drawn: by Dela AI (2 Dela AI actions, the setting ai.credits.swimlane_create), or for free from the drafted steps, as "Use my steps" does. Or the member chooses.
   - No action is spent without the member seeing the cost first. With no Dela AI actions left, the draft is still saved and the chart stays empty, with a short note that points to "Use my steps".
   - Which documents: today only SOPs and Workflows have a chart. Policies and the older Playbook type have none, so the offer does not show for them.
   - A chart drawn this way keeps the line "Drawn by Dela AI. Check that the lanes match who really does the work.", and "↶ Undo this" takes it back.
   - When Dela AI changes the steps later (a new draft or a chat change): whether the chart follows, asks first, or stays as it is.
   - Steps that all have one role give a chart with one lane (as on INT-08, where all nine steps are "Outsourced freelancer"): whether to ask for the roles first, or to leave the chart out with a note.
   - Whether the Administrator of a Library can set it for the whole Library.
   - Any new price, or a free automatic drawing, is Stacey's decision and goes in config/decisions.json.
4. When it is built: a switch that starts off, the Help Center article "Draw and change a swimlane chart" revised with the new setting, and one check for the attorney side.

### 2027: attorney team seats (roadmap only; Stacey 2026-11-06)
Roadmap: Public, Exploring (P16).

The whole note is docs/briefs/roadmap-2027-attorney-team-seats.md: a Team tab with a seat counter, the roles Owner, Admin and Member, invitations, removing people, extra seats and what happens on a downgrade from Business.
- No build before 2027. The first 2027 task is a feasibility review of Brilliant Directories Sub Accounts and seat billing, with a written estimate. Lawfecta decides whether to build after that.
- Agencies already have team seats, invitations and roles in Dela AI (step 7d); the build can reuse them.
- One price is needed before the review ends: the request names one extra-seat price and config/decisions.json holds another (seats.extra_monthly_cents). Stacey chooses.

### 2027: sharing logins through one-time links inside an engagement (Stacey 2026-11-13: "do not build, just plan; this would be a 2027 build")
Roadmap: Public, Exploring (P17).

The evaluation and plan, approved by Stacey the same day, is docs/briefs/2027-login-handoff-password-link.md (password.link). Not built: no code, no setting.
- Five questions in it wait for her answers before any build.
- It changes a written rule (logins never go in Dela AI), so it also needs: the facts of her plan with the provider, a lawyer's look at the terms wording, the provider added to the privacy policy, and the API keys typed into Supabase by her.
- It would be built as a small addition to the confidential area of an engagement, behind a switch that starts off.
- In anything members read, do not name the provider.

### Not yet on the roadmap, Stacey to decide: automations from the Dela AI chat (research 2026-12-22)
Roadmap: Public, Exploring (P18), only after Stacey decides it goes on the roadmap.

Stacey's question of 2026-12-22: when a member is chatting with Dela AI and an automation opportunity shows up, can Dela AI create a workflow for that member that they build, test and switch on in Lawfecta? Research and planning only; nothing built.
- The papers are on the branch claude/upbeat-davinci-10ctry: docs/research/agentic-workflows-from-chat.md (a build plan in four releases, each behind its own switch) and docs/research/automations-attorney-experience.md (the attorney's screens, which changes parts of that plan).
- Main design choice: a fixed workflow with visible steps and AI inside some steps, tested on real past items, switched on by an attorney.
- Open before any build: the word "Automate" already means "a tool outside Lawfecta does it" on several screens; no real attorney's reaction is on record, so a short test on a clickable mockup is advised; the decisions listed for Stacey at the end of each paper.

### Later phases (docs/PLAN.md, "Later (Phases 1B and 1C)" and "Phase 2", Stacey 2026-11-05; docs/specs 02 to 05)
Roadmap: Public, Exploring (P19 and P20).

Not dated and not built. A brief with questions comes before each.
- Connect the tools members already use (Phase 2): practice management, Google and Microsoft calendars and contacts, storage, e-signature and intake forms. Read-only first; writing back later, each action approved by the member. The rules it must follow are in docs/PLAN.md. Calendar sync has its switch already (calendar_sync, off).
- Process Recorder Chrome extension.
- Playbook marketplace (its commission is in the Decision Sheet).
- More actions from ChatGPT and Claude.
- Meeting recording and transcripts (switch meeting_recording off; Stacey's two answers are open: what is kept, and what happens when someone will not agree).
- More than one hire on one gig (switch multiple_hires, off).
- Confidential materials in engagements (switch confidential_materials, off).
- Delegate a whole playbook as one gig (named in the Playbook entry as later, Stacey's choice).
- From "End of Phase 1" in docs/PLAN.md, still to evaluate: live chat and the "Ask DELA about a freelancer" assistant on freelancer profiles (docs/briefs/step-4c-freelancer-profile-chat.md).

### 2027: the end of the free period, and the old site's members (steps 90b, 91 and 92; Stacey 2026-11-25)
Roadmap: Internal (I1). The first thing to plan in 2027. Members hear of it through its own announcement, never a roadmap line.

Brief docs/briefs/step-90-member-move.md (the approved plan covers steps 90 to 92).
- Step 90a, reading only, is on the site for the Lawfecta Team (switch member_move on "staff"): the admin page "Move members".
- Step 90b, not built: the move from the old site (www.lawfecta.com) to Lawfecta (www.lawfecta.co), "try with 3 first", the pair of member numbers, the password list, an example document for every moved attorney.
- Step 91, not built: new site to old site, because the Apple app runs through the old one (login and profile).
- Step 92, not built and with no brief: Stacey, "The platform is free for everyone until 2027, and then we need to be able to downgrade people and upsell them to the subscription plans."
- Waiting on Stacey: the date the free period ends; the old site's API key in Supabase; the ten-minute password test; the plan map.
- Every plan price, limit and date for step 92 is Stacey's decision and goes in config/decisions.json.

### 2027 review: Onboarding (Stacey 2026-12-01: "I am unable to test right now - add to 2027 roadmap to work on this and collect feedback in between from users on bugs, issues etc")
Roadmap: Internal (I2).

Onboarding ("Get started" for attorneys, freelancers and agencies, with the license, LinkedIn and business checks) is built and live (31d150f and later). The one final ChatGPT test was not run. Until the 2027 review:
- Collect what members report instead of testing: bugs and problems through Userback (the website's feedback button; DELA tells Userback who the member is), the Lawfecta Team's To do page, and support emails. Keep a running list in docs/reviews/onboarding-feedback-2027.md (what happened, which side, the date, Userback link), no member data beyond what is needed to follow up.
- Fix anything that stops a member from finishing sign-up as it comes in (that is not left for 2027). Everything else waits for the review.
- 2027 review: read the collected reports, fix them together, then run the final test docs/tests/final-onboarding-chatgpt-prompt.md (with its notes; refresh the prepared test data first: the open gig, the Clio note "Write the note" in the admin Tech catalog page, the test accounts) and fix what it finds.
- Pilot checks still open for onboarding stay in docs/PILOT_CHECKS.md and are filled in from real use.

### 2027 review: the new Library (Stacey 2026-12-12: "i not testing these weve done too much and i want to release to everyone and add to roadmap to 2027 to revist and retest and revise as needed")
Roadmap: Internal (I3).

The new Library (steps 109a to 109e: areas and one search, Dela AI's suggested area and source files, checklists on playbooks and gigs, invitations by email or link, "Start a draft" on suggestions) is open to all members since 2026-12-12: the switches library_areas, library_sources and library_checklists are on "everyone". It went out on the automated tests alone; the ChatGPT check was not run.
- Until then: fix anything that stops a member from using the Library as it comes in (Userback reports, messages to the Team). Everything else waits for the review.
- 2027, retest: run the one check file docs/tests/step-109-library-chatgpt-prompt.md (refresh its logins and prepared test job first), and see the rows 109 in docs/PILOT_CHECKS.md happen for real (a real invitation email accepted by a second person, a real job checklist ticked by a freelancer).
- 2027, revise: Stacey's open choices (lock an invite link to the typed email or not; let freelancer-only accounts open a Library they were invited to; the suggested numbers in the step 109 briefs), help pictures for the Library articles, a place for the Library guides in the outside Help Center copy (tools/helpcrunch_export.py still holds them back: take the three Library switches out of HELD_SWITCHES and give each guide a section), and whatever the retest and members' reports show.

### 2027 evaluation: one document screen (Stacey 2026-12-17: "parts 1 and 3 - the other can go into 2027 evaluation roadmao")
Roadmap: Internal (I5). The "Approved version" page is the part members see.

Seen by Stacey as the test attorney on 2026-12-16 and 2026-12-17: a document with an approved version and a newer draft opened on a page in the older layout, with no "Outline" and no "Ask Dela AI". Her concern: "i am more concerned the old layout isnt ever used to generate sops/checklists etc." The plan had five parts. Parts 1 and 3 are built in step 135 (brief docs/briefs/step-135-current-format-only.md): the picker's `Create "..." as a new draft` saves the current format, and the database refuses to save a new document or a new version in the older format (the lock has its own switch, current_format_lock). The parts below are not built. Each gets a feature brief with its questions for Stacey before it is built.
1. Part 4a, the "Approved version" page in the new screen. Today a document that is approved and has a newer draft opens from the Library's "Ready to use" list on an older stacked page: no "Outline", the buttons "Outline", "Ask Dela AI" and "Save" in the header do nothing there, and "Quality notes" and "Result" show the draft's numbers under the approved version's heading. Evaluate: the approved words in the new screen, read-only, with one line at the top that names the approved version and offers "Open the draft"; the version facts under "Document details"; the exports under "More options". "Ready to use" keeps opening the approved version (Stacey 2026-12-10). This is the largest part and the one members see most.
2. Part 2, one door for creating a document. The older "New playbook" form and the older create path still exist behind the switch document_standard. Evaluate removing them, so the switch is no longer a way back to the older format, and making the lock of step 135 hold with no switch. It means rewriting the older tests that create documents with the switch off. With it: sort the switch current_format_lock into the "Documents and files" section of the admin "Switches" tab (it shows under "Other" today), or remove the switch once the lock holds with no way back. Until then, going back to a version from before step 135 depends on a written note (turn current_format_lock off first); evaluate having the Releases tab do it or refuse (AI review issue 120).
3. Part 4b, remove the other older screens: the first editor, the older-format page with "Move to the current format", and the read-only older version layout. Needs the 8 old test documents from November 4 to 9 gone first (they are in the Libraries "DELA Test Attorney", "Roe Test Agency LLC" and "Guide Test Firm (made up)", which no login Stacey has today can administer; deleting them waits for her words). Until then, an older-format save that is refused shows "That did not work (older_format)."; give it a sentence of its own if any screen can still reach it.
4. Part 5, a check on every build. An automatic test that creates a document every way Dela AI offers (the Library's "New document", Dela AI's chat, the picker, an import, a file, the connector for ChatGPT and Claude, a checklist from a document) and opens a document in every state (draft, approved, approved with a newer draft, an older saved version), and fails if one is saved in the older format or opens outside the new screen. With it, a line in the project rules and in the brief template: "What happens to documents that already exist, and which document pages does this touch?"
5. The squeezed step words (seen 2026-12-16). In edit mode, on a window about 1,230 to 1,580 pixels wide with "Outline" and "Ask Dela AI" both open, a step's buttons sit beside its words and leave them about 197 pixels, so a sentence wraps into many short lines. Evaluate putting the buttons on their own line above the words whenever the document column is narrow, as the page already does on a tablet-size window.
6. From the step 135 brief (AI review of that step): a guard in the Releases tab or in tools/promote.mjs for going back to a version from before step 135, in place of the written note. It changes the release tools, which every chat uses, so it is its own piece of work.

### 2027 test and build: direct links open the right workspace (Stacey 2026-12-09: "no need to review and make direct links open the right workspace - i wuld say add to 2027 roadmap for us to test and build")
Roadmap: Internal (I6).

Seen in Stacey's ChatGPT check of the sidebar meter on 2026-12-09, with the owner account, which has both workspaces: with "Freelancer" chosen, a direct link to an attorney page did not open the attorney workspace. https://www.lawfecta.co/dela?tab=library opened the freelancer workspace with the note "This page is for attorneys" and a button to switch. https://www.lawfecta.co/dela?tab=delegate opened the freelancer Help page. Freelancer Home also went to "Get started" on that account. Until 2027:
- No change and no review. The note and its switch button work, and most members have one workspace.
- 2027, test first: which links (typed links, links in emails and notifications, links in the Help Center and in test prompts), on which accounts (both workspaces, one workspace, agency), and what a member expects to land on.
- 2027, then build: a feature brief with its questions for Stacey, the change behind a switch that starts off, its Help Center note, and one ChatGPT check for both sides.

### 2027: confirm a new sign-in email (Stacey 2026-11-12)
Roadmap: Internal (I7). Not for the public roadmap.

A confirmation step when a member changes their sign-in email, done through Brilliant Directories (their setting or a request to their support), which owns sign-in, email and password; Dela AI follows what it does. Fine without it for the pilot.

### 2027, to consider: leftovers from the AI reviews of steps 122 and 122d (Stacey 2026-12-13: "add to 2027 roadmap to consider, only things that are critical to the release should be focused on right now")
Roadmap: Internal (I8). Items 1 to 3 come before "Find it for me" opens.

None is a fault a member meets today and none touches money or fees. Nothing here is built. Items 1 to 3 should be looked at before "Find it for me" (switch tool_web_search, the Lawfecta Team only today) is opened to members.
1. "Find it for me": limits typed into the code instead of settings. Pages opened (5), the time limit (30 seconds), candidate addresses (3), web searches per find (up to 9 on Anthropic), words of output (2000 on OpenAI). The setting "Most web addresses Dela AI looks at" is ignored above 10. Move them to config/decisions.json.
2. "Find it for me": the cost can never be 0. With ai.tools.find_cost_actions at 0 the code still charges 1 action. Allow 0, or have the admin area refuse 0 with a clear message.
3. "Find it for me": "try again tomorrow" is not quite true. The daily limit (ai.tools.search_per_day) counts the last 24 hours, not the calendar day. Count by calendar day or change the message.
4. The tools card: the limit of 8 tools per card is typed into the page and the server. One setting that both read.
5. The tools card: four situations without an automatic test (the firm's tools list is full; tool_picker on "staff"; tool_reading off; the cursor staying in the link box while Dela AI reads).
6. The picker test in supabase/functions/api/tool_find_test.ts depends on tests that run before it and on the switch starting off. Make it stand on its own.
7. Help Center articles that kept old wording on the site after the step 120 rename (one article was fixed by migration 0382). The help generator and the other affected articles: see the suggested task "Make help revisions reach articles renamed by step 120".

### Not yet on the roadmap, Stacey to decide: the analytics dashboard in Brilliant Directories (plan 2026-12-22)
Roadmap: Internal (I11).

Evaluation and plan only; nothing built or installed. On the branch claude/epic-brown-d7bywy: docs/research/analytics-bd-plugin-connection-plan-2026-12-22.docx and docs/research/analytics-data-audit-2026-12-22.docx.
- Of the 12 sections in the mockup, 5 can be built from existing data, 4 partly, and 3 need new data first.
- The draft widgets have no real login check; that must be proven before anything is installed.
- It needs code in three places: the Brilliant Directories plugin, the Dela AI api and the Supabase database. Totals only, no keys in the browser.

### 2027: leftovers of step 155, the Lawfecta blog in Community (Stacey 2026-12-30: "unless its critical we are done and any adddtionas can be added to 2027 roadmap")

Step 155 is on for every member since 2026-12-30 (release records 95 and 96, docs/briefs/step-155-community-blog-tab.md). None of what follows is critical: no money, no access and no member's data is at risk, and the tab works. Internal only, nothing for the public roadmap.

- Tests from AI review 169 (issue 169): a website that does not answer at all or answers too slowly, for the list and for the writer lookup (also a 429); a blog longer than one page of the website's answer; a browser check with the switch community_blog on Lawfecta Team only; the date test fixed to an hour where the day in Lawfecta's time zone and the world clock differ, with quota.timezone set by the test; the article title's color in the dark theme.
- The tab and the website's blog page can count differently. The tab lists every published article of post type 14 whose writer is an active website member. On 2026-12-30 the website's blog page left out 8 old articles (posts 28, 29, 30, 50, 53, 54, 55, 56) after Stacey moved them to member 2387, and why it does is not known. 2027: find the website's rule, or unpublish those 8 on the website (a connector prompt for that was given to Stacey).
- A link that names a workspace (?side=attorney) does not change the workspace on a page both workspaces have, such as Community. It belongs with "2027 test and build: direct links open the right workspace" above.
- The "Professional articles" panel of the Community Overview and the Community search still show articles written by freelancers, while "Browse all" lands on the Lawfecta blog. Stacey 2026-12-31: "eventually we will have a page that shows all of them". 2027: that page, and where "Browse all" leads.
- Bring the Community help guide (community-hub) in line: its lines on the "Articles" tab still describe articles by freelancers.
- A second agent run of docs/tests/step-155-community-blog-check.md was not made after the fixes of record 96; Stacey looked herself ("it works").

### 2027: dates and housekeeping
Roadmap: Internal (I13).

- 2027-01-15: the first backup restore drill is due (docs/health/2026-10.md, docs/RUNBOOK.md).
- 2027-01-16: the test attorney's entry for the Team-only features ends (dela_test_member_set, made 2026-12-17). Renew it the same way if a check needs it.
- Review all AI limits after one month of real AI cost (noted with step 106).
- The step 126e (swimlane) items Stacey held on 2026-12-15 "after step 131 is live": ask her whether they still wait, now that step 131 moved to 2027 (item 5 of the Playbook entry).
- A list of sign-in passes in the admin area, Verification (docs/briefs/step-140-connect-linkedin.md, with pilot check 140-2).
- "Signed in as" with the email on "Get started" and Home (docs/reviews/onboarding-feedback-2027.md, 2026-12-01).
- The 8 old test documents from November 4 to 9 wait for Stacey's words to delete (the one document screen entry, item 3).

## Part 4: the Phase 1 record (history)

Rewritten 2026-12-23. Phase 1 was planned as steps 0 to 8 in October and November 2026. The site has since run far past this table (step 143 on 2026-12-22), so the table is kept only as a record of the first plan. Its "Status" column is as it was written in November 2026 and is out of date: what is built and what is live is in STATUS.md, and the plan is docs/PLAN.md. Where the table says "Staging", "Live" or "the test site", read Lawfecta (www.lawfecta.co): there is one site.

Each step: feature brief and Stacey's answers, build, ChatGPT test, next step.

| Step | What | Status |
|---|---|---|
| 0 | Setup and decisions (repo, Supabase, Decision Sheet, email and Vectera checks) | Done. Email through Brevo (working 2026-11-04); Vectera checked for meetings (docs/research/vectera-meetings-evaluation.md) |
| 1 | Foundation (BD sign in, access list, Staging and Live, roles, plans and limits, admin, audit, jobs, notices) | Built, on Staging |
| 1b | Release Control dashboard (push, code, watch, go back, alerts) | Built, on the test site; the real push waits for Live |
| 1c | Safety kit (internal): rule checker, fixed-stays-fixed, security scan, Dependabot, AI reviewers, monthly health report (brief docs/briefs/step-1c-safety-kit.md) | Built; GitHub settings waiting on Stacey |
| 2a | AI foundation for both sides: bring your own AI key (OpenAI or Claude, all plans), talk to the AI (microphone in every AI chat), and document uploads for attorneys (Files, "turn this into a playbook", templates kept with playbooks, storage by plan) (added to Phase 1 by Stacey 2026-10-29; brief docs/briefs/step-2a-ai-keys-voice-files.md). Built first, because Step 2 uses all three | Built, on the test site; secrets added by Stacey; waiting on the ChatGPT test |
| 2 | AI and playbooks (attorney side): the playbook definition, the firm playbook library with limits by plan (Free 10, then more per paid plan), chat with a playbook, versions, activity log, team comments approved by the playbook administrator, exports to Word, PDF, Markdown, HTML and CSV for Notion, Waybook, Monday and others (brief docs/briefs/step-2-playbooks.md) | Built, on the test site with Import from Scribe; waiting on the ChatGPT test |
| 2r | Import from Scribe, then the Process Recorder (brief docs/briefs/step-2-recorder-beta.md). Order set by Stacey 2026-11-03: 2a, then Step 2 built together with Import from Scribe (it lands on the playbook review screen), then the recorder, which reuses the 2a file storage and AI keys. Beta users start after Step 2 | Import from Scribe and the Process Recorder beta built, on the test site (2026-11-03). Chrome extension later |
| 2b | DELA in ChatGPT and Claude (MCP connector): sign in with Lawfecta, playbook tools first (added by Stacey 2026-10-27; brief docs/briefs/step-2b-mcp-connector.md) | Built 2026-11-04 with the suggested answers; on the test site; waiting on Stacey's test in her Claude and ChatGPT |
| 3 | Profiles and verification (both sides), including freelancer profile documents on the Step 2a file system (brief docs/briefs/step-3-profiles-verification.md) | Built 2026-11-04 with Stacey's answers, plus tech tools and the AI reading the member's own profile; on the test site; ChatGPT test in progress |
| 2s | Import from Scribe, more ways in: Word and PDF exports, several guides at once, a share link if Scribe allows it, the AI seeing screenshots (brief docs/briefs/step-2s-scribe-import-plus.md) | Brief written 2026-11-04, waiting on Stacey's answers |
| 4 | Matching, Flex Gigs, proposals and tech catalog; files shared with a freelancer for a gig (brief docs/briefs/step-4-matching-gigs-proposals.md) | Answered by Stacey 2026-11-05; building |
| 5 | Booking, calendars, meetings (Vectera, Stacey 2026-11-04) and chat inside DELA with off-platform payment checks | |
| 6 | Contracts and payments (Stripe test mode) | |
| Beta | Live set up in the Lawfecta Live organization, first push, widgets on lawfecta.com, beta members in small groups (after Steps 4 to 6 pass) | |
| 7 | Reviews, benches and webhooks | |
| 7b | Affiliates and referrals with Partnero (added by Stacey 2026-10-27; brief docs/briefs/step-7b-partnero-referrals.md). Part 1 now on the current site; Part 2 inside DELA | Brief updated, questions open |
| 8 | Launch readiness (end-to-end on Live, security, restore test, live Stripe switch) | |

Step 7b Part 1 starts now (Stacey 2026-10-27): Partnero on the current BD site, keyed by BD member ID, with credit banked for DELA. Part 2 (DELA payments, credit ledger, Refer and earn cards) follows payments in Step 6, because rewards are paid on money that has cleared. Part 1b (Partnero webhook into a DELA credit ledger) can go on Staging any time after Stacey answers.

Step 2b builds the connection once (sign in, permissions, limits, audit). After that, every later step adds its own tools to it (profiles in 3, gigs and proposals in 4, booking in 5, and so on), tested in the same ChatGPT prompt as the rest of that step.

Step 2b builds the connection once (sign in, permissions, limits, audit). After that, every later step adds its own tools to it, tested in the same ChatGPT prompt as the rest of that step.

2027 (Stacey 2026-11-12): a confirmation step when a member changes their sign-in email, done through Brilliant Directories, which owns sign-in, email and password. Fine without it for the pilot.

## 2027: one profile
Built early, 2026-12-11, as step 116 on Stacey's word (docs/briefs/step-116-profile-two-way.md): website edits come back into the form and a cleared box is cleared on the page, behind the switch profile_two_way. Still open for 2027: the photo and the categories in the same match, and asking the member before a website edit replaces a formatted box.
 (Stacey 2026-12-11: "add to roadmap for 2027 a better experience with ensuring the info in the backend reflects in their profile")
Goal: a member has one profile. Everything entered in DELA always shows on the public profile attorneys see, and what a member changes in the website's own profile editor (the WYSIWYG editor, which works today) comes back into DELA, so the two never differ.
Done in 2026 (step 115, docs/briefs/step-115-one-profile.md): the button "Fill from my Lawfecta listing" is removed, the tick box and "Save to DELA only" are removed, every save and every finished sign-up screen updates the directory listing, and no existing listing was changed (Stacey 2026-12-11): a listing updates the next time its profile is saved, by the member or by Michelle inside DELA.
Background, what the removed button did: it copied details from the member's Lawfecta directory listing (the public page on www.lawfecta.co) into any empty boxes on the DELA profile form. It never overwrote a box that already had something in it, and nothing was saved until the member clicked Save. It was built for members who already had a listing before DELA, so they did not have to type everything again. It did not send anything to the listing.
Left for 2027:
- Boxes DELA has that the listing has no place for (services and prices, task skills, hours, time zone, capacity, categories until bd.push_categories is on) and the profile photo changed in DELA (setting bd.photo_push is off): decide for each whether the listing shows it, and build it.
- Clearing a box in DELA does not clear it on the listing today. Decide whether it should.
- Changes made in the website's editor are not read back into DELA, except the photo and the first sign-up screen. Read them back, or make DELA the only place to edit.
- A person with both workspaces has one listing; today only the workspace of their website plan updates it.
- One preview that shows exactly what attorneys see on the website and in Talent.
At the end of the step 115 chat Claude asks Stacey whether to start this now or keep it for 2027.

## 2027 launch: Refer and earn (Stacey 2026-12-01: "add the launch of this to 2027. Nobody except the administrator should be able to see this information or have this menu button or be able to use this until we evaluate and launch it on the roadmap in 2027")
Refer and earn (step 103, brief docs/briefs/step-7b-partnero-referrals.md) is built, tested (checks 103 and 103b) and on the site, with the switch referrals at "staff". Today only the owner holds a Lawfecta Team role, so only Stacey sees the menu item "Refer and earn", its page, the Home card, the website dashboard card, the Help Center guide and the admin Referrals page. Every other member sees none of it, and the website card stores nothing about them. Invite links already shared say "This invite link is not active, but you can still join Lawfecta."
- Until the launch: do not give anyone else a Lawfecta Team role without first deciding whether they may see Refer and earn (the "staff" setting lets every Team role in). Do not change the switch.
- 2027 evaluation: reward amounts and the yearly cap (settings referrals.*), the lawyer's review of "The rules" card, whether to add outside affiliates (a Partnero account, the secret PARTNERO_API_KEY, the setting referrals.partnero_sync and Partnero's script on /invite), and spending credit at DELA checkout (credit_use dela_plans).
- 2027 launch: set the switch to "everyone", run the ChatGPT checks again (docs/tests/refer-and-earn-chatgpt-prompt.md, then 103b), and tell members.

## 2027 review: Onboarding (Stacey 2026-12-01: "I am unable to test right now - add to 2027 roadmap to work on this and collect feedback in between from users on bugs, issues etc")
Onboarding ("Get started" for attorneys, freelancers and agencies, with the license, LinkedIn and business checks) is built and live (31d150f and later). The one final ChatGPT test was not run. Until the 2027 review:
- Collect what members report instead of testing: bugs and problems through Userback (the website's feedback button; DELA tells Userback who the member is), the Lawfecta Team's To do page, and support emails. Keep a running list in docs/reviews/onboarding-feedback-2027.md (what happened, which side, the date, Userback link), no member data beyond what is needed to follow up.
- Fix anything that stops a member from finishing sign-up as it comes in (that is not left for 2027). Everything else waits for the review.
- 2027 review: read the collected reports, fix them together, then run the final test docs/tests/final-onboarding-chatgpt-prompt.md (with its notes; refresh the prepared test data first: the open gig, the Clio note "Write the note" in the admin Tech catalog page, the test accounts) and fix what it finds.
- Pilot checks still open for onboarding stay in docs/PILOT_CHECKS.md and are filled in from real use.

## 2027 review: Help Center (Stacey 2026-11-29: "only do the tooltips and anything that is critical - otherwise add it to roadmap for 2027 review")
The member side of the Help Center is built and on the site for the access list (92 guides, Learn more on pages and in the "?" tips). Left for the 2027 review, none built:
- Turn the Help Center on for everyone (admin area, Switches page, "Help Center"), Stacey's call after the pilot.
- Run the first Help Center check (docs/tests/step-99-help-center-chatgpt-prompt.md); it has no report yet.
- See Ask DELA answer a "how do I" question from the guides on Lawfecta's real AI key (PILOT_CHECKS 99-1).
- A test freelancer with no agency, so the refusal of an agency owner's guide can be checked on the site (covered by automated tests today).
- "Learn more" in a tip opened in the first second after a page loads: load the member's guide list earlier, so it shows at once.
- The glossary guide's "Use it to full capacity" could mention "Learn more" in the tips (a wording change in the admin Help Center tab, no release).
- Retake the guide pictures after a release that changes a screen (tools/help_shots.mjs), and reminders when a guide is due for review.
- More "?" tips: about 40 more words from docs/help/EVALUATION.md, each with its guide.
- The help panel's top row on very narrow screens (under about 360 px): "Help" overlaps "Open in Help Center" and "Close" wraps (seen in the tips check, 2026-11-30). Every button works.

## 2027 test and build: direct links open the right workspace (Stacey 2026-12-09: "no need to review and make direct links open the right workspace - i wuld say add to 2027 roadmap for us to test and build")
Seen in Stacey's ChatGPT check of the sidebar meter on 2026-12-09, with the owner account, which has both workspaces: with "Freelancer" chosen, a direct link to an attorney page did not open the attorney workspace. https://www.lawfecta.co/dela?tab=library opened the freelancer workspace with the note "This page is for attorneys" and a button to switch. https://www.lawfecta.co/dela?tab=delegate opened the freelancer Help page. Freelancer Home also went to "Get started" on that account. Until 2027:
- No change and no review. The note and its switch button work, and most members have one workspace.
- 2027, test first: which links (typed links, links in emails and notifications, links in the Help Center and in test prompts), on which accounts (both workspaces, one workspace, agency), and what a member expects to land on.
- 2027, then build: a feature brief with its questions for Stacey, the change behind a switch that starts off, its Help Center note, and one ChatGPT check for both sides.
- Seen again 2026-12-26 in the agent check of step 154 (docs/tests/reports/step-154-license-form-report-2026-12-26.md, note A), with the owner account and "Freelancer" chosen last: https://www.lawfecta.co/dela?tab=talent&side=attorney showed the card "This page is for attorneys" with its switch button, and https://www.lawfecta.co/dela?tab=profile&side=attorney opened the freelancer page "Edit profile" with no card, because both sides have a Profile page. The attorney Profile page also opened on the tab "Profile", not "Firm & verification". Stacey 2026-12-26: not critical, 2027. For the 2027 test: a page both sides have needs the card or the switch too. Until then check files say which button to click.

## 2027: Ask Dela AI, the playbook chat (Stacey 2026-12-13, from her real chat after step 122d: "add to 2027 roadmap")
Seen by Stacey while building the workflow "New consult intake follow-up" at https://www.lawfecta.co/dela?tab=delegate. Nothing here is built. Each item gets a feature brief with its questions for Stacey before it is built.
1. Evaluate a scroll box for the chat. Today every question and answer makes the page longer, so a long chat becomes a long page and the message box, the tools card and "Your playbook so far" move far apart. Evaluate first (the chat in a box of fixed height that scrolls by itself, the message box always in view, the cards at the right staying in place), then decide.
2. The black bar over the message box. Clicking "Correct Dela AI's understanding" under an answer puts "That is not quite right." in the message box and shows a large black tip ("Write what Dela AI got wrong and click Send. This corrects this chat only; it changes no playbook and no instruction.") on top of the box, so the member cannot see what they type. Show that sentence as a small line under the box instead, or let it go away on the first key.
3. A "Start over" or "Clear chat" button. A member who went wrong has no way to begin again in the same place. Decide whether it empties this chat or opens a new one and keeps the old one under "Chats & pages", and ask before anything is lost.
4. "Review delegation tasks". Under Dela AI's answer this button does not feel useful in a playbook chat. Review what it does and who uses it; then remove it from the playbook chat, rename it or give it a clear result.
5. Connect one playbook or workflow to the next. A workflow has "Start and end points" ("Starts when", "Finished when"). The attorney needs a drop-down that lists every playbook, workflow, SOP and policy of the firm, to say "when this one is finished, that one starts" (and the other way round, "this one starts when that one is finished"). From the same place, when the next one does not exist yet, "Create the next workflow" starts a new chat with Dela AI that already knows where the first one ended. In Ask Dela AI the list shows when a workflow is done, so the attorney can pick the next one or create it. The goal is a knowledge base whose documents lead into each other. To decide in the brief: where the link shows (the editor, the Library, the swimlane chart), what happens when a linked document is renamed, retired or deleted, and how a chain of documents is shown.

## 2027 evaluation: one document screen (Stacey 2026-12-17: "parts 1 and 3 - the other can go into 2027 evaluation roadmao")
Seen by Stacey as the test attorney on 2026-12-16 and 2026-12-17: a document with an approved version and a newer draft opened on a page in the older layout, with no "Outline" and no "Ask Dela AI". Her concern: "i am more concerned the old layout isnt ever used to generate sops/checklists etc." The plan had five parts. Parts 1 and 3 are built in step 135 (brief docs/briefs/step-135-current-format-only.md): the picker's `Create "..." as a new draft` saves the current format, and the database refuses to save a new document or a new version in the older format (the lock has its own switch, current_format_lock). The parts below are not built. Each gets a feature brief with its questions for Stacey before it is built.
1. Part 4a, the "Approved version" page in the new screen. Today a document that is approved and has a newer draft opens from the Library's "Ready to use" list on an older stacked page: no "Outline", the buttons "Outline", "Ask Dela AI" and "Save" in the header do nothing there, and "Quality notes" and "Result" show the draft's numbers under the approved version's heading. Evaluate: the approved words in the new screen, read-only, with one line at the top that names the approved version and offers "Open the draft"; the version facts under "Document details"; the exports under "More options". "Ready to use" keeps opening the approved version (Stacey 2026-12-10). This is the largest part and the one members see most.
2. Part 2, one door for creating a document. The older "New playbook" form and the older create path still exist behind the switch document_standard. Evaluate removing them, so the switch is no longer a way back to the older format, and making the lock of step 135 hold with no switch. It means rewriting the older tests that create documents with the switch off. With it: sort the switch current_format_lock into the "Documents and files" section of the admin "Switches" tab (it shows under "Other" today), or remove the switch once the lock holds with no way back. Until then, going back to a version from before step 135 depends on a written note (turn current_format_lock off first); evaluate having the Releases tab do it or refuse (AI review issue 120).
3. Part 4b, remove the other older screens: the first editor, the older-format page with "Move to the current format", and the read-only older version layout. Needs the 8 old test documents from November 4 to 9 gone first (they are in the Libraries "DELA Test Attorney", "Roe Test Agency LLC" and "Guide Test Firm (made up)", which no login Stacey has today can administer; deleting them waits for her words). Until then, an older-format save that is refused shows "That did not work (older_format)."; give it a sentence of its own if any screen can still reach it.
4. Part 5, a check on every build. An automatic test that creates a document every way Dela AI offers (the Library's "New document", Dela AI's chat, the picker, an import, a file, the connector for ChatGPT and Claude, a checklist from a document) and opens a document in every state (draft, approved, approved with a newer draft, an older saved version), and fails if one is saved in the older format or opens outside the new screen. With it, a line in the project rules and in the brief template: "What happens to documents that already exist, and which document pages does this touch?"
5. The squeezed step words (seen 2026-12-16). In edit mode, on a window about 1,230 to 1,580 pixels wide with "Outline" and "Ask Dela AI" both open, a step's buttons sit beside its words and leave them about 197 pixels, so a sentence wraps into many short lines. Evaluate putting the buttons on their own line above the words whenever the document column is narrow, as the page already does on a tablet-size window.

## 2027 evaluation: Dela AI draws the swimlane chart when it drafts an SOP (Stacey 2026-12-21: "Add to the 2027 roadmap for evaluation and consideration to do this")
Seen by Stacey as the test attorney on 2026-12-21: Dela AI drafted the SOP "Website form intake and consultation booking" (INT-08), and its "Swimlane chart" section stayed empty, with "Empty" beside it in the Outline. Today the chart is drawn only when the attorney clicks "✦ Draw it with Dela AI" (2 Dela AI actions, none on the member's own AI key) or "Use my steps" (free) in that section. Her words: "we would need to add it in the Dela chat. An option when they're generating their SOP or their playbook or whatever. A button advising if they want the swim lane Chart automatically generated, and then also have a section in their settings where they could toggle it on and off to always have one generated or to ask every time." Nothing here is built. It gets a feature brief with its questions for Stacey before it is built.
1. In the Dela AI chat. When Dela AI is ready to draft a document that has a swimlane chart, the card with "Generate SOP now" also offers to draw the chart with it, and says what that costs. The same offer comes with "Draft with Dela AI" in the Library.
2. A setting the member chooses once. A section on the member's "Settings" page (https://www.lawfecta.co/dela?tab=ai, where the Dela AI choices already are) with a toggle: always draw the chart when Dela AI drafts a document, or ask each time. It starts on "ask each time".
3. To decide in the brief:
   - How the chart is drawn: by Dela AI (2 Dela AI actions, the setting ai.credits.swimlane_create), or for free from the drafted steps, as "Use my steps" does. Or the member chooses.
   - No action is spent without the member seeing the cost first. With no Dela AI actions left, the draft is still saved and the chart stays empty, with a short note that points to "Use my steps".
   - Which documents: today only SOPs and Workflows have a chart. Policies and the older Playbook type have none, so the offer does not show for them.
   - A chart drawn this way keeps the line "Drawn by Dela AI. Check that the lanes match who really does the work.", and "↶ Undo this" takes it back.
   - When Dela AI changes the steps later (a new draft or a chat change): whether the chart follows, asks first, or stays as it is.
   - Steps that all have one role give a chart with one lane (as on INT-08, where all nine steps are "Outsourced freelancer"): whether to ask for the roles first, or to leave the chart out with a note.
   - Whether the Administrator of a Library can set it for the whole Library.
   - Any new price, or a free automatic drawing, is Stacey's decision and goes in config/decisions.json.
4. When it is built: a switch that starts off, the Help Center article "Draw and change a swimlane chart" revised with the new setting, and one check for the attorney side.

## 2027: Community preferences, Saved and the weekly digest (Stacey 2026-12-23: "preferences, Saved and the weekly digest - add this to 2027 roadmap")
Part of the Community plan (docs/briefs/community-hub-plan.md, mockups in docs/mockups/community). The rest of that plan is built first; these three wait for 2027. Until then the new Community pages leave out the "Preferences" button, the "Saved" menu item, the "Save" button on cards and the "Your weekly digest" card that the mockups show.
1. Community preferences. A page where a member picks the topics they care about and the spaces they follow. Optional: with nothing picked, the member's type (attorney, freelancer, agency) decides what is shown first.
2. Saved. A "Save" button on discussions, articles, resources and events, and a "Saved" page that lists them. A saved item the member may no longer open is not shown.
3. The weekly digest. One email a week by member type and interests: useful recent discussions, questions with no answer yet, articles, resources and coming events; for attorneys also member services and promotions; a program only for a member who bought it. An agency owner gets one email, not two. Nothing from a private space is quoted, only a link. An empty week sends nothing. Its own "unsubscribe", separate from account emails.
4. To decide in the brief: whether the digest starts on or off for existing members, the sender, the day and time, and the length. All email goes through the mail adapter; test emails go to Stacey only until she approves live sending.
5. When it is built: a switch that starts off, a Help Center article, one check for each side.
Hand-off for the public roadmap: docs/handoff/roadmap-2027-community-preferences-saved-digest.md.

## 2027: Partners and Collab Partners in Community (Stacey 2026-12-23: "Partners / Colab Partners sections should be on 2027 roadmap (but we should have architecture in this build ready and available to easily launch it when we do)")
Part of the Community plan (docs/briefs/community-hub-plan.md, "Partners"). The partner sections wait for 2027. The Community build before it keeps the groundwork in place, so the launch is a switch, one admin page and a posting form.
1. What it is. Partners and affiliates post promotions, services, articles, lead magnets and the like in their own tabs in Community. Two areas that never mix: one attorneys see, called "Partners"; one freelancers and agencies see, called "Collab Partners" or "Partners" (Stacey decides at launch; the name is a setting for each side).
2. Separate from members' own posts. Partner posts never show in "Member Services", "Member Promotions" or "Articles".
3. Plans. One admin page lists the partner membership plans; each is ticked for attorneys, for freelancers and agencies, or for both. Which tabs show is a setting for each side.
4. Kept ready by the Community build: every resource, article and promotion records who published it (Lawfecta, member, partner) and who it is for; "Lead magnet" is in the format list; the partner tabs sit behind a switch that starts off.
5. To decide in the brief: whether a partner is its own kind of website member with its own plans (Claude's assumption) or an existing member with an added plan; whether partner posts are reviewed by the Lawfecta Team before they show; what a partner pays.
6. When it is built: a switch that starts off, a Help Center article for each side and for partners, one check for each side.
Hand-off for the public roadmap: docs/handoff/roadmap-2027-community-partners.md.

## 2027: Member Vault private to logged-in members (Stacey 2026-12-24: "the vault issue isnt a big deal, but lets add to 2027 roadmap to ensure it is proviate to only logged in users")
Part of the Community plan (docs/briefs/community-hub-plan.md, "Member Vault"). Found by AI review 149.
1. Today. Each vault is a library on an outside service, shown inside Dela AI in a frame. Dela AI decides who sees the vault inside Dela AI (attorneys theirs, freelancers and agencies theirs). The library itself opens for anyone who has its address, and a member can read that address in the browser.
2. The goal. Only a member who is logged in to Lawfecta can open a vault, and only the vault of their own side. An address passed on to someone else shows nothing.
3. How, to decide in the brief: (a) the vault moves into Lawfecta's own website plugin, added by shortcode, as already planned, so the website's own login guards it (Claude's recommendation); or (b) the files move into Dela AI's Resources, which already checks the member on every open; or (c) the outside service gains a way to limit a library to visitors from www.lawfecta.co.
4. Until then: nothing that must stay members-only goes in a vault, and no vault address is written in the code repository, which is public.
5. When it is built: a switch that starts off, the Help Center article "Member Vault" revised, one check for each side, and new library addresses if the old ones were shared.
Hand-off for the public roadmap: docs/handoff/roadmap-2027-member-vault-private.md.

## 2027 evaluation: the profile quality score, where "Strong" starts and stricter Experience scoring (Stacey 2026-12-25: "Add to 2027 roadmap to reevaluate: move Strong to 90 and build the stricter Experience scoring")
Where it stands: the profile audit (step 149) is open to every freelancer as release record 80. The score sits behind its own switch, profile_audit_score, which is on for the Lawfecta Team only; members see levels and help, no number. Two score trials on made-up sample profiles ran on 2026-12-24 and 2026-12-25 (docs/tests/reports/step-149-score-trial-2026-12-24.md). They showed the order is right (thin 20 to 26, middling 39 to 60, decent 74 to 76, clear 97 to 100) and found the two points below. Nothing here is built. Reevaluate both in 2027 before the score opens to members.
1. Move the start of "Strong" from 85 to 90. Why: in the second trial every profile that used its drafts landed at 89 to 94, so "Strong" at 85 is reached in one sitting. The bands are the setting profile_audit.bands (today: below 40 "Getting started", 40 to 64 "Taking shape", 65 to 84 "Clear", 85 and up "Strong"). It is a business number, so it changes on Stacey's word, in settings, with the help article "Get a profile audit from Dela AI" checked for any band it names.
2. Stricter Experience scoring. Why: a sample whose whole Experience was "Five years of bookkeeping." scored 83 to 93, because its clear Summary earned the Experience lines that the rubric credits "wherever they appear". Evaluate: an Experience box with one short line cannot score above "Vague" on the Experience lines; what counts as "short" is a setting; the lines credited from the Summary are capped at "Useful". Experience is 40 of the 100 points.
3. To do with it:
   - A third trial with the same samples (tools/profile_audit_trial/samples.json and samples2.json) to compare before and after, with the trial tool of step 149b.
   - Look again at how far a first audit of a middling profile moves between runs (up to 10 points in the second trial, enough to cross a band). Members do not see it move, because a line is judged again only when its box changed.
   - The client information reminder stops a profile whose own work is health related (a medical records summarizer in the second trial). Check it against real members (pilot check 149-3).
   - Then Stacey decides whether profile_audit_score opens to members.

## 2027: Community and Courses & Products, the non-critical follow-ups (Stacey 2026-12-25: "onlt build critical things otherwise add to 2027 roadmap")
Left open by AI reviews 149, 150 and 154 and by the agent reports. None stops a member from using Community. Each fix ships with its test.
1. Courses & Products, behaviour: an open product closes when the member leaves Community by the left menu; a second click on "View details" does not add a second Back step; "Try again" on a failed one-product read; the last list is kept when the website briefly answers "not found"; ordinary posts are still read when the groups list answers an error.
2. Courses & Products, tests only: a group product (long number) on the one-product read and "You have this" with the group's own product id; a test that fails without the date fix; a closed workspace on dela_products_one; migration 0848 leaves an edited field list alone; the finance role and audit row on the admin "Products" read; more than one page of products.
3. Help articles and pictures: "up to an hour" reworded from the setting; community-hub.md row of links; community-vault.md steps 1, 4 and 5 and picture 2; the older community.md; the Courses & Products pictures retaken with real products.
4. Community, smaller items: a browser test that clicks the "Events" link in the row and a check that one menu closes when another opens (AI review 157); the picture community-market/1.png retaken; the label count sent to members covers every space; a closed discussion in the label count; reworded messages; steadier gen-bg-test.js.
5. A product page template on the website without the site header and footer, so the page inside Dela AI shows the product only.
Built sooner only if Stacey or a member reports that one of these blocks real use.

## 2027: the link to the state bar profile, two small follow-ups (Stacey 2026-12-26: "are any of these 3 critical ? if not, add to 2027 roadmp")
From AI review 163 of step 154b (release record 92). None is critical: no money, no access and no member's data is at risk, and nothing is broken on the site. The third of the three, links that name a workspace, is in the section "2027 test and build: direct links open the right workspace" above.
- Say that link changes are kept. Since step 154b the license history keeps each state bar link an attorney saves, with the link it replaced, and history is never erased. Only the Lawfecta Team sees it. 2027: one line under the box "Link to your state bar profile (optional)" and in the help article "Verify your bar license" saying that changes to the link are kept in the Lawfecta Team's record. The change log entry for step 154b already says so. Not chosen: cutting the link at "?", which loses the part that names the attorney on some state bar websites.
- The sensitive data notice under the link box. Open question for Stacey, not decided: the box takes only the address of a web page (anything else is refused, and so is a link with a name and password in it), and a state bar page is public, so Claude suggests no notice. 2027: Stacey's yes or no, then the brief (docs/briefs/step-154-license-form-and-bar-link.md) records her words.
- Small test work with it: the browser check of the red refusal should compare with the hint color; one test for a member whose attorney side is closed; the LinkedIn "Firm" checks on the newer profile layout.

Still open from this table: Step 8, launch readiness, and the 7b Part 2 items that are now in the Refer and earn entry (spending credit at checkout, outside affiliates).
