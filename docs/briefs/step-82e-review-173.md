# Step 82e: what AI review 173 left open, and the check report

Stacey 2027-01-01, after release record 100 and her check report: "continue building ... the 5 next items and the next release build. lets get this done". Acceleration mode: Claude answered its own questions. This chat's scope only (claim listings, SOP sets, checklists, the budget).

## Who
The Lawfecta Team (the owner and the role Growth). Members see no change.

## What
1. Every draft of a master document has its own run number. A late answer or a late cost record from an old draft no longer ends a newer draft of the same document. Its cost is still kept.
2. The cost of one run is counted once, whatever order the end of the draft and the fallback record arrive in, and also when the same one arrives twice. A test with two database connections proves the fallback waits for a save that is still running.
3. A refused flag lookup is a refusal ("forbidden"). Only an outage shows "the flags could not be read".
4. Screen tests for: the line "Set aside for a draft that is running now", the copy button switched off after a failed reload, and the "may be short" notice staying under a filter.
5. The flag lookup with no person asking stays in the database as the inner read and for the version before this one. A test holds the server to the checked form.
6. From the check report: "Copied 1 listing. Paste it into a sheet." for one listing.
7. Tests added for the flag text at a second read: an email a member already has, and "asked not to be listed".

## Where
Database: migration 0935_pipeline_draft_run (additive). Server: the set draft code and profileLinks. Page: admin area, Pipeline page, card "Profile links".

## Why
AI review 173 listed item 2 as "should fix soon" and the rest as "worth knowing". Item 1 let the month's spending pass the budget by about one draft each time it happened.

## How it could go wrong
- The site serves the older code for a few minutes after the migration. The older code sends no run number, which means "the newest run", as before.
- A draft started by the older code and ended by the newer one, or the other way round, works the same way.
- Going back to the version before this one is safe: both older forms of the functions stay.

## Questions Claude answered
1. Remove the flag lookup with no person asking? No. The version the site ran before still calls it, and removing it would block going back. It is closed to the public and is the inner read of the checked form.
2. What does the team see when an old draft ends after a newer one started? "A newer draft of this document started while this one was running, so this one was not kept. Its cost is counted."
3. Count an old run's cost toward the budget? Yes. The AI was paid.
4. Should the check file be sent again for "1 listing"? No. The screen test covers it.

## Not in this release
- Its own task name in the AI usage log.

## Built
Migration 0935_pipeline_draft_run. Server: supabase/functions/api/app.ts (setRun, setSpendOnly, profileLinks). Page: admin/dela-admin.js. Tests: pipeline_sets_test.sql section 12, claim_import_test.sql, pipeline_test.ts, tests/pw/pipeline-test.js.

## Released
2027-01-01, release record 101, to the Lawfecta Team. Site commit 509e17c3, api function 290, migration 0935 applied first. GitHub Tests run 53193953448 passed. AI review issue 175: no Must fix. Its open items are in STATUS.md.
