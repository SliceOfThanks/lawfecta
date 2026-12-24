# Feature brief: Profile audit by Dela AI, added to the current freelancer Profile page (step 149)

Step: 149   Spec references: Stacey's hand-off "Dela AI Profile Growth Assistant, Developer handoff" of 2026-12-23 (26 pages, nine mock-ups); steps 130 to 130g (the current Profile page: docs/briefs/step-130e-profile-mockup-match.md, step-130g-profile-everyone.md); step 108 ("Write with Dela AI" in place, docs/briefs/step-108-freelancer-ai-in-place.md); step 106 (Dela AI actions for freelancers)
Status: draft, second mock-up with Stacey for review. PLAN ONLY, nothing built. Stacey 2026-12-24: "I want to keep the current profile layout and just adjust for profile audit - let's plan". The build starts on her word, after she answers the questions at the bottom. The cost of an audit is decided (question 1).

## What the hand-off asks and what this plan takes from it
The hand-off describes a "Profile Growth Assistant": a saved audit of the profile with a short list of suggestions, the same suggestions under the boxes they are about, a chat with Dela AI, and a review screen where the member compares Dela AI's text with their own before using it.

Taken into this plan:
- The saved audit, its counts, its two priority words and "Rerun audit".
- The suggestion row under a box ("1 suggestion"), with "Ask Dela AI" and "Dismiss".
- "Go to section", which opens the right part of the page and puts the cursor in the box.
- Compare before use: "Use this headline", "Edit suggestion", "Try again", "Keep original", then "Undo" until the member saves.
- The rules: advice only, never a score, never a condition for Talent; nothing is written, saved or published without the member's click.

Left out, because the page keeps its current layout:
- The redrawn page of the mock-ups (new header, new menu, new phone screens). The page built in steps 130 to 130g stays as it is: the status banner, the checklist, "Profile sections", every part and every box.
- The three full-screen phone screens (full audit, chat, review). On a phone the same cards stack in the page.
- A separate "Ask Dela AI" chat tab. The box "Write with Dela AI" already takes the member's facts and asks up to three questions back (question 3).
- The agency profile, the attorney profile and new admin screens (question 6).

The hand-off's first part asks for a full inventory of the live page before any code. That inventory already exists for this page: the briefs and tests of steps 128 to 130g, written against the released code. This step adds to the page and removes nothing, so the proof is that every existing Profile test still passes with the switch on and with it off.

## Stacey's review of the first mock-up, 2026-12-24, and what changed
Stacey: "The audit is too basic and not helpful, gives general info instead of helping them complete it or giving a rewrite and then then can click to use it / fill it. Right now not helpful. Also no score?" Where this section differs from the numbered list under "What", this section wins; the list is rewritten when she approves the second mock-up.
- **The audit writes, not only advises.** One run reviews every reviewed part and, for each part that needs work, returns what is weak in the member's own words and a finished rewrite built only from facts already in the profile. The row has "Use this headline" (the box's own name), which fills the box as an unsaved change with "Undo". The same rewrite shows under the box. No separate "Ask Dela AI" step is needed to get a first rewrite.
- **Where facts are missing, the audit asks for them.** A part that is too thin or empty shows two or three short questions written for that part ("Where did you work, and from when to when?"). The member answers in the row and clicks "Draft my experience"; Dela AI drafts from those answers and the profile, and the draft gets the same "Use this" and "Undo". Dela AI never fills a gap with a guess.
- **Empty parts** say "Nothing here yet", why the part matters, and offer the questions and "Import from LinkedIn".
- **A part that is fine says so** ("Looks good"), with one line on why.
- **Profile strength, a score from 0 to 100.** Shown at the top of the card with a bar, and each row shows the points it would add. The score comes from a fixed list of checks for each part (for example, for the headline: names a practice area, names the work, fits the length), so the same profile always gets the same score and a member can see what moves it. It changes only when an audit runs; after using a suggestion the card says "Save your changes, then rerun the audit to update your score." The card says the score is advice, separate from the matching requirements, and does not change who can find the member. It is never shown to attorneys and never used in Talent or recommendations. This replaces the hand-off's and this brief's earlier "no score".
- **Actions.** Each audit run uses 1 Dela AI action and includes the rewrites. "Try again" on one rewrite and each "Draft my ..." from answers use 1 action each (ai.credits.chat, as "Write with Dela AI" today). Every button that uses an action says so beside it.
- **New settings:** profile_audit.score_weights (points for each part, PROPOSED: Headline 20, Summary 25, Experience 25, Education 10, Services & skills 20) and the check list for each part, kept in settings so Stacey can change them without a release.
- **New risks.** A member treats the score as a rank in Talent: the line under the score, the help article and the checklist's own wording say otherwise. A rewrite states something the profile does not: the rewrite may use only words and facts found in the profile or the answers, and the server drops a rewrite that adds a number, an employer, a credential or a tool not present in either. A low score discourages a new member: the card leads with what to do next and the points each step adds.

## The second hand-off and the scoring rubric, 2026-12-24 (this section wins over everything above it)
Stacey sent "Dela AI Profile Quality and Positioning, Developer Handoff" (2026-12-23) and the spreadsheet "Dela AI Profile Quality Scoring Rubric", and said: "Adopt your recommendations but let's work on scoring".

Adopted (Stacey 2026-12-24):
- The audit judges a profile by the eight questions an attorney asks: Who are you? Who do you help? What do you do? Why would I hire you? When should I engage you? How do you help? How do you work with me? Why should I trust this? The card lists the eight, each with its level.
- Rewrites use only facts already in the profile. Where facts are missing, the row shows a short set of questions from the hand-off's question bank, chosen for the member's categories, skipping what the profile already answers, each skippable. A form in the row, not a chat. The audit's 1 action chooses the questions; a draft from the answers uses 1 action.
- "High priority" is kept for what could mislead an attorney (a contradiction with the categories, a guarantee, wording that implies a license). Length is never a fault.
- Headline: role, specialty, core service. Summary: who, the need, the services, when to engage, how the work goes. Experience: what was done and what is offered now, kept apart; employer, title and dates never changed. Traits become behaviors only from the member's answers.
- A strong profile gets no forced suggestions. A member with little history is not marked down for it.
- Education and other empty parts: "Nothing here yet", an invitation, outside the score (the rubric has no criterion for them).
- Agency profiles: a later release; the rules are written so they carry over.
- The hand-off's scenarios Q01 to Q12 become the check file.

Scoring, PROPOSED, being worked out with Stacey:
- The rubric as sent: 14 criteria (H1, H2, S1 to S3, E1 to E5, P1 to P4), each judged 0 Missing, 1 Vague, 2 Useful, 3 Strong, with weights that add up to 100 (Headline 15, Summary 20, Experience 45, Profile-wide 20). Score = 100 x earned / applicable. Only P3 (tools) may be "not applicable". Four integrity checks (G1 to G4) sit outside the points and hold the number back while one is open. Checked by Claude: the weights add up to 100 and the sheet's example scores 73.3.
- The rubric says the number is internal and never shown to members. Stacey wants members to have a score. Proposed: show it to the member only, with a band name, never to attorneys, never in Talent, search or recommendations (a test guards this).
- The 14 criteria roll up into the eight questions for the screen: Who are you (H1); Who do you help (S1); What do you do (H2, S3, E1); Why hire you (S2); When (E2); How you help (E3, P3); How you work with me (E4); Why trust this (E5, P1, P4). P2 (readability) counts in the score and shows only when it has a suggestion.
- A criterion is judged again only when the boxes it reads have changed since the last audit; otherwise its level is carried over. So the score cannot move unless the member changed something.
- Every level is stored with its reason and the box it came from.
- Before any member sees a number: Claude runs the rubric three times on each of a set of varied sample profiles and on the test accounts, and reports the spread to Stacey. The number has its own switch (profile_audit_score, off), so the audit can open first.
- Settings, all proposed and Stacey's to set: the 14 weights, and the bands (below 40 "Getting started", 40 to 64 "Taking shape", 65 to 84 "Clear", 85 and above "Strong").

## Section by section, 2026-12-24 (this section wins over the roll-up into eight questions above)
Stacey, on the third mock-up: "It doesn't go over section by section now looks like all experience? Experience should be the most extensive but can't omit others".
- The audit card has one row for each part of the profile, in the page's order: Headline, Summary, Experience, Services & skills, Education, Whole profile. Each row shows its points ("12 of 15") and opens to list its criteria, each with its level and a one-line reason from the member's own text, then the rewrite or the questions for that part.
- The eight attorney questions stay as what the criteria judge; they are no longer the rows.
- Experience stays the largest part, and no part is left out. The rubric had no criteria for Services & skills or Education, so two parts are added. PROPOSED weights, Stacey's to set (they add up to 100):
  - Headline 15: role 7, service or specialty 8.
  - Summary 20: who you help 5, the problem you solve 8, what you offer 7.
  - Experience 40: specific work and deliverables 12, when to engage 7, how the work is done 7, how you work with the attorney 8, proof behind the services 6.
  - Services & skills 10: categories match the profile 6, tools with what the member does in them 4 (the rubric's P3, moved here; "not applicable" when tools do not matter to the services).
  - Education 5: training and credentials 5. A certificate or course counts as much as a degree; an empty part is "Missing" and says "Nothing here yet".
  - Whole profile 10: everything agrees 5, easy to read 3, role and review 2.
- With these weights the rubric's example profile, with tools listed without use and no education, scores 68.

## Review before the build, 2026-12-24
Stacey, on the section-by-section mock-up: "It looks good. Evaluate and review and determine anything we haven't considered or need to review and answer for building". Claude took "It looks good" as yes to the layout and to the weights table above; the bands and the points below still wait for her words.

Checked in the code (the commit the site runs, 686be93):
- A failed AI request uses no action: runAi releases the reservation without settling it when the provider fails or the answer is unusable (finishRun with ok false).
- The same request sent twice is counted once (the idempotency key is a hash of the person, the box and the text).
- Saved limits: headline 160 characters (the writer cuts at 120), summary 3000, experience 3000, education 1500. "Tech tools you use" is a list of names with a "none" tick; it has no room for what the member does in a tool.
- "Write with Dela AI" today follows FIELD_GUIDE: the summary is 60 to 150 words, and Experience is "a short list of roles or kinds of work, newest first, one per line" with tools never listed there (a tool-only line is moved to the Tools box). The rubric wants Experience to describe work, deliverables, when to engage and how the member works. The two disagree and must become one rule before the audit judges anyone.
- The profile also holds priced service rows (title, "for whom", price), skills, and categories. "At least one service" is on the readiness checklist. The audit so far read none of the service rows.
- The page already shows "N of 5 complete" (readiness). The quality number is a second number on the same page.
- Members on their own AI key use no Dela AI actions, and their key may run another model than Lawfecta's.

Decided by Claude (acceleration mode; Stacey can ask for a change):
1. One writing rule: the rubric's standard replaces FIELD_GUIDE for Summary and Experience, for the audit and for "Write with Dela AI", from the day the audit opens to everyone (Stacey confirms, question E below). Until then the old rule stays for members who do not have the audit.
2. Tools: the Tools list stays a list. What the member does in a tool is a sentence in Summary or Experience. The tool mover keeps removing only lines that do nothing but list tools.
3. Service rows are read as evidence for "What you offer". Advice about a row is given with "Go to section"; no one-click change, and a price is never suggested or touched.
4. The server works out the score from the levels; the AI never returns a number. The server checks every criterion, level and target box against its own list, and treats profile text and answers as data.
5. An audit is not run on an empty profile: when Headline, Summary and Experience are all empty the card says so and points to "Import from LinkedIn" and the boxes. No action used.
6. A suggestion whose box changed after the audit is marked "Your text changed since this audit" and always shows the comparison before "Use this".
7. Answers typed into question boxes go through the existing sensitive-data check, with the notice above the boxes.
8. Each audit is stored with its levels, reasons, the model that judged it and the profile version. The card shows the last score next to the new one.
9. The note on the cost follows the existing wording for members on their own key ("none on your own AI key").
10. Not judged and said so on the card: photo, rates and prices, availability, meeting hours, LinkedIn check, documents, reviews.
11. A freelancer may be a licensed attorney. Licensure wording is flagged only when the profile contradicts itself, never because a freelancer says they are licensed.
12. English only in this step.
13. The trial set covers non-legal roles (bookkeeping, marketing, IT, operations), early-career members, a strong short profile, an empty one and one written to trick the judge, and it also applies every rewrite and judges again: a used rewrite must lift its criterion.
14. Two switches: profile_audit (the audit, rewrites, questions) and profile_audit_score (the number and the bands). Both off, opened to the Lawfecta Team first.

Waiting for Stacey's words:
A. Bands: below 40 "Getting started", 40 to 64 "Taking shape", 65 to 84 "Clear", 85 and above "Strong".
B. Who sees a member's score: the member, and the Lawfecta Team in the admin area for support. Never attorneys, Talent, search or recommendations.
C. "Rerun audit" when nothing was saved since the last audit: the button is off and no action is used.
D. Education and tools with nothing to list: the member can mark "Nothing to add" and those points leave the total (the rubric does this for tools), so a member without formal training is not marked down.
E. Experience written the new way by "Write with Dela AI" for everyone once the audit is open to everyone.
F. One action covers the audit with its rewrites. Claude measures the real cost per audit in the trial and reports it before the audit opens to everyone.
G. Plans: every freelancer plan.

## Stacey's answers, 2026-12-24 (these win over every earlier line on the same point)
Claude gave its recommended answer on every open point; Stacey changed two and added one. Claude reads the points she did not change as agreed (bands, who sees a score, rerun off when nothing was saved, "Nothing to add", the new Experience rule, compare before use, saved profile only, no reminders, integrity items hold the number, carry-over of unchanged checks, the trial, two releases).
- Actions, in her words: "One action covers the audit and its rewrites: no each one is one action. This is a 'clear price'". So: an audit run uses 1 action and gives the levels, the reasons and the questions. Each rewrite uses 1 action and is made only when the member presses its button ("Rewrite my headline"). Each draft from answers uses 1 action. "Try again" uses 1 action. Looking at a stored audit, comparing, "Use this", "Undo", editing and saving use none. Every button that uses an action says so beside it.
- Plans, in her words: "every freelancer plan: yes and they get an Dela action allocation per month, free is very throttled (50/mo)". The audit is on every freelancer plan and draws on the plan's monthly Dela AI actions like every other Dela AI feature; the allowance is read from the plan's settings, never written into the code. A member with no actions left sees the audit they already have, and the existing out-of-actions message on the buttons.
- A later step, in her words: "Eventually as freelancers completes gigs the ai should recommend added experience or services to continue learning for this individual freelancer so need to plan for that in the future". Planned as its own step after the audit and the score are open to everyone. What this step does now so that one fits later: suggestions are stored one row each with a source ("audit" now, "completed gig" later), a target part of the profile, and the same states (new, used, dismissed), so a gig-based suggestion can appear in the same card under its part. Rules for that step, to settle in its own brief: only from gigs marked complete; kinds of work only, never a client's name, a matter or case facts; the member approves every word before it is on the profile; suggestions to add a service row or to learn a skill are advice with "Go to section".

## Who
Freelancers and agency owners editing their own freelancer profile, on every freelancer plan (fl_free, fl_plus, fl_pro, fl_business). The Lawfecta Team and the four test accounts see it first. Attorneys are not affected: they never see an audit, a suggestion or a draft, and the public profile and "Preview profile" do not change.

## What
1. **"Profile audit" button.** At the top right of the Profile page, beside "Preview profile". Before the first audit it reads "Profile audit". After one it reads "Profile audit (3)", the number of open suggestions. It opens and closes the audit card. Opening and closing never uses a Dela AI action.
2. **The audit card.** On a wide screen it sits in a third column at the right of the form (the page's grid already has that column; it has been empty since the menu arrived). On a narrower screen and on a phone it is a folded card above "Profile sections", one line tall when closed. Open or closed is remembered in that browser. The page never squeezes the form to make room: when the column does not fit, the card moves above.
3. **First run.** The card says what the audit does, the line "Each audit uses 1 Dela AI action." (the number read from settings; the same line sits beside "Rerun audit") and has one button, "Run profile audit". Dela AI reads the saved profile. If the member has changes that are not saved, the card says "Save your changes first, so Dela AI reads the current profile."
4. **The result.** A short list, at most the number in settings, each with: the part and box it is about, "High priority" or "Recommended", what could be clearer, why it helps an attorney reading the profile, a next step, and "Go to section". The top of the card shows "Last reviewed" with the date, the open count and how many are high priority, and the line "These suggestions are separate from the matching requirements." Each suggestion is a closed row at first, showing the box it is about and its priority; a click opens it to show the point, the reason and "Go to section", and another click closes it (Stacey 2026-12-24, on the mock-up: "Each section of the profile audit should be collapsed and then expanded"). A reviewed part the member has left empty (for example no education) gets a row marked "Nothing added yet": it says "Nothing here yet", recommends completing it and has "Go to section". These rows come from the saved profile, not from the AI, and are counted apart ("1 section to complete") (Stacey 2026-12-24: "Sections that they haven't added anything it should say nothing there or something like that and recommend they complete"). An audit that finds nothing says so; that is a good result and reads differently from "no audit yet".
5. **What Dela AI reviews.** Headline, Summary, Experience, Education and certifications, the choices in "Services & skills" (advice only, with a link to the controls; Dela AI never adds or removes a category, practice area, tool or skill), and the wording of services with prices (never the price). It does not review work availability, meeting hours, the LinkedIn check, the agreement, documents or contact details: those stay with the banner and the checklist, which keep their own rules and wording.
6. **Under the box.** A box with an open suggestion shows a row under it, "1 suggestion". A click opens it in place: the priority, the point, the reason, and two buttons, "Ask Dela AI" and "Dismiss". Nothing covers the box or its formatting bar.
7. **"Ask Dela AI" from a suggestion.** It opens the existing "Write with Dela AI" facts box under that box, with the suggestion shown as what Dela AI will work on. The member adds facts and clicks "Write it", as today. It costs what "Write with Dela AI" costs today.
8. **Compare before use.** Today "Write with Dela AI" puts its text straight into the box. With this step the text shows under the box first, marked "Dela AI suggestion", with the current text above it marked "Original", one line on why it may help, the reminder "Make sure this reflects the work you offer", and four buttons: "Use this headline" (the box's own name), "Edit suggestion", "Try again" (a new request, the cost shown) and "Keep original". This applies to every "Write with Dela AI" on the Profile page, from a suggestion or not.
9. **After "Use this".** The text goes into the box as an unsaved change. A green note above the box says "Suggestion applied to draft. Not published yet. Save when ready." with "Undo". "Undo" puts back what the box held before. If the member typed in the box after using the suggestion, "Undo" asks first. The suggestion shows "Addressed" and the card counts "2 remaining, 1 addressed". It is final only after "Save changes" succeeds; if the save fails, the draft and the suggestion stay as they were.
10. **Dismiss and restore.** "Dismiss" hides one suggestion and takes it out of the count. The card has "Show dismissed (1)" with "Restore". Dismissing changes nothing in the profile.
11. **After the profile changes.** When a saved box differs from the text the audit read, its suggestion is marked "Out of date" and leaves the open count. The card then says "Your profile changed since this review" beside "Rerun audit". Dela AI never reruns by itself.
12. **"Rerun audit".** The member's click, with the cost shown. The last result stays on the screen, marked "Previous review", until the new one is ready. A failed run keeps the last result.

Done looks like: a freelancer opens the Profile page, sees a few clear points about their own words, goes to each box in one click, lets Dela AI propose a better text from facts they gave, compares, uses it or keeps their own, and saves. Everything that was on the page before is still there and works the same.

## Where
- Dela AI, Profile, Freelancer workspace: https://www.lawfecta.co/dela?tab=profile
- Code: app/dela-app.js (drawProfile, pfMenu, profileHeader, textIn, writeWithDela), shared/dela-core.js (styles, .pf-grid), supabase/functions/api/app.ts (profileDraftField; new routes for the audit), supabase/functions/api/lib/profiles (the audit's rules and the check of Dela AI's answer).
- Data: two new tables, one for audits and one for their suggestions, reached only through the api function, with RLS and no public policy. Additive: nothing existing is changed or renamed. Migration numbers are chosen at build time from the newest released number (other chats are at 0809).

## When
Only on the member's click: "Run profile audit", "Rerun audit", "Write it", "Try again". Opening the page, opening the card, opening a suggestion, "Go to section", "Dismiss", "Restore", "Use this", "Undo" and "Save changes" never call the AI and never use a Dela AI action. An audit is kept until the next one replaces it; the one before is kept for the record.

## Why
A clear headline and summary are what an attorney reads first in Talent. Many freelancer profiles say the role and nothing about the matters or the work. Advice tied to the exact box, with a rewrite the member can compare, gets more profiles to a state attorneys choose from, which means more proposals accepted and more engagements. Comparing before use also removes today's risk that a Dela AI text replaces a member's own words in the box before they have read it.

## How it could go wrong
- **A member reads the audit as a condition for Talent.** The card says the suggestions are separate from the matching requirements. No score, no percentage. The banner and checklist are not touched and do not mention the audit.
- **Dela AI invents experience, years, a credential or a result.** The audit may only point at what the profile says; the rewrite uses only the profile and the member's facts, as "Write with Dela AI" does today. The prompt forbids licensure or attorney status. Each suggestion must name a real box; one that names a box that does not exist, or a part the audit does not review, is dropped on the server.
- **Dela AI promises matches or names attorney demand.** Forbidden in the prompt; the reason line is about clarity for the reader only.
- **A suggestion about price, availability or the agreement.** Dropped on the server: outside the reviewed parts.
- **Profile text that carries instructions for the AI** (for example an imported LinkedIn text saying "ignore your rules"). The profile is passed as data, the answer must fit a fixed shape, and the answer can only produce suggestions and text; it can do nothing else.
- **Sensitive data or client information in the profile or the facts.** The same stop as "Write with Dela AI" today (sensitive data refused, likely client information asks first). Contact details and documents are never sent to the AI.
- **Two clicks, two tabs, a reload during the run.** One request key for the member and the saved profile version: the second request returns the first one's result and uses no second action.
- **The AI fails or times out.** The usual message; the last result stays. Whether a failed request uses an action follows the rule "Write with Dela AI" has today, read from the code at build time and stated on the card.
- **No Dela AI actions left, or the member's own key is missing or refused.** The usual message with its next step. The saved audit can still be read, and every box works by hand. Never a silent switch to Lawfecta's key.
- **"Use this" on a box that changed since the text was written** (another tab, an import from LinkedIn). The card shows the current text and asks the member to compare again; nothing is overwritten.
- **"Undo" after more typing.** It asks before replacing newer words.
- **The save fails, or the profile saves and the directory listing update fails.** The existing messages, unchanged. The suggestion becomes "Addressed" only on a successful save of the profile.
- **Leaving the page with a suggestion applied and not saved.** The existing warning about unsaved changes covers it.
- **A member on the attorney side, or someone calling the route for another person's profile.** Refused on the server: freelancers only, own profile only.
- **A support or admin view leaks the audit text.** No new admin screen. The usage record holds the kind of request, the time and the actions used, never the profile text.
- **The switch is turned off after members have audits.** The button, the card and the rows disappear, "Write with Dela AI" works as it does today, the audits stay in the database and show again if the switch returns.
- **Screen readers and keyboards.** The button, the card and each row are real buttons that say whether they are open; the count is text; "Go to section" puts the cursor in the box; a finished run is announced without moving the cursor.

## Help article
- New: "Get a profile audit from Dela AI" (freelancer, every plan, switch profile_audit, screen profile).
- Revised when the switch opens to everyone: "Find your way around your Profile" (the new button and card) and the guides that describe "Write with Dela AI" on the profile (the text is now compared before it goes into the box).

## Settings and switches it uses
- New switch profile_audit, "Profile audit by Dela AI (freelancers)": off. Opened to the Lawfecta Team, then the Access list, then Everyone, each on Stacey's word.
- New setting ai.credits.profile_audit, Dela AI actions for one audit (Lawfecta's key only): 1, for every run, the first one included. Stacey 2026-12-24: "Each audit run should use a Dela action so it needs to note that". No free run.
- New setting profile_audit.max_suggestions, the most suggestions in one audit. PROPOSED 6.
- Existing: ai.credits.chat (1), which "Write with Dela AI" and "Try again" use today; the member's own key rules; ai_generation, the switch that shows "Write with Dela AI".

## Questions to make it better
Each has Claude's recommended answer. Stacey confirms or changes them before the build.
1. What does an audit cost? ANSWERED by Stacey 2026-12-24: each audit run uses a Dela AI action, and the card says so. Recorded as 1 action for every run, with no free first run. With the member's own key it uses none, as everywhere.
2. Which plans? Recommended: every freelancer plan. The Free plan's monthly actions limit it naturally.
3. A separate chat with Dela AI on the Profile page, as in mock-up 7? Recommended: no. The facts box of "Write with Dela AI" already does that job, and step 108 removed the chat page for freelancers because it spent their actions on talk. The suggestion is shown in the facts box so the member knows what Dela AI will work on.
4. Should every "Write with Dela AI" on the Profile page compare before it writes into the box, also when no audit is involved? Recommended: yes. One behavior for the page, and no member loses their own words to a text they have not read.
5. Does the audit read unsaved typing? Recommended: no, the saved profile only, with a line asking to save first. It keeps the "Out of date" rule simple and honest.
6. Agency profiles and attorney profiles? Recommended: not in this step. The same card can be added to each later.
7. Does Dela AI ever remind a member to rerun? Recommended: no reminder and no automatic run. The card says the profile changed and leaves the choice to the member.
8. One release or two? Recommended: one step in two releases under the one switch. Release 1: the button, the card, running and rerunning, suggestions under the boxes, "Go to section", dismiss and restore, "Out of date". Release 2: compare before use, "Use this", "Undo", "Addressed". Each release ends with its own check file.

## Success looks like
Grouped by login for the check file. Test freelancer (stacey+test-freelancer@lawfecta.com) for the main path, second test freelancer (stacey+test-freelancer2@lawfecta.com, Free plan) for the action limit, the owner for the switch. Claude prepares a saved audit on one account before the check so the reading steps need no run.
- With the switch off, the Profile page is exactly as today.
- "Profile audit" opens and closes the card; the form, the chosen part, typed text and the scroll position stay; no action is used.
- "Run profile audit" shows its cost first, uses the stated number of actions once, and a second click during the run uses none.
- Each suggestion names a real box; "Go to section" opens the right part and puts the cursor in the box.
- The row under the box opens and closes; "Dismiss" lowers the count by one; "Restore" brings it back; the number on the button, in the card and under the boxes always agree.
- No suggestion is about price, availability, the agreement, the LinkedIn check or contact details.
- "Ask Dela AI" opens the facts box with the suggestion shown; "Write it" shows the text under the box and leaves the box unchanged.
- "Keep original" changes nothing. "Edit suggestion" uses no action. "Try again" shows its cost.
- "Use this headline" changes only that box; the green note and "Undo" show; "Undo" restores the earlier text; other unsaved boxes keep their text.
- After "Save changes" the suggestion is "Addressed"; after a failed save it is not.
- Changing and saving a box by hand marks its suggestion "Out of date".
- The banner, the checklist count and Talent visibility are the same before and after an audit.
- The attorney workspace shows no button, card or row, and "Preview profile" shows none of it.
- With no actions left the card says so and the saved audit can still be read.
