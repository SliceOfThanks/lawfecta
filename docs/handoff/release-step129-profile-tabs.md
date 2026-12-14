# Release hand-off: the freelancer and agency Profile page in tabs, version step-129

Written 2026-12-14. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

**When to make these changes: on the same day the switch profile_tabs goes to "Everyone", not before.**
Today the switch is at "Lawfecta Team only", so members still see the old Profile page. The ten revised
articles below (help wave 60, migration supabase/migrations/0501_help_profile_tabs.sql) go live in Dela AI's
own Help Center only when Stacey turns profile_tabs to "Everyone". Change the FAQ help center and HelpCrunch
that same day, so all three say the same thing as the screen members see.

## 1. What was released
- Feature: the freelancer and agency Profile page in tabs. Services, articles, promotions and reviews each have their own tab, and "Profile documents" is the last item of the "Profile sections" menu.
- Version: step-129 (commit <COMMIT>)
- Where: Live, Lawfecta (www.lawfecta.co), for admin testing only
- For: freelancers and agency owners (agency members with a freelancer profile see the same page). The attorney Profile page is unchanged.
- Switch: profile_tabs, set to "Lawfecta Team only". Its label on the admin Switches page is "Freelancer Profile page: Services, Articles, Promotions and Reviews tabs, Profile documents in the menu (step 129)". If the Switches page shows the same label ending in "(step 127)", it is the same switch: the step was renumbered from 127 to 129 before release.
- In short: The Profile page has a row of tabs at the top: "Public profile", "Matching & verification", "Meeting schedule" (when meetings are on), "Services", "Articles" and "Promotions" (when the member's account has them) and "Reviews". The "Services" tab holds the card "Your services" with its own button "Save services and update my directory listing" (it reads "Save services" when the directory listing is updated from the member's other workspace); the button saves the whole profile and says so. On the "Public profile" tab the menu item "Services & skills" is now "Skills & tools", and "Profile documents" is the last menu item, right under "Contact details (optional)". Nothing is left at the bottom of the "Public profile" tab: articles, promotions and reviews moved to their tabs, and the team-prepared items in "Prepared for your listing" are split between the top of the "Articles" tab and the top of the "Promotions" tab.
- Page: Profile, https://www.lawfecta.co/dela?tab=profile

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 10
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 1 (replace one picture, used in two articles)

## 3. Articles to create
None

## 4. Articles to revise

How to read the placement lines below. "Category" and "Section" are the HelpCrunch names this project uses
(tools/helpcrunch_export.py). "In Dela AI's Help Center" is the group the article shows under in DELA's own
Help Center (Help page). Three articles (Claim your Lawfecta listing, Add a promotion to your profile,
Dela AI helpers for freelancers) have no HelpCrunch section in this project yet: if they are already in the
outside knowledge base, change them where they are; if they are not there, skip them, because they show in
DELA's own Help Center.

### Freelancer quick start: your first week
- Category: Freelancer FAQs
- Section: Dela AI: Getting started
- In Dela AI's Help Center: Start here
- File in this project: docs/help/articles/freelancer/quick-start-freelancer.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/quick-start-freelancer.md)
- Why: services with prices moved out of the form into their own "Services" tab, with their own Save button.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. **Complete your profile.** Open **Profile** and fill in the required items: headline, summary, services with prices, experience, software, time zone and hours. Dela AI can draft them from a few lines, your LinkedIn About or a resume. | 1. **Complete your profile.** Open **Profile** and fill in the required items: headline, summary, services with prices, experience, software, time zone and hours. Dela AI can draft them from a few lines, your LinkedIn About or a resume. Services with prices have their own **Services** tab in the row of tabs at the top of the page, with its own Save button, **Save services and update my directory listing**. |

Steps added or removed: None. The picture under step 1 is replaced (see section 7).

### Your profile and how attorneys see it
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/your-live-profile.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/your-live-profile.md)
- Why: the page now has tabs for services, articles, promotions and reviews; "Profile documents" is in the menu; the article now says how each part saves.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | Your profile has a public part, **Public profile**, with your summary, services, experience and work hours. Attorneys see it in Talent. | Your Profile page has a row of tabs at the top: **Public profile** (your summary, skills and tools, experience, work hours and profile documents), **Matching & verification**, **Meeting schedule** when meetings are on, **Services** (your services and prices), **Articles** and **Promotions** when your account has them, and **Reviews**. Attorneys see your public profile, services, articles, promotions and reviews in Talent. |
| How to use it, step 1 | 1. Open **Profile** and use **Profile sections** on the left to move between sections. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). On the **Public profile** tab, use **Profile sections** on the left to move between sections. The last one, **Profile documents**, is right under **Contact details (optional)**. |
| How to use it, step 2 | 2. Edit a section and save it. Each section saves on its own. | 2. Edit a section, then click **Save and update my directory listing** under the form. Profile documents save on their own when you upload them or change who sees them, so that section has no Save button. |
| How to use it, step 3 | 3. Click **Preview profile** to see it exactly as attorneys do. | 3. For your services and prices, click the **Services** tab at the top and use **Save services and update my directory listing** there. For articles, promotions and reviews, click the **Articles**, **Promotions** or **Reviews** tab. |
| How to use it, step 4 | 4. The card **Visibility & publishing** shows whether attorneys can see you now. | 4. Click **Preview profile** to see it exactly as attorneys do. |
| How to use it, new step 5 | (no step) | 5. The card **Visibility & publishing** shows whether attorneys can see you now. |
| Use it to full capacity, second line | - Add work samples and articles to show your work. | - Add work samples in **Profile documents** and articles in the **Articles** tab to show your work. |

Steps added or removed: one step added. The steps are now five: new step 3 is "For your services and prices, click the **Services** tab at the top and use **Save services and update my directory listing** there. For articles, promotions and reviews, click the **Articles**, **Promotions** or **Reviews** tab." The old steps 3 and 4 become steps 4 and 5, with the same text.

### Services and prices that win work
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/services-and-prices.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/services-and-prices.md)
- Why: services moved from the menu item "Services & skills" into their own "Services" tab with the card "Your services" and its own Save button; the menu item is now "Skills & tools".

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **Services** on your profile list what you do, for whom, and a price from and to, per job or per hour. | **Services** on your profile list what you do, for whom, and a price from and to, per job or per hour. They have their own **Services** tab on your Profile page, with the card **Your services**. |
| How to use it, step 1 | 1. Open **Profile**, then **Services & skills** in **Profile sections**. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Services** tab in the row of tabs at the top of the page, to the right of **Matching & verification** (and of **Meeting schedule**, when you have it). The card **Your services** is in that tab. |
| How to use it, step 2 | 2. Click **Add a service**. Fill in **Service**, **For whom** and the price range. | 2. Click **Add a service** under the list. Fill in **Service**, **For whom** and the price range: type the prices in the boxes after **From $** and **to $**, then choose **per job** or **per hour**. |
| How to use it, step 3 | 3. Remove a service with **Remove**. | 3. Remove a service with **Remove**, at the end of its price line. |
| How to use it, step 4 | 4. Click **Save and update my directory listing**. Every save updates your public profile. | 4. Click **Save services and update my directory listing** under the list (it reads **Save services** when your directory listing is updated from your other workspace). It saves your whole profile, including any other unsaved changes, and updates your public directory listing. Until you save, "Unsaved changes" shows next to the button. |
| Use it to full capacity, new last line | (no line) | - Your tech tools and task skills are on the **Public profile** tab, in **Skills & tools** in the **Profile sections** menu on the left. |

Steps added or removed: None

### Ask past clients for reviews
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/past-client-reviews.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/past-client-reviews.md)
- Why: the card "Your reviews" moved from the bottom of the "Public profile" tab into its own "Reviews" tab.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **Ask a past client for a review** in the card **Your reviews** sends a past client a one-time link to review you. | **Ask a past client for a review** in the card **Your reviews**, in the **Reviews** tab of your Profile page, sends a past client a one-time link to review you. |
| How to use it, step 1 | 1. Open **Profile** and find the card **Your reviews**. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Reviews** tab, the last tab in the row at the top of the page. The card **Your reviews** is in that tab. |
| How to use it, step 2 | 2. Under **Ask a past client for a review**, fill in **Their name** and **Their work email**. | 2. Near the bottom of the card, under **Ask a past client for a review**, fill in **Their name** and **Their work email**. |

Steps added or removed: None

### Write a community article in Dela AI
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/write-a-community-article.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/write-a-community-article.md)
- Why: the card "Your articles" moved from the bottom of the "Public profile" tab into its own "Articles" tab. The limits are now read from the settings, so two numbers read differently: 20000 characters (was 20,000) and 5120 KB (was 5 MB).

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). On the **Public profile** tab, scroll down to the **Your articles** card near the bottom. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Articles** tab in the row of tabs at the top of the page, to the right of **Services**. The **Your articles** card is in that tab. |
| How to use it, step 9 | 9. Once the Lawfecta Team approves it, it shows as **Published**, and it is on the Lawfecta website and on your profile. Open **Your articles** again to see the new status. | 9. Once the Lawfecta Team approves it, it shows as **Published**, and it is on the Lawfecta website and on your profile. Open the **Articles** tab again to see the new status. |
| How to use it, step 10 | 10. To change an article later, go back to **Your articles**, click **Edit** next to it under "My articles", make the change and click **Publish changes**. The Lawfecta Team checks your changes too, so the article shows as **Waiting for review** again until they approve them. | 10. To change an article later, go back to the **Your articles** card in the **Articles** tab, click **Edit** next to it under "My articles", make the change and click **Publish changes**. The Lawfecta Team checks your changes too, so the article shows as **Waiting for review** again until they approve them. |
| Rules and common mistakes, the limits line | - An article can have up to 10 pictures and 5 videos, and be up to 20,000 characters long. It needs at least 40 characters before you can publish it. Each picture can be up to 5 MB, and you can upload up to 30 article pictures a day. | - An article can have up to 10 pictures and 5 videos, and be up to 20000 characters long. It needs at least 40 characters before you can publish it. Each picture can be up to 5120 KB, and you can upload up to 30 article pictures a day. |

Steps added or removed: None

### Draft a community article with Dela AI
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/draft-an-article-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/draft-an-article-with-dela.md)
- Why: the card "Your articles", where the drafting button sits, moved into the "Articles" tab.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **✦ Draft an article with Dela AI** sits in the **Your articles** card on your Profile page. You give a topic and a few points. Dela AI drafts a title and an article about how the work is done, from your points and your profile. You check it, change it and publish it yourself. | **✦ Draft an article with Dela AI** sits in the **Your articles** card in the **Articles** tab of your Profile page. You give a topic and a few points. Dela AI drafts a title and an article about how the work is done, from your points and your profile. You check it, change it and publish it yourself. |
| How to use it, step 1 | 1. Open **Profile** and scroll down to the **Your articles** card. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Articles** tab in the row of tabs at the top of the page. The **Your articles** card is in that tab. |

Steps added or removed: None

### Add a promotion to your profile
- Category: Freelancer FAQs
- Section: this project's HelpCrunch list (tools/helpcrunch_export.py) does not place this article in a section yet. Its step 112 hand-off placed it in "Profile and matching", after "Draft a community article with Dela AI". If it is already in the outside knowledge base, change it where it is.
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/add-a-promotion.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/add-a-promotion.md)
- Why: the card "Your promotions" moved from the bottom of the "Public profile" tab into its own "Promotions" tab. The article now says which "Promotions" tab is which: the one on your own Profile page (where you edit) and the one on your profile as attorneys see it.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You write it in Dela AI, in the **Your promotions** card on your Profile page, and Dela AI puts it on the Lawfecta website for you. Your current promotions show on your profile in the **Promotions** tab, on the Overview under "Current promotion", and on the Promotions page under Talent. | A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You write it in Dela AI, in the **Your promotions** card in the **Promotions** tab of your Profile page, and Dela AI puts it on the Lawfecta website for you. When attorneys open your profile, your current promotions show in its **Promotions** tab, on the Overview under "Current promotion", and on the Promotions page under Talent. |
| How to use it, step 1 | 1. Open **Profile**. Stay on the **Public profile** tab and scroll to the bottom of the page, past **Profile documents**, to the **Your promotions** card. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Promotions** tab in the row of tabs at the top of the page, just left of **Reviews**. The **Your promotions** card is in that tab. |
| How to use it, step 7 | 7. Click **See my promotions on my profile** to open your profile on its **Promotions** tab. You can also add, edit and remove promotions there. Click **Preview as attorney** at the top to see the page as an attorney does. | 7. Click **See my promotions on my profile** to open your profile as attorneys see it, on its **Promotions** tab. You can also add, edit and remove promotions there. Click **Preview as attorney** at the top to see the page as an attorney does. |
| Rules and common mistakes, the end date line | Unchanged on the screen: "Every promotion needs an end date, up to 365 days from today. You can have up to 5 current promotions at a time." The two numbers are now read from the settings, so nothing to change outside. | Same as the old wording. |
| Rules and common mistakes, last line | - Attorneys do not see the **Promotions** tab until you have a current promotion. You always see it while editing your profile, so you can add one. | - Attorneys do not see the **Promotions** tab on your profile until you have a current promotion. On your own Profile page the **Promotions** tab is always there, so you can add one. |

Steps added or removed: None

### Dela AI helpers for freelancers
- Category: Freelancer FAQs
- Section: this project's HelpCrunch list (tools/helpcrunch_export.py) does not place this article in a section yet. If it is already in the outside knowledge base, change it where it is. If it is not there, skip it: it shows in DELA's own Help Center.
- In Dela AI's Help Center: For freelancers
- File in this project: docs/help/articles/freelancer/dela-helpers-for-freelancers.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/freelancer/dela-helpers-for-freelancers.md)
- Why: the article helper sits in the "Your articles" card, which moved into the "Articles" tab.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| The list of helpers, under "For community articles" | - **✦ Draft an article with Dela AI** sits in the **Your articles** card on your profile. It drafts a title and an article from your topic and your own points. | - **✦ Draft an article with Dela AI** sits in the **Your articles** card in the **Articles** tab of your Profile page. It drafts a title and an article from your topic and your own points. |
| How to use it, step 8 | 8. **An article.** Open **Profile** and scroll down to the **Your articles** card. Click **✦ Draft an article with Dela AI**, give a topic and at least two points of your own, and let Dela AI write. Use **Copy title** and **Copy article** to take the draft to the Lawfecta website. | 8. **An article.** Open **Profile** and click the **Articles** tab at the top of the page. The **Your articles** card is in that tab. Click **✦ Draft an article with Dela AI**, give a topic and at least two points of your own, and let Dela AI write. Use **Copy title** and **Copy article** to take the draft to the Lawfecta website. |

Steps added or removed: None

### Ask Dela AI, start to finish
- Category: Platform Overview
- Section: Dela AI
- In Dela AI's Help Center: For every member
- File in this project: docs/help/articles/everyone/ask-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/everyone/ask-dela.md)
- Why: the article named the "Your articles" card as a place where Dela AI helps freelancers; that card is now in the "Articles" tab.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **Ask Dela AI** is a chat with Dela AI. It knows your profile and, if you choose, up to 3 of your Library documents. Attorneys use it to plan delegation, write processes and draft gigs. Freelancers have no Ask Dela AI page: Dela AI helps them on the Profile, on a proposal, under "Your articles" and at the top of the Help Center. An agency that hires has the page. | **Ask Dela AI** is a chat with Dela AI. It knows your profile and, if you choose, up to 3 of your Library documents. Attorneys use it to plan delegation, write processes and draft gigs. Freelancers have no Ask Dela AI page: Dela AI helps them on the Profile, on a proposal, with "✦ Draft an article with Dela AI" in the "Articles" tab of the Profile, and at the top of the Help Center. An agency that hires has the page. |

Steps added or removed: None

### Claim your Lawfecta listing
- Category: Platform Overview (it is for every member)
- Section: this project's HelpCrunch list (tools/helpcrunch_export.py) does not place this article in a section yet. If it is already in the outside knowledge base, change it where it is. If it is not there, skip it: it shows in DELA's own Help Center.
- In Dela AI's Help Center: For every member
- File in this project: docs/help/articles/everyone/claim-your-listing.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/help/articles/everyone/claim-your-listing.md)
- Why: the team-prepared articles and promotions in the card "Prepared for your listing" now wait at the top of the "Articles" and "Promotions" tabs. The article did not say where they were before; it now does.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| Use it to full capacity, new second line (after the line that starts "Freelancers and agencies: finish your profile") | (no line) | - Freelancers and agencies: if the Lawfecta Team prepared articles or promotions from your listing, they wait in the card "Prepared for your listing": articles at the top of the **Articles** tab of your Profile, promotions at the top of the **Promotions** tab. If your account has no Articles or Promotions tab, they show at the bottom of the **Public profile** tab. |

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots

| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Replace (new picture to be taken from the site after the switch goes to Everyone) | docs/images/help/quick-start-freelancer/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/eloquent-dijkstra-aofxkv/docs/images/help/quick-start-freelancer/1.png). In the HelpCrunch copy its file name is quick-start-freelancer-1.png. | "Freelancer quick start: your first week", under step 1. The same picture is also used in "Become match-ready" (Freelancer FAQs, Dela AI: Profile and matching), under step 1; that article's text did not change, but its picture is replaced too. | Numbered boxes on the "Headline" box and on "Summary" (tools/help_shots.mjs). The current picture shows the old layout: only three tabs ("Public profile", "Matching & verification", "Meeting schedule"), the menu item "Services & skills" and a "Test site" badge. The new picture must show the full row of tabs with "Services", "Articles", "Promotions" and "Reviews", and the menu item "Skills & tools". | Your Profile |

No picture file changed in docs/images/help in this release. The other Profile pictures (verify-your-license/1.png and firm-details/1.png) show the attorney Profile page, which did not change.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff 48e5ca4a916008042288fa1fab8a373c86601263: ten articles revised, none added, removed, moved or renamed, no picture file changed). The "revised:" lines in the articles' front matter are internal and are not listed.
- [x] Every button and box name matches the screen, checked against app/dela-app.js: the tabs "Public profile", "Matching & verification", "Meeting schedule", "Services", "Articles", "Promotions", "Reviews"; the cards "Your services", "Your articles", "Your promotions", "Your reviews", "Prepared for your listing", "Visibility & publishing"; the buttons "Save services and update my directory listing" (or "Save services"), "Save and update my directory listing", "Add a service", "Remove", "Write an article", "✦ Draft an article with Dela AI", "Add a promotion", "See my promotions on my profile", "Preview profile", "Send the request"; the boxes "From $", "to $", "per job", "per hour", "Their name", "Their work email"; the menu items "Skills & tools", "Contact details (optional)" and "Profile documents"; the note "Unsaved changes".
- [x] Every number comes from settings and matches config/decisions.json (the revised wording adds no number; "every {num:profile.availability_reconfirm_days} days" in the quick start is unchanged and is filled in from settings).
- [x] Every category and section name matches this project (tools/helpcrunch_export.py for HelpCrunch, and the Help Center groups in app/dela-app.js for Dela AI's own Help Center).
- [ ] Every screenshot shows the released version. Not yet: quick-start-freelancer/1.png still shows the old layout and is replaced after the switch goes to Everyone (section 7).

Note on the HelpCrunch copy: tools/helpcrunch_export.py cannot build the copy today, because seven guides from earlier releases have no section in it yet (add-a-promotion, claim-your-listing, dela-helpers-for-freelancers, draft-a-proposal-with-dela, independent-review-score, profile-and-public-page, refer-and-earn). Use the wording in section 4 of this document until they are placed.
