# Notes for check 96d (the one next thing, the reminders that name it, proposals during the LinkedIn check)

Not part of the prompt. The prompt is docs/tests/step-96d-nudges-chatgpt-prompt.md, sent whole, with GIG_ID filled in.

Before the run, on the test site (Claude does this, on DELA Staging):
1. Switches: `onboarding_nudges` and `proposals_while_checking` at "staff" (both are created off by migration 0183). `guided_onboarding`, `profiles`, `flex_gigs`, `public_gigs`, `freelancer_verification` and `attorney_verification` must reach both test accounts. The setting `verify.target_business_days` is 2 (if it is not, the prompt's "2" becomes that number).
2. Both test accounts are on the test account list (dela_test_member_set with their emails; extend them if they run out before the run). That is how the switches at "staff" reach them.
3. The test freelancer (stacey+dela-freelancer@lawfecta.com):
   - profile complete (member_profiles.missing empty) and availability confirmed today (dela_profile_availability(person, 'available'));
   - its guided path finished or put away (start_progress for the freelancer side has done_at or dismissed_at), so Home does not open "Get started";
   - its LinkedIn check WAITING: a test account's check is passed by DELA as it is made (trigger linkedin_checks_test_member), so make the waiting row with that trigger skipped, in one SQL run: `begin; set local session_replication_role = replica; update linkedin_checks set status = 'withdrawn' where person_id = FL and status in ('pending', 'needs_more', 'verified'); insert into linkedin_checks (person_id, url) values (FL, 'https://www.linkedin.com/in/<its address>'); commit; select dela_profile_refresh(FL, 'freelancer');` If the Supabase SQL editor refuses session_replication_role, use `alter table linkedin_checks disable trigger linkedin_checks_test_member;` before the insert and `enable trigger` right after. Then `select dela_next_thing(FL, 'freelancer')` must return kind "waiting", and `dela_fl_checking_ready(FL)` true;
   - no proposal on the test gig (delete its row in proposals for that gig if an earlier run left one);
   - write down whether it also has an attorney side (step 4 accepts either).
4. The test attorney (stacey+dela-attorney@lawfecta.com):
   - profile complete; its guided path finished with no skipped screen (start_progress for the attorney side: done_at set, draft->'skipped' empty), so Home names the license and nothing before it;
   - its bar license set aside (status withdrawn), so it counts as not verified; it can be put back after the run if Stacey wants the old one. The run sends a new one (TX 24096004), passed at once;
   - one open, public gig titled "Discovery responses for a divorce (test 96d)" made from one of its approved Library documents (budget within the limits, a task line, status open, visibility public). Its id replaces GIG_ID in steps 7 and 16;
   - the day 2 reminder made for it: delete its earlier reminder rows (`delete from notifications where person_id = ATT and dedupe_key like 'guiderem:%'`), set its attorney side's created_at to 2 days and 1 hour ago, run `select dela_guide_daily()`, then put created_at back. Check `select title, link from notifications where person_id = ATT and kind = 'guide_reminder'`: the title is "One thing left: Verify your bar license" (or "... in your attorney workspace: ..." if it also has a freelancer side) and the link is /dela?tab=home&next=license&side=attorney. This also sends the real email to the test attorney's inbox.

How the email part is checked: the agent cannot read email. The reminder is saved twice by the same code, as an email and as a notice in DELA with the same title, text and link; step 13 opens the notice and the link does what the email's button does. Stacey may also look at the email in the stacey+dela-attorney inbox (subject "One thing left: Verify your bar license"). There is no admin email log page.

After the run (Claude checks on Staging; the attorney cannot log in twice):
- `select title from notifications where person_id = ATT and dedupe_key like 'propchk:%'`: one notice "<freelancer's first name>'s LinkedIn check passed" from step 21.
- `select dela_gig_proposals(ATT, GIG_ID)`: the freelancer's proposal has no "check" any more, so "Choose" shows for the attorney.
- `select dela_next_thing(FL, 'freelancer')`: no longer "waiting" (a photo or nothing).
- The proposal from step 9 and the license from step 18 stay on the test accounts; delete them on Stacey's word.

What the automated tests cover that this run does not: the freelancer's in-place "Send for the check" and "I am available for new work" on Home, a double click sending one check, an email link never confirming by itself, the switch to the other workspace from a link, the order of the next things on every side (the guided path, a skipped screen, the agency's profile, a photo), a check that does not pass (the attorney told, Choose refused), the day 7 email naming what is next by then, no email for a wait or when the member turned emails off, and everything unchanged with the switches off (tests/pw/nudges-test.js, supabase/functions/api/nudges_test.ts, supabase/tests/nudges_test.sql). Real use: docs/PILOT_CHECKS.md lines 96d-1 to 96d-4.
