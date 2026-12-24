# Feature brief: the profile audit trial tool

Step: 149b   Spec references: docs/briefs/step-149-profile-audit.md, "The trial before any member sees a number"
Status: questions answered (acceleration mode). Stacey 2026-12-24: "build the trial tool and run the score trial".

## Who
The Lawfecta Team only (the owner role starts a trial). No member sees or uses it. No plan is involved.

## What
Run the profile audit's own rubric on made-up sample profiles with a real AI, several times each, and keep what came back, so the Team can see before any member gets a number: how much the score of one profile moves between runs, whether a used rewrite lifts the criteria it was written for, and what one audit and one rewrite cost Lawfecta in AI tokens.

Done looks like: a table of results that answers those three questions for every sample profile, read with a plain select.

## Where
No screen. A trial is started with one database function and worked through by the existing job worker. Results sit in two new tables. Nothing is added to the member app, the admin area or a widget.

## When
The owner starts a trial by hand. Each step of it is one job and one AI call. It ends when every step of every profile is done or failed. There are no reminders and no automatic trials.

## Why
The score of step 149 is switched on for the Team only. Stacey decided a trial comes before any member sees a number. Only a signed-in member can start a real audit, and running audits on the test accounts would spoil them for her check, so the trial needs its own path that touches no member account.

## How it could go wrong
- It runs on a member's account by mistake: it cannot. A trial never reads or writes profile_audits, profile_audit_items or a member's Dela AI actions, and never writes member_profiles; it reads member_profiles only to copy a test account's saved profile once, at the start. A sample is text given at the start, or a copy of the saved profile of an account on the test_accounts list, taken once.
- Real member text reaches the trial: only test_accounts rows may be copied; any other member number is refused.
- Sensitive data in a sample: the same sensitive data check as the audit runs on every sample before any AI call; a sample that fails is marked failed and never sent.
- It runs up AI cost: limits in settings (profiles per trial, runs per profile), one trial running at a time, every step counted, tokens recorded for every call. One step asks the AI at most as often as the setting profile_audit.trial_attempts says (3): the first try and the tries after an AI error, an unusable answer or a job that stopped while the AI was writing. A step that ended is never done again.
- Someone who is not the owner starts one: the function checks the staff role at the moment it runs and is closed to the browser.
- Two starts at once: the second is refused while a trial is running.
- The worker is down or the AI is down: steps stay queued or are marked failed with the reason; the trial can be read at any time and shows what is missing.
- A job stops in the middle of a step, or every job of the trial dies (review of 2026-12-24): a step that has been running for longer than the worker's job lease (5 minutes) is taken over by the next job, and it ends as failed with "attempts_used" once its tries are used up. A job that only finds a running step waits, and stops after as many waits as fit in a lease and two more. A trial with no job left and no change for profile_audit.trial_stuck_minutes (10) is queued again by the worker (dela_profile_audit_trial_requeue), counted in requeues and written to the activity log. Cancel ends a running step as failed with "cancelled". RUNBOOK, "A stuck trial".
- The trial's AI use shows in the owner's own Dela AI figures: it is recorded under the owner who started it with the side "team", which is no workspace, so the Freelancer and Attorney figures of that person do not hold it. The admin area lists it as "Lawfecta Team", "Profile audit trial".
- Its numbers are read as member data: results carry "trial" in their table names and never appear on a member screen.
- A sample written to trick the judge changes the instructions: the samples go inside the same data fence as a real profile.

## Help article
None. There is no screen and no member use. The RUNBOOK gets a short section on starting and reading a trial.

## Settings and switches it uses
- profile_audit.trial_profiles_max (12) and profile_audit.trial_runs_max (5), in the "Profile audit" settings section.
- profile_audit.trial_attempts (3): how often one step may ask the AI in all. profile_audit.trial_stuck_minutes (10): minutes with no progress and no job before the worker queues the trial again; 0 turns that off.
- The weights, bands and questions_max settings of step 149, read as they are.
- Lawfecta's own AI key and model settings. Never a member's key.
- No new switch: nothing reaches a member. The owner role is the gate.

## Questions to make it better (answered by Claude, acceleration mode)
1. Where does it run? On the site's own worker, so the real key and model are used. Samples are made up, so no member data is involved.
2. Does it use Dela AI actions? No. It belongs to no member. Tokens are recorded so the cost is known.
3. How are rewrites tried? After the fresh runs, the tool takes the first run's help items, asks for each rewrite (with made-up answers that come with the sample where an item asks questions), puts the texts into a copy of the profile and audits that copy again with carry-over, as a member's "Rerun audit" would.
4. A screen for results? No. A select is enough for a trial that runs a few times. If the Team wants to run trials themselves, a card comes later.
5. Does it keep the sample text? Yes, in the trial's own tables, with the AI's answers, so a result can be checked. The owner can delete a trial.
