# Feature brief: the website's search results page sends everyone to Talent in Dela AI

Step: website head script (no Dela AI release, no step number, no migration)   Spec references: docs/STACEY_NO_WEBSITE_DASHBOARD.md, widgets/DELA-No-Website-Dashboard.html
Status: questions answered by Stacey 2026-12-21, built 2026-12-21

## Who
Everyone who opens www.lawfecta.co/search_results: visitors who are not logged in, attorneys, freelancers and agencies, on every plan.

## What
Stacey 2026-12-21: "this page should be redirected to https://www.lawfecta.co/dela?tab=talent" and "no one should access /search_results". Done means: nobody can stay on the website's search results page; each person lands on /dela?tab=talent.

## Where
- widgets/DELA-No-Website-Dashboard.html, version 1.3.0: the script in the website's head code box (Design Settings, Custom CSS / HEAD). It already sends the website's account pages to /dela.
- Nothing in Dela AI (app, admin, api, database) changes.

## When
On every page load of the website. The page is hidden first, then replaced, so the search results do not flash and Back skips them.

## Why
Finding a freelancer happens in Dela AI's Talent page. The website's own search results page is a second, older way that shows listings outside Dela AI.

## How it works
- /search_results in any letter case, with or without a slash at the end, with or without search words in the address, goes to /dela?tab=talent. The search words are dropped.
- Every link on any website page that points to /search_results is changed to /dela?tab=talent, also one added after the page loaded. The live page had 12 such links and 2 search forms on 2026-12-21.
- A search form that sends to /search_results still loads that address; the script then sends the visitor on.
- Only this exact address. A page with a longer name and other directory pages with their own addresses stay open.

## How it could go wrong
- A visitor who is not logged in lands on the card "Log in to use Dela AI". Its "Log in to Lawfecta" button opens /login without the Talent address, so after login they land where the website sends every member. Stacey 2026-12-21: everyone goes, logged in or not.
- A freelancer has no Talent page. Dela AI shows what it already shows for that address, the card "This page is for attorneys" with "Go to Home" (app/dela-app.js wrongSideView); Stacey 2026-12-21: nothing changes there.
- A browser with scripts turned off, and a search engine that does not run scripts, still see the search results page. Closing it for them needs a website setting (a redirect on the server), which the website connector would have to find.
- Search engines may drop the search results page from their results over time, because it now leads to a login page.
- The branch claude/optimistic-turing-hqpq32 (step 123, on hold since 2026-12-13) holds an older, different copy of this script. If that step is released, it must first take version 1.3.0, or it would undo this.
- The head box could end up with two copies. The connector prompt asks for a replacement and a report that there is one copy.

## Help article
None. No Dela AI screen changes and no help article names the search results page.

## Settings and switches it uses
None. No business number is involved.

## Questions to make it better
1. Q: Do visitors who are not logged in go too? A (Stacey 2026-12-21): yes, "no one should access /search_results".
2. Q: Where do freelancers land, since they have no Talent page? A (Stacey 2026-12-21): the same address; "we do not need to change anything there".
3. Q: /dela?tab=talent or plain /dela? A (Stacey 2026-12-21): /dela?tab=talent for everyone.
4. Q: Change the links that point to /search_results as well? A (Claude): yes, as the script already does for the account pages, so nobody loads the closed page first.

## Success looks like
- tests/pw/no-website-dashboard-test.js passes (86 checks, as written and on one line), in GitHub Tests.
- After the install, Claude opens https://www.lawfecta.co/search_results in a real browser and lands on https://www.lawfecta.co/dela?tab=talent, and the page source shows version 1.3.0.
