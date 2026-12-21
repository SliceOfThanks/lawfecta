# Feature brief: no Business phone, Website, Booking link or LinkedIn address box in the freelancer's profile form

Step: 130f   Follows: step 67 (no contact details in freelancer profiles), step 130e (the Profile page in line with the mock-up)
Status: built in acceleration mode. Stacey 2026-12-21, with two screenshots of the new Profile page ("LinkedIn profile address" above the agreement, and "Website (optional)" with "Booking link (optional)"): "remove these from freelancers, this allows them to go off platform and defeats the purpose".

## Who
Freelancers and agency members on the new Profile page (switches profile_header and profile_menu). Attorneys are not changed.

## What
- "Contact details" in Basics no longer has "Business phone", "Website" or "Booking link". It keeps "Company or agency", "City" and "State".
- "Work hours & agreement" in Basics no longer has "LinkedIn profile address". The agreement tick box stays.
- The LinkedIn address is typed in one place only, the "LinkedIn check" item of the menu, for the Lawfecta Team's check. The checklist row "LinkedIn profile address" and its orange dot now open "LinkedIn check".
- The address given for a check ("Ask for the check", "Send for a new check", "Connect LinkedIn", Home's LinkedIn step) is kept as the profile's LinkedIn address, so the required item is done without a box in the form. A freelancer who asked for the check before saving any profile gets the address at the first save.
- "Fill from listing" no longer copies a phone number, website, booking link or LinkedIn address from the public listing into the freelancer's profile.

## Where
https://www.lawfecta.co/dela?tab=profile, items "Basics" and "LinkedIn check". Server: POST /linkedin/submit, POST /linkedin/connect/start and POST /profile/save.

## When
With the new Profile page: today for the Lawfecta Team and the access list, for every freelancer when Stacey opens profile_header and profile_menu to Everyone.

## Why
A website or a booking link in a profile lets an attorney hire the freelancer outside Lawfecta. Since step 67 these values were private (no attorney saw them, and they were not sent to the public listing), but the boxes still invited freelancers to fill them.

## How it could go wrong
- A freelancer can no longer complete the required item "LinkedIn profile address": the check's address fills it. Tested on the server (a saved profile, a check before any profile, a second address, a refused address) and in the browser (the checklist row opens "LinkedIn check").
- LinkedIn checks are turned off (setting): the box comes back in "Work hours & agreement", so the item can still be filled.
- The attorney's form loses its boxes: it keeps "Website", "LinkedIn profile address" and "Booking link". Tested.
- Members on the older page lose the boxes before Stacey has looked: the older page is unchanged. Tested.
- Values typed before stay in the profile: they are kept, private as before, and never shown or sent. Nothing is deleted.

## Settings and switches it uses
profile_header and profile_menu (the new page), profile_contact_rule (step 67, unchanged), freelancer_verification and linkedin_connect (the check, unchanged). No new switch, no setting, no business number. Migration 0705 (help text only).

## Questions, and how Claude answered them (acceleration mode)
1. Does "these" include the LinkedIn address box in the first screenshot? **Yes.** The agreement under it stays: it is the promise not to take work off the platform.
2. Is the LinkedIn check kept? **Yes.** It proves who the freelancer is, and only the Lawfecta Team sees the address. Its own address box in "LinkedIn check" stays, because the check needs it.
3. "Business phone"? First kept and asked. Stacey 2026-12-21, the same day: "Remove the business phone box too". **Removed**, the same way as the other three.
4. Delete the websites and booking links already saved? **No.** Deleting data waits for Stacey's words. They are private and unused.
5. Older page too? **No.** It changes for everyone the moment code is released, before Stacey's look. The older page goes away for freelancers when the new one opens to Everyone.
6. The public listing page on Lawfecta (www.lawfecta.co)? Dela AI has not sent a freelancer's phone, website, LinkedIn or booking link there since step 67. What members typed on the website itself before is outside Dela AI; a website connector prompt can clear it if Stacey wants.

## Success looks like
Freelancer login, Profile, "Basics": "Contact details" shows three boxes ("Company or agency", "City", "State") and no "Business phone", "Website" or "Booking link"; "Work hours & agreement" ends with the agreement and has no "LinkedIn profile address". "LinkedIn check" has the one address box. Attorney login: the Profile form is as before.

## Built and tested
- app/dela-app.js (formCard, secFor, pfItemDest, the banner's row link, "Fill from listing"), supabase/functions/api/app.ts (profileLinkedinKeep, the two LinkedIn routes, profileSave).
- supabase/functions/api/profiles_test.ts "step 130f"; tests/pw/profile-menu-test.js (206 checks); supabase/tests/help_profile_mockup_test.sql (the help chain through 0705).
- Help: docs/help/articles/freelancer/profile-menu.md (wave 81, migration 0705_help_profile_no_links.sql).

## AI review (GitHub issue 128, base bff037f9)
No security and no payment finding. Done from it:
- Typing in Basics, then "Ask for the check", then "Save changes": works at the first click, because the page reads the new version when the check answers. Now a browser check; the server check shows a copy that was not refreshed is refused as "changed elsewhere" and loses nothing.
- The address kept from a check never goes to the public listing: a server check with the listing update and step 67's rule on.
- Browser checks added: the orange dot on "LinkedIn check" (not on "Basics"), "Fill from listing" brings in no website, booking link or LinkedIn address, and with LinkedIn checks turned off the box is back in "Work hours & agreement".
- "Connect LinkedIn" keeps the address too: checked in linkedin_connect_test.ts.
- The browser block uses a member of its own (Lin, 12819) and always cleans up.
Left as it is: a withdrawn check is never read at the first save, because the profile read leaves withdrawn checks out already; Home's LinkedIn step opens "LinkedIn check" as before (unchanged code, linkedin-connect-test.js).
Rollback note: going back past this version brings the three boxes back; then also put the guide "Find your way around your Profile" back to version 2 in the admin area, Help tab.
