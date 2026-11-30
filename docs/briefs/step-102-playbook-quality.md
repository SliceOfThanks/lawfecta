# Feature brief: playbooks a newcomer can follow (fixes from check 44)

Step: 102   Spec references: step 55 (newcomer check), step 72 (where a step comes from), step 78 (task lines in Ask DELA), step 96b-2 (tool notes), Stacey's pilot goal of 2026-11-19
Status: questions answered by Claude (acceleration mode, Stacey 2026-11-19); built

## Who
Attorneys on every plan who write a playbook with DELA, from Ask DELA or from the Library. Freelancers and staff who are handed part of it.

## What
Check 44 (docs/tests/reports/check-44-report-2026-11-30.md) had a California family law attorney turn a chat into a playbook. DELA made a 13-step SOP in 24 seconds, but ChatGPT scored it 1 of 5 for "a newcomer can follow it" and 2 of 5 for legal accuracy, and DELA's own checks said "Every check passes". Done means: the draft carries every branch the attorney named through every section, says what is filed and what is only served or sent, lists in its quality check every item the attorney named, says who signs and when a person must stop and hand the work back, and each step says what it hands on and to whom. DELA's checks no longer pass a document that still has placeholders, a rule with no link, or a help page as a menu path. The newcomer check and the delegation answer name the right steps and cover all of them.

Faults confirmed in the code (each fixed with a test):
1. The typed "Process name" was replaced by the AI's title (docDraft: `body.title || answers.name`).
2. The category guess read "disclosure" as closing a matter (`/clos/` in guessLifecycle).
3. The quality check knew one exact placeholder; "[Add the Clio Manage menu path in your system]" and "[Add where this lives]" passed.
4. A step whose rule (for example "Family Code 2104") had no link passed the rule check, which looked only for words like "statute" in the step text.
5. The newcomer check got the steps unnumbered and miscounted (Step 8 for step 10).
6. Ask DELA allowed at most eight task lines, so steps 10 to 13 and the attorney's section were left out.
7. Tool notes from the separate firm tools list (TimeSolv) reached the chat and the draft after the firm profile listed other systems.
8. The firm profile's "Saved" message was cleared by the redraw right after it.
9. The live status line kept "DELA is checking your message" after the first answer of a new chat or a warning.
10. "only approved ones you may read" beside a selectable draft.
11. A help center home page used as a step's menu path.
12. The drafting rules had nothing on branches, filed against served, who signs, hand-back, or supervision; SOP steps had no handoff field on the page.

## Where
- Library, "New document", "Draft it with DELA" (lib/documents/ai.ts RULES and the SOP shape; app.ts docDraft).
- The document page: the step's "Details" gets "Hands on to" on an SOP too; the step tag "Handoff:"; Word, PDF, Markdown and web exports show it.
- Quality check (lib/documents/model.ts checkDoc): "No placeholders left", the rule check, "Each step says what it hands on".
- "Can someone new follow this?" (docNewcomer): numbered steps.
- Ask DELA (lib/ai/ask.ts WORKSPACE_RULES and readPlan; app.ts chat context): every step on one side, attorney steps always kept, where approval and posting happen.
- Profile, "Firm & verification", "Your firm profile for documents": the "Saved" message.

## When
On every new draft, every quality check and newcomer check, and every Ask DELA answer that splits work. Existing documents are checked again when opened, so old drafts with placeholders now show a suggestion.

## Why
Stacey's pilot goal: "the ai DELA needs to generate great playbooks that anybody who has never worked with the law firm can easily handle the task the attorneys assigns from the playbook." A check that says "Every check passes" on an unusable playbook is worse than no check.

## How it could go wrong
- The AI states law from memory to fill gaps. The rule stays: no deadline or rule from memory; a later stage it suspects becomes a "Check this" decision for the attorney, never a stated rule.
- More quality suggestions annoy attorneys with honest placeholders. They are suggestions, never "Required before approval".
- The filter on tool notes hides a tool the firm uses but did not list in the firm profile. The chat still sees the firm profile, and the firm adds the tool there.
- A member edits an older draft: the handoff field is empty, which is allowed.

## Help article
No new article; the Library article on the quality check gains one line on placeholders (docs/briefs/help-center-handoff-from-onboarding-chat.md lists it for the Help Center chat).

## Settings and switches it uses
None new. The newcomer check stays behind handoff_kit. No business number changes.

## Questions to make it better (answered by Claude, acceleration mode)
1. Should DELA add California law it was not told (tax returns, FL-144, Business and Professions Code 6450)? Answer: no. DELA never states law from memory. It now carries what the attorney said through every section, and where a legal procedure usually has a later stage or a duty the attorney did not mention, it adds one "Check this" decision point for the attorney.
2. Is a step's hand-on a new field? Answer: no new column; SOP steps use the handoff field workflows already have, shown as "Hands on to" in Details and as a "Handoff:" tag and export line.
3. Should placeholders block approval? Answer: no, a suggestion. A firm may approve a playbook before it knows a menu path; the page must just not say "Every check passes".
4. Should a rule with no link block? Answer: no, the existing suggestion, now also raised by a rule set on a step or on Timing.
5. How many task lines may the delegation answer give? Answer: up to 20 (one per step); every "Attorney decides" step is added to "Keep with an attorney" by code when the AI leaves it out.
6. Which systems win when the firm profile and the firm tools list differ? Answer: when the firm profile lists systems, only tool notes for those systems are used. With no systems listed, all notes are used as before.
7. Keep the typed process name? Answer: yes, always. The AI's title is only used when no name was typed.
8. A help center home page as a menu path? Answer: replaced by the placeholder in code, and the drafting rules say a help home page is never a menu path.

## Success looks like
- Server tests: the typed title is kept; "disclosure" is not closing; a reworded placeholder and "[Add where this lives]" raise "No placeholders left"; a step rule with no link raises the rule item; the newcomer input is numbered; readPlan keeps more than eight lines and adds missing attorney steps; tool notes filter by the firm profile; a help home page is not kept as a menu path; RULES carry the new lines.
- Browser: "Saved" shows on the Profile; an SOP step's Details has "Hands on to".
- ChatGPT recheck: check 44 run again on the same account, compared with the first report's scores.
