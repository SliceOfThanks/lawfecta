# Release hand-off: promotions on the Profile and a Promotions tab, version step 112 (promotions)

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: freelancers and agencies add promotions from their Profile page, and the profile has a Promotions tab
- Version: step 112 (promotions)
- Where: Live (www.lawfecta.co)
- For: freelancers and agency owners (the freelancer side)
- Switch: "Your promotions on the Profile and the Promotions tab" (fl_promotions), on "Access list" at release (the test accounts and the Lawfecta Team). Members get it when the Lawfecta Team sets it to Everyone.
- In short: A new card, "Your promotions", at the bottom of the Profile page opens the Lawfecta website's own pages to add and manage promotions. The profile has a new "Promotions" tab after "Services". Attorneys see that tab only when the freelancer has a current promotion; the freelancer always sees it on their own profile so they can add one. Adding promotions comes with the Pro membership or higher on the website; Free and Plus members see an upgrade note.
- Page: Profile (https://www.lawfecta.co/dela?tab=profile), card "Your promotions" at the bottom of the "Public profile" tab

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create

### Add a promotion to your profile
- Category: Freelancer FAQs
- Section: DELA: Profile and matching
- Place in the order: after "Draft an article with DELA" (place 14, next to "Write a community article in DELA")
- For: freelancers
- File in this project: docs/help/articles/freelancer/add-a-promotion.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/cool-brown-xl1x9t/docs/help/articles/freelancer/add-a-promotion.md)

Summary line: Post an offer for attorneys, such as a discount on a first project. It shows on your profile under Promotions until its end date.

## What this guide covers
How to add a promotion on the Lawfecta website from your Profile page, where attorneys see it, and who can add one.

## What it is
A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You add it on the Lawfecta website. DELA shows your current promotions on your profile, in the **Promotions** tab, and on the Overview under "Current promotion".

The **Your promotions** card on your Profile page has the buttons that open the website's promotion pages.

## Why you would use it
- An offer gives an attorney a reason to invite you now.
- Attorneys also find promotions on the Promotions page under Talent.
- A promotion ends by itself on its end date, so you never leave an old offer up.

## How to use it
1. Open **Profile**. Stay on the **Public profile** tab and scroll to the bottom of the page, past **Profile documents**, to the **Your promotions** card.
2. Click **Add a promotion on the Lawfecta website**. The website opens in a new tab.
3. Fill in the website's form: the title, the text, a code if you have one, and the end date. Save it there.
4. Come back to DELA with "Back to DELA" at the top of the website, or by closing the tab.
5. Click **See my promotions on my profile** to open your profile on its **Promotions** tab. A new promotion shows there, usually within the hour.
6. To change or remove a promotion, click **Manage my promotions** in the same card.
7. Click **Preview as attorney** at the top of your profile to see the page as an attorney does.

## The goal
A current offer that attorneys see on your profile and on the Promotions page, ending on the date you chose.

## Use it to full capacity
- Make the title say the offer: "10% off your first discovery project" reads better than "Special offer".
- Give an end date. An offer with a date gets attention sooner, and the promotion leaves your profile on that day.
- Keep it to one or two promotions at a time. The Overview shows the first two.
- Say who it is for, such as new clients or a type of matter.

## Rules and common mistakes
- Adding promotions comes with the Pro membership or higher on the Lawfecta website. On Free or Plus, the card says which membership adds them and has an **Upgrade on the Lawfecta website** button.
- Do not include contact details: no phone numbers, email addresses or links. Attorneys reach you through Lawfecta.
- No client names or confidential client information.
- A promotion is an offer, not an agreement. The price and scope of a job are still agreed in the proposal and the agreement.
- Attorneys do not see the **Promotions** tab until you have a current promotion. You always see it while editing your profile, so you can add one.

## If something goes wrong
- **The new promotion is not on your profile:** DELA reads the website about once an hour. Check again later, and check that the end date has not passed.
- **The card shows an upgrade note:** your membership on the Lawfecta website does not include promotions.

## Related
- [Your profile and how attorneys see it](the article "Your profile and how attorneys see it")
- [Services and prices](the article "Services and prices that win work")

## 4. Articles to revise
None.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
None.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (one new file, add-a-promotion.md; the other changed article, "Write a community article in DELA", belongs to step 117 and is in its own hand-off).
- [x] Every button and box name matches the screen (checked against app/dela-app.js and shared/dela-core.js).
- [x] Every number comes from settings and matches config/decisions.json (bd.promotions_plans: Pro and Business).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py).
- [x] Every screenshot shows the released version (none).
