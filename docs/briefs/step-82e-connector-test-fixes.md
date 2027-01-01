# Step 82e: fixes from Stacey's first connector test

Stacey ran the first real test on 2027-01-01 (release record 101): three test attorneys and two test freelancers imported in the Brilliant Directories back office, then the Lawfecta Team connector read them, checked two sheets, drafted 5 documents and made 8 copies, for $0.57. Her words on the plan: "Build the fixes".

## Who
The Lawfecta Team (the owner and the role Growth) in a Claude chat with the Lawfecta Team connector. Attorneys get the result when they claim.

## What
1. A staff role's step is never marked "attorney decides" in a prepared SOP. The rule that reads a step's words marked staff steps such as "Send the intake form the same day the person decides to hire the firm". The checklist then gave those items to the attorney.
2. A checklist item is "Attorney only" only for a step an attorney role does. This also holds for a master drafted before this fix.
3. The check warns when a set uses a tool that is missing from the attorney's "tools". A warning only: the row still goes ahead.
4. When a tool's help page cannot be read, the result says why (the site blocks automatic readers, the page was not found, and so on).
5. A draft's result shows all of it: "Starts when", "Before you start", the steps with "(the attorney decides)" where it applies, the quality check and "Done when".
6. The result tells Claude to copy only after the person says the masters are good, in a later message. The guide has a "refresh" section: take copies back, draft again, copy again.
7. From AI review 175: a server test that a late draft is not kept and says so, with each run counted once; the waiting test asks the database who is waiting, with no fixed timer, and puts its switch back; the database refuses a second cost record for one run; a test that a visitor or a member cannot run the inner flag read; the failed reload browser test waits for the thing it checks.

## Where
supabase/functions/api/app.ts (setDraft, setDraftChecklist, setCheck, firmSiteText), supabase/functions/api/lib/playbooks/sets.ts (staffNeverDecides, the tools warning), migration 0936_pipeline_one_cost_per_run, docs/templates/sop-sets-guide.md.

## When
For the Lawfecta Team now. Members see no change.

## Why
The test showed the flow works and the documents had faults an attorney would notice: tasks given to the wrong person, a tool the firm does not use, and no way to see the whole draft before copying.

## How it could go wrong
- A step that truly is the attorney's decision but is written for a staff role loses its mark. The attorney still reviews every step: each one is a suggestion until they confirm it.
- The tools warning only knows the tools named in the Documents sheet of the same check. A set kept from an earlier sheet gives no warning.
- Two steps in the wrong order (the test's fourth finding) cannot be caught by code. The person reads the whole draft before copying, and drafts again with replace: true.

## Questions Claude answered
1. Refuse a row whose set uses a tool the firm did not list? No, warn. A set is one text for many firms, and the attorney edits their copy.
2. Change the member's own "Make a checklist from this SOP"? No. It uses the same word rule, and it belongs to the Library, outside this chat.
3. Lower the cost estimate of $0.40 a document? Not here. It is a business number and Stacey's call. The real cost in the test was about $0.12.
4. Keep an old draft's amount set aside until its cost arrives (AI review 175)? Not in this release. It needs a record of each run's start. The setting pipeline.prep_hold_minutes stays at 3 or more.
5. Show the shorter checklist id the test report questioned? No change. The stored key holds the area of law.

## Not in this release
- A Lawfecta Team note for Clio on the Tech catalog page (Dela AI uses that note before any help page).
- The budget holding an old run's amount.

## Released
2027-01-01, release record 102: commit a53f7a218b501b9ac3eacc57616c419f902e5b11, api function 291, migration 0936_pipeline_one_cost_per_run. GitHub Tests run 53209712258 passed. AI review issue 176 marked nothing "Must fix". Its open items are in STATUS.md.
