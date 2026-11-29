# Notes for check 96b (the guided path for a new attorney)

Not part of the prompt. The prompt is docs/tests/step-96b-attorney-path-chatgpt-prompt.md, sent whole.

Before the run, on the site (Claude does this):
1. The test attorney (stacey+dela-attorney@lawfecta.com) is reached by the path: the switch guided_onboarding is at "staff", and the account is on the test account list (dela_test_member_set with its email), so the license it sends in step 28 passes at once.
2. Its path is reset: delete its row in start_progress for the attorney side.
3. Its bar license is set aside so it counts as not verified (status withdrawn), and put back after the run if Stacey wants the old one.
4. One draft gig, "Answer new client inquiries (test 96b)", made for it from one of its own Library documents, with a budget of at least the minimum and a task line. Its id replaces TEST_GIG_ID in step 24.
5. The test freelancer is match-ready (profile complete, LinkedIn verified, available), so "Send message" can open a conversation. Its DELA person id replaces TEST_FREELANCER_PERSON_ID in step 26.
6. After the run: the conversation opened in step 28 and the tools, document and firm profile the run saved stay on the test account; delete them on Stacey's word.

What the automated tests cover that this run does not: a license that waits for the Team keeps the gig "Ready to go live when your license is verified" and the gig goes live by itself when the Team verifies it (tests/pw/start-attorney-test.js, supabase/functions/api/start_attorney_test.ts, supabase/tests/attorney_path_test.sql). Real use: docs/PILOT_CHECKS.md lines 96b-1 to 96b-4.
