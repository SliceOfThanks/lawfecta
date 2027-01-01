# Step 82e follow-up: the items AI review 171 left open

Stacey 2027-01-01: "build the fixes now and release when tests pass". Acceleration mode: Claude answered its own questions.
This chat's scope only: claim listings, SOP sets, checklists and the budget (Stacey 2027-01-01: no other chat's work here).

## Who
The Lawfecta Team (the owner and the role Growth). Members see no change.

## What
1. The list of claim listings on the Pipeline page marks a listing in red when Dela AI keeps a flag for it ("Asked not to be listed. Do not contact.", a duplicate, already a member). "Copy the list for a sheet" has a last column "Flag". The connector's claim_public_links says the same words.
2. A read of the website where one claim plan does not answer keeps what the other plans answered and names the plan. A plan with more listings than one read takes (claim.import_max) is named as that, with where to raise the number. Tests cover both, and a read of 230 listings on one plan.
3. The budget: a draft that is running holds its expected cost (pipeline.prep_estimate_cents), so two people drafting at the same moment cannot both pass the month's budget. The card's "Left" and "About how many more" count the hold.
4. When the AI answered and the draft could not be kept, what it cost is still recorded (dela_pipeline_spend_add).
5. A test proves that a set document waits while the attorney's plan has no room in the Library, and arrives at a later visit once there is room. The site already did this (the Library refuses a document over the limit). A first version of this follow-up added a check of its own and said the site created documents past the limit: that was wrong, the check is removed, and a second test proves that a delivery cut off half way is still finished in a full Library (review 2027-01-01).
6. The six numbers of step 82e are in config/decisions.json, section "Pipeline".
7. The browser test reads the refusal of a person with the role Growth, in its exact words.

## Where
Admin area, Pipeline page: the card "Profile links" (the list and the copy button) and the card "AI budget for prepared documents". The Team connector: claim_import_check, claim_public_links, sop_set_draft.

## When
After step 82e (release record 98). Before Stacey's first real sheet.

## Why
AI review 171 listed these as "should fix" or "worth knowing". The first matters most: a person who asked not to be listed could reach an outreach sheet unmarked.

## How it could go wrong
- A flag that is wrong keeps a real prospect out of outreach. The flag is words in a column; nothing is blocked by it except the claim link, as before.
- A hold that never ends would shrink the budget. It ends when the draft ends, and by itself after three minutes.
- A document that waits for room could wait for ever on a full Free Library. The team sees it as "waiting" in sop_set_status and attorney_record.

## Questions Claude answered
1. Where does the flag show? Under the listing's name in red, and as the last column of the copied sheet.
2. Is a flagged listing left out of the copied sheet? No. It is marked, so the team sees why it is not contacted.
3. How long does a hold last? Until the draft ends, at most three minutes.
4. Does the hold show on the card? It lowers "Left" and "About how many more". No new line.
5. Does a waiting document tell the attorney? No. It arrives when there is room.
6. Is claim.import_max raised? No. 2,000 for one plan stays; the answer now says when a plan is over it.

## Not in this release
- Its own task name in the AI usage log (the list of names is a database rule; a draft stays logged as a chat of the team member).
- A claim link made within 24 hours of a read does not read the website again. The claim page reads it when the link is opened.

## Built
Migration 0933_claim_sets_followup (additive): dela_pipeline_budget with held_cents, dela_pipeline_spend_add, dela_claim_flags, dela_claim_kept's flag words. Server: claimImport, profileLinks, pipelineDeliver, setDraft. Page: admin/dela-admin.js. Tests: pipeline_sets_test.sql, claim_import_test.sql, pipeline_test.ts, tests/pw/pipeline-test.js.
