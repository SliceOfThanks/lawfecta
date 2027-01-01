# Step 82e: what AI review 172 left open

Stacey 2027-01-01, after release record 99: "send out as many sub agents and review agents and debug agents as needed to get this done asap". Acceleration mode: Claude answered its own questions. This chat's scope only (claim listings, SOP sets, checklists, the budget).

## Who
The Lawfecta Team (the owner and the role Growth). Members see no change.

## What
1. If the flags of the claim listings cannot be read, the Pipeline page says so in a red notice above the list and "Copy the list for a sheet" copies nothing. Before, the list showed no flags and no warning.
2. Warnings about the whole list ("may be short", "flags could not be read") stay when the list is searched or filtered. After a failed reload the copy button is switched off.
3. A copied cell that starts with =, +, -, @ or a double quote gets a single quote in front, so a sheet reads it as text and not as a formula.
4. A listing's flag is read with the person asking (dela_claim_flags with an actor): only the owner and the role Growth.
5. The flag text for "duplicate" and "already a member" is brought up to date at every read of the website.
6. How long a running draft holds its expected cost is a setting, "Pipeline: minutes a running draft holds its expected cost" (pipeline.prep_hold_minutes, 3, between 1 and 30).
7. The budget card shows a line "Set aside for a draft that is running now" while a draft runs.
8. The record of a draft's cost after a failed save waits for the document's row, so it cannot be counted twice.

## Not built, by Stacey's decision
People who asked not to be listed stay in the copied sheet, marked in the "Flag" column. Stacey 2027-01-01: "doesn't need to be built we will remove them manually as needed".

## Where
Admin area, Pipeline page: the card "Profile links" and the card "AI budget for prepared documents". Settings, section "Pipeline".

## Why
AI review 172 marked items 1 and the sheet question "should fix soon" and the rest "worth knowing". Item 1 matters most: the flag is how the team sees who must not be contacted.

## How it could go wrong
- A flag lookup that is down blocks the copied sheet. That is intended: a sheet without flags is the risk.
- A quote in front of a cell shows in some sheets (a city "-" becomes "'-"). Harmless.
- A website read now rewrites the flag text of a kept listing. Only listings kept from the website or created on it are read; the text is worked out the same way as at the first read.

## Questions Claude answered
1. Block the copy or only warn when flags are down? Block, and say why.
2. Where do list warnings sit? Above the list, outside the part that is redrawn.
3. Which characters are guarded in a copied cell? = + - @ and the double quote, also after leading spaces.
4. The hold as a setting: what range? 1 to 30 minutes, 3 to start.
5. Record a draft's cost before the save (the review's suggestion)? No. The save already records the cost in the same step, also when the draft is not usable. The separate record stays the fallback, now with a lock.

## Not in this release
- Its own task name in the AI usage log.
- A draft whose cost is lost because both the save and the fallback fail (a database outage): the AI provider's own usage page is the record then.

## Built
Migration 0934_claim_sets_review172 (additive). Server: profileLinks (flags_ok). Page: admin/dela-admin.js. Tests: claim_import_test.sql, pipeline_sets_test.sql, pipeline_test.ts, tests/pw/pipeline-test.js. config/decisions.json: pipeline.prep_hold_minutes.

## Released
2027-01-01, release record 100, commit f5f6a539, api function 289. GitHub Tests run 53175009708. AI review issue 173: no Must fix. What it left open is listed in STATUS.md.
