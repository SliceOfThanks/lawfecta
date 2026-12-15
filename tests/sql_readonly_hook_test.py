# Tests for tools/sql_readonly_hook.py: plain reads are allowed, everything else still prompts.
# python3 -m unittest tests/sql_readonly_hook_test.py
import json
import os
import subprocess
import sys
import unittest

TOOLS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools")
sys.path.insert(0, TOOLS)
import sql_readonly_hook as hook  # noqa: E402

PROJECT = "ojshgsxgsypbywtqhkch"
BS = chr(92)


def call(query, project_id=PROJECT, tool="mcp__Supabase__execute_sql"):
    return {"hook_event_name": "PreToolUse", "tool_name": tool,
            "tool_input": {"project_id": project_id, "query": query}}


READS = [
    "select key, value from settings where key = 'code_version'",
    "SELECT key, value FROM settings WHERE key = 'code_version';",
    "select id, person_id, created_at, user_agent from sessions where user_agent <> '' order by created_at desc limit 20",
    "select version, commit, api_version, created_at from releases order by created_at desc limit 5",
    "select count(*) from sessions where created_at > now() - interval '7 days'",
    "-- which version is on the site\nselect value from settings where key = 'code_version'",
    "/* check */ select lower(email), left(note, 40) from test_accounts where note like 'USE FOR TESTS%'",
    "with recent as (select person_id, max(created_at) as last_seen from sessions group by person_id)\n"
    "select p.email, r.last_seen from people p join recent r on r.person_id = p.id where p.email in ('a@b.co', 'c@d.co')",
    "select value->>'mode' as mode, jsonb_array_length(value->'list') from settings where key = 'switch.usage_sidebar'",
    "select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day, count(*) from sessions group by 1 order by 1",
    "select 'it''s; fine -- not a comment' as note, coalesce(max(id), 0) from releases",
    "select split_part(email, '@', 2), upper(left(email, 1)), length(email), age(now(), created_at) from people limit 3",
    "select * from releases where notes ilike '%update%' or notes like '%delete%'",
]

MUST_PROMPT = {
    "release": "select dela_code_release('abc1234', 'note')",
    "code pull": "select dela_code_pull('abc1234')",
    "release record": "select dela_release_record('1.2.3', 'abc1234', 'api-205', '{}', 'notes', 'url', '{}')",
    "switch": "select dela_admin_set_switch('usage_sidebar', 'everyone')",
    "release in a where": "select 1 from settings where key = dela_code_release('a', 'b')",
    "release in a from": "select * from dela_code_release('a', 'b')",
    "release in a CTE": "with r as (select dela_code_pull('a')) select * from r",
    "dela name without brackets": "select s.dela_thing from settings s",
    "net call": "select net.http_get('https://example.com')",
    "net call spaced": "select net . http_get ('https://example.com')",
    "cron call": "select cron.schedule('x', '* * * * *', 'select 1')",
    "dblink": "select * from dblink('host=x', 'select 1') as t(a int)",
    "pg function": "select pg_sleep(1)",
    "pg file": "select pg_read_file('/etc/passwd')",
    "pg table": "select * from pg_stat_activity",
    "schema-qualified built-in": "select pg_catalog.count(*) from settings",
    "public-qualified": "select public.count(*) from settings",
    "unknown function": "select set_config('x', 'y', false)",
    "unknown function 2": "select nextval('releases_id_seq')",
    "query_to_xml": "select query_to_xml('delete from settings', true, true, '')",
    "second statement": "select 1; select dela_code_release('a', 'b')",
    "second statement, plain": "select 1; select 2",
    "second statement after two semicolons": "select 1;; select 2",
    "CTE that deletes": "with x as (delete from settings where key = 'a' returning *) select * from x",
    "CTE that updates": "with x as (update settings set value = '1' returning *) select * from x",
    "CTE that inserts": "with x as (insert into settings (key) values ('a') returning *) select * from x",
    "select into": "select * into copy_of_settings from settings",
    "for update": "select * from settings where key = 'a' for update",
    "for share": "select * from settings for share",
    "for no key update": "select * from settings for no key update",
    "comment inside the name": "select dela_code_/**/release('a', 'b')",
    "comment before the bracket": "select dela_code_release/* harmless */('a', 'b')",
    "line comment before the bracket": "select dela_code_release -- read only\n('a', 'b')",
    "comment hides the start": "/* select 1 */ update settings set value = '1'",
    "line comment hides the start": "-- select 1\ndelete from settings",
    "nested comment": "select 1 /* a /* b */ */ ; delete from settings",
    "comment never ends": "select 1 /* open",
    "text never ends": "select 'open",
    "upper case": "SELECT DELA_CODE_RELEASE('a', 'b')",
    "mixed case": "SeLeCt Dela_Code_Release('a', 'b')",
    "mixed case write": "WiTh x As (DeLeTe FrOm settings ReTuRnInG *) SeLeCt * FrOm x",
    "upper case net": "SELECT NET.HTTP_GET('https://example.com')",
    "quoted name": 'select "dela_code_release"(\'a\', \'b\')',
    "quoted alias": 'select key as "Key" from settings',
    "dollar text": "select $$a$$",
    "dollar text hides a statement": "select $x$ ' $x$; delete from settings; select ' '",
    "escape text": "select E'a" + BS + "'; delete from settings; --'",
    "backslash in text": "select 'a" + BS + "'' ; delete from settings --'",
    "unicode text prefix": "select U&'d' ",
    "other alphabet": "select dеla from settings",
    "starts with update": "update settings set value = '1' where key = 'a'",
    "starts with insert": "insert into settings (key) values ('a')",
    "starts with delete": "delete from settings",
    "starts with explain": "explain analyze select 1",
    "starts with a bracket": "(select 1)",
    "starts with table": "table settings",
    "starts with values": "values (1)",
    "do block": "do $$ begin perform 1; end $$",
    "call": "call dela_something()",
    "set": "set role postgres",
    "copy": "copy settings to stdout",
    "vacuum": "vacuum settings",
    "notify": "notify x",
    "refresh": "refresh materialized view x",
    "lock": "lock table settings",
    "grant": "grant all on settings to anon",
    "security": "select 1 as security",
    "vault": "select * from vault.decrypted_secrets",
    "alias with columns": "select * from settings s(a, b)",
    "empty": "",
    "only a comment": "-- nothing",
    "only a semicolon": ";",
    "open bracket": "select count(* from settings",
    "extra closing bracket": "select count(*)) from settings",
}


class SqlReadonlyHookTest(unittest.TestCase):
    def test_reads_are_allowed(self):
        for q in READS:
            self.assertEqual(hook.decide(call(q)), "allow", q)

    def test_everything_else_still_prompts(self):
        for name, q in MUST_PROMPT.items():
            self.assertIsNone(hook.decide(call(q)), name + ": " + q)

    def test_other_project_other_tool_and_odd_input(self):
        q = READS[0]
        self.assertIsNone(hook.decide(call(q, project_id="abcdefghijklmnopqrst")))
        self.assertIsNone(hook.decide(call(q, project_id="")))
        self.assertIsNone(hook.decide(call(q, project_id=PROJECT.upper())))
        self.assertIsNone(hook.decide(call(q, tool="mcp__Supabase__apply_migration")))
        self.assertIsNone(hook.decide(call(q, tool="mcp__Supabase__deploy_edge_function")))
        self.assertIsNone(hook.decide(call(q, tool="mcp__Other__execute_sql")))
        extra = call(q)
        extra["tool_input"]["read_only"] = False
        self.assertIsNone(hook.decide(extra), "an input the check does not know")
        self.assertIsNone(hook.decide({"tool_name": "mcp__Supabase__execute_sql", "tool_input": {"query": q}}))
        self.assertIsNone(hook.decide({"tool_name": "mcp__Supabase__execute_sql", "tool_input": {"project_id": PROJECT}}))
        self.assertIsNone(hook.decide(call(["select 1"])))
        self.assertIsNone(hook.decide(call(None)))
        self.assertIsNone(hook.decide(call("select 1 " + "," * 30000)))
        for odd in (None, [], "text", 7, {}, {"tool_name": "mcp__Supabase__execute_sql"}, {"tool_name": "mcp__Supabase__execute_sql", "tool_input": "x"}):
            self.assertIsNone(hook.decide(odd))

    def test_it_is_an_allowlist(self):
        # No dela_, pg_ or schema function may ever be put on the list of safe functions.
        for name in hook.SAFE_FUNCTIONS:
            self.assertFalse(name.startswith(hook.BLOCKED_PREFIXES), name)
            self.assertNotIn(name, hook.WRITE_WORDS)
            self.assertNotIn(name, hook.BLOCKED_NAMES)
        for word in "insert update delete merge truncate drop alter create grant revoke copy call do set reset lock notify refresh vacuum comment security into".split():
            self.assertIn(word, hook.WRITE_WORDS)

    def run_script(self, stdin):
        script = os.path.join(TOOLS, "sql_readonly_hook.py")
        env = {k: v for k, v in os.environ.items() if k != "DELA_SQL_HOOK_LOG"}
        return subprocess.run([sys.executable, script], input=stdin, capture_output=True, text=True, env=env, timeout=30)

    def test_the_script_answers_allow_or_stays_silent_and_never_denies(self):
        r = self.run_script(json.dumps(call(READS[0])))
        self.assertEqual(r.returncode, 0)
        out = json.loads(r.stdout)["hookSpecificOutput"]
        self.assertEqual(out["hookEventName"], "PreToolUse")
        self.assertEqual(out["permissionDecision"], "allow")
        for stdin in [json.dumps(call(q)) for q in MUST_PROMPT.values()] + ["", "not json", "[1, 2]", "null"]:
            r = self.run_script(stdin)
            self.assertEqual(r.returncode, 0, stdin)
            self.assertEqual(r.stdout, "", stdin)

    def test_the_hook_is_wired_for_one_tool_only(self):
        root = os.path.join(TOOLS, "..")
        with open(os.path.join(root, ".claude", "settings.json")) as fh:
            settings = json.load(fh)
        pre = settings["hooks"]["PreToolUse"]
        self.assertEqual([h["matcher"] for h in pre], ["mcp__Supabase__execute_sql"])
        self.assertIn("tools/sql_readonly_hook.py", pre[0]["hooks"][0]["command"])
        # The old hook stays, and no plain allow rule for a Supabase tool may exist next to the hook.
        self.assertIn("rules_check.py", settings["hooks"]["PostToolUse"][0]["hooks"][0]["command"])
        allowed = settings.get("permissions", {}).get("allow", [])
        self.assertEqual([a for a in allowed if "supabase" in a.lower()], [])


if __name__ == "__main__":
    unittest.main()
