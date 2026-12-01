# Final onboarding ChatGPT test, 2026-12-01: stopped at step 1 (not a DELA fault)

Report (ChatGPT, Chrome): step 1 FAIL, steps 2 to 42 NOT RUN. After the freelancer sign-up, DELA showed "Welcome back, DELA" with 7 active projects and 31 proposals instead of "Get started".

What happened (checked in the database the same day):
- The new account hello+final-fl-1201@legalstacey.com was never created: no people row. The website sign-up page showed "The security check was not completed successfully." (the website's bot check refused the automated browser), so Brilliant Directories made no member.
- The sign-in that followed, at 18:08 UTC, was the existing test account "DELA Test Freelancer" (BD member 688, stacey+dela-freelancer@lawfecta.com). "Welcome back, DELA" is that account's first name, and the projects and proposals are its real test history.
- DELA showed the right workspace for the account that was signed in. No other member's data was shown.

For the 2027 run (docs/ROADMAP.md, "2027 review: Onboarding"):
- An agent cannot pass the website's sign-up security check. Create the three new test members before the run (a BD connector prompt, or Stacey by hand), and start the test at the first DELA screen.
- Tell the agent which email must show in the account menu before step 1, and make it stop if another account is signed in (sign out of the website first).
- Possible small change: show "Signed in as <email>" on Get started and Home, so a tester sees the account at once (the tester asked for it).
