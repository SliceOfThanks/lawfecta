# Notes for the final onboarding check (ChatGPT, written 2026-12-01)

Not part of the prompt. The prompt is docs/tests/final-onboarding-chatgpt-prompt.md, sent whole after OPEN_GIG_ID and OPEN_GIG_TITLE are filled in. Written for the version on claude/qa-fixes at 1302c1d (migrations to 0199).

42 steps, 5 logins: three new accounts Stacey creates on the website when ChatGPT asks (freelancer, attorney, agency owner), the owner, and the test attorney in "Check the results". Each account logs in once.

## Before the run (Claude, on the site, in Supabase SQL as the service role)

1. The release with migrations 0196 (agency proposal naming an owner whose check waits), 0198 and 0199 is live.
2. Switches and settings (read them; change nothing without Stacey's word if one differs):
   - `select key, state from feature_switches where key in ('guided_onboarding','onboarding_nudges','proposals_while_checking','tool_reading','profiles','flex_gigs','public_gigs','freelancer_verification','attorney_verification','agency_team','agency_hiring','client_details_allowed','document_standard','playbook_library','talent_search');` All must reach a brand-new member ("everyone"). client_details_allowed must be on, or the three sensitive-data steps (4, 15, 25) get the older "looks like client information" reminder instead of the refusal.
   - `select dela_setting_text('access.mode', 'access_list');` must be `everyone`. With `access_list` a new account sees "DELA is not open for your account yet" (step 1 says to stop then).
   - `select value from settings where key = 'verify.freelancer_linkedin';` must be true.
3. The three new emails must not exist yet, and must NOT be on the test account list (their checks have to wait for the Team):
   `select bd_member_id, email from people where lower(email) in ('hello+final-fl-1201@legalstacey.com','hello+final-att-1201@legalstacey.com','hello+final-ag-1201@legalstacey.com');` (0 rows)
   `select email from test_members where email like 'hello+final-%-1201@legalstacey.com';` (0 rows)
   `select id from gigs where id = '1201a77e-0000-4000-8000-000000000001';` (0 rows: the attorney's gig gets this fixed id during the run)
4. The open gig of the test attorney (stacey+dela-attorney@lawfecta.com): one open, public gig with a budget of $300 to $900 (the proposals are $600 and $700), a task line, closing in 14 days, with no proposal from the new accounts. Its id replaces OPEN_GIG_ID (steps 11, 29, 41) and its title replaces OPEN_GIG_TITLE (steps 11, 37). Suggested title "Discovery responses for a divorce (final test)". The dry run made it like this (TA = the test attorney's person id, PB = one of its approved SOPs):
   `insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, status, opened_at, closes_at, request_id, visibility) values (dela_side_org(TA, 'attorney'), TA, PB, <its approved version>, 'Discovery responses for a divorce (final test)', '{"title":"Discovery responses for a divorce (final test)","task":"Draft answers to the interrogatories and requests for production.","outcome":"Draft answers ready for attorney review","tools":["Clio"],"state":"TX","practice_area":"Family law"}', 30000, 90000, 'open', now(), now() + interval '14 days', 'final-1201-open-gig', 'public') returning id;`
   Making it through the test attorney's own "Post the gig" is just as good. The test attorney's license must be verified and its plan must allow one more open gig.
5. Clio's Team materials (what the prompt assumes is there): Clio's help address https://help.clio.com is confirmed and marked as blocking readers, and DELA's note on Clio is written from the Team's materials (the 96b-3 run left this in place: the typed note "How Clio names things" and the link "Clio Help Center").
   - `select help_url, state, blocked_at, last_result from tool_help_sources where lower(name) = 'clio';` (confirmed, blocked_at set)
   - `select title, status from tool_team_materials where name = 'Clio';` (at least "How Clio names things", ready)
   - `select dela_tool_team_note('Clio') is not null;` (true). If false: the owner clicks "Write the note" on https://www.lawfecta.co/dela-admin?tab=catalog under "What DELA knows when a help site cannot be read" (it needs the AI, so not by SQL).
6. Nothing else is prepared before the run. The new attorney's gig and the agency plan can only be made once those accounts exist (next section).

## During the run (Stacey tells Claude; Claude runs one SQL each)

The new attorney (after step 14's sign-up, as soon as Stacey says "attorney signed up"; ChatGPT does not wait for it, the gig is used only at step 18, about 10 minutes later):
```sql
with pe as (select id from people where lower(email) = 'hello+final-att-1201@legalstacey.com' order by bd_member_id desc limit 1),
org as (select dela_side_org((select id from pe), 'attorney') as o),
pb as (insert into playbooks (org_id, doc_type, title, status, current_version, approved_version, completeness, practice_area, request_id, created_by)
  select o, 'sop', 'Answer new client inquiries', 'approved', 1, 1, 100, 'Family law', 'final-1201-pb', (select id from pe) from org returning id),
pv as (insert into playbook_versions (playbook_id, version, body, created_by)
  select id, 1, '{"title":"Answer new client inquiries","steps":[{"text":"Read each new inquiry in the shared inbox the same day"},{"text":"Log it in Clio as a new contact"},{"text":"Send the firm''s intake form"}]}', (select id from pe) from pb returning playbook_id)
insert into gigs (id, org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
select '1201a77e-0000-4000-8000-000000000001', (select o from org), (select id from pe), (select playbook_id from pv), 1, 'Answer new client inquiries (final test)',
  '{"title":"Answer new client inquiries (final test)","task":"Answer each new client inquiry the same business day and log it in Clio.","outcome":"Every inquiry answered and logged in Clio","steps":["Read the inquiry","Log it in Clio","Send the intake form"],"tools":["Clio"],"state":"TX","practice_area":"Family law"}',
  30000, 60000, 'final-1201-gig'
returning id, status;
```
(It needs the person row, which DELA makes when the new account first opens https://www.lawfecta.co/dela. If it returns a null org error, the account has not opened DELA yet: wait for ChatGPT's step 14 "Go to /dela", then run it again.) doc_type must be 'sop': without it the gig page says "Saved for future use. A Policy or a Playbook guides the work; it is not handed over as a gig."

The new agency owner (after step 23's sign-up; Stacey says "agency signed up" to Claude and waits for "ready" before saying "done" to ChatGPT). The account must have opened https://www.lawfecta.co/dela once (the sign-up's own redirect does that; if not, Stacey opens it once):
```sql
select dela_admin_grant_side((select id from people where lower(email) = 'stacey@lawfecta.com' order by bd_member_id limit 1),
  (select bd_member_id from people where lower(email) = 'hello+final-ag-1201@legalstacey.com' order by bd_member_id desc limit 1), 'freelancer', 'fl_business');
```
It answers {"ok": true, ...}. The plan is a staff grant, so the website's plan (Free) does not take it back at the next sign-in. The free sign-up gives no agency: that is why this step exists (a paid Agency Business sign-up is not allowed in a test).

## What to tell Stacey in the chat message (not in the file)

- The file is the whole prompt; send it to ChatGPT as it is.
- ChatGPT stops three times to ask you to create an account (steps 1, 14, 23) and twice to ask you to log in (steps 32 and 41). Each time: click "Take over", create the account or log in with the account it names, type the password yourself, then hand control back and type: done (or: I'm logged in, continue).
- After creating the attorney account (step 14): also send Claude "attorney signed up". You do not need to wait for Claude's answer.
- After creating the agency account (step 23): send Claude "agency signed up" and wait for Claude's "ready" before you type "done" to ChatGPT.
- Do not use lawfecta.co in another tab while the test runs.

## What the dry run proved (local test site, 2026-12-01)

tests/pw/zz-final-dryrun*.js (kept out of git) walked all five groups on a fresh local database with every migration to 0199, the real widgets through PHP, the real api, a worker loop for the tool readings, the stand-in AI, and the same preparation SQL as above (people rows made directly, emails set to the three addresses). Result: 263 checks passed, 0 failed. It checked that every quoted name, heading, button, box label and lasting message of steps 2 to 41 is on the screen at that step, and in the database:
- the bank account number, passport number and driver's license number are refused with "This looks like it contains a bank account number / a government ID number. Sensitive data never goes in DELA. ..." and the page stays on screen 1 (all three sides);
- the empty service, the empty LinkedIn box, the unticked agreement, the empty proposal, the agency proposal with nobody named, the empty bar number and the LinkedIn "Checked" without ticks are each refused, and nothing is saved or sent;
- the LinkedIn address is cleaned to https://www.linkedin.com/in/jordan-reyesford-final and sent for a check that waits (not a test account);
- the freelancer's proposal ($600) and the agency's proposal ($700, owner named with "LinkedIn check in progress", business details saved by "Save and send") are sent while the checks wait, and stay "Sent" after a reload;
- Clio, with its help site blocking readers and the Team's note written, reads "Done: DELA knows how Clio handles ... From the Lawfecta Team's materials." with "Complete" on screen 4, and "Complete" with "From the Lawfecta Team's materials. Clio's help site cannot be read, ..." on the Profile;
- "Post the gig" on the prepared draft gig asks for the license in place; with the video call chosen the gig waits as a draft with "Ready to go live when your license is verified." and "Do not post it by itself", also after a reload;
- the owner's To do lists the four new checks with "LinkedIn check: ", "License check: " (TX license) and "Agency business check: Castellan Legal Support"; "How this page works" opens and closes; "We had the video call" + "Verify" passes the license and the gig goes live by itself at once (gigs.status open, gig_go_live.state live, admin Gigs shows "Open"); both LinkedIn checks pass with the two ticks; "Business details are right" shows "Checked" with the date; the test gig shows 2 proposals; Clio's address shows "Blocks readers"; To do no longer lists the four checks;
- the test attorney's "Compare proposals" shows both proposals with "Choose" and no "LinkedIn check in progress";
- the number of business days is the same everywhere (2 locally, from the setting).

Two things the dry run changed in the test text: the agency proposal needs "Days to deliver" (without it the send is refused with "Say when you would deliver, or how many days you need."), and the attorney must leave screen 5 with "Open it" (or another of its buttons): leaving it any other way keeps "Get started" open on Home at step 5.

## What only the live run can show

- The website's own sign-up pages (https://www.lawfecta.co/checkout/free and /checkout/attorney-free, their puzzle and the "Click to Continue" box): they are BD pages, not in this repository. The links are those of docs/tests/onboarding-final-chatgpt-prompt.md.
- The names: the website gives no name at sign-up, so DELA takes the name typed on screen 1 (dela_name_from_profile). Locally the stand-in website gave "Member 7101", so the admin cards and To do said "Member 7101"; on the site they should say Jordan Reyesford, Avery Lindqvist and Riley Castellan (or the email). The prompt identifies each card by its LinkedIn address, bar number or agency name, never by the name alone.
- The real AI's words: headlines, summaries, tags, services, the three task titles and the first document. The prompt asks for these to be written down and only expects 45/60, 300/900, "Family law" and "TX".
- Tool readings on the real help sites (DocuSign and LawPay locally said "DELA could not find help pages for this one", because the stand-in has no help pages for them) and the real worker's timing.
- Clio's row in the Tech catalog: locally a second, made-up blocked address was used; on the site it is the one row https://help.clio.com.
- Toasts: the prompt never relies on them (HOW TO WORK point 7); each step names what stays on the page.
- Whether ChatGPT's own safety review lets it click "Post the gig" (step 18) and "Save and send" (step 30). Point 14 tells it to write SKIPPED.

## Found in the dry run (for the parent to fix; app code not changed here)

1. The "Ask DELA" card on an attorney's Home contradicts the waiting gig. With the license sent and the gig "Ready to go live", the card says: "Your gig "Answer new client inquiries (final test)" is ready. Posting needs your license check first. It is on your profile and is usually done the same day." with the buttons "Finish the license check" and "Look at the gig". The license was already sent (Home's other card says "Your bar license is with the Lawfecta Team. It usually takes up to 2 business days."), the gig goes live by itself, and "the same day" is a number written into code, against the 2 business days from verify.target_business_days.
   - Where: supabase/migrations/0077_dela_guide.sql:116 picks 'verify' for any draft gig while can_post is false, without looking at the license state or gig_go_live; supabase/functions/api/lib/guide/guide.ts:89-91 writes the text.
   - Suggested fix: in the guide's state, when the attorney's license is pending and the draft gig is waiting (gig_go_live.state = 'waiting'), use a new step 'gig_waiting' with the text "Your gig "TITLE" goes live by itself once the Lawfecta Team verifies your license, usually within N business days." (N from verify.target_business_days) and one button "Look at the gig"; keep 'verify' only for a license not sent yet, with "usually within N business days" in place of "usually done the same day". A test in supabase/functions/api/guide_test.ts for both texts. Step 20 of the prompt asks ChatGPT to write this card's words, so the live run will show it until it is fixed.
2. Not a bug, worth knowing: the agency proposal's "Days to deliver" is required, but the box has no "(required)" in its label; the refusal is only a 4 second message ("Say when you would deliver, or how many days you need."). Same for the freelancer's "Enter your total price." (finding S3 of docs/reviews/qa-review-2026-11-30.md covers only "Post the gig"). A lasting line under the button would help.

## What to check in the database afterwards

- `select email, bd_member_id from people where lower(email) like 'hello+final-%-1201@legalstacey.com';` (3 rows)
- Freelancer: `select url, status, decided_at from linkedin_checks where person_id = <fl>;` (one row, https://www.linkedin.com/in/jordan-reyesford-final, verified); `select status, price_cents, sent_while_checking from proposals where gig_id = 'OPEN_GIG_ID' and freelancer_id = <fl>;` (sent, 60000, true).
- Attorney: `select status, identity from licenses where person_id = <att>;` (verified, video); `select g.status, w.state, w.live_at from gigs g join gig_go_live w on w.gig_id = g.id where g.id = '1201a77e-0000-4000-8000-000000000001';` (open, live); `select action from gig_events where gig_id = '1201a77e-0000-4000-8000-000000000001' order by at;` (go_live_waiting, published, went_live_by_itself); `select done_at is not null, doc_id is not null from start_progress where person_id = <att> and side = 'attorney';` (true, true); the attorney got the notice "Your gig is live".
- Agency: `select plan_code, plan_source from side_profiles where person_id = <ag> and side = 'freelancer';` (fl_business, staff_grant); `select name, business_name, business_state, business_checked_at from organizations where owner_person_id = <ag> and kind = 'agency';` (Castellan Legal Support, TX, checked); `select status, price_cents, agency_org is not null from proposals where gig_id = 'OPEN_GIG_ID' and agency_org is not null;` (sent, 70000, true), its team row naming the owner; the owner's LinkedIn check verified; the invitation to nobody-final-1201@example.com was not sent (no account).
- No row in payments, agreements or engagements for the three new accounts.
- The proposals no longer carry the "check" flag, so Choose shows (step 41).

## After the run (only on Stacey's word)

The three accounts, the two proposals, the attorney's live gig "Answer new client inquiries (final test)" and the test attorney's open gig stay on the site. Close both gigs, withdraw the proposals and close the three accounts (website and DELA) only when Stacey says so. The new attorney's gig is public while it is open: close it soon after the run.
