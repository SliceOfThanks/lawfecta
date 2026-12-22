# Feature brief: contact details off every front-facing page, and the new Profile page for everyone

Step: 130g   Spec references: steps 67 (profile_contact_rule), 101 (public profiles), 128, 130 to 130f
Status: questions answered (acceleration mode), building

Stacey 2026-12-21: "it should not be on the front facing profile, we do not need to delete these details they can stay in the system but they should not show to attorneys and not be on the front facing profile. after that this can be released to everyone".

## Who
Freelancers and agency owners (every freelancer plan), the attorneys and visitors who look at them, and the Lawfecta Team.

## What
1. A freelancer's or agency's phone number, website, booking link and LinkedIn address show on no page an attorney or a visitor can open. The saved values stay in the system.
2. The new freelancer Profile page (switches profile_header, profile_menu, skills_layout) opens to every member.

## Where
- Dela AI: Talent and the profile an attorney opens, the public profile page (/profile?m=...), the public claim page (/claim).
- The Lawfecta website's own pages: the search results (https://www.lawfecta.co/search_results) and each member's listing page.
- The Help Center guides that describe the Profile page.

## When
Part 1 now. Part 2 when the website pages are clean and pilot check 128-5 has an answer.

## Why
A contact detail on a public page lets an attorney hire outside Lawfecta. Then there is no agreement, no protected payment and no platform fee.

## What was found (2026-12-21)
- Attorneys: no database function that answers an attorney reads the four values (checked every function that reads them: only the member's own profile, the admin verification list, the Team's pipeline table and the LinkedIn check). The profile an attorney opens (dela_freelancer_profile) does not carry them. Clean.
- Public profile page: built from the same function, or a short card with name, company, city, state and headline. Clean.
- Public claim page: printed "Website: ..." from the website listing of an unclaimed freelancer or agency. Fixed: the api sends the website for attorney listings only (commit 60847611, test in claim_in_dela_test.ts).
- The website's own search results show "Show Phone Number" and "Call:" for every provider (241 results). Each listing page forwards to Dela AI's public profile with a script, but its own text still holds "Visit Website", "Schedule Appointment" and the phone, which a search engine or a browser without scripts reads. This is a website setting: the prompt for Stacey's website connector is docs/handoff/bd-hide-provider-contact-prompt.md. It hides and deletes nothing.

## How it could go wrong
- The connector blanks the saved values in place of hiding them: the prompt forbids it and asks for a before and after report.
- A plan has no display setting: the prompt asks for the line to be removed from the template, and to be told which.
- The summary or headline holds a contact detail: step 67 already removes those on save and on the claim page.
- skills_layout for everyone: a save sends the main category as the listing's profession. If the website drops services that sit under another profession, a member loses services on the listing (pilot check 128-5, AI reviews 89, 97, 106, 107). On 2026-12-21 one freelancer on the site has a main category (the test freelancer, 2397) and none of their picks sit elsewhere, so the data has no answer yet. The check: on 2397 add one specialty under a second category, save, and read the listing page's "Specialties" count before and after.
- Members on the older layout read guides written for the new one: the guide revisions (wave 82) go to the site in the same release that sets the switches to Everyone.

## Help article
No new guide. The older freelancer guides that name the row of tabs, the old save buttons or the removed boxes are revised (wave 82). "Find your way around your Profile" gets its first picture.

## Settings and switches it uses
profile_header, profile_menu, skills_layout (list today; Everyone on Stacey's word, through dela_admin_set_switch with the owner as actor). profile_contact_rule (Everyone). No business number.

## Questions to make it better
1. Hide or delete on the website? Hide (Stacey: keep the details in the system).
2. Attorney listings too? No. Stacey asked for freelancers; an attorney's firm website stays on an attorney claim page.
3. Open the three switches one by one? No, together: the menu was built and tested with all three on.
4. The two open items from the Header chat? The Help Center note now names articles only "when your plan includes articles". The older Home's "Open your profile" row is left open: it opens the Profile page either way, and only a preview left open stays open.
