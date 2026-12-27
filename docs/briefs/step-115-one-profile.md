# Feature brief: one profile (every save updates the directory listing)

Step: 115 (profiles, Step 3 follow-up)   Spec references: Step 3 profiles and verification; setting bd.profile_map; switch bd_profile_sync
Status: approved to build (Stacey 2026-12-11, in chat: the plan "One profile: the plan in plain words")

## Who
Attorneys, freelancers and agency owners on every plan. The Lawfecta Team benefits: a member's public page is no longer out of date.

## What
A member fills in one profile. What they type is what shows on their public page. Stacey 2026-12-11: "everything they enter on the backend should be reflected in their profile, that's the whole point, there should be 1 profile not a lawfecta profile and a DELA profile form."
Done means:
- The button "Fill from my Lawfecta listing" is gone ("they should not know they transferred from an old site").
- The tick box "Also update my Lawfecta directory listing" and the button name "Save to DELA only" are gone.
- The save button reads "Save and update my directory listing" and every save updates the listing, on both sides.
- The guided sign-up updates the listing each time a screen is finished, so a member who stops partway is still shown.
- The profiles saved before this change that never reached their listing are NOT sent (Stacey 2026-12-11: no existing profile is changed; Michelle checks each profile against the old site and saves it inside DELA, and each save updates the listing). The function dela_profile_bd_backfill exists and is not run.

## Where
- https://www.lawfecta.co/dela?tab=profile ("Public profile" tab, the form and the column at its right).
- The guided sign-up ("Get started") for freelancers, agencies and attorneys.
- Help Center guides "Services and prices that win work" and "Get started as a freelancer".

## When
Every save of the profile form, every finished screen of the guided sign-up, and one run after release for the profiles saved earlier.

## Why
Found 2026-12-10 (database, read only): the guided sign-up saved the old tick box as unticked while the member typed, and only the last screen ticked it. 40 freelancer profiles (Devita Massey, website member 725, among them) and 11 attorney profiles were on "DELA only" and had never reached their listing, so attorneys looking at the directory saw an old or empty page.

## How it could go wrong
- An older copy of the page still sends "do not update the listing": the server no longer reads that from the request or from the stored choice.
- The website is written on every keystroke of the sign-up: saves made while typing are marked draft and stay in DELA; leaving a screen sends.
- A person with both workspaces has one listing, and two profiles would overwrite each other: only the workspace their website plan belongs to updates it (function dela_profile_listing_side); the other workspace says so and its button reads "Save".
- The one-time send reaches a sample or QA person with no website account: only website member ids below 900000 are sent.
- The one-time send clears something on a listing: the worker only sends fields that have a value (unchanged), and a freelancer's phone, website, LinkedIn and booking link are still never sent (step 67).
- Run twice: the job key is the same as a save's, so nothing is sent twice.
- The website refuses an update: the profile is saved, the form says "Your listing could not be updated" with the reason, as before.
- The switch bd_profile_sync is off for a person: the button reads "Save" and nothing is sent.

## Help article
No new article. Revised: "Services and prices that win work" (step 4) and "Get started as a freelancer" (steps 1 and 2, one rule), both tied to their existing switches.

## Settings and switches it uses
Switch bd_profile_sync (on "everyone" on the site). Setting bd.profile_map (which boxes go to the listing). No new number.

## Questions to make it better
1. Should attorneys keep the tick box? Stacey 2026-12-11: "It should work similar to freelancers." So both sides lose it.
2. Rename the fill button instead of removing it? Stacey: "NO, existing members' profiles are already on the new site." Removed.
3. Send the profiles that never reached their listing? Stacey approved the plan's point 6. Done once after release.
4. Which workspace updates the listing of a person with both? Claude's answer, shown to Stacey in the plan: the one their website plan belongs to. Nobody had both profiles on 2026-12-10.
5. Should saves while typing in the sign-up update the listing? Claude's answer: no, only when a screen is finished, so the website is not written every second.
6. Keep reading the listing into the first sign-up screen? Claude's answer: yes, silently, with no button and no mention of a listing.

## Success looks like
- Freelancer and attorney Profile pages: no "Fill from my Lawfecta listing", no tick box, no "Save to DELA only"; the button reads "Save and update my directory listing"; after a save the form says "Your listing is being updated." and then "Your listing was updated".
- A profile whose old choice was "DELA only" reaches its listing on the next save.
- Tests: tests/pw/profiles-test.js, tests/pw/start-test.js, supabase/functions/api/profiles_test.ts ("the listing update"), supabase/tests/one_profile_test.sql.

## 2027
docs/ROADMAP.md, "2027: one profile". At the end of the build chat Claude asks Stacey whether to do it now or wait (her request, 2026-12-11).
