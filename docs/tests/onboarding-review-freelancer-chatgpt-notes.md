# Onboarding review, freelancer: run 1 (2026-11-30)

Not part of the prompt. 28 of 29 steps PASS (step 8, typing a Social Security number, was not run), 15 suggested changes.

## Checked against the database
- Finding 1 ("another member's attorney onboarding at 1:48 PM"): the same cause as in the agency run. The three runs shared one browser; at that time the browser was logged in to the website as the attorney test account (member 715). Member 713's own data was untouched and came back when it signed in again. No details crossed accounts. See onboarding-review-agency-chatgpt-notes.md.

## Fixed in the final pass (e2b0e55)
2 (the floating buttons are moved off the menu; not seen on the live page yet), 3 (the hint names ID numbers, account numbers and passwords), 6 (the step line names the screen on a narrow window; a closed step says why), 7 (errors under their box, marked), 8 (Undo for a removed service), 9 (the rewrite shows it is working, and can be undone), 11 (the last screen's wording once the check has passed; "Usual hours" is gone from the path), 12 (Lawfecta's AI is the main button), 13 ("Skip to main content").
And from the code review: the LinkedIn address is cleaned and a refused one keeps the member on the screen; a second draft asks first; skills are not published unseen; a service without a name is pointed at.

## The website's own pages (need a prompt for Stacey's website connector)
4 ("CHECK YOUR EMAIL NOW"), 5 (the three consent boxes are named "1", "2", "3" for a screen reader), 15 (what the free plan includes).

## Not changed
10 (help tips and the picture picker on the Profile page), 14 (a notice for two services with nearly the same name; no clipboard code exists in the path, the "Describe it in my own words" card only fills the box).
