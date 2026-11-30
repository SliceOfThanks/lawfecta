# Feature brief: playbooks that keep each case, split the attorney's decision and say who signs (fixes from check 44b)

Step: 103   Spec references: step 102 (docs/briefs/step-102-playbook-quality.md), step 55 (newcomer check), step 78 (Ask DELA task lines)
Status: questions answered by Claude (acceleration mode, Stacey 2026-11-19); built

## Who
Attorneys who draft a playbook with DELA, and the freelancers and staff handed part of it.

## What
Check 44b (docs/tests/reports/check-44b-report-2026-11-30.md) reran check 44 after step 102. Every score rose or held, but the playbook still told a respondent to count from the Petition, mixed the attorney's form choice into a freelancer's drafting step, let a missing packet item go out "flagged", and the chat never said the client signs the client's own declaration. The quality panel counted three placeholders as one and said "Nothing blocks this document" over 14 unknown steps.

Faults confirmed in the code (each fixed with a test):
1. placeholdersIn counted each wording once, so three "[Add where this lives]" read as "1 placeholder".
2. No check that Timing covers each case of a two-case Trigger.
3. No check for an "Attorney decides" step whose role is not an attorney.
4. The drafting rules did not say: count from each case, split the decision from the work, who may serve or file and what proof is kept, a missing item holds the work, a stop never pauses the firm's own deadlines, an approval is not a signature.
5. The chat rules did not say who signs a declaration, and the delegation answer had no supervision and confidentiality line.
6. The draft offered "fits a Workflow better" after the attorney took DELA's own suggestion of SOP.
7. A note about DELA's JSON reached the page.
8. The "From your chat" notice named a box that is not on the screen.
9. The panel's "Nothing blocks this document" and "DELA never states a deadline from memory" next to a deadline DELA copied.

## Where
- lib/documents/ai.ts RULES, memberNotices; lib/ai/ask.ts WORKSPACE_RULES.
- lib/documents/model.ts checkDoc: "Timing covers every case in the Trigger", "An attorney's decision is its own step", placeholder count, rule wording.
- app.ts docDraft: no second type suggestion after "Use this".
- app/dela-app.js: quality panel line, "From your chat" notice, the "What you described" box open for a chat.

## When
Every new draft and every quality check. Existing documents show the new suggestions when opened.

## Why
Stacey's pilot goal: a playbook anybody new to the firm can follow for the part the attorney assigns.

## How it could go wrong
- The Trigger check reads an everyday "or" as two cases. It needs both parts to name a document or a capitalised party, and it is only a suggestion.
- The decision-split check flags a step where the firm wants the freelancer to act on a standing decision. Suggestion only; the attorney can untick "Attorney decides".
- The notice filter hides a real notice that uses the word "structure". Rare; the removed-data notice is written by code and is never filtered.

## Help article
No new article and no change: the Help Center does not list the quality checks by name.

## Settings and switches it uses
None new. No business number changes.

## Questions to make it better (answered by Claude, acceleration mode)
1. Should a Timing that misses a case block approval? Answer: no, a suggestion; the attorney may know the case does not apply.
2. Should DELA add the qualified-server rule or the FL-140 list itself? Answer: no, never law from memory. The drafting rule adds a "Check this" decision when the attorney did not say who may serve or file.
3. Should an "Attorney decides" step for a freelancer be split by code? Answer: no; the AI is told to split, and the check names the step. Splitting in code could put words in the attorney's mouth.
4. Change the sensitive-data alert's "share a link instead"? Answer: not in this step; that wording is Stacey's step 6d decision. Raised with her.
5. Keep the AI's type suggestion when the attorney picked a type themself? Answer: yes; it is dropped only after "Use this" on DELA's own suggestion.

## Success looks like
- Server tests: three placeholders count three; a two-case Trigger with one start point raises the Timing suggestion, and one with each case passes; an "Attorney decides" freelancer step raises the split suggestion; JSON notes are dropped; the rules carry the new lines; after "Use this" no type suggestion comes back.
- ChatGPT recheck 44c later, one test at a time on lawfecta.co.
