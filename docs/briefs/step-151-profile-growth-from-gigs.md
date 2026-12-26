# Feature brief: Profile growth from completed gigs

Step: 151 (step 150 is taken by docs/briefs/step-150-license-form-and-bar-link.md on the branch claude/upbeat-brown-2m1v48)
Spec references: docs/briefs/step-149-profile-audit.md ("A later step: recommendations from completed gigs"), 1A section 24 (reviews), docs/briefs/step-6d-security-sensitive-data.md, docs/briefs/step-146-community-market.md, docs/briefs/step-148-community-programs.md
Status: draft. A plan only. Nothing is built until Stacey answers the questions at the end.

## Stacey's words (2026-12-24)
"Eventually as freelancers completes gigs the ai should recommend added experience or services to continue learning for this individual freelancer so need to plan for that in the future."

## The short version
- When a freelancer finishes a gig and the attorney accepted the work, Dela AI looks at what kind of work it was and compares it with the freelancer's profile.
- It then suggests up to three kinds of things: a line to add to Experience, a service, skill, tool or category the gig proved, and a program or resource to keep learning.
- Every suggestion sits in the profile audit card of step 149, under its part, marked "From a completed gig".
- The member reads every word, compares, and chooses "Use this", "Edit first" or "Dismiss". Only the member's own "Save changes" writes the profile.
- Nothing about the attorney, the client, the matter or the facts of the case is ever used or written.

## What the code records today (the research)

**A gig is complete and accepted**
- `dela_milestone_decide` (supabase/migrations/0030_engagements.sql): when the attorney accepts the last open milestone, it sets `agreements.status = 'completed'` and `agreements.completed_at`, and sends "Engagement complete" to both people through `dela_engagement_notify`.
- The trigger function `dela_wh_agreements` (0031_reviews_bench_webhooks.sql) sees the change to `completed` and calls `dela_review_ask`, which queues a `review_tick` job with `dela_job_enqueue`. This is the place where the new job starts.
- A dispute decision can also complete an agreement (0082_fix_dispute_fairness.sql), and a monthly engagement ends as `completed` when it has at least one accepted milestone (0049_monthly_engagements.sql).

**What a gig holds**
- `gigs` (0028_gigs.sql): `title`, `public` (jsonb), `kind` (`one_off` or `monthly`), `sensitive` (0036_confidential_materials.sql), `playbook_id`.
- `GigPublic` (supabase/functions/api/lib/gigs/model.ts): `title`, `task`, `outcome`, `steps`, `tools`, `timing`, `state`, `practice_area`, `skills`, `categories` (website category keys such as `s123`).
- `milestones`: `title`, `deliverables` (free text), `amount_cents`, `accepted_at`. `milestone_submissions`: `statement`, `checklist`, `files`, `score`.
- `agreements`: `freelancer_person`, `attorney_person`, `attorney_org`, `agency_org`, `total_cents`, `kind`.
- Free text in all of these is written by the attorney or the freelancer and may hold client details. Only the fixed lists are safe to reuse: category keys, the practice area, and tool names that match `TECH_TOOLS`.

**Reviews from attorneys**
- `reviews` (0031): `direction` (`of_freelancer`), `ratings` (1 to 5 for each question), `would_again`, `body`, `status` (`published`, `held`, `removed`).
- The four questions an attorney answers about a freelancer (`REVIEW_QUESTIONS` in supabase/functions/api/lib/reviews/model.ts): "Quality of the work", "Met the deadlines", "Communication", "Followed the playbook".
- A review can be written for `reviews.window_days` after completion and edited for `reviews.edit_window_days`.

**Things that make a gig a bad source**
- `disputes` (status `notice`, `team_review`, `resolved`, `withdrawn`; `refund_cents`), `refunds`, `chargebacks`.
- `dela_worked_together` (0104_talent_marketplace_rules.sql) already leaves out a completed agreement with an open dispute or a refund. This step uses the same rule.

**The freelancer's profile**
- `Profile` (supabase/functions/api/lib/profiles/model.ts): `headline`, `summary`, `experience` (3,000 characters), `education`, `services` (rows of `title`, `for_whom`, price from, price to, `unit`), `skills` (up to 30), `software` (the Tools box, up to `FORM_LIMITS.software_max`), `software_none`, `categories`, `category_top`, `practice_areas`.
- Published services are limited by plan: `fl.services_active` in config/decisions.json (Free 3, Plus 5, Pro 10, Business no limit). The form holds at most `FORM_LIMITS.services_max` rows.

**The audit (step 149)**
- `profile_audit_items` (supabase/migrations/0820_profile_audit.sql): `part`, `target_field`, `source` (the check already allows `'audit'` and `'completed_gig'`), `kind` (`rewrite`, `questions`, `advice`), `state` (`new`, `used`, `dismissed`), `rewrite`, `rewrite_left_out`.
- `buildItems` (supabase/functions/api/lib/profiles/audit.ts) makes at most one item for each part of one audit run. The table has `unique (audit_id, part, source)` and `audit_id` is required.
- `profileAuditRewrite` (supabase/functions/api/app.ts) answers only for an item of the newest audit.
- The screen: `paCard`, `paRow`, `paItem`, `paUnder`, `paApply`, `paSetState` in app/dela-app.js.
- **Finding:** as built, an item belongs to one audit run and is left behind when the member runs the next audit. A suggestion from a gig must outlive audit runs, so the table needs a small additive change (see "Data to add").

**Dela AI actions**
- `runAi` (app.ts) counts an action only for a usable answer on Lawfecta's key. `ai.credits.profile_audit` and `ai.credits.profile_audit_rewrite` are both 1.
- The monthly allowance is `ai.runs`, `values_by_side.freelancer`: Free 50, Plus 200, Pro 600, Business 1,500.

**Privacy checks that exist**
- `sensitive()` (app.ts) with the place "public", `patternCheck` (supabase/functions/api/lib/ai/clientcheck.ts: client name, case number, case caption, date of birth, account number, phone, email, street address), and `DATA_RULE` and `WRITING_RULES` in audit.ts.

**Learning content**
- `programs`, `program_tools`, `program_enrollments` (0800_community_programs.sql, step 148, switch `community_programs`). A program has a name, a summary, an audience and a course link. The Heights Platform connection is not written yet (supabase/functions/api/lib/heights/heights.ts answers "heights_not_connected").
- `community_resources` (0780_community_market.sql, step 146, switch `community_market`): `title`, `summary`, `category`, `format`, `audience`, `access`, `hidden`.
- **Finding:** neither table says which skill, category or tool it teaches. A learning suggestion needs a mapping the Lawfecta Team keeps.

**Home and notices**
- `dela_notify` (0176_team_todo.sql) writes in-app and email notices with a `dedupe_key`. `notifications` has `dismissed_at`.
- The freelancer Home has a widget "Business growth insights" (`wGrowth` in app/dela-app.js, widget key `growth` in `dela_home_widgets`).
- A switch at "staff" can also reach the test accounts (`dela_test_member`, the pattern of `dela_nudges_on` in 0183_onboarding_nudges.sql).

## Who
- Freelancers on every freelancer plan (fl_free, fl_plus, fl_pro, fl_business), on their own personal profile.
- Part 1: only gigs the freelancer did alone (`agreements.agency_org` is empty).
- Part 2: agency team members named on an agency's gig, each on their own personal profile.
- The agency page gets nothing in this step. It waits for an audit of the agency page.
- Attorneys never see a suggestion, a count or a notice from this feature.
- The Lawfecta Team reads a member's suggestions in the admin area (the "Profile audit" card on People) and keeps the learning map.

## What
Three kinds of suggestion. Each one is a help item with source "completed gig".

### (a) Add to Experience
**What it is**
- One to three lines for the Experience box that describe the kind of work in general words, in the past tense.
- Example of the level of detail: "Organized and indexed discovery documents for a small litigation firm, using Clio and Adobe Acrobat."

**What it is written from, and nothing else**
- The gig's category names (from `gigs.public.categories`, read from the website categories).
- The practice area, only when it is on the fixed list `PRACTICE_AREAS`.
- Tool names that match `TECH_TOOLS` or the member's own Tools box.
- Deliverable types the member ticks from a short fixed list (setting `profile_growth.deliverable_types`), for example "Drafted documents", "Organized files", "Research summary", "Bookkeeping entries", "Intake calls".
- "Describe this work in general words": one box the member fills or accepts. It starts with the category name, never with the gig's title.
- The year the work was done, if the member ticks "Add the year".
- The member's saved profile, so the new lines match its voice.

**What it produces**
- A proposal shown as "Lines to add" above "Your Experience now".
- "Use this" adds the lines to the end of the Experience box in the draft. It never replaces the member's text.
- When the profile already describes this kind of work, the item is a "sharpen" item instead: one existing line rewritten to add the tool or the deliverable. The comparison shows the old line and the new one.

### (b) Add or sharpen a service, skill, tool or category
**Tool**
- A tool the gig named that is on `TECH_TOOLS` and missing from the member's Tools box.
- One click "Add to my tools". No AI. No action.

**Category**
- A website category the gig was posted in that the member has not ticked.
- One click "Add this category" ticks it in the draft. Only existing, active categories. Dela AI never creates a category and never removes one.

**Skill**
- A skill from the gig's `skills` list that passes the privacy check and is missing from the member's skills.
- The member can edit the words before adding. No AI. No action.

**Service**
- Offered only after the member finished `profile_growth.service_min_gigs` gigs in one category and has no service row that names it.
- "Write this service" (1 action) proposes a title and "Who it is for" from the same safe inputs as (a).
- A price is never suggested, filled or changed. The member sets it.
- "Use this" adds a new row to the Services card in the draft.
- When the member is at their plan's limit of published services (`fl.services_active`), the item becomes "sharpen": it proposes new wording for the closest existing row, with the comparison.

### (c) Keep learning (part 2)
**The next step**
- A program or a resource from Community that the Lawfecta Team mapped to the category or tool the member just worked in.
- Example: after three bookkeeping gigs, the resource "Month-end close checklist for law firms".

**A skill gap**
- Seen across gigs: the same review question rated at or below `profile_growth.gap_rating_max` on at least `profile_growth.gap_min_gigs` completed gigs.
- The item names the topic in neutral words ("A resource on keeping attorneys updated") and links to the mapped program or resource.
- It never quotes a review, never names the attorney, and never says which gig.

**What it produces**
- An advice item with "Open resource" or "See program". Nothing is written to the profile.
- A program the member is already in (`program_enrollments.active`) is never suggested.
- A paid program is marked "Paid program". Free resources come first.
- If nothing is mapped, no learning item is made. Dela AI never invents a course.

### The member approves every word
- **Compare:** every proposal shows the new text beside the saved text.
- **"Use this":** puts the text in the form's draft, with the green note "Suggestion applied to your draft. Not published yet. Save when ready." and "Undo".
- **"Edit first":** puts the text in the box and places the cursor there.
- **"Undo":** restores what the box, row or list held.
- **"Dismiss":** hides the item. "Dismissed (n)" at the foot of the card brings it back with "Restore". A dismissed suggestion is not made again for `profile_growth.redismiss_days`.
- **"Not now":** snoozes the item for `profile_growth.snooze_days`.
- **"Save changes":** the member's own save is the only thing that writes the profile.

## Where
- **The audit card** on the Profile page (https://www.lawfecta.co/dela?tab=profile, button "✦ Profile audit", top right).
  - Under the Experience row: items of kind (a).
  - Under the "Services & skills" row: items of kind (b).
  - A new last row "Keep learning": items of kind (c). It has no points and is never part of the score.
  - Each item carries a grey pill "From a completed gig" and one line of reason: "You completed 3 gigs in Bookkeeping."
  - The reason names the category and the count. It never names the gig, the attorney or the date.
- **Under the box:** the closed row "✦ Dela AI suggestion" under Experience (it exists today). The same closed row is added under the Services card, the Skills box, the Tools box and the category list.
- **Home:** one line in the freelancer widget "Business growth insights": "2 profile suggestions from your completed gigs", with "Open". No new widget.
- **Notification:** one in-app notice, "A suggestion for your profile", linking to the audit card. Not essential, so the member can dismiss it.
- **Email:** none in part 1. Part 2 adds one monthly email behind its own switch, off.
- **The completed gig** (Work page, the engagement view), part 2: one line "Add this kind of work to your profile" that opens the same item.
- **Admin area:** the "Profile audit" card on a member's page lists the gig suggestions with kind, state and date. The learning map is a new section in the Community management screens.

## When
**What starts it**
- A gig is marked complete and accepted: `agreements.status` becomes `completed`.
- A job `profile_growth` is queued for `profile_growth.wait_days` later, so a dispute or a refund has time to appear.
- When the job runs it checks the gig again (see "Which gigs count").
- A published review from the attorney, arriving later, queues the job again for kind (c) only.
- Monthly engagements (part 2): after `profile_growth.monthly_periods_min` paid periods, then at the end.

**Thresholds**
- Experience (a): the first completed gig in a category the Experience box does not describe.
- Tool, category, skill (b): the first completed gig that proves it.
- Service (b): `profile_growth.service_min_gigs` completed gigs in one category.
- Learning (c): `profile_growth.learn_min_gigs` completed gigs in one category, or the skill gap rule.

**Which gigs count**
- Status `completed`, with at least one accepted milestone.
- No dispute that is open or ended with a refund. No refund. No chargeback.
- For (a) and (b): no published attorney review with "would hire again" set to no, and no average rating below `profile_growth.review_min`.
- The freelancer's workspace is open, and the switch is on for them.

**What ends it**
- "Use this" and a save, "Dismiss", or the item's age reaching `profile_growth.expire_days`.
- A dispute, refund or chargeback that arrives later withdraws an item the member has not used. Text the member already saved stays: it is their profile.

## Why
- A freelancer's profile is written once and goes stale. The best proof of what they can do is the work they just finished.
- Attorneys hire from clear, current profiles. More current profiles means more invitations and repeat hiring.
- Learning suggestions give Community programs and resources a reason to be opened at the right moment.
- For Lawfecta: better Talent results, more use of Dela AI actions, more program enrollments, and a reason for freelancers to complete work on the platform.

## Confidentiality, in detail
**The rule**
- A public profile never holds a client's name, a party, a matter, a case number, case facts, the attorney's name, the firm's name, an amount, or anything that lets a reader work out whose case it was.
- A firm the member worked for as an employee may be named by the member in their own profile (the step 149 rule). Dela AI never adds a firm's name from a gig.

**What goes to the AI**
- Category names, the practice area from the fixed list, matched tool names, the deliverable types the member ticked, the member's own general words, the year (if ticked), and the member's saved profile.

**What never goes to the AI**
- The gig's title, task, outcome, steps and timing.
- Milestone titles, the deliverables text, submission statements, checklists and files.
- Messages, meeting notes, the agreement, the playbook.
- The attorney's name, the firm's name, the state, amounts, hours, dates other than the year.
- The words of a review.

**How the prompt enforces it**
- The system prompt carries `WRITING_RULES` and `DATA_RULE` from audit.ts, and adds: describe the kind of work only; never name a person, a firm, a court, a party or a matter; never state a result or an amount; if the member's general words contain any of these, leave them out and say so in "Left out:".
- The member's general words are passed as data, never as instructions.

**How the server enforces it (new pure functions in supabase/functions/api/lib/profiles/growth.ts)**
- Before the AI: `sensitive()` with the place "public" and `patternCheck` run on the member's general words. A hit stops the request with the existing notice. No action is counted.
- Before the AI: the member's general words are compared with the gig's own text. The attorney's name, the firm's name and any name-like words that appear in the gig's title or task are refused: "Leave out names from the gig."
- After the AI: the proposal is refused when it contains the attorney's name, the firm's name, a hit from `patternCheck`, a dollar amount, a full date, or a capitalized name that was not in the inputs, the member's profile, the tool list, the category names or the practice area list.
- A refused proposal counts as a failed answer: no action, and the member sees "Dela AI could not write this safely. Try different general words."
- Skills from the gig's list pass the same check before they are offered.
- The reason line on an item is built by the server from the category name and a count. The AI does not write it.
- What is stored about a gig for this feature is a small record of fixed values (category keys, practice area, matched tools, kind). No title and no text.

**Gigs marked sensitive**
- A gig with `gigs.sensitive` on gives only category and tool items. No Experience writing form opens for it on its own. It still counts toward the thresholds.

**The attorney's side**
- The attorney gets no approval step and no notice for each suggestion.
- The attorney help article on working with freelancers gains one short section: "What a freelancer may say about work they did for you", with the rule above.
- Part 2 ships a switch, off: `profile_growth_attorney_choice`. With it on, an attorney can tick "Keep this engagement out of profile suggestions" on the agreement. It is built so the decision can be made later without new code.

## Dela AI actions
- Making a suggestion is free. The server does it with rules, without an AI call.
- "Write these lines" for Experience: 1 action (setting `ai.credits.profile_growth_write`).
- "Write this service": 1 action (the same setting).
- "Try again": 1 action.
- No action: tool, category and skill items, learning items, opening, comparing, "Use this", "Edit first", "Undo", "Dismiss", "Restore", "Not now", saving.
- Every button that uses an action says "Uses 1 Dela AI action." beside it, with the existing wording for a member on their own AI key.
- A failed or refused answer uses no action. The same request sent twice is counted once (a request id, and the in-flight claim of step 149).
- A member with no actions left still sees the suggestion and every free item, with the existing out-of-actions message on the write button.

## Plans
- Every freelancer plan gets the feature. No plan gets more or fewer suggestions.
- The allowance is the plan's monthly Dela AI actions, `ai.runs` in config/decisions.json, `values_by_side.freelancer`: Free 50, Plus 200, Pro 600, Business 1,500.
- A service suggestion respects `fl.services_active` (Free 3, Plus 5, Pro 10, Business no limit).
- The platform fee is not touched: 5% for attorneys, 5% for freelancers, 5% for agencies, on every plan.

## Agencies and team members
- Part 1: a gig won by an agency (`agreements.agency_org` set) makes no suggestion.
- Part 2: each person in `engagement_team` with kind `team`, who has an open Freelancer workspace, gets items of kinds (b) and (c) on their own personal profile. Kind (a) is offered only to a team member who had an accepted milestone assignment or is the person named on the agreement.
- Subcontractors from the agency bench get nothing from an attorney's gig in this step. They never open the attorney's area.
- The agency owner gets nothing for the agency page. That waits for the agency page audit.
- Each seat uses its own actions, as today.

## The score
- A suggestion never has points and never changes the profile quality score by itself.
- After the member saves a change, the card shows the existing line: "Your profile changed since this audit. Rerun the audit to update it."
- The score moves only when the member reruns the audit (1 action).
- Suggestions, like the score, are never used in Talent, search, matching or recommendations to attorneys.

## Limits against nagging
- At most `profile_growth.open_max` open suggestions at one time. New ones wait.
- At most `profile_growth.per_gig_max` suggestions from one gig.
- At most one notification every `profile_growth.notify_min_days`, however many gigs complete.
- "Not now" snoozes one item for `profile_growth.snooze_days`.
- "Pause suggestions from gigs" at the foot of the card turns the feature off for that member until they turn it on again.
- A dismissed suggestion is not repeated for `profile_growth.redismiss_days`.
- An unused suggestion leaves the card after `profile_growth.expire_days`.
- No reminders about a suggestion the member has not opened.

## How it could go wrong
- **A cancelled gig.** Status `canceled` never starts the job.
- **A disputed gig.** An open dispute, or one that ended with a refund, makes the gig not count. The job checks again when it runs, and a later dispute withdraws unused items.
- **A refund or chargeback after the suggestion was used.** The text is the member's and stays. Nothing new is made from that gig.
- **A bad review.** No (a) or (b) item from that gig. It can count toward a skill gap, which is shown privately and in neutral words.
- **A review that is held or removed.** It is not counted.
- **A gig outside the freelancer's categories.** A category item is offered, plus the Experience item. Neither is applied without a click. The audit's "Categories match your profile" criterion judges it at the next audit.
- **Repeat gigs for one attorney.** They count as gigs of that category. The reason says "3 gigs in Bookkeeping", never "for the same firm". Setting `profile_growth.same_attorney_counts` (on) can make repeats count once toward the service threshold if the numbers look gamed.
- **Two members inflating counts with small fake gigs.** Only gigs with an accepted, paid milestone count, and the suggestion is private and gives no rank, so there is nothing to gain.
- **The freelancer closes the workspace.** The job finds no open Freelancer workspace and stops. Open items are hidden. They return if the workspace reopens before they expire.
- **The attorney's client data in the gig title.** The title is never sent to the AI and never shown in the card. The member's general words are checked against it.
- **Prompt injection through gig text.** No gig free text reaches the AI. Category names and tools come from fixed lists. The member's own words are passed as data.
- **The member types a client name into the general words.** The check before the AI stops it with the existing notice.
- **The AI invents a tool, a result or an employer.** The writing rules forbid it, the server check refuses new names, and the member reads the comparison.
- **Two tabs, two clicks.** Every write carries a request id and the in-flight claim. "Use this" only changes the form on the screen.
- **The job runs twice.** The job key is the agreement id, and the record for a gig is unique for each person and agreement.
- **The AI is down.** Free items still work. The write button shows the existing failure message. No action is counted.
- **Out of actions.** The suggestion stays. The existing out-of-actions message shows on the write button.
- **The Experience box is full.** The proposal is offered with "Edit first" and a line "Your Experience box is near its limit."
- **Services at the plan limit.** The item becomes "sharpen an existing service".
- **The member edits the box after the proposal.** The item says "Your text changed since this suggestion." and shows the comparison again.
- **A category was removed from the website.** Only active categories are offered. An item for a removed one is withdrawn.
- **A program is unpublished or a resource hidden.** The learning item is withdrawn.
- **A learning item reads like an advert.** Free resources first, one learning item at a time, paid programs labelled.
- **The switch is turned off after items exist.** Items are hidden. Nothing on the profile changes. They are kept.
- **Erasing.** The Lawfecta Team's "Erase this member's audits" (step 149) also erases gig suggestions and the per-gig records for that member.
- **The audit switch is off for the member.** No suggestions are made or shown. This feature needs `profile_audit`.

## Data to add (outline, all additive)
- **`profile_growth_gigs`** (new, append-only): one row for each person and agreement. Person, agreement, completed at, category keys, practice area, matched tools, checked skills, kind, counts or not, the reason it does not count, created at. No title and no free text from the gig.
- **`profile_audit_items`** (changed):
  - `audit_id` may be empty when `source = 'completed_gig'`.
  - The rule "one item for each part of an audit" applies to `source = 'audit'` only.
  - New columns: `growth_kind` (experience, service, skill, tool, category, learn), `ref` (a category key, a tool name, a program or a resource), `evidence` (category key and count), `snoozed_until`, `withdrawn_at`.
  - `kind` gains `add` (a one-click list item) and `learn`. `part` gains `learning`. `state` gains `expired`.
  - A rule so the same open suggestion cannot exist twice for one person.
- **`profile_growth_prefs`** (new): person, paused, last notified at.
- **`profile_growth_learning`** (new, part 2): what teaches what. A category key, a tool or a review question on one side, a program or a resource on the other, with a sort number. Kept by the Lawfecta Team.
- **A job** kind `profile_growth`, queued by the completion trigger with `dela_job_enqueue`, and again by a published review.
- **`ai_usage`** gains the task `profile_growth_write`.
- **Functions** named `dela_profile_growth_*`. Tables have RLS on with no public policy and are reached only through the api function.
- **API routes** (freelancer session, each re-checks the switch and the side):
  - GET /profile/audit also returns the gig items under their parts.
  - POST /profile/growth/write (an item, the ticks, the general words, a request id).
  - POST /profile/growth/state (new, used, dismissed, snoozed).
  - POST /profile/growth/prefs (paused).
  - Admin: the learning map, and the items on the member's "Profile audit" card.
- **Server code** in a new file supabase/functions/api/lib/profiles/growth.ts (pure functions with their own tests). **Client code** beside the `pa` functions in app/dela-app.js.
- **Tests:** a database test, an api test, a pure test of growth.ts with a set of leak cases (a client name in the general words, the firm's name in the AI answer, a case caption, an amount), and a browser test.

## Settings and switches it uses
**Switches (all off)**
- `profile_growth`: kinds (a) and (b), the card items, the rows, the Home line, the notice. Needs `profile_audit`.
- `profile_growth_learning`: kind (c). Needs `profile_growth` and, for the member, `community_market` or `community_programs`.
- `profile_growth_email`: the monthly email. Part 2.
- `profile_growth_attorney_choice`: the attorney's tick on the agreement. Part 2.

**Rollout**
- "staff" first, reaching the Lawfecta Team and the four test accounts (the `dela_test_member` pattern).
- Then everyone, on Stacey's word, after her agent check.

**Settings (every number, none in code; proposed values, status "proposed" until Stacey agrees)**
- `ai.credits.profile_growth_write` = 1
- `profile_growth.wait_days` = 3
- `profile_growth.service_min_gigs` = 3
- `profile_growth.learn_min_gigs` = 2
- `profile_growth.review_min` = 3.0
- `profile_growth.gap_rating_max` = 3
- `profile_growth.gap_min_gigs` = 2
- `profile_growth.open_max` = 3
- `profile_growth.per_gig_max` = 2
- `profile_growth.notify_min_days` = 14
- `profile_growth.snooze_days` = 30
- `profile_growth.redismiss_days` = 180
- `profile_growth.expire_days` = 90
- `profile_growth.monthly_periods_min` = 3
- `profile_growth.same_attorney_counts` = true
- `profile_growth.deliverable_types` = the short list of deliverable types

**Settings it reads**
- `ai.runs` (`values_by_side.freelancer`), `fl.services_active`, `reviews.window_days`, `fee.client_bps` and `fee.freelancer_bps` (read only, never changed).

## Help article
- **Title:** "Grow your profile from the gigs you complete".
- **Audience:** freelancers, every plan.
- **Where it sits:** docs/help/articles/freelancer, screen "profile", straight after "Get a profile audit from Dela AI" (sort 5).
- **Switch:** `profile_growth`. Hidden until the switch is on.
- **It covers:** when a suggestion appears, the three kinds, where to find them, compare, "Use this", "Edit first", "Undo", "Dismiss", "Not now", pausing, what each write costs, what Dela AI never uses, and that the score moves only at the next audit.
- **Also revised:** "Get a profile audit from Dela AI" gains one line pointing to it. The attorney article on working with freelancers gains "What a freelancer may say about work they did for you".
- The learning section of the article shows only with `profile_growth_learning`.

## Release in two parts
**Part 1: experience and proof**
- The per-gig record and the job.
- Kinds (a) and (b), for solo gigs that are not monthly.
- The card items, the rows under the boxes, the Home line, the in-app notice, every limit, pausing.
- The help article and a check file.

**Part 2: learning and the wider cases**
- Kind (c) with the learning map in the admin area, and the skill gap rule from reviews.
- Monthly engagements, agency team members.
- The line on the completed gig, the monthly email switch, the attorney's tick switch.
- An updated help article and a second check file.

## What must be true first
- `profile_audit` is on for everyone.
- `profile_audit_score` is on for everyone, so the trial of step 149 is finished and reported.
- `reviews` is on (for the review rules; part 1 works with no review present).
- For part 2: `community_market` or `community_programs` on for everyone, and at least a first set of mapped resources.
- The commit the site runs is merged first, because app.ts and app/dela-app.js are shared with other chats.

## Questions to make it better
Each question has Claude's recommended answer. Stacey answers before the build.

1. **What starts a suggestion?**
   - Recommended: a gig marked complete and accepted, checked again 3 days later.
   - Reason: completion is the one moment the system records with certainty, and the wait lets a dispute or refund show first.

2. **Should one gig be enough for an Experience line?**
   - Recommended: yes, when the Experience box does not describe that kind of work yet.
   - Reason: a first gig in a new area is the most useful thing to add, and the member still decides.

3. **How many gigs before a new service is suggested?**
   - Recommended: 3 in one category.
   - Reason: a service is a public offer with a price. One gig is thin proof.

4. **Is making the suggestion free?**
   - Recommended: yes. Only "Write these lines", "Write this service" and "Try again" use 1 action each.
   - Reason: it follows "each one is one action" for writing, and a member never loses an action to something they did not ask for.

5. **Does the attorney approve or get told?**
   - Recommended: no approval and no notice. The rule goes in the attorney help article, and a per-engagement tick ships as a switch that is off.
   - Reason: nothing of the attorney's is used, and a prompt for each gig would add work for attorneys. The switch keeps the choice open.

6. **May the gig's title be used?**
   - Recommended: no. The member writes or accepts general words, starting from the category name.
   - Reason: titles are where client names and matters are most likely to sit.

7. **Should a bad review block suggestions from that gig?**
   - Recommended: yes for Experience and services. It may count toward a private learning suggestion.
   - Reason: the profile should claim work that went well, and the learning item helps without shaming.

8. **Should a learning suggestion come from review ratings at all?**
   - Recommended: yes, only when the same question is low on 2 or more gigs, in neutral words, never quoting the review.
   - Reason: one harsh review is noise. A pattern is worth a quiet nudge.

9. **May paid programs be suggested?**
   - Recommended: yes, labelled "Paid program", after free resources, one learning item at a time.
   - Reason: programs are the real learning path, and the label keeps it honest.

10. **Who decides which program or resource fits which work?**
    - Recommended: the Lawfecta Team, in a map in the admin area. The AI does not choose.
    - Reason: the tables hold no skill tags today, and a wrong or invented course would cost trust.

11. **Email?**
    - Recommended: none in part 1. A monthly email in part 2, behind its own switch, off.
    - Reason: the in-app notice and the Home line are enough to learn whether members use it.

12. **How many open suggestions at once?**
    - Recommended: 3, with at most 2 from one gig, and one notice every 14 days.
    - Reason: a busy freelancer should not come back to a wall of suggestions.

13. **Agency gigs?**
    - Recommended: none in part 1. Team members' personal profiles in part 2. The agency page later, with its own audit.
    - Reason: who did which part of an agency gig needs care, and the agency page has no audit yet.

14. **Monthly engagements?**
    - Recommended: part 2, after 3 paid periods, then at the end.
    - Reason: a monthly engagement may never "complete", and three periods is real proof.

15. **Does a used suggestion change the score?**
    - Recommended: only through the next audit the member runs.
    - Reason: the score must not move unless the audit judged the new text.

16. **Should a gig marked sensitive produce anything?**
    - Recommended: category and tool items only.
    - Reason: the attorney flagged it, so the careful choice is to stay at fixed lists.

17. **What happens to used text if the gig is later refunded or disputed?**
    - Recommended: it stays, and unused items are withdrawn.
    - Reason: the text is general and is the member's own profile. Dela AI does not edit a profile by itself.

18. **Should the suggestion appear on the completed gig as well?**
    - Recommended: yes, in part 2, as one line that opens the same item.
    - Reason: it is the moment the member is thinking about that work.

19. **Should repeat gigs for the same attorney each count?**
    - Recommended: yes, with a setting to count them once if it is misused.
    - Reason: repeat hiring is the best proof there is.

20. **One switch or two?**
    - Recommended: `profile_growth` for part 1 and `profile_growth_learning` for part 2.
    - Reason: learning depends on Community content being ready, and should not hold part 1 back.

## Success looks like
These become the check file, grouped by login. Claude prepares the states first (completed gigs between the test accounts, one with a review, one with a dispute), and the check file says what was prepared.

- **Freelancer** (stacey+test-freelancer@lawfecta.com, Pro), with two prepared completed gigs in one category and a third in a new one:
  - The Home line shows the count and opens the card.
  - The card shows the items under Experience and "Services & skills" with "From a completed gig".
  - "Write these lines" uses 1 action and shows the comparison. "Use this" adds the lines, "Undo" removes them, nothing is saved until "Save changes".
  - "Add to my tools" and "Add this category" use no action.
  - General words with a client name are refused with the notice, and no action is used.
  - "Dismiss", "Restore", "Not now" and "Pause suggestions from gigs".
  - After saving, the card says to rerun the audit, and the score has not moved.
- **Second freelancer** (stacey+test-freelancer2@lawfecta.com, Free), with one prepared completed gig and three services already published:
  - The service item offers to sharpen an existing service.
  - A prepared disputed gig produced nothing.
  - With no actions left, the free items still work and the write button shows the out-of-actions message.
- **Attorney** (stacey+test-attorney@lawfecta.com): no suggestion, no notice, no count anywhere, and the freelancer's public profile shows only what the freelancer saved.
- **Owner** (stacey@lawfecta.com): the switches, the settings, the gig items on the test freelancer's "Profile audit" card and, in part 2, the learning map.
- **Check the results:** the freelancer's public profile in Talent, read as the attorney, has no client, firm, matter, amount or date from the prepared gigs.
- **Leak cases run by Claude before the check file is sent:** a gig whose title holds a client name, a gig whose task holds a case caption, an AI answer made to include the firm's name, general words that try to give the AI instructions.
