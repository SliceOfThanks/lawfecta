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

## Profile audit trial (step 149b)
A trial runs the profile audit on made-up sample profiles with the real AI, several times each, so the Lawfecta Team can see how steady the score is, whether a rewrite lifts it, and what it costs in AI tokens. It belongs to no member: it uses Lawfecta's own AI key, uses no Dela AI actions, and never changes a member's profile or audit. Only the owner can start one, and only one runs at a time. Brief: docs/briefs/step-149b-profile-audit-trial.md.

All of this is done in Supabase, Lawfecta AI project, SQL Editor.

- **Start one.** On a computer with the repository, run `python3 tools/profile_audit_trial/start_sql.py "Score trial" 3`. It prints one `select dela_profile_audit_trial_start(...)` with the eight samples of tools/profile_audit_trial/samples.json inside it, for 3 fresh audits of each sample. Paste what it prints into the SQL Editor and run it. The answer holds `trial_id`: keep it. Answers that refuse: `trial_running` (one is still going), `too_many` (more samples or runs than the settings profile_audit.trial_profiles_max and profile_audit.trial_runs_max allow), `bad_sample` (it names the sample and what is wrong), `not_a_test_account` (a member number that is not on the test accounts list).
- **What happens then.** The background worker does one step each time, one AI call at most, and goes on by itself: the fresh audits first, then a draft for each help item of the first audit, then one more audit of the sample with those drafts put in. A full trial of the eight samples with 3 audits each is about 65 AI calls when all goes well (64 at the most: 24 fresh audits, up to 32 drafts, 4 for each sample, and 8 audits of the changed copy) and can take an hour or more. If steps are tried again it is more: each of the 64 steps may ask the AI as often as the setting profile_audit.trial_attempts says (3), so 192 AI calls at the very most.
- **See how far it is.** `select status, (select jsonb_object_agg(status, n) from (select status, count(*) n from profile_audit_trial_steps where trial_id = t.id group by status) c) as steps from profile_audit_trials t order by created_at desc limit 1;` The trial is `done` when no step is left, and `failed` when no step ended well.
- **Read the result.** `select dela_profile_audit_trial_report('<trial_id>');` For each sample it gives the score and band of each fresh audit, the lowest, the highest and the spread; for each criterion its level in each audit and how many criteria differ; the score before and after the rewrites, and the levels of each rewritten part before and after; the AI tokens for each kind of step (total and average), with the provider and the model; and every step that failed or was left out, with the reason. A score is empty while a check held the number.
- **Read everything.** `select * from profile_audit_trial_steps where trial_id = '<trial_id>' order by seq;` Each row holds the sample as it was sent (`input`) and what came back (`output`): the levels with their reasons, the help items, or the draft's text.
- **Stop one.** `select dela_profile_audit_trial_cancel('<owner person id>', '<trial_id>');` Steps not yet started are left out, and a step that is running at that moment ends as failed with the reason `cancelled` (an answer that still comes back for it is not stored). What is already stored stays.
- **Delete one.** `select dela_profile_audit_trial_delete('<owner person id>', '<trial_id>');` It removes the trial with its samples and the AI's answers. A trial that is still going must be stopped first.
- The owner's person id: `select person_id from staff_roles where role = 'owner' and revoked_at is null;`
- Every AI call of a trial is in the AI usage records under the task `profile_audit_trial`, with 0 Dela AI actions.
- A sample that holds sensitive data is not sent to the AI: its step fails with a reason that starts with `sensitive:`. Its text is then cleared from the trial (step 149b fix 1): every step of that sample keeps only `{"key", "label", "redacted": true}` in `input`, a finished draft of that sample is cleared too, and the sample's steps that had not started end as failed with the reason `sensitive_data`. The results of audits of that sample that had already finished stay. The other samples go on. Until the worker reaches the sample (a few minutes at most), its text is stored as it was given, so never put real sensitive data in a sample.
- A member number in a sample (`"bd"`) is copied only when it is a login for tests: a test_accounts row that is not removed and whose note starts with "USE FOR TESTS". Any other number is refused with `not_a_test_account`.
- The order of the migrations: 0822 (the trial tool) has a lower number than 0830 and 0831 (Community's "Courses & Products") but was applied to the site after them. That is harmless: each of the three only adds things and none reads what another one makes. 0834 (fix 1) has the highest number of them and is applied last.

### A stuck trial
A trial is stuck when it stays `queued` or `running` and nothing moves. Only one trial can be open, so a stuck one blocks the next start (`trial_running`). Dela AI clears the usual causes by itself:

- **A step that never ended.** A step that has been `running` for longer than 5 minutes (the worker's job lease) is handed out again to the next job, which asks the AI once more. Each step may ask the AI at most as often as the setting profile_audit.trial_attempts says (3). The setting takes a whole number from 1 to 10, and profile_audit.trial_stuck_minutes a whole number from 0 to 1440: the admin area refuses any other value. A step that has used its tries ends as `failed` with the reason `attempts_used`, with no further AI call.
- **The background jobs died.** Every minute the worker looks for an open trial that has no job left and has not changed for as many minutes as the setting profile_audit.trial_stuck_minutes says (10). It queues a new job for it, and the trial goes on from where it stopped. Each time is counted in `requeues` and written to the activity log as `profile_audit_trial_requeued`.

All of this is done in Supabase, Lawfecta AI project, SQL Editor.

- **See whether it is stuck.** `select t.status, t.requeues, t.requeued_at, (select max(greatest(s.created_at, coalesce(s.started_at, s.created_at), coalesce(s.done_at, s.created_at))) from profile_audit_trial_steps s where s.trial_id = t.id) as last_change, (select jsonb_agg(jsonb_build_object('status', j.status, 'turn', j.payload->>'turn', 'run_at', j.run_at, 'error', j.last_error) order by j.created_at desc) from (select * from jobs where kind = 'profile_audit_trial' and payload->>'trial_id' = t.id::text order by created_at desc limit 3) j) as last_jobs from profile_audit_trials t where t.status in ('queued', 'running');` No row means no trial is open. `last_change` older than 15 minutes with no job in `queued`, `delayed` or `running` means the worker did not pick it up again.
- **Check the worker.** If the worker itself is down (admin area, Release Control: the card for this site says "Worker stopped", or "Worker last ran" is many minutes ago), no trial can move. Fix that first: the trial goes on by itself afterwards.
- **If `requeues` keeps rising and no step ends**, stop the trial: `select dela_profile_audit_trial_cancel('<owner person id>', '<trial_id>');` Read what it stored with `select dela_profile_audit_trial_report('<trial_id>');`, then start a new one. The `not_done` list in the report names each step that failed and why.
- **To stop the worker from queueing a trial again**, set profile_audit.trial_stuck_minutes to 0 (admin area, Settings, "Profile audit").

## Rules Claude follows for every version
- All automatic tests must pass on GitHub (workflow "Tests"). A version is recorded with its passing test run and plain release notes, or not at all.
- Push to Live refuses any version whose tests did not pass.
- Database changes are only added. A change that removes or renames something older versions use is split into steps, and the final step is recorded as a breaking change, which blocks going back past it.
- Outside libraries are pinned to exact versions and updated only on purpose, with tests.
- Every BD widget version is saved in GitHub. The Releases tab links the widget code for each version, so going back can include the widgets.
- Staging never holds real member data. "Reset Staging test data" (Releases tab) clears test activity when it gets messy.
- Step 116: before going back to a version older than step 116, turn the switch profile_two_way off (admin area, Switches). Older code does not clear boxes on the public page or read it, and the help article "Your profile form and your public page always match" shows only while the switch is on.
