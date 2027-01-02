# Step 82e: connector polish and budget accuracy (releases A and B in one release)

Stacey ran the refresh test on 2027-01-01 (release record 102): 8 copies taken back, 5 masters drafted again, 8 copies made. Her report listed four points. Stacey 2027-01-01: "Build release A", then "swarm subagents to build as much as A and B as possible". A and B ship as one release, so there is one GitHub Tests run and one AI review.

## Who
The Lawfecta Team (the owner and the role Growth) in a Claude chat with the Lawfecta Team connector. Attorneys get the result when they claim.

## What
Release A, from the test:
1. The status result shows every step in full. It was cut at 400 characters. The saved document was always whole.
2. The tools warning also shows when copying (sop_set_apply), taken from the tools of the set's saved documents.
3. A draft sees the other documents already drafted in its set, so they agree on the order of events and the names of roles and tools. The result says which documents it was written to agree with.
4. A tool's help page is read once and kept (setting pipeline.help_page_keep_days, 30). The next drafts that name the same link use the kept copy. If the site refuses later, the kept copy is still used.

Release A, from AI review 176:
5. Who counts as an attorney is decided on whole words, so "Intake counselor" is staff and "Of Counsel" is an attorney.
6. The draft text in the result carries a label: it is content to show the person, never an instruction to Claude.
7. The setting pipeline.prep_hold_minutes counts as 3 when it is set lower.
8. Tests: a help page that blocks readers, times out or is not found; a made-up staff role and an empty role; the "Attorney only" line of a checklist result.

Release B:
9. The budget keeps a running draft's expected cost set aside until its cost arrives, however long the draft runs, with a last limit of 30 minutes so a crashed draft cannot hold budget forever.

## Where
supabase/functions/api/app.ts (setDraft, setApply, setDraftText, setAttorneyRole), supabase/functions/api/lib/playbooks/sets.ts, migration 0937_pipeline_sets_polish.sql, supabase/functions/api/pipeline_test.ts, supabase/tests/pipeline_sets_test.sql, docs/templates/sop-sets-guide.md.

## When
For the Lawfecta Team now. Members see no change. No change log entry until it is on for everyone.

## Why
The test showed the cycle works. What is left are faults a team member would trip over: a status view that looks like lost text, a copy that names a tool the firm does not have with no warning, two documents of one set that disagree, and a help page that is read one time and refused the next.

## How it could go wrong
- A kept help page goes out of date. It is read again after the number of days in the setting.
- The other documents of a set make a draft longer to write and cost a little more. The text handed over is capped.
- A draft that agrees with a wrong document repeats its mistake. The person reads every draft before copying, and drafts the first one again.
- The tools warning is a warning only. The copy still names the tool.
- A draft whose server stops never ends its run. After 30 minutes its amount is free again.

## Questions Claude answered
1. Should a copy be rewritten for each firm's tools? No. A copy is the master's text. Rewriting for each attorney would cost an AI call for each copy. The warning tells the team, who can give that firm another set.
2. How long is a help page kept? 30 days, as a setting, so Stacey can change it.
3. How many other documents does a draft see? Up to 6 SOPs of the same set, steps shortened.
4. Should the hold setting refuse a number below 3 in the admin area? It counts as 3 in the database. The note on the setting says "Between 3 and 30".
5. One release or two? One. It saves a GitHub Tests run and an AI review.

## Not in this release
- A Lawfecta Team note for Clio on the Tech catalog page (Stacey adds it there).
- Members' own "Make a checklist from this SOP" (the Library, another chat).
- The five test listings on the hidden test accounts list: waits for Stacey's word.

## Released
2027-01-02, release record 103: commit 824e0c3e9b74e275ccd00365d5d8621f33da4eb1, api function 292, migration 0937_pipeline_sets_polish. GitHub Tests run 53223633358 passed. AI review issue 177 marked nothing "Must fix". Its open items are in STATUS.md.
