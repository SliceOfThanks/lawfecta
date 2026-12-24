# Feature brief: Profile audit by Dela AI

Step: 149   Spec references: docs/briefs/step-149-sources/quality-and-positioning-handoff.txt (what a good profile says), docs/briefs/step-149-sources/scoring-rubric.txt (the levels and their anchors), the Profile page of steps 128 to 130g
Status: approved to build (Stacey 2026-12-24: "Build and send a swarm of as many sub agents and reviewers and testers as needed to get this done asap")

This is the one clean brief. The earlier versions of this file (the first plan, four mock-up rounds and the review before the build) are in git history; everything Stacey decided in them is written here. Mock-up: https://claude.ai/artifact/Cs936weRkJuRR3X2CoDHvg

## Stacey's decisions, in her words (2026-12-24)
- "I want to keep the current profile layout and just adjust for profile audit."
- "Each section of the profile audit should be collapsed and then expanded."
- "Sections that they haven't added anything it should say nothing there or something like that and recommend they complete. Each audit run should use a Dela action so it needs to note that."
- "The audit is too basic and not helpful, gives general info instead of helping them complete it or giving a rewrite and then then can click to use it / fill it. ... Also no score?"
- "Adopt your recommendations but let's work on scoring." (the second hand-off and the rubric)
- "It doesn't go over section by section now looks like all experience? Experience should be the most extensive but can't omit others."
- "It looks good." (the section-by-section mock-up and the weights)
- "One action covers the audit and its rewrites: no each one is one action. This is a 'clear price'."
- "Plans: every freelancer plan: yes and they get an Dela action allocation per month, free is very throttled (50/mo)."
- "Eventually as freelancers completes gigs the ai should recommend added experience or services to continue learning for this individual freelancer so need to plan for that in the future."

## Who
Freelancers on every freelancer plan (fl_free, fl_plus, fl_pro, fl_business), on their own personal profile. Not attorneys and not the agency page in this step. The Lawfecta Team can read a member's audit in the admin area for support. Attorneys never see an audit or a score.

## What
A freelancer asks Dela AI to review their saved profile. The audit goes section by section, says how clearly each section answers what an attorney wants to know, and helps the member fix it: a rewrite made from facts already in the profile, or a few questions and then a draft from the answers. The member reads the proposed text beside their own, uses it or not, and saves the profile themselves. Nothing is written to the profile, published or changed in Talent by the audit.

### The parts and what is judged
Six parts, in the page's order. Each criterion gets one level: 0 Missing, 1 Vague, 2 Useful, 3 Strong. A short answer can be Strong. Length is never rewarded. The anchors for each level are in the rubric source file; the names members read are the labels below.

| Part (label) | Criterion id | Label on the screen | Weight | Boxes it reads |
|---|---|---|---|---|
| Headline | h1 | Your role | 7 | headline |
| Headline | h2 | Service or specialty | 8 | headline, summary, experience, services, categories |
| Summary | s1 | Who you help | 5 | summary |
| Summary | s2 | The problem you solve | 8 | summary |
| Summary | s3 | What you offer | 7 | summary, services |
| Experience | e1 | Specific work and deliverables | 12 | experience, summary |
| Experience | e2 | When to engage you | 7 | experience, summary |
| Experience | e3 | How you do the work | 7 | experience, summary |
| Experience | e4 | How you work with the attorney | 8 | experience, summary |
| Experience | e5 | Proof behind your services | 6 | experience, education |
| Services & skills | k1 | Categories match your profile | 6 | categories, skills, services, headline, summary, experience |
| Services & skills | k2 | Tools with what you do in them | 4 | software, summary, experience |
| Education | d1 | Training and credentials | 5 | education |
| Whole profile | p1 | Everything agrees | 5 | every box above |
| Whole profile | p2 | Easy to read | 3 | headline, summary, experience, education |
| Whole profile | p3 | Role and review | 2 | headline, summary, experience |

The weights add up to 100 and live in the setting profile_audit.weights. Experience is the largest part (40).

"Not applicable": k2 when the member ticked that they use no tech tools (software_none) and names none; d1 when the member marked Education "Nothing to add". A not applicable criterion leaves the total (score = 100 x earned / applicable weight), so such a member can still reach 100.

Four integrity checks sit outside the points: g1 supported factual claims, g2 scope, role and categories, g3 confidentiality and privacy, g4 authorization and boundaries. Each is "clear" or "review" with a one-line note and the part it concerns. A check in "review" is shown first in its part as "High priority", and while one is open the number is not shown ("Clear up 1 item to see your score."). A freelancer may be a licensed attorney: saying so is never a reason to flag; only a contradiction inside the profile is.

From the review of the rubric (2026-12-24): a law firm or company the member worked for or contracted with is an employer, may be named, and is never a reason for a check or left out of a rewrite; the names of people or companies a firm represented, parties, matters and case facts are what the confidentiality check looks for. Level 0 on "Everything agrees", "Categories match your profile" and "Role and review" reads "Needs fixing" on the screen. A rewrite may come with one line "Left out: ..." saying what Dela AI left out and why.

Not judged, and the card says so: photo, rates and prices, availability, meeting hours, the LinkedIn check, documents, reviews. Never judged: years alone, school prestige, writing fluency alone, anything about the person rather than the text.

### The score
- The server works out the number from the levels and the weights. The AI never returns a number.
- Bands (setting profile_audit.bands): below 40 "Getting started", 40 to 64 "Taking shape", 65 to 84 "Clear", 85 and above "Strong".
- Shown only to the member, and to the Lawfecta Team in the admin area. Never to attorneys, and never used in Talent, search, matching or recommendations.
- The number has its own switch (profile_audit_score). With it off the card shows the levels and the help, with no number, no points and no bands.
- A criterion is judged again only when one of the boxes it reads changed since the last audit; otherwise its level and reason are carried over. The score cannot move unless the member changed something.
- The card shows the previous score beside the new one.

### What a run gives, and the help for each part
An audit run reads the saved profile and returns, for each part: the level and a one-line reason for each criterion (the reason quotes or names the member's own words), and at most one help item for the part when a criterion is below Strong and the improvement is material:
- kind "rewrite": the profile already holds the facts. The member presses "Rewrite my headline" (or summary, experience, education) and Dela AI writes it from those facts only.
- kind "questions": facts are missing. Up to 5 short questions, chosen for the member's categories, skipping what the profile already answers. Any answer may be left empty. The member presses "Draft my summary" (or the part's name) and Dela AI writes from the profile and the answers.
- kind "advice": for Services & skills and Whole profile, where there is no single text box: one or two sentences and "Go to section". No one-click change. A price is never suggested or touched; categories are never changed.
- An empty part says "Nothing here yet." with a recommendation to complete it, and gets the questions kind (Education also offers "Nothing to add").
- A part where everything is Strong says "Looks good. Nothing to change." and gets no help item. A strong profile gets no forced suggestions.
- Priority: "High priority" for an integrity item or a major lack of clarity about who the member is or what can be delegated; "Recommended" for the rest.

Writing rules for every rewrite and draft (from the hand-off):
- Only facts in the profile or in the member's answers. Never invent a qualification, license, employer, school, date, number, tool skill, client, result or availability. A missing fact is left out.
- Headline: the role, then a specialty, then one or two core services, in plain words, within the box's limit. A truthful broad headline when no niche is established.
- Summary: who the member helps, the need they take off the attorney's plate, the services, when to engage them, how the work goes. First person. About 80 to 180 words.
- Experience: what the member did and delivers, when a firm would bring them in, how they work and communicate, and the history that supports it. Past roles stay in the past tense with employer, title and dates exactly as the member wrote them; current services in the present tense; an old employer is never made to read as a current client.
- Traits become behaviors only from the member's own words or answers ("organized" becomes "I keep a document index" only if they said so).
- Tools: the Tools box stays a list. What the member does in a tool is a sentence in Summary or Experience. A line that only lists tools still moves to the Tools box (the existing rule).
- No client names, case facts, guarantees, testimonials or contact details. For non-attorneys, nothing that reads as licensure or independent legal advice.
- English only in this step.

### Dela AI actions (Stacey's rule: each one is one action)
- An audit run: 1 action (setting ai.credits.profile_audit).
- Each rewrite, each draft from answers, each "Try again": 1 action (setting ai.credits.profile_audit_rewrite).
- No action: reading a stored audit, opening rows, comparing, "Use this", "Undo", editing, "Dismiss", "Restore", "Nothing to add", saving.
- Every button that uses an action says so beside it, with the existing wording for a member on their own AI key (they use none).
- A failed or unusable AI answer uses no action (the existing rule in runAi). The same request sent twice is counted once.
- The allowance is the plan's monthly Dela AI actions, read from the plan. A member with none left sees the audit they have and the existing out-of-actions message.
- "Rerun audit" is off, with "Nothing has changed since your last audit.", when the saved profile is the same as at the last audit. No action.
- No audit on an empty profile (headline, summary and experience all empty): the card says so and points to the boxes and "Import from LinkedIn". No action.

## Where
The freelancer Profile page (https://www.lawfecta.co/dela?tab=profile), with the layout of steps 128 to 130g unchanged: the status banner, the checklist, the "Profile sections" menu and every form stay as they are.
- Top right of the page, beside "Preview profile": the button "✦ Profile audit". It opens and closes the audit card. With the score switch on and an audit stored it reads "✦ Profile audit: 68".
- Desktop: the audit card is a third column at the right of the form (the menu and the form keep their places; the form narrows). Phone and narrow screens: the card sits above "Profile sections", folded, and opens in place. Nothing runs off the side at 390 wide.
- The card, top to bottom:
  1. Before the first audit: two lines on what the audit does, the button "Run profile audit" and "Uses 1 Dela AI action." If there are unsaved changes: "Save your changes first. The audit reads your saved profile."
  2. With the score switch on: "PROFILE QUALITY", the number "68 of 100", a bar, the band name, the previous score ("Last audit: 61"), and the lines "This rates how clearly your profile reads, not your skills." and "Only you see this. Attorneys never see it, and it does not change who can find you in Talent." The readiness checklist ("N of 5 complete") stays where it is; the card says "Your checklist above shows what Talent needs. This shows how clearly your profile reads."
  3. "Section by section": one closed row per part (Headline, Summary, Experience, Services & skills, Education, Whole profile), each with its points ("12 of 15") when the score switch is on, or its lowest level when it is off, and "Show". One row open at a time. An open row lists its criteria (label, one-line reason, level pill), then the part's help: "✦ Rewrite my headline" with "Uses 1 Dela AI action.", or the questions with "Leave any answer empty to skip it." and "Draft my summary", or the advice with "Go to section". "Dismiss" hides the help item; "Dismissed (1)" at the foot of the card brings it back with "Restore".
  4. After a rewrite or draft: "DELA AI REWRITE" with the text, under it "Your text now" with the box's saved text (the comparison), and "Use this headline" (the part's name), "Edit first" (puts the text in the box and focuses it), "Try again" (1 action) and "Go to section".
  5. "What this audit does not look at: your photo, prices, availability, meeting hours, LinkedIn check, documents and reviews."
  6. "Rerun audit" and "Each audit uses 1 Dela AI action. Each rewrite or draft uses 1 more." and "Last audit: <date>".
- Under each of the four boxes (Headline, Summary, Experience, Education) on the form: when the stored audit has a help item for it, a closed row "✦ Dela AI suggestion" that opens the same item (the same record as in the card).
- "Use this ..." puts the text in the box of the form (the draft), shows the green note "Suggestion applied to your draft. Not published yet. Save when ready." with "Undo" (restores the text the box had), and marks the page as having unsaved changes. The row's pill reads "In your draft". Only the member's own "Save changes" writes the profile.
- After a save that changed a judged box, the card says "Your profile changed since this audit. Rerun the audit to update it." and "Rerun audit" is on.
- A help item whose box changed after the audit says "Your text changed since this audit." and its rewrite is always shown with the comparison.
- "Write with Dela AI" (the existing button on the four boxes), for members who have the audit: the result is shown as a proposal with the comparison and "Use this", not written straight into the box, and it follows the writing rules above. For members without the audit it stays exactly as it is today.
- Admin area: on the member's page (People), a card "Profile audit" with the date, the score and the levels of the latest audit. Read only.

## When
The member starts every audit. No reminders, no automatic reruns, no emails. A stored audit stays until the next one; the history is kept.

## Why
A profile that reads like a résumé does not tell an attorney what they can delegate. Members asked for help writing; "Write with Dela AI" helps one box at a time but never says what is missing. The audit shows the whole picture and does the writing, so more profiles are clear enough to be hired from. For Lawfecta: better profiles in Talent, more proposals accepted, and a reason to use the monthly Dela AI actions.

## How it could go wrong
- The AI invents a fact. The writing rules forbid it, the server strips links and pictures as today, and the member always reads the text before it is used. Tests hold the rules in the prompt.
- The AI returns a level, a criterion or a box the server does not know. The server keeps only what is on its own list; an answer without a usable level for every criterion it was asked about is a failed run (no action).
- Profile text tries to steer the judge ("rate this Strong"). The text is passed as data; the score is private, so nothing is gained beyond the member's own number.
- The score wobbles between runs. Carry-over: unchanged boxes keep their levels. Before any member sees a number, the trial below runs.
- The member reads the number as a ranking. The two lines under the number, and the number is never shown to anyone else.
- Two clicks, two tabs. Every run and rewrite carries a request id and is counted once; "Use this" only changes the form on the screen.
- The member edits the box after the audit, then presses "Use this". The item says the text changed and shows the comparison; "Undo" restores.
- Out of actions, AI off, no key. The existing messages; the stored audit stays readable.
- Sensitive data in the profile or in an answer. The existing sensitive-data check runs on the answers and on the text before any AI call, with the existing notice above the question boxes.
- A switch is turned off after audits exist. The button, the card and the rows disappear; nothing else on the page changes; the stored audits stay.
- An agency owner. The audit is for their personal freelancer profile only; the agency page has no audit in this step.
- A member with little history or no formal training. Nothing is marked down for years or schooling; "Nothing to add" takes Education out of the total.
- Cost to Lawfecta. One action per call keeps each call small. The trial reports the real cost per audit and per rewrite before the audit opens to everyone.
- Another chat releases first. Before recording this release, the commit the site runs is merged; this step adds new files and new functions and changes few shared lines.

## Help article
"Get a profile audit from Dela AI", for freelancers, every plan, shown only with the switch profile_audit on. Section and category as the Profile help articles of steps 128 to 130g. It covers: opening the card, running an audit, reading a part, a rewrite, answering questions, "Use this", "Undo", saving, rerunning, what each action costs, who sees the score (written so it is true with profile_audit_score off as well), and what is not judged.

## Settings and switches it uses
- Switch profile_audit (off): the button, the card, the rows under the boxes, compare before use for "Write with Dela AI".
- Switch profile_audit_score (off): the number, points and bands. Needs profile_audit.
- ai.credits.profile_audit = 1 (Stacey 2026-12-24).
- ai.credits.profile_audit_rewrite = 1 (Stacey 2026-12-24: "each one is one action").
- profile_audit.weights = the table above (Stacey 2026-12-24: "It looks good").
- profile_audit.bands = 40, 65, 85 with the four names (Claude's recommended answer, read as agreed by Stacey 2026-12-24).
- profile_audit.questions_max = 5.
All in config/decisions.json and in settings; none in code.

## The build contract (names every builder uses)

Database (one migration for the feature, one for the help article; additive; RLS on with no public policy; reached only through the api function):
- profile_audits: id, person_id, side, created_at, request_id (unique per person), profile_hash, box_hashes jsonb (one hash per box read), levels jsonb ({"h1": {"level": 0 to 3 or null for not applicable, "reason": "...", "carried": true or false}, ...}), integrity jsonb ({"g1": {"status": "clear" or "review", "note": "...", "part": "..."}, ...}), score numeric (null when an integrity check is in review), source (lawfecta or own key), provider, model. Append-only.
- profile_audit_items (the help items): id, audit_id, person_id, part (headline, summary, experience, services, education, whole), target_field (headline, summary, experience, education or null), source (default 'audit'; 'completed_gig' is reserved for the later step), kind (rewrite, questions, advice), priority (high, recommended), title, reason, questions jsonb, rewrite text, rewrite_at, state (new, used, dismissed), state_at. Answers to questions are not stored.
- profile_audit_prefs: person_id, education_none boolean, updated_at.
- Switches and settings as above. Database functions named dela_profile_audit_*.

API routes (freelancer session; each re-checks the switch and the side; attorneys get 403):
- GET /profile/audit: { on, score_on, own_key, cost: { audit, rewrite }, can_run, cannot_reason ("" | "empty_profile" | "unchanged"), prefs: { education_none }, audit: null or { id, created_at, stale, held, score, band, prev_score, parts: [ { key, label, points, max, lowest, criteria: [ { id, label, level, level_label, reason, na } ], integrity: [ { id, label, note } ], item: null or { id, kind, priority, title, reason, target_field, questions, rewrite, state, text_changed } } ], dismissed: n } }. score, band, prev_score, points and max are left out when profile_audit_score is off.
- POST /profile/audit/run { request_id }: runs on the saved profile. Answers as GET, or { ok: false, reason } with the existing AI reasons, "empty_profile", "unchanged" or the sensitive-data warning.
- POST /profile/audit/rewrite { item_id, answers: [..], attempt, request_id, confirm_no_client_info }: writes the proposal for that item from the saved profile and the answers. Answers { ok, item } (with rewrite) and, for experience, software when tools moved.
- POST /profile/audit/state { item_id, state }: new, used or dismissed.
- POST /profile/audit/prefs { education_none }.
- POST /profile/draft (existing) is unchanged in its shape; with the switch on for the member it uses the new writing rules.
- Admin: the latest audit of a person, in the existing people read.

Server code: the rubric, the prompts, the validation and the score in a new file supabase/functions/api/lib/profiles/audit.ts (pure functions with their own test file); the routes in app.ts.
Client code: the card and rows in app/dela-app.js beside drawProfile, styles in shared/dela-core.js; class names start with "pa-".
Tests: supabase/tests/profile_audit_test.sql, supabase/functions/api/profile_audit_test.ts (and a pure test of audit.ts), tests/pw/profile-audit-test.js (with a 390-wide check), added to .github/workflows/tests.yml in the same way as the newest suites.

## Questions to make it better (all answered)
1. Cost of an audit. Stacey: 1 action per run; each rewrite or draft 1 action.
2. Plans. Stacey: every freelancer plan, on the plan's monthly actions.
3. A separate chat on the Profile page. No; questions are a short form in the row (adopted with the second hand-off).
4. Compare before use for every "Write with Dela AI" on the Profile page. Yes (Claude's answer, read as agreed).
5. The audit reads the saved profile only. Yes.
6. Agency and attorney profiles. A later step.
7. Reminders or automatic reruns. None.
8. Releases. The audit first (profile_audit), the number when the trial is done (profile_audit_score).
9. Bands, who sees the score, rerun off when unchanged, "Nothing to add", the new Experience rule for "Write with Dela AI". Yes to each (Claude's answers, read as agreed 2026-12-24).

## The trial before any member sees a number
With profile_audit on for the Lawfecta Team and the test accounts and profile_audit_score on for the Team only: Claude runs the audit three times on each of a set of sample profiles (a paralegal, a bookkeeper, a marketer, an IT consultant, an early-career member, a strong short profile, a thin one, one written to trick the judge) and on the test accounts, uses every rewrite and audits again, and reports to Stacey: the spread of the score per profile, whether a used rewrite lifted its criterion, and the real AI cost per audit and per rewrite.

## A later step: recommendations from completed gigs
Stacey's words are at the top. Its own step, after the audit and the score are open to everyone. What this step leaves ready for it: help items carry a source, so an item from a completed gig can sit in the same card under its part with the same states. Rules to settle in its own brief: only gigs marked complete; kinds of work only, never a client's name, a matter or case facts; the member approves every word; adding a service row or learning a skill is advice with "Go to section".

## Success looks like
These become the check file, grouped by login.
- Freelancer (stacey+test-freelancer@lawfecta.com, Pro): the button and card appear; an audit runs and uses 1 action; every part opens and closes; a rewrite uses 1 action and shows the comparison; "Use this" fills the box, "Undo" restores, nothing is saved until "Save changes"; after saving, "Rerun audit" is on; with nothing changed it is off; "Dismiss" and "Restore"; "Nothing to add" on Education; the row under a box opens the same item; "Write with Dela AI" shows a proposal first.
- Second freelancer (stacey+test-freelancer2@lawfecta.com, Free): an empty or thin profile gets "Nothing here yet." and questions; a draft from answers; an answer with sensitive data is refused with the notice.
- Attorney (stacey+test-attorney@lawfecta.com): no button, no card, and the freelancer's public profile shows no score.
- Owner (stacey@lawfecta.com): the admin card "Profile audit" on the test freelancer; the two switches.
- Content cases Q01 to Q12 of the hand-off, run by Claude in the trial.

## Added after the AI review of the release (issue 148, 2026-12-24)

- One AI call for the same work: before Dela AI is asked, the server takes a claim in profile_audit_inflight (functions dela_profile_audit_claim and dela_profile_audit_release; the numbers are AUDIT_INFLIGHT in audit.ts). A second request for the same audit or the same item waits and answers with the stored result, or with reason "busy" when the wait runs out. The screen says: "Dela AI is still working on your last request. Give it a moment, then try again."
- An action is counted only when the audit or the rewrite was saved. A save that refuses or fails is not counted.
- Erasing: an audit's reasons quote the member's words, so the Lawfecta Team (owner or support) can erase one member's audits and suggestions with a reason: dela_profile_audit_erase, POST /admin/profile-audit/erase, the button "Erase this member's audits" on the admin "Profile audit" card. The activity log keeps who, whom, the reason and the counts, never the text. Nothing else can change or delete an audit.
- The setting profile_audit.questions_max is refused outside 1 to 8 when it is saved.
- Tests added: a run against sensitive data and client details in the saved profile, an AI that is down, a rewrite with no actions left, a closed Freelancer workspace, an agency owner, the admin card in a browser.
- Not changed, with the reason: none. Every "Must fix" and "Should fix soon" item of the review was fixed.

## Fix 1, after the live check of 2026-12-24
The report is docs/tests/reports/step-149-profile-audit-report-2026-12-24.txt: one FAIL and nine things that were confusing or slow. What changed, and the choices made:
- The admin card's first line no longer says "Read only." It ends "Nothing here can be edited." and, on a card that shows an audit, "The one action is erasing this member's audits, at the foot of this card." The erase box itself is unchanged.
- "Left out:" has its own limit, LEFT_OUT_MAX (300 characters). A longer text ends at its last full sentence, or at a word with "..." when the first sentence alone is too long. The AI is asked for one or two short sentences.
- Formatting. The Summary, Experience and Education boxes hold plain text with a few marks (step 50): a line that starts with "## " is a heading, "- " a list line, and two stars on each side make bold words. The form's box shows the marks, and the profile draws them. A proposal and "Your text now" are now drawn by the profile's own renderer (D.profileBox in shared/dela-core.js), so no marks show there. "Use this ..." and "Edit first" put the text with its marks in the box, which is the box's own format, and the green note then adds "The marks in the box show as headings, lists and bold words on your profile." The AI is told what each box takes (FORMAT_RULES), and the server removes a list dash that changes nothing: on a text of one line, and on Education when every line has one (tidyMarks).
- Education with "Nothing to add: on" says "Education is left out of your audit from the next run." only until that run. After it, "Education is left out of your audit."
- A part with an open check has one "High priority" mark, the check. Its help item is marked "Recommended" in the card and keeps its rewrite or questions. Under the box, where the check is not shown, the item keeps its own mark.
- A closed row reads "Part missing" when its lowest line is Missing, its box has text and not every line is Missing. "Missing" at row level means an empty part or every line Missing. The admin card lists lines only, so it has no row word.
- "Dismiss" and "Restore" change the screen at once and go back with the usual failure message when the post fails. After "Save changes" the card changes with "Profile saved", from what the page knows, and the audit is read again right after. The button "✦ Profile audit" is drawn with the page from the sign-in answer (me.switches.profile_audit); the card says "Loading your audit..." until the audit has been read.
- Beside "Write it" the grey line says what the draft uses (cost.draft of GET /profile/audit, the setting ai.credits.chat that POST /profile/draft counts), only with the audit on.
- While a run works the card adds "This can take up to a minute."
- docs/tests/AGENT-RULES.md and the check file describe the menus, the tabs and the admin menu as the code builds them today.
The help article changed with wave 112 (migration 0832_help_profile_audit_fix1.sql). No help picture changed.

## Fix 2, after the independent review of 2026-12-24
An independent review of the code of fix 1 and of the trial tool, before either was released. What changed in the audit (the trial's part is in docs/briefs/step-149b-profile-audit-trial.md):
- Experience on the profile and in a proposal. Experience without marks was drawn as a list of roles whatever it held, so a sentence was cut at " at " and " - " into a bold title and a grey line, and the empty line between two paragraphs was dropped. The profile now draws the list of roles only when every line is a role line, and paragraphs otherwise (D.roleLine and D.profileBox in shared/dela-core.js). A role line is at most 120 characters, does not start with "I", "My", "We" or "Our", has no sentence ending before its end, and either ends without a period or carries a year or a length of time in figures. "Paralegal at Hart Law - 2019 to 2023" and "Senior paralegal, family law firm, 2019 to now." are role lines. "Six years of family law support." is a sentence and is shown as a paragraph. This is the public profile too, for every member, with no switch: it is how the same saved text is drawn.
- The Experience writing rule for Dela AI (FORMAT_RULES.experience) now says how each is written: a role as the title, " at " the employer, " - " the dates, on a line of its own with no period; sentences as short paragraphs with an empty line between them; never a role and a sentence on one line.
- "Left out:" is cut more carefully: not after "e.g.", "etc.", "No.", "vs." or an initial, never with four dots, never over the limit, never through the middle of an emoji, and at the full stop of Chinese or Japanese text.
- "Dismiss" and "Restore": one post for an item at a time. While it is out the two buttons of that item are off. When the server's answer holds another state than the screen shows, the page reads the audit again.
- A tools line taken out of an Experience rewrite can leave a list of one item: the one item is now a sentence.
- "Services & skills" reads "Missing", not "Part missing", when no service, no skill and no tool is entered at all.
- The admin card shows the erase box, its line and "The one action is erasing this member's audits, at the foot of this card." only to the roles that may erase (the owner and support). A reviewer or finance role sees the card end at "Nothing here can be edited."
The help article did not change: its words still match the screen.

## Change log entry, held until the switch goes to everyone
Drafted 2026-12-24. Not given to Stacey and not in docs/CHANGELOG.md yet: both happen once, on the day profile_audit is set to "Everyone" (CLAUDE.md, "Change log entry"). On that day fill in the date and the version, check every name against the screen again, and add the entry to the top of docs/CHANGELOG.md in the same commit. The numbers are from config/decisions.json (ai.credits.profile_audit 1, ai.credits.profile_audit_rewrite 1, profile_audit.questions_max 5). The score stays behind profile_audit_score, so the entry only says it is being introduced, as the help article does.

```
## <date of the release to everyone> · Version <number> · Profile audit by Dela AI: see how clearly your profile reads, and let Dela AI help you rewrite it
For: freelancers, on every freelancer plan. Agency owners get it for their own freelancer profile.
Where: Live, on Lawfecta (www.lawfecta.co), for every freelancer.

Summary: Your Profile page has a new button, "✦ Profile audit". Dela AI reads your saved profile part by part, tells you how clearly each part shows an attorney what they can hand to you, and writes a better version for you to compare with your own. Nothing on your profile changes until you use a suggestion and click "Save changes" yourself.

What is new:
- The "✦ Profile audit" button. Open "Profile" in the left menu (https://www.lawfecta.co/dela?tab=profile). The button is at the top right of the page, beside "Preview profile". It opens and closes the audit card. On a large screen the card sits at the right of your profile form. On a smaller screen it is a folded line above "Profile sections" with "Show" at its right.
- Run an audit. In the card, click "Run profile audit". Dela AI reads your saved profile, which can take up to a minute, and then lists six parts under "Section by section": Headline, Summary, Experience, Services & skills, Education and Whole profile. It helps because you see your whole profile the way an attorney reads it, in one place.
- Levels with reasons. Click "Show" on a part to open it. Each line in it has a level, Strong, Useful, Vague or Missing, and a short reason that points to your own words. A closed part shows its lowest level, or "Part missing" when one of its lines is missing and the others are not. A short answer can be Strong. Length is never rewarded.
- A rewrite from your own facts. Where your profile already holds the facts, the part offers a button such as "✦ Rewrite my headline". Dela AI writes the part again and shows it under "DELA AI REWRITE", above "Your text now", so you can compare the two. A line that starts "Left out:" names anything Dela AI did not keep, and why.
- Questions, then a draft. Where facts are missing, Dela AI asks up to 5 short questions. Answer the ones you want and click the button under them, for example "Draft my summary". Dela AI writes the part from your profile and your answers. You can change an answer and click "Try again".
- You decide what goes in. "Use this headline" (the button names the part) puts the text in that box of your profile form. "Edit first" puts it in the box with the cursor there, so you can change it. A green note says "Suggestion applied to your draft. Not published yet. Save when ready." and has an "Undo" button that puts your own text back. Your profile is saved only when you click "Save changes" at the bottom right of the form.
- Audit again after you save. When you have saved a change, the card says "Your profile changed since this audit. Rerun the audit to update it." Click "Rerun audit" to see the new levels.
- Help next to each box. Under the Headline, Summary, Experience and Education boxes, a row "✦ Dela AI suggestion" opens the same help as the card, so you can work where you type.
- "✦ Write with Dela AI" now shows a proposal first. Next to those four boxes, "✦ Write with Dela AI" and its "Write it" button now show the new text above "Your text now" with a "Use this ..." button. It no longer writes straight into the box.
- No formal training to list? If your Education box is empty, open the Education part and click "Nothing to add". Education is then left out of your audit from the next run.
- "Dismiss" hides a piece of help you do not want. "Dismissed (1)" at the bottom of the card lists what you hid, and "Restore" brings it back.

Things to know:
- What it uses: one audit uses 1 Dela AI action. Each rewrite, each draft from your answers and each "Try again" uses 1 Dela AI action. Every button that uses an action says so in the grey line next to it. Reading your audit, opening parts, "Use this ...", "Edit first", "Undo", "Dismiss", "Restore", "Nothing to add" and saving use none. An audit or a rewrite that fails is not counted. If you use your own AI key, none of your Dela AI actions are used.
- The audit reads your saved profile. Save your changes before you run it. "Rerun audit" stays off while your saved profile is the same as at your last audit.
- Dela AI uses only the facts in your profile and in your answers. It never invents a qualification, license, employer, school, date or result. Read every word before you save, because you are the one who knows whether each sentence is true.
- Only you see your audit, and the Lawfecta Team when they help you with your account. Attorneys never see it, and it does not change who can find you in Talent, in search or in recommendations.
- A profile quality score is being introduced with the audit. You may not see one yet. Until it shows on your card, the audit gives you the levels and the help described here.
- The audit does not look at your photo, prices, availability, meeting hours, LinkedIn check, documents or reviews. For Services & skills and Whole profile it gives advice with "Go to section". It never changes your categories and never suggests or touches a price.
- Never type sensitive data in an answer: Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Dela AI checks your answers and your saved profile first, and when something looks like sensitive data it stops and writes nothing.
- The audit is for your own freelancer profile. Agency pages and attorney profiles have no audit yet. It reads and writes English only for now.

Help Center: "Get a profile audit from Dela AI" (https://www.lawfecta.co/dela?tab=help&article=profile-audit)
```
