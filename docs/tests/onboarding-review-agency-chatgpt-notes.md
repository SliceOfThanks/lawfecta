# Onboarding review, agency owner: run 1 (2026-11-30), stopped at step 3

Not part of the prompt. The run was done in the Claude desktop app's built-in browser, at the same time as the freelancer and attorney runs, in the same browser.

## What the report said
1. The new agency account (member 714) got the freelancer path, not the agency path.
2. After its website plan was changed to Agency Business, "Get started" opened the attorney path at step 3, filled in with "Avery Lindqvist", "Lindqvist Family Law PLLC" and the tools Clio, LawPay and DocuSign. Reported as one member seeing another member's details.

## What the database shows
- Member 714 has one DELA session, made at 13:44:40 Pacific and never used again, no guided path row, and a freelancer workspace on the free plan. DELA never served it an attorney page.
- Member 715 (the attorney run's account, made at 13:45:27 in the same browser) has new DELA sessions at 13:47:00 and 13:47:23, and its own attorney path reached step 3 at that time, with the details the attorney handoff told it to type.
- A DELA session is only made from the website's own signed pass for the member who is logged in to the website. So at 13:47 that browser was logged in to the website as member 715. The website keeps one login per browser: the attorney run's login replaced the agency run's.
- Conclusion: no details crossed between accounts. The agency chat was looking at the attorney account's own pages.

## Why the agency path did not open
The account was created with another email than the one in the file, so it was not on the test list and stayed on the free freelancer plan. A free sign-up does not start an agency trial; the file had said the listed test account gets the agency plan.

## Done
- The three accounts Stacey created (members 713, 714, 715) were put on the test list until 2026-12-14 (fl_pro, fl_business, att_pro). The READY copies 46 to 48 now carry those addresses.
- All three handoffs gained point 8b: one account per browser, and stop if another person's details show.

## Real findings to carry into the fix list
- On a narrow screen the "Support" button and the round chat button cover part of the bottom menu ("Home", "Projects").
- The website's sign-up pop-up says "CHECK YOUR EMAIL NOW" while its button continues without the email. It is the website's own text.
- The website's "Upgrade Required" dialog is in the page behind DELA. It is the website's own; to check with a screen reader.
- The free sign-up page does not say who the account is for (freelancer, agency or attorney), and there is no way to say "I run an agency" at sign-up or on screen 1.
