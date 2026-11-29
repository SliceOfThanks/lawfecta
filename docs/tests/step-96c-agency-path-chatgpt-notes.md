# Notes for check 96c (the guided path for a new agency owner)

Not part of the prompt. The prompt is docs/tests/step-96c-agency-path-chatgpt-prompt.md, sent whole.

The account that acts as the new agency owner: the test agency entry on test_members, hello+dela-agency-fml2y@legalstacey.com, plan fl_business, until 2026-12-05. It must have signed in to www.lawfecta.co once, so DELA knows it (a people row with that email and a freelancer side). If it never signed in, Stacey signs in with it once before the run (open https://www.lawfecta.co/dela and log in), and Claude then does the steps below.

Before the run, on the site (Claude does this):
1. The switch guided_onboarding is at "staff" and the test agency entry is on test_members and not expired, so the path reaches it, and its LinkedIn check and business details pass at once.
2. The switches agency_team and agency_hiring reach the test agency owner (they are needed for the Agency page and for the agency's own gig).
3. The test agency owner's freelancer side is on plan fl_business, and its organization is an agency (kind agency; DELA makes it one the first time the path loads, so this only needs checking).
4. Reset it as a new agency: delete its start_progress row for the side 'agency'; delete its agency_profiles row; on its organization set business_name = '', business_state = '', business_checked_at = null, business_checked_by = null, and name to something plain (for example the owner's name); remove signatory_name, billing_address and service_email from its firm_profiles body; expire any open agency_invites it sent (status 'expired'). Leave its LinkedIn check as it is (a test account passes again at once).
5. The test freelancer (stacey+dela-freelancer@lawfecta.com) has a freelancer side, is not on the test agency's team, and has no open invitation from it.
6. One open, public gig of the test attorney (stacey+dela-attorney@lawfecta.com), titled "Intake help for a family law firm (test 96c)", made from one of the attorney's approved Library documents, with a budget of at least the minimum and a task line. Its id replaces OPEN_GIG_ID in steps 20 and 34. The test agency has no proposal on it.
7. One approved document in the test agency's own Library ("Client intake (test 96c)") and one draft gig made from it, "Intake help (test 96c agency)", with a budget of at least the minimum and a task line. Its id replaces AGENCY_GIG_ID in step 24. It must stay a draft: the run does not post it.

After the run (on Stacey's word): the proposal sent in step 23 and the invitation sent in step 16 stay on the test accounts; withdraw the proposal, expire the invitation and close both test gigs when Stacey says so.

What the automated tests cover that this run does not: a real agency (not a test account) whose gig waits "Ready to go live when your agency's checks are done" and goes live by itself once the Lawfecta Team checks the business details and the owner's LinkedIn check passes; a team member who has joined the agency; one person with both an attorney side and an agency; an owner who leaves Freelancer Business; seats that are full; a second draft using DELA actions (tests/pw/start-agency-test.js, supabase/functions/api/start_agency_test.ts, supabase/tests/agency_path_test.sql). Real use: docs/PILOT_CHECKS.md lines 96c-1 to 96c-4.

Placeholders to fill in before sending: OPEN_GIG_ID (step 6 above), AGENCY_GIG_ID (step 7 above).
