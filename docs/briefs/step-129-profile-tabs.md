# Feature brief: tabs for services, articles, promotions and reviews on the freelancer Profile page

Step: 129   Spec references: step 112 (promotions on the profile), step 114 (article editor), step 115 (one profile), step 101 (prepared items after a claim)
Status: questions answered (Stacey 2026-12-14 for the Services tab; Claude for the rest, acceleration mode)

## Who
Freelancers and agency owners, on every freelancer plan (fl_free, fl_plus, fl_pro, fl_business), on their own Profile page. Agency members who have a freelancer profile see the same page. Attorneys are not affected: the attorney Profile page stays as it is.

## What
A freelancer wants to find each part of their profile in one click, without scrolling past the whole form. Today the cards "Your articles", "Your promotions", "Your reviews" and "Profile documents", and the team-prepared "Prepared for your listing" card, sit at the bottom of the "Public profile" tab, under the form. The services with prices sit inside the left-menu section "Services & skills".

After this step the Profile page (www.lawfecta.co/dela?tab=profile) has these tabs at the top, in this order:
1. "Public profile"
2. "Matching & verification"
3. "Meeting schedule" (only when meetings are on)
4. "Services": the card "Your services", with the list of services ("Add a service", each service's "Service", "For whom", "From $ ... to $ ...", "per job" or "per hour", "Remove") and its own button "Save services". A small line under the button says "Saves your whole profile, including any other unsaved changes."
5. "Articles" (when articles are on): "Prepared for your listing" with the team-prepared articles at the top, when there are any, then "Your articles".
6. "Promotions" (when promotions are on): "Prepared for your listing" with the team-prepared promotions at the top, when there are any, then "Your promotions".
7. "Reviews": "Your reviews", with "Ask a past client for a review".

On the "Public profile" tab:
- The left-menu section "Services & skills" is renamed "Skills & tools". It keeps "Tech tools you use", "I do not use specific legal tech tools" and "Task skills".
- "Profile documents" is the last item of the "Profile sections" menu, right under "Contact details (optional)". Its content is unchanged: the tick "This document has no confidential client information.", "Upload a document", and the list with "Open", "Show to attorneys" or "Make private", and "Remove". The form's big Save button does not show in that section, because documents save on their own, as before.

Done looks like: each of these parts opens with one click on a tab or a menu item, nothing is left at the bottom of the "Public profile" tab, and every link that used to scroll to one of these cards opens the right tab.

## Where
- DELA screen: Profile (www.lawfecta.co/dela?tab=profile), freelancer and agency side only.
- Links that open a part of the profile (Home, the readiness checklist, "View requirements", the article editor's way back, "Manage" on the live profile's documents) must open the tab or menu item the part now sits in.
- Help Center articles (help wave 60).

## When
Any time a freelancer opens their Profile. No deadlines or reminders. The prepared items stay until the freelancer clicks "I have added these", as before.

## Why
Stacey 2026-12-14: "community articles, services, promotions, and reviews should not be their own boxes at the bottom of this page. It should be their own tabs next to meeting schedule. Profile documents should be on the menu bar under contact details."

For the member: the page is shorter, each part is one click away, and services, which drive matching and pricing, have a clear place of their own. For Lawfecta: freelancers who find services, articles, promotions and reviews easily fill them in, which makes better matches, more invitations and more reasons to keep a paid plan (articles and promotions come with higher memberships).

## How it could go wrong
- Unsaved form changes are lost when the member clicks "Save services" and expects only services to save, or saved when they did not mean to. Answer: "Save services" saves the whole profile, the same save as the form, and the line under the button says so.
- A member edits the form on "Public profile", moves to the "Services" tab and leaves the page: the usual "unsaved changes" warning still applies to the whole page.
- Links and checklist lines that jumped to a card at the bottom of "Public profile" now land on a hidden card. Every jump must open the right tab first (services, documents, articles, promotions, reviews, prepared items).
- The article editor's way back ("Back", "Cancel", after "Save draft" or "Publish") must return to the "Articles" tab, not "Public profile".
- "See my promotions on my profile" opens the live profile's own "Promotions" tab (as attorneys see it). The editing tab has the same name: the help article says which is which.
- Articles or promotions switched off, or not in the member's plan: the tab is hidden when the switch is off. A prepared item of that kind then stays on "Public profile" so it is never lost. When the switch is on but the plan does not include it, the tab shows with the upgrade note, as the card did.
- Reviews switched off: the "Reviews" tab follows the reviews switch, the same rule as the card, so it never shows an empty panel.
- Profile documents: the section must not show the form's Save button, and an upload must still run the "no confidential client information" tick and the sensitive data rule, as before.
- The service limit of the plan (services_max) still applies in the new tab; "Add a service" does nothing past the limit, as before.
- A keyboard or screen-reader user: the new tabs use the same tab bar (arrow keys, Home, End) and each panel is labelled by its tab.
- The attorney Profile page must not change: its tabs stay "Firm & verification" and "Profile", and its reviews stay where they are.
- Older help pictures (tools/help_shots.mjs) show the old layout until the pictures are taken again from the test site.

## Help article
No new article. Revised in help wave 60 (migration supabase/migrations/0501_help_profile_tabs.sql), each tied to its existing switch:
- "Services and prices that win work" (freelancer/services-and-prices.md): the "Services" tab, "Your services", "Save services", and "Skills & tools".
- "Write a community article in Dela AI" (freelancer/write-a-community-article.md): the "Articles" tab.
- "Draft a community article with Dela AI" (freelancer/draft-an-article-with-dela.md): the "Articles" tab.
- "Dela AI helpers for freelancers" (freelancer/dela-helpers-for-freelancers.md): the "Articles" tab.
- "Add a promotion to your profile" (freelancer/add-a-promotion.md): the "Promotions" tab, and which "Promotions" tab is which.
- "Ask past clients for reviews" (freelancer/past-client-reviews.md): the "Reviews" tab.
- "Your profile and how attorneys see it" (freelancer/your-live-profile.md): the tabs, "Profile documents" in the menu, how each part saves.
- "Freelancer quick start: your first week" (freelancer/quick-start-freelancer.md): services have their own tab.
- "Ask Dela AI, start to finish" (everyone/ask-dela.md): the article helper is in the "Articles" tab.
- "Claim your listing" (everyone/claim-your-listing.md): where the prepared articles and promotions wait.

## Settings and switches it uses
- No new setting and no new switch. The tabs follow the existing switches: meetings ("Meeting schedule"), the articles switches ("Articles"), fl_promotions ("Promotions"), reviews and past_client_reviews (the cards in "Reviews"), and the profile documents setting ("Profile documents" in the menu).
- The plan limit services_max (config/decisions.json) still caps services.
- No price, fee or limit changes.

## Questions to make it better
1. What should the new Services tab hold?
   Answer (Stacey, 2026-12-14): "Move services there." The services list moves into its own tab with its own Save; the menu item becomes "Skills & tools".
2. Should the attorney Profile page change too?
   Answer (Claude, acceleration mode): No. The request was for freelancers and agencies. The attorney page keeps its tabs and cards.
3. Where do the team-prepared items ("Prepared for your listing") go?
   Answer (Claude, acceleration mode): split by kind. Prepared articles show at the top of the "Articles" tab, prepared promotions at the top of the "Promotions" tab. If that tab's switch is off, the items of that kind stay on "Public profile", so nothing is lost.
4. Should the "Reviews" tab show only when the member has reviews?
   Answer (Claude, acceleration mode): It is shown whenever reviews are on (the reviews switch), with or without reviews yet, so a new freelancer finds "Ask a past client for a review" before their first job. With the switch off there is no tab and no card, as before.
5. What does "Save services" save?
   Answer (Claude, acceleration mode): the whole profile, the same save as the form, so unsaved changes made on the "Public profile" tab are saved too. A small line under the button says so: "Saves your whole profile, including any other unsaved changes."

## Success looks like
Checks on Staging, as the owner account (stacey@lawfecta.com, Freelancer workspace), then the attorney workspace:
- Freelancer: the tabs show in the order above; "Meeting schedule", "Articles" and "Promotions" follow their switches.
- Freelancer: "Services" shows "Your services"; adding, changing and removing a service and clicking "Save services" saves it; the line under the button shows; an unsaved change on "Public profile" is saved by "Save services" too.
- Freelancer: "Profile sections" shows "Skills & tools" (not "Services & skills") and, last, "Profile documents" under "Contact details (optional)"; the documents section has no big Save button; upload, "Show to attorneys", "Make private" and "Remove" work.
- Freelancer: "Articles" holds "Your articles"; the article editor returns to the "Articles" tab. "Promotions" holds "Your promotions"; "See my promotions on my profile" opens the live profile on its "Promotions" tab. "Reviews" holds "Your reviews" and "Ask a past client for a review".
- Freelancer: nothing is left at the bottom of "Public profile"; Home links and "View requirements" open the right tab.
- Freelancer, prepared items (Claude prepares them on the test site first): articles at the top of "Articles", promotions at the top of "Promotions".
- Attorney: the Profile page is unchanged.
- The Help Center shows the revised articles with the new tab and menu names.
