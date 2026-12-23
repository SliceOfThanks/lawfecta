# Feature brief: the top header of the freelancer Profile editor (Edit profile and the status banner)

Step: 130   Source: Stacey's mock-up and "Dela AI Edit Profile Handoff" (PDF, Dec 2026, Freelancers + Agencies, desktop)
Status: questions answered by Claude (acceleration mode), built, release for admin testing

## Who
Freelancers and agency owners, every plan (fl_free, fl_plus, fl_pro, fl_business), on their own Profile page while they edit it. The page attorneys see when they open a profile ("Preview profile", Talent) is not changed. Attorneys' "Profile and verification" page is not changed.

## What
At the top of the Profile page the member sees, in one place: whether attorneys can find them in Talent, how far they are, what needs attention, and one button for the next step. Replaces the title "Your profile", the line "Not yet visible in Talent · Profile details complete · ... View requirements".
- A breadcrumb "Account / Profile" ("Account" opens Settings), the title "Edit profile", a line naming the profile being edited, and the buttons "Preview profile" and "Help".
- One status banner: an icon, a title ("Hidden from Talent", "Visible in Talent", "Matching paused", or "Checking status"), one sentence, a progress bar with "N of M complete", "View checklist" (or "Hide checklist") and one main button.
- "View checklist" opens every readiness step inside the banner. What needs attention is first and highlighted. Each row has its own link: "Edit" for a profile item, "View status", "Start the LinkedIn check" or "Review details" for the LinkedIn check, "Update availability" for availability. "How matching works" folds out at the bottom and stays after everything is done.
Done means a freelancer knows, without scrolling, whether attorneys can see them and the one thing to do next.

## Where
DELA app, Profile tab (/dela?tab=profile), freelancer and agency workspaces, top of the page above "Your availability". Code: app/dela-app.js profileHeader(), styles .pfb-* in shared/dela-core.js.

## When
Every time the Profile page draws (after every save, availability choice or LinkedIn action the page reads the profile again, and the banner follows the server's answer). The checklist opens by itself on a first visit while steps are left, is folded when the member is match-ready, and after that stays the way the member last left it.

## Why
Members open the page and do not know if they are visible or what to fix; the old line said three part states and sent them to another tab. Members who reach match-ready get gigs and invitations, which is what Lawfecta earns from.

## How it could go wrong
- A guessed state: the banner reads only the server's readiness, verification and availability (prof.data.state). With no state it says "Checking status" with "Retry", never a zero or a guessed visibility.
- Silent availability confirmation: "Confirm availability" and "Update availability" only open and focus the "Your availability" choices; the member still clicks a choice. Tested: no availability request is sent.
- Losing typed work: opening and closing the checklist does not redraw the page, so a typed headline, the chosen section and the scroll stay. "Edit" opens the section without a save.
- A paused account: "Matching paused" with "Contact support" first, because editing cannot fix it.
- A pending check: says the Lawfecta Team is reviewing; never asks to send it again.
- A deliberate "Not taking new work" is kept and named as a choice ("You've chosen not to take new work."), not as an expired confirmation.
- Different requirement counts: the rows and the count come from the account's own required items (readinessSteps), never from the mock-up's five rows.
- Collisions with the two other Profile chats (step 128 Services & skills, step 129 tabs): only the header block is replaced, behind its own switch.

## Help article
New: "Your Profile status banner" (docs/help/articles/freelancer/profile-status-banner.md), freelancers, every plan, switch profile_header, screen profile. The article "Become match-ready" step 1 names the old badge; its new wording is in the release hand-off, for the day the switch goes to Everyone.

## Settings and switches it uses
- Switch profile_header (migration 0520), off by default; released to the Lawfecta Team and the test accounts for admin testing (state "list"; Stacey at release, 2026-12-15: "Yes just for the test accounts"; the access list holds only test accounts: its 53 people are the ones dela_test_member counts, so the earlier note that it holds about 50 member accounts was wrong); Everyone after Stacey's check.
- profile.availability_reconfirm_days (read through the profile's state, st.availability_days) in "How matching works".
- No price, fee or limit.

## Questions to make it better (answered by Claude, acceleration mode; Stacey can ask for a change)
1. Only the header, or the whole page in the mock-up (left menu with Work availability, Meeting hours, LinkedIn check and Documents)? Answer: the header only, as asked. The menu and tabs belong to steps 128 and 129 in other chats.
2. Where do the availability buttons go? Answer: to the existing "Your availability" choices just below the banner, focused; they never confirm by themselves (PDF page 2).
3. What do the rows list? Answer: every readiness step the account really has (each required profile item, the LinkedIn check, availability), not-done first. The count is the same as the "Matching & verification" tab's card.
4. When is the checklist open? Answer: open on a first visit while steps are left, folded when match-ready, then the member's own choice (kept in the browser). Later visits with no choice made start folded, like the mock-up's default view (AI review issue 95, step 130b: the help article now says so).
5. What does "Help" open? Answer: the new Help Center article in a new tab; the button shows only when the Help Center is on for the member.
6. What does "Account" in the breadcrumb open? Answer: Settings, the account area of DELA.
7. Agency workspace label? Answer: this page always edits the member's own freelancer profile (the agency profile has its own page), so the line under the title says "Your freelancer profile. Save each section as you go." for agency owners too (PDF page 5: label the active identity).
8. Keep the readiness card in "Matching & verification"? Answer: yes, unchanged; the banner is the short form of it.
9. Order of the main button when several things are missing? Answer: paused account, then missing profile items, then a LinkedIn check that needs the member, then availability, then a pending check, then "Preview profile" when visible: always something the member can do first.

## Success looks like
- Each banner state shows its title, sentence and button (automated: tests/pw/profile-header-test.js).
- Typing a headline, opening and closing the checklist and opening a missing item keeps the typed text.
- "Confirm availability" opens the choices and sends nothing.
- Keyboard: Tab, Enter and Space work; the toggle says expanded or collapsed; progress reads "N of M complete"; each Edit link names its item.
- Switch off: the old header, unchanged. Attorney side: unchanged.
