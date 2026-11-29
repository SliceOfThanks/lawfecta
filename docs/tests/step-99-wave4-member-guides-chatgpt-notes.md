# Notes for the step 99 wave 4 check (the remaining member guides)

The prompt is docs/tests/step-99-wave4-member-guides-chatgpt-prompt.md. Three logins, 22 steps. It changes nothing on the site except one "Was this helpful?" answer.

Guides whose switch is at "staff" on the site (guided_onboarding, tool_reading, onboarding_nudges, proposals_while_checking) show only to the Lawfecta Team: get-started-freelancer, set-up-your-agency, set-up-your-firm, your-firms-tools, your-next-step, proposals-while-checking. The test accounts do not see them; the owner does (steps 19 to 21).

Agency guides for owners and teams (audience agency_owner, agency_member) show only to people in an active agency. The test freelancer (688) owns the test agency (made for the 96c check), so step 11 expects the guide to open. The refusal for a freelancer outside an agency is covered by tests/pw/help-test.js and supabase/functions/api/help_test.ts until a test freelancer without an agency exists.

Run 2026-11-29: 19 of 22 PASS; the 3 FAILs (steps 4, 11, 19) were mistakes in this check, now corrected. Report: docs/tests/reports/check-99-wave4-report-2026-11-29.md.
