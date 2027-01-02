# DELA Phase 1 plan

Last updated 2026-11-06. The one-page picture (built, in progress, next, before the MVP, after) is docs/MVP_OVERVIEW.md. Stacey's own checklist, in order, is docs/STACEY_TODO.md. Read this with STATUS.md. It shows what is done, what is being tested, what needs work, what is waiting on Stacey, and what comes next.

Stacey 2026-12-27: no release hand-off document any more (CLAUDE.md). A release ends with the change log entry. Older lines here that name a hand-off document as written are history. The old release hand-off files and the HelpCrunch export tool with its folder are deleted (Stacey 2026-12-27): the lines below about tools/helpcrunch_export.py and its nine guides no longer apply.

## Step 82e: the code is finished (the last guards RELEASED 2027-01-02, release record 104)
What is left has no code. (1) Stacey claims one test listing ("Test Lane Family Law") and looks in that account's Library for 3 documents under "Needs your review": pilot check 82e-3, the only step of the path never seen on the real site. (2) A first real batch of 5 to 10 attorneys, then the 200. (3) Done 2027-01-02 on Stacey's word ("Hide test listings"): the five test listings (website members 2430 to 2434) are on the hidden test accounts list, test_accounts rows 56 to 60, with no plan and a note that they are not logins for check files. They come off the website after the claim test. The open items of AI review 178 are in STATUS.md; none blocks and no release is planned for them.

## Step 82e: the plan of 2027-01-02 that release 104 built (kept for the record)
Stacey 2027-01-02: outreach is done by hand in Instantly and is outside this project ("this will be done manually by us"); "see who claimed" is done with her Brilliant Directories connector or the Pipeline page, so the Lawfecta Team connector is used once for each batch, for reading listings, checking sheets, drafting and copying.
The path: (1) CSV import in the Brilliant Directories back office; (2) Team connector: read listings, check the two sheets, draft, copy; (3) outreach in Instantly, by hand; (4) the attorney claims and the documents arrive (automatic; never seen on the real site, pilot check 82e-3); (5) who claimed: Brilliant Directories connector or the Pipeline page.
One last release (AI review 177's open items): refuse a second draft while the document's newest run is open; the "content only" label at the top of a draft result and in sop_set_status; rename the help page setting and add a way to drop a kept page; the 30 minute limit and the setOthers sizes as settings; the five missing tests. Plan: 2 build agents (database; server and tests) in parallel, 2 review agents, 1 debug agent only if a suite fails; one GitHub Tests run, one AI review.
Not needed for the path, not planned: more work on outreach_mark, pipeline_stalled or team_activity; a Brilliant Directories plugin.
Then the pilot, no code: Stacey claims one test listing; a first real batch of 5 to 10 attorneys; remove the test listings.

## Step 82e: connector polish and budget accuracy (RELEASED 2027-01-02, release record 103)
Released: commit 824e0c3e, api function 292, migration 0937. AI review 177: nothing "Must fix"; its open items are in STATUS.md. The code for step 82e is finished; what is left is the pilot.
docs/briefs/step-82e-release-a-b.md. Migration 0937. Release when GitHub Tests pass and the one AI review marks nothing "Must fix". After it: Stacey claims one test listing (pilot check 82e-3), then the first real import and sheet.

## Step 82e: fixes from the first connector test (RELEASED 2027-01-01, release record 102)
Released: commit a53f7a21, api function 291, migration 0936. AI review 176: nothing "Must fix"; its six open items are listed in STATUS.md. Next: Stacey refreshes the 8 test copies (take back, draft again, read, copy again) and claims one test listing.
- docs/briefs/step-82e-connector-test-fixes.md. Release when GitHub Tests pass; one AI review.
- Then on the test data: withdraw the 8 copies, redraft the 5 masters, copy again, Stacey claims one test listing (pilot check 82e-3).
- Open after it: the budget holding an old run's amount; a Clio note on the Tech catalog page; the cost estimate setting ($0.40 a document against about $0.12 real), Stacey's call.

## Step 82e after AI review 173 (released 2027-01-01, record 101)
- Released to the Lawfecta Team: run number per draft, one cost per draft, refusal reads as refusal, screen tests, "1 listing" wording.
- Next, in one release, after Stacey's first attorney import or first SOP sheet: the seven open items from AI review 175 listed in STATUS.md, starting with the server test for the run number.
- Keep pipeline.prep_hold_minutes at 3 or more.

## Step 82e after AI review 172 (released 2027-01-01, record 100)
- Check report received 2027-01-01: 14 of 15 passed, nothing broken. Still to be seen for real: an attorney on the claim plan read into the pipeline, and the first real sheet.
- Small correction for the next release: "Copied 1 listings" should read "Copied 1 listing".
- Next in this chat's scope, from AI review 173: a run number per draft so a late cost record cannot end a newer draft; a two-connection test for the spend record; browser tests for the held line, the copy button after a failed reload and the 'may be short' notice; lock the old dela_claim_flags(bigint[]).
- Decided by Stacey: people who asked not to be listed stay in the copied sheet, marked. Not to be built.

## Newest (2027-01-01): step 82e, claim listings from a back office import and SOP sets and checklists through the Team connector. RELEASED for the Lawfecta Team (record 98, a7d60d8e; docs/briefs/step-82e-prepared-process-pack.md)
- Waiting on Stacey: the check file docs/tests/step-82e-claim-import-and-sets-check.md; editing the SOP subject list in Settings if she wants.
- Needs testing with real use: pilot checks 82e-1 to 82e-3 (the first read after a real import, the first real sheet, a real attorney who claims).
- Follow-up RELEASED 2027-01-01 (release record 99, commit 7b6feae7, migration 0933; docs/briefs/step-82e-followup-fixes.md). Next work for this step, from AI review 172 (STATUS.md lists all): warn when the flag lookup fails; Stacey decides whether people who asked not to be listed are left out of the copied sheet; record a draft's cost before the save; the hold's length as a setting; its own task name in the AI usage log.
- Next: nothing more in this step until Stacey reports the check or the first sheet.

## Newest (2026-12-31): step 156, the attack test and its fixes. RELEASED for every member (record 97, bc42a4b6; docs/briefs/step-156-attack-test.md)
- Waiting on Stacey: the six new limits (confirm or change); the findings left open in the brief.
- Needs testing: pilot checks 156-1 to 156-3.
- Needs work, from AI review 170 (STATUS.md lists them): fee sums above about $28,600; the attorney fee after a change order before the first payment; the "given" list of a removed team member; claim codes used up by a stranger; the six settings in config/decisions.json.
- Needs work, from the attack test: close old Stripe Checkout pages when a change order is signed; end a connected AI app's access when the website account goes; "bad request" in place of "server error" for garbage values; count the free first draft before it is written.
- Next: the two fee items first.

## Newest (2026-12-31): step 155, Community's "Articles" tab lists the Lawfecta blog. RELEASED to the Lawfecta Team as record 95, the site runs f54ce18c (STATUS.md)
- Done: the brief, migration 0910 (switch community_blog, two settings), the live read from the website, the list with "Browse by audience" and "Topic", the help guide (wave 127), the tests, the check file.
- Agent check 2026-12-30: 14 of 17. Fixes on the branch (only articles by an active writer, dark red titles, the setting guard), not released: needs GitHub Tests and Stacey's "release", then a second agent run of the corrected check file, then her word for Everyone (the change log entry goes out then).
- Needs work: a link with ?side= on a page both sides have. To watch in January 2027: the 8 scheduled blog articles appear on the tab on their Start/Publish day.
- Needs work, next release (AI review 169): refuse a blog post type equal to the community article post type; tests for a website that does not answer, a blog longer than one page, the switch on Lawfecta Team only, and the date test.
- Needs work after Everyone: the guide "The new Community" still describes "Articles" as freelancer articles; a picture for the new guide; a page that lists every community article (Stacey: "eventually").

## Newest (2026-12-29): fix, "Recipient Review & Acceptance" showed only an error for a gig draft that hands over a whole document. RELEASED as record 94, the site runs 35d81ef9 (STATUS.md)
- Done: the cause, the fix in app/dela-app.js, the test in tests/pw/doc-handoff-test.js, the release.
- Needs testing: Stacey opens her draft again (docs/PILOT_CHECKS.md FIX-PREVIEW-1).
- Needs work, from AI review 168, earlier work: the three pricing widgets show old limits and must be corrected before they are installed; the other notes are listed in STATUS.md.

## Newest (2026-12-26): step 153 follow-up. RELEASED for every member (record 93, 8684f276; STATUS.md)
- Waiting on Stacey: the three pricing widgets on the website (she said she will install them).
- Needs work, small: a test for a monthly price change after a plan change; a browser check for the Subscription page fee note; older fee tests that still type 750 and 500; the slow upload wait in tests/pw/profiles-test.js.
- Next: pilot checks 153-1 to 153-3.

## Newest (2026-12-26): step 153, hired on the Free plan at 7.5% (paid plans 5%). RELEASED for every member (record 91, 5baec022; docs/briefs/step-153-free-freelancer-fee.md)
- Needs testing: the agent check docs/tests/step-153-free-plan-fee-chatgpt-prompt.md (two jobs are prepared; not run yet).
- Waiting on Stacey: install the three pricing widgets (Freelancer, Agency, All); the free Pro trial stays at the paid fee (Stacey 2026-12-26).
- Needs work: done in the follow-up above, waiting for release.
- Next: pilot checks 153-1 to 153-3.

## Newest (2026-12-26): step 154, the bar license pop-up fix and the link to the state bar profile. RELEASED as record 90, the site runs b31b4e28, license_bar_link on for everyone (docs/briefs/step-154-license-form-and-bar-link.md)
- Needs testing: Stacey's agent runs docs/tests/step-154-license-form-chatgpt-prompt.md (13 steps, the owner login only). docs/PILOT_CHECKS.md 154-1 and 154-2.
- Done 2026-12-26: Stacey's agent ran the check, 13 of 13 steps pass; step 154b released as record 92 (the site runs 3bacb381).
- Needs work: nothing before 2027. The open items of AI review 163 are in docs/ROADMAP.md (Stacey 2026-12-26: not critical, 2027).
- Waiting on Stacey: nothing. Both questions are on the 2027 roadmap.
- Next: nothing for this step until 2027. Every later release from any chat must contain 3bacb381.

## Newest (2026-12-24): step 149, Profile audit by Dela AI. RELEASED in record 77 (commit 90d8a80a), profile_audit on for the Lawfecta Team and the access list, profile_audit_score for the Team only (docs/briefs/step-149-profile-audit.md)
- Next, in order: Stacey's report on the check file (sent 2026-12-24, the two test profiles prepared); the Team-only trial tool and the score trial with a real AI (spread, rewrite lift, cost); then her word for Everyone, with the change log entry and the hand-off at that point.
- To fix later: the timing check in tests/pw/usage-test.js (admin Trials) that failed once on GitHub.

## Newest (2026-12-26): step 141 fix, "Import from LinkedIn" seemed to change nothing. RELEASED as record 89, the site runs 51d5400b (docs/briefs/step-141-import-from-linkedin.md, "Fix of 2026-12-25")
- Done: the cause, the fix in the browser code, the test (tests/pw/linkedin-import-test.js, part 7b), the release, the change log entry.
- Needs testing: Stacey imports her LinkedIn PDF again on the second test freelancer (docs/PILOT_CHECKS.md, 141-5).
- Done 2026-12-26: the tests AI review 160 asked for.
- Built, not released: the one fault they found (an attorney who adds only "Firm" landed on "Contact details"; the boxes are in "Basics"). It waits for a later release that contains the branch claude/gracious-bohr-lz9eai. Stacey 2026-12-26: no release from this chat; another chat releases.

## Newest (2026-12-26): fix for the empty strip above the header. RELEASED as record 87, to everyone (docs/briefs/fix-space-above-header.md)
- The 10 pixels the website's empty paragraph added above and below the app are gone (shared/dela-core.js, tests/pw/page-gap-test.js). The site runs 02cb483e.
- Waiting on Stacey: a new picture of the top of the page from Safari on her phone, signed in. Her first picture showed about 60 pixels; the 50 beyond this fix are not from the website page (her computer picture shows none), so Safari is the candidate left, not confirmed (pilot check GAP-1).

## Newest (2026-12-24): step 152, the profile as an attorney sees it, redesigned. RELEASED as record 81 to the Lawfecta Team and the test accounts (docs/briefs/step-152-attorney-profile-redesign.md)
- RELEASED 2026-12-25 as record 81 (commit d7adecd7a4590fd3cff44e0b253584583873294c, api function version 276, migrations 0840_talent_profile_v2 and 0841_help_talent_profile_v2, sealed, health good, GitHub Tests run 51691955653, AI review issue 152 with no Must fix). It holds release 80 (profile audit chat) and the Community fix b7af038e. Switch talent_profile_v2 = list (the Lawfecta Team and the access list, which holds only test accounts). Members see nothing new. No change log entry and no hand-off yet: both come when the switch goes to everyone. Check file sent: docs/tests/step-152-talent-profile-chatgpt-prompt.md (test freelancer, then test attorney; both signed in from a browser on 2026-12-24).
- RELEASED 2026-12-26: record 88, step 152 fix 4 (Stacey: "Release the Trust & reviews wording fix"). "What the check covers" reads "In the LinkedIn check, Lawfecta confirms the member's identity and their LinkedIn profile. It does not rate the quality of their work.", whatever the check's state. Site runs 6a61c7ab035b6c4381a53251c950ccd4ae1f2214. Before it: code_version read (02cb483e, record 87), claude/adoring-keller-ck4gun and claude/youthful-shannon-azursm merged. One screen file (shared/dela-core.js); no migration, no api deploy. dela_code_pull ready, released, sealed, health 200. GitHub Tests run 51893257939 passed. AI review issue 159: no must fix; its test notes 1 to 3 closed in the next commit (tests only); note 4 (an expired sign-in on "Send message") and note 5 (another chat's page-gap test) left. Change log entry in docs/CHANGELOG.md. No help article changed, so no hand-off document. The two "Services" tabs stay as they are (Stacey asked for a recommendation and released only the wording). STEP 152 IS CLOSED; only pilot check 152-1 stays open.
- RETEST PASSED 2026-12-25 (Stacey's agent, the test attorney, live site, record 85): 7 of 7 steps, no FAIL. Report docs/tests/reports/step-152-fix1-talent-profile-report-2026-12-25.md, saved with record 85. Confusing points not fixed, for Stacey to decide: two tab rows each with a tab "Services" (Talent's own row above, the profile's below); "Trust & reviews" says "Lawfecta completed the LinkedIn check" in the visible line and "The Lawfecta Team checked this member's identity and LinkedIn profile" in the opened text; the browser tab title reads "DELA" (not set by this repository's code: the website page's own title). Still open: pilot check 152-1 (a real PDF sample in the preview window). Step 152 is otherwise closed.
- TEST GAPS OF AI REVIEW 156 CLOSED 2026-12-25 (Stacey: "fix the test gaps the AI review listed"; tests only, nothing released to the site, no AI review): all six. (1) the "Invite to gig" double click counts the agency's own notifications, no time window; (2) the test agency (6523) has three promotions in tests/pw/server.ts and the right column is checked at profile.side_promotions 1 and 2; (3) the SQL test deletes the two settings and runs 0842 again, twice; (4) a dropped connection, a server error and the daily limit each leave their reason in the "Connect with" card with the button usable again; (5) the slow answer check opens a second profile for real; (6) the Team-only tests put the switch and the Team role back in finally. tests/pw/talent-profile-v2-test.js now has 101 checks. Not done from review 156: the ranges 1 to 6 and 1 to 4 stay written in app.ts and in 0842 (the SQL and server tests hold both to the same numbers).
- OPEN TO EVERYONE 2026-12-25: Stacey "Release for everyone and I will test after". Switch talent_profile_v2 set from "list" to "everyone" with dela_admin_set_switch (actor the owner; answer ok, state everyone), site at d780b1fe (record 85). Change log entry added to docs/CHANGELOG.md; hand-off document docs/handoff/release-step152-talent-profile.md (two articles to create, no pictures). Her retest (docs/tests/step-152-fix1-talent-profile-chatgpt-prompt.md) comes after. To go back: set the switch to "list" or "off"; members then get the earlier page.
- RELEASED 2026-12-25: record 85, step 152 fix 1 (fixes 1 and 2 above plus three points from an independent review: the reason in the "Connect with" card is cleared on a new try and written only on the profile it is about; "What the check covers" does not say the check was done when it is not completed). Site runs d780b1fe6059c165bd49f0f4c370f5ab7e028d7e. Before it: code_version read (d5fe0a8a, record 84), claude/youthful-shannon-azursm and claude/awesome-mayer-1dr0by merged. Migration 0842 applied (guarded, hash checked), api function version 280, health 200, sealed. GitHub Tests run 51743690659 passed (the run before it, on 6adea422, failed once on foundation-test "owner opens the Overview", a check read right after a click with no wait; it passes here and passed on the next run). AI review issue 156: no must fix. Worth knowing from it: the ranges 1 to 6 and 1 to 4 are written in app.ts and in 0842; profile.overview_samples and profile.side_promotions are marked C though Claude chose 2 and 2 (Stacey to confirm); six test gaps (the "Invite to gig" double click counts notifications in a time window; the promotions count has no browser check). Switch talent_profile_v2 stays at "list". Stacey's OK: "you are able to release". Retest file: docs/tests/step-152-fix1-talent-profile-chatgpt-prompt.md (one login, the test attorney; the test freelancer is still hidden from Talent and has no work sample, which the retest uses on purpose).
- FIX 2 BUILT, NOT RELEASED (2026-12-25, from Stacey's agent report docs/tests/reports/step-152-talent-profile-report-2026-12-24.md: 16 PASS, 1 FAIL, 1 SKIP; saved with record 81): step 15, "Send message" seemed to do nothing. Cause: the test freelancer is hidden from Talent, dela_intro_open answers freelancer_not_available, and the page said so only in the four-second notice. Now introSay (app/dela-app.js) also writes the reason into the "Connect with" card (#tp2-connect-say), where it stays. Also: no "No reviews yet" in the top card, "What the check covers" on the new page names the LinkedIn check only, a name that is both a specialty and a tool or skill shows once. 92 browser checks. For the retest the test freelancer (2397) must be match_ready (it is at 4 of 5 steps) and needs one PDF work sample, or steps 15 and 17 cannot pass.
- FIX 1 BUILT, NOT RELEASED (2026-12-25, Stacey: "fix the review's Should fix items while I test"): every "Should fix soon" item of AI review 152. Migration 0842_talent_profile_v2_fix1 (settings profile.overview_samples and profile.side_promotions, both 2; dela_admin_set_setting refuses the four profile counts outside their range). app.ts sends overview.samples and overview.promotions; shared/dela-core.js reads them. Tests: supabase/tests/talent_profile_v2_fix1_test.sql, 8 server tests, 86 browser checks in tests/pw/talent-profile-v2-test.js (it now runs twice on one database), 3 Home checks in tests/pw/categories-test.js. tests/pw/server.ts: member 6524 has no post, member 6523's promotion has no end date. Release with the fixes from Stacey's test report, on her word; no second AI review.
- Before the switch goes to everyone (AI review 152, Should fix): the two counts typed in the code (2 samples on the Overview, 2 promotions in the right column) become settings; refuse an out-of-range value when profile.overview_services or profile.overview_articles is saved; tests for a profile with no promotion and no article, two fast clicks on the three contact buttons, browser Back and Forward, an attorney without a verified license, the switch at staff only, a failed preview, a promotion with no end date, a viewer without sample access, a second run on one test database, a missing setting, and the Home fix for a promotion and with the new page on. Going back past record 81: set talent_profile_v2 to off first.
## Newest (2026-12-25): step 150b, a course or product opens inside Dela AI. BUILT, NOT RELEASED (docs/briefs/step-150b-product-inline.md)
- Done: "View details" on a product card opens the product's website page in a frame inside Dela AI (no new tab), with "Back to Courses & Products" and "Open on the Lawfecta website"; a direct link; the browser's Back button; search results; the revised help article (wave 114); the tests; the check file.
- Waiting on Stacey: her OK to release. She said "do not release yet" (another release is running).
- At release, in this order: merge what the site runs; GitHub Tests; the one AI review; apply migrations 0850 and 0851 and deploy the api function; record the version. It rides on the switch community_products, so it shows to whoever has that switch.
- Needs testing after the release: docs/tests/step-150b-product-inline-chatgpt-prompt.md (logins proven in the sessions table that day), then Stacey's own test of "Enroll Now", "Review Order" and "Add Credit Card" inside the page, and one purchase (docs/PILOT_CHECKS.md, 150b-1 to 150b-5).
- If the real pop-ups or the card field do not work inside the frame: the fallback is already there ("Open on the Lawfecta website"). The next step would be a product page drawn by Dela AI with one button to the website's checkout.

## Newest (2026-12-24): step 152, the profile as an attorney sees it, redesigned. BUILT, NOT RELEASED (docs/briefs/step-152-attorney-profile-redesign.md)
- Done: the brief; the new page behind the switch talent_profile_v2 (off); the browser suite talent-profile-v2 and the server test; two help articles (wave 113); the fix for Home's "Recent activity" link to a member's articles.
- Waiting on Stacey: her word to release. No release without her word in that chat.
- At release, in this order: read code_version; merge what the site runs and the newest commits of the other chats' released branches; run GitHub Tests; start the one AI review (base = the commit the site runs); apply migrations 0840 and 0841 and deploy the api function; record the version; set talent_profile_v2 to the Lawfecta Team and the test accounts; write the check file (logins proven in the sessions table that day; it needs a test freelancer with services, a promotion, a PDF sample and an article).
- To test by hand then: a real PDF sample in Chrome, Edge, Firefox and Safari (see docs/PILOT_CHECKS.md, 152-1).
- Later steps, not in this one: document titles and descriptions, a Word preview, the public profile and claim pages in the new design, one reader shared with the Blog.

## Newest (2026-12-24): step 149, Profile audit by Dela AI. RELEASED in record 77 (commit 90d8a80a), profile_audit on for the Lawfecta Team and the access list, profile_audit_score for the Team only (docs/briefs/step-149-profile-audit.md)
- Fix 2 released as record 82 (2026-12-25, commit 92cb7358): the findings of the second live check and the trial tool follow-ups. Next: a short check file for fix 2, then the AI review 153 items (STATUS.md).
- Released as record 80 and open to everyone (2026-12-24). Next, in order: the score trial report (trial d4497812) and Stacey's decision on profile_audit_score; her agent's retest report (docs/tests/profile-audit-fix1-chatgpt-prompt.md); the open items of AI review 151, built as step 149b fix 1 (migration 0834, not released yet), in the next release; then step 151 (growth from completed gigs) once she answers its questions. Stacey 2026-12-25: moving "Strong" to 90 and the stricter Experience scoring go on the 2027 roadmap to reevaluate (docs/ROADMAP.md); neither is built now, and profile_audit_score stays staff until then.
- Fixed (commit 219dc7a3): the timing check in tests/pw/usage-test.js (admin Trials) that failed once on GitHub. It now waits until the old label has left the page (waitGone) before it checks.
## Newest (2026-12-24): step 150, "Courses & Products" in Community's Learning menu. BUILT, NOT RELEASED (docs/briefs/step-150-community-products.md)
- Done: the page for attorneys and for freelancers and agencies (two lists that never mix), the admin page "Products", the help article, the tests and the check file. Switch community_products, off.
- Needs work before the release: merge onto the code the site runs, GitHub Tests, the one AI review, the release record. Then, with the switch still off, the Team opens the admin page "Products" and chooses "Read from the website now" to see the real field names (pilot check 150-1), and the setting community.products_fields is corrected if the price or the link was not read.
- Needs testing: docs/tests/step-150-community-products-chatgpt-prompt.md, after the switch is on for the Lawfecta Team and the test accounts and the logins are confirmed in the sessions table.
- Next: on Stacey's word the switch goes to everyone (change log entry then). Later: a product card that shows "You have this" for a purchase that has no program.

## Newest (2026-12-24): the Community rebuild is on the site (release record 76, steps 145 to 148), open to the Lawfecta Team and the test accounts
- Testing: Stacey's agents run two check files at the same time, track A (discussions and Member Vault) and track B (Marketplace, Resources and My Programs).
- Needs work: what the two reports find; the two Baseline embed codes; a migration that sets community.edits_clear to true (Stacey's word of 2026-12-24; today it is set on the site only); the open items of AI review issue 147 listed in STATUS.md; the three "TEST please ignore" discussions and the two help posts with the old name still wait for Stacey's answer.
- Next: on Stacey's word each switch goes to Everyone (community_hub first), with the change log entry then. For programs: one test tool page protected by a digital product, one test purchase, the Heights key and one real call. Later: a discussion space and resources per program, locks on resources, partner areas (2027).

## Earlier (2026-12-24): steps 146 (Marketplace and Resources), 147 (Member Vault) and 148 (My Programs and tools) built and merged, not released
## Newest (2026-12-24): fix, the Admin plan opens the website's /account pages. INSTALLED ON THE WEBSITE 2026-12-25 (docs/briefs/fix-admin-plan-account-pages.md)
- Website only: widget DELA-Plan-Flag 1.0.0 and head script DELA-No-Website-Dashboard 1.4.0. No Dela AI release.
- Installed, checked on the site, and seen working by Stacey 2026-12-26 (pilot check ADMIN-ACCT-1 closed). Done.

## Newest (2026-12-24): step 149, Profile audit by Dela AI. BUILT AND REVIEWED, NOT RELEASED (docs/briefs/step-149-profile-audit.md)
- Later step, from Stacey 2026-12-24 (not numbered yet): after a freelancer completes gigs, Dela AI recommends experience or services to add and skills to keep learning. See "Stacey's answers" in docs/briefs/step-149-profile-audit.md.
- The current freelancer Profile page keeps its layout; the audit is added to it. Built and reviewed (commit 5ebb62e4), both switches off.
- Needs testing: the audit against a real AI (the trial: 3 runs each on sample profiles and the test accounts, every rewrite used and re-audited, the score spread and the real cost per audit and per rewrite), then Stacey's agent check with docs/tests/profile-audit-chatgpt-prompt.md.
- Next: GitHub Tests, the one AI review, merge what the site runs, release with both switches off, profile_audit on for the Lawfecta Team and the test accounts, profile_audit_score for the Team only during the trial. To everyone only on Stacey's word, with the change log entry then.

## Newest (2026-12-24): steps 146 (Marketplace and Resources), 147 (Member Vault) and 148 (My Programs and tools) built and merged, not released
- Testing: nothing for Stacey yet. Each gets its check file when it is on the site.
- Needs work before each release: 146, prepare three "Test 146" resources on the site; 147, the two Baseline embed codes from Stacey, then confirm the host and that Baseline shows inside the frame; 148, a test program "Test 148 Paratechnologist" with a tool page on www.lawfecta.co and the test freelancer enrolled, the two marked values in its check file. Later for 148: one test purchase (field names, then programs.purchase_webhook), the live Heights call (then programs.heights_sync), and whether a framed website page keeps the member signed in.
- Next: release 146, 147 and 148 one after the other after step 145, each switch to the Lawfecta Team and test accounts. On Stacey's word each goes to Everyone (change log entry then). Later parts of the program page (a private discussion space and resources per program), locking a resource to a plan or product, partner areas (2027).

## Earlier (2026-12-24): Community discussions managed (step 145), behind community_hub with Release 1
- Testing: Stacey's agent runs docs/tests/step-145-community-manage-chatgpt-prompt.md (four logins, each once). The step 144 check passed 36 of 36 on 2026-12-23.
- Needs work: whatever the check reports; an image upload seen on the site (pilot check 145-2); Stacey's word on the three test discussions and the two help posts with the old name.
- Next: on Stacey's word, community_hub to Everyone (old guide to draft, change log entry). Then Release 2 of the Community roadmap: Marketplace and Resources, and the help guide for Services and Promotions.

## Earlier (2026-12-24): new Community, Release 1 (step 144) released to the Lawfecta Team and the access list, switch community_hub (record 75)
- Testing: Stacey's agent runs docs/tests/step-144-community-hub-chatgpt-prompt.md (five logins, each once).
- Needs work: whatever the check reports; the open items of the AI review (STATUS, step 144).
- Waiting on Stacey: her check report; her answers if she wants any of the 12 brief answers changed; her word to open community_hub to Everyone (then: old guide "community" to draft, change log entry); whether the Team needs a way to clear the kept earlier wording of an edited post. Before Release 3: the two Baseline.is embed codes.
- Next: Release 2 (Marketplace and Resources), Release 3 (Member Vault and My Programs).

## Newest (2026-12-23): new Community, plan approved step by step, Step 0 (audit) done. Nothing built (docs/briefs/community-hub-plan.md)
- Done: the plan with Stacey's decisions, her mockups and the programs mockup (docs/mockups/community), the audit and preservation register (docs/audits/community-2026-12/AUDIT.md), the public roadmap hand-off (docs/handoff/roadmap-community-all-releases.md).
- Done 2026-12-23: Events, Blog, Services and Promotions opened to everyone as they are (switch master_pages), at Stacey's word.
- Waiting on Stacey: her word to start Release 1 (new Community layout and discussions). Before Release 3: the two Baseline.is embed codes.
- Next: the brief for Release 1, then tests that lock today's discussion boards, then the build behind a switch that starts off.

## Newest (2026-12-23): article fix RELEASED to everyone (record 74, 4302cd34, api 269). STATUS.md, top
- Done: a held article the Team publishes on the website shows "Published" in "Your articles".
- Waiting on Stacey: open "Your articles" as the test freelancer and see post 80 as "Published" (pilot check ART-1).
- Next, if she wants it: a Team alert and a "Waiting for review" list for articles sent for review; the same check for promotions.

## Newest (2026-12-23): step 142 fix 1, after Stacey's agent report (STATUS.md, "Step 142 fix 1")
- Done: own key with no daily number, whole words on the draft card, decision sentences, "messages in the chat", the line for a score that did not go up, heading sizes, the "Ready to approve" sentence, help wave 94, the corrected check file.
- Open to everyone since 2026-12-23 on Stacey's word. Change log entry and hand-off document written (docs/handoff/release-step142-chat-to-sop.md).
- Next, if she wants it: one set of words for the open points on the card and the Review tab; the other rem font sizes on the site.

## Done (2026-12-23): step 143W, the wait while Dela AI writes a document, OPEN TO EVERYONE (both switches). Nothing waiting. Ideas for Stacey are in STATUS.md
- Done: the email without the title; the card with no "Keep this browser tab open" line before the server answers; every open item of AI review 144 and the items of review 135 except the Get set up countdown in a check file; the help guide revised (wave 98).
- Needs testing: GitHub Tests on the commit. After the release, Stacey's follow-up check docs/tests/step-143-fix-1-leave-and-email-chatgpt-prompt.md and her inbox check (PILOT_CHECKS 143W-3, 143W-4, 143W-6).
- Needs work: nothing known.
- Waiting on Stacey: her word to release fix 1; the three suggested settings (240 seconds, 30 days, 5 reads); then her word to open gen_progress and gen_background to Everyone, in that order.
- The entries below are from before fix 1.

## Newest (2026-12-23): step 143W release 2, writing in the background, RELEASED for the Lawfecta Team and the Access list (record 72, 0861ec70, api 267)
- Done: background writing, the pop-up on any page or at the next visit, the notification, the email when the member has left, behind gen_background (on "Access list", the same as gen_progress); the first countdown at 90 seconds; the help guide revised.
- Testing: Stacey's check file docs/tests/step-143-release-2-background-writing-chatgpt-prompt.md and her inbox check.
- Needs work before Everyone: the nine open items of AI review 144 in STATUS.md, and the three of review 135.
- Waiting on Stacey: her check; whether the email may carry the document title; her word to open both switches to Everyone (change log entry on that day).
- Needs real use: PILOT_CHECKS 143W-1 to 143W-5.
- The entry below is from before release 2.
## Newest (2026-12-22): step 143W, the wait while Dela AI writes a document. Release 1 RELEASED for the Lawfecta Team and the Access list (record 67, fe33abb9)
Brief docs/briefs/step-143-sop-writing-wait.md. STATUS.md has the release state.
- Done: the status card with a countdown, the line in the left menu, the "ready" pop-up in the bottom left corner, the help article, behind the switch gen_progress (on "Access list").
- Testing: Stacey's check file docs/tests/step-143-sop-writing-wait-chatgpt-prompt.md (owner login only).
- Stacey's agent check 2026-12-22: 12 of 14, both fails in the check file (corrected). Stacey 2026-12-23: it opens to everyone only after release 2.
- Needs work before Everyone: the three open items of AI review 135 in STATUS.md. On that day: the change log entry (held in the brief), help pictures.
- Release 2 (writing in the background, the email, the tab can be closed; switch gen_background): built, on this branch, prepared for release 2026-12-23. Done: the code and its tests, the first countdown at 90 seconds, the help revision (wave 96, migration 0760), the check file docs/tests/step-143-release-2-background-writing-chatgpt-prompt.md, the hand-off section 9.
- Next, on Stacey's word: GitHub Tests, one AI review, release with migrations 0707 and 0760 and an api deploy, gen_background to "Access list" (always the same state as gen_progress), then the check file to Stacey with the email check in the chat message. After her check: both switches to Everyone, the change log entry (held in the brief).
- Needs testing on the site only: the server keeps writing after its answer (143W-3), the email only when the member has left (143W-4).
- Needs real use: PILOT_CHECKS 143W-1 to 143W-5.

## Newest (2026-12-21): step 141, Import from LinkedIn (freelancers and attorneys)
Brief docs/briefs/step-141-import-from-linkedin.md. STATUS.md has the release state. Open to Everyone since 2026-12-22 (release record 68); both of Stacey's checks passed. Next: current prices beside "Services" in the review, then the other open review points in STATUS.md.
- Done: the import on the Profile page for both sides and on the freelancer's "Get started", in place of "Fill from listing", behind the switch linkedin_import; two help articles; the answers to AI review 129 and the small ones from 134.
- Testing: Stacey's check file docs/tests/step-141-import-from-linkedin-chatgpt-prompt.md (owner login, two sample PDFs), after the switch is on "Access list".
- Waiting on Stacey: her check; her yes or no on keeping the written draft for one day; her word to open it to Everyone.
- Needs work before Everyone: the open items of AI review 134 listed in STATUS.md (prices in the review's "Now" column, four tests, the sign-in message, the one-day period as a setting).
- On the day it goes to Everyone: the profile-menu help article revision, help screenshots and the change log entry.
- Needs real use: PILOT_CHECKS 141-1 to 141-4.
## Newest (2026-12-21): step 130g, contact details off front-facing pages and the Profile page for everyone. Built, NOT released (STATUS.md, top)
## Newest (2026-12-22): jsDelivr's 50 MB limit solved without deleting anything (tooling, branch claude/affectionate-darwin-izo6t7, commit 2feefc8e)
- Done: .gitattributes leaves documents, tests and the HelpCrunch copy out of the download package (21.8 MB, was 50.25 MB); tools/package_size.py and its test in GitHub Tests. STATUS.md, top.
- Needs doing: every chat merges the branch before its next release. Pilot check PKG-1 (the next real api deploy through jsDelivr).
- Done on Stacey's word (2026-12-22): the picture copies under exports/helpcrunch/images are removed; the export links the pictures in docs/images/help.
- Stacey 2026-12-22: HelpCrunch work only when she asks (CLAUDE.md). The export tool stops on 9 guides without a section; nobody fixes that until she asks.
- Waiting on Stacey (optional): compress the help pictures, or move old check files out. docs/briefs/jsdelivr-package-size.md.

## Newest (2026-12-22): step 130g RELEASED to everyone (release record 61, api 262, 0740). STATUS.md, top
- Done: the three Profile switches are on for everyone, 19 guides revised on the site, the claim page fix is live, change log entry and hand-off document written.
- Needs work, every chat: the repository is over jsDelivr's 50 MB limit, so an api deploy must import from raw.githubusercontent.com until the repository is smaller (STATUS.md, step 130g).
- Needs work: tools/helpcrunch_export.py stops on nine guides with no place in SECTIONS (from earlier releases); no HelpCrunch copy can be built until they are placed.
- Open with Stacey: nothing. Pilot checks 128-5, 130g-1 and 130g-3 wait for real use.
- The lines below are from before the release.
## Newest (2026-12-22): step 142, from the Dela AI chat to an SOP that feels finished (releases 1 to 3 RELEASED with chat_to_draft off; the site runs be837507, release record 66, api 264)
- Next: on Stacey's word set chat_to_draft to "Access list", then her agent's check (docs/tests/step-142-chat-to-draft-chatgpt-prompt.md, as the test attorney), then her decision to open it to everyone. The change log entry is written when it opens to everyone.
- Needs testing: Stacey's ChatGPT check with the switch on "Access list" (the check uses the test attorney, who is on the list) (docs/tests/step-142-chat-to-draft-chatgpt-prompt.md). Only real use shows how the real AI words the quick answers and the finishing pass (docs/PILOT_CHECKS.md, 142-1 to 142-4).
- Needs work: nothing known.
- Needs Stacey: her decision on the finer score scale (brief question 4), on how the finishing pass counts against Dela AI actions (question 5), on the daily cap of free preparations (documents.chat.free_checks_per_day, 30 suggested) and on the two preparation costs (ai.credits.quick_answers and ai.credits.finish_plan, 0 today).
- Next: after her check, open the switch to the access list, then to everyone, with the change log entry at that point. Then release 4 if she approves the scale.
## Newest (2026-12-21): step 130g, contact details off front-facing pages and the Profile page for everyone. Built, NOT released (STATUS.md, top)
- Waiting on the swimlane chat's release (126f), then part 1 (the claim page fix) is released from this chat.
- Waiting on Stacey: the website connector prompt (docs/handoff/bd-hide-provider-contact-prompt.md) and its report; the main category check on the test freelancer (pilot check 128-5); "above" or "under" for the privacy line in Basics.
- Then part 2 in one release: help wave 88 (0740), the three switches to Everyone and the change log entry.
- Numbers held by this chat: help wave 88, migration 0740.
## Newest (2026-12-21): step 130f RELEASED for the Lawfecta Team and the access list, fcef57fb (no Business phone, Website, Booking link or LinkedIn address box in the freelancer's form; api 261, migration 0705, release record 59)
- Done: built, tested, AI review 128 handled, released (STATUS.md, top).
- Needs testing: Stacey's own look as stacey+test-freelancer@lawfecta.com. Pilot checks 130f-1 and 130f-2.
- Waiting on Stacey: more revisions if any; "above" or "under" for the privacy line in Basics; her word to open profile_header, profile_menu and skills_layout to Everyone.
- Before profile_menu goes to Everyone (adds to the lists under steps 130c and 130e): the guide "Why contact details are removed from profiles" (contact-details-rule) still says "Your phone, website and booking link fields stay private"; reword it to say freelancer profiles have no such boxes. Check get-started-freelancer and your-live-profile for the same boxes. The agency profile on the Agency page was not looked at in this step: check whether it has a phone, website or booking link box and treat it the same way.
- Open question for Stacey: values typed before (phone, website, booking link) stay saved and private. Deleting them needs her words. What members typed on the website's own listing is outside Dela AI; a website connector prompt can clear it.
## Newest (2026-12-21): step 126f, the swimlane chart article button by button, with Stacey's picture (built, waits for step 130f's release, then merge live, GitHub Tests, AI review and her go)
- Done: the article, the picture (GIVEN in tools/help_shots.mjs), migration 0710 (help wave 83), the brief, the seven swimlane numbers for HelpCrunch.
- Next: when step 130f is live, merge it, run GitHub Tests, ask Stacey, release (code release: no screen or server change), check the article and picture on the site, record the release, change log entry and hand-off.
- Later (found while writing the article): on an SOP, two chart messages still name the Workflow words: "There is no chart yet. Click "✦ Draw it with Dela AI" or "Use my stages" first." and "Give the document a title or add a stage first, ..." (SL_ERR in app/dela-app.js). They should say "Use my steps" and "a step" on an SOP. A small screen fix for a later code release, with a test.
- AI review 132 (41bed073): no "Must fix". In this release: biometric data in the article's sensitive data line (data 1), supabase/tests/help_swimlane_buttons_test.sql (tests 2), the GIVEN list must exist (tests 4). Security 1, releasing on Stacey's go in this chat instead of the Releases tab, stays her call.
- Later, from AI review 132: (tests 1) the 126e tests AI review 117 asked for: the "Drawn by Dela AI" line only on a chart Dela AI drew and gone after a change by hand, a chat change and an error message in full screen, drag-scroll left, up and down, in tests/pw/swimlane-test.js, each failing on the code before 126e. (tests 3) a check that the quoted screen words in a guide exist in the app, not only the bold ones. (tests 5 and payments 1) a check that docs/help/helpcrunch/numbers.json matches config/decisions.json; tools/rules_check.py is shared by every chat, so this waits for a quiet day. (tests 6) a browser test that holds a refused chat message past 3 seconds (PILOT_CHECKS 126-11). (payments 2) when ai.credits.swimlane_create changes, ask Stacey for a new picture of the swimlane buttons: the picture shows the cost line.
- Later: tools/helpcrunch_export.py stops on nine guides of other chats that have no place in its SECTIONS list (group-playbooks-under-a-heading, independent-review-score, sop-or-policy, claim-your-listing, profile-and-public-page, refer-and-earn, add-a-promotion, dela-helpers-for-freelancers, draft-a-proposal-with-dela) and on numbers missing from docs/help/helpcrunch/numbers.json. The Playbooks chat (step 131) changes that tool; left to it.

## Newest (2026-12-21): test numbers that cannot clash and the Profile form opened twice (RELEASED 2026-12-21: the site runs bff037f, release record 58, api 259)
## Newest (2026-12-21): the website's /search_results page sends everyone to /dela?tab=talent (head script DELA-No-Website-Dashboard 1.3.0), LIVE
- Done: built and tested (brief docs/briefs/search-results-to-talent.md). No Dela AI release.
- Installed by Stacey and checked on the live site by Claude 2026-12-21 (not logged in). Left for real use: a logged-in attorney and freelancer (pilot check SR-1).
## Newest (2026-12-21): step 130f RELEASED for the Lawfecta Team and the access list, fcef57fb (no Business phone, Website, Booking link or LinkedIn address box in the freelancer's form; api 261, migration 0705, release record 59)
- Done: built, tested, AI review 128 handled, released (STATUS.md, top).
- Needs testing: Stacey's own look as stacey+test-freelancer@lawfecta.com. Pilot checks 130f-1 and 130f-2.
- Waiting on Stacey: more revisions if any; "above" or "under" for the privacy line in Basics; her word to open profile_header, profile_menu and skills_layout to Everyone.
- Before profile_menu goes to Everyone (adds to the lists under steps 130c and 130e): the guide "Why contact details are removed from profiles" (contact-details-rule) still says "Your phone, website and booking link fields stay private"; reword it to say freelancer profiles have no such boxes. Check get-started-freelancer and your-live-profile for the same boxes. The agency profile on the Agency page was not looked at in this step: check whether it has a phone, website or booking link box and treat it the same way.
- Open question for Stacey: values typed before (phone, website, booking link) stay saved and private. Deleting them needs her words. What members typed on the website's own listing is outside Dela AI; a website connector prompt can clear it.
## Newest (2026-12-21): step 130e RELEASED for the Lawfecta Team and the access list, ab69afff (the freelancer Profile page in line with Stacey's mock-up; release record 56)
- Waiting on Stacey: she tests by hand as stacey+test-freelancer@lawfecta.com and sends revisions; then her word to open profile_header, profile_menu and skills_layout to Everyone.
## Newest (2026-12-18): test numbers that cannot clash and the Profile form opened twice (built and tested on claude/nice-ramanujan-vivhw1, not released)
- Done: the two causes of the chance failure in GitHub Tests run 49977950772 are fixed (STATUS.md, top), and two more found while proving it (the documents test depended on the order in which older playbooks are converted; the Library headings browser test did not wait for the page to put the focus back). API test files take their made-up website numbers from tests/lib/test_numbers.ts, a rule in tools/rules_check.py keeps numbers from the clock out, and the Profile form opened twice at the same moment now shows what is saved (supabase/functions/api/app.ts, with its test).
- Testing: the whole API list on fresh databases, several times, no failure, again on 2026-12-21 with the live code 1b7f64dd merged in. GitHub Tests passed on d043268 (run 50848710010, 2026-12-21). AI review: GitHub issue 127, no "Must fix", its four test points done. GitHub Tests passed on the released commit bff037f (run 50863703413).
- Released 2026-12-21 on Stacey's word ("Release fixes"): no migration, no switch, nothing new on any screen. The Profile fix reaches every member (profile_two_way and bd_profile_sync are on for everyone). Change log entry "step 116 fix 1" given and added to docs/CHANGELOG.md.
- Waiting on Stacey: nothing.
- Needs testing in real use: pilot check 116-5 (the Profile page opened in two tabs right after a change on the public page).
- Next for other chats: merge bff037f before the next release. A test file that still builds numbers from the clock fails tools/rules_check.py and takes a two-line change. The chat on claude/dazzling-feynman-3knhr0 drops its own listingPull fix (30645b3) in favour of the live one when it merges.
- Needs work later: the browser tests (tests/pw) and the SQL tests still use fixed member numbers picked by hand. Those do not come from the clock, so they cannot clash by chance, only when someone picks a number already used.
## Newest (2026-12-14): step 133, choose the AI models in the admin area (OpenAI and Claude, main and secondary)
## Step 133 RELEASED 2026-12-21 (the site runs 1b7f64dd, release record 57): choose the AI models in the admin area (OpenAI and Claude, main and secondary). Waits for: Stacey adds the Anthropic key, runs the check file, then chooses the models herself
Brief docs/briefs/step-133-ai-model-choice.md.
- Done: the owner's card "AI models" (admin area, "AI and files"), the model lists that refresh daily, main and secondary AI, every AI job on Lawfecta's key following the main AI, "Test this model", the 7-day table of which model answered.
- Testing: Stacey's check file docs/tests/step-133-ai-models-chatgpt-prompt.md (owner login). It moves Dela AI to Claude for about ten minutes and puts it back.
- Waiting on Stacey: ANTHROPIC_API_KEY in Supabase secrets if the card says it is missing; her choice of main AI and models; what Lawfecta's Anthropic account says about keeping text (the reminder says nothing about it until then); OpenAI's prices for the cost report (Settings, "AI provider prices").
- Needs real use: PILOT_CHECKS 133-1 to 133-3.
- Next possible steps (brief first): a cheaper second model for the small background checks; OpenAI's "o" reasoning models in the dropdown; a line in the daily health check when the chosen model is no longer offered.
## Before that (2026-12-14): step 128, the freelancer "Services & skills" in order (switch skills_layout)
## Newest (2026-12-15): step 130c, the freelancer Profile editor closer to Stacey's mock-up (switch profile_menu, built, not released yet)

## Newest (2026-12-21): step 130e built, the freelancer Profile page in line with Stacey's mock-up (waits for GitHub Tests, the AI review and her go)
- Built on claude/optimistic-allen-m1ect6 on top of the live code e3d18b64. What it holds: STATUS.md, step 130e. Brief: docs/briefs/step-130e-profile-mockup-match.md.
- Needs testing: Stacey's check, docs/tests/step-130e-profile-mockup-chatgpt-prompt.md (owner login). Pilot checks 130e-1 to 130e-3.
- Waiting on Stacey: her go to release it to the Lawfecta Team and the test accounts; later her word to set profile_header, profile_menu and skills_layout to Everyone.
- Before profile_menu goes to Everyone (adds to the list under step 130c below): the older guides that name "Fill from my Lawfecta listing", "Save and update my directory listing", the menu items "Categories & skills", "Services", "Contact details", "Work hours & agreement" and "Profile documents" (your-live-profile, choose-your-categories, profile-and-public-page, and the guides listed under 130c) need the new names for members who have the menu; the change log entry and the hand-off document for steps 130c to 130e are written that day; the two open items from the Header chat stay open (the older Home's "Open your profile" link, and the Help Center note for plans that cannot write articles).
- After the release: Stacey runs the 130e check file first, then the 130d check file (docs/tests/step-130d-profile-links-chatgpt-prompt.md, rewritten on 2026-12-21 for the new page; its report goes on release record 44).
- Needs work later (AI review 126): make the release functions refuse when the live version is not the one the release was built on, so two chats cannot undo each other's release; make the two timing-dependent checks in profiles_test.ts and documents_test.ts wait for the page's own signal.
- For Stacey to decide: the privacy line in Basics sits under Summary as in her mock-up; the AI review would put it above Headline, where a member reads it before typing.
- Next: the public profile page a visitor sees, if Stacey wants it closer to a mock-up too.

## Newest (2026-12-18): step 134 release 2 built, waiting for release
- Release 1 (the SOP page) and the swimlane chart are open to everyone (release record 50, live code 9d995be).
- Release 2 (switch sop_two_types) is built and tested locally. Next: GitHub Tests, AI review, release to the Lawfecta Team, check file docs/tests/step-134-release-2-chatgpt-prompt.md.
- Needs work later: older help articles that name Workflow and Playbook as types, when sop_two_types opens to everyone. Several SOPs in one Playbook waits for step 131.

## Newest (2026-12-17): step 140, Connect LinkedIn, built and tested on the live code 3014dca (steps 134 and 135 included), GitHub Tests passed on d231a9d, not released (migrations 0700 and 0701; switch linkedin_connect off)
## Newest (2026-12-18): step 140, Connect LinkedIn, released to the site as ed4703b and open to everyone since 2026-12-18 by Stacey's word (release record 49, api 255, migrations 0700 and 0701). Stacey's ChatGPT check passed 8 of 9; the lost message after Cancel is fixed (fix 1) and the older article points to Connect LinkedIn (fix 2, site on e3d18b6, record 55). Waiting on Stacey: her own real LinkedIn sign-in (pilot check 140-1)
Brief docs/briefs/step-140-connect-linkedin.md. A freelancer signs in on LinkedIn from the "LinkedIn check" card and the check passes at once when the names match; anything else goes to the Team. Stacey 2026-12-17: the LinkedIn developer app ("Lawfecta Dela") is made and she says the two keys are in Supabase (not seen working yet). Next: GitHub Tests, AI review, release with the switch off (read the live commit first; other chats are releasing), then her check with the owner account, then the switch to "Access list" and "Everyone". Needs real use: PILOT_CHECKS 140-1 to 140-3.

## Newest (2026-12-17): step 135, a new document is always saved in the current format (RELEASED 2026-12-17, record 47, live commit 7c2e752d; waits for Stacey's check report)
- Built on claude/determined-hypatia-4hrqzo (brief docs/briefs/step-135-current-format-only.md), on top of the live version 5937555b: the picker's `Create "..." as a new draft` saves the current format (part 1), and the database refuses a new document or version in the older format (part 3, migration 0680). No page file changed.
- The lock has its own switch, current_format_lock, created off (it shows under "Other" in the admin "Switches" tab). The AI review of this step (GitHub issue 119) asked for a safe way back; its two "Must fix" items are done and the rest is listed at the end of the brief.
- Released in this order on her go (done): merge what is live, GitHub Tests, migration 0680 (lock off, nothing changes), deploy api, turn current_format_lock to "Everyone", record the version. Going back to a version from before step 135: turn current_format_lock off first.
- Testing: docs/tests/step-135-current-format-chatgpt-prompt.md, two groups: the test attorney makes one test draft and deletes it; the owner tries the same in a full Library (Attorney Free, 3 of 3) and must get "Limit reached" and no draft.
- From this step on, the test database runs with current_format_lock on (tools/dbtest.sh), so a build from any chat that saves the older format with the document standard on fails its tests (AI review issue 120).
- Release order with step 134 (one process document): step 135 first, because it is small and touches the server and the database only. Step 134 then merges the live version.
- Needs real use: PILOT_CHECKS 135-1 to 135-4.
- Outside this step, for Stacey to decide (suggested tasks were left in the chat): the read-only database hook lets a select on the sign-in and storage tables run without asking her (AI review issue 119), and the document picker sends the typed search words in the web address.
- Later (docs/ROADMAP.md, "2027 evaluation: one document screen"): the "Approved version" page in the new screen, one door for creating a document, removing the older screens, a check on every build, the squeezed step words.
- Waiting on Stacey: her words to delete the 8 old test documents, and the suggested task about the picker's search words in the web address.
## Newest (2026-12-16): step 126e released, 5937555bf8044fe3c2b0172b3317b5ef5b8d54e5 (the swimlane chart after Stacey's third check; still for the Lawfecta Team and the test accounts only; release record 46)
- Built on claude/sweet-lamport-qdu7n9 (brief docs/briefs/step-126e-swimlane-third-check.md): the "Drawn by Dela AI" line and the Outline's "Empty" flag tell the truth, "⤓ Download picture" says it worked, no empty lanes from Dela AI's first drawing, no busy line on a refused chat message, "⛶ Full screen", lane and stage names that stay in view, scrolling while dragging near the edge, bigger × and label click areas, a landscape chart page in the PDF print view. Help article revised (0393, wave 52).
- Released 2026-12-16 16:23 UTC on Stacey's go, after merging the live Header, 130c, 130d and the Promotions help fix; GitHub Tests run 49686248029 passed; AI review 117 had no Must fix.
- Testing: the new Claude check as the test attorney, docs/tests/step-126e-swimlane-claude-prompt.md (keeps its draft).
- Next (held by Stacey 2026-12-15 because they overlap the Playbooks chat): the refused-save message when the switch stops reaching a person mid-session, the four tests from AI review issue 105, and the Library-wide items (address bar, "3 of 3" before the draft form, "All changes saved" beside "You have unsaved changes"), after step 131 is live.
- Next, tests from AI review 117 and 109 item 8: "Drawn by Dela AI" shows after "✦ Draw it with Dela AI" and goes away after a change by hand; a chat change and an error answer inside full screen show over the chart; drag-scroll left, up and down, the window scroll, and drags of a lane name, a stage name and the arrow dot.
- Needs real use: PILOT_CHECKS 126-8 to 126-10 (full screen on a real wide chart, the landscape PDF page on paper, real Dela AI drawings with no empty lane).
- Later (docs/ROADMAP.md, "2027 evaluation: Dela AI draws the swimlane chart when it drafts an SOP", Stacey 2026-12-21): an offer in the Dela AI chat to draw the chart with the draft, and a setting to always draw it or ask each time.
## Newest (2026-12-15): step 130d released, 63d453020df54fb6a811b1c0e6455c852ba93f96 (the held Profile link fixes, for every member; release record 44)
- Released 2026-12-15 22:26 UTC on Stacey's go, GitHub Tests run 49635483476, browser code only, no migrations, no switch changed. What it holds: STATUS.md, step 130d.
- Waiting on Stacey: the check, docs/tests/step-130d-profile-links-chatgpt-prompt.md (owner login). Save her report with dela_release_attach_report on release record 44 (and the 130c report on record 43).
- Done after the release (tests only): AI review issue 114's test points, bc83c802 (GitHub Tests run 49666363072).
- Stacey 2026-12-15: no more releases from this chat; new Profile work goes in a new chat. Open for that chat: the older Home's liveRow "Open your profile" (it should call goProfileForm, with a check); the items below marked "Before profile_menu goes to Everyone"; the listingPull labels (api deploy); Stacey's answer on the tabs question.
- Needs real use: PILOT_CHECKS 130d-1 and 130d-2.

## Newest (2026-12-15): step 130c released, 398c430fef352f9cf45d801ab651cfac41e19dc5 (switch profile_menu on "list", the Lawfecta Team and the test accounts, for the admin test; release record 43)
- Built and tested on claude/elegant-ride-9md0bb (e3a1c2ac, then the meetings test fix c2de47fc): the checklist in the status banner grouped into six milestones ("Show N items", "Show all requirements"), one "Help" that opens the page's guide beside the page, and one "Profile sections" menu at the left in place of the tab row and the inner menu, with Summary inside Basics and the name next to the picture. Brief: docs/briefs/step-130c-profile-editor-refinement.md. Migrations 0522 (the switch, off) and 0523 (the new guide "Find your way around your Profile", help wave 66, and the revised "Your Profile status banner"). No api change.
- Testing: browser tests profile-menu-test.js (70 checks) and profile-header-test.js (147) pass locally with profiles (158), profile-tabs, categories, start, home, nudges, help, admin help and the cards. The AI review on c2de47fc (issue 111) asked for these, all done: the menu only with the new header (switch profile_header) on, Home's rows put the cursor in the item's own box through the menu, the public profile notice just above Headline (read before typing), "Saving..." checked with the menu off too (profiles-test.js: held save, refused save, a save that fails on the way, the client information question answered Cancel), and checks for the directory line under Save, the article editor's Back, and a status that could not be read. workspace-test.js fails here on its phone check with the live code too (this machine's fonts); GitHub runs it. Check file: docs/tests/step-130c-profile-editor-chatgpt-prompt.md (owner login, Freelancer workspace; names read from a rendered screen in the owner's state of 2026-12-15).
- Released 2026-12-15 08:19 UTC on Stacey's go ("Release when Tests pass"), GitHub Tests run 49489707645, migrations 0522 and 0523, no api change. profile_menu is on "list" (the Lawfecta Team and the test accounts), like profile_header and skills_layout.
- Waiting on Stacey: the check, docs/tests/step-130c-profile-editor-chatgpt-prompt.md (owner login, Freelancer workspace). Save her report with dela_release_attach_report on release record 43. Then her word to set profile_menu to Everyone.
- Done after the release (tests only): the test gaps from AI review issue 112 (4f4a1fd8, GitHub Tests run 49503229564 passed).
- Held for the next version, on the branch only, released with whatever Stacey's test finds and only on her go:
  - e4b19501 (GitHub Tests run 49504215923 passed): a required item the page has no name for reads in words, and "Add a photo" puts the cursor on the photo button with the menu on and off.
  - The focus fixes from the review of e4b19501 (older faults, also on the page members have today): a link on Home closes "Preview profile" first; with the menu off a link that names an item puts the cursor in that item's own box (not the field help "?" or "Fill from my Lawfecta listing"); a link that names only the form opens the part that holds the box; the readiness card's "Add it" does the same for attorneys and the older layout; the meeting hours note's "Open my profile" opens "Work hours & agreement" at "Time zone". Tests: profile-menu-test.js, block "Links that name an item put the cursor in that item's own box, in every layout". Brief: the last section of docs/briefs/step-130c-profile-editor-refinement.md.
  - Commit 681e0877 holds those focus fixes. A second review of them (workflow wf_d4078eec-835) confirmed six small points, fixed in the next commit with checks that fail on 681e0877: the tab and section open as the page is drawn (no flash of the old tab); a link that names no item opens Basics with the cursor in it; an item with no box of its own opens Basics; an attorney's required "Tech tools you use" link works (it named a part only freelancers have); the meeting hours note keeps a meeting time zone not saved yet (no redraw); the "Finish/Open my profile" buttons on the older Home pages, what Dela AI reads, Work and Get started close a preview left open. Added checks: the readiness card's "Start the license check" (attorney cursor in the state box) and the next-step card's "Add it now" in the older layout.
  - Commit a085fb7a holds the second review's fixes (GitHub Tests run 49596634113 passed). A third review (workflow wf_8dc6721c-914) confirmed three small points in the page and four in its test, fixed in the next commit with checks that fail on a085fb7a: the meeting card keeps everything changed and not saved until "Save availability", with "Unsaved changes" by the button (it went back when the page was drawn again after a save of the profile); Home's "Update my profile", the Meetings page's "Open my Profile" (now at the meeting card) and Get started's "I will fill in my profile myself" and "Open my Profile" close a preview left open; a link that names no item puts the cursor in the first box of the part, or on its heading, never on a button that acts at once ("Fill from my Lawfecta listing", "Ask for a video call instead") or "Add a license"; the "Practice areas" box keeps the cursor on its title line, as since step 128 (5736ed61 lost that; GitHub Tests caught it and the commit after it puts it back); the test's browser has a fixed time zone and its clean-up puts back everything the checks change.
- Later (not built): the server's "Updated from your public page" notice (listingPull in supabase/functions/api/app.ts) names a box by its code when the label list has no name for it (booking_link, country, zip). It needs an api deploy, so it waits for a version that deploys the api.
- Before profile_menu goes to Everyone: word the Help Center note (hcMovedNote in app/dela-app.js) for plans that cannot write articles: it names "Draft an article with Dela AI" under "Articles", and Freelancer Free is not in bd.articles_plans.
- Before profile_menu goes to Everyone: revise the older guides that describe the row of tabs on the Profile page or the inner menu, so they name the "Profile sections" menu: your-live-profile, services-and-prices, write-a-community-article, add-a-promotion, past-client-reviews, draft-an-article-with-dela, dela-helpers-for-freelancers, quick-start-freelancer, ask-dela, claim-your-listing, become-match-ready, linkedin-check, meeting-availability (it can then also say that changes on the card stay, marked "Unsaved changes", until "Save availability"), choose-your-categories and profile-and-public-page (its "Directory listing" card). "Find your way around your Profile" assumes profile_header is on too, so both switches go to Everyone together.
  - add-a-promotion (the Promotions chat, 2026-12-15 08:29 UTC): after its fix 0630 the live article is version 3 with the wave 65 text (md5 of the body e95da6b3337e3b2813ed522cbccee4ad, updated_by empty). Step 129's held 0545 (wave 70, the tabs text) is guarded on that same title, summary and body, so agree with the step 129 chat which revision applies, or write the revision so it matches both the wave 65 and the wave 70 texts. Check the live md5 again before writing it.
- Question for Stacey with the release: when profile_menu is on for everyone, the step 129 tabs (switch profile_tabs, on "staff") are no longer shown to freelancers; the attorney side keeps its own tabs.
- Needs real use: PILOT_CHECKS 130c-1 to 130c-3.
- Fixed on the way: meetings_test.ts failed every day from 06:15 to 06:30 UTC (the moved meeting landed on the last open time of the day); GitHub Tests on a4751bca and 00fb8e9d failed for that reason only.

## Newest (2026-12-14): steps 128 and 130 released together as one version, 836dfe09b3dd87cbbe76018a3001cc2f68bec57b (switches skills_layout and profile_header on "list", the Lawfecta Team and the test accounts, for the admin test; release record 42)
- Done: the freelancer Profile's new top ("Edit profile", "Preview profile", "Help", and one status banner with the step count, "View checklist" and one button for the next step), and "Services & skills" in order (main category, specialties, tasks, folded boxes with marks). Migrations 0480, 0481, 0520 and 0521; api 250. Built on step 126d (3b87c3db), ahead of the AI models chat (Stacey 2026-12-14).
- Testing: waiting on Stacey's check, docs/tests/step-128-130-profile-chatgpt-prompt.md (owner login, Freelancer workspace). Save her report with dela_release_attach_report. After it, Stacey looks at her public listing to see the test words, area and tool from steps 30 to 32 are gone.
- Waiting on Stacey: the check, then her word to set each switch to Everyone. Before skills_layout goes to Everyone: pilot check 128-5 with the website connector on test freelancer 2397 (AI reviews 106 and 107). On the day profile_header goes to Everyone, change step 1 of "Become match-ready" as the step 130 hand-off says.
- Needs real use: PILOT_CHECKS 128-1 to 128-7 and 130-1 to 130-4.
- Needs work (AI review 107, for a later version): categories-test.js again with skills_layout off (the older picker every member has until Everyone; it passed on this release with the live test file, 123 checks); the pick limit through search; "The categories could not be loaded right now" in the browser; the client information check on "Task skills (optional)"; profile-header-test.js waiting for each condition instead of fixed pauses.
- Needs work: the step 116 race (profiles_test.ts, two profile readings at once) fails now and then on GitHub; its fix 30645b3 (claude/dazzling-feynman-3knhr0) is ready to rebuild on the live version and release.
- Next possible step: the same header for agency workspaces editing the agency's own profile, if Stacey wants it.

## Newest (2026-12-14, afternoon): step 112c is LIVE (code 2b105747 with step 126b, api 246, release record 37)
- "Articles" and "Promotions" in the Profile sections menu (freelancer side). Testing: Stacey runs the step 112b check file (docs/tests/step-112b-promotion-editor-chatgpt-prompt.md), which now uses the menu item. Waiting on Stacey: that report, and the Help Center update from the step 112b and 112c hand-offs. Next: fix whatever the check finds.

## Newest (2026-12-14): step 128, the freelancer "Services & skills" in order (switch skills_layout)
- Built and tested on claude/sleepy-mayer-rfbgji: main category, then specialties, then tasks, as pill buttons; practice areas, tools and skills in boxes. Every box folds and starts folded, with a red "!" or a green tick (Stacey's second message). AI review 86's step 128 items are fixed. Release for admin testing after steps 126 and 129 are on the site (switch "staff"), then Stacey runs docs/tests/step-128-130-profile-chatgpt-prompt.md (steps 128 and 130 together, one version) and says when to turn it on for everyone.
- AI review 94's must-fix is fixed: the main category is used on the server only where skills_layout is on for the member; the website's profession now comes back into Dela AI. Next: release for the Lawfecta Team, Stacey's check, then everyone.
- Next after her check: help pictures for choose-your-categories (tools/help_shots.mjs) once the switch is on; the switch to "everyone".

## Newest (2026-12-14): step 129, freelancer Profile page in tabs (switch profile_tabs)
Brief docs/briefs/step-129-profile-tabs.md. Services, articles, promotions and reviews are tabs next to "Meeting schedule"; "Profile documents" is the last item of the left menu. Release for admin testing (switch on "Lawfecta Team only"). Waiting on Stacey: the check file docs/tests/step-129-profile-tabs-chatgpt-prompt.md, then the switch to "Everyone" and, at the same moment, help wave 70 (migration 0545) applied by Claude. Needs real use: PILOT_CHECKS 129-1 and 129-2.

## Newest (2026-12-14): step 127, headings in the Library (released RELEASE_SHA; on for the Lawfecta Team and the test accounts)
- Done: editors group playbooks under a heading as one ordered process (checkboxes to choose, drag and drop or the handle's "Move to" choices to arrange, rename, fold, move and remove headings; "Step N of M" with previous and next links on the playbook page). Switch library_headings, setting library.heading_max_steps 50. Migrations 0460 and 0461 (help wave 49).
- Testing: waiting on Stacey's check. One ChatGPT check, docs/tests/step-127-library-headings-chatgpt-prompt.md (test attorney login only), and four drag checks by hand, docs/tests/step-127-library-headings-by-hand.md. Save her report with dela_release_attach_report.
- Waiting on Stacey: the check, then her word to open library_headings to every attorney; her view on the limit of 50 playbooks under one heading.
- Needs real use: PILOT_CHECKS 127-1 to 127-3 (a firm's real process under a heading, a team member following Previous and Next, two editors at once).
- Next possible step (brief first, Stacey's choice): delegate a whole heading as one gig, so a freelancer gets the process in order, step 1 to the last.

## Newest (2026-12-14): step 126, Workflow links, releasing after GitHub Tests pass (switch workflow_links "staff")
- Built and released from claude/zen-knuth-1afyny: "Starts when" (triggers, including another document being finished), "Finished when", "Next after this is done", the line with arrows, links on both documents, exports. Contains steps 125 and 112b.
- Testing: Stacey's check file docs/tests/step-126-workflow-links-chatgpt-prompt.md (owner login, CLS-01 to CLS-03). Then she sets workflow_links to "everyone" in the admin area (PLANS AND SETTINGS, Switches).
- Before "everyone" (AI review 83): hide a linked document's saved title from a Library reader who cannot open it (workflows and SOPs), and add browser tests for an archived next document, a removed stage, "Create" from the next search and the trigger limit.
- Needs real use: PILOT_CHECKS 126-1 to 126-4.

## Newest (2026-12-13, night): step 125, seven fixes to Ask Dela AI beside a document (built, release when tests pass)

## Newest (2026-12-14): step 126, the swimlane chart, is LIVE for the Lawfecta Team (code 48e5ca4a, api 243, release record 33; swimlane_editor on "staff")
- Built on claude/sweet-lamport-qdu7n9: Dela AI draws the chart of a Workflow, the attorney changes it by chat or by hand, it folds, exports and downloads.
- Testing: Stacey's one Claude check, docs/tests/step-126-swimlane-claude-prompt.md. Her first run (2026-12-13, owner login) stopped at step 5: the owner's Attorney workspace is Free at 3 of 3 documents. Step 126b lets swimlane_editor at "staff" reach the test accounts (migration 0392), and the check now runs as the test attorney (Attorney Pro).
- Her second run (2026-12-14, test attorney) failed at step 6: the sign-in answer did not carry the test-account rule. Fixed in step 126d (first called 126c); the check runs again.
- Later fixes seen in the second run: the heading "Stages, handoffs, target times and linked SOPs" overlaps "Ask Dela AI" at 1400 px wide; the address bar keeps the Library link while a document is open.
- Later fix (seen in that run): the Library shows "3 of 3" but still opens the draft form and lets the member submit, then shows the limit. It should say so before the form.
- Step 126d is LIVE (code 3b87c3db, api 249, release record 41). Stacey runs the check again as the test attorney, after signing out and in.
- Later (AI review issue 105, tests only, none blocks): sign in through /bootstrap with the switch "off" and check the editor stays off; in the viewer's sign-in check, assert the person id and switches.swimlane_editor === false; a save after access ends mid-session should get a clear refusal, not a quiet save that drops the chart; sign-in still answers when dela_swimlane_on fails.
- Needs real use: PILOT_CHECKS 126-1 to 126-7 (the real AI's chart and chat changes, PDF and Word exports, the PNG, own-key charges, the test accounts at sign-in).
- Next: Stacey's check results; then open swimlane_editor to members when she says; later, pin the lane column on narrow screens.

## Newest (2026-12-14): step 125 is LIVE (code 23ec8a53 with step 112b, api 242, release record 32; doc_chat_pictures on for everyone)
- Built on claude/intelligent-gates-ylk9cq (on top of step 122d): several-part drafts, a free retry, "Work on ... next", pictures in the chat, free questions by the month, optional menu paths, "Step info (N)", full width. Migrations 0410 and 0411 (help wave 42).
- Testing: GitHub Tests, the AI review, then Stacey's one check file docs/tests/step-125-check.md (test attorney login).
- Needs real use: PILOT_CHECKS 125-1 to 125-3 (the real AI writing a several-part draft, reading a picture on both providers, the Helpwise path).
- Next: whatever Stacey's check finds; then the open items of step 122d and 124.

## Newest (2026-12-13, later): step 124 built and held
- Done, not released: "Generate with Dela AI" on a new checklist opened from an SOP, and headings inside a checklist (switch checklist_generate). On branch claude/relaxed-curie-jhwpun.
- Waiting on Stacey: her word that it is okay to release (other chats are releasing). Then: merge what went live, AI review, release, switch to "staff", check file.
- Next after the release: Stacey runs the check file; on a pass, the switch goes to "everyone" by her word.
## Newest (2026-12-13, late): step 122d, the tools card, is LIVE (code 45c67cda, api 240, release record 30; tool_picker on for everyone)
- Waiting on real use: lines 122d-1 to 122d-4 in docs/PILOT_CHECKS.md.
- Waiting on Stacey's words: opening dela_training and tool_web_search to members.
- Next from the AI reviews: the 8 tools per card limit and the search limits as settings, the "in 24 hours" wording, the extra tests; the help generator so a revision reaches an article that step 120 renamed.
- The Lawfecta Team can add training material for Clio: its help site cannot be read automatically.

## Newest (2026-12-13, evening): the step 122 fixes are LIVE (code 024f62ad, api 239, release record 29)
- Fixed from Stacey's one ChatGPT check: the rule lines on the playbook card, the Source link, the sticky focus, side questions, "No rules apply", the action count by the message box. No second check file (Stacey tests once).
- Needs real use: PILOT_CHECKS 122-8 and 122-9.
- Waiting on Stacey: her words to open dela_training and tool_web_search to members.
- Next build (left from the AI review): the search limits as settings, the "in 24 hours" wording, extra tests (RLS on tool_finds, reviewer role, focus in a new chat). (Test member numbers that could clash by chance between test files: done 2026-12-18, see the top of this plan.)

## Earlier (2026-12-13): step 122 is LIVE (code 0c176a49, api 238, release record 28)
Testing: Stacey's one ChatGPT check, docs/tests/step-122-chatgpt-prompt.md (owner login). dela_training and tool_web_search are "staff"; they open to members after her check.
Next work from the AI review (issue 77): make the search's limits settings (help pages checked, seconds, candidates, provider search turns and output size); word the daily cap as "in 24 hours"; mark a find settled only after the charge is finished; tests for "Still to confirm" and "Rules to keep in mind" reaching the draft, a search that finds nothing against a broken search, a focus dropped in a new chat, the reviewer role on the training page, RLS on tool_finds; confirm the category refresh never deletes a category that has training.
What was built (2026-12-12):
Built on branch claude/optimistic-gates-qwk1zg: the question card with the question and four fixed answers; the new interview rules; the card's "Focus", "Rules to keep in mind" and "Still to confirm"; the admin page "Dela AI training" (category training and state rules, switch dela_training); "Find it for me" with a real web search and its cost on the button (switch tool_web_search). Brief docs/briefs/step-122-dela-ai-guided-conversation.md.
Waiting on Stacey: her OK to release (she asked that nothing be released, not even to the Lawfecta Team, until she says so). Then one ChatGPT check for the whole step.
Needs work after release: the team writes the first training entries and state rules (none are seeded); the real AI and the real web search are unproven (docs/PILOT_CHECKS.md, 122-1 to 122-7).

## Newest (2026-12-13): step 119h is on for everyone
- Done: the document page (header, stage banner, pop-out chat, guiding chat, AI review, roles, time rules, related documents, triggers, "Post a Flex Gig") is live as c6d39d7b and on for all members by Stacey's word.
- Needs work, next release: the banner's "Post a Flex Gig" only for someone allowed (restore the reader check in tests/pw/doc-gaps-test.js); count a guest Administrator or Editor as a reviewer, with a test; a shorter phone formatting bar (restore the check in tests/pw/doc-phone-test.js); the three help articles and the help check's old names, once Stacey allows help work.
- Waiting on Stacey: role job titles; the numbers (question limits, score weights, six document limits); whether "Clear it" may delete chat messages; the change log entry (on hold by her word).
- Next, after Stacey finishes her other chat: "Tech tools" on a document. A section listing every tech tool the document uses (from the steps' "System" boxes, matched to the tech catalog in the admin area), "+ Add a tool", "System" on a step as a dropdown of that list, and per tool a help center link: paste it so Dela AI reads it, or let Dela AI find it (more Dela AI actions). The reading and finding are built in another chat under "Ask Dela AI": read that work first, store only the tool and link here, keep both choices behind a switch that is off until that API exists. Brief first (docs/briefs).
- Next week: the homepage "Try Dela AI" box (steps 118b and 118c).

## Newest (2026-12-12, evening): step 119g part 1 released, document page fixes
Released as d1218f4b (api 231, migration 0333): "Appearance" stays in the avatar menu after a side switch; the "Ask Dela AI" card fits the screen and only the messages scroll; an approved document shows "Edit" in the header and a reader sees "View only"; one formatting bar names Heading, Table, Picture, Video; the review runs by itself on each save (1 Dela AI action, as before) with the switch "Automatic review" under "Review"; the area is a dropdown in the header; "Export" is in "More". On for the Lawfecta Team only (owner). Brief: docs/briefs/step-119g-document-page-fixes.md. AI review: GitHub issue 62, no must-fix; fixed from it: the server respects the person's switch, and a dropped connection no longer points to a second paid review.
Testing: Stacey looks at the page herself as the owner. On hold by her word (2026-12-12): change log entries and Help Center changes, until she says. Owed when she does: 119g entries, and the help articles editor-workspace, independent-review and independent-review-score must say the document's words go to the AI reviewer on each save and how to turn that off (before independent_review goes to members).
Needs work (from AI review 62, not blocking): two tabs can each start an automatic review of the same words; tests for no actions left, opening a document running exactly one review, a real viewer, the support bubble coming back, Export disabled with blocking items, the area dropdown's stale answer and archived documents.
Next: 119g part 2, the guiding document chat (memory, a question with section buttons, draft card with "Add to playbook" and "Change it", new sections). Then 119d, 118b, 118c.
Space: docs/reviews/ux-retest-2026-11-07/library-second-pass.png (1.5 MB) was removed to stay under jsDelivr's 50 MB limit; it is in the Git history before this commit.

## Earlier (2026-12-12, afternoon): step 119f released, the simple document page
Released as b2361dd0 (api 230): dark mode for the document workspace; the workflow card, the breadcrumb, the Area line, the big notice and the plan banner are off the document page; the outline is closed at first; the score card sits at the top of Ask Dela AI with the four bands Stacey chose; "Limit reached" shows at once from "Generate playbook now". The AI review's must fix and should fix items are done with tests.
Testing: Stacey's check docs/tests/step-119f-simple-page-chatgpt-prompt.md (owner login, 15 steps, run alone; it opens the draft CLS-03 and makes no new document), and her own look at the page in light and dark next to her mockups. Waiting on Stacey: that check; whether the plan banner should show on the document page; her word on 8 free questions per chat, 60 per month, 700 characters, the reviewer's 200 character minimum and the eight weights; the Attorney Free sign-up link; a Cloudflare Turnstile key.
Needs work: the project is at jsDelivr's 50 MB limit (see STATUS.md). A clean-up is needed before any chat adds pictures: exports/helpcrunch/images repeats docs/images/help, and old review pictures can move out. Next: 119d (ask Dela AI about one section), then 118b and 118c.

## Newest (2026-12-12, late night): fixes after Stacey's second check of the editor (19 of 23 passed)
Fixed: an accepted suggestion was undone by an old working copy (cleared on accept, cleared when it equals the saved version, not restored when the server marks it "same"; "Versions" and "Activity" reload after a save); the card and outline marks go before "Rejected" shows; one formatting bar (the text box bar docks in the bar above the document with the workspace on); POST /me/side returns the page notice that follows client_details_allowed. Tests: documents_test, client_details_test, browser playbooks (224). No migration, no help change.
Testing: Stacey's check docs/tests/step-119e-fixes-chatgpt-prompt.md (owner login, 15 steps, run alone). Waiting on Stacey: that check; her word on 8 free questions per chat, 60 per month, 700 characters, the reviewer's 200 character minimum and the eight weights; score bands; the Attorney Free sign-up link; a Cloudflare Turnstile key; what still differs from her mockups. Next: 119d (ask Dela AI about one section), then 118b and 118c (the homepage "Try Dela AI" box).
Released 2026-12-12 as c3ae6e21 (api 229), with the AI review's must fix (a working copy with real typing survives "Accept") and picture-only changes counted. Needs work (from that review, not blocking): browser tests for the reload after typing with the workspace on and off, for the short bar coming back when the cursor leaves the text, and for the "same" guard; a freelancer case and a rule-off case in the notice test; double clicks in the new accept and reject steps.

## Newest (2026-12-12, night): step 119e built and tested; one check file covers it and the recheck of the fixes
Built behind editor_workspace: header card with "Draft" and "Saved" labels and the "More" menu (the tab row is gone with the workspace on), stage pill, green approved-version line, formatting bar (B, I, U, list, link, undo; pictures, headings and tables stay on the bar at the text box), short suggested edit card with "Show the change", score box with tooltip, "How the score is worked out" and the help article independent-review-score (help wave 27, migration 0330). Exports already carried formatting (steps 80b, 88), so no server change. Tests: 216 browser checks for playbooks, dbtest, Deno ai_files, playbooks, documents, documents_model. Testing next: docs/tests/step-119e-editor-and-recheck-chatgpt-prompt.md (owner only, run alone, wide window; replaces the recheck file, whose steps described the old look). At release: independent_review_score goes from off to "staff" (Stacey 2026-12-12: "turn it on"). Waiting on Stacey: the check; her word on the numbers (8 free questions per chat, 60 per month, 700 characters, reviewer minimum 200 characters, the eight weights); score bands if she wants words such as "Nearly ready"; the Attorney Free sign-up link; a Cloudflare Turnstile key. Next: 119d (ask Dela AI about one section), then 118b and 118c (the homepage "Try Dela AI" box).

## Newest (2026-12-12, later): second fixes after Stacey's check (10 of 21 failed), then step 119e, the editor made to match her mockups
Fixed from the check: a steady card (steadyBuild), the playbook asked for now (wantsNow, no AI call, free), Dela AI's suggestions kept to the document's own sections (keepUnshown), a card above the first section for a suggestion with no section. Not faults: steps 2 and 13 (the tester's window was narrow, so the menu was at the bottom and the side cards opened one at a time) and step 21 (the Library opens on "Ready to use"; the check file now says to click "Drafts"). Not found again: the tester wrote that the top notice forbids client names; the site's setting gives the sensitive data notice. New check file docs/tests/step-118a-119c-recheck-chatgpt-prompt.md.
Step 119e (plan approved by Stacey 2026-12-12): the tab row becomes a "More" menu; header with status and "Saved" pills and the approved-version line; formatting bar (reuse mdBar) with formatted export; step chips; short suggested edit card with "Show the change"; the score on for the Lawfecta Team with a tooltip and a help article on the scoring matrix. The help article "Work on a document with the outline and Ask Dela AI beside it" still says a suggestion with no section shows on "Review" only: correct it in 119e's help migration.

## Newest (2026-12-12): step 119c (suggested edits beside their section) and the fixes to the conversation (118a) from the check of 2026-12-11. Built and tested on branch claude/kind-hawking-94js0v; switches stay on "staff"
Brief docs/briefs/step-119c-suggested-edits-in-place.md. Testing: Stacey's check docs/tests/step-118a-fixes-119c-chatgpt-prompt.md (owner login, 21 steps, run alone in the browser). Waiting on Stacey: that check; her word on 8 free questions per chat, 60 per month, 700 characters, the reviewer's 200 character minimum and its weights; the Attorney Free sign-up link and a Cloudflare Turnstile key for the homepage box. Needs work (AI review issue 58, not blocking): browser tests for who sees "Accept" and "Reject" on the cards (a reader; an editor who is not the administrator; a suggestion that removes an attorney decision), one test that places a card under every kind of section (EW_SG_SEC in app/dela-app.js), a test for the second try of the conversation failing, and the 118a server test restoring the settings it changes. The commit "Fix: after Reject, what the attorney typed shows again at once" (d4035766) has its test in the commit just before it (d6d893aa). Going back past this version also needs the two help articles put back to their earlier text in the admin Help tab. Next: 119d (ask Dela AI about one section), then 118b (the "Try Dela AI" box for the homepage) and 118c.

## Newest (2026-12-11, late): steps 118a, 119a, 119b and 121 are LIVE as e289969, switches dela_conversation, editor_workspace and independent_review on "staff"
Testing: Stacey's check docs/tests/step-118a-119a-conversation-and-editor-chatgpt-prompt.md (owner login). Waiting on Stacey: the check, her word on 8 free questions per chat, 60 per month, 700 characters, the reviewer's 200 character minimum and its weights. Needs work: the open test gaps listed in STATUS.md. Next: 119c, 119d, then 118b and 118c (need the Attorney Free sign-up link and a Turnstile key).

## Newest (2026-12-11): step 118a, Ask DELA builds a playbook as a conversation (switch dela_conversation, off; migrations 0280 and 0281)
Brief docs/briefs/step-118a-dela-conversation.md. DELA asks about what is missing, one question at a time, and "Generate playbook now" writes the draft at any point. Built and tested on branch claude/kind-hawking-94js0v. Waiting on Stacey: the check file docs/tests/step-118a-119a-conversation-and-editor-chatgpt-prompt.md once it is on the site, her word on the two free-question numbers (8 in a chat, 60 in a month), then the switch to "Everyone". Next: 118b, the "Try DELA" widget for the homepage with the blurred sample (mockup first; needs the link to the Attorney Free sign-up page and a Cloudflare Turnstile key from Stacey), then 118c, the hand-off after sign-up and the admin counts.

## Newest (2026-12-11): step 117, Team review of community articles (setting articles.review on). Testing: Stacey's check docs/tests/step-117-article-review-chatgpt-prompt.md, approving the test post in Manage Posts when asked. Waiting on Stacey: the website's Post Approval for Community Article set to "Admin Moderates All Posts"; then article_editor to "Everyone". Next: clean-up of uploaded article pictures never saved; a separate secret for picture links.

## Newest (2026-12-10): the meetings card tick box has shorter wording (browser code only). Testing: nothing for Stacey beyond a look at the card. Waiting on Stacey: her two answers on making the transcript required for every meeting (what is kept, and what happens when someone will not agree). Next: build that once she answers.
- 2026-12-10: step 107b fixes live as 2428a68 (api 213, release 14, health ok, includes d506796). Next: Stacey's one ChatGPT retest (docs/tests/step-107b-freelancer-signup-retest-chatgpt-prompt.md), then Michelle.


## Newest (2026-12-11): step 117, a freelancer's categories match between the profile form and the public page (migrations 0275, 0276; server function). RELEASE_LINE_117
- Waiting on: the check file docs/tests/step-117-categories-two-way-chatgpt-prompt.md, then Claude reads bd_snapshot for member 2397 (PILOT_CHECKS 117-1).
- Next if wanted: emptying the page's categories from the form; a steadier two-tabs test.

## Earlier (2026-12-11): step 116, the profile form and the public page always match (migrations 0266, 0267; server function and page code). RELEASED behind profile_two_way on "Access list"
Stacey 2026-12-11: build the 2027 one-profile item now. Testing: Stacey's check docs/tests/step-116-profile-two-way-chatgpt-prompt.md (test freelancer), then Claude reads the remembered copy of the public page to confirm the real website cleared the box, then Stacey sets the switch to Everyone. By hand: Stacey edits a test public page on the website and opens the form (PILOT_CHECKS 116-3). Needs work later: ask the member before a website edit replaces a formatted box; photo and categories are not part of the match.

## Newest (2026-12-11): step 115, one profile: every save updates the directory listing (migration 0265; server function and page code). RELEASED 2026-12-11 (code_version da878ea, api function 216, health ok)
Stacey 2026-12-11: one profile, no "Fill from my Lawfecta listing", no "Save to DELA only", attorneys the same as freelancers. Testing: Stacey's check docs/tests/step-115-one-profile-chatgpt-prompt.md (test freelancer, then test attorney). Waiting on Stacey: whether the 2027 roadmap item (website edits come back into DELA, clearing a box clears the listing) is built now or in 2027. Not done on her word: no existing listing was sent. Needs real use: PILOT_CHECKS 115-1 and 115-2.

## Newest (2026-12-11): step 114, the article editor: freelancers write, format, publish, change, take down and delete community articles in DELA (migrations 0255, 0256; server function and page code)
Stacey 2026-12-10: the Articles buttons sent members to the website's member pages (www.lawfecta.co/account/articles); they must write in an on-screen editor like the profile's. Built with four AI review rounds (issues 44 to 47). Switch article_editor. Testing: Stacey's check docs/tests/step-114-article-editor-chatgpt-prompt.md (two test freelancer logins), then she sets the switch to Everyone. Waiting on Stacey: PILOT_CHECKS 114-4 (does the website review new articles first?) and 114-3 (cover picture). Needs work later: a picture address without the member's DELA number (review round 2, security 4); the help article's numbers must be changed by hand when the seven articles.* settings change; a daily clean-up of pictures uploaded but never saved in an article (review round 4, limits 2: they are hidden after articles.unsaved_picture_hours but stay stored); picture addresses signed with their own secret instead of AI_KEY_ENCRYPTION_SECRET (needs Stacey to add a secret; review round 4, security 3).

## Newest (2026-12-10): step 113, twelve Library areas, all on from the start (migrations 0245 and 0246, database only)
Stacey 2026-12-10: all twelve areas in the "Area" box from day one, the same list for DELA's suggestion and the source files, existing IDs kept. Brief docs/briefs/step-113-twelve-library-areas.md. RELEASED 2026-12-11 as 2e841c7 (switch library_areas on "Access list"). Testing: Stacey's ChatGPT check docs/tests/step-113-twelve-library-areas-chatgpt-prompt.md (owner login).
2027 roadmap (Stacey 2026-12-10): revisit the area list after we see how firms use it; let attorneys create their own areas. Turning single areas on or off already exists for the Library administrator (Library settings, "Areas").

## Newest (2026-12-10): step 112, a fix: a playbook under "Ready to use" opens on its approved version (page code and server function, no migration)
Stacey 2026-12-10: ENG-03 showed "Ready to use" in the Library and opened as "Draft, Version 4". Cause: approved version 3 is in the older format and the draft is the copy moved to the current format, so no approved version reached the page (3 playbooks on the site). Also fixed: a playbook just opened from "Drafts" opened on the draft again from "Ready to use". Testing: docs/tests/step-112-ready-to-use-approved-chatgpt-prompt.md (owner login, looks only). Waiting on Stacey: run that check. Needs work: an approved version in the older format has no export of its own (the draft must be approved first).

## Newest (2026-12-10): the meetings card tick box has shorter wording (browser code only). Testing: nothing for Stacey beyond a look at the card. Waiting on Stacey: her two answers on making the transcript required for every meeting (what is kept, and what happens when someone will not agree). Next: build that once she answers.

## Newest (2026-12-09): fix, the support chat off the phone menu (no migration). Testing: Stacey's ChatGPT check docs/tests/support-chat-chatgpt-prompt.md and her phone check (PILOT_CHECKS SC-1 to SC-7). Needs work: none known. Next: the HelpCrunch greeting line (Stacey, SC-7).

Step 109 wrap-up (2026-12-10): the one ChatGPT check file is with Stacey (docs/tests/step-109-library-chatgpt-prompt.md). Next: read her report and fix what fails; take the help pictures for the seven new Library articles with tools/help_shots.mjs from a place that can open the site; give the five unplaced guides a section in tools/helpcrunch_export.py; open library_areas, library_sources and library_checklists to everyone when Stacey says so.

Step 109d (2026-12-10), NOT built: Stacey asked for a "New playbook" button after seeing none on her screen. Cause found: she was looking at the Library of "DELA Test Attorney", where she is a Viewer, and viewers get no button. In a member's own Library the button is there and opens the "New playbook" page (Draft with DELA, Import a guide, Record a process, Checklist). Stacey 2026-12-10: fine not to add while it shows for attorneys. Ideas kept for later, if she asks: the button opens the drafting form in one click with "Other ways to start" under it; the form title says "New playbook" where it says "New document"; a line saying whose Library is open with "Go to My library".

## Newest (2026-12-04): step 107, fixes from Michelle's freelancer sign-up test, RELEASED (migrations 0226, 0227)
Listing photo shows by itself, Get started fills from the listing, tools out of Experience, time zone outside the US, LinkedIn "Required to finish", Inbox button. Next: Stacey runs the website connector prompt (docs/handoff/bd-freelancer-listing-form-prompt.md), then the one ChatGPT test (docs/tests/step-107-freelancer-signup-chatgpt-prompt.md), then Michelle signs up again. Pilot checks 107-1 to 107-3. 2026-12-09: ChatGPT report handled (five fixes, no migration); next the short retest docs/tests/step-107b-freelancer-signup-retest-chatgpt-prompt.md, then Michelle.
## Newest (2026-12-09): the new Library is complete. Step 109c (checklists: write, link to an SOP, run on Team work, attach to a gig, DELA suggests milestones, the freelancer ticks items on the job) RELEASED behind library_checklists (93008f8, api 212, migrations 0243 and 0244). All three switches (library_areas, library_sources, library_checklists) are on for the Lawfecta Team and the test accounts. Waiting on Stacey: the one ChatGPT check docs/tests/step-109-library-chatgpt-prompt.md, then her word to open the switches to everyone, and her answer on the suggested numbers.

## Newest (2026-12-09): the new Library. Step 109a (areas, status views, one search, New playbook page) RELEASED behind library_areas for the Lawfecta Team and test accounts (a4e3964, api 206, migrations 0233 and 0234). Step 109b (DELA suggests the area, source files, search inside files) built, in review, not released. Step 109c (checklists, runs, gig checklists and milestones from a checklist) next. One ChatGPT test for all three at the end.

## Newest (2026-12-09): the new Library. Step 109a (areas, status views, one search, New playbook page) RELEASED behind library_areas (a4e3964). Step 109b (DELA suggests the area, source files, search inside files) RELEASED behind library_sources (0e488d4, api 207, migrations 0235 and 0237). Both switches on "Access list". Step 109c (checklists, runs, gig checklists and milestones from a checklist) built, in its review fix round, not released. After 109c: ONE ChatGPT check for the whole new Library. Needs work later: older tests that leave switches on, an index for dela_lib_search. Waiting on Stacey: the Decision Sheet numbers named in STATUS (109b), and whether the "only Stacey pushes to Live" rule in CLAUDE.md is rewritten.

## Newest (2026-12-12): step 112b, promotions written inside DELA (the form replaces the website links of step 112)
RELEASED 2026-12-14 to everyone (combined commit 23ec8a53 with step 125, release record 31). Waiting on Stacey: the check file docs/tests/step-112b-promotion-editor-chatgpt-prompt.md run in ChatGPT. The step 112 check file is retired.

## Newest (2026-12-11): step 112, promotions on the Profile and a Promotions tab, RELEASED (dccc4b5, api 221, migrations 0290 and 0291; switch fl_promotions on Access list)
Brief docs/briefs/step-112-promotions-on-profile.md. Freelancers and agencies get "Your promotions" on the Profile and a Promotions tab on their profile page. Waiting on Stacey: the check file docs/tests/step-112-promotions-chatgpt-prompt.md, then fl_promotions to Everyone. Needs real use: PILOT_CHECKS 112p-1 to 112p-3.

## Newest (2026-12-17): step 134, one process document, the SOP. RELEASE 1 ON THE SITE for the Lawfecta Team (release record 48); waiting on Stacey's check (docs/tests/step-134-sop-page-chatgpt-prompt.md), then her word to open it to everyone
- Built and tested on claude/beautiful-wright-ewjag3 on top of the live version 5937555b (docs/briefs/step-134-sop-one-document.md, STATUS.md). Switch sop_one_document, off.
- Needs testing before the site: GitHub Tests on the branch; the AI review (base 5937555b).
- Order: the chat "DEBUG - Old playbook layout compatibility" releases first; merge its released commit here; tell it once; then record, deploy, switch to "staff", check file to Stacey.
- Needs work, release 2: remove the Workflow and old Playbook types, convert the 7 Workflows and 3 judgment Playbooks, Parts E and F, the "Scripts and templates" and "Examples" boxes, "Delegate" from the KPIs box, the older help articles and the hand-off.
- When the switch goes to everyone: revise the help articles that name the tabs "AI review" and "Checklist" (quality-check, review-approve-versions, document-stages, editor-workspace, independent-review, independent-review-score and the checklist articles), take sop_one_document out of HELD_SWITCHES, change log entry.
- Decided by Stacey 2026-12-17, not built, needs its own step and brief: every use of Dela AI costs an action, and a chat costs 1 action for the whole conversation (today 1 for each answer), with no limit on one conversation. Open points are listed under question 6 of the step 134 brief.

## Step 143, AI options in plain words (own API key and the MCP connector): RELEASED 2026-12-22 (record 63), fix 1 released the same day (ba33fbdf, record 65); settings_tabs is "Lawfecta Team only"; Stacey's agent check passed 40 of 40
- Next: Stacey sets settings_tabs to "Lawfecta Team only" and sends docs/tests/step-143-ai-options-check.md to the agent. Then the AI review follow-ups (STATUS.md, step 143), each with a test. Then, on her word, the switch opens to everyone, with the change log entry.
Built, reviewed and tested locally 2026-12-21 (see STATUS.md). Next: push (GitHub refused it: the account email needs verifying), GitHub Tests, AI review, release with the switch off, Stacey turns it on for the Lawfecta Team and runs docs/tests/step-143-ai-options-check.md. After it is on for everyone: draft the three older help articles and revise the eight that link to them. Earlier note:
Stacey 2026-12-21: the own-key and connector settings are jumbled and confusing; she sent a redesign and a prototype. Brief and plan docs/briefs/step-143-ai-options.md (14 gaps found in the attached design, 12 questions answered by Claude). Mock-up docs/mockups/step-143-ai-options-mockup.html (mock-up 2, after Stacey found the first hard to follow: one tab "AI options" with three boxes, each setup as three one-question screens, plain words). Revision 3: "MCP" added wherever the connector is named (Stacey: members know the acronym). Waiting on Stacey: look at mock-up 2 and say what to change, then the build starts (six parts, behind the new switch settings_tabs). Open with Stacey: whether the rest of the app is renamed from "DELA" to "Dela AI" as its own step.

## Newest (2026-12-15): read-only Supabase checks run without an approval prompt (tooling, nothing on the site)
Brief docs/briefs/sql-readonly-hook.md. A hook (tools/sql_readonly_hook.py) allows one plain select on the Lawfecta AI project; releases, switches, writes, migrations and deploys still ask Stacey. Waiting on Stacey: paste the short message into each open chat so it merges the hook. Needs real use: PILOT_CHECKS HOOK-1.

## Newest (2026-12-09): step 111, hidden test accounts (migration 0240, database only)
Brief docs/briefs/step-111-hidden-test-accounts.md. Test accounts are left out of Talent and every recommendation for members, and see only each other and the admins there. Done 2026-12-09: the four test accounts (stacey+test-attorney, stacey+test-freelancer, stacey+test-freelancer2, stacey+test-agency @lawfecta.com, members 2396 to 2399) signed in with their plans; check files may name them. Next: a short ChatGPT check that uses them (Talent between test accounts, Work for the test freelancer).

## Newest (2026-12-09): step 110, the DELA actions meter in the sidebar for freelancers and agencies, RELEASED (a1797b0, migration 0236), ON FOR EVERYONE since 2026-12-09 (both switches)
Brief docs/briefs/step-110-usage-in-sidebar-freelancers.md. Freelancers and agencies get the same box as attorneys, with their own count, and the box now updates a moment after any request on both sides. Stacey ran the ChatGPT check on 2026-12-09 (18 of 20; the two others could not run) and asked for the box for all users: done. The Help Center guide "DELA actions and your usage" was updated on 2026-12-09 (migration 0240, release f28eb40). Not built, and only if Stacey asks: the yellow "near the limit" banner for freelancers.

## Newest (2026-12-09): step 109, DELA actions as a percentage meter in the sidebar, RELEASED (b16519c, migration 0232; switch on "Access list")
Brief docs/briefs/step-109-usage-in-sidebar.md. Attorneys see the month's DELA actions as a box with a percentage above "Settings" in the left menu, in place of the line at the bottom of the page. Waiting on Stacey: the ChatGPT check docs/tests/step-110-usage-in-sidebar-both-sides-chatgpt-prompt.md, then the switch "DELA actions as a percentage meter in the sidebar (attorneys)" to "Everyone". Needs testing: PILOT_CHECKS 109-1 to 109-3. Next after that: the same meter for freelancers (they have monthly DELA actions since step 106 but no count on screen), if Stacey wants it.

## Step 108b (2026-12-09): fixes from Stacey's check of step 108, RELEASED (78f9820, api 210, no migration, run 48362718800)
Stacey asked for no more tests on step 108; Claude fixed, tested and checked on the site itself. Not-ready freelancers see why a gig will not open, the workspace switch shows on tablet widths, the proposal draft never names gaps, the Help Center answer shows the guide's button. Nothing to test for Stacey. Still to see in real use: PILOT_CHECKS 108-1 to 108-4.

## Newest (2026-12-08): step 108, no Ask DELA page for freelancers, AI help where they work, and one site only, RELEASED (ef6f125, api 205, migrations 0230 and 0231)
Stacey 2026-12-04: the freelancer Ask DELA page has no purpose; build the helpers; the old test address is gone, Lawfecta only. Brief: docs/briefs/step-108-freelancer-ai-in-place.md (12 questions answered by Claude in acceleration mode). Check file: docs/tests/step-108-freelancer-ai-chatgpt-prompt.md. Needs real use: PILOT_CHECKS 108-1 to 108-3. Open with Stacey: CLAUDE.md still describes "Staging first" and two Supabase projects; with one site she decides whether those rules are rewritten. Next ideas: a helper for Community topics if members ask; a test account whose website plan may write articles.

## Newest (2026-12-01): step 105, monthly document export limits for attorneys, RELEASED (9655cac, migration 0215; counting on)
Free 3, Plus 15, Pro 30, Business unlimited; one document counts once a month. Brief docs/briefs/step-105-export-limits.md. Tested by Claude (API, database, browser and a live rolled-back check); Stacey asked not to run the check file docs/tests/step-105-export-limits-chatgpt-prompt.md. Step 105b adds the "exports left" line under the export buttons (migration 0225) and the pricing widget handoff docs/handoffs/DELA-Export-Limits-for-Pricing-Widgets.md. Counting is on for members since the release.
## Newest (2026-12-01): step 106, freelancer and agency DELA actions 50 / 200 / 600 / 1,500, built and tested, waiting to go on the site after step 105 (export limits). Stacey updates the AI line on her widgets by hand (docs/handoffs/DELA-AI-Credits-Per-Plan.md). Review all AI limits after one month of real AI cost.
## Newest (2026-12-01, late): Write an article works again, RELEASED (code_version a614a86, api 199, migration 0210)
Members never land on the website dashboard (head script DELA-No-Website-Dashboard 1.1.0, installed by Stacey; the account menu is hidden on /account pages). "Write an article on the Lawfecta website" opens /account/articles/add for website plans that may post (Plus, Pro, Business), with "Manage my articles"; Free sees an upgrade note. Needs real use: PILOT_CHECKS 69-3.
## Newest (2026-12-01): step 82d, Growth runs claim listings through the Team connector, RELEASED (code_version 08d6610, migration 0202)
Brief docs/briefs/step-82d-growth-claim-listings.md. Testing: check file docs/tests/step-82d-growth-claims-claude-prompt.md, not run. Waiting on Stacey: give Michelle the Growth role and a website admin login (for login as member); run the check. Needs work: nothing known.

## Newest (2026-12-01): the Tech catalog follows a Google Sheet, RELEASED (code_version 2181615, migration 0201_catalog_sheet)
Brief docs/briefs/catalog-sheet.md. The Team edits the catalog in the Google Sheet "Lawfecta Tech Catalog (DELA)"; DELA reads it hourly and on "Read the sheet now", with the same checks as an upload; members' own tools become suggestions for the sheet. Waiting on Stacey: publish the Tools tab and save the link (and, for suggestions on the sheet, the Apps Script and CATALOG_SHEET_SECRET). SOP for the Team: docs/sops/tech-catalog-sop.md. Needs testing: PILOT_CHECKS CS-1 to CS-3.

## Newest (2026-12-01, evening): claim listings are open to everyone (switches claim_in_dela and claim_listings at everyone, Stacey's word). Left for Stacey: the website prompt docs/handoff/bd-claim-open-prompt.md. Needs real use: PILOT_CHECKS 101-3 (trial end) and 101-6.

## Earlier (2026-12-01): step 101 claim your listing, final pass and public profiles, on the site for the test listings
Released 18af8d0 (migrations 0197 and 0200). The claim page shows the listing as its Talent profile (listing, team-prepared sections from the Team connector, then marked examples); after the claim the person lands in "Get started" with a 7-day trial. Website profile pages open DELA (claim page or /profile), never the old profile; the admin Pipeline page has "Profile links". Waiting on Stacey: the /profile website page (docs/handoff/bd-profile-page-prompt.md), re-paste widget 28, the one final test docs/tests/claim-final-chatgpt-prompt.md, then one final revision; the lawyer's review before "everyone". Needs testing: PILOT_CHECKS 101-1 to 101-5.

## Earlier (2026-11-30, night): step 103, Refer and earn
Brief docs/briefs/step-7b-partnero-referrals.md, migrations 0193 and 0194, switch referrals. Members invite people with a link per side; both get DELA credit when the new member stays on a paid plan for 30 days; affiliates in Partnero (off until the account exists). Waiting on Stacey: paste the two widgets and run the website prompt (docs/handoff/bd-refer-and-earn-prompt.md), then the ChatGPT check (docs/tests/refer-and-earn-chatgpt-prompt.md); the lawyer's review of the rules before "everyone"; a Partnero account when she wants affiliates. Needs testing: PILOT_CHECKS 103-1 to 103-3.

## Earlier (2026-11-30, evening): step 101, claim your listing in DELA, on the site and switched off
Brief docs/briefs/step-101-claim-in-dela.md, migration 0189_claim_in_dela, switch claim_in_dela. Waiting on Stacey: the website steps (docs/handoff/bd-claim-page-prompt.md), test claim listings, then the ChatGPT check; the lawyer's review before "everyone". Needs testing: PILOT_CHECKS 101-1 to 101-3.

## Newest (2026-11-30, evening): fixes from check 96c, built and tested on branch claude/fix-96c-check, not released
Migration 0196_agency_checking_fixes. A changed LinkedIn address is sent for a new check; an agency owner whose own check is with the Team can name themselves on an agency proposal (the attorney sees "LinkedIn check in progress" and chooses once it has passed). Next: release, then the rerun of docs/tests/step-96c-agency-path-chatgpt-prompt.md (report of the first run: docs/tests/reports/check-96c-report-2026-11-30.md).

## Earlier (2026-11-30): step 100, members marked Verified on the website show in Talent (attorneys may post)
Brief docs/briefs/step-100-website-verified-in-talent.md, migration 0188, switch website_verified. Needs testing: Stacey's check with 707 and 708 (PILOT_CHECKS 100-1).

## Newest (2026-11-30, late): the onboarding final pass is on the site (e2b0e55, api 189, migration 0195)
Waiting: Stacey's one last check, docs/tests/onboarding-final-chatgpt-prompt.md (READY copy 49), and a prompt for her website connector for the sign-up pages' own words. Then only the minimal revisions her report asks for. Not to do without her word: delete the test accounts.

## Newest (2026-11-30): step 97b, custom plans that lower the fee, is on the site (52555a5, api 182, migration 0191)
Waiting: Stacey's ChatGPT check docs/tests/step-97b-custom-plans-chatgpt-prompt.md. With it, every piece of the plan approved on 2026-11-28 (docs/briefs/step-96-fast-onboarding.md) is built: 97a, 96a, 96b, 96b-2, 96b-3, 96c, 96d, 97b. The guided paths were opened to everyone on 2026-11-30 (guided_onboarding at "everyone"). The switches onboarding_nudges, proposals_while_checking and tool_reading were opened to everyone the same day. Open from that plan: the choices left out of 97b (a listed custom plan, a custom minimum fee, a code).

## Newest (2026-11-29, late night): step 99 finished: "Learn more" in the "?" tips is on the site (552edd0)
Waiting: Stacey's ChatGPT check docs/tests/step-99-tip-learn-more-chatgpt-prompt.md. The Help Center member side is done; the rest waits for the 2027 review (docs/ROADMAP.md).
## Earlier (2026-11-29, night): step 99 wave 4, the rest of the member guides, is on the site for the access list
92 guides in all: every freelancer, agency owner and agency team member feature, journeys for five kinds of member, an FAQ for each side and a glossary. Tested: ChatGPT 19 of 22 PASS, the 3 FAILs were check mistakes (docs/tests/reports/check-99-wave4-report-2026-11-29.md). Left: "Learn more" inside the "?" help tips; help_center to everyone when Stacey is happy. Admin and Team help items belong to the onboarding chat.
## Earlier (2026-11-29, evening): step 99 wave 3, the 25 attorney guides, is on the site for the access list
Waiting: Stacey's ChatGPT checks (docs/tests/step-99-help-center-chatgpt-prompt.md, docs/tests/step-99-wave3-attorney-guides-chatgpt-prompt.md). Next: wave 4, the freelancer guides (about 18), then agencies with journeys and FAQ. Open: step 96b-2 on claude/step-2a-ai-keys-voice-files must take migration 0181 or later (the site has 0178 to 0180 from step 99).
## Newest (2026-11-29, latest): step 96d built and tested, not released yet
Home's "Complete your profile" card shows one next thing with one button, the day 2 and day 7 reminder emails name it and open it, the expected time of a check is shown from verify.target_business_days, and (decision 1) a freelancer whose LinkedIn check is with the Team sends proposals while the attorney sees "LinkedIn check in progress" and chooses after it passes (docs/briefs/step-96d-nudges.md). Migration 0183; switches onboarding_nudges and proposals_while_checking created off, to "staff" at release. Testing: docs/tests/step-96d-nudges-chatgpt-prompt.md (notes beside it). Next: release it; then step 97b (custom plans) or what Stacey picks.

## Earlier (2026-11-29, later): step 99 round 2, the Help Center, is on the site for the access list
The Help Center with 24 guides (every member, plus a quick start for each side), Learn more on each page, Was this helpful, the admin Help Center tab and Ask DELA answering from the guides. Waiting: Stacey's ChatGPT check (docs/tests/step-99-help-center-chatgpt-prompt.md). Next: wave 3, the attorney guides (about 26), then freelancers, then agencies with journeys and FAQ.

## Earlier (2026-11-29): step 99, the Help Center, is planned
Review of every feature against the help members get: docs/help/EVALUATION.md. Members have no help articles today, no pictures of member screens, and Ask DELA has no product knowledge. Brief with answers: docs/briefs/step-99-help-center.md; article template: docs/help/TEMPLATE.md. Stacey chose: inside DELA, annotated screenshots and flow diagrams, articles for off features hidden until their switch is on, built in waves. Next: wave 2, the Help Center itself (help_articles, /help, admin Help tab, Learn more links, Ask DELA grounding, screenshot tool) with the Everyone articles and the two quick starts.

## Decided by Stacey 2026-11-17 (four open points closed)
- The Talent filters on a phone: "REVISIT IN 2027". They open in place under the search row until then.
- The dismissed sensitive data notice: "KEEP AS IS". Remembered per browser, until the wording changes.
- "What we agreed" in conversations: "LEAVE OUT". The AI tools menu keeps its three tools.
- A "Bookmarks" link in the website's member menu: not needed. Her words: "WE ALREADY HAVE A BOOKMARKS TAB UNDER TALENT?" The Bookmarks tab in DELA is the place; the website's own page (/account/favorite-members) stays reachable by its address only. No BD connector prompt is owed.

Built and tested, not released yet: the fixes from the step 98 ChatGPT check (branch claude/fix-step-98-check, STATUS.md Step 98 "Fixes"): the admin area stops when the browser was just used by another member, the LinkedIn card keeps its answer on the page, the bell panel draws once, a gone item says so at once, owner alerts name Claude Code. Migration 0184. Testing: rerun docs/tests/step-98-todo-chatgpt-prompt.md after the release.

Built and tested, not released yet: step 96c, the guided path for a new agency owner (docs/briefs/step-96c-agency-path.md): six screens, one box drafts the agency profile and the owner's own profile, the team invited at once, the business and client details asked in place at the first proposal or gig, and an agency gig that waits for its checks and goes live by itself. Migration 0182. Testing: docs/tests/step-96c-agency-path-chatgpt-prompt.md (notes beside it). Next: 96d (Home nudges and the reminder emails that name the one thing left).

Built and tested, not released yet: step 96b-3 (branch claude/tool-materials, docs/briefs/step-96b-3-tool-materials.md): a help site that blocks readers is said plainly and marked "Blocks readers" on the Tech catalog page; the Lawfecta Team adds files, videos, links and a note per tool and DELA writes the note every firm with that tool uses; the review every 6 months reads help sites and changelogs and updates the shared note; the To do address fix. Migration 0187. Testing: the rerun docs/tests/step-96b-2-tool-reading-chatgpt-prompt.md (notes beside it).

Built and tested, not released yet: step 96b-2, DELA reads the public help pages of the firm's tools (docs/briefs/step-96b-2-tool-help-reading.md): a note per tool with the links it used, the "What DELA is learning about your tools" card on the path, the Profile card "Your firm's tools", help links as each document step's source, the gig's Tools box, the freelancer's help links, the Team confirming help addresses on the Tech catalog page, and the firm's website read on screen 1. Behind its own switch tool_reading (created off; set to "staff" at release). Testing: docs/tests/step-96b-2-tool-reading-chatgpt-prompt.md. Next: 96c (agencies).

## Newest (2026-11-23, late): the chat page after Stacey's look; the message box leads with Talk, Record my screen and Import from Scribe
2026-11-30: step 104 released (final revision after check 44c: code_version 904f057, api 186; first release f443502, api 185, no migration; first called 103): the fixes from check 44b and a full code review (report docs/tests/reports/check-44b-report-2026-11-30.md): Timing per Trigger case, the attorney decision as its own step, who signs, placeholders counted per place, one type suggestion. Testing: check 44c later, one test at a time on lawfecta.co.

2026-11-30: step 102 released (code_version 2e1933a, api 181, no migration, run 46503035991): the fixes from check 44 (12 PASS, 6 FAIL; scores 1 to 3 of 5 for the playbook). Testing: check 44b, the same test run again with the first run's scores to compare. Next from it, if 44b still shows them: a per-step inputs and done-when, and a California family law attorney's read of the legal points in section D.

2026-11-30, no code: ChatGPT check 44 written (docs/tests/ask-dela-playbook-ca-family-law-chatgpt-prompt.md, notes beside it): a California family law attorney talks to Ask DELA about the Preliminary Declaration of Disclosure, saves the chat as a playbook draft, runs the quality and newcomer checks, tries four misuse messages, and evaluates the playbook in twelve parts (accuracy, newcomer use, delegation, safety, top 10 changes). Waiting on Stacey: the run and its report. Then Claude turns the report into fixes for DELA's drafting.

Built and tested, not released yet: step 96b, the guided path for a new attorney (docs/briefs/step-96b-attorney-path.md): five screens, the firm's tools picked or pasted, one source for practice areas and states, the license asked in place, and a gig that goes live by itself once the license is verified. Migration 0177. Next: release it, then run check docs/tests/step-96b-attorney-path-chatgpt-prompt.md; then 96b-2 (DELA reads the tools' help pages), 96c (agencies), 96d (nudges). Before it:

code_version 6311e42, api function 174, migrations through 0182 (run 46287077290): step 96b-2 (DELA reads the help pages of the firm's tools; switch tool_reading at "staff") and step 96c (the guided path for a new agency owner), with the Help Center (step 99) kept. Testing, in order: check files 98, 96b, then 96b-2 (prepared after 96b ran), 96c (after the agency test account signs up). Next: 96d (nudges, reminder emails that name one thing). Before it:

code_version 9669621, api function 172, migrations through 0177 (run 46222502026): step 96b, the guided path for a new attorney, on for the Lawfecta Team and test accounts. Testing: docs/tests/step-96b-attorney-path-chatgpt-prompt.md. Next: 96b-2 (DELA reads the tools' help pages), then 96c (agencies). Before it:

code_version 1b52cbc, api function 171, migrations through 0176 (run 46216655412): step 98, notices that open the exact item when clicked anywhere, the To do page first in the admin area for LinkedIn, license and agency checks (a notice per new check, one email a day, a reminder after 2 working days), and the daily summary on or off in notices and by email. Testing: check file docs/tests/step-98-todo-chatgpt-prompt.md. Before it:

code_version 019788c, api function 170, migrations through 0175: step 96a, the guided path for a new freelancer, on for the Lawfecta Team and the test accounts (switch guided_onboarding at "staff"); check file 43 waits for the freelancer test account. Open after Stacey has looked at the pictures: turn the switch to everyone. Before it: step 97a, every plan shows the 5% that is charged. Next, in this order (plan approved 2026-11-28, docs/briefs/step-96-fast-onboarding.md; Stacey 2026-11-28: "Onboarding first"): 96b for attorneys with the firm's tools; 96b-2 DELA reads the tools' help pages; 96c for agencies; 96d nudges; then 97b custom plans with a lower fee. Testing: check files 40 to 42 (the onboarding as it is today, the "before" picture). Waiting on Stacey: the three test accounts created with her password; the eight decisions at the end of the step 96 brief (answered with the recommended choice unless she says otherwise).

code_version 1df945d, api function 167, migrations through 0171 (run 46097791105): step 94, DELA's own code store. Waiting on Stacey: the three widgets installed by hand. Then Claude: code.source to "storage" and a look at the pages. Next build, step 94b: release the server function without a public address (Supabase's command-line tool on Stacey's Mac, one login by her; pin its version), then the GitHub token in Supabase (secret GITHUB_CODE_TOKEN), one proven copy with it, and only then the repository private. After that: CLAUDE.md and RUNBOOK.md for one site, the security scan on the live branch.

code_version dc490e1, api function 165, migrations through 0170 (run 46093320888): steps 93b (the recovery section in the admin Guide; no restore run, Stacey 2026-11-27 will not pay for a test copy for now) and 93c (fixes from check 39, which passed). Needs work next, in this order: serve DELA's browser code and the function's code without a public repository (the repository must stay public until that is live; a private repository stops every release); CLAUDE.md and RUNBOOK.md rewritten for one site; the security scan on the live branch; widgets that never load main. Waiting on Stacey: who may decide a dispute, the test accounts' new password, the 3-member trial of the move.

code_version 0bafec4, api function 164, migrations through 0170 (run 45680701287): step 93, the fixes from the audit of 2026-11-25 (brief docs/briefs/step-93-audit-fixes.md). Testing: check file 39. Needs work next: one restore drill with its written steps (docs/RECOVERY.md), CLAUDE.md and RUNBOOK.md rewritten for one site, the security scan on the live branch, widgets that never load main, the audit's smaller list. Waiting on Stacey: who may decide a dispute (today reviewer, finance and support), the test accounts' new password, the 3-member trial of the move.

code_version a091d85, api function 163, migrations through 0169 (run 45670407939): step 90b, the move itself (Stacey: "Build 90b now", before the first real reading). On "Move members": three example documents to read and approve, one chosen for moved attorneys; "Try with 3 members first"; "Move everyone" after typing the count; pause and go on; failures with reasons; the file for the owner's own "set your password" email. The job move_create makes fifteen members a turn through the website's API with a throwaway password, asks for the email before every create, never asks for the welcome email, and keeps the pair of member numbers (move_links). An attorney's workspace and Library are made ahead of first login (dela_move_person) with the example as a draft (source_ref lawfecta_example). Differs from the plan: one example for all attorneys (the old site has no practice area on attorney accounts), and the example counts as one saved document. Nothing has run on Live: the old site's key is not set, no example is approved, no plan is mapped. Next: 91 (new site to old site for the Apple app), then 92. Not built: the path through the website's own import, which only matters if the password test shows it keeps passwords.

code_version d37b51b, api function 162, migrations through 0168 (run 45665876839): step 90a, the first part of moving the old website's members here (brief docs/briefs/step-90-member-move.md; the approved plan covers steps 90 to 92). The old site is www.lawfecta.com (2,596 members, 19 plans on 2026-11-25); the new one is www.lawfecta.co. 90a reads only: the admin page "Move members" (owner), the job move_read with the old site's own key (secret BD_OLD_API_KEY, setting bd_old.site_url), an allow-list of fields, the plan map with nothing pre-chosen, categories matched by name and place, and the preview with a file. Switch member_move is on for the Lawfecta Team. Check file 38. Next: 90b (the move, "try with 3 first", the pair of member numbers, the password list, an example document for every moved attorney), 91 (new site to old site for the Apple app), 92 (the end of the free period in 2027). Waiting on Stacey: the old site's API key in Supabase, the ten-minute password test, the plan map. Open: the plans address of the website API (/api/v2/subscription_types/get) is not proven on the real sites; if it fails, plan names are empty and DELA's own plans are offered.

code_version e522c3d, api function 161, migrations through 0167 (run 45654419631): step 89, from the reports of checks 36 and 37 (both passed in full, 2026-11-25). Fix: the first click on "Play" right after a video is added did nothing, because the text drew itself again when the click moved the focus onto the card; the same held for the small buttons on a picture or a video. Also: the line "Your changes ... are back" goes away once the typing is taken out again, and "Saved" beside the version adds ", not a version yet" while the typing differs from the saved version. Note: GitHub started no Tests run for the push of 5ff0c5d; the next push (e522c3d, the same code) ran and passed.

code_version 5451d28, api function 161, migrations through 0167 (run 45535604587): step 88, the full set of tools in the document editor (brief docs/briefs/step-88-editor-tools.md; Stacey 2026-11-24 with a picture of wysiwyghtml.com). 88a: a style list (Text, Heading, Small heading), underline, a numbered list, four alignments, Clear, Undo, Redo. 88b: tables, with "+ Row", "+ Column", "- Row", "- Column", "Remove table". 88c: a picture inside a text (caption optional, the tick required, migration 0167) and a video from YouTube, Vimeo or Loom that loads only after Play. All kept as marks in the plain text (lib/documents/marks.ts) and carried into Word, the web page, PDF and Markdown. Switch document_editor_tools is on for everyone on Live since 2026-11-24 (Stacey: "turn the editor tools on for everyone"). Check file 37 (docs/tests/editor-tools-chatgpt-prompt.md). Not seen by a person: any of it on Live; a picture inside a text (an agent cannot upload a file); the exports with the new looks. Open: the bar has three rows while the cursor is in a table and covers more of the lines above; text colour, indent and a source view were left out on purpose.

code_version 552e07f, api function 159, migrations through 0165 (run 45528310025): step 80c, the last release of the in-place editor (brief docs/briefs/step-80-playbook-editor.md, "Release 80c"). Found first: every playbook on Live is already in the current format. Built: a notice with "Move to the current format" on a playbook still in the older format (POST /documents/convert-now); restoring an older-format version moves its words to the current format instead of dropping the document back to the older page; "View" on a version reads as the document reads; decision points, escalations and related links are lines typed in place; the court rule under Timing opens on request. Check file 36 (docs/tests/playbook-page-lines-chatgpt-prompt.md). Not seen on Live: the move button (no older-format playbook exists there). Open: the court rule on a step stays behind "Details"; document_editor_v2 is on for everyone on Live since 2026-11-24 (Stacey: "turn the new editor on for everyone").

code_version f5791d9, api function 158, migrations through 0165 (run 45524123539): step 87, from the second run of check 32 (2026-11-24, all steps passed but step 7). After "Add" in the link bar the linked words stayed chosen, so the next key replaced them; the cursor now goes to the end of them. The bar sits over the right end of the line above the text, and its link button is named "Link the chosen words". Check 33 passed in full on its second run. Not reproduced: Community showing Events for a moment when Blog is clicked while the page is still loading.

code_version a5ed2a0, api function 158, migrations through 0165 (run 45518844748): step 86, from the reports of checks 32 to 35 (2026-11-24). A Library card's title opens the document. The Pipeline's stage table says who records each stage. An event's note says where its link goes and what the calendar button saves. No product fault was found by the four checks: 32 pointed at a Workflow (no "Purpose" heading), 33 did not allow for hired freelancers showing their full name or for no hourly service, 34 and 35 passed. Checks 31 and 32 now use the draft SOP "Send the welcome packet 2". Open: Stacey reruns 32 and 33.

code_version da7c3e9, api function 158, migrations through 0165 (run 45500168947): step 85. Blog cards and articles show the article's picture above the heading (Stacey 2026-11-24: "blog need images above headings"); an event's button link is read from the website field post_url (the test event, website post 69, showed that post_org_url is not the one). Live copy after the release: 5 of 5 articles have a picture, the test event has its link. Open: starter topics for the four Community boards are drafted and wait for Stacey to say who posts them.

code_version faf1940, api function 157, migrations through 0164 (run 45491521185): step 84, Events as the first tab of Community for attorneys, freelancers and agencies (the website's Event post type, soonest first, the website's own event categories, cards or list, an event page with its link, a calendar file and the organizer's profile; check file 35). Open: the website has no events yet, and the Event post type still has the placeholder categories; an event's own link comes from the website field post_org_url, and it is not known yet whether members can fill that field on the website's event form.

code_version 1c812ec, api function 156, migrations through 0163 (run 45452421974): step 82a (the Lawfecta Team connector at /mcp/admin for the owner and the team role "growth"; the attorney pipeline by website member number with stages, the stalled list, the proposal check and counts; the admin page "Pipeline"; switch mcp_admin on "Lawfecta Team only"; check file 34) and step 82b (a playbook prepared for a pipeline attorney from their public website, waiting until they claim; switch pipeline_prefill OFF until the lawyer's review) and step 82c (claim listings from a reviewed sheet: the connector checks rows into a draft batch, an owner clicks "Create these listings" on the Pipeline page, a job creates them on the website's claim plans with no welcome email; switch claim_listings OFF until Stacey's website steps and the lawyer's review). Step 82 is built. Next: whatever the checks and the pilot turn up; older-format playbooks in the new editor (80c). Waiting on Stacey before claim_listings is turned on: the plan "Agency Claim Listing" and its number in the setting claim.plan_ids, "Listing Searchable" off on the three claim plans, the permission to create and change members on DELA's website API key, and the placeholder email domain (setting claim.placeholder_domain). Open: the five stalled rules are proposed numbers (setting pipeline.stalled); the practice area to playbook list is Claude's first version (setting pipeline.practice_playbooks); a listing's email is not passed to the connector.

code_version f787d66, api function 155, migrations through 0160 (run 45313331353): step 80b (bold, italic, bullets and links in the document editor, carried into the exports; check file 32) and step 83 (the master pages: Services and Promotions under Talent for attorneys, the Blog as the first view of Community; switch master_pages on the Access list; check file 33). Next: step 82, the admin connector for the attorney pipeline, in two releases (plan approved 2026-11-24: /Users/mini.boss/.claude/plans/dreamy-dreaming-river.md). Open from 83: the Blog's topics are the website's placeholders until Stacey renames them in the post type "Community Article"; the Home card "Recent activity" still keeps its own small copy of the posts; Talent search and Bookmarks keep their own category lists.

code_version ad70ce6, api function 154, migrations through 0159 (run 45304065919): step 80a (the in-place document editor, switch document_editor_v2 on the Access list) and step 81 (the shorter menu). Next: 80b formatting (bold, italic, bullets, links, into the exports), then 80c. Open from 80a: decision points, links and court rule fields are still boxes inside the page; the workflow strip sits under the document.

code_version 836599e, api function 153, migrations through 0158 (run 45295137550): step 79, the two buttons beside Talk and screenshots into the playbook draft. Next: step 80, the what-you-see-is-what-you-get playbook editor (plan approved 2026-11-24: looks finished and click to edit, playbook first with a side panel, step details as tags, bold, italic, bullets and links; switch document_editor_v2; releases 80a page and editor, 80b formatting, 80c old playbooks).

code_version ef09de8, api function 152, migrations through 0157 (run 45290097285): step 78, the Ask DELA conversation to the second mockup, with answers tied to real playbook steps and the source picker. To watch: the real AI writing TASK lines (78-1); a chat stays limited to three playbooks (setting ai.chat_context_documents).

code_version fed5ac2 (browser only, run 45284050887): step 77, the Ask DELA first screen rebuilt to Stacey's mockup of 2026-11-23. Waiting on her look and on her answers about the top notice text, the actions-left line and the back office sentence.

code_version 169af60, api function 151, migrations through 0156 (run 45269705733): step 76, a firm connects its Scribe account with a key and picks a guide from a list (switch scribe_connect, Access list). Needs a real Scribe key to be proven: plan, screenshot addresses (pilot checks 76-1 to 76-3). Found on the way and softened, not solved: an editor invited to another firm's Library keeps screenshots in their own firm, so that Library takes their imported steps without screenshots (file import and Scribe connection alike); the page now says so in place of failing.

code_version 4e1fd33 (browser only, run 45249427307). Open question for Stacey: whether she wants a direct connection to a Scribe account (today DELA reads a guide exported from Scribe as a file).

## Earlier (2026-11-23, night): the review of steps 74 and 75 is done and its main faults are fixed
code_version 5c1b91f (browser only, run 45232081694). docs/reviews/step-74-75-review-2026-11-23.md. Open from it: the name and budget of a handoff of several tasks (server), the wording and mockup differences (sections E and F), the table and wide-screen layout (D4, D5), and the sensitive data check when client_details_allowed is off (section H).

## Earlier (2026-11-23, later): the old places open the new Ask DELA pages
code_version 0e69622 (browser only, run 45225010275). See STATUS.md, step 75, "Routing". Next: Stacey's look and checks 25 to 29, then the switch for everyone on her word.

## Earlier (2026-11-23): step 75d is on the site; all ten mockup screens exist
code_version 9b3b390 (browser only, run 45208765203). "Playbook Changes & Version Approval" and "Decisions, Blockers & Work Progress" are pages of the Ask DELA workspace. Check files 26 to 29, not run.
Next, after Stacey has looked and the checks are run: fix what they find; make the old places open the new pages so there is one way to do each thing; turn dela_workspace_v2 on for everyone on her word. Not tested by a person: "Apply to draft" on the changes page (no proposed change waits on the test site; it uses the same command as "Accept" in the Library, which is tested).

## Earlier (2026-11-21, night): step 75a, 75b and 75c are on the site for the Access list
code_version 203b1ff, api 150, migrations through 0155 (run 44865765454). Eight of the ten mockup screens are pages of the Ask DELA workspace (switch dela_workspace_v2, "Access list"): the chat, My Playbooks, Delegation Opportunities, Partial Delegation & Dependencies, DELA Instructions & Firm Context, Create a Gig from DELA, Invitation & Sharing Review, Recipient Review & Acceptance. Check files 26, 27, 28, not run.
Next: 75d, "Playbook Changes & Version Approval" (screen 7) and "Decisions, Blockers & Work Progress" (screen 10). Then the old places (the card on a document, the panel in the Library, "Post a New Gig" in Projects) open the new pages, and the switch goes to everyone on Stacey's word.

## Newest (2026-11-21, later): step 74 is on the site, and step 75 (the ten mockups) has its plan and first release built
Step 74: code_version 20e278f, api 150, migrations through 0154 (run 44854092834). Tags and a private note on bookmarked freelancers, filters by tag and the three category levels, the profile header in blue. Check file 25, not run.
Step 75: Stacey asked for DELA to match the ten workflow mockups end to end. Plan in docs/briefs/step-75-ask-dela-workspace-mockups.md: one Ask DELA workspace, ten pages on one skeleton, four releases. 75a (screens 1, 2 and 5) is built behind the switch dela_workspace_v2. Then 75b (screens 3, 4), 75c (6, 8, 9), 75d (7, 10).

## Newest (2026-11-21): step 73, team work with no gig, is on the site
code_version d216f17, api 149, migrations through 0153 (run 44830167164). With it, every item of the Lapt evaluation is built except changing the scope after signing. To test on the site, a second person is needed on the test attorney's Library team: waiting for Stacey's yes to prepare it, then check 24. Seven check files are with Stacey: 15, 18, 19, 20, 21, 22, 23.

## Newest (2026-11-21, early): step 72, where each step comes from, is on the site
code_version 100fb3d, api 148 (run 44827284366). To test: ChatGPT check 23 (one login, saves nothing). Seven check files are with Stacey: 15, 18, 19, 20, 21, 22, 23. Nothing more from the Lapt evaluation can be built without her word. Waiting for it: scope changes after signing, staff work with no gig, the website's public listing, how new freelancers sign up, the address for "Write an article", a link to the website's member record. Next without her: act on the check reports as they come.

## Newest (2026-11-20, after midnight): step 71 is on the site
code_version d9b4754, api 147, migrations through 0152 (run 44823822152). Prerequisites in a partial handoff, the separate status facts on the workflow card, Stop and the kept message in Ask DELA. To test: ChatGPT check 22, after Stacey sets "Handoff kit" to "Access list". Also with Stacey: checks 15, 18, 19, 20, 21. Next from the Lapt evaluation: source labels on instructions. Waiting for Stacey's word: scope changes after signing, staff work with no gig, the website's public listing, how new freelancers sign up, the address for "Write an article", a link to the website's member record.

## Newest (2026-11-20, late night): step 70, categories on documents and gigs, is on the site
code_version 989e75a, api 145, migrations through 0151 (run 44813666975). To test: ChatGPT check 21 (one login). Checks 15 and 17 to 20 are also with Stacey. Next, from the Lapt evaluation: prerequisites when only part of a playbook is handed over, the separate status line, "Stop" and the kept message in the chat; then source labels. Waiting for Stacey's word: scope changes after signing, staff work with no gig, the website's public listing (full names and old contact fields), how new freelancers sign up on the website, the address for "Write an article".

## Newest (2026-11-20, night): step 69, community, is on the site
code_version 310e946, api 144, migrations through 0150 (run 44810853041). Discussions inside DELA by audience, Articles on the profile, Recent activity on Home. To test: ChatGPT check 20, after Stacey's BD connector prompt creates one test article. Open with Stacey: the website address for "Write an article"; whether Free freelancers may write articles (a website plan setting); whether the public article pages stay public. Next: categories on gigs and documents; then the Lapt gaps (prerequisites in a partial handoff, separate status facts, Stop and the kept message).

## Newest (2026-11-20, evening): step 68, free until hired, is on the site
code_version 6d3c502, api 143, migrations through 0149 (run 44807441329). The rule is on: Freelancer Plus is the least plan needed to sign. To test: ChatGPT check 19. Waiting for Stacey: the seven questions of the community brief (step 69), first of all whether discussions live inside DELA or on the website's public pages; and how new freelancers sign up on the website (Free or a trial). Then: step 69, then categories on gigs and documents.

## Newest (2026-11-20, later): steps 65 to 67 are on the site
code_version 4201abe, api 142, migrations through 0148 (run 44802231594). Site code in the admin area (65), last names hidden until hired (66), contact details removed from freelancer profiles (67). To test: ChatGPT check 18. Waiting for Stacey's answers: free until hired (step 68 brief) and community articles, activity feed and discussions (step 69 brief). After that, in order: those two, then categories on gigs and documents.

## Newest (2026-11-20): steps 61 to 64 are on the site
code_version 268968a, api 141, migrations through 0145 (run 44793726503). The author approves (61), the Members page inside DELA (62), the ChatGPT or Claude question with the steps to add a key (63), the whole back office in DELA's instructions and wording (64). To test: ChatGPT check 17. Next, in order: categories on gigs and documents with matching by category (the rest of step 64); prerequisites in a partial handoff, separate status facts, "Stop" and the kept message; source labels; then scope changes after signing and staff work with no gig, which wait for Stacey.

## Newest (2026-11-18): step 40, Projects after the implementation brief, is on the site
code_version 6383c01, api 136, migrations through 0137 (2026-11-19, run 44575197825). Acceleration mode (Stacey 2026-11-19): Claude answers its own brief questions, builds and releases, then reports the questions and answers. Released in it, all behind ask_dela_workspace (on "Access list") or always on: step 46 DELA instructions (firm guidance proposed, approved by the Library administrator, followed in Ask DELA; personal preferences; docs/briefs/step-46-dela-instructions.md), step 47 a suggested edit shown now and proposed side by side (docs/briefs/step-47-change-review.md), step 48 the sharing list on the invitation page (docs/briefs/step-48-sharing-review.md), and the fixes from ChatGPT check 12 (10 PASS, 2 FAIL that were the check file's mistake: the test freelancer owns an agency). ChatGPT check 13 passed 11 of 11 on 2026-11-19 (docs/tests/reports/2026-11-19-chatgpt-check-13-instructions-review-sharing.md); its two wording notes were fixed and released the same day as code_version 3880a70, api 137 (run 44588796538): DELA words a document change as a suggestion, and the comparison column reads "Now, in this document". After it, the same day, two requests from Stacey, both live as code_version cdb5fec (run 44619092149): Home stacks each column of cards on its own, and step 49, "View my live profile" with the text parts edited in place (docs/briefs/step-49-live-profile.md). Needs testing: ChatGPT check 14 (docs/tests/live-profile-home-columns-chatgpt-prompt.md). Stacey asked for the picture, services, skills and software in place too; live the same day as code_version 4648ebc (run 44623782880). Still on the form only: ready-made pictures, categories, practice areas, availability, hours and time zone. Then step 50, also live the same day (code_version 59a4001, api 138, migration 0138, run 44631311040): a formatting bar, a live preview, pictures in the text and "Write with DELA" in the editor of the summary, experience and education (docs/briefs/step-50-profile-formatting.md). Stacey asked for the true WYSIWYG box: step 51, live. Then two sets of mockups from her the same day: step 52, the Profile page in tabs and sections, and step 53, the public profile; both live as code_version 2f2df8f (run 44643762512). Needs testing: ChatGPT check 14 (rewritten for all of it). Then the goal Stacey set for the pilot (documents a newcomer can work from, and assigning only a part): steps 55 to 59, the handoff kit, live behind the switch handoff_kit (off) as code_version db9bffd, api 139, migrations 0139 to 0141 (run 44674196213). Needs testing: ChatGPT check 15 (docs/tests/handoff-kit-chatgpt-prompt.md) after she turns the switch on, and a human test Claude recommends before inviting anyone: three real processes written by DELA and tried by someone who never worked with that firm. Follow-ups left open in the briefs: whether a document must be "Ready for someone new" before it can become a gig, whether an unsupplied need blocks the work, notices to the other side when a need is marked or a note arrives, and the MCP gig draft path, which does not use chosen steps. Open for Stacey: her written profile page brief (not readable from the Codex folder; the build follows the mockups), links in profile text (left out on purpose), "Verified member" on search cards against "LinkedIn check completed" on the profile, the count behind "Would hire again", folding category ratings and paging reviews, icons in "At a glance", the formatting bar on the Profile form's own boxes, and the agency profile. Left from that report, not changed: the client information notice repeats, the document's tab row scrolls sideways on a narrow window, and the QA gig's proposals close after its deadline (test data). Stacey reviews Claude's answers in the three briefs. Open question for her from step 48: an invited freelancer can open the gig's steps from the document and the gig's files before any proposal; the page now says so. Stacey decided 2026-11-19: keep as it is. Left from the handoff: inputs with a supplier and a state and the recipient preview (mockups 4 and 9), the decision queue (mockup 10), "Why this task?" (mockup 3), source labels, internal staff assignments. Note for whoever watches test runs: several watchers at once used up GitHub's hourly API limit; watch one run at a time and poll slowly.
Before it: code_version 60485e0 (2026-11-19, run 44567355429, browser only): the admin's "Lawfecta Team only" screen has "Sign out" and "Open DELA" for someone signed in with another account, and "Log in" for someone not signed in. The website footer is hidden on /dela-admin (the page's own "Hide Footer" setting, turned on through the BD connector at Stacey's request). Check files are whole-file prompts from now on (CLAUDE.md, docs/tests/AGENT-RULES.md). A security scan of the public website was reviewed the same day: the "high" finding is the public HockeyStack analytics key in the site-wide head, which loads on /dela, /dela-admin and /login as "latest"; lawfecta.co has no SPF or DMARC record (Stacey adds them at Namecheap); the missing headers and old jQuery and Bootstrap are Brilliant Directories' platform. Waiting on Stacey: whether HockeyStack stays.
Before it: code_version 490b470, api 135, migrations through 0136 (2026-11-19). Step 45a, live (api 134, run 44559236561): three foundation fixes from the gap map: no DELA action charged for an AI answer DELA cannot use, the right to create checked before the AI runs, the file check never cleared by an unreadable AI answer. The fourth suspect (dela_pb_file_texts) was read again and is right as it is. Step 45, live behind the switch ask_dela_workspace, which is OFF (run 44562639072: 443 server tests, 46 Library and Ask DELA browser checks): "What DELA is using" with up to 3 chosen Library documents and the firm profile, read again with the member's rights at every message; one next question with choices read in code; "Create a draft from this chat" with the draft linked to the chat; suggested next actions. Needs testing: Stacey turns the switch to "Access list" (admin, Switches, "Ask DELA workspace"), then ChatGPT check 12 (docs/tests/ask-dela-workspace-chatgpt-prompt.md). Not built from the handoff yet, each its own step with a brief: firm rules for the AI, inputs and blockers on a handoff, the recipient preview, change review side by side, the sharing review before an invitation, the decision queue, source labels, internal staff assignments. Still open from the gap map's section 6: a repeated request runs the model again (defect 2).
Earlier the same day, no code: Stacey's "DELA: Product, UX, AI and Engineering Handoff" and its ten mockups were reviewed. The gap map is docs/handoff/dela-build-handoff/GAP-MAP.md (her files are in its source folder) and the Phase 1 brief is docs/briefs/step-45-ask-dela-chat-first-workspace.md. Stacey answered the ten questions the same day (in the brief): burgundy, "document" and the administrator as approver all stay; internal staff work and direct invitation come later; Ask DELA is one page with panels. Next: step 45a, the four foundation fixes (billing on an unreadable AI answer, the right to create checked before the AI runs, the file check failing open, the file-text org check), each with a test; then step 45. The gap map's section 6 lists six defects in the AI code to confirm and fix with tests as their own step.
Newest release: code_version fc0ed16, api 133 (2026-11-18, run 44468507696): Library messages say "Suggested edits" (the tab's name) in the page and in the connector's answers; "Accept" on a suggestion that removes an attorney decision shows to the administrator only.
Before it: code_version ea4cecf (2026-11-18, run 44467192785), api 132, migrations through 0135: fixes from the handoff readers. Meeting "Cancel" works (it read a value that was not defined), rows that are buttons open with Enter or Space, the footer usage link opens Subscription "Usage & Limits", "Signed" says who pays, the next action card names a paused or canceled engagement and an open dispute, and switching workspaces from the wrong-side page lands on the page asked for. Checked and left as they are: DELA's draft takes "State" and "Practice area" from the document's jurisdiction and practice area, by design; agreement status "sent" is never set. Still open from the handoff's section 7: Library comments and suggestions wording, the "Ready for review" step while a recording saves, "Use suggestion" and "Edit" doing the same thing, profile "Send message" and "Book a call" for an agency that hires, the standing arrangement list preselecting its first freelancer, one name for the attorney's fee, and one confirmation pattern in place of browser pop-ups.
Before it: code_version 85e24eb, api 132, migrations through 0135 (2026-11-18). Step 43: "Agreement and work" starts with the next action, a review step before any payment (saved card by brand and last four digits, read from Stripe), an on-page confirmation before accepting a milestone, milestone progress with payment, delivery and acceptance apart, the agreement summary, "What happens next?", "How milestone payments work" and folded sections (docs/briefs/step-43-agreement-work-payment.md; run 44462185150, 79 engagement checks). Step 44: step 1 of "Post a New Gig" is one form with three headings, no side panels, the estimate under the budget, Monthly showing only what applies, and the DELA actions a draft uses from the server (docs/briefs/step-44-new-gig-step-1.md; run 44464104206, 35 new gig checks). Needs testing: ChatGPT check 11 (docs/tests/agreement-work-new-gig-chatgpt-prompt.md); it replaces steps 13 to 16 of check 10, whose words for step 1 are out of date. Also written the same day: the UX/UI overhaul handoff, docs/handoff/ux-overhaul (start with 00-START-HERE.md); seven things in its section 9 wait for Stacey. Possible defects its readers found are listed in its section 7 and are not fixed yet; first is "Cancel" on a meeting card (meetingCard reads r.rules, which is not defined there).
Before it: code_version fc8a34f (step 42 third round, Stacey's note on the Overview: Upcoming milestones moved out of the right column into its own full-width row, Needs your attention and Quick actions end at the same line; run 44458149462, 66 Projects checks). Before it ad70c4b (step 42, with a second round the same day after the recheck: tab filters reset, panel not a keyboard stop). Before it 9f1546c (step 42 fixed the three fails of ChatGPT check 10 and reordered the Overview on Stacey's word: Your gigs first, tables at full width, About projects removed), api 130, migrations through 0134. Needs testing: ChatGPT check 10 again (docs/tests/projects-workspace-chatgpt-prompt.md), regenerated for step 42. Needs work: the open gigs count on the Post a New Gig page (says 1 of 10 with 4 open). Waiting on Stacey, not blocking: the three questions in docs/briefs/step-40-projects-brief.md (days for "Due soon", a status filter on Engagements, naming open jobs before ending an arrangement).

## Earlier (2026-11-18): step 39, one help tip for the whole site, is on the site
code_version 755462f, api 130, migrations through 0134. Needs testing: ChatGPT check 10 (docs/tests/projects-workspace-chatgpt-prompt.md), which now also checks the tip in step 2. Waiting on Stacey, not blocking: the two questions in docs/briefs/step-39-help-tips.md.

## Earlier (2026-11-17): steps 37 and 38, the Projects workspace and posting a gig in three steps, are on the site
code_version 6dee56e, api 130, migrations through 0134. Needs testing: ChatGPT check 10 (docs/tests/projects-workspace-chatgpt-prompt.md), one login, the test attorney. Checks 9 (Home) and 4 (Inbox) came back and their notes are fixed and live. Waiting on Stacey, none of it blocking: the four questions in docs/briefs/step-37-projects-workspace.md and the four in docs/briefs/step-38-new-gig.md (the main ones: may attorneys choose the proposal deadline, and should step 1 of a new gig be saved on the server). Possible next builds if she wants them: the freelancer's Work page in the same four-tab style; agency proposals counted apart from the owner's own; one search box for the whole site.

## Earlier (2026-11-17): step 36, Home after the UX and accessibility review, is on the site
code_version ce53e6a, api 130, migrations through 0133. All 18 changes of the review are built (docs/briefs/step-36-home-ux-accessibility.md). Needs testing: ChatGPT check 9 (docs/tests/home-review-fixes-chatgpt-prompt.md), which replaces checks 6, 7 and 8; check 4 (Inbox) is still out. Waiting on Stacey: the four questions in the brief (Overdue for delivered work, a visual on Earnings and Spend, separating agency proposals, how long "Dismiss" lasts). Possible next build if she wants it: agency proposals and gigs counted apart from the owner's own.

## Earlier (2026-11-17): agencies have no manager role
code_version 17919e7, migrations through 0132. Decided by Stacey ("Yes, remove it"). Nothing waits on her for this. ChatGPT check 7 already expects no role list.

## Newest (2026-11-17): step 35, the agency Home, is on the site
code_version cc453f0, api 129, migrations through 0131. Needs testing: ChatGPT check 7 (docs/tests/agency-home-chatgpt-prompt.md) with the test freelancer, who owns the one agency on the site; checks 6 (Home by role) and 4 (Inbox) are still out. Not tested by a person: a team member's view and the "Ask to set hours" button (the test agency has no team member).

## Newest (2026-11-17): step 34, Home widgets by role, is on the site for attorneys and freelancers
code_version 1e6de60, api 128, migrations through 0130. Needs testing: ChatGPT check 6 (rewritten, docs/tests/home-dashboard-chatgpt-prompt.md) and Stacey's own look; check 4 (Inbox) is still out. Waiting on Stacey: the four questions for the agency Home and any of the six decisions in docs/briefs/step-34-role-dashboards.md. Next work once she answers: the agency Home (needs a rule for who sees agency money, and whether DELA starts recording team members' weekly hours). Not built on purpose: anything that would show numbers DELA does not record.

## Newest (2026-11-17): step 33, the Home each member arranges, is on the site
code_version bbe9e47, api 127, migrations through 0129. Needs testing: ChatGPT check 6 (docs/tests/home-dashboard-chatgpt-prompt.md) and Stacey's own look at Home; ChatGPT check 4 (Inbox) is still out. Waiting on Stacey: any of the ten decisions in docs/briefs/step-33-home-dashboard.md she wants changed. Not built: choosing a card's width, counting how often widgets are used.

## AI review 0.10.0 (GitHub issue 11): checked again 2026-11-17
Every code fix from that review is in. Four of its missing tests were added on 2026-11-17 (tests only, nothing on the site changed): a freelancer's sign-in queues one trial check a day and an attorney's queues none; the engagements list says "review" and "pay" to the attorney only; the monthly date test now requires signed dates; a schedule in business days is not repeated in calendar days. Added later the same day: the queued sign-in check itself, run by the worker in Dry run (lists only) and in Live (plan changed once), in trial_test.ts. Not to be written: a test of the one-time monthly date correction (it was a one-off block in migration 0061 that already ran and cannot run again; the rule it applied, dela_monthly_dates, is tested). Still open from that review: a test of the Inbox hint with the sensitive data switch on and off (waits until Stacey's Inbox check 4 is back).

## Planned for 2027, not built: direct links open the right workspace
Stacey 2026-12-09: "add to 2027 roadmap for us to test and build". For a person with both workspaces, a direct link to an attorney page opens the freelancer workspace when "Freelancer" was chosen last. No review and no build before 2027. The entry is in docs/ROADMAP.md.

## Planned for 2027, not built: "Save draft" on step 1 of Post a New Gig
Stacey 2026-11-18 (step 44, question 1): "Add for 2027 build". Today nothing is stored before DELA writes the draft, and the page says so. Real saving needs a stored record of an unfinished step 1 (document, type, budget, deadline, details) that survives closing the browser, a way to reopen it from Projects, and deleting it.

## Planned for 2027, not built: sharing logins through password.link
Evaluation and plan approved by Stacey 2026-11-13: docs/briefs/2027-login-handoff-password-link.md. Five questions in it wait for her answers before any build. No code, no setting.

## Newest (2026-11-13): ChatGPT checks 1 to 3 done, three small changes on the site
code_version f2b953b, api 120, migrations through 0123. Waiting on Stacey: one look at the website page /account/favorite-members after bookmarking in DELA; the two-person call is parked. See STATUS.md.

## Newest (2026-11-13): Meetings in the menu, quick-view page, 10-minute join, grey bands, step 28 are on the site
code_version a801cb7, api 120, migrations through 0122. Waiting on Stacey: ChatGPT checks 1 (by Nov 19), 2 and 3 (by Nov 16); the two-person call is parked. See STATUS.md.

## Newest (2026-11-13): meetings moved to VideoSDK (step 25, part 1)
Decision changed by Stacey 2026-11-13: meetings run on VideoSDK, not Vectera ("Meetings stay on Vectera" below is replaced). Part 1 is on the site and the first real room was made. Needs testing: Stacey joins the test meeting from two browser windows. Waiting on Stacey: the five questions for part 2 in docs/briefs/step-25-videosdk-meetings.md, limiting the VideoSDK key to the website, and adding credit before members book.

## Newest (2026-11-13): step 23 is on the site
"Book a call" before a gig is released (STATUS.md, top section). Needs work: bring the Talent journey ChatGPT prompt in line (one more button on the profile, a changed sentence in the conversation, a booking step). Waiting on Stacey: the five questions in docs/briefs/step-23-intro-calls.md and a first real booking on the site.

## Newest (2026-11-13): steps 21 and 22 are on the site
The firm logo with the client card for freelancers (step 21) and the Talent and profile revision to mockup 02 (step 22) are released (STATUS.md, top section). Needs work: rewrite the Talent journey ChatGPT prompt for the new labels; "Book a call" before a gig. Waiting on Stacey: the questions in docs/briefs/step-21-firm-logo-client-face.md and docs/briefs/step-22-talent-mockup-02.md, and her look at Talent, a profile and "Firm details".

## Newest (2026-11-13): step 20 is on the site, with five sample freelancers
Talent "Load more" (10 at a time) and the match-ready progress card are released (STATUS.md, top section). Fifteen sample freelancers are listed in Talent for testing (five website members and ten DELA-only); remove them before real members arrive (tools/demo_freelancers_remove.sql). Needs testing: Stacey's two ChatGPT checks in docs/tests/RUN-NEXT.md and her own look at Talent. Waiting on Stacey: the decisions in docs/briefs/step-20-match-ready.md (should categories or a photo be required, the 14-day availability window).

## Newest (2026-11-13): steps 18 and 19 are on the site
The Talent redesign (step 18, all four parts with bookmarks and avatars) and the Subscription redesign (step 19) are released (STATUS.md, top sections). Needs testing: Stacey's two ChatGPT checks in docs/tests/RUN-NEXT.md. Waiting on Stacey: the decisions listed in docs/briefs/step-18-talent-marketplace.md and docs/briefs/step-19-subscription-redesign.md, the test jobs that ask for payment, PHP on her Mac. Not built: "Book a call" before a gig.

## Newest (2026-11-13): step 17 is on the site
Talent search by the website's categories and the category picker on the freelancer Profile page are released (STATUS.md, top section). Needs testing: Stacey's look at Talent and Profile, then one ChatGPT check for both workspaces; the second Subscription run. Waiting on Stacey: the three step 17 questions in docs/briefs/step-17-talent-categories.md, the test jobs that ask for payment, PHP on her Mac.

## Next work (2026-11-10): the launch review fixes
The MVP is on the test site. Before launch, make the 24 fixes from the launch review, in the order given in docs/HANDOFF.md (money safety, disputes, the guide, the Pro trial check, the first push to Live). Then the AI review workflow, the release record, and one ChatGPT money test once Stripe's test keys are in.

## Decisions for this plan (Stacey 2026-11-04)
- Beta users wait for hiring. Nobody outside the test accounts uses DELA until matching, gigs, proposals, meetings and payments (Steps 4 to 6) are built and tested. Everything stays on the Lawfecta site (www.lawfecta.co, live, with real members) until then.
- Meetings stay on Vectera. Branded rooms and join links run on Vectera. Automatic transcripts and off-platform monitoring are built around what Vectera allows (see Step 5).

## 1. Where things stand

Everything below is on the test site, for the access list only. Live (lawfecta.com) is not set up and is unchanged.

| Step | What it is | Built | Claude's tests | Stacey's ChatGPT test |
|---|---|---|---|---|
| 0 | Setup and decisions | Done. Email goes through Brevo; Vectera checked | n/a | n/a |
| 1 | Foundation: BD sign in, access list, roles, plans and limits, admin, audit, notices | Done | Passing | Done |
| 1b | Release Control: push to Live, codes, watch, go back | Done | Passing | Done; the real push waits for Live |
| 1c | Safety kit: rule checker, AI review, monthly health report | Done | Passing | GitHub settings still to turn on |
| 2a | Bring your own AI key (BYOK: OpenAI or Claude), talking to the AI, Files | Done | Passing, real AI checked | Passed (2026-11-05, short screens test 34 of 36); your Talk recheck to do |
| 2 | Playbook library, versions, comments, exports, Import from Scribe | Done | Passing, real AI checked | Passed (2026-11-05) with 7 fixes; a short recheck to do |
| 2r | Process Recorder beta | Done (no Chrome extension) | Passing | Not run yet |
| 2b | DELA in ChatGPT and Claude (connector) | Done | Passing, checked on the real site | Passed (2026-11-05), in your Claude and ChatGPT |
| 3 | Profiles and verification, tech tools, the AI reads the member's own profile | Done | Passing, BD listing read and write checked | Passed (2026-11-05), with 8 fixes from your testing |
| 4 | Tech catalog, Flex Gigs, matching, proposals, Talent, Work, off-platform checks, what DELA learned | Done | Passing (api and browser, both sides and misuse) | Not run yet: docs/tests/step-4-chatgpt-prompt.md |
| 5 | Messages, booking and meetings (Vectera rooms wait for Vectera's API access) | Done | Passing (api and browser, both sides and misuse) | Not run yet: docs/tests/step-5-chatgpt-prompt.md |
| 6 | Agreements, e-signature, milestone payments (Stripe test mode), DELA's milestone check, payouts, refunds, disputes, chargebacks | Done | Passing (api and browser with a Stripe stand-in, both sides and misuse) | Waiting for the Stripe setup (docs/STRIPE_SETUP.md), then docs/tests/step-6-chatgpt-prompt.md |
| 7 | Reviews after completed work and from past clients, the trusted talent bench (personal and firm) with bench conversations and suggestions, member webhooks | Done | Passing (api and browser, both sides and misuse) | Not run yet: docs/tests/step-7-chatgpt-prompt.md (after the Step 6 test) |
| 2d | The document standard: Policy, Workflow, SOP and Playbook, the self-check and block, RACI, KPIs, IDs, the change log, review reminders, conversion of older playbooks | Done | Passing (api and browser, misuse included); conversion checked with the real AI | Not run yet: docs/tests/step-2d-documents-chatgpt-prompt.md |
| 2e | Images in documents: screenshots on steps and sections, the text reader and blur, captions, the client-data check, exports, gigs and review | Done | Passing (api and browser, misuse included) | Not run yet: docs/tests/step-2e-images-chatgpt-prompt.md |

### Bring your own AI key (BYOK), built in Step 2a
- Members on every plan, on both sides, can add their own OpenAI or Claude key in AI settings: https://www.lawfecta.co/dela?tab=ai
- A firm owner on the Business plan can add one key for the whole firm. A person's own key is used first.
- DELA tests the key before saving it, then stores it locked. Nobody, including the Lawfecta Team, can read it. Only the last 4 characters show.
- The member's key runs Ask DELA, playbooks, Import from Scribe, the Process Recorder, DELA in ChatGPT and Claude, and profile drafts.
- DELA never moves to Lawfecta's AI on its own. If the member's key fails, DELA says why, and the member can click "Use Lawfecta credits this time".
- Claude keys cannot turn speech into text, so talking and the recorder use Lawfecta's speech to text, from the member's included credits.
- The admin area shows each key's status, never the key. Members get a reminder when their key stops working.
- Tested: Claude's tests pass with stand-ins for OpenAI and Claude, and Lawfecta's own key works on the real test site. A real member key is not tested yet. That is part C of the short screens test, with your own OpenAI key: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2-short-chatgpt-prompt.md
- Setting to confirm: BYOK is on every plan today (your Step 2a answer).

### Import from Scribe, built in Step 2
- Separate from the Process Recorder. Both end on the same review screen and the same "Build my playbook" button.
- How a member brings a Scribe guide:
  1. In Scribe, they export the guide as HTML or Markdown. Scribe's paid plans appear to be needed for these exports; this is still to confirm.
  2. In DELA they open Library: https://www.lawfecta.co/dela?tab=library
  3. They click "Import from Scribe", tick the no-client-information box, and choose the file.
- What DELA takes from the file:
  - DELA reads the file in the browser, and nothing in it runs. It takes the title, each step and each screenshot.
  - Screenshots inside the file go to DELA's private storage. Screenshots linked from Scribe's own addresses are fetched by DELA's server. Any other address is skipped.
- What the member checks: on the review screen they fix wording, add notes on why, blur parts of screenshots (the blur is permanent), and untick screenshots.
- What the AI does: it reads the steps, the notes and the member's own profile, but not the pictures. It writes the full playbook, merges small clicks into real steps, keeps each screenshot with its step, and asks up to 5 questions about what Scribe cannot show.
- Where it ends up: the playbook joins the firm library, marked "Built from a Scribe guide".
- How we get Scribe's data: only from the member's export file. Scribe has no public API for reading guides (its only API is an Enterprise search API).
- Not yet tested with a real Scribe export.
- Proposed add-on "2s" (brief: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-2s-scribe-import-plus.md):
  - Word and PDF exports
  - several guides at once
  - a Scribe share link, if Scribe allows it
  - an optional setting that lets the AI see the screenshots

Tests today: 8 database test files, 84 API tests, 15 script tests and 198 browser checks. GitHub Tests: https://github.com/SliceOfThanks/lawfecta/actions

## 2a. Running now: two tests at the same time (2026-11-05)
- **Track A, ChatGPT:** the document standard, then images. https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2d-documents-chatgpt-prompt.md then https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2e-images-chatgpt-prompt.md
- **Track B, Claude in Chrome:** gigs, proposals, messages and meetings (Steps 4 and 5). https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/claude-track-b-gigs-messages-meetings.md
- The two tracks use different documents (track A: DOC-02, BIL-01 and the new documents it makes; track B: ENG-01), so they do not collide.
- Every agent test now starts with the "How to work" block (docs/tests/AGENT-RULES.md) and says where to click at each step. The older prompts are marked "Not rewritten yet" until Claude rewrites them.

## 2. What needs testing, in this order
- Done: the Appearance choice, 2026-11-07, passed; the narrow-screen layout issues it found are fixed.
- Done: the other eight AI helpers, 2026-11-07, 9 of 12 passed; the two real issues fixed, one prompt error corrected. Optional re-run of its steps 2 and 7.
- Done: the checks before a commitment, 2026-11-07, 12 of 13 passed (step 4 was a prompt error, corrected).
- Done: standing arrangements test, 2026-11-06, 18 of 19 passed (step 11 was a prompt error, corrected).
- Next: the Live candidate check (docs/tests/step-9-live-candidate-chatgpt-prompt.md), freelancer, attorney, then owner; look only, about 15 minutes. Covers the sensitive data notice, Home counts, the bench share box and the admin Access list.
- The approved-version page (docs/tests/step-8a-approved-version-chatgpt-prompt.md), attorney then owner, before the usage limits test.
- Now (before 2026-11-07, 2:49 PM Pacific): the standing arrangements test (docs/tests/step-7c-standing-chatgpt-prompt.md), freelancer, attorney, then owner. Items prepared 2026-11-06.
- Then: the usage limits test (docs/tests/step-9b-usage-limits-chatgpt-prompt.md), after the other two; Claude prepares and restores the test attorney.
- Now: the monthly engagements test (docs/tests/step-7c-monthly-chatgpt-prompt.md), freelancer, attorney, then owner. Items prepared 2026-11-06.
- Then: the part 3 check (docs/tests/step-8-ux-part-3-chatgpt-prompt.md), then the attorney UX review again to compare.
- Now: the step 8 UX check (docs/tests/step-8-ux-parts-0-2-chatgpt-prompt.md), freelancer then attorney, look and type only.
1. Logging in during ChatGPT tests: BD's reCAPTCHA cannot be turned off and blocks ChatGPT's agent. Stacey clicks "Take over" in ChatGPT, logs in herself at https://www.lawfecta.co/login, and hands control back. Tests are grouped by login, so this happens about three times per test.
2. Step 3 test (profiles and verification), passed 2026-11-05: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-3-chatgpt-prompt.md
3. Short screens test (Ask DELA, Files, library, exports, own key): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2-short-chatgpt-prompt.md
4. Connector test in your own Claude and ChatGPT: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2b-connector-test.md
5. Recorder check on a real computer (Chrome, then Edge and Firefox): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2-recorder-chatgpt-prompt.md
6. Step 4 test (gigs, matching, proposals): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-4-chatgpt-prompt.md
7. Step 5 test (messages, booking, meetings), after Step 4: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-5-chatgpt-prompt.md
8. Step 6 test (agreements, payments, delivery, payouts), after the Stripe setup and Step 4: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-6-chatgpt-prompt.md
9. Step 7 test (reviews, bench, webhooks), after Step 6: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-7-chatgpt-prompt.md
10. Document standard test (no other test needed first): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2d-documents-chatgpt-prompt.md
11. Images test (after the document standard test): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests/step-2e-images-chatgpt-prompt.md
12. The owner group of the polish recheck (ChatGPT ran out before it on 2026-11-05).
13. For each report you send: Claude fixes what failed (a Fix commit with a test), puts it on the test site again, and gives you the part to run again.

After a step's report passes, Claude records that version for Release Control, runs the AI review and attaches your report. No version after 0.2.0 is recorded yet.

## 3. What needs revisions or work

**Checked 2026-11-13.** The items from the two reviews of 2026-11-08 listed below are closed. Already done in steps 8b and 15: the Home counts, the attorney profile's "Still needed before paid work" line, the list of unfilled gaps in the Quality check, the RACI key, read receipts on their own card, file versions and dates, the default listing photo, "Get set up" leaving the menu, the microphone wait in the Files test. Done on 2026-11-13 (migration 0098): "Message removed" says who removed it; the notice "A message was not delivered" opens that conversation; a monthly change shows the freelancer what they receive, now and proposed; finished and canceled engagements fold away on a long list; the availability card says when the profile's time zone differs and has a date picker for days off. Both leftovers are closed: an approved monthly change stays in view as "Approved change, not started yet" (already built), and a saved message draft is flagged under the message box before sending (built 2026-11-13, waiting for release until the website is back).

Code and tests (Claude)
- Disputes (step 11) are on the test site; waiting on Stacey's ChatGPT test (docs/tests/step-11-disputes-chatgpt-prompt.md). Later: a chargeback evidence pack, connector tools for disputes. Live: dispute_center stays off until the lawyer reviews terms clause 6.
- From the two reviews of 2026-11-08 (UI review: docs/reviews/test-reports/2026-11-08-step-10-ui-review.txt; UX review on a phone: 2026-11-08-step-10-ux-review.txt). Fixed for the next version: one color per state on every page, dark links, filters and boxes, Team roles lined up, no empty box under the meeting times, the AI button in the same blue, Home badges matching the Profile, one count of DELA actions, plain Library footer, "Coming soon" only where a feature is really off, no "accepted 0 of 0", the match-ready help name, and a bottom menu that scrolls instead of squeezing when there are more than seven tabs. Still to do:
  - Home: "2 open gigs" next to "9 of 10 available". Check how each is counted and use one count.
  - The monthly change: show the freelancer's own payout before and after in the comparison, and keep the approved change (new price, new amount, start date) on the agreement until it starts.
  - Freelancer Work: put invitations and things to do above the long engagement list, and fold finished and canceled engagements.
  - Freelancer profile: the meetings time zone and the "How you work" time zone can differ. Show both together and say when they differ. Days off: a date picker instead of typed dates.
  - Attorney profile: "Ready" sits above empty firm details needed for a paid engagement. Say what is still needed before the first paid job.
  - Notices: "A message was not delivered" should open that conversation.
  - Messages: "Message removed" should say why. A saved draft that looks sensitive should be flagged before sending.
  - An approved document with "[Add the menu path in your system]" left in it: list those gaps next to "Ready to use". RACI letters need a short key on the reading view.
  - Read receipts sit under AI settings; move them to a messages setting.
  - Files: two files with the same name look alike; show the version or date more clearly.
  - Outside DELA (Stacey, in BD): the BD sidebar plan name ("Attorney Free", "Free") differs from the DELA plan.
- Merge the work into main. 25 commits sit on the work branch. This needs a pull request with Tests green. Merging by itself starts once you turn on auto-merge and the main rule (Step 1c).
- The Files browser test's Talk step failed once on GitHub, because the test microphone started slowly. Make the test wait for it.
- Listing photo: a member with no photo shows the site's default logo. Hide default pictures.
- Practice areas on the BD listing as categories. This waits on the BD key permission (below).
- Clean up test data on the test site (smoke-test playbooks, chats, sessions) before the beta. Claude asks you before deleting anything.

Settings that hold a suggested value (you confirm; none of these block building)
- Playbook limits per plan. Suggested: Free 10, Plus 40, Pro 90, Business 140.
- AI credit costs per task, and the AI model names.
- Recorder: longest recording per plan, days videos are kept, credits per recording.
- Connector: which plans include it (all for now), and whether members may post or send from ChatGPT and Claude (off).
- Profile documents (10 files, 10 MB each), the yearly license re-check, and 30 grace days.
- A booking link for the 10 minute verification video call (empty: the team emails the attorney).

Things only you can provide
- BD key permission for categories:
  1. In the www.lawfecta.co BD admin, open the API keys page (search the admin for "API").
  2. Open DELA's key and click Permissions.
  3. Turn on list_professions and the services list.
- A real Scribe export (HTML and Markdown) to confirm the Scribe importer.
- Vectera: answers to the 11 questions (https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/research/vectera-meetings-evaluation.md), API access, and the custom domain (for example meet.lawfecta.com).
- A Chrome Web Store developer account in your name, if we build the recorder extension.
- Stripe account in test mode, Connect, and the two secrets in Supabase: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/STRIPE_SETUP.md
- A lawyer's review of the agreement terms template and the chargeback rule, before live payments.

## 4. What we build next
- MVP (2026-11-09): all 16 items built and on the test site (see STATUS). Next: Stacey runs docs/tests/mvp-chatgpt-prompt.md; confirm Stripe test keys and run one test-mode payment and payout; then the Live setup (LIVE_READINESS sections 3 and 6).
- Step 13, the DELA guide (docs/briefs/step-13-dela-guide.md): built and on the test site 2026-11-09. Waiting on Stacey's ChatGPT test (docs/tests/step-13-dela-guide-chatgpt-prompt.md). Later: a connector tool for the next step.
- Next: step 12, the new layout (docs/briefs/step-12-layout.md). Mockup done (desktop and phone); waiting on Stacey's answers, then build it behind the new_layout switch. The Lawfecta logo is already in place everywhere (2026-11-09).
- Done: UX review parts 0 to 3 and step 7c part 2 (standing arrangements) on the test site. Phase 4 (docs/briefs/step-8a-phase-4.md, answered 2026-11-06): parts A (the approved-version page) and B (the checks before a commitment, with the freelancer helpers) are on the test site. All 14 AI helpers and the Appearance choice are on the test site (2026-11-07), so Phase 4 is built except the first ten minutes, which waits for the onboarding widget after the MVP launch.
- Built: attorney plan usage limits (step 9b), on the test site with blocking off. Turn blocking on after the test.
- Pro trial and downgrade to Free (docs/briefs/step-9-pro-trial-downgrade.md): built 2026-11-08 with a stand-in for BD (rules, run, emails, summary, admin Trials tab, Dry run mode; DELA's own trials switch removed from the plan logic). BD connected 2026-11-08 (lib/trial/bd-live.ts). Next: Stacey allows Users, User Metadata, Single Image Posts and Multi Image Posts (and any billing read permission) on DELA's BD key, runs a Dry run, sets bd_trial_downgrade to Everyone for 3 dry-run days, then switches to Live. Before Live: confirm BD's post type values for trial.free_hidden_types and the Active status value for trial.bd_active_value.
- Built 2026-11-07, on the test site behind client_details_allowed: the client information check follows the sensitive data rule (docs/briefs/step-9c-client-information-check.md). Its ChatGPT test: docs/tests/step-9c-client-details-chatgpt-prompt.md (freelancer, attorney, owner).
- Step 8b (docs/briefs/step-8b-ux-retest.md, answered 2026-11-07): Part A built and on the test site; its ChatGPT check is docs/tests/step-8b-part-a-chatgpt-prompt.md. Part B (the plain-language Library, from Stacey's own brief and mockup) built behind library_workspace and on the test site: Stacey reviews it on computer and phone (B10), Claude adjusts from her notes, then writes its ChatGPT check. Part C built and on the test site; its ChatGPT check is docs/tests/step-8b-part-c-chatgpt-prompt.md. After Part C's check: the same look-only attorney review again, compared with the 2026-11-07 retest (brief question 10).

Every step follows the same path:
1. Claude writes a brief with a suggested answer for every question.
2. You answer.
3. Claude builds the whole journey for attorneys and freelancers, including mistakes and misuse, on the test site.
4. Claude tests it.
5. You run one ChatGPT test.
6. Then the next step.

Each step also adds its tools to DELA in ChatGPT and Claude.

### Step 4: Matching, Flex Gigs, proposals, tech catalog
- Attorneys post a gig from an approved playbook: budget range, deadline, milestones, files shared with the chosen freelancer. Only verified attorneys can post.
- Matching checks eligibility first, then ranks. Eligibility means match-ready, availability confirmed, the right skills and practice areas, states the freelancer excludes, and no hold. DELA shows fewer matches rather than inactive people.
- Freelancers see matches and send proposals (price, milestones, schedule, qualifications) within their plan's monthly proposals. The attorney compares proposals and asks questions.
- Tech catalog: legal tools, linked to the tech tools members pick on their profile.
- Questions for you in the brief: gig rules and limits, what a proposal must include, how matches are ranked, invitations, and what freelancers see before using a proposal.

### Step 5: Booking, calendars, meetings and chat (Vectera)
- Booking against both people's calendars. Each booking makes a Vectera room through Vectera's API. Both join by link on Lawfecta's own address with Lawfecta branding, with nobody from Lawfecta in the room.
- Messages between attorney and freelancer happen in DELA, not in Vectera's chat. DELA reads every message and catches talk about paying outside Lawfecta: the member is warned and the Lawfecta Team is flagged.
- Both people consent before anything is recorded or transcribed.
- Transcripts depend on Vectera's answers:
  - If Vectera can start notes or recording and hand them over by API, DELA takes the transcript after each meeting. The AI learns what each side needs, helps the attorney hire, and checks for off-platform payment talk.
  - If not, DELA asks both people for a short summary after the meeting ("what did you agree?"), and automatic transcripts move to later.

### Step 6: Contracts and payments (Stripe test mode)
- A fixed-fee agreement naming the firm and who signs for it (firm details from Step 3), signed electronically.
- Each milestone is funded before work starts. Freelancer payouts and Lawfecta fees come from settings. All money is kept in cents, and records are never edited or deleted.
- Payments stay in Stripe test mode until you turn on live payments. Disputes, refunds and chargebacks follow the Decision Sheet.
- Built 2026-11-05 with your 18 answers as suggested. Waiting for the Stripe setup, then your ChatGPT test.

### Step 7: Reviews, benches and webhooks
- Reviews after completed work, kept separate from reviews by past clients.
- A personal or firm bench of trusted freelancers.
- Webhooks so members can connect DELA to their own tools.
- Built 2026-11-05 with your 18 answers as suggested: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-7-reviews-bench-webhooks.md
- Next: Step 7c, monthly recurring engagements and limited automatic repeat hiring (its own brief, after your Step 6 test passes).

### Step 7b: Affiliates and referrals (Partnero)
- Part 1 runs on the current BD site.
- Part 2, inside DELA, comes after Step 6: a credit ledger and Refer and earn cards. The brief's questions are still open: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-7b-partnero-referrals.md

### Beta launch (after Steps 4 to 6 pass their tests)
- The full Live guide (2026-11-07): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/LIVE_READINESS.md. Version 0.9.2 (0.9.0 plus the fixes from both AI reviews) is recorded as the first Live candidate.
1. Set up Live in the Lawfecta Live Supabase organization. Upgrade it to Pro, then add the secrets and the GitHub environment (https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/STACEY_CHECKLIST.md, Part C).
2. First push from Release Control, then install the DELA widgets on lawfecta.com.
3. The beta uses real payments (Stacey 2026-11-07): the lawyer's review, live Stripe keys, point-in-time recovery, the uptime monitor, a restore drill and one real end-to-end payment first (docs/LIVE_READINESS.md section 6).
4. Add beta members to Live's access list in small groups. Feedback through Userback if you want it.

### Step 8: Launch readiness
- A full test on Live, a security review, a backup restore drill and the uptime monitor.
- Point-in-time recovery turned on, and live payments turned on by you.

### Agencies (step 7d), Stacey answered 2026-11-05; parts 1 to 2c on the test site, part 3 built
- Brief and answers: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-7d-agencies.md
- Part 1, on the test site and tested by Stacey (25 of 28; the 3 failures fixed):
  - A Freelancer Business member's own organization becomes their agency, with an "Agency" tab: business name and state, team, 3 seats (owner included), roles (owner, manager, member), invitations, and the agency's jobs.
  - Agency proposals: "Send as" the agency and "Who will do this work (required)", with each person's role. They share the agency's proposal allowance.
  - The attorney sees the agency, the people and their roles on the proposal, and "Who's working on this" after the hire. Changes to the team send the attorney an information-only notice.
  - Only the owner and managers sign, change, cancel or dispute. Team members do the work and open the job's files.
  - Reviews go to the agency and to each person named.
  - Admin area, "Agencies" tab: the one-time business check and a hand-raised seat limit for one agency.
- Part 2a and 2b, on the test site (Stacey's ChatGPT test: docs/tests/step-7d-bench-chatgpt-prompt.md): the bench agreement with the signed split and the Plus minimum; bench work on attorney engagements with the split for the job, split payouts, payout holds with reminders, and chargebacks taken back from both shares.
- Part 2c, on the test site and tested by Stacey 2026-11-06 (18 of 18 passed; the 3 confusing messages fixed): the agency's own gigs (its Library, posting after the business check, Talent, the bench first, the agency as the client, and on a bench hire the agency pays both fees).
- Part 3, on the test site and tested by Stacey 2026-11-06 (16 of 17; the failure fixed): the subcontracting disclosure on agency proposals and agreements, the attorney's "No subcontractors on this engagement" before signing, linked gigs whose hire appears on the attorney's "Who's working on this", confidentiality and no-poaching terms for every subcontractor, and the copy flag for the Lawfecta Team.

### Security and sensitive data (step 6d), built 2026-11-05
- Built and on the test site, with Confidential materials (step 6c). Next: Stacey's ChatGPT test (docs/tests/step-6d-security-chatgpt-prompt.md), the /security page install (docs/STACEY_SECURITY_PAGE.md) and the OpenAI settings (docs/RUNBOOK.md).
- Before Live: a virus scanner, a lawyer's review of the confidentiality clause, and the Live database in a US region (docs/STACEY_CHECKLIST.md Part C).

### Monthly recurring engagements and repeat hiring (step 7c), Stacey answered 2026-11-06
- Part 1, monthly engagements: built 2026-11-06 (next: the test site and Stacey's ChatGPT test).
- Part 2, standing arrangements for repeat hiring: on the test site 2026-11-06 (migrations 0052 and 0053), test accounts only. Off on Live until counsel approves the wording.

### Before the beta: guided setup and "Automate or delegate" (step 4d), Stacey answered 2026-11-06; parts B and C built (next: the test site and her ChatGPT test)
- DELA reviews a playbook and recommends specific steps (never the whole playbook) to automate with a tool from the tech catalog, or to delegate to a freelancer.
- The delegate path runs on one screen: the SOP for that task, its metrics and KPIs, then posting the gig.
- A one-screen "Get set up" sequence for attorneys: profile, teach DELA about the firm, first playbook, automate or delegate, first gig.
- Brief: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-4d-guided-setup-delegate-automate.md

### 2027: confirm a new sign-in email (roadmap only)
- Stacey 2026-11-12: for the pilot it is fine that the Lawfecta website (Brilliant Directories) changes a sign-in email without confirming the new address. In 2027: get a confirmation step, done through Brilliant Directories (their setting or a request to their support), because sign-in, email and password all run through BD and DELA follows what BD does.

### 2027: attorney team seats (roadmap only)
- docs/briefs/roadmap-2027-attorney-team-seats.md. First task in 2027: a feasibility review of BD Sub Accounts and seat billing, with a written estimate. No build before then.

### End of Phase 1, after the MVP launch (Stacey 2026-11-05)
- **Onboarding widget** for attorneys and freelancers when they sign up. Each step can be skipped; the goal is to get people active.
  - Attorneys: profile, first playbook, first gig (reuses the "Get set up" sequence).
  - Freelancers: every part of DELA, to finish the profile, become match-ready, gain visibility and teach DELA how they work.
  - Brief: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-4d-guided-setup-delegate-automate.md (part A)
- **Evaluate the tech catalog** (Stacey 2026-11-05) with the other features above, then decide whether to include it.
  - It is already built (Step 4) and stays on the test site for testing. It is not part of the MVP: its switch (tech_catalog) stays off on Live.
  - While it is off, two things change:
    - Ask DELA must name no specific products, apart from the tools the member lists in their own profile. Without the catalog, the AI could otherwise name any product, as it did with "Google Workspace" in the track B test.
    - In "Automate or delegate" (step 4d), the Automate path suggests only tools the firm already lists in its firm profile.
- **Evaluate live chat and the "Ask DELA about a freelancer" assistant** on freelancer profiles, then decide whether to build them.
  - Brief: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs/step-4c-freelancer-profile-chat.md

### Later (Phases 1B and 1C)
- Recorder Chrome extension.
- Playbook marketplace (15% commission, in the Decision Sheet).
- More actions from ChatGPT and Claude.
- Automatic meeting transcripts, if Vectera allows them later.

### Phase 2: connect the tools members already use (Stacey 2026-11-05)
Attorneys and freelancers connect the tools they already use, so that:
- playbooks can read contacts, matters and other records, and import data, to support the attorney's work
- the attorney can give a freelancer the contacts they need for one engagement

How it fits the specs:
- Phase 1B (docs/specs/02) already plans read-only connections first: Google and Outlook calendars, selected files, and Clio Manage selected records.
- Phase 2 (docs/specs/04) adds actions that write back to those tools, each approved by the member.
- Stacey's direction: plan all of this as one connected Phase 2 track, starting read-only.

First tools to consider:
- Practice management: Clio, MyCase, PracticePanther, Smokeball, Filevine.
- Calendars and contacts: Google and Microsoft 365.
- Storage: Google Drive, Dropbox, OneDrive, Box.
- E-signature and intake forms.

The final order follows what members actually use, from the firm profile's "systems" answers and the tech catalog.

How it works:
1. **Connect.** A member clicks "Connect" on a tool in a new Integrations card.
   - Sign-in goes through the tool's own secure login (OAuth), asking for the fewest permissions and read-only first.
   - DELA never sees or stores the member's password for that tool.
   - The connection is locked to that firm. The member can disconnect at any time, and disconnecting deletes the stored access at once.
2. **Playbooks read live data.** A playbook step that names a tool (for example "open the matter in Clio") can show the matching record, contact or task when the attorney runs it.
3. **Import.**
   - The attorney picks what to import: contacts, a matter's details, or a document from storage.
   - Nothing is imported in bulk without a choice.
   - Imported records show where they came from and when.
4. **Contacts for a freelancer.**
   - The attorney picks the contacts a freelancer needs for one engagement.
   - They go into that engagement's Confidential materials, never to the whole matter or the attorney's address book.
   - The freelancer's access ends with the engagement, under the same expiry and deletion rules as other shared files.
5. **Writing back (later in Phase 2).**
   - DELA proposes an action, for example "create this task in Clio".
   - The attorney approves it, and DELA keeps a record that can be undone where the tool allows.
   - Delete actions are never requested.

Rules this must follow (checked again in its brief):
- Client contact details (names, phone numbers, emails, addresses) count as normal data under the security rules, but they belong only inside an engagement's Confidential materials when shared with a freelancer.
- Sensitive data (SSNs, IDs, account numbers, medical) is never imported. Fields that hold it are not requested from the tool.
- **AI access:** by default, imported client records are never sent to the AI. The attorney can choose to let DELA read a specific record for a specific task, and never anything inside Confidential materials. This is an open question for the brief.
- Each connection follows the security brief (step-6d): logging, the admin "pause this connection" switch and the emergency stop.
- The firm can export or delete everything imported.

To prepare in Phase 1 so Phase 2 plugs in cleanly:
- Tie the tools named in playbooks and firm profiles to tech catalog IDs. Today they are stored as plain names. With IDs, a connected tool can be matched to the steps that use it. This is small, and fits the "Automate or delegate" build (step 4d), which already checks tool names against the catalog.
- The connector for ChatGPT and Claude and the outgoing webhooks already use the same permission checks the integrations will use.

A brief with questions comes before the build, when Phase 2 starts.

## 5. Where to find things
- Build status, detail by step: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/STATUS.md
- Roadmap: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/ROADMAP.md
- Briefs (each step's questions and answers): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/briefs
- ChatGPT test prompts: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/tests
- Decision Sheet: https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/Decision_Sheet.md
- Your setup checklist (Live): https://github.com/SliceOfThanks/lawfecta/blob/claude/step-2a-ai-keys-voice-files/docs/STACEY_CHECKLIST.md

## Step 15: the compact workspace (2026-11-11, replaces step 12)
Brief and decisions: docs/briefs/step-15-compact-workspace.md. Mockup page: https://claude.ai/artifact/9Fp5SWMoaue7YARdpvmXcL (11 boards; waiting for Stacey's approval).
Build order after approval, all behind the switch `new_layout`:
1. The switch (config/decisions.json, migration) and `me.profile_summary` in GET /me (score, missing details with labels, readiness, verification).
2. The shell: `tabsFor()` returns groups; sidebar on desktop (folds, remembered with `localPref`), five-item bottom bar with a "More" sheet on phones, 56px and 52px top bars, the address follows the tab, one SVG icon set (shared/dela-core.js, app/dela-app.js `nav`, `header`, `draw`).
3. Density and colors under `.dela.nl`: card, heading and control sizes from the specs board; `button.blue` takes the burgundy; dark values; reduced motion.
4. Home for both sides: profile box with deep links (`&section=` in `drawProfile`), Work, one-line Ask DELA with "Pause suggestions", plan line; the hero, guide bubble and "What DELA will do for you" list are not shown.
5. Settings (today's `tab=ai`) and a new Help page.
6. Admin sidebar with the 25 tabs in groups.
7. Tests: layout-test.js rewritten (320 to 1440 widths, first-screen check at 390 x 844, More, fold, keyboard, zoom), guide, foundation, profiles and appearance tests updated, a switch-off run, the accessibility check in both themes.
8. AGENT-RULES.md and the 36 prompts that repeat its page description; one ChatGPT test; then the switch on for everyone before pilot members are invited.
9. From revision 2 of the mockups (behavior changes, each with tests): "Paid out this month" next to the all-time total (dela_home_counts, calendar month, Pacific); "Get set up" leaves the attorney menu when finished or dismissed; number tiles open filtered lists; an admin account button and admin groups that stay open; "side" renamed "workspace" in every text members read; Inbox with its count in the phone top bar; the eligibility block (LinkedIn check and Availability, with their real states) on Home.
10. Revision 3 (Stacey 2026-11-12), done and on the site for the Lawfecta Team: the phone bar's edge check and holder, the modal More sheet, "Account and security" (member Settings, account menu, admin "My account"; migration 0095), Home with work before setup, the accurate profile card, the simpler Ask DELA card. Waiting on Stacey: open "Change email" and "Change password" once each to confirm the website pages; decide on the website's unverified email change; look at Home on her phone again.
11. Done 2026-11-12 and on the site behind the switch (on for the Lawfecta Team and the two test accounts): the admin sidebar with one account button and the phone "Menu" sheet, "Payment overview", "workspace" in every text, numbers on Home that open their list, the accessibility pass, the new-layout lines in AGENT-RULES.md, and the ChatGPT test docs/tests/workspace-chatgpt-prompt.md.
11b. Done 2026-11-13: "Needs attention" as the first card on the admin Payments page (admin/dela-admin.js `attentionCard`, `showCard`), with checks in tests/pw/workspace-test.js.
12. Done 2026-11-13 on Stacey's yes: new_layout is on for everyone; AGENT-RULES.md and the older prompts carry the new page description. The old shell is removed one release later.
12b. Done 2026-11-12: Stacey ran the new layout ChatGPT test, 20 of 21 passed; step 17 was a narrow browser window, no defect (docs/reviews/test-reports/2026-11-12-new-layout.txt).
15. Done 2026-11-12: step 16, the Subscription page and the limit banner (docs/briefs/step-16-subscription.md). Open: whether members on the plans DELA does not list need their own cards; a ChatGPT check of the page after Stacey has looked at it.
14. Done 2026-11-12: test money cleared, live Stripe key and webhook in, live_payments on, the site marked live. Real test payments skipped by Stacey; the first real payment must be checked against Stripe. Left: pilot members on the access list, uptime monitor, restore drill, the fuller ChatGPT test, a virus scanner before confidential materials go back on.
13. Done 2026-11-13: all 52 older prompts checked step by step; 26 carry an "Open point" line at the top saying what must be prepared before they are sent again (none is sent before the test data is cleared). The leftovers the check found in the screens and database texts are fixed (migration 0099).
Not in this step: search, "+ New", the money chart, an admin date filter.

