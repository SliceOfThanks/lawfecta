# Release hand-off: the new freelancer Profile page for everyone, version step 130g

Written 2026-12-22. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

This document replaces the earlier hand-offs for steps 130 (release-step130-profile-header.md) and 130c
(release-step130c-profile-menu.md), which were written while the page was open to the Lawfecta Team only and said to wait.
Use this one alone: the two new articles below hold their full, current text.

## 1. What was released
- Feature: the new freelancer Profile page, open to every freelancer and agency owner: a status banner with a five-milestone checklist, one "Profile sections" menu at the left, a simpler "Basics" card, and no Business phone, Website, Booking link or LinkedIn profile address box in the form
- Version: step 130g (release commit 4c63979975627e7ca56cd624fcea41ee3806937a, release record 61, api 262). It brings steps 128, 130, 130c, 130d, 130e and 130f to everyone.
- Where: Live (www.lawfecta.co)
- For: freelancers and agency owners (their own freelancer profile). Attorneys keep their Profile page as it was.
- Switch: profile_header, profile_menu and skills_layout, all three set to "Everyone" on 2026-12-22
- In short: a freelancer sees at the top of the Profile page whether attorneys can find them in Talent and what is left to do, and reaches every part of the profile from one menu. A freelancer's profile no longer has boxes for a phone number, a website, a booking link or a LinkedIn address, so attorneys reach freelancers through Lawfecta only.
- Page: Profile, https://www.lawfecta.co/dela?tab=profile

## 2. Summary of changes
- Articles to create: 2
- Articles to revise: 18
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 2

## 3. Articles to create

### Your Profile status banner
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- Place in the order: first in the section, before "Find your way around your Profile"
- For: freelancers and agency owners
- File in this project: docs/help/articles/freelancer/profile-status-banner.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/profile-status-banner.md)
- Summary line: The banner at the top of your Profile page says whether attorneys can find you in Talent, how many of its five milestones are complete and the one thing to do next. "View checklist" lists the milestones.
- Links: lines written as [Title](help:...) point to the Dela AI guide with that title. Point them to the same article in the outside knowledge base. A line written as ![...](shot:...) is a picture from section 7.

## What this guide covers
How to read the status banner at the top of your Profile page, open its checklist, and use its button to take the next step toward match-ready.

## What it is
The top of the Profile page shows "Account / Profile" (click **Account** to open Settings), the title **Edit profile**, and the buttons **Preview profile** and **Help**.

Just below sits the status banner. It has:
- A title: **Hidden from Talent**, **Visible in Talent**, **Matching paused** or **Checking status**.
- One sentence that says what is needed.
- A progress bar with how many milestones are complete, for example "4 of 5 complete".
- **View checklist**, which opens the checklist inside the banner: your milestones, each with its steps.
- One main button for the next step.

## Why you would use it
- You see at once, without scrolling, whether attorneys can find you in Talent.
- The main button always takes you to the next thing you can do.
- The checklist shows every step that is left, so nothing is missed.

## How to use it
1. Open **Profile**. Read the banner title at the top of the page. **Visible in Talent** means attorneys can find and invite you. **Hidden from Talent** means a step is still missing.
2. Click the main button on the right of the banner. It names the first thing you can do:
   - **Continue setup**: opens the first required profile item that is still empty, with the cursor in its box. When that item is your services, the button says **Add services**.
   - **Start the LinkedIn check**: opens the LinkedIn check, so you can ask the Lawfecta Team to check your LinkedIn profile.
   - **Review details**: your LinkedIn check needs a correction or is out of date. Open it, read the reason, fix it and send it again.
   - **Confirm availability**: your availability is not confirmed yet, or your last confirmation ran out. It opens **Your availability**.
   - **Update availability**: you chose **Not taking new work**. It opens **Your availability** so you can change your choice.
   - **View status**: the Lawfecta Team is checking your LinkedIn profile. There is nothing for you to do until they answer.
   - **Preview profile**: you are visible. It shows your profile the way attorneys see it.
   - **Contact support**: the Lawfecta Team paused matching on your account. It opens the support chat, or the Help page when the chat is not available.
   - **Retry**: Dela AI could not load your status. Click it to try again.
3. Click **View checklist** in the banner. The checklist lists five milestones, each with one row: "Profile information", "Services & skills", "Professional experience", "LinkedIn verification" and "Work availability". "Profile information" also holds your time zone, your hours a week and the profile agreement. A milestone shows only when your account has a step in it. The milestone that needs you now is highlighted and comes first, then the other milestones that are not done, then the done ones. Click **Hide checklist** to fold the checklist again.
4. Read the line under a milestone that is not done. It says what is next, for example "Next: Headline (2 of 7 done)". Under "Work availability" it says "Confirm you're taking new work." (with "Last confirmed" and the date when there is one), or "You've chosen not to take new work." when you chose **Not taking new work**. A milestone shows a green tick in a circle only when every step in it is done. The count in the banner counts the milestones, for example "4 of 5 complete".
5. Click the button at the end of a milestone. On a milestone that is not done it goes straight to the first step that is not done: **Edit** for a profile item opens that item and puts the cursor in its box, **Update availability** opens **Your availability**, and **Start the LinkedIn check**, **View status** or **Review details** opens the LinkedIn check. On a done milestone, **Edit** opens that part of your profile, and **View status** on "LinkedIn verification" opens the LinkedIn check.
6. A milestone that is not done and has more than one step has "Show 4 items" (the number is how many steps it has). Click it to see the milestone's steps, each in its own row with its own button, as in step 5. It then says **Hide items**: click it to fold the steps again.
7. To see every step at once, click **How matching works** at the bottom of the checklist, then click **Show all requirements** in it. Every milestone opens, with one row for each required profile item, one for "LinkedIn check passed by the Lawfecta Team" and one for "Availability confirmed in the last {num:profile.availability_reconfirm_days} days". It then says **Show milestones only**: click it to fold them all again.
8. In **Your availability**, click **Available for new work**, **Some hours only** or **Not taking new work**. The buttons in the banner only open these choices: your availability is saved when you click one of the three.
9. At the bottom of the checklist, click **How matching works** to read what match-ready means. Click it again to fold it.
10. Click **Help** at the top right of the page to open this guide beside the page. Click **Open in Help Center** in it to read the guide as a full page.

## The goal
The banner title says **Visible in Talent**, the sentence says "Attorneys can find and invite you." and the progress bar is full.

## Use it to full capacity
- Confirm your availability every {num:profile.availability_reconfirm_days} days to stay in Talent. When it runs out, the banner says "Confirm your availability so attorneys can find you.", the date you last confirmed it and the day it ran out.
- Click **Preview profile** after a change to see your profile the way attorneys see it.
- Opening and closing the checklist, a milestone or **Show all requirements** never saves anything and keeps what you have typed in the form below, so you can check a step halfway through an edit.
- The checklist opens by itself the first time you visit while steps are left. Otherwise it starts folded. Once you click **View checklist** or **Hide checklist**, it opens or stays folded that way each time you come back.
- When your availability is confirmed, the line under "Work availability" says "Good until" and the date it runs out.

## Rules and common mistakes
- Choosing **Not taking new work** takes you out of Talent until you change it. The banner then says "You've chosen not to take new work." and its button is **Update availability**.
- While the Lawfecta Team is checking your LinkedIn profile, the banner says "The Lawfecta Team is reviewing your information." Wait for their answer. You do not need to send the check again.
- The checklist lists only the items your own account needs, so another freelancer can have a different number of steps inside a milestone.
- Editing your profile does not lift a pause. When the banner says **Matching paused**, contact the Lawfecta Team.

## If something goes wrong
- **"Checking status" and "We could not check your status.":** Dela AI could not load your status. Click **Retry**. If it keeps happening, reload the page.
- **"Matching paused" and "Matching is paused on your account. Contact the Lawfecta Team.":** click **Contact support**.
- **"Your LinkedIn check needs a correction.", followed by the Lawfecta Team's reason when they gave one:** click **Review details**, fix what the reason names and send the check again.
- **"Your LinkedIn check is out of date. Renew it.":** click **Review details** and send the check again.
- **The banner still says "Hidden from Talent" after a change:** click **View checklist** and look for a milestone that is not done. Click **How matching works**, then **Show all requirements**, to see every step.

## Related
- [Become match-ready](help:become-match-ready)
- [The LinkedIn check](help:linkedin-check)
- [How matching works](help:how-matching-works)
- [Your profile and how attorneys see it](help:your-live-profile)
- [Find your way around your Profile](help:profile-menu)

### Find your way around your Profile
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- Place in the order: second in the section, after "Your Profile status banner" and before "Become match-ready"
- For: freelancers and agency owners
- File in this project: docs/help/articles/freelancer/profile-menu.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/profile-menu.md)
- Summary line: One menu at the left of your Profile page, "Profile sections", opens every part of your profile. An orange dot shows what still needs you, and Basics holds your photo, name, headline, summary, work hours and contact details.
- Links: lines written as [Title](help:...) point to the Dela AI guide with that title. Point them to the same article in the outside knowledge base. A line written as ![...](shot:...) is a picture from section 7.

## What this guide covers
How the **Profile sections** menu on your Profile page is laid out, what the marks next to its items mean, what is in **Basics**, how to save, and where each part of the page is now.

## What it is
With the new layout there is one menu at the left of the Profile page, headed **Profile sections**, in place of the row of tabs and the second menu. Click an item to open it on the right. The item that is open is highlighted. The top of the page stays the same: **Edit profile**, **Preview profile**, **Help** and the status banner.

The menu is one list, in this order. An item shows only when its feature is on for you.
- **Basics**
- **Services & skills**
- **Experience**
- **Work availability**
- **Meeting hours**
- **LinkedIn check**
- **Documents**
- Under the small heading "More": **Articles**, **Promotions** and **Reviews**.

Marks next to an item show how it stands:
- An orange dot: a required item there is still empty or not done yet. On **Work availability** it means your availability is not confirmed, or you chose **Not taking new work**.
- A green tick: on **Work availability**, your availability is confirmed. On **LinkedIn check**, the check passed.
- A grey clock on **LinkedIn check**: the check is in progress. The Lawfecta Team is checking it.
- Optional items, and items with nothing left to do, have no mark.

**Basics** holds, from the top:
- **Fill from listing**, at the top right. It fills only empty boxes from your Lawfecta listing, and nothing is saved until you save.
- Your photo, with your name and "Freelancer" beside it. Under your name, **Edit name** opens the **First name** and **Last name** boxes. They are already open when a name is missing.
- **Change photo**, at the right of your name. It opens **Upload another photo**, **Use the default picture** and "Or choose a ready-made picture", a set of pictures to choose from. With no photo yet it says **Add a photo**, it is already open, and the button in it is **Upload a photo**.
- **Headline** and **Summary** together, each with **✦ Write with Dela AI** at the right of its name.
- One line under **Summary**: "Your profile is public: anyone can open your Lawfecta directory page. Leave out client names, case details and confidential client information."
- The **Draft with Dela AI** box, headed "Let Dela AI draft your headline, summary and services".
- **Work hours & agreement**, a line you click to open. It holds your time zone, your usual hours, your hours a week, the states you will not work for and the profile agreement. It is already open when one of its required items is missing.
- **Contact details**, a line you click to open. It holds your company or agency name, your city and your state.
- **Save changes**, at the bottom right.

Where things are now:
- **Summary** is inside **Basics**, with **Headline**.
- Your time zone, hours a week and the profile agreement are inside **Basics**, under **Work hours & agreement**.
- Your contact details are inside **Basics**, under **Contact details**.
- Your categories, skills and tech tools, and under them **Your services** with your services and prices, are together under **Services & skills**.
- **Your availability** (**Available for new work**, **Some hours only** and **Not taking new work**) is under **Work availability**.
- The **LinkedIn check** card, and below it the card that counts your match-ready steps, are under **LinkedIn check**.
- **Your availability for meetings** is under **Meeting hours**.
- Your profile documents are under **Documents**.
- **Articles**, **Promotions** and **Reviews** each have their own item, under "More".

## Why you would use it
- Every part of your profile is in one menu, so you find each part in one place.
- The marks show at a glance which parts still need you before attorneys can find you in Talent.
- Your headline and summary sit together in **Basics**, so you write them as one introduction.

## How to use it
1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). If you also have an Attorney workspace, click **Freelancer** at the top right of the page first. The **Profile sections** menu is at the left, under the status banner.
![The Profile sections menu](shot:profile-menu/1.png)
2. Click an item in the menu, for example **Basics**. It opens on the right, and the item is highlighted in the menu.
3. Start with the items that have an orange dot. Open each one and fill in what is empty.
4. In **Basics**, click **Change photo** (or **Add a photo**) at the right of your name, then click **Upload another photo** (or **Upload a photo**), **Use the default picture** or one of the ready-made pictures. To change your name, click **Edit name** under your name and type your **First name** and **Last name**. Then type your **Headline** and **Summary**. Click **✦ Write with Dela AI** at the right of a box's name to have Dela AI write that box from a few facts. To draft your headline, summary and services at once, open the **Draft with Dela AI** box, type a few sentences about your work and click **Draft with Dela AI**. To copy what your Lawfecta listing already has, click **Fill from listing** at the top right of **Basics**.
5. Still in **Basics**, click **Work hours & agreement** near the bottom to open it. Choose your **Time zone**, type your hours a week and tick the profile agreement. Click **Contact details** below it to open your contact details.
6. Move to the next item in the menu. What you typed stays while you move between items.
7. Click **Save changes** at the bottom right of the form. When your saves update your directory listing, the line just above the button says "Every save updates your directory listing." While it saves, the line next to the button says "Saving...", then "Profile saved" shows.
8. Click **Services & skills**. Choose your categories, skills and tech tools at the top, add your services and prices under **Your services**, then click **Save changes** at the bottom right.
9. Click **Work availability**, then click **Available for new work**, **Some hours only** or **Not taking new work**. Your availability is saved when you click one of the three.
10. Click **LinkedIn check**. Type your address in **LinkedIn profile address** and click **Ask for the check** (**Send for a new check** if you had a check before). Below it, the card that starts "Match-ready:" lists every step and how many are done.
11. Click **Meeting hours** to set when attorneys can book a call with you, in the card **Your availability for meetings**.
12. The buttons in the status banner open the right item for you. **Continue setup** (or **Add services**) opens the item with the first empty required box. **Confirm availability** and **Update availability** open **Work availability**. **Start the LinkedIn check**, **View status** and **Review details** open **LinkedIn check**. In the banner's checklist, **Edit** opens the item that holds that step, with the cursor in its box. For example, **Edit** on Summary opens **Basics** with the cursor in **Summary**, and **Edit** on Time zone opens **Basics**, opens **Work hours & agreement** and puts the cursor in **Time zone**.
13. Click **Help** at the top right of the page to open the guide to this page beside the page. Click **Open in Help Center** in it to read the guide as a full page.

## The goal
No item in **Profile sections** has an orange dot, **Work availability** and **LinkedIn check** have a green tick, and your changes are saved. The status banner then says **Visible in Talent**.

## Use it to full capacity
- Work down the menu from **Basics** to **Documents**.
- Make changes in several items, then save once. **Save changes** saves the whole profile.
- In **Services & skills**, **Save changes** also saves your whole profile, with the changes you made in other items.
- Confirm your availability every {num:profile.availability_reconfirm_days} days to stay in Talent. The orange dot on **Work availability** shows when it is time.
- Click **Preview profile** at the top of the page to see your profile the way attorneys see it. It does not publish anything.
- Links on your Home page, such as "Complete your profile", open the item that holds what they name.
- See [Your Profile status banner](help:profile-status-banner) for the banner and its checklist.

## Rules and common mistakes
- The menu only changes what is shown. It never saves. Changes you have not saved stay while you move between items, and they are saved when you click the Save button.
- **Work availability** and **Meeting hours** are different. **Work availability** says whether you take new work, and it counts for matching. **Meeting hours** sets when attorneys can book a call with you. Meeting hours never mark you as available for work.
- Your profile documents save on their own when you upload one or change who sees it, so **Documents** has no **Save changes** button.
- **Change photo**, **Edit name**, **Work hours & agreement** and **Contact details** only open and fold a part of **Basics**. They never save.
- Your profile has no box for a phone number, a website, a booking link or a LinkedIn address. Attorneys message you and book calls with you through Lawfecta, so the work, the agreement and the payment stay protected. Your LinkedIn address is typed only in **LinkedIn check**, and only the Lawfecta Team sees it.
- Your profile is public. Do not include confidential client information, client names or case details. Never put sensitive data in it: Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords.
- The menu lists only the items your account has, so another freelancer can see different items.

## If something goes wrong
- **An item still has an orange dot after you filled it in:** click **Save changes**. The marks show what is saved, so they change after you save.
- **"Unsaved changes" next to the Save button:** something you changed is not saved yet. Click the Save button before you leave the page.
- **You cannot find Summary:** it is in **Basics**, under **Headline**.
- **You cannot find the First name and Last name boxes:** in **Basics**, click **Edit name** under your name.
- **You cannot find your time zone, your hours a week or the profile agreement:** in **Basics**, click **Work hours & agreement** near the bottom.
- **You cannot find your contact details:** in **Basics**, click **Contact details** near the bottom.
- **You cannot find the LinkedIn profile address box:** click **LinkedIn check** in the menu. The address is typed there, for the check.
- **You cannot find the Business phone, Website or Booking link box:** freelancer profiles do not have them. Attorneys reach you through **Send message** and **Book a call** on Lawfecta.
- **You cannot find your services and prices:** click **Services & skills**. They are under **Your services**, below your skills.
- **You cannot find "Your availability":** click **Work availability**.
- **You cannot find the card with your match-ready steps, or "Matching & verification":** click **LinkedIn check**. The card is below the LinkedIn check.
- **An item you expect is not in the menu:** it shows only when its feature is on for your account. For example, **Reviews** shows only when reviews are on.

## Related
- [Your Profile status banner](help:profile-status-banner)
- [Become match-ready](help:become-match-ready)
- [The LinkedIn check](help:linkedin-check)
- [Set when attorneys can book calls](help:meeting-availability)
- [Your profile and how attorneys see it](help:your-live-profile)

## 4. Articles to revise

How to read this section: each table gives the old wording and the new wording, taken from the difference between the last released version of this project's guides and this one.

Nine of these guides held an older text in Dela AI's Help Center until this release, because an earlier revision (the "tabs" wording of step 129) was never published there: "Ask Dela AI, start to finish", "Become match-ready", "Claim your Lawfecta listing", "Why contact details are removed from profiles", "Dela AI helpers for freelancers", "Meetings and calls", "Freelancer quick start: your first week", "Services and prices that win work" and "Your profile and how attorneys see it". If the outside knowledge base holds that older text, the "Old wording" in their tables will not be found there. For those, and for any article where an old wording is not found, replace the whole article with its current text from the file linked in its block.

### Ask Dela AI, start to finish
- Category: Platform Overview
- Section: Dela AI
- File in this project: docs/help/articles/everyone/ask-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/everyone/ask-dela.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **Ask Dela AI** is a chat with Dela AI. It knows your profile and, if you choose, up to 3 of your Library documents. Attorneys use it to plan delegation, write processes and draft gigs. Freelancers have no Ask Dela AI page: Dela AI helps them on the Profile, on a proposal, with "✦ Draft an article with Dela AI" in the "Articles" tab of the Profile, and at the top of the Help Center. An agency that hires has the page. | **Ask Dela AI** is a chat with Dela AI. It knows your profile and, if you choose, up to 3 of your Library documents. Attorneys use it to plan delegation, write processes and draft gigs. Freelancers have no Ask Dela AI page: Dela AI helps them on the Profile, on a proposal, with "✦ Draft an article with Dela AI" under "Articles" in the menu of the Profile, and at the top of the Help Center. An agency that hires has the page. |

Steps added or removed: None. Every change is in the table above.

### Claim your Lawfecta listing
- Category: (not in the outside knowledge base yet)
- Section: (none)
- File in this project: docs/help/articles/everyone/claim-your-listing.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/everyone/claim-your-listing.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| Use it to full capacity | - Freelancers and agencies: if the Lawfecta Team prepared articles or promotions from your listing, they wait in the card "Prepared for your listing": articles at the top of the **Articles** tab of your Profile, promotions at the top of the **Promotions** tab. If your account has no Articles or Promotions tab, they show at the bottom of the **Public profile** tab. | - Freelancers and agencies: if the Lawfecta Team prepared articles or promotions from your listing, they wait in the card "Prepared for your listing": articles at the top of **Articles** in the **Profile sections** menu of your Profile (under the small heading "More"), promotions at the top of **Promotions**. If your account has no **Articles** or **Promotions** item, they show at the bottom of the page when **Basics** is open. |

Steps added or removed: None. Every change is in the table above.

### Meetings and calls
- Category: Platform Overview
- Section: Getting started with Dela AI
- File in this project: docs/help/articles/everyone/meetings-and-calls.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/everyone/meetings-and-calls.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. Freelancers: set **Your availability for meetings** on your Profile. | 1. Freelancers: set **Your availability for meetings** on your Profile, under **Meeting hours** in the **Profile sections** menu. |

Steps added or removed: None. Every change is in the table above.

### Your profile form and your public page always match
- Category: (not in the outside knowledge base yet)
- Section: (none)
- File in this project: docs/help/articles/everyone/profile-and-public-page.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/everyone/profile-and-public-page.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 3 | 3. Scroll to the bottom of the form and click **Save and update my directory listing**. Your public page is updated. | 3. Scroll to the bottom of the form and click the Save button: **Save changes** for freelancers and agencies, **Save and update my directory listing** for attorneys. Your public page is updated. |
| How to use it, step 4 | 4. Look at the **Directory listing** card. It says when your listing was updated. | 4. Look at the line that says when your listing was updated. For freelancers and agencies it is just above **Save changes**. For attorneys it is in the **Directory listing** card. |
| Rules and common mistakes | - For freelancers and agencies, your phone, website, LinkedIn address and booking link are never shown on your public page. | - For freelancers and agencies, the profile has no boxes for a phone number, a website, a LinkedIn address or a booking link, and they are never shown on your public page. |
| If something goes wrong | - **Your public page did not change:** look at the **Directory listing** card on the form. If it says your listing could not be updated, your profile is still saved. Open **Help** and tell the Lawfecta Team. | - **Your public page did not change:** look at the line about your listing on the form (just above **Save changes** for freelancers and agencies, in the **Directory listing** card for attorneys). If it says your listing could not be updated, your profile is still saved. Open **Help** and tell the Lawfecta Team. |

Steps added or removed: None. Every change is in the table above.

### Add a promotion to your profile
- Category: (not in the outside knowledge base yet)
- Section: (none)
- File in this project: docs/help/articles/freelancer/add-a-promotion.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/add-a-promotion.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You write it in Dela AI, in the **Your promotions** card in the **Promotions** tab of your Profile page, and Dela AI puts it on the Lawfecta website for you. When attorneys open your profile, your current promotions show in its **Promotions** tab, on the Overview under "Current promotion", and on the Promotions page under Talent. | A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You write it in Dela AI, in the **Your promotions** card under **Promotions** in the **Profile sections** menu of your Profile page, and Dela AI puts it on the Lawfecta website for you. When attorneys open your profile, your current promotions show in its **Promotions** tab, on the Overview under "Current promotion", and on the Promotions page under Talent. |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Promotions** tab in the row of tabs at the top of the page, just left of **Reviews**. The **Your promotions** card is in that tab. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). In the **Profile sections** menu at the left, under the small heading "More", click **Promotions**. The **Your promotions** card opens on the right. |
| Rules and common mistakes | - Attorneys do not see the **Promotions** tab on your profile until you have a current promotion. On your own Profile page the **Promotions** tab is always there, so you can add one. | - Attorneys do not see the **Promotions** tab on your profile until you have a current promotion. On your own Profile page **Promotions** is always in the **Profile sections** menu, so you can add one. |

Steps added or removed: None. Every change is in the table above.

### Become match-ready
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/become-match-ready.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/become-match-ready.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. Open **Profile**. At the top, the badge says **Visible in Talent** or **Not yet visible in Talent**. | 1. Open **Profile**. At the top, the banner says **Visible in Talent** or **Hidden from Talent**, with how many milestones are complete. Click **View checklist** to see what is left. |
| How to use it, step 2 | 2. Open the tab **Matching & verification**. The card shows how many steps are done, grouped as your profile, the Team's check and your availability. | 2. In the **Profile sections** menu at the left, click **LinkedIn check**. Below the **LinkedIn check** card, the card that starts "Match-ready:" shows how many steps are done, grouped as your profile, the Team's check and your availability. |
| How to use it, step 4 | 4. In **Your availability**, choose **Available for new work** or **Some hours only**. | 4. Click **Work availability** in the menu. In **Your availability**, choose **Available for new work** or **Some hours only**. |

Steps added or removed: None. Every change is in the table above.

### Choose your main category, specialties and tasks
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/choose-your-categories.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/choose-your-categories.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | The **Services & skills** section of your profile (called **Categories & skills** when your Profile page has a **Services** tab) is where you say what you do. It reads from top to bottom in two parts. | The **Services & skills** part of your profile is where you say what you do. It reads from top to bottom in two parts. |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). If you also have an Attorney workspace, click **Freelancer** at the top right of the page first. Stay on the **Public profile** tab. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). If you also have an Attorney workspace, click **Freelancer** at the top right of the page first. |
| How to use it, step 2 | 2. In the **Profile sections** menu on the left, click **Services & skills**. When your Profile page has a **Services** tab, this line reads **Categories & skills**; it is the same section. | 2. In the **Profile sections** menu at the left, click **Services & skills**. |
| How to use it, step 9 | 9. Click **Save and update my directory listing** at the bottom of the form (it reads **Save** when your directory listing is updated from your other workspace). A message says "Profile saved". | 9. Click **Save changes** at the bottom right of the page, below the card **Your services**. A message says "Profile saved". |
| Use it to full capacity | - Your services with prices are added on the Profile page's **Services** tab. | - Your services with prices are added in the card **Your services**, below your skills under the same **Services & skills** item. |
| If something goes wrong | - **Your listing still shows the old category:** your changes show on your listing only after you save. Click the Save button at the bottom of the form. | - **Your listing still shows the old category:** your changes show on your listing only after you save. Click **Save changes** at the bottom right of the page. |

Steps added or removed: None. Every change is in the table above.

### Pass the LinkedIn check with Connect LinkedIn
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/connect-linkedin.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/connect-linkedin.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. Open **Profile**, then the tab **Matching & verification**. | 1. Open **Profile**. In the **Profile sections** menu at the left, click **LinkedIn check**. |

Steps added or removed: None. Every change is in the table above.

### Why contact details are removed from profiles
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/contact-details-rule.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/contact-details-rule.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | When you save your profile, Dela AI removes emails (also when written out as "at" and "dot"), phone numbers, links, booking links, social and chat handles. They become "[removed]". Your phone, website and booking link fields stay private. | When you save your profile, Dela AI removes emails (also when written out as "at" and "dot"), phone numbers, links, booking links, social and chat handles. They become "[removed]". A freelancer's profile has no box for a phone number, a website, a booking link or a LinkedIn address. Attorneys message you and book calls through Lawfecta. |

Steps added or removed: None. Every change is in the table above.

### Dela AI helpers for freelancers
- Category: (not in the outside knowledge base yet)
- Section: (none)
- File in this project: docs/help/articles/freelancer/dela-helpers-for-freelancers.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/dela-helpers-for-freelancers.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | - **✦ Draft an article with Dela AI** sits in the **Your articles** card in the **Articles** tab of your Profile page. It drafts a title and an article from your topic and your own points. | - **✦ Draft an article with Dela AI** sits in the **Your articles** card under **Articles** in the **Profile sections** menu of your Profile page. It drafts a title and an article from your topic and your own points. |
| How to use it, step 1 | 1. **Your profile.** Open **Profile**. Under **Headline**, **Summary**, **Experience** or **Education**, click **✦ Write with Dela AI**. Type a few facts, for example where you worked and what you did, then click **Write it**. Read what Dela AI wrote, change it, and save your profile. | 1. **Your profile.** Open **Profile**. At **Headline** or **Summary** in **Basics**, or at **Experience** or **Education** under **Experience** in the **Profile sections** menu at the left, click **✦ Write with Dela AI**. Type a few facts, for example where you worked and what you did, then click **Write it**. Read what Dela AI wrote, change it, and save your profile. |
| How to use it, step 8 | 8. **An article.** Open **Profile** and click the **Articles** tab at the top of the page. The **Your articles** card is in that tab. Click **✦ Draft an article with Dela AI**, give a topic and at least two points of your own, and let Dela AI write. Use **Copy title** and **Copy article** to take the draft to the Lawfecta website. | 8. **An article.** Open **Profile**. In the **Profile sections** menu at the left, under the small heading "More", click **Articles**. The **Your articles** card opens on the right. Click **✦ Draft an article with Dela AI**, give a topic and at least two points of your own, and let Dela AI write. Use **Copy title** and **Copy article** to take the draft to the Lawfecta website. |

Steps added or removed: None. Every change is in the table above.

### Draft a community article with Dela AI
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/draft-an-article-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/draft-an-article-with-dela.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **✦ Draft an article with Dela AI** sits in the **Your articles** card in the **Articles** tab of your Profile page. You give a topic and a few points. Dela AI drafts a title and an article about how the work is done, from your points and your profile. You check it, change it and publish it yourself. | **✦ Draft an article with Dela AI** sits in the **Your articles** card under **Articles** in the **Profile sections** menu of your Profile page. You give a topic and a few points. Dela AI drafts a title and an article about how the work is done, from your points and your profile. You check it, change it and publish it yourself. |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Articles** tab in the row of tabs at the top of the page. The **Your articles** card is in that tab. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). In the **Profile sections** menu at the left, under the small heading "More", click **Articles**. The **Your articles** card opens on the right. |

Steps added or removed: None. Every change is in the table above.

### The LinkedIn check
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/linkedin-check.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/linkedin-check.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. Open **Profile**, then the tab **Matching & verification**. | 1. Open **Profile**. In the **Profile sections** menu at the left, click **LinkedIn check**. |

Steps added or removed: None. Every change is in the table above.

### Set when attorneys can book calls
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/meeting-availability.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/meeting-availability.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | The card **Your availability for meetings** on your Profile sets when attorneys can book a call with you. | The card **Your availability for meetings**, under **Meeting hours** on your Profile, sets when attorneys can book a call with you. |
| How to use it, step 1 | 1. Open **Profile**, then the tab **Meeting schedule**. | 1. Open **Profile**. In the **Profile sections** menu at the left, click **Meeting hours**. The card **Your availability for meetings** opens on the right. |

Steps added or removed: None. Every change is in the table above.

### Ask past clients for reviews
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/past-client-reviews.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/past-client-reviews.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **Ask a past client for a review** in the card **Your reviews**, in the **Reviews** tab of your Profile page, sends a past client a one-time link to review you. | **Ask a past client for a review** in the card **Your reviews**, under **Reviews** in the **Profile sections** menu of your Profile page, sends a past client a one-time link to review you. |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Reviews** tab, the last tab in the row at the top of the page. The card **Your reviews** is in that tab. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). In the **Profile sections** menu at the left, under the small heading "More", click **Reviews**. The card **Your reviews** opens on the right. |

Steps added or removed: None. Every change is in the table above.

### Freelancer quick start: your first week
- Category: Freelancer FAQs
- Section: Dela AI: Getting started
- File in this project: docs/help/articles/freelancer/quick-start-freelancer.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/quick-start-freelancer.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. **Complete your profile.** Open **Profile** and fill in the required items: headline, summary, services with prices, experience, software, time zone and hours. Dela AI can draft them from a few lines, your LinkedIn About or a resume. Services with prices have their own **Services** tab in the row of tabs at the top of the page, with its own Save button, **Save services and update my directory listing**. | 1. **Complete your profile.** Open **Profile** and fill in the required items: headline, summary, services with prices, experience, software, time zone and hours. Dela AI can draft them from a few lines, your LinkedIn About or a resume. Services with prices are under **Services & skills** in the **Profile sections** menu at the left, in the card **Your services**, with its own Save button, **Save changes**. |

Steps added or removed: None. Every change is in the table above.

### Services and prices that win work
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/services-and-prices.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/services-and-prices.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | **Services** on your profile list what you do, for whom, and a price from and to, per job or per hour. They have their own **Services** tab on your Profile page, with the card **Your services**. | **Services** on your profile list what you do, for whom, and a price from and to, per job or per hour. They are in the card **Your services**, under **Services & skills** in the **Profile sections** menu of your Profile page. |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Services** tab in the row of tabs at the top of the page, to the right of **Matching & verification** (and of **Meeting schedule**, when you have it). The card **Your services** is in that tab. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). In the **Profile sections** menu at the left, click **Services & skills**. The card **Your services** is below your categories, skills and tech tools. |
| How to use it, step 4 | 4. Click **Save services and update my directory listing** under the list (it reads **Save services** when your directory listing is updated from your other workspace). It saves your whole profile, including any other unsaved changes, and updates your public directory listing. Until you save, "Unsaved changes" shows next to the button. | 4. Click **Save changes** at the bottom right of the card. It saves your whole profile, including any other unsaved changes, and updates your public directory listing (when your directory listing is updated from your other workspace, it saves your profile only). Until you save, "Unsaved changes" shows next to the button. |
| Use it to full capacity | - Your tech tools and task skills are on the **Public profile** tab, in **Skills & tools** in the **Profile sections** menu on the left. | - Your tech tools and task skills are under **Services & skills** too, above the card **Your services**. |

Steps added or removed: None. Every change is in the table above.

### Write a community article in Dela AI
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/write-a-community-article.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/write-a-community-article.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile) and click the **Articles** tab in the row of tabs at the top of the page, to the right of **Services**. The **Your articles** card is in that tab. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). In the **Profile sections** menu at the left, under the small heading "More", click **Articles**. The **Your articles** card opens on the right. |
| How to use it, step 9 | 9. Once the Lawfecta Team approves it, it shows as **Published**, and it is on the Lawfecta website and on your profile. Open the **Articles** tab again to see the new status. | 9. Once the Lawfecta Team approves it, it shows as **Published**, and it is on the Lawfecta website and on your profile. Click **Articles** in the menu again to see the new status. |
| How to use it, step 10 | 10. To change an article later, go back to the **Your articles** card in the **Articles** tab, click **Edit** next to it under "My articles", make the change and click **Publish changes**. The Lawfecta Team checks your changes too, so the article shows as **Waiting for review** again until they approve them. | 10. To change an article later, go back to the **Your articles** card under **Articles** in the menu, click **Edit** next to it under "My articles", make the change and click **Publish changes**. The Lawfecta Team checks your changes too, so the article shows as **Waiting for review** again until they approve them. |

Steps added or removed: None. Every change is in the table above.

### Your profile and how attorneys see it
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- File in this project: docs/help/articles/freelancer/your-live-profile.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/help/articles/freelancer/your-live-profile.md)
- Why: the Profile page has one "Profile sections" menu in place of the row of tabs, one Save button named "Save changes", and no contact boxes for freelancers

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| What it is | Your Profile page has a row of tabs at the top: **Public profile** (your summary, skills and tools, experience, work hours and profile documents), **Matching & verification**, **Meeting schedule** when meetings are on, **Services** (your services and prices), **Articles** and **Promotions** when your account has them, and **Reviews**. Attorneys see your public profile, services, articles, promotions and reviews in Talent. | Your Profile page has one menu at the left, **Profile sections**: **Basics** (your photo, name, headline, summary, work hours and contact details), **Services & skills** (your categories, skills and tools, and your services and prices), **Experience**, **Work availability**, **Meeting hours** when meetings are on, **LinkedIn check**, **Documents**, and under the small heading "More", **Articles** and **Promotions** when your account has them, and **Reviews**. Attorneys see your public profile, services, articles, promotions and reviews in Talent. |
| How to use it, step 1 | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). On the **Public profile** tab, use **Profile sections** on the left to move between sections. The last one, **Profile documents**, is right under **Contact details (optional)**. | 1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). Use the **Profile sections** menu at the left to move between the parts of your profile. Your profile documents are under **Documents**. |
| How to use it, step 2 | 2. Edit a section, then click **Save and update my directory listing** under the form. Profile documents save on their own when you upload them or change who sees them, so that section has no Save button. | 2. Edit a part, then click **Save changes** at the bottom right of the form. Profile documents save on their own when you upload them or change who sees them, so **Documents** has no Save button. |
| How to use it, step 3 | 3. For your services and prices, click the **Services** tab at the top and use **Save services and update my directory listing** there. For articles, promotions and reviews, click the **Articles**, **Promotions** or **Reviews** tab. | 3. For your services and prices, click **Services & skills** in the menu. They are in the card **Your services**, below your skills, with **Save changes** at the bottom right. For articles, promotions and reviews, click **Articles**, **Promotions** or **Reviews** under the small heading "More". |
| How to use it, step 5 | 5. The card **Visibility & publishing** shows whether attorneys can see you now. | 5. The status banner at the top of the page shows whether attorneys can find you in Talent now. |
| Use it to full capacity | - Add work samples in **Profile documents** and articles in the **Articles** tab to show your work. | - Add work samples under **Documents** and articles under **Articles** to show your work. |

Steps added or removed: None. Every change is in the table above.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Add | docs/images/help/profile-menu/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/images/help/profile-menu/1.png) | "Find your way around your Profile", How to use it, under step 1 | 1: "Services & skills", 2: "Work availability", 3: "LinkedIn check", three lines of the "Profile sections" menu at the left of the Profile page | The Profile sections menu |
| Replace | docs/images/help/quick-start-freelancer/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-allen-m1ect6/docs/images/help/quick-start-freelancer/1.png) | "Quick start for freelancers", How to use it, under step 1 | 1: "Headline", 2: "Summary", the two boxes in "Basics" on the new Profile page | Your Profile |

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help between the last released version (fcef57fb, step 130f) and this one.
- [x] Every button and box name matches the screen (the help seed check reads every bold name in "How to use it" from the app's code; the two pictures were taken from the released screens).
- [x] Every number comes from settings: the only number is {num:profile.availability_reconfirm_days} in "Find your way around your Profile"; use the value the HelpCrunch export fills in.
- [x] Every category and section name matches this project (tools/helpcrunch_export.py, SECTIONS).
- [x] Every screenshot shows the released version.
