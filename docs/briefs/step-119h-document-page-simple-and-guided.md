# Feature brief: step 119h, the document page made simple and guided (phone layout, a clearer page, roles and structure, the guiding chat, "Delegate" to a Flex Gig)

Step: 119h   Spec references: Stacey's pictures and notes of 2026-12-12 on the released document page (version d1218f4b); docs/briefs/step-119f-simple-document-page.md, step-119g-document-page-fixes.md, step-121-independent-reviewer.md, step-109c-library-checklists.md
Status: approved to build (Stacey approved the plan on 2026-12-12 and said "I am done"). Acceleration mode: Claude answered the open questions below, and Stacey can change any of them.

## Who
- Attorneys and firm staff who open a document in the Library, on every attorney plan. The person to design for is a first-time user on a phone.
- Firms with a team (attorney Business plan with team members) for the "People in your firm" picker in section AA.
- Freelancers only as readers: their read-only copy of a document, and the gig they are hired on. They never see the "Delegate" tab.
- On for stacey@lawfecta.com only ("Owner only") in every release of this step. Members see no change until Stacey opens it.

## What
Stacey opened the released page on a phone and wrote: "mobile version is an absolute mess". She then sent pictures and notes on the rest of the page. The plan answers each one, in sections A to AA and the guiding chat, built in five releases.

### Release 1: fix what is broken, and the phone
- A. The layout follows the screen, always. The page watches its own width and redraws when it crosses 1000px or 640px. Three sizes: wide, tablet, phone. Typed text is kept.
- B. Phone: the document comes first. A header of two short rows, one "Save" (or "Edit") button, nothing wider than the screen, a formatting bar that scrolls inside itself.
- C. Phone: "Outline" and "Ask Dela AI" are full-screen sheets, opened from a bar fixed at the bottom of the screen, each with "Close" at the top right.
- D. Off this page at every width: the plan-limit banner and the "Support" side tab. Both come back on every other page.
- E. Tablet (640 to 999px): today's narrow layout, with no sideways scroll.
- F. "Outline" and "Ask Dela AI" are on until the person turns them off. The choice is remembered per person on that browser.
- K (the jump) and Q. A click on a "Who does what" cell, "Details" on a step and every other small action keeps the page where it is. Stacey: "it should just dropdown not scroll".
- M. The score never disappears. Stacey: "i didnt save anything and it removed my score?". The last score stays on the card, with one small line that says why it may be out of date.
- O. Clicking a heading in the outline never breaks the page. Stacey: "I clicked related links on the outline and this is what it did".

### Release 2: a clearer page
- G. The "Review" tab becomes "AI review", in this order: "Result", "What to fix", "Review settings", "About this review". "No suggestions waiting" goes away. Stacey: "it says no suggestions waiting, but there's literally suggestions there".
- H. The chat box sits near the top of an empty chat, with starter buttons under it.
- I. Every finding has one main button, "Work on this with Dela AI". One button at the top, "Work through these with Dela AI", starts with the first blocking finding.
- J. The "Checklist" tab says what to do: one line that answers "can I approve?", "Fix before approval", "Suggestions (optional)", and "Next step" with a line under each button.
- N. The stage line shows how to move forward. Stacey: "it's not clear how a user moves through this workflow". Numbered steps, one line of guidance with the button that does the next thing, and a box on each step. Its Help Center article: "How a document moves from draft to delegated: Build, Review, Approve, Delegate".
- U. The score card can be folded to one thin line. Stacey: "they should be able to minimize Can someone new follow this?".
- S. A step's buttons are one toolbar in one style. Stacey: "it just kind of feels like an afterthought".
- V. "Decision points and escalation" is laid out as cards, with "The attorney decides this" inside its own card. Stacey: "hard to read".
- K (the words). The "RACI" card becomes "Who does what", with a key of four short lines and a dropdown in each cell. What is saved is unchanged.
- L. The "Type" picker explains each choice, with its Help Center article (built with this brief, see "Section L as built").

### Release 3: roles and structure
- R. Attorneys can add any role, from every "Role" dropdown. Stacey: "there are way more roles in a law firm than just supervising attorney and paralegal".
- Y. "Roles" is the master list: one pill per role, and a picker built from Lawfecta's member categories (two levels, job titles, no software names).
- AA. "Reviewed by" is a dropdown, and a firm with several users can pick a person. The name stays inside the firm.
- W. "Timing" becomes time rules a person can calendar, with no fixed date. Stacey: "this is difficult to follow... adding a date is not helpful because this playbook is evergreen".
- X. "Related links" becomes "Related documents and links", with a search of the firm's own Library. Stacey: "they have to find the link to the SOP and playbook and enter it manually".
- Z. "Trigger" can hold several triggers, and a trigger can be another document or one step of it.
- One list of roles everywhere. Stacey: "Escalate to (role) should show the same roles that populate in steps".

### Release 4: the guiding chat
- T. Chat with Dela AI about one step or one section. Stacey: "there's no purpose in having the chat if they're unable to chat with specific sections". A "Work on this with Dela AI" button on every part, a chip that names what the chat is about, a draft card with "Add to playbook" and "Change it", and "Undo".
- The guiding chat: it remembers the conversation, asks which section to work on with section buttons, asks one short question at a time, offers "Skip the questions", and can add a section the document does not have.
- Typing by hand always stays. Nothing requires the chat.

### Release 5: "Delegate" tab to a Flex Gig
- P. A fourth tab in the "Ask Dela AI" card: "Chat", "AI review", "Checklist", "Delegate". The header button becomes "Post a Flex Gig".
- The tab asks what to hand off: "The whole document" or "Only part of it", by step or by role. Steps the attorney must decide stay with the attorney.
- "Continue to the Flex Gig draft" opens the gig draft with the chosen steps, the description, the role, the skills and suggested milestone titles filled in. Nothing is posted. Prices come from the proposal and the agreement, as today.
- It uses the roles and categories from release 3.

Where two sections disagree, the later one wins: N replaces "stage line not shown on a phone" in B; P renames the header button "Delegate" to "Post a Flex Gig"; Y replaces R's suggestion list; the pane's tab is "AI review" everywhere.

### Section L as built (in this commit)
- An "i" beside the heading "Type", with a tooltip that says what the type decides and names the four types.
- One line under the picker that changes with the chosen option. The wording comes from the sections each type really has (SECTIONS in supabase/functions/api/lib/documents/model.ts):
  - SOP: "Step-by-step instructions for one task, with who does each step, a quality check and what done looks like. Use it for work you hand to someone."
  - Workflow: "The stages of a process that passes between several people, start to finish, with the handoffs, a target time for each stage and KPIs."
  - Playbook: "How your firm handles a situation that needs judgment: guiding principles, the preferred approach, fallbacks, hard limits and examples. It has no fixed steps."
  - Policy: "A rule everyone follows: who it applies to, what must and must not happen, and who approves an exception."
- Two changes from the plan's starting wording, both to match what the product does:
  - Policy: the plan said "what happens if it is not followed". A Policy has no such section. It has "The rules" and "Exceptions and who approves them", so the line says that.
  - Checklists: the plan said a checklist "is made from an SOP's steps". In the product a checklist is its own document in the Library, written by hand and linked to an SOP in the SOP's "Linked checklist" card. The line reads: "Looking for a checklist? A checklist is its own document in the Library, linked to an SOP. Open the SOP, go to the "Linked checklist" card and click "Link checklist" or "Create a checklist"." It shows only with the switch library_checklists on.
- A link "Which type should I use?" opens the Help Center article in a new tab. It shows only when the Help Center is on.
- Before "Change type" runs, a line under the picker says what happens. Example, from an SOP to a Policy: "If you change this to Policy: Dela AI moves what you wrote into the sections of a Policy and saves it as a new version. Kept as sections: Purpose, Scope, Related links. Set aside, because a Policy has no such section: Trigger, Roles, Before you start, Steps, Decision points and escalation, Timing, Quality check, Done when. The version you have now stays under "Versions"."
- What "Change type" does is unchanged.

## Where
- The Library (https://www.lawfecta.co/dela?tab=library), an open document, with the switch editor_workspace on.
- Section L: "More" at the top right of the document, then "Details", then the "Type" card at the bottom of the "Details" panel. The same line shows in the older screen's notice "Dela AI moved this to the document standard as ...".
- Release 5 also touches the gig draft in Projects (https://www.lawfecta.co/dela?tab=projects).
- Help Center (https://www.lawfecta.co/dela?tab=help): the two articles named under "Help article".

## When
- Every time a document is opened, typed in, or the screen changes size.
- The type line changes each time another option is chosen in the dropdown. The warning line shows only while the chosen type differs from the document's own.
- Each release goes out when its local tests, the GitHub "Tests" run on the exact commit and the AI review have passed.

## Why
- A first-time attorney should be able to finish a document on any screen without being told how the page works.
- The chat is the easy way to build a document. It has to be able to work on one step or one section, and end in a change the person can see and undo.
- A finished, approved document should lead straight to work handed off: to the team or to a Flex Gig. That is what brings engagements and repeat hiring to Lawfecta.
- The right document type matters for that: only SOPs and Workflows can become a Flex Gig.

## How it could go wrong
- A redraw on a width change loses typed text. The working copy is kept (dpKeep) and checked in the browser tests.
- A phone sheet hides "Send" behind the keyboard. The sheet follows the visible part of the screen.
- A remembered "outline open as a drawer" on a wide screen moves the document into the wrong column (what Stacey saw). The memory is cleared when the page goes back to wide, and the columns are placed by name.
- The score looks current when it is from an older version. The card says which version it is from and that the document changed.
- A person takes the AI score for a person's review. The pane's tab is "AI review"; "Review" on the stage line always means a person reading it.
- A role removed while steps use it leaves a step with no one. The page asks who takes those steps first.
- A picked person's name leaves the firm. The freelancer's copy, the gig draft, exports and the AI review get the role only.
- Dela AI invents a legal deadline. A time rule it proposes is marked "Dela AI's suggestion. Confirm it." until a person confirms it.
- A link to another document gives a freelancer access. A link never grants access by itself; the existing sharing rules decide.
- A trigger from another document starts work by itself. It is a pointer only; nothing starts and nobody is assigned.
- "Add to playbook" changes more than the chosen part. A focused chat changes only that part, checked by a server test, with "Undo".
- A gig draft carries steps the attorney must decide. Those steps cannot be ticked and show "Stays with the attorney".
- A fee or a limit typed into code. Budget floor, fees, plan limits and the question limits are read from settings and plans.
- Section L: a person changes the type and loses a section. The warning names the sections that are set aside before the click, and the earlier version stays under "Versions" with "Restore". A person who clicks "Change type" without choosing another type changes nothing.
- Section L: the type lines drift from the sections. tests/pw/doc-type-test.js reads the server's own list and compares.
- Section L: the checklist line names a card that is not on the account. The line shows only with library_checklists on.
- Two people change the type at once: the server saves against the version it read, as today.
- The project passes the file host's 50 MB limit. No picture is added to the project; pictures go to Stacey as files.

## Help article
- Built with section L (Stacey asked for it, so it is not on hold): "Which document type should I use: SOP, workflow, playbook or policy?" at docs/help/articles/attorney/which-document-type.md. Audience: attorney. Plans: all. Switch: editor_workspace. Screen: library. Seeded by supabase/migrations/0334_help_document_types.sql.
- With section N in release 2 (also asked for by Stacey): "How a document moves from draft to delegated: Build, Review, Approve, Delegate".
- Every other Help Center change, the change log entries and the hand-off documents stay on hold until Stacey says (2026-12-12).
- Annotated screenshots for the new article are owed: no picture may be added to the project while it is at the file host's limit.

## Settings and switches it uses
- Switches: editor_workspace (the page), document_editor_v2, independent_review, independent_review_score, library_areas, library_checklists (the checklist line in section L), help_center (the link in section L), flex_gigs, team_assignments, talent_search, gig_categories.
- Settings already in use: the limit of 20 roles per document, the plan's saved documents and open gigs, the Dela AI action cost of a document change (ai.credits.playbook), the budget floor and fees for gigs.
- New settings, each off or empty until Stacey approves it: the member category list for the role picker (only if Dela AI does not already hold it), the choices for "Check this rule again every", and the free question limits of the guiding chat (these still wait for Stacey's word).
- No new number in section L.

## Questions to make it better
Answered by Claude from the plan's "Decisions I made" (acceleration mode). Stacey can change any of them.
1. What is built first? Claude's choice: fixes and the phone first, the guiding chat fourth. The chat is the biggest build and needs the roles and the clean page under it.
2. Where do things go on a phone? Claude's choice: "Post a Flex Gig" sits in "More", there is no "Full screen", and the stage line shows as "Step 1 of 4: Build".
3. Is the bottom bar with "Outline" and "Ask Dela AI" on every screen? Claude's choice: phone only.
4. What are stage 2 and the pane's tab called? Claude's choice: stage 2 stays "Review" and the pane's tab becomes "AI review".
5. What do role pills and the picker show? Claude's choice: pills show job titles ("Paralegal"); the picker shows two levels of the member categories and no software names.
6. Does a trigger from another document start work? Claude's choice: no. It is a pointer; nothing starts or is assigned by itself.
7. Who sees a picked person's name? Claude's choice: the firm only. Anything that leaves the firm shows the role.
8. What replaces "Verify by" with a date? Claude's choice: "Check this rule again every 6 months / 12 months / No reminder".
9. Section L: should the lines follow the plan's starting wording or the sections each type really has? Claude's choice: the real sections, so the Policy line and the checklist line differ from the plan (see "Section L as built").

Still open for Stacey:
1. Should stage 2 on the stage line be called "Team review", to make clear it is a person, with the AI tab called "AI review"?

Also waiting for Stacey's yes before they ship: the list of job titles for the 11 top-level member categories and their sub-levels (section Y), and the numbers for free questions in the guiding chat (section T).

## Success looks like
Each release: the existing 256 browser checks, the database tests and the server tests still pass, with the new checks listed in the plan under "How I check it". Pictures of the page in light and dark, wide and phone, go to Stacey as files.

Section L (tests/pw/doc-type-test.js, run by hand, not yet in the GitHub workflow), as the owner on an SOP:
- "More", "Details", the "Type" card: an "i" beside "Type" with its tooltip, and the SOP line under the dropdown.
- Choosing Workflow, Playbook and Policy changes the line each time, and the warning names the kept and set-aside sections from the server's own list.
- The checklist line names "Linked checklist", "Link checklist" and "Create a checklist", and the SOP's page has that card.
- "Which type should I use?" points at the article and opens a new tab.
- "Change type" still makes the document a Policy as a new version; "Versions" in "More" still holds the SOP, and "Restore" brings it back.
- With library_checklists, help_center and flex_gigs off, the checklist line, the link and the Flex Gig words are gone. With editor_workspace off, the article is not offered.

The ChatGPT test prompt for release 2 covers section L with the owner login (stacey@lawfecta.com), in one group, on a document made for the test.
