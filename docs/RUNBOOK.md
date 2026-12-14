# DELA runbook: what to do when

Plain steps for Stacey, and the rules Claude follows. Never paste a password, token or secret in chat.

## Something is wrong on Live right now
1. **Stop the harm first.** /dela-admin on Live > Overview > Emergency pause.
   - "All of DELA": members see a short message, the Lawfecta Team keeps working.
   - Or pause one part: AI help, New payments, Payouts, Monthly renewals, Outside connections, Emails.
   - Every pause and unpause emails you and is saved in the audit log.
2. **If one feature is the problem,** turn its switch Off (Switches tab) instead of pausing everything.
3. **If the new version is the problem,** Staging > Releases > the version that was live before > "Go back to this version" > your release password.
   - DELA first checks that version still works with today's database. If it does not, the button says so; ask Claude for a fixed version.
4. Tell Claude what happened. Claude fixes it on Staging and adds a new version for you to test and push.

Things no button can undo: money that moved, emails already sent. Those are fixed with new records (a refund, a correction notice).

## A release that would take live work off the site (step 132)
- Dela AI refuses to switch the site to a version that does not contain the version live now. This stops two chats that release close together from undoing each other's work (it happened on 2026-12-13).
- Claude reads the answer when releasing: "checking" (ask again in a minute), "drops_live" (bring the live version into the branch first, then release again) or "could_not_check" (GitHub did not know the version).
- Going back to an older version on purpose is still possible: Claude uses the "go back" command with the reason in a sentence. Release Control, Activity shows it as an override, and you get an alert.
- Claude asks this check first, before any database change or server update. A version that would take live work off the site changes nothing at all.
- Three ways switch the version without this check: the Release Control buttons (Push to Live and "Go back to this version"), the automatic go back after a push, and a change made by hand in the database. Each still writes a line in Release Control, Activity. A release line there with no note and no "override" means the check was not used.
- If the live version changes between Claude's check and the switch, the switch is refused. Claude then puts back the server code of the version live now, and every database function the refused version replaced, as it was before (`dela_code_restore_functions`). A function another release changed in the meantime is left as it is.
- The server checks itself every minute: when its code comes from a copy that split off from the version the pages run, you get an alert, "The server code is missing work that is live on the pages". The fix is to deploy the server function of the version the pages run. The health page shows the server's commit as `api_commit`.
- tools/deploy_function.sh refuses to deploy a commit that does not contain the version the pages run.
- When the server cannot ask GitHub (GitHub refuses it for a long time, or after going back to a version older than step 132), Claude asks GitHub itself and records GitHub's answer by hand. Release Control, Activity shows "release check by hand", and you get an alert. A fix is never stuck, and nobody needs to change the live version by hand. An answer by hand never replaces one GitHub gave, and if GitHub later disagrees with it, you get an alert.
- Going back is only to an older version. A new fix always goes out as a release, with the check.

## Release Control (the first tab of the Staging admin area)
- Staging and Live health, the next version's steps, version history with Go back, activity, and Live setup, in one place.
- Push or go back: release password, then a 6 digit code by email and text (when set up). Five wrong passwords or codes lock pushing for 30 minutes and alert the owners.
- A push needs the ChatGPT test report saved (setting release.require_report).
- After a push, GitHub watches Live for release.watch_minutes (15). Three bad health checks in a row: Live goes back to the version it had, by itself, and the owners get an email and a text. A go back started by the owner stops the watch.
- Staging checks Live every minute (setting live.project_ref). Three bad answers in a row, once Live has been healthy, alert the owners; a recovery alert follows.
- Alerts: email to every owner; text to alerts.sms_to when alerts.sms is on and BREVO_API_KEY is set in Staging.

## Monitoring (set up once)
- Create a free account at UptimeRobot (or a similar uptime service) with your email.
- Add two HTTP monitors, every 5 minutes, alert after 2 failures:
  - Live: https://<live project id>.supabase.co/functions/v1/api/health
  - Staging: https://<staging project id>.supabase.co/functions/v1/api/health
- The health check fails (503) if the database or the background worker stops. It also reports whether DELA is paused.
- Every morning at 8 (Lawfecta time) owners get a DELA daily summary: sign ins, people turned away, failed background jobs, active holds, plus any reminders below.

## The six-hour check (step 93)
- Every six hours (setting health.check_hours) DELA checks its own database, asks Stripe, the website and Brevo whether they answer, and asks Stripe how each refund of the last 30 days ended.
- Each problem is emailed to the owner at once, and once a day while it lasts. A fact that does not change by itself (a missing key, Stripe in test mode while real payments are on) is said once.
- See it and run it by hand: admin area, menu group "Safety", "Jobs", card "Six-hour check", button "Run the check now".
- It runs on DELA's own server, so it does not need Stacey's Mac or the Claude app to be on.

## Backups and the quarterly restore drill
- The Supabase Pro plan makes a daily backup of each database automatically. Files (when DELA stores them) are backed up separately.
- Point-in-time recovery (restore to any minute) is a Supabase add-on, about $100 a month. Turn it on for Live before real payments start.
- Every three months the daily summary reminds you to run a restore drill. Claude does the drill on Staging:
  1. Note a few counts on Staging (people, plans, settings).
  2. Restore Staging from the latest backup in Supabase > Database > Backups.
  3. Check the counts, sign in with a test account, and check the Releases tab.
  4. Write the result in docs/restore-drills.md with the date.
- A Live restore is only ever started by you, in your Live Supabase organization.

## Changing secrets (yearly, or at once if one may have leaked)
The daily summary reminds you once a year.
- **BD shared secret (no downtime):**
  1. Make a new secret (40 letters and numbers).
  2. In both Supabase projects, add it as BD_SHARED_SECRET_NEXT. DELA now accepts the old and the new one.
  3. In BD, put the new secret on line 11 of DELA-Auth. Click Refresh Live Site.
  4. In both Supabase projects, set BD_SHARED_SECRET to the new secret and delete BD_SHARED_SECRET_NEXT.
- **Release password:** Staging > Releases > Change your release password.
- **Supabase access token (GitHub secret SUPABASE_ACCESS_TOKEN):** create a new token in Supabase, replace the GitHub secret, then delete the old token in Supabase.
- **GitHub push trigger (Staging secret GITHUB_DISPATCH_TOKEN):** create a new fine-grained token (lawfecta only, Actions read and write), replace the Staging secret, delete the old token.
- **RELEASE_CI_SECRET:** make a new value and replace it in both GitHub and Staging at the same time.

## OpenAI account settings (Stacey 2026-11-05)
The security page promises that OpenAI does not train on DELA's data. Two settings on Lawfecta's OpenAI account back that up. Only the OpenAI organization owner can change them.
1. Training off (check once a quarter):
   - Go to https://platform.openai.com/settings/organization/data-controls (log in with the Lawfecta OpenAI owner account).
   - On the "Data controls" page, find the "Sharing" section. Every choice there ("Share inputs and outputs with OpenAI", "Share evaluations and fine-tuning data", feedback) must be off, or "Disabled", for the organization and every project.
   - OpenAI's default is off. If anything is on, turn it off.
   - Write the date you checked, and what you saw, at the bottom of this section.
2. Zero Data Retention (one request, then wait):
   - Zero Data Retention is not a switch you can turn on yourself. OpenAI approves it for eligible accounts.
   - Go to https://openai.com/contact-sales and ask for "Zero Data Retention for our API organization". Say that Lawfecta is a legal services platform for attorneys, that the API is used for drafting process documents and checking uploads for client information, and give the organization ID (Settings, Organization, General, "Organization ID").
   - When OpenAI approves it, tell Claude. Claude then sets security.openai_zdr to true in the admin area settings, and the security page changes its OpenAI sentence by itself.
   - Until then the page says OpenAI may keep inputs for up to 30 days for abuse monitoring and does not train on them.

Checked:
- (date, who, what the Sharing settings said)

## Rules Claude follows for every version
- All automatic tests must pass on GitHub (workflow "Tests"). A version is recorded with its passing test run and plain release notes, or not at all.
- Push to Live refuses any version whose tests did not pass.
- Database changes are only added. A change that removes or renames something older versions use is split into steps, and the final step is recorded as a breaking change, which blocks going back past it.
- Outside libraries are pinned to exact versions and updated only on purpose, with tests.
- Every BD widget version is saved in GitHub. The Releases tab links the widget code for each version, so going back can include the widgets.
- Staging never holds real member data. "Reset Staging test data" (Releases tab) clears test activity when it gets messy.
- Step 116: before going back to a version older than step 116, turn the switch profile_two_way off (admin area, Switches). Older code does not clear boxes on the public page or read it, and the help article "Your profile form and your public page always match" shows only while the switch is on.
