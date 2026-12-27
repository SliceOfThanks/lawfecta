# Feature brief: promotions on the Profile and a Promotions tab

Step: 112   Spec references: step 18 part 2 (the full profile page, setting bd.promotions_data_id), step 83 (the Promotions page for attorneys), 0210 (article writing, the same pattern)
Status: questions answered by Claude (acceleration mode), built and tested; website addresses reported by the website connector 2026-12-11

## Who
Freelancers and agency owners (the freelancer side). Adding a promotion: Freelancer Pro and Business in DELA, on a website plan that allows the Promotion post type (Pro 8, Agency Business 9, and the lifetime plans 10 and 11). Free and Plus see which plan adds promotions. Attorneys read promotions; they never get the card or the add button.

## What
Stacey 2026-12-10: "we need to have the ability here for freelancers/agencies to add promotions - we have the functionality but it isn't here. Also need a tab on the Preview profile for them to add a promotion. If they do not have any promotions listed attorneys do not see the tab but freelancers do so they can access it."
- Profile, Public profile tab, bottom of the page: a "Your promotions" card under "Your articles", with "Add a promotion on the Lawfecta website", "Manage my promotions" and "See my promotions on my profile".
- The profile page (Preview profile): a "Promotions" tab after Services, with the count, e.g. "Promotions (1)". While editing their own page the member always sees it, with the add button and "You have no current promotions. Attorneys do not see this tab until you add one." Attorneys, and "Preview as attorney", see the tab only when there is a current promotion.
- Promotions no longer repeat at the bottom of the Services tab. The Overview's "See promotions" button now opens the Promotions tab (it opened Services before).

## Where
DELA Profile (https://www.lawfecta.co/dela?tab=profile), the profile page (Preview profile, and Talent for attorneys), the claim page (example promotions now sit in their own tab). The promotion itself is written on the Lawfecta website's own Promotion form (post type 7). DELA does not post to the website.

## When
Any time. A promotion shows on the profile when DELA reads the website (each time a profile opens) and on the attorney Promotions page within posts.refresh_minutes. It leaves on its end date.

## Why
Promotions give attorneys a reason to invite a freelancer now, and the attorney Promotions page (step 83) only has offers if freelancers can find where to add them. Today the only way in was the website dashboard, which members no longer see (DELA-No-Website-Dashboard).

## How it could go wrong
- A wrong website address: the addresses come from the website connector's read-only report of 2026-12-11 (/account/promotions/add, /account/promotions/view). If a setting is emptied, its button hides; with neither address the card says "Adding a promotion from here is being set up" and still offers "See my promotions on my profile".
- A member on DELA Pro given by the Team but on a website plan that refuses promotions (Free 3, Plus 7): the last sign-in's website plan is checked (bd.promotions_no_bd_plans), so they get the upgrade note, not a button that fails on the website.
- An attorney seeing an empty tab: the tab is filtered out unless there is a current promotion or the member is editing their own page.
- The website does not answer: the member sees "The promotions could not be read from the website just now." in the tab; attorneys see no tab.
- Contact details in a promotion: already removed when shown (step 67, profile_contact_rule).
- Two sides: the card and links exist only on the freelancer side; an attorney session never gets them (tested).

## Help article
"Add a promotion to your profile" (docs/help/articles/freelancer/add-a-promotion.md), audience freelancer, switch fl_promotions, wave 22 (migration 0291_help_promotions.sql).

## Settings and switches it uses
- Switch fl_promotions (off until release, then "Access list", then "Everyone" after Stacey's check).
- bd.promotions_write_path /account/promotions/add and bd.promotions_manage_path /account/promotions/view (website connector 2026-12-11).
- bd.promotions_plans ["fl_pro", "fl_business"]; bd.promotions_no_bd_plans [3, 4, 5, 6, 7, 12, 13, 14, 15, 16, 17] (connector 2026-12-11; plans 8, 9, 10, 11, 18 and 19 may publish); bd.promotions_data_id 7 (step 18); usage.upgrade_url.

## Questions to make it better (answered by Claude, acceleration mode; Stacey may ask for a revision)
1. Add the promotion inside DELA or on the website? Answer: on the website, like articles. The website already has the Promotion post type, its plan rules and its expiry; a DELA copy would be a second source of truth.
2. Which plans may add one? Answer: Pro and Business, from Stacey's BD plan settings of 2026-11-10 (Decision Sheet: "Promotions and Videos need Pro").
3. Where does the card go? Answer: right under "Your articles" at the bottom of the Public profile tab, so the two website-written parts sit together.
4. Should "Preview as attorney" hide an empty Promotions tab? Answer: yes, it shows the page exactly as an attorney gets it.
5. Keep promotions inside the Services tab as well? Answer: no, they move to their own tab so nothing shows twice; the Overview keeps "Current promotion" with a button to the tab.
6. Where does the tab sit? Answer: after Services, since a promotion is an offer on a service.
7. Should DELA draft promotions with AI, like articles? Answer: not now. A promotion is a title and two lines; offered later if members ask.
8. Release before the website addresses are known? Answer: no. Stacey's website connector reported them on 2026-12-11 (read only): /account/promotions/add and /account/promotions/view, and which plans may publish.

## Success looks like
- A Pro freelancer sees the card with both buttons; they open the website in a new tab.
- "See my promotions on my profile" opens the Promotions tab with the promotion and the same add button.
- A freelancer with no promotion sees the empty tab while editing; "Preview as attorney" has no Promotions tab.
- A Plus or Free freelancer sees "comes with the Pro membership" and "Upgrade on the Lawfecta website".
- An attorney sees no card, and sees the Promotions tab only on a freelancer who has a promotion, with no add button.
- Tests: tests/pw/promotions-card-test.js (17 checks), supabase/tests/promotion_links_test.sql, supabase/functions/api/categories_test.ts (step 112 part), and the updated categories-test.js and claim-page-test.js.

## AI review (issue 53, ab8c6c0..47411bd) and what was done
- Must fix, the help article was written into the released migration 0256 (its wave was still 13): fixed. The article is wave 22 in 0291_help_promotions.sql, and 0256 is back exactly as released.
- Must fix, the Promotions tab was not behind its switch: fixed. GET /freelancers/profile sends promotions_tab (the viewer's fl_promotions switch). With it off, the page is as before: no Promotions tab, promotions inside Services, "See promotions" opens Services. The claim page is unchanged. tests/pw/promotions-card-test.js now opens a profile with the switch off.
- Should fix, the "could not be read" tab showed with the switch off: fixed (it now needs the switch). Added a browser test for both website addresses emptied ("being set up"). The website-down case is covered by the existing API test of the profile page (promotions_ok false); no browser test, because the test website stand-in cannot fail one member's posts only.
- Worth knowing, the help article promised contact details are removed (that depends on profile_contact_rule): reworded to "Do not include contact details".
- Worth knowing, a member with no recorded website plan gets the button, and an unknown new website plan is allowed: kept on purpose, the same rule as articles (0210). Every page load signs in again and records the website plan, so "unknown" only happens for a member who has not opened DELA since the sign-in record began; the website refuses them with its own message. If Stacey adds a website plan without promotions, bd.promotions_no_bd_plans needs it (Admin, Settings).
- Worth knowing, pilot check numbers clashed with "112-1 to 112-2" of the playbooks step: renamed 112p-1 to 112p-3 and moved below that table.
