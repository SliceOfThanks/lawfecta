# Feature brief: Notices that open the right place, a Team to-do list for checks, and summaries you can turn off

Step: 98   Source: Stacey's notes "DELA Updates 11-28-26" (Google Doc)
Status: answered and built (2026-11-29). Stacey: "Use your suggestions for all 7, build it, test and deploy" (built in a cloud session, released from her Mac)

## What Stacey found (11-28-26)
1. Clicking a notification does not always take her to the action, task or section it is about.
2. A profile says "Waiting for a check", but she cannot tell where to do the check. She needs to mark a LinkedIn check as done and to do an agency business check.
3. She wants to turn summaries on and off: shown in notifications, and received by email.

## What the review of the code found
1. Notification links
   - Most notices carry a link and get an "Open ..." button. Five kinds carry no link at all, so there is nothing to click: the daily summary, release notices ("DELA x is live"), security notices (password locked, emergency pause), "AI work stopped" and "A file was not accepted".
   - Only the button opens the page. Clicking the rest of the row (title, text) does nothing.
   - A link can only open a member tab. Nothing can open a Lawfecta Team screen in DELA-Admin, so a Team notice cannot take Stacey to the Verification or Agencies tab.
   - Some links open only the tab (for example "Open your profile", "Open Agency") and not the exact section or item on it.
2. "Waiting for a check"
   - The tools exist. DELA-Admin, tab "Verification", card "Freelancer LinkedIn checks", button "Checked". DELA-Admin, tab "Agencies", button "Business details are right" or "Ask for a change".
   - They are hard to find: DELA-Admin has 28 tabs, the Team gets no notice when a freelancer asks for a LinkedIn check or an agency gives its business details, and the Overview tab has no "waiting on the Team" list.
   - On Staging today, 1 LinkedIn check is waiting (26 done).
   - The member's screen says "Waiting for a check" in two cases: when the check is with the Team, and when the freelancer has not asked for one yet. The second case should say what the freelancer must do instead.
3. Summaries
   - The only summary is the daily summary for owners (8am Lawfecta time). It always shows in notifications and is always emailed. There is no switch for either.
   - It also has no link (see 1).

## Who
Lawfecta Team (owners and staff with the verification role) for the checks and the daily summary. Every attorney and freelancer for notice links.

## What
- Every notification opens the exact thing it is about, by clicking anywhere on it.
- One "Waiting on the Team" list at the top of DELA-Admin with every LinkedIn check, license check and agency business check, each with its "Do it now" button that opens the right card.
- A notice (and, if Stacey wants, an email) to the Team when a new check comes in.
- A setting per person: daily summary in notifications on or off, by email on or off.

## Where
- DELA-App: the bell panel, the Notifications page, the Home "Urgent notifications" card, the profile status line.
- DELA-Admin: a new list at the top of Overview (or its own first tab), the Verification and Agencies tabs, a new "My notices" box under My account.
- Database: links on the five notice kinds; links that open DELA-Admin tabs; Team notices on new checks; the two summary preferences.

## When
- A Team notice when a freelancer sends a LinkedIn address, an attorney adds a license, or an agency saves its business details.
- The daily summary keeps its 8am time. Reminders that are due (restore drill, secret change) still arrive even if summaries are off, because they are safety items.

## Why
Stacey cannot approve members she cannot find. Freelancers stay "not ready" and cannot be matched until the check is done, so a slow check costs engagements.

## How it could go wrong
- A link to a gig, file or thread the person can no longer see: open the page and say "This is no longer available to you", never an error.
- A member clicks a link to a DELA-Admin tab: refused, they are sent to their own Home.
- A notice opens an item on the other side (attorney notice while on the freelancer side): switch sides first, then open it.
- Two Team members press "Checked" at the same moment: the second gets "Already done by ..." (the check is idempotent).
- Turning off summary emails must not turn off essential emails (security, release, restore drill).
- Old notices already saved without a link: give them a sensible place to open (the summary opens the Overview tab).

## Settings and switches it uses
- New: notices.team_check_alerts (on or off, and in-app or email), set in Settings.
- New per-person preferences: summary_in_app, summary_email (default on, so nothing changes until Stacey turns one off).
- Existing: verify.freelancer_linkedin, the daily summary time (quota.timezone).

## Questions to make it better
1. Which notification in your first screenshot did not open? If you remember its title, I will make sure that one is covered in the test.
2. Should the "Waiting on the Team" list be a box at the top of Overview, or its own first tab called "To do"? (I suggest its own first tab.)
3. When a new check comes in, how should the Team hear about it: a notice in DELA only, or a notice and an email? (I suggest a notice, plus one email a day listing what is waiting, so you are not emailed for each one.)
4. Should a check that has waited more than a set time (I suggest 2 working days) send a reminder to the Team?
5. Summaries: is the daily summary the summary you mean, or also something else (for example a summary in a member's own notifications)? If members should get a summary too, what should it contain and how often?
6. When summaries are off in notifications, should they still be kept somewhere to read later (for example the Overview tab), or not made at all?
7. Should staff with the verification role see the "Waiting on the Team" list, or only owners?

## Stacey's answers (2026-11-29: "Use your suggestions for all 7")
1. Not known: every notice kind is covered, and notices saved before this step open by their kind.
2. Its own first page, "To do". The admin area opens on it (finance staff, who do no checks, still open on Release Control).
3. A notice for each new check, plus one email a day listing what waits (email only, so the bell is not doubled).
4. Yes: a reminder (notice and email) once a check has waited the target, the setting verify.target_business_days (2).
5. The owner's daily summary only. Members get no summary.
6. Kept: every summary is stored (team_summaries, append-only) and the latest shows on To do, even with both choices off.
7. Owners, reviewers and support (the roles that may do checks) see To do and get the check notices; only owners get the summary.

## What was built
- Migration 0176_team_todo.sql: dela_alert gives every Team alert a link (dela_alert_link: the admin page by kind and the item id from its key), sends check alerts to owners, reviewers and support, and sends single check alerts without email. dela_notify can send email only. dela_team_waiting, dela_admin_todo, dela_admin_summary_prefs, dela_business_days. dela_daily_summary keeps the summary, sends it as each owner chose (a due safety reminder always arrives), emails the list of what waits, and sends reminders. member_prefs.summary_in_app and summary_email (default on). The agency alert names To do (it said "the People tab"), and a new save after "Ask for a change" alerts again.
- api: GET /admin/todo, POST /admin/todo/summary.
- App: a click anywhere on a notice opens it (bell panel, Notifications page; Home rows already did); Team notices open the admin page and item; older notices without a link open by their kind (ai_key: AI settings, file: Files, Team kinds: the admin page). The profile badge says "Add your license" or "Ask for the LinkedIn check" until the check is really with the Team.
- Admin: the "To do" page (first in the menu, opened first), "Do it now" opens the page and marks the item (?item=), the Daily summary card with the two choices. A link to an item that is gone says so.
- Tests: supabase/tests/team_todo_test.sql (30 checks), profiles_test.ts (1 test), tests/pw/todo-test.js (13 checks); foundation, workspace and profiles browser tests follow the new first page and wording.

## Success looks like
- Every notice kind opens the exact item, by clicking anywhere on the row, in the bell panel, the Notifications page and Home.
- A freelancer sends a LinkedIn address; the Team gets a notice; clicking it opens DELA-Admin on that freelancer's check; "Checked" makes the profile Ready and the freelancer gets a notice that opens their profile.
- The same for an agency business check and an attorney license check.
- A freelancer who has not sent a LinkedIn address sees "Add your LinkedIn address" instead of "Waiting for a check".
- With summaries off in notifications, no summary shows in the bell; with summary email off, no summary email; a due restore drill reminder still arrives.
- A member who opens a DELA-Admin link is sent to their Home.
