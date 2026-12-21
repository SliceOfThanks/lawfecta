#!/usr/bin/env python3
"""PreToolUse hook for mcp__Supabase__execute_sql (docs/briefs/sql-readonly-hook.md).

Answers "allow" for a plain read on the Lawfecta AI project, so the chat does not wait on an
approval prompt. For everything else it prints nothing, and the normal prompt appears.
It never answers "deny".

In this project a release is also a "select" (select dela_code_release(...)), so the check is
an ALLOWLIST: one select statement, no write words, and no function call except the harmless
built-ins listed below. Never turn it into a blocklist, and never add a dela_ function.
"""
import json
import os
import sys

PROJECT_ID = "ojshgsxgsypbywtqhkch"  # Lawfecta AI (the one DELA database)
TOOL_NAME = "mcp__Supabase__execute_sql"

# Words that end the check wherever they stand outside a text value.
WRITE_WORDS = frozenset("""
insert update delete merge truncate drop alter create grant revoke copy call do set reset lock
notify listen unlisten refresh vacuum comment security into execute prepare
""".split())

# "for update", "for share", "for no key update", "for key share" lock rows.
LOCK_AFTER_FOR = frozenset(["update", "share", "no", "key"])

# Schemas that are never read without a prompt: they run things or hold secrets.
BLOCKED_NAMES = frozenset("""
net cron dblink vault pgsodium extensions supabase_functions supabase_migrations
decrypted_secrets secrets
""".split())
BLOCKED_PREFIXES = ("dela_", "pg_", "dblink", "lo_")

# Words of the language that may stand before "(" without being a function call.
KEYWORDS_BEFORE_PAREN = frozenset("""
select from where and or not in exists any all some as on join using by having union intersect
except when then else case over filter distinct lateral limit offset like ilike between is
materialized values array
""".split())

# The only functions a read may call. Harmless built-ins, nothing else.
SAFE_FUNCTIONS = frozenset("""
now count sum min max avg coalesce nullif greatest least
left right length char_length lower upper trim btrim ltrim rtrim split_part substr substring
replace concat concat_ws position strpos starts_with
to_char to_timestamp to_date date_trunc date_part extract age
round abs floor ceil
cast row_number rank dense_rank lag lead first_value last_value bool_and bool_or
string_agg string_to_array array_agg array_length array_to_string array_position cardinality
unnest generate_series
jsonb_array_length jsonb_typeof jsonb_extract_path jsonb_extract_path_text
jsonb_array_elements jsonb_array_elements_text jsonb_object_keys jsonb_each jsonb_each_text
jsonb_pretty jsonb_build_object jsonb_build_array jsonb_agg jsonb_object_agg to_jsonb
json_array_length json_typeof json_extract_path json_extract_path_text json_array_elements
json_array_elements_text json_object_keys json_each json_each_text json_build_object
json_build_array json_agg json_object_agg to_json row_to_json
""".split())

WORD_START = "abcdefghijklmnopqrstuvwxyz_"
WORD_CHARS = WORD_START + "0123456789"
PLAIN_SYMBOLS = set("()[],.*=<>+-/%|:!~^&#@?")


class Doubt(Exception):
    """Anything the check does not fully understand. The answer is then no decision."""


def tokens(sql):
    """Split the statement into words and symbols. Comments and text values are dropped
    (a text value becomes the token "'"). Raises Doubt on anything unusual."""
    out = []
    s = sql.lower()
    i, n = 0, len(s)
    while i < n:
        c = s[i]
        if c in " \t\r\n":
            i += 1
        elif s.startswith("--", i):
            j = s.find("\n", i)
            i = n if j < 0 else j + 1
        elif s.startswith("/*", i):
            depth, i = 1, i + 2
            while depth:
                if i >= n:
                    raise Doubt("comment without an end")
                if s.startswith("/*", i):
                    depth, i = depth + 1, i + 2
                elif s.startswith("*/", i):
                    depth, i = depth - 1, i + 2
                else:
                    i += 1
        elif c == "'":
            before = s[i - 1] if i else " "
            if before not in " \t\r\n(,=<>|[/":
                raise Doubt("text value joined to something, such as U&'...'")
            i += 1
            while True:
                if i >= n:
                    raise Doubt("text value without an end")
                if s[i] == "\\":
                    raise Doubt("backslash in a text value")
                if s[i] == "'":
                    if i + 1 < n and s[i + 1] == "'":
                        i += 2
                        continue
                    i += 1
                    break
                i += 1
            if i < n and (s[i] in WORD_CHARS or s[i] == "'"):
                raise Doubt("text value joined to something")
            out.append("'")
        elif c in WORD_START:
            j = i
            while j < n and s[j] in WORD_CHARS:
                j += 1
            if j < n and s[j] == "'":
                raise Doubt("prefixed text value such as E'...'")
            out.append(s[i:j])
            i = j
        elif c in "0123456789":
            j = i
            while j < n and (s[j] in "0123456789."):
                j += 1
            if j < n and s[j] in WORD_CHARS + "'":
                raise Doubt("number joined to something")
            out.append("0")
            i = j
        elif c == ";":
            out.append(";")
            i += 1
        elif c in PLAIN_SYMBOLS:
            out.append(c)
            i += 1
        else:
            # double quotes, dollar signs, backslashes, braces, other alphabets and the rest
            raise Doubt("character the check does not read: %r" % c)
    return out


def is_word(tok):
    return tok[0] in WORD_START


def is_read_only(sql):
    """True only for one select statement that writes nothing and calls nothing unknown."""
    if not isinstance(sql, str) or len(sql) > 20000:
        return False
    try:
        toks = tokens(sql)
    except Doubt:
        return False
    if toks and toks[-1] == ";":
        toks.pop()
    if not toks or ";" in toks:
        return False
    if toks[0] not in ("select", "with"):
        return False
    depth = 0
    for k, tok in enumerate(toks):
        nxt = toks[k + 1] if k + 1 < len(toks) else ""
        prev = toks[k - 1] if k else ""
        if tok == "(":
            depth += 1
        elif tok == ")":
            depth -= 1
            if depth < 0:
                return False
        if not is_word(tok):
            continue
        if tok in WRITE_WORDS or tok in BLOCKED_NAMES or tok.startswith(BLOCKED_PREFIXES):
            return False
        if tok == "for" and nxt in LOCK_AFTER_FOR:
            return False
        if nxt == "(":
            if prev == ".":
                return False  # schema.function(...) is never on the list
            if tok not in SAFE_FUNCTIONS and tok not in KEYWORDS_BEFORE_PAREN:
                return False
    return depth == 0


def decide(payload):
    """The hook's answer for one tool call: "allow" or None (no decision)."""
    try:
        if not isinstance(payload, dict) or payload.get("tool_name") != TOOL_NAME:
            return None
        args = payload.get("tool_input")
        if not isinstance(args, dict) or set(args) != {"project_id", "query"}:
            return None
        if args["project_id"] != PROJECT_ID:
            return None
        return "allow" if is_read_only(args["query"]) else None
    except Exception:
        return None


def main():
    try:
        payload = json.loads(sys.stdin.read())
    except Exception:
        payload = None
    answer = decide(payload)
    log = os.environ.get("DELA_SQL_HOOK_LOG")
    if log:
        try:
            with open(log, "a") as f:
                query = ((payload or {}).get("tool_input") or {}).get("query")
                f.write(json.dumps({"answer": answer or "no decision", "query": query}) + "\n")
        except Exception:
            pass
    if answer == "allow":
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "allow",
            "permissionDecisionReason": "Read-only select on the Lawfecta AI project (tools/sql_readonly_hook.py)",
        }}))
    return 0


if __name__ == "__main__":
    try:
        code = main()
    except Exception:
        code = 0
    sys.exit(code)
