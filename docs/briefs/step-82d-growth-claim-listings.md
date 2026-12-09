# Feature brief: Michelle creates and refines claim listings through Claude

Step: 82d (adds to Step 82, the Lawfecta Team connector)   Spec references: docs/briefs/step-82-admin-pipeline-connector.md (82c), STATUS.md Step 82 and the claim page (migrations 0163, 0189, 0197)
Status: all questions answered by Stacey on 2026-12-01; built (migration 0202)

## Who
- The Lawfecta Team role "Growth" (Michelle), working in her own Claude or ChatGPT through the Team connector (/mcp/admin).
- Stacey (owner) keeps every tool she has today and sees everything Growth does.
- The people listed: attorneys, freelancers and agencies whose public facts go into a claim listing.

## What
Stacey 2026-12-01: "We should be able to upload CSV to MCP and it create the info, and then Michelle should be able to login in BD as claim listing user to update/refine."

1. **Upload and create.** Michelle attaches a CSV in a Claude chat (the 12 columns of docs/templates/claim-listings-sheet.csv). DELA checks every row (duplicates, people who asked not to be listed, missing email, wrong columns) and creates the ready rows straight away. No click from Stacey (her answer 1).
2. **Refine, both ways (her answer 2).**
   - Through Claude: correct a listing's name, company, city, state, website or description, and fill its profile sections (headline, summary, services and the rest). Recorded in DELA.
   - On the website: Michelle signs in to the Brilliant Directories admin and uses "login as member" on the listing. DELA gives each listing a random password nobody knows, so this is the only way into the listing itself.
3. **Claim links (her answer 3).** Michelle makes the private claim links she puts in her outreach emails.
4. Michelle then records "emailed" and "follow-up" as today.

Done looks like: Michelle goes from a CSV to live claim listings with claim links in one Claude chat, without waiting on Stacey.

## Where
- Team connector tools that today are "Owner only" open to Growth: claim_batch_check (now also creates), claim_listing_fix, claim_prepare_save, claim_links_make.
- Admin area, Pipeline page: "Listing batches" shows who uploaded each batch and when it was created. "Create these listings" stays for batches an owner wants to hold.
- Brilliant Directories admin: a website admin login for Michelle (Stacey sets it up there).

## When
- Created at once after the check, by the same job as today, a few at a time.
- Stops: 50 rows a sheet (claim.batch_max), 100 listings a day for the whole team (claim.per_day).
- A listing can be refined only until it is claimed. After that it belongs to the person, in DELA and on the website.

## Why
- Outreach depends on listings. Waiting on Stacey for every sheet slows the growth plan.
- Michelle can fix a listing the moment she spots a problem.

## How it could go wrong
- A bad sheet creates many wrong listings at once: the 50 and 100 caps, the do-not-list and duplicate checks, listings not searchable (direct link only), and "take down" for Growth too (question 1).
- A row without an email: refused. Stacey 2026-12-01: there will be no claim listings without an email, so claim.placeholder_domain stays empty.
- Personal or sensitive data in a row or a profile section: any extra column refuses the row (no phone, no bar number); profile text goes through DELA's sensitive data check. An edit made on the website through "login as member" skips DELA's checks, so the help article tells Michelle what never goes in a listing.
- Editing a listing after it is claimed: the connector refuses. On the website nothing stops a website admin, so the rule is in the help article, and DELA flags a website change to a claimed listing made by an admin (question 3).
- The role is taken away: every call re-checks the role at that moment, as today.
- Two uploads of the same sheet: the duplicate check catches the second one.
- The agency kind: needs claim.plan_ids agency = 16 (the plan "Agency Claim Listing", already on the website). Until it is set, agency rows are refused with a plain message.

## Help article
"Claim listings with Claude" for the Lawfecta Team (Growth and owner), from the doc Stacey shares with Michelle. Hidden until the switch is on.

## Settings and switches it uses
- New setting claim.growth_can_create, Yes (Stacey's answer 1). With No, Growth uploads and an owner clicks "Create these listings", as today.
- New setting claim.growth_can_refine, Yes (answer 2), and claim.growth_can_link, Yes (answer 3).
- Existing: claim.plan_ids (agency 16, set by Stacey), claim.batch_max 50, claim.per_day 100, claim.placeholder_domain empty.
- Switch claim_listings stays off until Stacey turns it on after this release is tested.

## Questions to make it better (all answered by Stacey, 2026-12-01)
1. Upload and create at once, or wait for Stacey's click? **At once** (setting claim.create_at_once, Yes).
2. How does Michelle refine a listing? **Both ways**: through Claude, and by "login as member" in the website admin (her own website admin login; nothing to build in DELA).
3. Who makes claim links? **Michelle too** (setting claim.growth_manages, Yes, covers creating, correcting, taking down, links and profile sections).
4. Can Michelle take a listing down when someone asks not to be listed? **Yes.**
5. Do profile sections Michelle writes show at once? **Yes** (setting claim.prepared_live_at_once, Yes).
6. A change to a listing after it has been claimed: notify Stacey? **No.** "People should be able to claim and change their profile as they see fit." Nothing is built for it; the team's tools simply stop at a claimed listing.
7. A daily email of what the team did? **No.** "Just an activity stream we can see for each day with a clear indication on what member #, what happened and who did it." Built as the "Team activity" card on the Pipeline page and the connector tool team_activity.

## As built (step 82d)
- Migration 0202_growth_claims.sql: settings claim.growth_manages, claim.create_at_once, claim.prepared_live_at_once (all Yes, Confirmed); dela_claim_staff (owner, or growth while claim.growth_manages is Yes) now guards every function that changes claim listings; dela_claim_batch_save_start (check, then start at once within claim.per_day); dela_claim_result writes claim_listing_created or claim_listing_failed to the audit under the person who uploaded; dela_claim_prepare_save shows sections at once and names the listings in its audit; dela_claim_batches gives who uploaded and the three settings; dela_team_activity (owner and growth) for one day in the time zone of quota.timezone.
- Server: the Team connector shows the claim tools to growth while claim.growth_manages is Yes, with descriptions that follow the settings; new read tool team_activity; GET /admin/team-activity?day=YYYY-MM-DD. A row with no email address is refused: "Every row needs an email address."
- Admin, Pipeline page: "Team activity" card (pick a day; time, member #, what happened, who and their role); "Listing batches" shows "Uploaded by"; Growth sees "Make claim links", "Create these listings" and "Approve" or "Take back" while the setting allows it. The Lawfecta Team page names the role "Growth (the pipeline, claim listings and the Team connector, nothing else)".
- Tests: supabase/functions/api/pipeline_test.ts (the No flow and the Yes flow), claim_in_dela_test.ts and supabase/tests/claim_in_dela_test.sql (both settings), tests/pw/pipeline-test.js (uploaded by, Growth's links, the activity card).

## Success looks like
- Growth login (Michelle's test account): attaches a 5-row CSV in Claude; 4 good rows become listings at once; a duplicate and a row without email come back with their problem in plain words.
- Growth: corrects a listing's city and fills its headline through Claude; the claim page shows both.
- Growth: makes claim links for the new listings; each opens the claim page.
- Growth: a 51-row sheet is refused; listing number 101 on one day is refused.
- Growth: a listing that has been claimed cannot be changed through Claude.
- Owner: sees who uploaded each batch on the Pipeline page; with claim.growth_can_create set to No, Growth batches wait for "Create these listings".
- Role removed: Michelle's next call is refused.
- A member (not on the team) cannot reach any of these tools.
