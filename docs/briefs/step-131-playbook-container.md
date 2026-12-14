# Feature brief: the playbook holds the whole process, and checklists that always come along

Step: 131   Spec references: step 109c (checklists, docs/briefs/step-109c-library-checklists.md), step 127 (Library headings, docs/briefs/step-127-library-headings.md), Stacey 2026-12-14 in the chat "Playbooks, SOPs, workflows, and checklists"
Status: questions answered by Stacey (2026-12-14) and by Claude (acceleration mode), building

## Who
- Attorneys and their firm's Library editors, approvers and administrators, on every attorney plan (att_free, att_plus, att_pro, att_business), and agencies that hire (switch agency_hiring). Readers (viewers, commenters) see playbooks and their documents, never the editing controls.
- Freelancers: they see the checklist and milestones on a job they were hired for, as today. They never see a firm's playbooks.
- The Lawfecta Team first: switch playbook_container on "staff" at release.

## What
Stacey 2026-12-14: "the playbook should be the master that contains the workflows, that contains the SOPs, that contains the policies and checklists". And: when an attorney hires a freelancer the milestones should come from the checklist, and the attorney should be able to say "anytime that workflow or SOP is used, use that checklist too".

1. **A playbook is a container.** Step 127's Library heading becomes the "Playbook": a title, a short description ("What this playbook covers"), an owner role, an area, and its documents in order (Policies, Workflows, SOPs, Checklists). With the switch on, one document may sit in several playbooks; each playbook keeps its own order.
2. **"How we handle it"**: an optional section on the playbook with five boxes: Guiding principles, Hard limits, Escalation, Scripts and templates, Examples. Guidance for judgment calls across the whole process.
3. **The judgment "Playbook" document type is no longer offered for new documents.** Existing ones keep working, unchanged. Their page shows "Move into a playbook": pick a playbook (or create one), the text is added to that playbook's "How we handle it" (appended, never overwriting), and then the page asks on the page "Archive the old document?" with "Archive it" or "Keep it".
4. **Checklists on Workflows too.** The "Linked checklist" card shows on Workflows as well as SOPs.
5. **"Always use this checklist"**: a tick box on the "Linked checklist" card (SOP and Workflow). When ticked and the document is approved with it:
   - A gig drafted from that document gets the checklist attached by itself. Items marked "Attorney only" start on "Stays with the firm"; all others on "Freelancer does this".
   - Dela AI groups the freelancer's items into milestones in the same draft, as part of the gig draft call (one charge, the gig draft's, on Lawfecta's AI; none on the member's own key; never a silent fallback to Lawfecta's key). If that grouping fails, the checklist is still attached and the card offers "Suggest milestones from the checklist" as today.
   - The card says why: "Attached because "<document>" always uses "<checklist>"." The attorney can change any item, any milestone, or click "Remove checklist", which now asks on the page ("Remove it" / "Keep it"), never a browser pop-up.
   - A Team work assignment made from that document starts its checklist run by itself.
   - At signing the agreed checklist and its milestones are saved with the job, as today (step 109c).
6. Without the tick, everything works as today (the button "Use the checklist linked to this playbook" on the gig draft).

## Where
- Library, https://www.lawfecta.co/dela?tab=library: Playbooks tab (playbooks as containers, "Not in a playbook" at the bottom), a new "Documents" tab (every document, the list as it is today), Files tab. Buttons "New playbook" (makes a container) and "New document" (the existing chooser, without the judgment type).
- A playbook's own page: ?tab=library&playbook=<heading id>: title, "What this playbook covers", owner, area, "Documents, in order" (drag or "Move to"), "+ Add a document", "How we handle it".
- A document's page: the line under the title shows "Step N of M in <playbook>" for the playbook it was opened from (or the first), and "Also in: <other playbooks>". "Linked checklist" card on SOPs and Workflows with "Always use this checklist".
- The gig draft: card "Checklist for this gig".
- Admin area, Switches: playbook_container. Help Center: new article "What a playbook holds" and revised articles (below).

## When
- Any time an editor organizes the Library or edits a document.
- "Always use this checklist" takes effect with the document's next approved version (the link is pinned to versions, as in step 109c). Gigs and assignments already made keep what they were made with.
- Ends when the tick is cleared, the link is removed, or the switch is turned off (then everything behaves as before; saved playbooks, guidance and ticks stay stored).

## Why
- Members: a process reads as one thing in order; new staff and freelancers start at the right document; the checklist is never forgotten; milestones are ready without extra clicks, so posting a gig is faster.
- Lawfecta: faster gig posting and complete checklists mean more engagements and fewer disputes about scope.

## How it could go wrong
- Two editors change the same playbook at once: each change carries the playbook's last saved time; the second gets "Someone changed this playbook a moment ago" and the saved state.
- Double click on "Create playbook", "Move into a playbook" or a gig draft: request ids make each one action; the guidance is appended once.
- A document from another firm, a deleted document, the same document twice in one playbook: refused.
- A reader, or someone from another firm, calling the API: refused (not_allowed / not_found); the role is checked again at the moment of each change.
- A checklist that is not approved, archived or from another firm cannot be linked or ticked "always".
- "Always use" on a document type other than SOP or Workflow: refused (bad_type).
- The AI grouping fails or runs out of actions: the checklist stays attached, no milestones are invented, the card says what happened.
- Sensitive data typed into "How we handle it": the same sensitive-data check as documents; SSNs and ID numbers refused or removed exactly as document text is.
- Freelancers before hiring see only the checklist title and item count (unchanged from 109c). "How we handle it" is never shown to freelancers.
- Switch off: the Library, document pages and gig drafts look and behave exactly as before; step 127's rule of one heading per document applies again for new changes (existing multi-memberships stay stored but the page shows the first).
- Old judgment documents linked in gigs or Team work keep working.
- No browser OK/Cancel pop-ups anywhere in this step.

## API contract (fixed before building; screens and server build to this)
All routes need the switch playbook_container for the new parts and keep their old answers when it is off.
- GET /library: each heading gains guidance {principles, hard_limits, escalation, scripts, examples} (strings), owner_role, description, updated_at; heading items may repeat a playbook across headings. A top-level "container": true when the switch is on for the person.
- POST /library/headings (save): accepts guidance (object, each field at most the setting library.guidance_max_chars) and owner_role (at most 60). Same expected/updated_at concurrency as step 127.
- POST /library/headings/items: with the switch on, adding a playbook to a heading no longer takes it out of another heading.
- POST /library/headings/guidance-from {heading_id, playbook_id, request_id}: copies a judgment document's sections into the heading's guidance (situations and principles to principles, preferred and fallbacks to principles under a "Preferred approach" and "Acceptable fallbacks" line, hard_limits, escalation, scripts, examples), appended; answers {ok, heading}. Idempotent on request_id.
- POST /playbooks/create (and the draft routes that create documents): with the switch on, doc_type 'playbook' is refused with reason type_retired.
- GET /checklists/link?sop_id=: works for doc_type 'sop' and 'workflow'; answer gains always_use (boolean).
- POST /checklists/link {sop_id, action: 'always', on: true|false}: sets always_use on the document's current link (editors only; refused when no link: no_link).
- Gig draft from a document (existing draft path in app.ts, lib/gigs/model.ts): when the pinned link has always_use, the draft answer includes the attached checklist with auto_attached: true, reason {document_title, checklist_title}, and milestones grouped from the freelancer's items when the AI call succeeded (milestones_from_checklist: true), or milestones_error with a plain reason.
- GET gig checklist json (dela_ck_gig_json): adds auto_attached and reason.
- Team work assign from a document whose pinned link has always_use: the run starts at once (kind 'assignment', occurrence key the assignment), and the assign answer carries run_id.

## Help article
- New: "What a playbook holds" (docs/help/articles/attorney/what-a-playbook-holds.md), audience attorney, every plan, switch playbook_container, screen library.
- Revised (shown with the switch on): the Library guide, "Which document type should I use", "Group playbooks under a heading" (step 127), the checklist articles of step 109c (write and link, add to a gig).
- Help wave 63, migration 0471.

## Settings and switches it uses
- Switch playbook_container (migration 0470, config/decisions.json), created off, set to "staff" at release.
- Setting library.guidance_max_chars = 4000 (open, proposed by Claude).
- Existing: library.heading_max_steps (50), library.checklist_max_items, ai.credits for the gig draft.
- Migrations 0470 to 0479 reserved for this step; help wave 63.

## Questions to make it better
Stacey answered 1 to 4 on 2026-12-14. Claude answered 5 to 10 in acceleration mode; Stacey can ask for a change.
1. Always-used checklist: attached by itself, removable on one gig. (Stacey: "Auto-attach, removable".)
2. The step 127 heading becomes the Playbook container. (Stacey: yes.)
3. The judgment Playbook type: Stacey asked whether "Decision points and escalation" already covers it. Answer: for a fork inside one task, yes. Guidance for a whole situation moves into the playbook's "How we handle it"; the type is no longer offered for new documents.
4. One document in several playbooks: yes. (Stacey.)
5. Does a playbook need approval? No. It is an arrangement; each document keeps its own approval.
6. Who changes a playbook and its guidance? Editors, approvers and the Library administrator; readers see it.
7. Do freelancers see a playbook? No. A gig carries only its own document and checklist.
8. When does "always use" take effect? With the document's next approved version, so work already made keeps what it was made with.
9. Milestones when the AI fails: the checklist stays attached, no milestones invented; the card offers the existing "Suggest milestones" button.
10. Old judgment documents: kept, never moved by the system; "Move into a playbook" is the attorney's choice.

## Success looks like
- Owner makes the playbook "New client intake" with a Policy, a Workflow, two SOPs and a checklist, in order; the same SOP added to a second playbook shows in both.
- "How we handle it" saves and shows after a reload; a reader sees it without editing controls.
- "New document" shows Policy, Workflow, SOP, Checklist only; an old judgment document shows "Move into a playbook", the text lands in the playbook, and "Archive it" archives the old one.
- A Workflow shows the "Linked checklist" card.
- "Always use this checklist" on an approved SOP; a gig drafted from it has the checklist attached and milestones grouped, with the reason line; "Remove checklist" asks on the page.
- A Team work assignment from that SOP starts its run.
- Switch off: everything as before.
