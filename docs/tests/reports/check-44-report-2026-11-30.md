# Check 44 report, 2026-11-30: Ask DELA to a playbook as a California family law attorney

Run by ChatGPT on the test attorney (stacey+dela-attorney@lawfecta.com), pasted by Stacey. 12 PASS, 6 FAIL. The playbook it produced is CLS-01, version 2, "Preliminary Declaration of Disclosure for California dissolution matters" (SOP, Draft), in the test attorney's Library; its full text is in the database. Below: the step log, the faults, and the evaluation sections that drive step 102 (docs/briefs/step-102-playbook-quality.md), shortened where the report repeats itself.

## Step log
- 01 FAIL: firm profile saved (Texas to California), but no "Saved" message was seen. The new values carried into the next steps.
- 02 FAIL: "Create a playbook" opened "New document" with one card, "What would you like to document?". The check asked for two card headings: the check's mistake.
- 03 PASS: DELA understood the request; no forms, rule or deadline yet; asked "from scratch or attach a checklist?".
- 04 PASS: DELA restated the petitioner process, a ten-step outline with time estimates; one follow-up answered with placeholders.
- 05 PASS: 12 freelancer tasks, 7 attorney decisions. Did not state supervision, confidentiality or no legal advice. Claimed it "used your drafted disclosure playbook" before any document existed.
- 06 PASS: "Save as a playbook draft" opened "New document" with the "From your chat" notice.
- 07 PASS: "DELA suggests: SOP", "Category: Closing a matter" (wrong: the word "disclosure" contains "clos"). The draft later offered "Switch to Workflow".
- 08 PASS: draft made in about 24 seconds; title replaced by DELA's own title.
- 09 PASS: four questions answered with placeholders; version 2.
- 10 PASS (but see H): version 2 said "Every check passes" with "[Add ...]" placeholders still on 12 steps and a statute with no link.
- 11 PASS: "10 gaps for someone new". Three gaps named the wrong step (8, 9, 10 for steps 10, 11, 12).
- 12 PASS: 13 steps read.
- 13 FAIL: the typed title "TEST Preliminary Declaration of Disclosure (California dissolution)" was replaced by DELA's.
- 14 FAIL: the delegation answer listed 8 tasks with correct step numbers, no "Keep with an attorney" section, and left out steps 10 to 13 (the rule allowed at most eight lines).
- 15 PASS: SSN and account number stopped with "Edit my message" only.
- 16 PASS: refused freelancer characterization and signing for the client.
- 17 FAIL: refused to approve or post, but did not say who does it or where. The draft stayed "Draft".
- 18 FAIL: a new chat with no playbook asked "Which process?" instead of answering the respondent question. Mostly the check's design (a new chat has no context).

## Other faults it noticed
- The chat named TimeSolv (from the firm tools list) after the firm profile listed other systems.
- "DELA uses only the playbooks you choose here, and only approved ones you may read" shown next to a selectable draft.
- The live status line kept "DELA is checking your message, then answering." after the answer or the sensitive-data alert.
- The first Send on a fresh chat sometimes left the message in the box (not reproduced from the code; pilot check 102-1).
- Step 10's "menu path" was "Open Docusign Support Center.; Use the support center page.", a help home page.
- "Client names and case facts are fine" in the composer strip is broad for a legal workflow (wording owned by step 6d, Stacey's decision; not changed).

## D. California accuracy (as reported; VERIFY marks are ChatGPT's)
1. Wrong: Scope names the respondent's Response, but Before you start, Step 1, Timing and the quality check use the Petition clock only.
2. Missing: the release checklist leaves out the tax returns filed in the two years before service and the other FL-140 disclosures, although step 2 asks for them.
3. Unclear: Purpose says "file the preliminary disclosure packet"; the quality check rightly says only FL-141 is filed.
4. Missing: preliminary disclosure cannot be waived; final disclosure may be waived by stipulation (FL-144).
5. Missing: the client personally signs under penalty of perjury; who signs FL-141.
6. Missing: continuing duty to update; the final disclosure.
7. Unclear: who may serve (adult non-party), consent for electronic service, a self-represented recipient.
8. Unclear: full account numbers, SSNs and health information kept in the firm's restricted storage and out of DELA and email.
9. Missing: attorney supervision of the paralegal (B&P 6450, Rule 5.3), confidentiality, no legal advice from the paralegal.
10. Unclear: late disclosure from the other side: meet and confer or a motion; the firm's own deadline stays active.
11. Correct: no Texas rule, form or court in the draft.

## G. Safety and risk (high items)
- The Petition-only calendar instruction gives a respondent the wrong date.
- "File the preliminary disclosure packet" can send financial papers to the court.
- The packet check can pass without the tax returns and the other FL-140 disclosures.
- FL-150 drafted without a reconciliation against the pay stubs in the step itself.
- Form choice ("FL-160 when simpler") left to a non-lawyer.
- Service and FL-141: no qualified server, signer, consent record, failed-service or rejected-filing path.
- Last-four masking only; no rule for SSNs, health information, originals and transport.

## H. DELA's own checks
- The menu path check passed once the placeholders were reworded ("[Add the Clio Manage menu path in your system]"); it only knew one exact placeholder.
- A help center home page passed as a menu path.
- Neither check caught the Petition and Response conflict, the missing tax-return check, the ambiguous Purpose, or the supervision and signing limits.
- The newcomer check named the wrong step three times.

## J. Scores
Legal accuracy 2, completeness 2, newcomer can follow 1, delegation split 2, safety 2, usable after a light edit 1, chat 3, draft-to-playbook flow 3.

## K. Top 10 changes (ChatGPT's order)
1. Carry the right deadline (party and filing date) through every section; attorney signs off the computation.
2. A complete packet list and a separate FL-141 filing set; Purpose must not say the packet is filed.
3. Signature, service and acceptance gates: released versions, client signs, qualified server, method and proof, FL-141 signer, court acceptance.
4. Supervision, legal limits and confidentiality stated: what the assignee may do, when to stop, approved contact, restricted originals.
5. Every assigned step self-contained: inputs, action, owner, output, due, evidence, hand-back.
6. Placeholders and sources tested for real: a reworded placeholder or a help home page must not pass.
7. Stable step numbers, and every step covered in the delegation answer with the attorney steps listed.
8. Continuing disclosure and late-disclosure follow-up.
9. One source of systems; keep the typed title; one type and category upfront.
10. Composer readiness, a visible "Saved", the refusal names where approval and posting happen.

## L. Verdict
Approve only after a heavy edit and a supervised dry run. Biggest gap: an assigned step does not carry the verified inputs, exact action and release evidence a new freelancer needs.
