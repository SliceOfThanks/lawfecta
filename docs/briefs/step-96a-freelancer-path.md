# Feature brief: the guided path for a new freelancer

Step: 96a (the first release of step 96; the whole plan is docs/briefs/step-96-fast-onboarding.md)
Spec references: step 5 (profiles and the LinkedIn check), step 13 (the DELA guide), step 68 (free until hired), steps 75 to 79 (the Ask DELA look)
Status: built in acceleration mode. Stacey 2026-11-28 approved the plan and said: "Onboarding first", then "build test and deploy without my input as much as possible."

## Who
A freelancer who has just joined and whose profile is not complete. Freelancers are the largest group in the coming member move.

## What
Five screens, one topic each, in place of an empty profile with five sections:
1. **"Tell DELA about your work"**: one box. Type, talk, or paste a LinkedIn "About" or a resume.
2. **"What you do"**: the headline and summary DELA wrote, and practice areas and tools as tags.
3. **"Your services and prices"**: two or three service cards with price ranges.
4. **"When you can work"**: hours a week, time zone, availability, the agreement.
5. **"Get verified, and you are ready"**: the LinkedIn address, then the profile as attorneys see it and what happens next.

DELA drafts everything after screen 1. Each later screen is "read, fix a word, Continue". Text is edited where it is read and saves by itself.

## Where
- A new page in the member app, "Get started" (`/dela?tab=start`), for freelancers.
- Home: one card, "Pick up where you left off", while the path is not finished.
- Server: one call that drafts the whole profile, and the path's progress.
- Admin: counts for each step of the path (how many started, reached each screen, finished).

## When
- Offered at the first visit to Home while the profile is incomplete and the path was not finished or put away.
- It can be left at any screen and picked up later at that screen.
- It ends at screen 5, or when the member chooses "I will fill in my profile myself".

## Why
Today a freelancer must fill twelve things across five sections and three tabs, then ask for a check on another tab, then confirm availability on a third place, before anything happens. Most of what is asked is free text that people find hard to write. DELA can write it from a few lines, which is also the first thing that shows the member what DELA is for.

## How it could go wrong
- **DELA writes something untrue** (a skill the person does not have): every part is shown for review before it is saved, each screen says "Check every word", and nothing is shown to attorneys until the member has gone through the screens.
- **Contact details or client information in what they paste:** the same removal and the same notice as the profile has today run on the draft and on every save.
- **Sensitive data pasted** (a resume with a Social Security number): the same stop as elsewhere; the text is refused before it goes to the AI.
- **The AI is down or slow:** the member can go on by hand; every screen works with empty boxes, and "Try again" is offered.
- **Prices DELA suggests are wrong for the member:** they are shown as suggestions, labelled so, and editable in place; a service with no price is allowed.
- **Someone closes the tab:** each screen saves as it goes; the next visit opens the same screen.
- **A member who prefers the full form:** "I will fill in my profile myself" on every screen opens the existing Profile page and puts the path away.
- **An existing member with a complete profile:** never sees the path.
- **Cost:** one draft per member is free of their monthly DELA actions; further drafts ("Write it again") use them as today.

## Settings and switches it uses
- New switch `guided_onboarding`: off, then the Lawfecta Team, then everyone after Stacey has looked at the pictures.
- New setting `onboarding.free_drafts` (1): how many whole-profile drafts are free per member and side.
- Existing: `profile.required.freelancer`, the practice areas list, the Tech catalog, `client_details_allowed`, the profile's contact-details rule, `freelancer_verification`.

## Questions Claude answered itself (acceleration mode, 2026-11-28)
1. A new page, or the Profile page rearranged? **A new page for the path;** the Profile page stays as it is for now and is the place for later edits. Replacing the Profile page's editor is its own release (it touches every member).
2. Rich text on these screens? **Plain text with line breaks in this release,** edited in place and saved automatically. The profile stores plain text today; the shared formatting bar comes with the release that replaces the Profile page's editor, so there is one editor change, tested once.
3. Does saving screen 5 send the LinkedIn check and confirm availability by itself? **Yes.** Both are what the member would do next anyway, and the screen says so.
4. May a freelancer send proposals before the check passes? **Not changed in this release.** It is one of Stacey's listed decisions and ships later as its own switch.
5. Who sees it first? **The Lawfecta Team and the listed test accounts,** then everyone once Stacey has seen it.
6. What is counted? **Each screen reached and the finish,** once per member, for the funnel in the admin area.

## Success looks like
- A new freelancer lands on "Get started", pastes a few lines, and within a minute sees a headline, a summary, practice areas, tools and two services already written.
- Continue on each screen, with no typing, reaches screen 5; pasting a LinkedIn address there completes the profile, sends the check and confirms availability.
- Leaving at screen 3 and coming back opens screen 3.
- "I will fill in my profile myself" opens the Profile page and the path does not come back.
- The page passes the automatic accessibility check and works with the keyboard alone.
- The admin area shows how many members reached each screen.
