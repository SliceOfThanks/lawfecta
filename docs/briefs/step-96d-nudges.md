# Feature brief: nudges that finish the rest, and faster approval

Step: 96d (the fourth release of step 96; the whole plan is docs/briefs/step-96-fast-onboarding.md, "What the member sees if they stop part way", What to build 5 and 6, decision 1, "Order of work" 96d)
Spec references: step 3 (profiles, the LinkedIn and license checks, availability), step 13 (the guide's day 2 and day 7 reminder emails, setting onboarding.reminder_days), step 28 (proposals), step 95 (test accounts), step 98 (the Team's alert and To do page for waiting checks), steps 96a, 96b and 96c (the three guided paths)
Status: built in acceleration mode (Stacey 2026-11-19 and 2026-11-29: build, test and release without asking). The questions below were answered with the recommended choice; Stacey can ask for a revision.

## Who
- Every new member who has not finished: a freelancer, an attorney, an agency owner (on their freelancer side). A person with both sides gets each side's own next thing.
- Attorneys and agencies that receive proposals (they see "LinkedIn check in progress").
- The Lawfecta Team (their alert for a waiting check is the one from step 98, unchanged).

## What
1. **One next thing on Home.** The "Complete your profile" card shows only the one thing that helps most now, in a few words, what it gains, and one button. The button does it on Home (send the LinkedIn check, confirm availability, the license form) or opens the exact screen (the guided path at the right screen, the Profile at the right section, a skipped screen, the Agency page). The order:
   1. the guided path, while it is not finished (attorneys, agency owners, and freelancers who started it or whose profile is incomplete),
   2. the first missing profile detail,
   3. the check: send the LinkedIn profile (or send it again, with the Team's reason) or the bar license,
   4. availability (freelancers),
   5. a screen skipped on the attorney's or the agency's path,
   6. the agency's own profile (its owner),
   7. a check with the Team: no action, "It usually takes up to N business days. You get a notice when it is done." (and, for a freelancer within decision 1, "You can send proposals now." with "See open gigs"),
   8. a photo (freelancers, optional, last).
   When nothing is left, there is no card.
2. **The day 2 and day 7 reminder emails name that one thing** ("One thing left: Send your LinkedIn profile for the check"), say what it gains, and link straight to it (`/dela?tab=home&next=KEY&side=SIDE`). The same words go to the notice in DELA. No email when nothing actionable is left (a wait, or only the optional photo). Same days, same once-per-day rule as before, the member's own email choice kept.
3. **The link is safe if things changed.** If the thing was done between the email and the click, Home says "That is done already. Here is the next thing." A link for the member's other workspace shows "This link is for your freelancer workspace" with "Switch to the freelancer workspace". A link never does an in-place step by itself (it puts the keyboard on the button).
4. **The expected time on screen** from the setting `verify.target_business_days`: on Home, on the in-place LinkedIn and license steps, on Work and the proposal form while the check waits, on the freelancer path's last screen and on the agency path (which said "one business day" in words before).
5. **Decision 1: proposals while the LinkedIn check is with the Team.** A freelancer whose profile is complete and whose availability is confirmed, and whose only missing piece is the LinkedIn check the Team has not answered yet, sees the public open gigs on Work, opens them and sends proposals. The attorney sees the badge "LinkedIn check in progress", reads and compares the proposal, can message, and chooses it only once the check has passed ("You can choose it once the check has passed."). When the Team decides, the attorney gets a notice: "Nora's LinkedIn check passed" (the proposal can now be chosen) or "did not pass" (it cannot be chosen unless a new check passes). The attorney's email about the new proposal says the check is in progress.

## Where
- Member app: Home ("Complete your profile", "One thing left", "Almost ready", "One more thing for your profile"; "This link is for your ... workspace"), Work (the line above the lists), a gig's "Your proposal" card, the attorney's "Compare proposals" card, the freelancer path's last screen, the agency path's screen 6 and its details window.
- Email and notice: the day 2 and day 7 reminder (kind guide_reminder); the attorney's notice when a check is decided (kind gig_proposal).
- Server: `/me` and the first load carry `next` (the one next thing) and `checks` (`days`, `send_while_checking`); `/work` carries `checking`; `/gigs/proposals` gives each proposal `check`; `/proposals/send` answers `checking`.
- Database: migration 0183 (`dela_next_thing`, `dela_nudge_field`, `dela_nudges_on`, `dela_checking_send_on`, `dela_li_checking`, `dela_fl_checking_ready`, `dela_freelancer_eligible_send`, `dela_proposal_check`, the trigger `linkedin_checks_proposal_check`, the column `proposals.sent_while_checking`; `dela_guide_daily`, `dela_proposal_send`, `dela_proposal_send_as`, `dela_proposal_select`, `dela_gig_proposals`, `dela_proposal_notify`, `dela_gig_access` and `dela_work` keep their signatures and their old behaviour outside the reach).

## When
- The card shows on every visit to Home while something is left. The emails go on days 2 and 7 after the side was made (setting onboarding.reminder_days), from the daily job, with what is next on that day.
- A proposal can be sent from the moment the check is with the Team; it can be chosen from the moment the check passes.

## Why
The plan's drop-off point is "stopped part way". A list of eleven missing things is easy to put off; one thing with one button is not. The email that names the one thing, and opens it, brings people back to exactly where they stopped. The LinkedIn check is the longest wait; letting a ready freelancer send proposals during it means their first proposal is not a day or two late, while the attorney still only hires checked people.

## How it could go wrong
- **The thing is done between the email and the click**: Home says "That is done already" and shows the next one. Everything is worked out again at the moment the page loads.
- **A link for the other workspace**: Home offers the switch; after it, the workspace is read again and the link's request is done there. A link for a side the person does not have is ignored.
- **A link does an action by itself**: never. Availability and the LinkedIn check are only done by the member's click.
- **Double clicks**: the button is disabled while it works; the LinkedIn check sent twice is one check (the server answers "duplicate"); availability confirmed twice is the same; a proposal sent twice is one proposal.
- **Permission at the moment it runs**: every button calls the same server command as the Profile page (`/linkedin/submit`, `/profile/availability`, `/licenses/add`), which checks the side and the account then. Choosing a proposal checks the freelancer's check when it runs (`check_in_progress`).
- **A check already passed**: it is never nudged; the badge goes away; Choose comes back.
- **A check that does not pass**: the attorney is told and cannot choose; the freelancer's Home asks them to send it again, with the Team's reason.
- **Too many emails**: the same days as before and the same dedupe key, so one reminder for each day whichever version sends it; a wait or the optional photo is never emailed; the member's "email me" choice and the mail adapter's unsubscribe and "quiet until first sign-in" rules apply as before.
- **Both sides held by one person**: each side has its own next thing, own card and own email; the email says "in your attorney workspace".
- **A freelancer who is not ready in other ways** (profile incomplete, availability out of date, "Not taking new work", a check that needs more): cannot send; the rule only lets the check itself be pending.
- **Agency owners**: they send for the agency under the same rule (their own check pending); the team members they name must be ready as before.
- **Outages**: if the next thing cannot be read, Home shows the card as before.

## Help Center article (draft for step 99)
Not written into docs/help here (step 99's line of work owns it). Ready to add:

```
---
slug: your-next-step
title: Your next step on Home
audience: everyone
plans: all
switch: onboarding_nudges
screen: home
last_checked: 2026-11-29 release (step 96d)
---

## What this guide covers
What the card at the top of Home asks you to do next, and what the reminder emails link to.

## What it is
While your workspace is not finished, Home shows one card with **one next step**: what it is, what it gives you, and one button. The day 2 and day 7 reminder emails name the same step and open it.

## Why you would use it
You never have to work out what is missing. One step at a time, the button does it or opens the exact place.

## How to use it
1. Open **Home**. Near the top is the card **Complete your profile**, **One thing left** or **Almost ready**.
2. Read the bold line (your next step) and the grey line under it (what it gives you).
3. Click the dark red button under it. Some steps happen right there: **Send for the check** sends your LinkedIn profile, **I am available for new work** confirms your availability, **Add my license** opens the license form. Others open the page where the step is.
4. The card moves on to the next step. When nothing is left, the card goes away.
5. In a reminder email, click the button. If you already did that step, Home says **That is done already** and shows what is next.

## The goal
No card on Home: your profile is complete, your check has passed, and you are available.

## Use it to full capacity
- Freelancers: while the Lawfecta Team checks your LinkedIn profile (usually up to {num:verify.target_business_days} business days), you can send proposals. The attorney sees **LinkedIn check in progress** and can choose you once it passes.
- A link for your other workspace offers **Switch to the ... workspace**.

## Rules and common mistakes
- A link in an email never does a step for you. It only brings you to the button.
- An attorney can choose a proposal only after the freelancer's check has passed.

## If something goes wrong
- **That is done already**: you did it before you clicked the link. Follow the next step shown.
- **Paste your LinkedIn profile address**: use the address of your own profile, which looks like linkedin.com/in/your-name.

## Related
- help:quick-start-freelancer
- help:quick-start-attorney
- help:notifications-and-emails
```

## Settings and switches it uses
- New switch `onboarding_nudges` (created off): Home's one next thing, the reminder emails that name it, the link handling. At "staff" (dela_nudges_on) it reaches the Lawfecta Team and the listed test accounts, like guided_onboarding.
- New switch `proposals_while_checking` (created off): decision 1. At "staff" (dela_checking_send_on) the same reach. Kept apart from the nudges because it changes who can send proposals, a business decision of its own.
- Existing: `verify.target_business_days` (the expected time; 2 today), `onboarding.reminder_days` ([2, 7]), `profile.availability_days`, `profile.required.attorney` and `profile.required.freelancer`, `verify.freelancer_linkedin`, switches `profiles`, `flex_gigs`, `public_gigs`, `guided_onboarding` (the paths), `onboarding_widget` (the old reminder, outside the reach). No new number.

## Questions to make it better (answered by Claude in acceleration mode, 2026-11-29)
1. What does Home's card show? **One next thing**, with what it gains in a few words and one button that does it on Home or opens the exact screen. The progress bar and "11 of 12 details complete" stay while the profile is incomplete; a quiet link "See all 11 details in my profile" opens the Profile.
2. Which things are done on Home, and which open a screen? **On Home**: send the LinkedIn check (the address from the profile is filled in), confirm availability, the license form (the in-place form from 96b). **Opened**: the guided path at its screen, a missing detail at its Profile section, a skipped screen, the Agency page, the photo.
3. In what order? **The path first, then missing details, the check, availability, a skipped screen, the agency's profile, the wait, the photo.** The check comes before availability because it takes the longest.
4. Do the reminder emails change days or number? **No.** Days 2 and 7 (setting onboarding.reminder_days), the same dedupe key, so never more than before.
5. What do they say? **"One thing left: <the thing>"**, the gain, and a button to it. For a person with both sides, "One thing left in your attorney workspace: ...".
6. When do they stop? **When nothing actionable is left** at the time the daily job runs: a wait for the Team or the optional photo is never emailed.
7. What if the thing is done between the email and the click? **Home says "That is done already. Here is the next thing."**
8. Can an email link do the step itself? **No.** It brings the member to the button (the keyboard on it); only forms open by themselves (the license form).
9. Decision 1: may freelancers send proposals while the LinkedIn check is pending? **Yes**, behind its own switch `proposals_while_checking` at the same reach as guided_onboarding. Only "pending" counts; "needs more" and "not passed" do not; the profile must be complete and availability confirmed.
10. Can the attorney choose such a proposal? **Not until the check passes** ("You can choose it once the check has passed."). They can read, compare and message.
11. Is the attorney told when the check is decided? **Yes, a notice** (not an email): "...'s LinkedIn check passed" or "did not pass".
12. Where is the expected time shown? **Wherever a check is waited for or asked**: Home, the in-place steps, Work, the proposal form, the freelancer and agency paths, the license form (as before), read from verify.target_business_days.
13. Does the Team need a new alert? **No.** Step 98's alert on every new check, the To do page and the reminder after the target days already do it.
14. A new switch or an existing one? **Two new switches**, created off, so Stacey can open the nudges and decision 1 separately; both at "staff" reach the Team and the listed test accounts.

## Success looks like
- A new freelancer's Home shows one thing, with its gain and one button; "Add it now" opens the Profile at the right section.
- "Send for the check" on Home sends the LinkedIn check once (double click included); the card moves to availability; "I am available for new work" moves it to "Almost ready" with the expected time.
- The email link for a done thing says "That is done already"; a link for the other workspace offers the switch.
- While the check waits, the freelancer finds the open gig and sends a proposal; the attorney sees "LinkedIn check in progress" and no Choose; once the check passes the attorney is told and Choose is there.
- An attorney's card names the license; the notice from the reminder opens the license form.
- The accessibility rules pass on the cards and the license form.
- Outside the reach, Home, the emails and the proposal rules are as before.
