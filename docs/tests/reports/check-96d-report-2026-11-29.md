# Check 96d report (ChatGPT, 2026-11-29)
15 PASS, 7 FAIL. 96d itself worked: the Home card, "That is done already", the attorney reminder (in-app and email), the license asked from Home and verified (TX, checked in the database), the 2 business days everywhere, the Team check.
Failures and causes:
- 09, 10, 16 (and probably 08): the test freelancer (BD 688) owns Roe Test Agency LLC, and an agency owner's proposals are always the agency's (dela_proposal_send_agency, step 7d), so "Myself" is not offered and no solo proposal was sent. Test preparation error: proposals during the check need a freelancer with no agency. Rerun that part with a plain test freelancer.
- 18: the license was verified (database); the agent missed the short message.
- 14: expectation wrong; the state TX was remembered, so the first error was the bar number.
- 05: the website's server answers 403 to an address containing "../" before DELA loads. Safe; the test step is dropped.
Small things found: the in-app copy of the reminder says "The button opens it in DELA", which fits the email only; the 96d gig was copied from an estate planning gig, so its details do not match its title (preparation); the test attorney's Home shows "The payment for milestone 2 did not go through" from old prepared test agreements (open item, Stacey's word needed to remove them).
Left on the site: the test attorney's TX license verified again; the test freelancer's LinkedIn check (...-freelancer-2) verified by the owner; the open test gig ee45a1a2 "Discovery responses for a divorce (test 96d)"; the test freelancer on test_members until 2026-12-06.
