# Feature brief: DELA chooses the area, source files by area, one search

Step: 109b   Spec references: docs/reviews/library-2026-12-08/handoff.txt (sections "Authoring and AI categorization", "Source file use cases", "Conditional source picker", "One Library search"), plan docs/briefs/step-109-library-plan.md (approved by Stacey 2026-12-08)
Status: questions answered (acceleration mode), approved to build

## Who
Attorneys and agencies that hire, on every plan, with an editor's place or higher in the Library. Readers use the search.

## What
When a member starts a playbook, DELA suggests the area and the member can change it. Under the area, the member can add up to three source files from that area for DELA to draft from. The playbook shows which files were used. The search box also finds words inside files and playbooks.

## Where
The Library (/dela?tab=library): the "New playbook" page and the three ways to start, "Create a draft from this chat" in Ask DELA, the playbook page ("Area" box with the words "Suggested by DELA", and a "Sources" card), a file's page (button "Use in a draft"), and the search box.

## When
At the moment a draft is created or imported. The files are checked again on the server at the moment DELA drafts.

## Why
Stacey's handoff: a draft should land in the right place without work, and DELA should draft from the firm's own forms and guides, with a record of what it used.

## How it could go wrong
- DELA's answer arrives after the member chose an area. The member's choice stays (the server refuses the late suggestion).
- DELA is unsure. The draft is saved without an area and shows under "Needs an area"; the member picks one.
- DELA is unavailable or the member has no DELA actions left. The draft is still created; the area box asks the member to choose. No silent use of Lawfecta's key.
- A file is trashed, held, or loses its area between choosing and drafting. The server leaves it out, says which one, and the rest of the draft goes on.
- The member changes the area after picking files. Files from the old area are marked and left out of the request; "Restore previous area" brings them back in the same session.
- A member asks for files of another firm or an area the firm has not turned on. Refused on the server.
- A file with client information. The existing screening and the sensitive data notice apply unchanged; a held file is never offered.
- More than three files in a direct request. Refused.
- Search by a reader. Results, counts and snippets come only from records that reader may open.
- A double click on "Draft it with DELA". One draft (the existing request id).

## Help article
"Draft from your firm's files" (attorney, every plan, switch library_sources, screen library). The article "Find your way around the Library" gains the lines about search inside files and "Suggested by DELA".

## Settings and switches it uses
Switch library_sources (created off; needs library_areas). Settings library.source_suggestions (3), library.source_max (3), library.source_page (10), library.search_max (50), ai.credits.area (DELA actions for one area suggestion; 0, because it rides on a draft the member already pays for). All in config/decisions.json.

## Questions to make it better
1. Does the area suggestion cost the member a DELA action? Answer: no. It runs with the draft the member already started.
2. One switch or two? Answer: a second switch, library_sources, so the first release can be judged alone.
3. What makes a file usable as a source? Answer: it belongs to the firm, the member may open it, it is in the chosen area, it finished its checks ("ready"), and DELA could read its text. A recording counts when its written steps are ready.
4. How are suggestions ordered? Answer: by how many words of the title and description match the file name, then Word and PDF guides before other kinds, then newest, then name.
5. What does the playbook show? Answer: a "Sources" card with each file used, when, and the area at that time. A file that is gone since shows its name and "no longer available".
6. Where does the unsure question go? Answer: one line under the Area box: "DELA is not sure where this belongs: <A> or <B>?" with a button for each and the full list.
7. Does search cover drafts? Answer: for readers, approved playbooks only. Editors can tick "Include drafts and archived".
8. Does search use AI? Answer: no. Plain word matching in the database, with a short snippet.

## Success looks like
- A clear task such as opening a visa matter lands in "Matter management" with "Suggested by DELA"; the member moves it and the choice stays.
- An unclear task saves under "Needs an area".
- Under "Matter management" the picker offers the matter files; switching to "Billing" offers the billing files and leaves the earlier picks out.
- A held, trashed or other firm's file is never offered and is refused in a direct request.
- "Use in a draft" on a file opens a new draft with the area and the file already chosen.
- The playbook's "Sources" card lists the file that was used.
- Searching a word that appears only inside a file finds that file under "Files".
