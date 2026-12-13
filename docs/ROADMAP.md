# DELA Phase 1 roadmap

**Note of 2026-12-04.** There is one site: www.lawfecta.co. It is live and has real members and real payments. It is not a test site. Any step below about a second site (lawfecta.com, "Live", "Staging") applies only if a separate copy is ever set up; do not treat anything on www.lawfecta.co as test data.

Each step: feature brief and Stacey's answers, build on the Lawfecta site (www.lawfecta.co, live, with real members), ChatGPT test, next step. The full plan, with what needs testing and what is waiting on Stacey, is docs/PLAN.md.
Stacey 2026-11-04: beta users start after Steps 4 to 6 are built and tested; meetings stay on Vectera.

| Step | What | Status |
|---|---|---|
| 0 | Setup and decisions (repo, Supabase, Decision Sheet, email and Vectera checks) | Done. Email through Brevo (working 2026-11-04); Vectera checked for meetings (docs/research/vectera-meetings-evaluation.md) |
| 1 | Foundation (BD sign in, access list, Staging and Live, roles, plans and limits, admin, audit, jobs, notices) | Built, on Staging |
| 1b | Release Control dashboard (push, code, watch, go back, alerts) | Built, on the test site; the real push waits for Live |
| 1c | Safety kit (internal): rule checker, fixed-stays-fixed, security scan, Dependabot, AI reviewers, monthly health report (brief docs/briefs/step-1c-safety-kit.md) | Built; GitHub settings waiting on Stacey |
| 2a | AI foundation for both sides: bring your own AI key (OpenAI or Claude, all plans), talk to the AI (microphone in every AI chat), and document uploads for attorneys (Files, "turn this into a playbook", templates kept with playbooks, storage by plan) (added to Phase 1 by Stacey 2026-10-29; brief docs/briefs/step-2a-ai-keys-voice-files.md). Built first, because Step 2 uses all three | Built, on the test site; secrets added by Stacey; waiting on the ChatGPT test |
| 2 | AI and playbooks (attorney side): the playbook definition, the firm playbook library with limits by plan (Free 10, then more per paid plan), chat with a playbook, versions, activity log, team comments approved by the playbook administrator, exports to Word, PDF, Markdown, HTML and CSV for Notion, Waybook, Monday and others (brief docs/briefs/step-2-playbooks.md) | Built, on the test site with Import from Scribe; waiting on the ChatGPT test |
| 2r | Import from Scribe, then the Process Recorder (brief docs/briefs/step-2-recorder-beta.md). Order set by Stacey 2026-11-03: 2a, then Step 2 built together with Import from Scribe (it lands on the playbook review screen), then the recorder, which reuses the 2a file storage and AI keys. Beta users start after Step 2 | Import from Scribe and the Process Recorder beta built, on the test site (2026-11-03). Chrome extension later |
| 2b | DELA in ChatGPT and Claude (MCP connector): sign in with Lawfecta, playbook tools first (added by Stacey 2026-10-27; brief docs/briefs/step-2b-mcp-connector.md) | Built 2026-11-04 with the suggested answers; on the test site; waiting on Stacey's test in her Claude and ChatGPT |
| 3 | Profiles and verification (both sides), including freelancer profile documents on the Step 2a file system (brief docs/briefs/step-3-profiles-verification.md) | Built 2026-11-04 with Stacey's answers, plus tech tools and the AI reading the member's own profile; on the test site; ChatGPT test in progress |
| 2s | Import from Scribe, more ways in: Word and PDF exports, several guides at once, a share link if Scribe allows it, the AI seeing screenshots (brief docs/briefs/step-2s-scribe-import-plus.md) | Brief written 2026-11-04, waiting on Stacey's answers |
| 4 | Matching, Flex Gigs, proposals and tech catalog; files shared with a freelancer for a gig (brief docs/briefs/step-4-matching-gigs-proposals.md) | Answered by Stacey 2026-11-05; building |
| 5 | Booking, calendars, meetings (Vectera, Stacey 2026-11-04) and chat inside DELA with off-platform payment checks | |
| 6 | Contracts and payments (Stripe test mode) | |
| Beta | Live set up in the Lawfecta Live organization, first push, widgets on lawfecta.com, beta members in small groups (after Steps 4 to 6 pass) | |
| 7 | Reviews, benches and webhooks | |
| 7b | Affiliates and referrals with Partnero (added by Stacey 2026-10-27; brief docs/briefs/step-7b-partnero-referrals.md). Part 1 now on the current site; Part 2 inside DELA | Brief updated, questions open |
| 8 | Launch readiness (end-to-end on Live, security, restore test, live Stripe switch) | |

Step 7b Part 1 starts now (Stacey 2026-10-27): Partnero on the current BD site, keyed by BD member ID, with credit banked for DELA. Part 2 (DELA payments, credit ledger, Refer and earn cards) follows payments in Step 6, because rewards are paid on money that has cleared. Part 1b (Partnero webhook into a DELA credit ledger) can go on Staging any time after Stacey answers.

Step 2b builds the connection once (sign in, permissions, limits, audit). After that, every later step adds its own tools to it (profiles in 3, gigs and proposals in 4, booking in 5, and so on), tested in the same ChatGPT prompt as the rest of that step.

2027 (Stacey 2026-11-12): tell a freelancer when an attorney bookmarks them; being seen shows progress and value on the platform. In 2026 bookmarks are silent.

2027 (Stacey 2026-11-12): a confirmation step when a member changes their sign-in email, done through Brilliant Directories, which owns sign-in, email and password. Fine without it for the pilot.

## 2027: one profile
Built early, 2026-12-11, as step 116 on Stacey's word (docs/briefs/step-116-profile-two-way.md): website edits come back into the form and a cleared box is cleared on the page, behind the switch profile_two_way. Still open for 2027: the photo and the categories in the same match, and asking the member before a website edit replaces a formatted box.
 (Stacey 2026-12-11: "add to roadmap for 2027 a better experience with ensuring the info in the backend reflects in their profile")
Goal: a member has one profile. Everything entered in DELA always shows on the public profile attorneys see, and what a member changes in the website's own profile editor (the WYSIWYG editor, which works today) comes back into DELA, so the two never differ.
Done in 2026 (step 115, docs/briefs/step-115-one-profile.md): the button "Fill from my Lawfecta listing" is removed, the tick box and "Save to DELA only" are removed, every save and every finished sign-up screen updates the directory listing, and no existing listing was changed (Stacey 2026-12-11): a listing updates the next time its profile is saved, by the member or by Michelle inside DELA.
Background, what the removed button did: it copied details from the member's Lawfecta directory listing (the public page on www.lawfecta.co) into any empty boxes on the DELA profile form. It never overwrote a box that already had something in it, and nothing was saved until the member clicked Save. It was built for members who already had a listing before DELA, so they did not have to type everything again. It did not send anything to the listing.
Left for 2027:
- Boxes DELA has that the listing has no place for (services and prices, task skills, hours, time zone, capacity, categories until bd.push_categories is on) and the profile photo changed in DELA (setting bd.photo_push is off): decide for each whether the listing shows it, and build it.
- Clearing a box in DELA does not clear it on the listing today. Decide whether it should.
- Changes made in the website's editor are not read back into DELA, except the photo and the first sign-up screen. Read them back, or make DELA the only place to edit.
- A person with both workspaces has one listing; today only the workspace of their website plan updates it.
- One preview that shows exactly what attorneys see on the website and in Talent.
At the end of the step 115 chat Claude asks Stacey whether to start this now or keep it for 2027.

## 2027 launch: Refer and earn (Stacey 2026-12-01: "add the launch of this to 2027. Nobody except the administrator should be able to see this information or have this menu button or be able to use this until we evaluate and launch it on the roadmap in 2027")
Refer and earn (step 103, brief docs/briefs/step-7b-partnero-referrals.md) is built, tested (checks 103 and 103b) and on the site, with the switch referrals at "staff". Today only the owner holds a Lawfecta Team role, so only Stacey sees the menu item "Refer and earn", its page, the Home card, the website dashboard card, the Help Center guide and the admin Referrals page. Every other member sees none of it, and the website card stores nothing about them. Invite links already shared say "This invite link is not active, but you can still join Lawfecta."
- Until the launch: do not give anyone else a Lawfecta Team role without first deciding whether they may see Refer and earn (the "staff" setting lets every Team role in). Do not change the switch.
- 2027 evaluation: reward amounts and the yearly cap (settings referrals.*), the lawyer's review of "The rules" card, whether to add outside affiliates (a Partnero account, the secret PARTNERO_API_KEY, the setting referrals.partnero_sync and Partnero's script on /invite), and spending credit at DELA checkout (credit_use dela_plans).
- 2027 launch: set the switch to "everyone", run the ChatGPT checks again (docs/tests/refer-and-earn-chatgpt-prompt.md, then 103b), and tell members.

## 2027 review: Onboarding (Stacey 2026-12-01: "I am unable to test right now - add to 2027 roadmap to work on this and collect feedback in between from users on bugs, issues etc")
Onboarding ("Get started" for attorneys, freelancers and agencies, with the license, LinkedIn and business checks) is built and live (31d150f and later). The one final ChatGPT test was not run. Until the 2027 review:
- Collect what members report instead of testing: bugs and problems through Userback (the website's feedback button; DELA tells Userback who the member is), the Lawfecta Team's To do page, and support emails. Keep a running list in docs/reviews/onboarding-feedback-2027.md (what happened, which side, the date, Userback link), no member data beyond what is needed to follow up.
- Fix anything that stops a member from finishing sign-up as it comes in (that is not left for 2027). Everything else waits for the review.
- 2027 review: read the collected reports, fix them together, then run the final test docs/tests/final-onboarding-chatgpt-prompt.md (with its notes; refresh the prepared test data first: the open gig, the Clio note "Write the note" in the admin Tech catalog page, the test accounts) and fix what it finds.
- Pilot checks still open for onboarding stay in docs/PILOT_CHECKS.md and are filled in from real use.

## 2027 review: Help Center (Stacey 2026-11-29: "only do the tooltips and anything that is critical - otherwise add it to roadmap for 2027 review")
The member side of the Help Center is built and on the site for the access list (92 guides, Learn more on pages and in the "?" tips). Left for the 2027 review, none built:
- Turn the Help Center on for everyone (admin area, Switches page, "Help Center"), Stacey's call after the pilot.
- Run the first Help Center check (docs/tests/step-99-help-center-chatgpt-prompt.md); it has no report yet.
- See Ask DELA answer a "how do I" question from the guides on Lawfecta's real AI key (PILOT_CHECKS 99-1).
- A test freelancer with no agency, so the refusal of an agency owner's guide can be checked on the site (covered by automated tests today).
- "Learn more" in a tip opened in the first second after a page loads: load the member's guide list earlier, so it shows at once.
- The glossary guide's "Use it to full capacity" could mention "Learn more" in the tips (a wording change in the admin Help Center tab, no release).
- Retake the guide pictures after a release that changes a screen (tools/help_shots.mjs), and reminders when a guide is due for review.
- More "?" tips: about 40 more words from docs/help/EVALUATION.md, each with its guide.
- The help panel's top row on very narrow screens (under about 360 px): "Help" overlaps "Open in Help Center" and "Close" wraps (seen in the tips check, 2026-11-30). Every button works.

## 2027 test and build: direct links open the right workspace (Stacey 2026-12-09: "no need to review and make direct links open the right workspace - i wuld say add to 2027 roadmap for us to test and build")
Seen in Stacey's ChatGPT check of the sidebar meter on 2026-12-09, with the owner account, which has both workspaces: with "Freelancer" chosen, a direct link to an attorney page did not open the attorney workspace. https://www.lawfecta.co/dela?tab=library opened the freelancer workspace with the note "This page is for attorneys" and a button to switch. https://www.lawfecta.co/dela?tab=delegate opened the freelancer Help page. Freelancer Home also went to "Get started" on that account. Until 2027:
- No change and no review. The note and its switch button work, and most members have one workspace.
- 2027, test first: which links (typed links, links in emails and notifications, links in the Help Center and in test prompts), on which accounts (both workspaces, one workspace, agency), and what a member expects to land on.
- 2027, then build: a feature brief with its questions for Stacey, the change behind a switch that starts off, its Help Center note, and one ChatGPT check for both sides.

## 2027: Ask Dela AI, the playbook chat (Stacey 2026-12-13, from her real chat after step 122d: "add to 2027 roadmap")
Seen by Stacey while building the workflow "New consult intake follow-up" at https://www.lawfecta.co/dela?tab=delegate. Nothing here is built. Each item gets a feature brief with its questions for Stacey before it is built.
1. Evaluate a scroll box for the chat. Today every question and answer makes the page longer, so a long chat becomes a long page and the message box, the tools card and "Your playbook so far" move far apart. Evaluate first (the chat in a box of fixed height that scrolls by itself, the message box always in view, the cards at the right staying in place), then decide.
2. The black bar over the message box. Clicking "Correct Dela AI's understanding" under an answer puts "That is not quite right." in the message box and shows a large black tip ("Write what Dela AI got wrong and click Send. This corrects this chat only; it changes no playbook and no instruction.") on top of the box, so the member cannot see what they type. Show that sentence as a small line under the box instead, or let it go away on the first key.
3. A "Start over" or "Clear chat" button. A member who went wrong has no way to begin again in the same place. Decide whether it empties this chat or opens a new one and keeps the old one under "Chats & pages", and ask before anything is lost.
4. "Review delegation tasks". Under Dela AI's answer this button does not feel useful in a playbook chat. Review what it does and who uses it; then remove it from the playbook chat, rename it or give it a clear result.
5. Connect one playbook or workflow to the next. A workflow has "Start and end points" ("Starts when", "Finished when"). The attorney needs a drop-down that lists every playbook, workflow, SOP and policy of the firm, to say "when this one is finished, that one starts" (and the other way round, "this one starts when that one is finished"). From the same place, when the next one does not exist yet, "Create the next workflow" starts a new chat with Dela AI that already knows where the first one ended. In Ask Dela AI the list shows when a workflow is done, so the attorney can pick the next one or create it. The goal is a knowledge base whose documents lead into each other. To decide in the brief: where the link shows (the editor, the Library, the swimlane chart), what happens when a linked document is renamed, retired or deleted, and how a chain of documents is shown.

## 2027, to consider: leftovers from the AI reviews of steps 122 and 122d (Stacey 2026-12-13: "add to 2027 roadmap to consider, only things that are critical to the release should be focused on right now")
None is a fault a member meets today and none touches money or fees. Nothing here is built. Items 1 to 3 should be looked at before "Find it for me" (switch tool_web_search, the Lawfecta Team only today) is opened to members.
1. "Find it for me": limits typed into the code instead of settings. Pages opened (5), the time limit (30 seconds), candidate addresses (3), web searches per find (up to 9 on Anthropic), words of output (2000 on OpenAI). The setting "Most web addresses Dela AI looks at" is ignored above 10. Move them to config/decisions.json.
2. "Find it for me": the cost can never be 0. With ai.tools.find_cost_actions at 0 the code still charges 1 action. Allow 0, or have the admin area refuse 0 with a clear message.
3. "Find it for me": "try again tomorrow" is not quite true. The daily limit (ai.tools.search_per_day) counts the last 24 hours, not the calendar day. Count by calendar day or change the message.
4. The tools card: the limit of 8 tools per card is typed into the page and the server. One setting that both read.
5. The tools card: four situations without an automatic test (the firm's tools list is full; tool_picker on "staff"; tool_reading off; the cursor staying in the link box while Dela AI reads).
6. The picker test in supabase/functions/api/tool_find_test.ts depends on tests that run before it and on the switch starting off. Make it stand on its own.
7. Help Center articles that kept old wording on the site after the step 120 rename (one article was fixed by migration 0382). The help generator and the other affected articles: see the suggested task "Make help revisions reach articles renamed by step 120".
