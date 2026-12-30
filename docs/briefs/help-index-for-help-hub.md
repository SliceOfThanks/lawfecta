# Feature brief: the public list of help articles for the website's Help button

Step: none (a small addition to the Help Center of step 99)   Spec references: Stacey's notes of 2026-12-30, docs/briefs/step-99-help-center.md
Status: built in acceleration mode (Claude answered its own questions, below)

## Who
Every visitor of Lawfecta (www.lawfecta.co), logged in or not, attorney, freelancer or agency, on any plan: they use the "Help" button the website shows in the bottom right corner of every page (the website widget "Lawfecta-Help-Hub", which this repository does not hold and does not change).

## What
The search box at the top of the Help panel, "Search the help center", should find the guides of the Dela AI Help Center. Until now it searched a typed-in list of 84 titles from the old help center. "Done" is: the widget loads one fixed address, gets every public guide with its title, its own link, its heading and a few search words, and a click on a result opens that guide.

## Where
- A new public address of the Dela AI server: https://ojshgsxgsypbywtqhkch.supabase.co/functions/v1/api/public/help-index.json
- The Help Center page of Dela AI, https://www.lawfecta.co/dela?tab=help, where each guide already has its own link: https://www.lawfecta.co/dela?tab=help&article=NAME
- No website widget, header or footer box is changed here. Stacey puts the address into the settings of the Help widget herself.

## When
The list is built when it is asked for, from the table the Help Center reads (help_articles). So there is no rebuild job: a guide the Team publishes, renames or unpublishes in the admin area (Help tab), a feature switch set to Everyone, and every release show in the list on the next request. A browser may keep its copy for one hour.

## Why
A search that finds the wrong help center sends members to guides for a product they do not use. With this list the Help button finds the same guides as the Help Center, with no search server and no list kept by hand.

## How it could go wrong
- A guide for a feature that is not open to everyone would tell the public about it. Only published guides are listed, and only when their feature has no switch or its switch is on for Everyone (not "Lawfecta Team", not the access list). While the Help Center switch itself is not on for Everyone the list is empty.
- Member data in a public file. The list holds title, link, heading and search words from the title's summary. No guide text, no names, no numbers of members, nothing from the admin area. Numbers in a summary are filled from settings, as on the page.
- A link that only opens the Help Center home. Each link names its guide; a test opens one.
- A visitor who is not logged in. The link shows the card "Log in to use Dela AI" with the button "Log in to Lawfecta". New: the guide is remembered in that browser tab, and the first Dela AI page after the log in opens it (the website sends every member to /dela after a log in). It is used once, and an address that names another page wins.
- A member in the other workspace (an attorney guide opened in the freelancer workspace). As before: "This article is for attorneys." with the button to switch workspace when the member has both.
- A guide whose feature is not on for this member, or that was unpublished since the list was read: as before, "This article is not available. It may have moved, or its feature is not on for you yet."
- Another website reading the list from its pages. The answer allows browsers on https://www.lawfecta.co only. The content is public anyway.
- Many requests. One short database read, cached by browsers for an hour; no login, no AI, no cost per request.
- The address changing. It holds no version, commit or date: it is a route of the server function, whose address is the project's.
- The headings in the list drifting from the page. A browser test compares the database's headings with the page's.

## Help article
None. Members see no new feature in Dela AI: the Help Center looks and works as before. The Help button belongs to the website.

## Settings and switches it uses
- help_center (existing): the list is empty unless it is on for Everyone.
- Each guide's own feature switch (existing): the guide is listed only while that switch is on for Everyone.
- No new switch: the list shows nothing a logged-in member cannot already read, and the website widget decides when to use it.
- No business number. The one-hour browser cache is the value Stacey's notes ask for.

## Questions to make it better (answered by Claude, acceleration mode)
1. Where does the file live? Answer: a public route of the server function, built on each request. A stored file would need a rebuild after every change in the admin Help tab; this needs none and cannot go stale.
2. What is "group"? Answer: the heading the guide sits under on the Help Center page: "Start here", "For every member", "For attorneys", "For freelancers", "For agency owners", "For agency teams", "Questions and answers".
3. Are guides for agency owners and agency teams public help content? Answer: yes, they are published guides any agency reads; they are listed.
4. What about guides for features on the access list or for the Lawfecta Team only? Answer: left out until the feature is on for Everyone.
5. What are the keywords? Answer: the words of the guide's summary, its address name and its page that the title does not already hold, without common words, under 200 characters.
6. What does a visitor who is not logged in get? Answer: the usual log in card, then the guide after the log in. Help guides stay for members: making them public is a decision for Stacey.

## Success looks like
- The address answers 200 with Content-Type application/json, Access-Control-Allow-Origin https://www.lawfecta.co and Cache-Control public, max-age=3600, with no login.
- It is a JSON array; every item has title, url, group and keywords and nothing else; every url is its own.
- A draft, and a guide for a feature that is off or not open to everyone, are not in it.
- A logged-in member who opens a url lands on that guide.
- A visitor who is not logged in sees the log in card, and after the log in the guide.
Tests: supabase/tests/help_public_index_test.sql, "help index" in supabase/functions/api/help_test.ts, the last part of tests/pw/help-test.js.
