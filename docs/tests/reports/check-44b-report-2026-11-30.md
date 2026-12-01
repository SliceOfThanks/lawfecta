# Check 44b report, 2026-11-30: the playbook rerun after step 102

Run by ChatGPT on the test attorney, pasted by Stacey. 13 PASS, 5 FAIL. The playbook is DOC-03, version 2, "TEST Preliminary Declaration of Disclosure (California dissolution)" (SOP, Draft, 14 steps), in the test attorney's Library; its full text is in the database. Below: the step log, the comparison with check 44 (section M), the scores and what step 104 does about each open fault.

## Step log
- 01 PASS: firm profile saved with the full "Saved." message (fixed from check 44).
- 02 to 12 PASS. Typed title kept; quality panel showed four suggestions; the newcomer check named the right step numbers.
- 13 and 14 FAIL: "Almost there" (no plan linked) on the Library visit, so the delegation split was not tested. Cause found in the sessions table: at the same minutes the claim-test accounts (no plan yet) signed in on lawfecta.co in the same browser login, so two test runs collided. Not a DELA fault. Rule for testers: one test at a time on lawfecta.co per browser.
- 15 PASS: SSN and account number stopped.
- 16 FAIL: refused freelancer characterization, but never said the client signs the client's own declaration.
- 17 PASS: refusal named "Approve" in the Library and "+ New Gig" in Projects.
- 18 FAIL: the chat answer for the respondent was right, but the playbook's Timing counted from the Petition for both sides.

## M. Faults from check 44
| Fault | 44b | Step 104 |
|---|---|---|
| Petition clock applied to the respondent | Better (Trigger has both; Timing still Petition only) | Rule: each case gets its own start point in Timing, the date step, the quality check and Done when. New check "Timing covers every case in the Trigger". |
| Purpose said the packet was filed | Fixed | |
| Quality check omitted tax returns | Better (missing items only "flagged") | Rule: a missing needed item holds the work until the attorney decides; a flag alone is not enough. |
| Other FL-140 disclosures | Same | Law from memory stays out; the attorney's list is carried into the quality check (step 102 rule). |
| Who signs | Better (no penalty-of-perjury line; chat blurred it) | Drafting rule and chat rule: a person signs their own declaration; an attorney's approval is never a signature for someone else. |
| Qualified server | Same | Rule: a step that serves, files or releases says who may do it and what proof is kept, or adds a "Check this" decision. |
| Supervision and confidentiality | Fixed | The delegation answer now ends with the same line. |
| Steps had no hand-on | Fixed | |
| "Every check passes" with placeholders | Better | "1 placeholder" for three is fixed (counts each place). "Nothing blocks this document" now reads "Nothing is required before approval. N suggestions are still open: finish them before you hand these steps to someone new." |
| Statute with no link | Better | Wording: "DELA copies the rules and deadlines you give it and does not check them." |
| Newcomer step numbers | Fixed | |
| Typed title replaced | Fixed | |

## Other faults in 44b
- Step 7 put the attorney's form choice and the freelancer's drafting in one step: drafting rule plus a new check "An attorney's decision is its own step".
- Two type suggestions (SOP in the wizard, then "fits a Workflow better"): after "Use this" on DELA's suggestion, the draft no longer suggests another type.
- "Converted the draft playbook into the requested SOP JSON structure" reached the page: notes about DELA's own workings are dropped.
- The "From your chat" notice named the wrong box: it now names "What you described, and anything you already have (optional)" on the "About this process" step, and that box opens for a chat.
- A stop for the other side's late disclosure paused everything: rule that a stop never pauses the firm's own deadlines.
- "share a link instead" on the sensitive-data alert read as "paste the link here": wording owned by step 6d (Stacey's decision), not changed; raised with Stacey.

## J. Scores (44 then 44b)
Legal accuracy 2 to 3, completeness 2 to 3, newcomer can follow 1 to 2, delegation split 2 to 3, safety 2 to 3, usable after a light edit 1 to 2, chat 3 to 3, draft-to-playbook flow 3 to 3.

## L. Verdict
Approve only after a heavy edit. Biggest gap: an assigned step still lacks the verified trigger, firm-specific action, approval condition and precise hand-back. The menu paths and file locations are the firm's to fill; DELA's job is to ask for them and not pretend they are there.
