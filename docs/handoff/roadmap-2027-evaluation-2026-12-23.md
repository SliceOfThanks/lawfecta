# 2027 roadmap: evaluation and hand-off

Date: December 23, 2026. Evaluation only. Nothing was built, released or changed on Lawfecta (www.lawfecta.co).

**What this covers**

Every item added to the 2027 roadmap, in every chat's copy of the project, plus the later phases in the plan and the features that are built but not open to everyone. Each item is sorted into the public roadmap (what members would want to know is coming) or the internal roadmap (our own work).

**How it was done**

- Read all 19 versions of docs/ROADMAP.md across the 88 branches, and every "2027" and "roadmap" note in STATUS.md, docs/PLAN.md, the briefs, the research papers and docs/PILOT_CHECKS.md.
- Read the switches on the site today (Supabase, Lawfecta AI project, table feature_switches, December 23, 2026) to see what is open to everyone and what is held back.
- Did not open the site in a browser. "Where it stands" comes from the project's records and the switches.

## 1. The short answer

- The roadmap holds 20 items for members and 14 internal items. Section 3 and section 4 evaluate each one.
- The roadmap is not in one place. The main copy has 4 of the 13 roadmap sections. Six sections exist on one chat's branch only. Nine items were never written into the roadmap file at all (section 2).
- Nothing on the roadmap has a date, an order or an owner. Section 5 suggests an order.
- The largest 2027 item is not in the roadmap file: the end of the free period, when members move to paid plans (step 92). It has no brief and no date. It affects every member and should be planned first.
- Nine features are built and sit behind a switch for the Lawfecta Team or the access list. They are the closest things to "coming soon" and each needs a decision: open it, or put it on the roadmap with a reason.
- Three roadmap entries are out of date and should be rewritten (section 2).

## 2. The state of the roadmap itself

**Where the pieces are**

| Roadmap section | Where the full text is |
|---|---|
| Refer and earn, Onboarding, Help Center, direct links | Main copy and most branches |
| One profile | 9 branches. Not in the main copy |
| Ask Dela AI, the playbook chat | 6 branches. Not in the main copy |
| One document screen | 3 branches (newest: claude/adoring-meitner-gsm1yi) |
| Dela AI draws the swimlane chart | claude/adoring-meitner-gsm1yi and the chats built on it |
| The Playbook as the container | Only claude/fervent-wright-8sajnk |
| Leftovers from the AI reviews of steps 122 and 122d | Only claude/optimistic-gates-qwk1zg |
| The "Linked checklist" card on a phone | Only claude/relaxed-curie-jhwpun |
| Community articles | Only claude/adoring-sagan-66twih |
| The new Library review | Only claude/keen-lamport-4gnj7m |
| An AI helper guide for attorneys (one line in the Help Center section) | Only claude/serene-wright-6ktw06 |

**On the 2027 list, but never written into the roadmap file**

- Attorney team seats (docs/briefs/roadmap-2027-attorney-team-seats.md)
- One-time login sharing (docs/briefs/2027-login-handoff-password-link.md)
- "Save draft" on step 1 of "Post a New Gig" (docs/PLAN.md)
- Attorneys create their own Library areas (docs/PLAN.md and the step 113 brief)
- The Talent filters on a phone (docs/PLAN.md and the step 29 brief)
- The end of the free period, step 92 (the step 90 brief)
- Automations from the Dela AI chat (two research papers on claude/upbeat-davinci-10ctry)
- The analytics dashboard in Brilliant Directories (a plan on claude/epic-brown-d7bywy)
- A guard in the Releases tab for going back past step 135 (the step 135 brief)

**Entries that are out of date**

- "2027: one profile". Most of it was built early as step 116 (December 11, 2026). What is left: the photo and the categories in the same match, asking the member before a website edit replaces a formatted box, and one preview. The entry still reads as if the whole item is open.
- "Connect one playbook or workflow to the next" (item 5 under Ask Dela AI). Step 126, Workflow links, was built the next day and is on the site for the Lawfecta Team (switch workflow_links). Since step 134 no new Workflow can be made, so the links need a fresh look for SOPs.
- The Phase 1 table at the top of the file still names a test site, Staging and steps "waiting on the ChatGPT test" from November. The site has run far past it (step 143).

**Recommendation**

- One chat merges every section into a single docs/ROADMAP.md with two parts, "Public" and "Internal", using this document as the list.
- On December 21, 2026 Stacey told the step 133 chat that no other chat should carry the Playbook section. The merge therefore waits for her word.

## 3. The public roadmap

**Rules for anything shown to members**

- Three groups: "Coming soon" (built, being finished), "Planned" (decided, not built) and "Exploring" (being evaluated, may not happen).
- No dates. No prices, reward amounts or limits. No vendor names. Nothing that points at a fault or a weak spot.
- Items Stacey marked "for consideration" or "evaluation" go under "Exploring", never "Planned".

### Coming soon: built, not open to everyone

#### P1. The Help Center for every member

**What it is**

Help articles inside Dela AI, "Learn more" links on pages and in the "?" tips, and Dela AI answering "how do I" questions from the articles.

**Where it stands**

Built. The switch help_center is on the access list today. The first check file has no report.

**Evaluation**

High value for every member and low risk, because it is reading only. Opening it also removes support load before the paid plans start. The open tasks are small (item I4).

**Next step**

Stacey's word to set "Help Center" to Everyone (admin area, Switches page).

**Suggested public wording**

"A Help Center inside Dela AI, with guides for every page and answers from Dela AI."

#### P2. Refer and earn

**What it is**

A member invites others and earns credit. Menu item "Refer and earn", a Home card, a website dashboard card and a Help Center guide.

**Where it stands**

Built and tested (checks 103 and 103b). Switch referrals is on "staff", so only the owner sees it. Launch moved to 2027 by Stacey on December 1, 2026.

**Evaluation**

Ready in code. Four decisions hold it: the reward amounts and yearly cap, the lawyer's review of "The rules" card, whether to add outside affiliates through Partnero, and spending credit at checkout. Spending credit only matters once paid plans exist, so this launches best with or after the end of the free period.

**Next step**

The lawyer's review first, because nothing else can open without it.

**Suggested public wording**

"Invite colleagues to Lawfecta and earn credit." No amounts.

#### P3. Link one document to the next

**What it is**

A document says what starts it, when it is finished and what comes next, and the link shows on both documents.

**Where it stands**

Built as step 126 for Workflows. Switch workflow_links is on "staff". Two things were asked for before Everyone: hide a linked document's title from a reader who cannot open it, and four browser tests.

**Evaluation**

Stacey asked for this herself on December 13, 2026, so interest is confirmed. It needs rework because new documents are SOPs since step 134. It belongs with the Playbook container (P6), which also orders documents.

**Next step**

Decide in the P6 brief whether links between SOPs stay a separate feature or become the order inside a Playbook.

**Suggested public wording**

"Connect your documents, so finishing one leads into the next."

#### P4. "Find it for me"

**What it is**

Dela AI searches the web for a tool's help center and reads it, so the firm does not have to paste the address.

**Where it stands**

Built (step 122c). Switch tool_web_search is on "staff".

**Evaluation**

Useful and easy to explain. Three items must be fixed before members get it (item I8): limits typed into code, a cost that can never be 0, and a "try again tomorrow" message that is not quite true.

**Next step**

Fix those three, then open it.

**Suggested public wording**

"Dela AI finds and reads the help pages for the tools your firm uses."

#### P5. Other features that are built and held back

Each needs one decision from Stacey: open it to everyone, or keep it back and say why on the internal roadmap.

| Feature | Switch | Open to today | Public? |
|---|---|---|---|
| From the chat to a finished draft (step 142) | chat_to_draft | Nobody (off) | Yes, "Coming soon" |
| The wait card while Dela AI writes (step 143) | gen_progress | Access list | No, too small to list |
| Settings in three tabs, AI options in plain words (step 143) | settings_tabs | Lawfecta Team | No, too small to list |
| Freelancer Profile page in tabs (step 129) | profile_tabs | Lawfecta Team | Yes, with P13 |
| Team work: assign a document to your own team (step 73) | team_assignments | Access list | Yes, "Coming soon" |
| Handoff kit (steps 55 to 59) | handoff_kit | Access list | Yes, "Coming soon" |
| Connect a Scribe account (step 76) | scribe_connect | Access list | Yes, "Coming soon" |
| Services and Promotions pages, and the Blog (step 83) | master_pages | Access list | Yes, "Coming soon" |
| Dela AI uses Lawfecta's training material and state rules (step 122b) | dela_training | Lawfecta Team | Yes, "Coming soon" |

### Planned

#### P6. Playbooks that hold the whole process, with checklists that come along

**What it is**

- A Playbook becomes the container for a firm's SOPs, policies and checklists, in order. One document can sit in several playbooks.
- "Always use this checklist" on an SOP: the checklist comes along with every gig and Team work assignment made from that SOP.
- Dela AI groups the checklist's items into the gig's milestones by itself.

**Where it stands**

Built once as step 131 and never released, because step 134 changed the same screens first. The build is on claude/fervent-wright-8sajnk. Stacey's decisions are recorded. It must be built again on the live version.

**Evaluation**

The strongest item on the roadmap for attorneys. It ties the Library to hiring, which is the product's main promise. It is also the largest build: a new brief, a rebuild, seven help articles to revise. Three smaller things wait on it: several SOPs suggested in one chat, the held swimlane items, and P3.

**Next step**

A new feature brief on the live version. Mark it "Planned" in public only after Stacey confirms it moves from "for consideration" to a build.

**Suggested public wording**

"Playbooks that hold your SOPs, policies and checklists in order, and checklists that follow the work when you hire."

#### P7. A smoother Dela AI chat

**What it is**

Four changes Stacey saw in her own chat on December 13, 2026: the chat in a scroll box so the message box stays in view, the black tip that covers the message box, a "Start over" or "Clear chat" button, and a review of the button "Review delegation tasks".

**Where it stands**

Not built. Each needs a brief.

**Evaluation**

Small builds with daily benefit, because the chat is where attorneys spend their time. The scroll box should be evaluated first, since it changes where the other three sit. Step 142 and step 143 changed this page after the note was written, so each item should be checked on the live page before a brief.

**Next step**

One brief for all four.

**Suggested public wording**

"A cleaner Dela AI chat: it stays in view as it grows, and you can start over."

#### P8. Freelancers are told when an attorney bookmarks them

**What it is**

A notice to the freelancer. Bookmarks are silent in 2026.

**Evaluation**

Small build, real value: it shows a freelancer they are being seen before any hire. To decide: whether the attorney is named, and how often notices go out.

**Suggested public wording**

"Freelancers see when an attorney saves their profile."

#### P9. "Save draft" when posting a gig

**What it is**

Step 1 of "Post a New Gig" can be saved and reopened from Projects. Today nothing is stored before Dela AI writes the draft.

**Evaluation**

A common expectation and a medium build: a stored record of an unfinished step 1, a way to reopen it and a way to delete it. Stacey chose "Add for 2027 build" on November 18, 2026.

**Suggested public wording**

"Save a gig you have started and finish it later."

#### P10. Firms create their own Library areas

**What it is**

Today a firm picks from twelve areas and can turn each on or off. In 2027: revisit the list after seeing how firms use it, and let attorneys add their own.

**Evaluation**

Do the review of real use first. It may show that two or three more fixed areas are enough.

**Suggested public wording**

"Add your own areas to your Library."

#### P11. Better on a phone

**What it is**

Three items: the Talent filters as a slide-up panel, the SOP's "Linked checklist" card (missing below about 800 pixels; fix 124c is written and tested, held for 2027), and the help panel's top row on very narrow screens.

**Evaluation**

The checklist fix is ready and is a fault, so it should go first. Publicly this is one line. Internally they are three separate releases.

**Suggested public wording**

"Improvements for phones and small screens."

#### P12. One profile, finished

**What it is**

What is left after steps 115 and 116: the photo and categories in the same match, asking before a website edit replaces a formatted box, one preview that shows exactly what attorneys see, and one listing for a person with both workspaces.

**Evaluation**

The main promise is already live. The preview is the part members would notice most.

**Suggested public wording**

"Preview your profile exactly as attorneys see it."

#### P13. Community articles

**What it is**

A message when the Lawfecta Team approves or declines an article, and a cover picture on the website's list pages.

**Evaluation**

Both are small. The message matters more: today a freelancer only finds out by opening "Your articles".

**Suggested public wording**

"Get a message when your article is published, and add a cover picture."

#### P14. A guide to every AI helper for attorneys

**What it is**

One Help Center guide listing every helper an attorney has, as freelancers have since step 108c. A help article only.

**Evaluation**

Cheap and useful once the Help Center is open. Too small to list on its own in public: fold it into P1.

### Exploring

#### P15. Dela AI draws the swimlane chart with the draft

**What it is**

An offer in the chat to draw the chart when Dela AI drafts an SOP, and a setting to always draw it or ask each time.

**Where it stands**

Not built. Stacey asked for evaluation on December 21, 2026. Eight questions are listed for the brief.

**Evaluation**

Good idea with one money question: drawing by Dela AI costs 2 actions today, drawing from the steps is free. The free route could be the default so no member is charged by surprise. Any new price is Stacey's decision.

**Suggested public wording**

"Have Dela AI draw the swimlane chart as it drafts your SOP."

#### P16. Team seats for law firms

**What it is**

A Team tab with a seat counter, roles (Owner, Admin, Member), invitations and extra seats on the Business plan.

**Where it stands**

Roadmap only. The first 2027 task is a feasibility review of Brilliant Directories Sub Accounts and seat billing, with a written estimate.

**Evaluation**

High interest from firms and a reason to choose Business. Risk is in the billing: Brilliant Directories may not support a recurring add-on line. Two prices are on file for an extra seat ($25 a month in the request, $15 a month in config/decisions.json), so the review needs Stacey to choose one. Agencies already have seats in Dela AI, which the build can reuse.

**Suggested public wording**

"Add your team to your firm's Lawfecta account."

#### P17. One-time login sharing inside an engagement

**What it is**

An attorney shares a login with a hired freelancer through a link that opens once and expires. Dela AI never stores the password.

**Where it stands**

Plan approved by Stacey on November 13, 2026. Five questions wait for her answers. It changes a written rule ("logins never go in Dela AI"), so the terms need a lawyer's look and the privacy policy needs a new provider.

**Evaluation**

A real need for firms without a password manager. The risk is trust: it must be explained with care. Keep the provider's name out of public wording.

**Suggested public wording**

"A safer way to give a freelancer access to your firm's tools."

#### P18. Automations from the Dela AI chat

**What it is**

When a chat shows an automation opportunity, Dela AI writes a fixed workflow with visible steps. The attorney tests it on past items and switches it on.

**Where it stands**

Research only (December 22, 2026): a four-release build plan and an evaluation of the attorney's screens. Not on the roadmap file. Stacey has not decided.

**Evaluation**

The most ambitious item and the one with the most outside interest. Open points from the research: the word "Automate" already means something else on several screens, and no real attorney's reaction is on record. A short test with real attorneys on a clickable mockup is advised before any build.

**Next step**

Stacey decides whether it goes on the 2027 roadmap. Keep it off the public roadmap until then.

#### P19. Connect the tools you already use

**What it is**

Phase 2 in the plan: practice management (Clio, MyCase and others), Google and Microsoft calendars and contacts, storage, e-signature. Read-only first, write-back later with the attorney's approval. Calendar sync has a switch already (calendar_sync, off).

**Evaluation**

High public interest. Each connection is a project of its own with its own security review. Name no product in public until its connection is being built.

**Suggested public wording**

"Connect Dela AI to the tools your firm already uses."

#### P20. Smaller items from the later phases

| Item | Where it stands | Public? |
|---|---|---|
| Process Recorder Chrome extension | Phase 1B, not built | "Exploring" |
| Playbook marketplace | Phase 1C, not built. Commission is in the Decision Sheet | "Exploring" |
| More actions from ChatGPT and Claude | Phase 1B, not built | "Exploring" |
| Meeting recording and transcripts | Switch meeting_recording is off. Two answers from Stacey are open | "Exploring" |
| Delegate a whole playbook as one gig | Named in the Playbook section as "later, Stacey's choice" | With P6 |
| More than one hire on one gig | Switch multiple_hires is off | "Exploring" |
| Confidential materials in engagements | Switch confidential_materials is off | Not until P17 is decided |

## 4. The internal roadmap

#### I1. The end of the free period and the old site's members

**What it is**

- Step 90b: move members from the old site (www.lawfecta.com) to Lawfecta (www.lawfecta.co).
- Step 91: keep the old site in step, because the Apple app runs through it.
- Step 92: "The platform is free for everyone until 2027, and then we need to be able to downgrade people and upsell them to the subscription plans."

**Where it stands**

Step 90a (reading only) is on the site for the Lawfecta Team. Steps 90b, 91 and 92 are not built. Waiting on Stacey: the old site's API key in Supabase, the ten-minute password test and the plan map. Step 92 has no brief.

**Evaluation**

The most important 2027 item. It touches every member, money and Brilliant Directories plans. It needs a brief, a date and a member notice before anything else on this list. Members should hear about it through its own announcement, never through a roadmap line.

**Next step**

Stacey sets the date the free period ends. Then a brief for step 92.

#### I2. Onboarding review

**What it is**

"Get started" for attorneys, freelancers and agencies is live. The final test was never run. Reports are collected in docs/reviews/onboarding-feedback-2027.md.

**Evaluation**

That file holds one entry. Either members report nothing or reports are not reaching the file. Check Userback and the To do page before the review. Run this before the free period ends, because sign-up is where paid plans begin.

#### I3. The new Library review

**What it is**

Steps 109a to 109e went to everyone on December 12, 2026 on automated tests alone. In 2027: run the one check file, see two real-use checks, and settle Stacey's open choices (lock an invite link to the typed email, let freelancer-only accounts open a Library they were invited to, the suggested numbers).

**Evaluation**

The Library has changed a great deal since (steps 113 to 135). The check file will need rewriting before it can run.

#### I4. Help Center tasks

- Run the first check (docs/tests/step-99-help-center-chatgpt-prompt.md).
- See Dela AI answer a "how do I" question on Lawfecta's real AI key.
- A test freelancer with no agency.
- Load the guide list earlier, so "Learn more" shows at once.
- Retake guide pictures after a screen changes, and reminders when a guide is due for review.
- About 40 more "?" tips.
- Articles that kept old wording after the step 120 rename.

**Evaluation**

None blocks opening the Help Center (P1). The pictures matter most, because many screens changed in December.

#### I5. One document screen

**What it is**

Four parts left after step 135: the "Approved version" page in the new screen, one door for creating a document, removing the older screens, and a check on every build. Plus the squeezed step words in edit mode.

**Evaluation**

The "Approved version" page is the part members see, and it shows wrong numbers today (the draft's "Quality notes" under the approved heading). That part could be listed publicly as a fix. The rest is clean-up that lowers the cost of every later change to the Library. Removing the older screens waits for Stacey's words to delete 8 old test documents.

#### I6. Direct links open the right workspace

**What it is**

For a person with both workspaces, a link to an attorney page opens the freelancer workspace if "Freelancer" was chosen last.

**Evaluation**

Affects few members today. It grows with every email and Help Center link. Test first, as the entry says.

#### I7. Confirm a new sign-in email

**What it is**

The website changes a sign-in email without confirming the new address. The fix runs through Brilliant Directories (a setting or a request to their support).

**Evaluation**

An account safety gap. Worth doing before paid plans, because an account then carries a subscription. Keep it off the public roadmap.

#### I8. Leftovers from the AI reviews of steps 122 and 122d

Seven items. Three block P4 ("Find it for me"). The other four are settings and tests no member sees.

#### I9. Fixes that are known and waiting

| Fix | Where it stands |
|---|---|
| "Linked checklist" box stays on "Loading the linked checklist..." when "Ask Dela AI" is closed | In the live code on December 18, 2026. Not rechecked since. A member meets this |
| "Step 2 of 5 in" a heading's name does not show in the editor | Same |
| "Linked checklist" card missing on a phone (fix 124c) | Written and tested on claude/relaxed-curie-jhwpun. Held for 2027 by Stacey |
| A guard in the Releases tab for going back past step 135 | Not built. A written note covers it today |
| Help seed safety check (commit e7b42133) | Written. Can be carried into any build |

**Evaluation**

The first row is a fault on a page attorneys use often. It could go out before 2027 on Stacey's word.

#### I10. Community articles, behind the scenes

A daily clean-up of pictures never saved in an article, a separate secret for picture links (Stacey adds it in Supabase), following a plan's own "Post Moderation" choice, two wording fixes, and whether Delete removes the website post for good.

#### I11. Analytics dashboard in Brilliant Directories

**What it is**

A plan from December 22, 2026 for an admin dashboard. Of the 12 sections in the mockup, 5 can be built from existing data, 4 partly and 3 need new data first. The draft has no real login check, which must be proven before anything is installed.

**Evaluation**

Useful for running the business in 2027, above all once paid plans start. Internal only.

#### I12. Refer and earn, before launch

Until launch: give nobody else a Lawfecta Team role without deciding whether they may see Refer and earn, because "staff" lets every Team role in.

#### I13. Dates and housekeeping

- January 15, 2027: the first backup restore drill is due.
- January 16, 2027: the test attorney's entry for the Team-only features ends. Renew it if a check needs it.
- Review all AI limits after one month of real AI cost (noted with step 106).
- The swimlane items held "until step 131 is live": ask Stacey whether they still wait, now that step 131 moved to 2027.
- A list of sign-in passes in the admin area, Verification (step 140).
- "Signed in as" with the email on "Get started" and Home (from the onboarding report).
- Meeting transcripts: Stacey's two answers are open.

#### I14. The roadmap file

Merge it into one file and rewrite the three stale entries (section 2).

## 5. A suggested order

This is a recommendation. Nothing here is decided.

| When | Public | Internal |
|---|---|---|
| First | Help Center for everyone (P1). "Find it for me" (P4) | The date and brief for the end of the free period (I1). The roadmap merged (I14). The "Linked checklist" fixes (I9). Restore drill |
| Before paid plans start | The built features in the table in P5, decided one by one | Onboarding review (I2). Confirm a new sign-in email (I7). New Library review (I3) |
| With paid plans | Refer and earn (P2) | Analytics dashboard (I11) |
| After | Playbooks as containers with P3 (P6). Chat improvements (P7). The small planned items (P8 to P13) | One document screen (I5). Direct links (I6) |
| Later in the year | Team seats (P16). Login sharing (P17). Swimlane (P15). Automations (P18). Tool connections (P19) | Feasibility reviews for each |

## 6. Decisions for Stacey

1. The date the free period ends.
2. Whether one chat merges the roadmap into a single file with "Public" and "Internal" parts.
3. For each built feature in the table in P5: open it, or hold it.
4. Whether the Playbook container moves from "for consideration" to "Planned".
5. Whether Automations goes on the 2027 roadmap.
6. Whether the "Linked checklist" fixes go out before 2027.
7. Where the public roadmap is shown (a page on the website, the change log page, or both).

## 7. Not verified

- No screen was opened in a browser for this evaluation.
- The two live faults in I9 were last confirmed on December 18, 2026.
- The count "92 guides" in the Help Center entry dates from November 29, 2026.
- The analytics plan and the automations papers were read in part (their verdicts and outlines).
- "Needs work later" notes in docs/PLAN.md that do not say "2027" or "roadmap" are not included. There are many, and they belong to their own steps.
