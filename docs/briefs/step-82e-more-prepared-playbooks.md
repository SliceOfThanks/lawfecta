# Feature brief: more than one prepared playbook for a pipeline attorney

Step: 82e (adds to Step 82b, the playbook prepared for a pipeline attorney)   Spec references: docs/briefs/step-82-admin-pipeline-connector.md (release 82b), migration 0162_pipeline_prefill.sql
Status: draft. Questions below carry Claude's recommended answer. Not built. Stacey 2026-12-27: "write the brief for more than one prepared playbook per attorney".

## Who
- Stacey (owner), in her own Claude or ChatGPT through the Lawfecta Team connector (/mcp/admin). Preparing a playbook stays owner only, as today.
- Michelle (the team role "Growth") sees the prepared playbooks on an attorney's record and on the Pipeline page. She does not prepare them (question 6).
- The attorney the playbooks are prepared for: any pipeline attorney, on any attorney plan. Freelancer and agency listings get none, as today.

## What
Today Dela AI prepares one playbook for each attorney, picked by a word in their practice area (Stacey's answer 5 on 2026-11-24: "One, chosen by practice area"). A firm with two practice areas, or a firm that would hire for intake and for billing, gets one playbook and so one reason to post a gig.

With this step the owner can prepare several playbooks for one attorney, each on a different subject:
1. The owner's agent reads the firm's public website once and names the playbooks to prepare from a list Stacey keeps in Settings (for example "family", "estate", "billing").
2. Dela AI drafts each one, to the same document standard and with the same clean-up as today, and keeps them waiting.
3. The first time the attorney opens Dela AI, each one goes into their own Library as a draft, marked "Prepared for you by Lawfecta from your public website" with every step marked as Dela AI's suggestion.
4. Each prepared playbook the attorney approves can start its own gig draft.

Done looks like: an attorney with two practice areas claims their listing and finds a prepared draft for each in their Library, and the team sees on the attorney's record which were opened, approved and turned into a gig.

## Where
- Lawfecta Team connector:
  - `playbook_prefill` gets a new optional field "playbooks": a list of keys from the setting pipeline.practice_playbooks. Left out, it works as today (one playbook, picked by practice area).
  - `playbook_prefill` "replace" replaces only the waiting playbook with the same key.
  - `gig_draft_from_playbook` gets an optional field "playbook" (the key). With one prepared playbook it works as today. With several and no key, it answers with the list and changes nothing.
  - `attorney_record` shows a list of prepared playbooks (title, key, waiting or delivered, opened, the document's status, gig suggested), where it shows one today.
- Admin area, "Pipeline" page (under Members): the attorney's row shows how many playbooks are prepared and how many were opened.
- The attorney's Library in Dela AI: one draft for each prepared playbook, each with the notice on top. Nothing new on the screen itself.
- Server: a new additive migration (the one-per-attorney index on pipeline_playbooks becomes one for each attorney and key), and the functions that today read "the" prepared playbook read a list.

## When
- Starts when the owner's agent calls `playbook_prefill`.
- Each playbook counts once against the daily cap (pipeline.prefill_per_day, 20 today). A call that would pass the cap prepares the ones that fit and says which were left out.
- Waiting playbooks are delivered the first time the attorney opens Dela AI with an attorney workspace. If the Library does not have room for all of them (att.playbooks_saved for the plan), the oldest are delivered first and the rest keep waiting, tried again each time the attorney opens the Library.
- "Playbook made" is recorded when the first one is prepared. "Playbook opened" is recorded the first time anyone at the firm opens any of them. The stuck rule "claimed and playbook not opened" clears at that same moment.
- A playbook that is still waiting can be replaced. Once it is in the attorney's Library it is theirs.

## Why
- For the attorney: a firm with more than one kind of work sees its own work in Dela AI from the first minute, with less to write before posting a gig.
- For Lawfecta: each approved playbook is a possible gig, so more prepared playbooks means more gigs and more hiring from the same outreach.

## How it could go wrong
- The same playbook is prepared twice: one for each attorney and key. A second call with the same key is refused unless "replace" is set, and the same request_id sent twice is kept once, as today.
- A flood of drafts fills a new attorney's Library: a new setting caps how many can be prepared for one attorney (question 2), and delivery never passes the plan's Library limit.
- The attorney's own playbooks are crowded out: prepared drafts count toward the Library limit like any other, so the cap for one attorney stays at or below the Free plan's limit.
- Cost: each playbook uses Lawfecta's own AI. The daily cap counts each playbook, not each call.
- A key that is not in the setting: the call is refused with the list of keys. Dela AI never makes up a subject.
- The website text does not cover a subject (a family law site and the key "billing"): the playbook is still drafted from the template, with every step marked as a suggestion. The check file reads one to see that nothing is invented about the firm (pilot check 82-4 covers this with a real firm).
- Client names or contact details in the website text: the same clean-up as today before the AI sees it and again on what the AI writes.
- Several notices offering "Post as a Flex Gig" at once: the offer shows only on the playbook the team named, and only after the attorney approves that one.
- An older version of the code after a rollback: it expects one row for each attorney. The migration keeps the old function names answering with the oldest prepared playbook, so going back does not break.
- The role is taken away, or the switch is turned off: every call checks both at that moment, as today.

## Help article
None for members: the notice on the prepared playbook already says what it is, and nothing on a member's screen changes. For the Lawfecta Team, add a section "Prepare more than one playbook for an attorney" to the team's Dela AI help article on the Team connector, hidden unless the switch pipeline_prefill is on. No help article in docs/help/articles mentions prepared playbooks today, so no existing article changes.

## Settings and switches it uses
- New setting pipeline.prefill_per_attorney: the most playbooks prepared for one attorney. Ships at 1, so nothing changes until Stacey raises it (proposed: 3).
- Existing setting pipeline.practice_playbooks: the list of subjects, each with a key, a name, what starts it and what done looks like. Stacey adds a subject there (for example "billing") in Settings, under "Pipeline".
- Existing setting pipeline.prefill_per_day (20): now counts each playbook.
- Existing setting att.playbooks_saved: the Library limit for the attorney's plan, read at delivery.
- Existing switch pipeline_prefill: off today, waiting for the lawyer's review of preparing content for people before they sign up. This step does not turn it on.
- No price and no fee.

## Questions to make it better
1. What should "more than one" cover: one playbook for each practice area, or other firm work too (intake, billing, marketing)? **Recommended: both.** The owner names keys from the list in pipeline.practice_playbooks, and Stacey decides what is on the list.
2. How many for one attorney at most? **Recommended: 3**, kept as the setting pipeline.prefill_per_attorney. It ships at 1 until Stacey says the number.
3. One call for several playbooks, or one call each? **Recommended: one call**, so the agent reads the website once.
4. If the attorney's Library has no room for all of them, deliver some or none? **Recommended: deliver what fits, oldest first**, and try the rest again later.
5. Is "Playbook opened" the first one opened, or all of them? **Recommended: the first one.** The record still shows each playbook's own state.
6. Should Michelle (Growth) be able to prepare playbooks too? **Recommended: not in this step.** It uses Lawfecta's AI budget and waits on the lawyer's review; it can become a setting later, like claim.growth_manages.
7. Should the gig offer show on every prepared playbook or only on one the team names? **Recommended: only the one named**, so the attorney is not pushed to post three gigs at once.

## Success looks like
Owner (stacey@lawfecta.com), in Claude with the Lawfecta Team connector, with pipeline.prefill_per_attorney set to 3:
- Preparing "family" and "estate" for one test attorney answers with two titles, both waiting.
- Preparing "family" again is refused and names the one that exists; with "replace" it is replaced and "estate" is untouched.
- A fourth key for the same attorney is refused with the cap in plain words. A key that is not on the list is refused with the list.
- With pipeline.prefill_per_attorney set to 1, a second playbook is refused, as today.
- `attorney_record` lists each prepared playbook with its own state.
- `gig_draft_from_playbook` with no key and two playbooks answers with the list; with the key "estate" it marks that one only.

Test attorney (stacey+test-attorney@lawfecta.com):
- Opening the Library shows both drafts, each with the notice "Prepared for you by Lawfecta from your public website" and every step marked as Dela AI's suggestion.
- Approving the "estate" playbook shows "Post as a Flex Gig" on it; the "family" playbook shows no such offer.

Owner (admin area, "Pipeline" page):
- The attorney's row shows 2 prepared and 1 opened, and the stage "Playbook opened".

Check the results:
- An attorney on the Free plan whose Library has room for one gets the oldest prepared playbook; the other is delivered after a playbook is deleted (owner prepares, test attorney opens).
- A member who is not on the team cannot reach either tool.
