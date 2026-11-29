# Feature brief: Team help in the admin area

Step: admin help (2026-11-29)   Spec references: step 98 (To do), step 96b-2 (help addresses), step 96a to 96c (guided paths), step 93 (six-hour check), Release Control
Status: questions answered (acceleration mode, Claude's recommended answers below)

## Who
The Lawfecta Team in the admin area (DELA-Admin): owner, reviewers and support for the checks, finance for Jobs and Release Control. Members never see it.

## What
A person new to the Team opens a page and understands, in under a minute, what the page is for, what each main button does, what the member sees after, and the mistake to avoid.

## Where
A "How this page works" button at the top of six admin pages: To do, Verification, Agencies, Tech catalog, Jobs and Release Control. It opens a numbered list of 6 or 7 lines. The Guide page gets a section "Help on each page" listing the six topics.

## When
Always there for anyone who can open the page. Closed at first; the browser remembers open or closed for each page.

## Why
More people will do checks as the pilot grows. Plain help on the page means fewer wrong decisions (a license verified on an unconfirmed email, a wrong help address confirmed for every firm) and fewer questions to Stacey.

## How it could go wrong
- A button or card name in the help does not match the screen: the names were copied from the code, and the test checks two names per page against the page itself.
- The help goes stale when a page changes: the words sit in one place (TEAM_HELP in admin/dela-admin.js), next to the page code.
- The browser keeps no choices (private window): the panel then just starts closed each time.

## Help article
None for members. This is admin-only help and does not touch the member Help Center (docs/help, help_articles), which another line of work owns.

## Settings and switches it uses
None new. The To do help names the setting verify.target_business_days, which the page already uses. No switch: the help shows only inside the admin area, which only the Lawfecta Team can open.

## Questions to make it better
1. One panel per page, or a "?" on every button? **One closed panel at the top per page**, so the page stays as it is for people who know it.
2. Open at first for new Team members? **Closed at first**; the browser remembers each page.
3. Which pages? **The six named above**, where decisions reach members or where numbers need reading.
4. A database copy of the words so they can change without a release? **No**: a release changes them, which keeps them checked against the screen.

## Success looks like
tests/pw/admin-help-test.js: as an owner, each of the six pages shows "How this page works", it opens and closes, two names per page are on the screen, the choice is remembered per page, the Guide lists the six; a member who is not on the Team sees "Lawfecta Team only".
