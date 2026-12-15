# Feature brief: no approval prompt for read-only Supabase checks

Step: tooling (no release to the site)   Spec references: CLAUDE.md "Safety kit", docs/briefs/step-1c-safety-kit.md
Status: questions answered by Claude in acceleration mode (Stacey 2026-11-19), built 2026-12-15

## Who
Stacey, and every Claude chat that works on Lawfecta. No member sees anything.

## What
Stacey 2026-12-15: the chats lost over 3 hours that day waiting for her to approve read-only checks such as "select key, value from settings where key = 'code_version'". Done means: a plain read runs without asking her, and every write, migration, deploy and release still asks.

In this project a release is also a "select" (select dela_code_release(...), select dela_code_pull(...), select dela_release_record(...), select dela_admin_set_switch(...)). So a plain allow rule for the tool mcp__Supabase__execute_sql is not acceptable: releases would run without asking.

## Where
- .claude/settings.json: a PreToolUse hook with the matcher mcp__Supabase__execute_sql. The PostToolUse rules_check hook stays.
- tools/sql_readonly_hook.py: the check.
- tests/sql_readonly_hook_test.py, run in GitHub Tests (the "Project rules" step).
- CLAUDE.md, "Safety kit": one line.

## When
Before every mcp__Supabase__execute_sql call in a chat whose branch has the hook. New chats get it once it is merged into main. An open chat gets it when it merges main into its own branch.

## Why
Hours of waiting on prompts that carry no risk, while the prompts that matter (releases, switches, writes) are kept.

## How it works
The script answers "allow" only when all of these hold. Otherwise it prints nothing, and the normal prompt appears. It never answers "deny".
- The tool is mcp__Supabase__execute_sql and its input is exactly project_id and query.
- project_id is the Lawfecta AI project, ojshgsxgsypbywtqhkch.
- One statement, starting with select or with, after comments are removed. One closing semicolon is fine; anything after it is not.
- No write word anywhere outside a text value: insert, update, delete, merge, truncate, drop, alter, create, grant, revoke, copy, call, do, set, reset, lock, notify, listen, unlisten, refresh, vacuum, comment, security, into, execute, prepare, and "for update", "for share", "for no key update", "for key share".
- No name starting with dela_, pg_, dblink or lo_, and none of the names net, cron, vault, pgsodium, extensions, supabase_functions, supabase_migrations, secrets, decrypted_secrets, with or without brackets.
- No function call except the list SAFE_FUNCTIONS in the script (now, count, sum, min, max, coalesce, left, right, length, lower, upper, split_part, to_char, date_trunc, age, the jsonb and array readers and a few more of the same kind). A function with a schema in front (anything.function(...)) is never allowed.
- On any doubt, no decision: a double quote, a dollar sign, a backslash, a text value with a prefix (E'...', U&'...'), a letter from another alphabet, a comment or text value without an end, brackets that do not match, a query over 20,000 characters, or an error in the script.

## How it could go wrong
- A release slips through as a "select". Closed by the allowlist: no dela_ name passes, in any case, with a comment in the middle, in a CTE, in a "from" or quoted. Tests cover each.
- A write hidden in a CTE (with x as (delete ...)), "select ... into", a second statement after a semicolon, text in dollar signs that hides a statement. All still prompt; tests cover each.
- Somebody "improves" the hook by adding a dela_ function to the list, or adds a plain allow rule. A test fails when a dela_ or pg_ name is on the list, or when .claude/settings.json holds an allow rule for a Supabase tool. CLAUDE.md says it must stay an allowlist.
- A harmless read still prompts because it uses a word on the list as a column name (for example a column called "comment") or a function that is not on the list. That costs one prompt, as before. Add a built-in to the list only when it cannot write or run anything.
- A read can still show private data (people's emails, for example). That was already true with the prompt; the hook does not read the vault or any secrets name without asking.
- The hook itself fails or Python is missing: no output, so the normal prompt appears.
- Another Supabase project: no decision. apply_migration, deploy_edge_function and every other Supabase tool: not matched, so they ask as before.

## Help article
None. Members see nothing.

## Settings and switches it uses
None. The project id is in the script (it is not a business number).

## Questions to make it better (answered by Claude, acceleration mode)
1. Should a read of pg_ tables (pg_proc, pg_stat_activity) pass? Answer: no. Stacey's list names pg_, and those reads are rare. They prompt.
2. Should quoted names ("Name") pass? Answer: no. A quoted name can hide a function name, and reads here do not need them.
3. Should the list of safe functions be longer than Stacey's? Answer: a little, with built-ins of the same kind (avg, nullif, trim, replace, round, string_agg, unnest, row_to_json and so on), so common reads do not prompt. Nothing that can write, sleep, read a file or run text as SQL.
4. Should the hook ever answer "deny"? Answer: no, as Stacey said. It only removes prompts, it never blocks.
5. Should the hook keep a log? Answer: only when the environment variable DELA_SQL_HOOK_LOG names a file. It is off in the repo and was used once for the proof below.

## Proof in the chat (2026-12-15, a cloud session on claude.ai/code)
The docs (code.claude.com/docs/en/hooks and /permissions): a PreToolUse hook that prints permissionDecision "allow" skips the prompt; no output leaves the normal prompt; deny and ask rules in settings still win over a hook. The docs also say that cloud chats inside a claude.ai project do not load the repo's hooks; this chat did load them.
- "select key, value from settings where key = 'code_version'": the hook ran and answered "allow". The query ran.
- "select dela_can_see(null, null)" (a function that only reads): the hook ran and gave no decision, so the normal permission path decided.
The hook's own log showed both lines. The hook was picked up in the running chat as soon as .claude/settings.json was saved.

## Success looks like
- GitHub Tests pass with tests/sql_readonly_hook_test.py.
- In a new chat, a code_version check runs without a prompt, and a select dela_... call still prompts (PILOT_CHECKS HOOK-1).
