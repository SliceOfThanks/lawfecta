# Feature brief: a release must contain the code already live

Step: 132   Spec references: CLAUDE.md "Staging first, and only Stacey pushes to Live"; AI review 2026-12-14 (GitHub issue 84, Security); docs/briefs/step-94-code-store.md
Status: questions answered (acceleration mode; Stacey chose the simpler version on 2026-12-14), approved to build

## Who
Whoever releases a version to the site: a Claude chat through the Supabase connector, and Stacey when she asks for a release. Nobody else sees it. Members, attorneys and freelancers see no change.

## What
A release switches the site to one exact commit with `dela_code_release(commit, note)`. From now on that switch is refused when the new commit does not contain the commit the site runs now (the setting `code_version`). "Done" means: a version built from an older copy of the code can no longer go live and take released work off the site.

Deliberately going back to an older version stays possible with a separate command, `dela_code_go_back(commit, note)`. It needs a written reason, writes an "override" line in Release Control, Activity, and sends the owner an alert.

## Where
- Database (Supabase, Lawfecta AI project): `dela_code_release`, the new `dela_code_ready`, `dela_code_go_back`, `dela_code_check` and the table `code_ancestry`; `dela_code_pull` now also asks for the check.
- Server function `api`, the worker: a new job `code_check` asks GitHub's compare page (`api.github.com/repos/<code.repo>/compare/<live>...<new>`) and records the answer.
- Admin area: Release Control, Activity shows the override line. No new screen.

## When
- `dela_code_pull(commit)` queues the check against the commit live at that moment. It runs within a minute, while the copy is made.
- `dela_code_release(commit, note)` reads the recorded answer for the commit live at that moment. If the site moved on since the check (another release in between), it queues a new check and answers "checking"; asking again a minute later gives the real answer.

- Every release asks first: `dela_code_ready(commit)` gives the same answer the release would give and changes nothing. A Claude chat runs it before any migration or server deploy (docs/SESSION_HANDOFF.md section 5, step 3), so a version that would take live work off the site changes nothing at all (AI review, issue 101).

## Why
On 2026-12-13 the step 112b chat released 2c500088 ten minutes after step 125 released 163f1831. 2c500088 did not contain step 125 (GitHub: "diverged", 13 ahead, 20 behind), so the pages lost step 125 while the api function kept it. The only guard was a written note ("ANY LATER RELEASE MUST CONTAIN ..."). Several chats release in parallel; a written note does not stop a race. Members must never lose a feature that was announced to them.

## How it could go wrong
- GitHub does not answer (down, rate limit): the job is tried again. A 404 (unknown commit, private repository without a key) is recorded as "unknown" and the release is refused with "could_not_check". Refusing is the safe side. `dela_code_go_back` is not the way out for a new version: it goes only to older ones (AI review, issue 102). When the server cannot ask GitHub (GitHub refusing it, or after going back to a server older than step 132), the releasing chat asks GitHub itself with its own `gh` and records that answer with `dela_code_check_by_hand`: GitHub's words and numbers only (numbers that do not match the status are refused), a reason, an Activity line "release check by hand" and an alert to the owner. It is refused while the server is still asking and once an answer is there, so it never replaces an answer GitHub gave (AI review, issue 103). GitHub's own answer through the server replaces it if it comes later, and if that answer disagrees the owner is told.
- Two chats release at once: each check is tied to the live commit it was made against, so a check made before the other release does not count after it. Two releases in the same second: the release locks the `code_version` row, so the second one waits, then is checked against the version the first one put live (AI review, issue 88).
- A deliberate rollback is blocked: that is what `dela_code_go_back` is for. A short or empty reason is refused. It goes back only to a version that was live before (the Activity list) or one GitHub calls "behind" (an older copy of the live code). A newer or split-off version is refused with "not_older", so the go back is never a way round the merge (AI review, issue 88).
- GitHub never answers (busy for a long time, a wrong `code.repo`, or a server function older than step 132 that does not know the job): after `release.check_minutes` (10) the release is refused with "could_not_check" and a plain reason, never "checking" forever. GitHub's 403 and 429 ("too many asks") are tried again; a refused key (401) and an answer with no status are kept as "unknown" with the reason.
- The "Go back to this version" button in Release Control and the automatic go back after three bad health checks run through tools/promote.mjs, which writes the setting directly. They do not call `dela_code_release`, so the guard does not block them.
- The live value is not a commit (a fresh database says "main"): there is nothing to protect, so no check.
- Releasing the commit that is already live: still answers ok and changes nothing.
- Someone edits the `code_version` setting by hand. This bypasses the guard. Stacey chose the simpler version, so there is no lock on hand edits. The trigger from step 94b still writes an Activity line for every hand edit, and docs/SESSION_HANDOFF.md section 5 no longer tells anyone to edit it by hand.
- tools/promote.mjs (the old two-project push) is left unchanged, as Stacey chose. A test (tests/promote_test.mjs) holds that its push, its go back and the automatic go back switch the version themselves, so a go back works even when GitHub cannot be reached.
- A release that checks only at the switch would already have put its migration and its older server code on the site (AI review, issue 101, must fix). So the check comes first, with `dela_code_ready`; the switch checks once more. If the live version moves between the two, the switch is refused and the chat puts back the server code of the version live now.
- A stuck check, asked again, must start the wait again: only the newest check counts (issue 101). A `release.check_minutes` that is not a whole number counts as 10 and never stops a release with a database error.
- A chat reads the release guide from the top and follows an old order (issue 102, must fix): section 5 is now one order, steps 1 to 8. The migration step's first line, `perform dela_code_ready_or_stop('<sha>')`, stops it unless the check says ok, so the database change itself refuses; the server deploy asks `dela_code_ready` again right before.
- The switch is refused after the migration (another release in between): the guide puts back the live server function and the live definitions of every database function the refused migration replaced, then merges (issue 102). Seen for real: PILOT_CHECKS 132-4.
- An unknown answer, asked again: while the new check waits, the answer is "checking", not the old refusal (issue 102).
- Worth knowing in issue 102, fixed in issue 103: the go back accepted any version an Activity line named, including hand edits and the 7-character commits of the lines added afterwards. Now only lines of real releases and go backs count, with the full commit, and only GitHub's own "behind" (not a check by hand) opens the way to an older copy.
- A check by hand could overrule GitHub (issue 103, must fix): it could replace a "diverged" from the server with "ahead". Now it is refused once any answer is there, and while the server is still asking.
- The server deploy was guarded only by a written step (issue 103): `tools/deploy_function.sh` now refuses a commit that does not contain the version the pages run, and the server checks itself every minute. Its address names its commit (the health page shows it as `api_commit`), and a server built from a copy that split off from the pages' version ("diverged") alerts the owner once. An older server ("behind") is normal: a release that changes only the pages leaves the server as it was. Deploys through the Supabase connector cannot be stopped from here; the guide asks `dela_code_ready` right before, and the self check reports one that went wrong.
- The undo after a refused switch re-ran old migrations, which could put an older definition over newer work (issue 103): the migration step now runs through `dela_code_migrate`, which keeps the definition of every function it replaces, and `dela_code_restore_functions` puts back only those still as the migration left them. One changed since by another release is left as it is and named. Functions the migration added stay: the code that calls them is not live.
- An error in the migration step undoes everything that step did, the request to ask GitHub included, so the stop's message sends the chat to `dela_code_ready`, which asks and keeps the request.

## Help article
None for members: nothing they see changes. The release steps for Claude chats are in docs/SESSION_HANDOFF.md section 5 and docs/RUNBOOK.md. No agent test prompt: there is no screen to check.

## Settings and switches it uses
- `release.check_minutes` (10, new), `code_version` (read), `code.repo` (the GitHub repository), the Supabase secret `GITHUB_CODE_TOKEN` when the repository is private.
- No switch: the guard is the fix for a security finding, and `dela_code_go_back` is the way past it. No business number.

## Questions to make it better
Answered by Claude in acceleration mode, with Stacey's choice of 2026-12-14 ("Build a simpler version": the refusal and the "go back" door, no lock on hand edits, no change to the old push tool).
1. When GitHub cannot answer, refuse or allow? Refuse ("could_not_check"). Allowing would bring back the hole on the worst day. The override exists for the rare case.
2. Should the override need Stacey's release password? No. It needs a written reason, writes an "override" line in Release Control, Activity, and alerts the owner. A password would slow down an emergency rollback.
3. Should a release that only adds to the live code (status "ahead") or is the same code ("identical") pass? Yes, both.
4. Should the check also run inside the release itself? It cannot: the database's web calls answer later, not inside the same call. So the answer is recorded by the worker, and the release reads it.
5. Lock hand edits of `code_version`? Not in this version (Stacey's choice). The Activity line for every hand edit stays.
6. (AI review, issue 88) How long to wait for GitHub before refusing? 10 minutes, the setting `release.check_minutes` (section Releases). It is a release safety number, not a business number.
7. (AI review, issue 101) Check before the migration and the server deploy, or only at the switch? Before: `dela_code_ready` first, and nothing is applied on drops_live. The switch checks again, so a release between the two is still caught.
8. (AI review, issue 102) When the server cannot ask GitHub, how does a forward fix go out? The releasing chat asks GitHub itself and records the answer with `dela_code_check_by_hand`, audited and with an alert. Not a hand edit of `code_version`, and not the go back.
9. (AI review, issue 102) Add a GitHub key (Supabase secret GITHUB_CODE_TOKEN) before this release? Not needed for it: the repository is public and every release's copy already asks GitHub without a key. The check by hand covers a GitHub refusal. A read-only key can be added later to make refusals rarer.
10. (AI review, issue 103) May a check by hand replace an answer? No. Only when the server got no usable answer and is not asking any more. A wrong entry by hand is fixed by a new commit (the merge), never by a second entry.
11. (AI review, issue 103) Should the server's self check alert when its code is older than the pages' version? No, only when it split off ("diverged"). An older server is the normal state after a release that changes only the pages. Step 5 of the guide says when the server must be deployed: when `git diff --name-only <api_commit>..<sha> -- supabase/functions/api` lists a file.
12. (AI review, issue 103) Undo a refused migration by re-running the live version's migrations, or by putting back the definitions kept? The definitions kept, and only those nobody changed since. Re-running old files could undo work another release put on the site in between.
13. (Stacey 2026-12-14) A change log entry, a release hand-off document or a Help Center article for this step? None: "No changelog or help center needed."

## Success looks like
- supabase/functions/api/release_guard_test.ts passes. It covers: the 2026-12-13 case (diverged) refused and the site unchanged; "behind" refused; "ahead" and "identical" released; the site moving on after the check gives "checking" and then the real answer; GitHub down tried again; 404 refused as "could_not_check"; `dela_code_go_back` without a reason refused, with a reason it switches, writes the override line and alerts the owner; releasing the live commit again is a quiet ok.
- The test fails on the code before this step.
- `dela_code_ready` answers like the release and leaves `code_version` unchanged; a check asked again after a stuck one waits again; a busy GitHub keeps the job waiting (tests, issue 101).
- `dela_code_ready_or_stop` stops on drops_live; `dela_code_check_by_hand` refuses a wrong status, numbers that do not match it, a missing reason, and then decides the release with an Activity line and an alert; an unknown answer asked again says checking; the second of two releases waits on the lock (tests, issue 102).
- A check by hand is refused over a real answer and while a check waits, a later unknown never replaces an answer, GitHub disagreeing alerts the owner, a "behind" by hand does not open the way back, only full-commit lines of real releases count for the go back, a migration through `dela_code_migrate` stops when the check is not ok and the undo puts back only what nobody changed since, the server's self check alerts once for a split-off server and never for an older one, the health page shows `api_commit`, and tools/deploy_function.sh refuses a commit missing the pages' version (tests, issue 103: release_guard_test.ts, tests/deploy_function_test.mjs).
- GitHub Tests green; rules check clean.
- After release: `code_ancestry` shows the release commit as "ahead" of the commit it replaced.
