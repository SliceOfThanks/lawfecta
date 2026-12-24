# Feature brief: the Admin plan opens the website's /account pages (fix)

Step: fix, 2026-12-24   Spec references: none (website head script DELA-No-Website-Dashboard, steps 101 and 107b)
Status: questions answered by Claude (acceleration mode), built, NOT installed: Stacey 2026-12-24 "do not release until i confirm ok"

## Who
The Lawfecta Team, through a website member on membership plan 4, "Admin - Blog Author". Today that is one member: Team Lawfecta (website member 2387). No attorney or freelancer plan is touched.

## What
In the website's admin area, "Login To Create Post" logs in as Team Lawfecta and opens an /account page to write the post (Attorney Resources, Paralegal Courses, Event, Website Blog Article). The head script sent every /account page to /dela, so the post page never opened. Done means: a member on plan 4 opens every /account page as the website draws it, and every other member still goes to /dela.

## Where
- The website's head code box (Design Settings, Custom CSS / HEAD): widgets/DELA-No-Website-Dashboard.html, version 1.4.0.
- A new website widget, widgets/DELA-Plan-Flag.php (1.0.0), placed on the /dela page above DELA-App. It prints one line that sets window.dela_bd_plan to the logged-in member's plan number ("0" when nobody is logged in), and nothing else.
- No change in Dela AI itself: no app, admin or api code, no migration, no switch.

## When
A member opens an /account page. The script cannot know the plan on that page, so the first time after a login the page goes to /dela as before; there DELA-Plan-Flag says the plan, and a member on plan 4 is sent straight back to the page that was asked for. The browser then remembers the plan for that login until the login or logout page is opened, or until /dela says another plan.

## Why
The Lawfecta Team publishes the website's posts through this account. Without it nothing can be posted from the admin area.

## How it could go wrong
- The Team logs in as another member in the same browser: the plan is remembered together with the login the browser holds, so the other member goes to /dela.
- The member's plan is changed away from 4: the next visit to /dela forgets it.
- A member writes the plan into their own browser by hand: they see the website's own dashboard and nothing more. The website itself still decides who may post (the plan's "Can Post" list).
- The browser keeps nothing (storage off): the member lands on /dela once, with no circle. The post pages do not open in such a browser.
- DELA-Plan-Flag is not installed, or removed: everything behaves as version 1.3.0.
- /search_results still goes to Talent for everyone, plan 4 included.

## Help article
None. Members see no change, and the Team's steps in the website admin area are the same as before.

## Settings and switches it uses
None in Dela AI. The list of website plans is one line at the top of the head script (admin_plans, now plan 4). It is a website plan number, not a price, fee, limit or deadline.

## Questions to make it better
1. Should a member on plan 4 see the whole website dashboard with its left menu? Answer (Claude): yes, it is needed to manage posts.
2. Should /search_results still go to Talent for plan 4? Answer (Claude): yes, unchanged.
3. Should the owner account get /account too? Answer (Claude): no, plan 4 only, as Stacey wrote ("ONLY ADMIN").
4. Who checks it for real as Team Lawfecta? Open: it is Michelle's working login, so no check file names it. Proposed: Stacey or Michelle clicks "Login To Create Post" once after the install (pilot check ADMIN-ACCT-1).

## Success looks like
- tests/pw/no-website-dashboard-test.js: plan 4 opens the post pages and every other /account page with the menu, a member on another plan and a visitor go to /dela, the plan is forgotten on login, logout and a plan change, a wrong back address is never followed, no circle.
- tests/php/plan_flag_test.ts: the widget prints the plan number only.
- On the site: "Login To Create Post" for Attorney Resources opens the page to write the post.
