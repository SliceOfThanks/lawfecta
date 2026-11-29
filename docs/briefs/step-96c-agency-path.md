# Feature brief: the guided path for a new agency owner

Step: 96c (the third release of step 96; the whole plan is docs/briefs/step-96-fast-onboarding.md, "Agency: 6 screens, about 4 minutes")
Spec references: step 7d (agencies: team, seats, bench, business check, client details), MVP 2026-11-09 (the agency profile and "✦ Let DELA draft it"), step 95 (test accounts), steps 96a and 96b (the freelancer's and the attorney's paths, which this mirrors)
Status: built in acceleration mode (Stacey 2026-11-19 and 2026-11-29: build, test and release without asking). The questions below were answered with the recommended choice; Stacey can ask for a revision.

## Who
The owner of an agency: a freelancer on the paid plan Freelancer Business, whose account DELA has made an agency. Only the owner; the agency's team members keep their own freelancer path. A person who also has an attorney side keeps the attorney's path there; nothing mixes.

## What
Six screens, one topic each, built from the Ask DELA page's own parts like 96a and 96b:
1. **"Tell DELA about your agency"**: the agency's name and the state it is based in, the owner's first and last name, and one box: a few lines about the team, the agency's About text or the owner's own LinkedIn About. "Draft both profiles" writes the agency's profile and the owner's own profile from the same words.
2. **"What your agency does"**: the agency's headline and summary, and its practice areas, states served and tools as tags. A line says what is still missing before attorneys can read it.
3. **"Your agency's services"**: service cards (what the team does, what is included, a price range per job when one was given). Edit, remove or add.
4. **"You, the owner"**: the owner's own headline, a few lines about them and their experience, written from the same words; hours a week, time zone, the agreement tick, and the LinkedIn address. The owner's practice areas, tools and services are the agency's, so nothing is typed twice.
5. **"Your team"**: team members' emails, several at once, with the seats counted ("3 seats, 1 used"). "Skip for now" is fine.
6. **"Your agency is set up"**: the agency as an attorney sees it on a proposal, where things stand (agency profile, own profile, LinkedIn check, team, business details), "See the gigs that fit" and "Open the Agency page".

Everything after screen 1 is already filled in. Each screen saves as the owner goes; "Back", "Skip for now" (screens 2 to 5) and the step line work as on 96a and 96b. Finishing asks for the owner's LinkedIn check, marks them available for new work and sends the invitations.

Also in this release:
- **The business and client details, asked in place.** At the agency's first proposal, a small window asks for the business name and the state where it is registered, filled in from screen 1; the proposal goes either way ("Send without them"). At the agency's first "Post the gig", the same window also asks who signs for the agency, the billing address and the email for notices, and then posts. A test account's details pass at once, so the gig posts.
- **A gig that waits for the agency's checks.** When the Lawfecta Team has not checked the business details yet, or the owner's LinkedIn check has not passed yet, the gig is kept as **"Ready to go live when your agency's checks are done"** and goes live by itself once both are done. The owner gets a notice and an email on their freelancer side.
- **Counts for the admin area**: the Jobs page has a third card, "Guided path for new agencies".

## Where
- Member app (the owner's freelancer side): "Get started" (`/dela?tab=start`); Home: "Complete your profile" with "Let DELA set up my agency" (incomplete profile), "Set up your agency with DELA" (complete profile, path not finished, also on the agency view of Home), "One thing left from Get started" or a line in "Complete your profile" (a skipped screen); the details window over the proposal form and the agency's gig page; the gig page and the Projects list ("Ready to go live").
- Server: `/start` (the agency branch), `/start/step`, `/start/draft` (agency branch: both profiles), new `/start/agency` (name and home state) and `/start/agency/team` (invitations); `/gigs/wait` takes an agency's gig; `/gigs` and `/gigs/get` say which of the agency's drafts wait. The agency profile saves through `/agency/profile`, the owner's profile through `/profile/save`, the details through `/agency/business` and `/agency/client`, all unchanged.
- Database: migration 0182 (a wider check on `start_progress.side` with the new side `agency`; `dela_start_agency_org`, `dela_start_agency_prepare`, `dela_start_agency_facts`, `dela_start_agency_name`, `dela_gig_wait_agency`; `dela_start_get`, `dela_start_set`, `dela_gig_go_live_run` and `dela_admin_start_funnel` gain the agency side; two triggers that let a waiting agency gig go live).
- Admin: Jobs page, card "Guided path for new agencies".

## When
- Offered at the first visit to Home while the owner's own profile is incomplete; once started and not finished, the next visit to Home opens the same screen.
- An owner whose profile is complete and who has not done the path sees one card on Home, "Set up your agency with DELA".
- It ends at screen 5 ("Send invitations and finish", "Finish", or "Skip for now"), or with "I will set up my agency myself", which opens the Agency page.
- An agency gig waits from "Post the gig" until both checks are done, or until the owner clicks "Do not post it by itself" or deletes the draft.

## Why
Today an agency owner must finish their own twelve-item freelancer profile, then a second profile for the agency saying much the same thing, then business details, then client details, before anything can be sent. One box now writes both profiles, the business and client details wait until they are needed, and the first thing the owner sees is what attorneys will read.

## How it could go wrong
- **DELA writes something untrue**: only practice areas from DELA's list, two-letter states, tools in the catalog's spelling and prices the owner stated are kept; everything is shown for review; screen 2 says what DELA could not tell; the public summary never talks about the owner's notes or what is missing.
- **Sensitive data typed** in the box, the agency's name or the profile: stopped before the AI and before saving, as everywhere. The notice is under each box where people type.
- **Contact details in the profile**: taken out on save with the same notice as the Agency page.
- **A team member opens the path**: they keep the freelancer path; the agency's parts (`/start/agency`, the invitations, the agency profile, the business details) refuse them, and the database refuses an agency step from anyone but the owner at the moment it runs.
- **A freelancer without an agency, or an owner who left Freelancer Business**: the agency path is not offered; an inactive agency's steps are refused.
- **Two clicks**: the same invitation twice is one invitation; the same gig asked to wait twice waits once; a check saved twice posts the gig once; finishing twice keeps the first time.
- **Seats**: each invitation checks the seats at that moment; one that does not fit says so and the others still go.
- **Permission at the moment it runs**: the gig's wait checks that the person is the agency's owner and manages the gig; going live posts through the same "Post the gig", which checks the agency, the owner's check, the business check, the budget and the agency's allowance again.
- **The name**: once the business details are sent for the check, the path no longer renames the agency; the name is changed on the Agency page, which asks for the check again.
- **The AI is down**: every screen works by hand; "Try again" is the same button.
- **Cost**: the first draft is free once (setting `onboarding.free_drafts`), on Lawfecta's key; a second draft uses DELA actions.

## Help article
Not written in this release. The Help Center is built on its own line of work (step 99); a guide "Set up your agency with DELA" (audience: agency owners, plan Freelancer Business, switch guided_onboarding) should be added there. Noted for that work.

## Settings and switches it uses
- Switch `guided_onboarding` (step 96a), through `dela_start_on`: at "staff" it reaches the Lawfecta Team and the listed test accounts. Every part of this release follows it, the waiting gig and the details window included. Nothing new to turn on.
- Switch `agency_team` (the agency must be on for the owner), and `agency_hiring` for the agency's own gigs (unchanged).
- Setting `onboarding.free_drafts` (1): one free draft of both profiles.
- Existing: `profiles`, `freelancer_verification`, `verify.freelancer_linkedin`, `agency.post_requires_business_check`, `agency.invite_days`, the seats of the plan (`fl.team_seats`), `gig.min_budget_cents`, `gig.max_budget_cents`, the practice areas list and the Tech catalog. No new number.

## Questions to make it better (answered by Claude in acceleration mode, 2026-11-29)
1. Who gets it? **The same reach as 96a and 96b**: the switch guided_onboarding through dela_start_on (the Lawfecta Team and the listed test accounts at "staff"). No change for anyone else.
2. Who is an agency owner for the path? **A freelancer who owns an active agency** (Freelancer Business, the agency switch on). On the path's reach, a Freelancer Business account is made its agency the first time DELA loads, as the Agency page does. Team members, freelancers without an agency and owners who left Freelancer Business keep the freelancer path.
3. One box for both profiles? **Yes.** One draft returns the agency profile and the owner's own profile; free once, then DELA actions.
4. Does the owner's own profile copy the agency's practice areas, tools and services? **Yes, where the owner's are empty**, so the twelve items are filled without typing twice; the screen says so and the Profile page changes them.
5. Does DELA read the agency's website? **No.** Reading websites and help pages stays attorney only (decision 7); the box takes the agency's About text instead.
6. Do agencies get the "tools you use" row? **Yes, the picking** (tags from the Tech catalog, which drive matching); **no reading** (tool_reading stays attorney only, decision 7).
7. Screen 1's name and state: the business details for the check? **No.** The name is what attorneys see until the business check; the state is the home state, first among the states served. The business details (name as registered, state of registration) are asked in place at the first proposal or gig, filled in from screen 1.
8. Must a proposal wait for the business details? **No.** The window offers "Send without them"; nothing that worked before is newly blocked.
9. At "Post the gig", are who signs, the billing address and the notice email asked? **Yes, with the business details**, as the plan says; posting continues once they are saved.
10. Should an agency's gig wait for its checks like an attorney's waits for the license? **Yes**, on the same reach; it goes live by itself when both the business check and the owner's LinkedIn check are done.
11. When are the LinkedIn check, the availability and the invitations sent? **When the owner finishes screen 5**, as 96a does on its last screen. A LinkedIn address that is not a LinkedIn profile is refused on screen 4.
12. Which screens can be skipped? **Screens 2 to 5.** Home names the first skipped one after the path, with a button that opens it.
13. "I will set up my agency myself" opens? **The Agency page**, and the path is put away.
14. What counts in the admin area? **Each screen reached, the draft, the finish, a complete agency profile (the first value), the owner's check asked and passed, the team invited, the business details sent and checked, a gig that waited and went live by itself, and an agency proposal.** Counts only, no names.

## Success looks like
- A new agency owner lands on "Get started", types the agency's name and a few lines, and on screen 2 sees the headline, summary, practice areas, states and tools already filled in.
- Continue on each screen, with no typing, reaches screen 5; the owner's own profile has the agency's practice areas, tools and services.
- Several emails at once invite each team member once; a non-member and a full seat count are said.
- The reward shows the agency as attorneys see it on a proposal.
- Leaving at screen 3 and coming back opens screen 3.
- The first agency proposal asks for the business details in place, filled in; the proposal goes either way.
- "Post the gig" asks for the business details and who signs; a real agency's gig waits and goes live by itself once both checks are done.
- A team member never sees the agency's screens; the admin area counts the agency path without names.
- The accessibility rules pass on every screen and on the details window.
