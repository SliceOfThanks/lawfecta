# Feature brief: fixes from Michelle's freelancer sign-up test

Step: 107   Spec references: step 96a (guided path for a new freelancer), step 3 (profiles), onboarding feedback list (docs/reviews/onboarding-feedback-2027.md)
Status: approved to build (Stacey 2026-12-04: "Build it, test it, deploy and implement it"), built in acceleration mode

## Who
New freelancers signing up on the website and going through "Get started". Every freelancer plan (fl_free, fl_plus, fl_pro, fl_business). The listing photo part also works for attorneys.

## What
Michelle signed up as a new freelancer on 2026-12-04 (Berrycast video and transcript) and reported eight problems:
1. The last name typed at sign-up is not in the website's listing form. Stacey: "NEEDS TO BE FIXED".
2. The photo uploaded on the listing does not show on the DELA profile. Stacey: "They shouldn't have to click Fill from my Lawfecta listing, they should upload and it shows. Otherwise they should be able to select an avatar we have uploaded."
3. "Draft my profile" puts the tools under Experience as well as under Tools.
4. The same details are typed twice: in the listing form, then in DELA.
5. The Inbox button blends into the top bar.
6. Service areas on the listing form refuse some places, have no remote choice and cannot be left empty.
7. "Outside the US" as the time zone asks nothing more.
8. The LinkedIn address is needed to finish but is not marked as needed.

Done looks like this. The listing photo is the DELA photo with no click; with no photo, the member uploads one or picks a ready-made picture on the spot. "Get started" opens with what the listing already holds. Experience holds work, Tools holds tools. A member outside the US names their own time zone. The LinkedIn box says it is required to finish and how to finish without it. The Inbox button stands out. The website items (1, 6) go to Stacey's website connector as one prompt.

## Where
- DELA "Get started" (freelancer), screens 1, 2, 4 and 5: https://www.lawfecta.co/dela
- DELA Profile page and "Preview profile"; Talent cards; the top bar's Inbox button.
- The website's own sign-up and listing form (Brilliant Directories): docs/handoff/bd-freelancer-listing-form-prompt.md.

## When
- The listing photo is read each time the member opens "Get started" or the Profile page. A new photo on the listing replaces the old listing photo then.
- The listing details fill "Get started" once, when it opens with an empty profile.

## Why
A new freelancer who has to type the same things twice, or whose photo disappears, gives up or doubts the site. Attorneys pick freelancers with a photo and a clear time zone. Fewer drop-outs mean more complete, match-ready freelancers.

## How it could go wrong
- A listing photo replacing a photo the member chose in DELA: never. The server only replaces an empty photo or an earlier listing copy, and the database function checks again at the moment it writes (migration 0226).
- A picture address on another website (or a made-up one) being fetched: only the website's own address, or one listed in the setting bd.photo_hosts, is ever fetched. Only PNG, JPG and WEBP pictures under the size limit (profile.photo_max_kb) are kept.
- The website's default logo taken as a photo: skipped (setting bd.default_photos).
- An older open page saving over the new photo: the photo change is a new version of the profile, so the older page gets "changed elsewhere".
- The website cannot be read: nothing changes, the page opens as before.
- A made-up time zone: only a real zone name pattern is kept, otherwise just "Outside the US".
- An experience line that names a tool inside real work ("Organized case files in Clio"): kept. Only a line that lists nothing but tools moves to Tools.
- Typed text overwritten by the listing: never. The listing fills only empty boxes.

## Help article
docs/help/articles/freelancer/get-started-freelancer.md (switch guided_onboarding) and docs/help/articles/freelancer/linkedin-check.md, updated.

## Settings and switches it uses
- New setting bd.photo_hosts (empty list): other picture hosts allowed for listing photos.
- Existing: site.url, bd.profile_map, bd.photo_field, bd.default_photos, profile.photo_max_kb, profile.avatars; switches profiles and guided_onboarding. No business number changes.

## Questions to make it better (acceleration mode: answered by Claude, Stacey may ask for a revision)
1. Q: Should DELA write the last name back to the listing? A: No. The listing form comes before DELA is ever opened, so the fix has to be on the website's form. It goes in the website connector prompt, which asks the connector to report what it found.
2. Q: Copy the listing photo into DELA, or link to the website's picture? A: Copy it into the member's own private folder. It then shows everywhere DELA already shows photos (Profile, Preview profile, Talent, proposals) with no other change, and it keeps working if the website changes the picture's address.
3. Q: Which listing field holds the photo? A: Michelle's listing serves it as an address under /pictures/profile/. DELA reads image_main_file, then profile_photo, and accepts a whole address, a path or only the file name.
4. Q: When the listing photo changes, should DELA follow? A: Yes, while the member has not uploaded their own photo in DELA or picked a ready-made picture. Those are never replaced.
5. Q: Where does a member with no photo choose one? A: On "Get started" and the Profile page: "Upload a photo" beside the ready-made pictures, shown open.
6. Q: How is a zone outside the US kept? A: As "Outside the US: Asia/Manila" in the same time zone box, so every screen that shows the time zone keeps working. It is shown as "Manila time (UTC+8)".
7. Q: Mark the LinkedIn box required, or make it optional? A: Mark it "Required to finish" and name the way round it, "Finish without the check for now". The check is what lets attorneys hire.
8. Q: What colour for the Inbox button? A: The light brand pink with brand-coloured text and border, in light and dark appearance. The bell beside it stays plain.
9. Q: Should the listing's About text be drafted at once? A: No. It goes into the "About your work" box so the member sees it and clicks "Draft my profile" themselves. The first draft is still free.

## Success looks like
- A new freelancer with a photo on the listing sees it on "Get started", Profile and Preview profile without clicking anything.
- With no listing photo, the ready-made pictures are open to pick from.
- "Get started" opens with the name, company, place, categories and About text from the listing.
- A draft or a rewrite never leaves a tools-only line under Experience.
- "Outside the US" shows "Your time zone", preset from the browser, saved and shown on the profile.
- Screen 5 shows "Required to finish" by the LinkedIn box.
- The Inbox button is clearly visible in light and dark appearance.

## AI review (issue 22, 2026-12-04) and what was done
Released first as 641caaf (migration 0226, api 203). The review's items, fixed in the next version (migration 0227):
- Must fix: a member who clicked "Use the default picture" got the listing photo back on the next visit. Now the profile keeps the mark photo_listing_off; the server and the database function both refuse to copy the listing photo while it is set. "Fill from my Lawfecta listing" clears it.
- Must fix: the picture checks had no tests. Added: not found, a redirect to another site, a page that is not a picture, a picture over the size limit, the website not answering, two openings at once.
- The download now has an 8 second limit and stops reading as soon as it passes the size limit.
- An earlier listing copy is deleted once no profile of the same person uses it (attorney and freelancer sides share the folder).
- Two openings at the same moment: the second answer reads the saved profile again, so both pages have the same version.
- The audit record names DELA ('system') as the one who acted.
- The tools limit uses FORM_LIMITS.software_max, not a typed 15.
- A browser on UTC or "Etc/..." no longer presets "Outside the US".
- Migration 0185 is generated by tools/help_seed.py from docs/help and adds new articles only; the two changed articles were updated on the site directly, as with earlier help changes.
- Rollback: going back past this version would blank "Outside the US: <zone>" time zones and listing photos when a profile is saved. Do not roll back past 641caaf without asking.

## ChatGPT report (2026-12-09) and what was done
ChatGPT ran the test with a new account (Lina Castellvi, member 2395). Each FAIL was checked on the site and in the code:
- Steps 1, 4, 5, 19, 20 (photo and About text): the public listing page had no photo and no About text, so the listing step was skipped. DELA had nothing to copy. Not a DELA defect; the retest checks the public listing first.
- Step 7: "Draft my profile" left Experience empty. Fixed: the AI is told to always fill Experience when work is described, a list answer is accepted, and an empty answer is filled from the member's own services and skills.
- Step 8: the rewrite dropped "I use Clio and Microsoft 365." without moving Microsoft 365 to "Tools you use". Fixed: tools named in the old text and missing from the new text are added to the tools.
- Step 15: the cursor did go back to the LinkedIn box; DELA sits in a shadow root, which ChatGPT did not look inside. No change.
- Step 18: the narrow layout shows the Inbox icon without the word, by design. No change.
- Step 20: "Preview profile" opened in edit mode. Fixed: it opens as an attorney sees it.
- Confusing: "Not taking new work right now" showed for an available member waiting for the LinkedIn check. Fixed: the badge shows only when the member chose "Not taking new work".
- Confusing: "LinkedIn check not completed" and "Finish the steps on the profile form first" while the check was with the Team. Fixed: "LinkedIn check in progress", and the owner's bar says the check is with the Lawfecta Team.
- The "Also update my Lawfecta directory listing" box ticked by default: intended. No change.
Retest: docs/tests/step-107b-freelancer-signup-retest-chatgpt-prompt.md.

## AI review (issue 38, 317ef87..e67e384) and what was done
Released as e67e384 (api 211, no migration). No Must fix items. Security and payments: no problems. Done in the next version:
- The Experience safety net copies a member's sentence only when it holds no price, contact details, link, address, case name ("v.", "vs"), person's or client's name, health word, or anything the sensitive-data patterns find. "Smith v. Jones" is no longer split into two sentences. A year (2018) and words such as "email intake" are allowed.
- A tool name that is also an everyday word ("box", "scribe") is moved to the tools only when written as the product (capitalized).
- Tests: the "Not taking new work right now" badge still shows for a member who chose it; the owner's bar sentence is checked word for word in each case; the test that swaps the AI answer always puts it back.
- The retest file says where the profile's own "Experience" tab is.
- A real member's last name and photo address were removed from the handoff note and the brief (they stay in older commits of the file history).

## The welcome email link opened /account/contact (Stacey 2026-12-12)
- What happened: the website sends a new member from the welcome email link to its own account page /account/contact. DELA-No-Website-Dashboard 1.1.0 only caught /account and /account/home.
- Fix: version 1.2.0 sends every /account page to /dela. Only the pages DELA links to stay open: the upgrade pages, usage, bookmarks and writing articles. The website connector also sets the page after the email link to /dela, so the fix holds at the source.
- Questions, answered by Claude (acceleration mode):
  - Close every /account page, or only /account/contact? Every one. Stacey's rule is "never /account", and the website has many such pages (contact, password, profile, billing, leads, reviews).
  - Where do members add their photo and About text now? In DELA's "Get started" and Profile pages, which already have "Upload a photo" and "About your work". The retest uses those.
