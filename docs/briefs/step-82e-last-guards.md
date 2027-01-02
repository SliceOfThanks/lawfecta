# Step 82e: the last guards for prepared documents

Stacey 2027-01-02: "based on the plan, build as much as possible". The plan is in docs/PLAN.md ("Step 82e: what is left"). This release holds the items AI review 177 left open. None of them blocks the path; they protect the budget and the team's Claude chat.

## Who
The Lawfecta Team (the owner and the role Growth) in a Claude chat with the Lawfecta Team connector.

## What
1. A second draft of a document is refused while its first draft still runs. Before, a repeat after 3 minutes started a second paid draft.
2. A draft that fails part way always ends its run, so the document can be drafted again at once.
3. The "content only" label is the first line of a draft result, and the status result carries it when it lists documents.
4. "forget_help_pages: true" on sop_set_draft drops the kept copy of each help link in the row first.
5. The help page setting says what it does: days before a kept page is read again.
6. Three numbers become settings: the longest a draft counts as running (30 minutes), how many other documents of a set a draft reads (6), and how much of their text (3,500 characters).
7. Tests for the newer parts: the limits of the "other documents" text, a redraft that never reads its own old version, "Partnerships manager" as staff, an old kept page the site answers again, what is saved from a help page, a failed lookup, two more "why not read" reasons.

8. Found while building: a draft through the Team connector was counted against the day's ceiling for a visitor's address (30 AI calls a day), so a sheet of more than 30 documents could not be drafted in one day. It now counts against the team member's own ceiling (600 a day), and a refusal by that ceiling says so in plain words.

## Where
Migration 0938_pipeline_sets_guards.sql, supabase/functions/api/app.ts (setDraft, setOthers, setDraftText, setStatusText), supabase/functions/api/pipeline_test.ts, supabase/tests/pipeline_sets_test.sql, config/decisions.json, docs/templates/sop-sets-guide.md.

## When
For the Lawfecta Team now. Members see no change. No change log entry until it is on for everyone.

## Why
Two hundred attorneys and several team members drafting means repeats will happen. A repeat should cost nothing. The label and the drop option close the two ways words from an outside help page could steer the team's Claude chat or stay in use after they were found wrong.

## How it could go wrong
- A draft whose server stops leaves its run open. A new draft of that document is then refused for up to 30 minutes (the new setting). Item 2 makes this rare.
- Dropping a kept page and then meeting a site that refuses means the draft uses the tool's name only. The result says so.
- A lower number of other documents makes the documents of one set agree less.

## Questions Claude answered
1. A new tool to drop a kept page, or an option on the draft tool? An option. It is used at the moment a page is found wrong, which is when drafting again.
2. Refuse a second draft for how long? Until the first ends, and at most the new setting (30 minutes).
3. Should the three numbers be settings? Yes: Stacey's rule is no numbers in code.

## Not in this release
- Outreach and "who claimed": done by Stacey in Instantly and with her Brilliant Directories connector or the Pipeline page.
- The five test listings on the hidden test accounts list: waits for Stacey's word.

## Released
2027-01-02, release record 104, commit 85485aa4aa64e0fc0b7e2c0ce260ea596c0b5cdb, api function 293, migration 0938. GitHub Tests run 53237748646 passed; AI review issue 178 marked nothing "Must fix". Its open items are listed in STATUS.md.
