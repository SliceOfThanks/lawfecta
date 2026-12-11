# Feature brief: twelve Library areas, all on from the start

Step: 113   Spec references: docs/briefs/step-109-library-plan.md, step-109a-library-areas.md, step-109b-library-ai-area-sources.md
Status: questions answered by Claude (acceleration mode), built

## Who
Attorneys and their teams on every plan, and agencies that keep a Library. Library administrators choose which areas their firm uses.

## What
Stacey 2026-12-10: "make all 12 areas available by default in the DELA Library's Area dropdown. The four areas we discussed as optional should also be available from day one." The same list is used when DELA suggests an area for a new SOP or checklist, the attorney can change the suggestion, and the suggested source files follow the area. The IDs of the areas already in DELA are kept, also where the name changes.

The twelve, in this order (ID in brackets):
1. Client intake & engagement (client_intake, was "Client intake")
2. Matter management (matter_management)
3. Legal research & drafting (legal_research_drafting, new)
4. Billing & finance (billing, was "Billing")
5. Firm operations (firm_operations)
6. HR & training (people_training, was "People and training", was off at the start)
7. Marketing & business development (marketing, was "Marketing and business development", was off at the start)
8. IT & systems (technology_security, was "Technology and security", was off at the start)
9. Discovery & litigation (discovery_litigation, new)
10. Filings & deadlines (filings_deadlines, new)
11. Transactions & closings (transactions_closings, new)
12. Risk & compliance (risk_compliance, was "Risk and compliance", was off at the start)

## Where
https://www.lawfecta.co/dela?tab=library: "Browse by area" on the left (only areas in use), the "Area" box under a playbook's title and on a file, the "Area" box and "Source files (optional)" on the New playbook page, "Suggested by DELA", and the "Areas" card in Library settings.

## When
From the release. Nothing for a member to do.

## Why
A firm finds a home for litigation, filing, transactional, research, HR, IT and marketing processes without an administrator first turning areas on, and DELA's suggestion can land on them.

## How it was built
The list lives in one table, library_area_catalog. The Area box, "Browse by area", the settings card, DELA's suggestion (it is given the firm's enabled areas with their definitions and examples) and the source files (files of the chosen area) all read it. Migration 0245 adds four rows and updates the names, definitions, examples, order and "starts on" of all twelve. No page code and no server code changed. The source files on New playbook already reload when the area changes (step 109b).

## Added the same day (Stacey 2026-12-10, on seeing the screen)
"The categories should only show on this screen when there are entries allocated to them." "Browse by area" (and the single "Area" choice on a narrow screen) lists an area only when it holds something on that tab that the person can see: a playbook on "Playbooks", a file on "Files". The area the person is in stays listed, and so does an area turned off that is still in use. The "Area" boxes, New playbook and Library settings still offer every area the firm has on. This is page code (app/dela-app.js, the Library list), so the release also moves the page code.

## How it could go wrong
- A firm already turned an area off by hand. Its choice is kept: the migration does not touch library_org_areas.
- A playbook sits in a renamed area. It keeps its ID, so nothing moves; only the name on screen changes.
- DELA confuses neighbours (Matter management, Discovery & litigation, Filings & deadlines, Transactions & closings). Each area has a definition and examples written to tell them apart, and the attorney can change the area in the "Area" box; a choice made by hand is never replaced by DELA.
- A firm needs an area that is not on the list. Not possible yet (2027 roadmap); the help article says to choose the closest one and tell the Lawfecta Team.
- A long list on a phone. Below 650 px the list is already a single "Area" box.
- The Help article was edited by the Team by hand. The help update (0246) changes an article only where it still has the text DELA seeded.

## Help article
Revised: "Choose your firm's Library areas" and "Find your way around the Library" (attorney, every plan, switch library_areas). Migration 0246.

## Settings and switches it uses
No new switch and no new setting. Rides on library_areas (the list) and library_sources (DELA's suggestion and source files). No business number changes.

## Questions to make it better (answered by Claude, acceleration mode)
1. A firm turned an optional area off by hand before this release: turn it back on? Answer: no, the firm's choice is kept.
2. Move any existing playbooks into the new areas? Answer: no. Nothing moves; editors move playbooks when they wish.
3. Keep the IDs of the four optional areas as well as the four that were on? Answer: yes, all eight IDs are kept.
4. Write "&" or "and" in the names? Answer: "&", as Stacey wrote them.
5. A new switch for the longer list? Answer: no. It is data behind the existing switch.
6. Should DELA's fixed prompt change? Answer: no. It already takes the areas, definitions and examples from the list; only those were rewritten.

## 2027 roadmap (Stacey 2026-12-10)
Revisit the list after we see how firms use it. Let attorneys create their own areas. Turning single areas on or off for a firm's Library already exists for the Library administrator (Library settings, "Areas").

## Success looks like
- A firm with nothing saved is offered the twelve names, in order, in the "Area" box and in Library settings, all on.
- "Browse by area" lists only the areas that hold a playbook (on "Files", a file).
- A playbook that was in "Client intake" shows "Client intake & engagement" and is otherwise unchanged.
- DELA's suggestion is drawn from the same twelve, less any the firm turned off.
- Changing the area on New playbook reloads the source files.
- A firm's own "off" choice is still off.
