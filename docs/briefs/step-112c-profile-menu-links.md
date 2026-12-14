# Feature brief: Articles and Promotions in the profile menu

Step: 112c   Spec references: step 112b (docs/briefs/step-112b-promotion-editor.md)
Status: approved to build (Stacey 2026-12-14 approved the plan after seeing the mock-up https://github.com/SliceOfThanks/lawfecta/blob/4761b2ef577f9a1940717c1d16dbe29fc31258cf/docs/images/mockups/step-112b-4-proposal-promotions-in-the-menu.png)

## Who
Freelancers and agencies, every plan. Attorneys do not get these items.

## What
Stacey could not find the "Your promotions" card: it sits at the very bottom of the Profile page, under the long profile form. "Profile sections" on the left of the "Public profile" tab now ends with "Articles" and "Promotions". A click moves the page to that card and puts the focus on its heading.

## Where
Dela AI, Profile page (https://www.lawfecta.co/dela?tab=profile), "Public profile" tab, "Profile sections" menu on the left.

## When
Always there while the matching card is there: "Articles" with the articles switch, "Promotions" with fl_promotions.

## Why
A feature members cannot find is a feature they do not use. Promotions give attorneys a reason to invite a freelancer now.

## How it could go wrong
- An item with no card under it: each item is added only when its card is added, with the same conditions.
- Keyboard and screen reader users lose their place: the focus moves to the card's heading.
- The other menu items open a form section; these two only move the page, so they never change which form section is open.

## Help article
"Add a promotion to your profile" (Freelancer FAQs, "Dela AI: Profile and matching"), step 1 now says to click "Promotions" in "Profile sections". Help wave 65, migration 0525_help_profile_menu_links.sql.

## Settings and switches it uses
No new setting or switch. It follows the "articles_on" and "promotions_on" answers that already control the cards.

## Questions to make it better (acceleration mode, answered by Claude)
1. Put the items in the menu, or move the cards higher on the page? In the menu, as in the mock-up Stacey saw. The form keeps its place.
2. Include Articles too? Yes, it had the same problem.
3. Highlight the item as "current" after the click? No. "Current" belongs to the open form section, and the form does not change.

## Success looks like
- A freelancer sees "Articles" and "Promotions" at the end of "Profile sections"; a click brings the card into view.
- Attorneys see neither. With fl_promotions off, "Promotions" is gone.
