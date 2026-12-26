#!/usr/bin/env python3
"""Project rule checker (safety kit, Stacey 2026-10-27).

Checks the rules in CLAUDE.md that used to be followed from memory. Runs in GitHub Tests on every push,
and in Claude Code after each edit (.claude/settings.json).

  python3 tools/rules_check.py                 check the whole repo
  python3 tools/rules_check.py --commits A..B  also check that every bug fix commit in A..B changed a test

A line that must break a rule on purpose carries "rules-ok:" and the reason on the same line.
Exit code 1 lists every problem in plain words.
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import name_on_screen  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# The only full web addresses a BD widget may hold: the DELA api on Supabase and the jsDelivr code address
WIDGET_URLS = [re.compile(r"https://[a-z0-9]{20}\.supabase\.co/functions/v1/api"), re.compile(r"https://cdn\.jsdelivr\.net/gh/")]
WIDGET_REGEX_CALLS = re.compile(r"preg_[a-z_]+\s*\(|\bereg[a-z_]*\s*\(|\bmb_ereg[a-z_]*\s*\(|new RegExp|\.match\s*\(\s*/|\.replace\s*\(\s*/|\.split\s*\(\s*/|/[^/\s]+/[gimsuy]*\.test\s*\(")
MONEY_TYPES = re.compile(r"\b([a-z_]*(cents|price|amount|fee|bps)[a-z_]*)\s+(numeric|real|double precision|float[0-9]*|money|decimal)", re.I)
DOLLARS = re.compile(r"\$[0-9]")
SECRETS = [
    ("an Anthropic key", re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}")),
    ("an OpenAI key", re.compile(r"\bsk-(proj-)?[A-Za-z0-9]{32,}")),
    ("a GitHub token", re.compile(r"\b(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})")),
    ("a Supabase secret key", re.compile(r"\bsb_secret_[A-Za-z0-9_-]{20,}")),
    ("a Brevo key", re.compile(r"\bxkeysib-[a-f0-9]{40,}")),
    ("a Stripe secret key", re.compile(r"\b(sk|rk)_(live|test)_[A-Za-z0-9]{20,}")),
    ("a private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("a signed token (JWT)", re.compile(r"\beyJ[A-Za-z0-9_-]{30,}\.eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{20,}")),
]
KEY_WORDS = re.compile(r"plainKey|ciphertext|AI_KEY_ENCRYPTION_SECRET|OPENAI_API_KEY|ANTHROPIC_API_KEY")
EM_DASH = "—"
# The API test files share one database. A made-up website number (member, post, category) built from the clock can be
# the number another test file built: GitHub Tests run 49977950772 failed that way (tests/lib/test_numbers.ts).
# Caught: a number of six digits or more plus a value of chance, in either order, and such a value times a number. A
# value of chance is the clock (RUN, R, Date.now(), new Date().getTime(), performance.now()) or Math.random(). A start
# number kept under a name (const B = 8_600_000; then B + RUN) is caught as well (AI review, GitHub issue 127).
BIG = r"[0-9][0-9_]{5,}"
CHANCE = r"(?:RUN\b|R\b|Date\.now\(\)|new Date\(\)\.getTime\(\)|performance\.now\(\)|Math\.random\(\))"
WRAP = r"(?:[A-Za-z_.]*\(\s*)*"  # brackets and calls around the value: ( or Math.floor( or Number((
CLOCK_NUMBER = re.compile(
    r"\b" + BIG + r"\s*\+\s*" + WRAP + CHANCE                                   # 8_600_000 + RUN, 7_000_000 + Math.floor(Math.random() * 1000)
    + r"|\b(?:RUN|R)\s*\*\s*[0-9]"                                             # RUN * 10
    + r"|(?:Date\.now\(\)|getTime\(\)|performance\.now\(\))\s*%\s*[0-9_e]+\s*\)*\s*[*+]\s*[0-9]"  # (Date.now() % 1000000) * 10, or + 7_000_000
    + r"|Math\.random\(\)\s*\*\s*[0-9_e.]+\s*\)*\s*\+\s*" + BIG             # Math.floor(Math.random() * 1e6) + 7_000_000
    + r"|\b(?:RUN|R)\s*\+\s*" + BIG)                                          # RUN + 7_000_000
NAMED_START = re.compile(r"\b(?:const|let|var)\s+([A-Za-z_]\w*)\s*=\s*" + BIG + r"\s*[;,]")
SKIP_DIRS = {".git", "node_modules", "shots", "docs/specs"}
TEXT_EXT = {".php", ".js", ".mjs", ".ts", ".sql", ".md", ".json", ".yml", ".yaml", ".py", ".sh", ".html", ".css", ".toml", ".txt"}


def tracked_files():
    try:
        out = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
        files = [f for f in out.splitlines() if f]
    except Exception:
        files = []
        for d, dirs, names in os.walk(ROOT):
            rel = os.path.relpath(d, ROOT)
            dirs[:] = [x for x in dirs if os.path.normpath(os.path.join(rel, x)) not in SKIP_DIRS and x not in SKIP_DIRS]
            files += [os.path.normpath(os.path.join(rel, n)) for n in names]
    return sorted(f for f in files if os.path.splitext(f)[1] in TEXT_EXT and not any(f == s or f.startswith(s + "/") for s in SKIP_DIRS) and os.path.isfile(os.path.join(ROOT, f)))


def read(f):
    with open(os.path.join(ROOT, f), encoding="utf-8", errors="replace") as fh:
        return fh.read()


def is_test(f):
    return f.startswith("tests/") or "/tests/" in f or f.endswith("_test.ts") or f.endswith("_test.mjs") or f.endswith("_test.py")


FEE_TEXT = re.compile(r"fee[^.%]{0,60}?([0-9]+(?:\.[0-9]+)?)%|([0-9]+(?:\.[0-9]+)?)% ?(?:platform )?fee", re.I)
# The Free freelancer plan by name. "free trial", "Join free" and "sending proposals is free" are not the plan (AI review 164)
FREE_PLAN = re.compile(r"fl_free|free_bps|free_from|\bfree plan|freelancer free|free freelancer|\bon free\b|\bfree: |\| free\b|\bfree \||\"free\"|\bfree \d", re.I)
# Step 153: a freelancer on Free is hired with no subscription, and the freelancer fee is not the same on every plan.
# A help guide must not say otherwise (AI review 164: "Plans and limits" kept both lines after the release)
OLD_HIRE_RULE = re.compile(r"\b(need|needs|must|have to|has to|required)\b[^.\n]{0,60}(plus|paid plan|subscription|subscribe)[^.\n]{0,60}\b(to sign|before you sign|before signing|to be hired|to accept)|subscribe when hired", re.I)
ONE_FL_FEE = re.compile(r"every plan pays[^\n]*\{pct:fee\.freelancer_bps\}", re.I)
FEE_TEXT_DIRS = ("widgets/", "docs/handoffs/", "docs/help/", "docs/briefs/", "docs/tests/", "docs/reviews/", "docs/handoff/", "STATUS.md", "CLAUDE.md")


def one_fee_pcts():
    """The platform fee is 5% on every plan, and 7.5% for a freelancer on Free (Stacey 2026-12-01, 2026-12-24). Returns the allowed percents from config/decisions.json."""
    try:
        d = json.loads(read("config/decisions.json"))
        items = {i["key"]: i["value"] for s in d.get("sections", []) for i in s.get("items", [])}
        return {items["fee.client_bps"] / 100, items["fee.freelancer_bps"] / 100, items.get("fee.freelancer_free_bps", items["fee.freelancer_bps"]) / 100}
    except Exception:
        return set()


def free_only_pct():
    """The Free freelancer plan's fee when it differs from every other plan's (7.5%): text may show it only on a line about the Free plan (AI review 162)."""
    try:
        d = json.loads(read("config/decisions.json"))
        items = {i["key"]: i["value"] for s in d.get("sections", []) for i in s.get("items", [])}
        v = items.get("fee.freelancer_free_bps")
        return None if v is None or v in (items["fee.client_bps"], items["fee.freelancer_bps"]) else v / 100
    except Exception:
        return None


def check(files):
    problems = []
    fee_pcts = one_fee_pcts()
    free_pct = free_only_pct()

    def add(f, n, rule, msg):
        problems.append(f"{f}:{n}  [{rule}] {msg}")

    for f in files:
        text = read(f)
        lines = text.split("\n")

        # The platform fee (Stacey 2026-12-01 and 2026-12-24): 5% on every plan, and 7.5% for a freelancer on Free. Only a custom plan Stacey creates may differ, and it lives in the database.
        if f == "config/decisions.json":
            try:
                d = json.loads(text)
                items = {i["key"]: i["value"] for sec in d.get("sections", []) for i in sec.get("items", [])}
                for side, key in (("attorney", "fee.client_bps"), ("freelancer", "fee.freelancer_bps")):
                    for tier, bps in (d.get("plans", {}).get(side, {}).get("fee_bps") or {}).items():
                        # Stacey 2026-12-24 (step 153): a freelancer on Free pays fee.freelancer_free_bps, never less than the paid plans' fee
                        k = "fee.freelancer_free_bps" if side == "freelancer" and tier == "free" and "fee.freelancer_free_bps" in items else key
                        if bps != items.get(k):
                            add(f, 1, "one-platform-fee", f"The {side} {tier} plan lists a fee of {bps / 100:g}%. Its platform fee is {items.get(k, 0) / 100:g}% ({k}); no standard plan lowers it.")
                if items.get("fee.freelancer_free_bps", items.get("fee.freelancer_bps", 0)) < items.get("fee.freelancer_bps", 0):
                    add(f, 1, "one-platform-fee", "fee.freelancer_free_bps is below fee.freelancer_bps. The Free plan never pays a lower platform fee than a paid plan.")
            except (ValueError, KeyError, TypeError):
                pass
        if f.startswith(FEE_TEXT_DIRS) and fee_pcts:
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line:
                    continue
                for m in FEE_TEXT.finditer(line):
                    v = float(m.group(1) or m.group(2))
                    if v not in fee_pcts:
                        add(f, n, "one-platform-fee", f"This shows a platform fee of {v:g}%. The only platform fees are {', '.join(f'{x:g}%' for x in sorted(fee_pcts))} (7.5% is for a freelancer on Free); no plan lowers them.")
                    elif v == free_pct and not FREE_PLAN.search(" ".join(lines[max(0, n - 4):n])):  # this line or the three above it (a widget names the plan on the line above its fee row)
                        add(f, n, "one-platform-fee", f"This shows a platform fee of {v:g}% where neither this line nor the three above it name the Free plan. {v:g}% is only for a freelancer on the Free plan; every other plan and every attorney pays less. Name the Free plan next to it.")

        if f.startswith("docs/help/articles/"):
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line:
                    continue
                m = OLD_HIRE_RULE.search(line)
                if m and not re.search(r"\b(no|not|without|never)\b", line[:m.end()], re.I):
                    add(f, n, "free-plan-hired", "This reads as if a freelancer needs a paid plan to sign or be hired. Since step 153 a freelancer on Free is hired with no subscription. Say so, or reword.")
                if ONE_FL_FEE.search(line):
                    add(f, n, "free-plan-hired", "This says every plan pays the paid plans' freelancer fee. A freelancer on Free pays fee.freelancer_free_bps. Name both.")

        # BD widget rules
        if f.startswith("widgets/") and f.endswith((".php", ".html")):  # .html: code pasted in the website's head box (same rules)
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line:
                    continue
                if "\\" in line:
                    add(f, n, "widget-backslash", "BD widgets may not contain a backslash.")
                if WIDGET_REGEX_CALLS.search(line):
                    add(f, n, "widget-regex", "BD widgets may not use regex functions.")
                for url in re.findall(r"https?://[^\s'\"<>)]+", line):
                    if not any(p.match(url) for p in WIDGET_URLS):
                        add(f, n, "widget-url", f"BD widgets may not hold example or outside web addresses ({url}).")
                if "[widget=" in line.lower():
                    add(f, n, "widget-shortcode", "BD widgets may not contain a literal widget shortcode.")
            # The website may save a widget's script on one line (www.lawfecta.co/claim, 2026-11-30): a "//" note then
            # hides the rest of the script. Notes inside <script> are /* */ only.
            in_script = False
            for n, line in enumerate(lines, 1):
                if "<script" in line:
                    in_script = True
                if in_script and "rules-ok:" not in line and re.search(r"(^|[\s;{}(),])//", line):
                    add(f, n, "widget-line-comment", "Use /* */ for notes in a widget script: the website may put the script on one line, and a // note then hides the rest.")
                if "</script>" in line:
                    in_script = False
            if os.path.basename(f) == "DELA-Auth.php":
                body = text.strip()
                if not body.startswith("<?php") or not body.endswith("?>"):
                    add(f, 1, "helper-widget", "The DELA-Auth helper widget must start with <?php and end with ?>.")

        # Database: money in whole cents, no public access
        if f.startswith("supabase/migrations/") and f.endswith(".sql"):
            tables = set(re.findall(r"create table (?:if not exists )?(?:public\.)?([a-z_]+)", text, re.I))
            rls = set(re.findall(r"alter table (?:public\.)?([a-z_]+) enable row level security", text, re.I))
            # A loop over every table (as in 0001) covers them all; supabase/tests/zz_security_test.sql proves it on a real database
            if re.search(r"execute format\('alter table %I enable row level security'", text, re.I):
                rls |= tables
            for t in sorted(tables - rls):
                add(f, 1, "rls", f"Table {t} is created without row level security turned on in the same file.")
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line or line.strip().startswith("--"):
                    continue
                if re.search(r"\bcreate policy\b", line, re.I):
                    add(f, n, "no-public-policy", "Tables have no policies; data is reached only through the api with the service role.")
                if re.search(r"\bgrant\b.*\bto\b.*\b(anon|authenticated|public)\b", line, re.I):
                    add(f, n, "no-public-grant", "Nothing is granted to anon, authenticated or public.")
                m = MONEY_TYPES.search(line)
                if m:
                    add(f, n, "money-cents", f"Money is stored in whole cents (bigint or int), not {m.group(3)} ({m.group(1)}).")

        # No hard-coded prices in code people see; numbers come from settings
        if (f.startswith(("app/", "admin/", "shared/", "supabase/functions/")) and f.endswith((".js", ".ts")) and not is_test(f)):
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line:
                    continue
                if DOLLARS.search(line):
                    add(f, n, "no-hard-coded-price", "Dollar amounts come from settings (D.money with a setting), never typed into the code.")

        # Members' AI keys and DELA's own AI secrets never reach a log or a response (Step 2a)
        if f.startswith("supabase/functions/") and f.endswith(".ts") and not is_test(f):
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line:
                    continue
                if re.search(r"console\.[a-z]+\(", line) and KEY_WORDS.search(line):
                    add(f, n, "no-key-in-logs", "AI keys and the secrets that protect them are never written to a log.")
                m = re.search(r"\bjson\(\s*(ctx|c|\{)", line)
                if m and re.search(r"plainKey|ciphertext", line[m.start():]):
                    add(f, n, "no-key-in-response", "AI keys (plain or sealed) are never sent back in a response.")

        # Secrets never go in GitHub
        for n, line in enumerate(lines, 1):
            if "rules-ok:" in line:
                continue
            for name, pat in SECRETS:
                if pat.search(line):
                    add(f, n, "no-secrets", f"This looks like {name}. Secrets go only in Supabase or GitHub secrets.")

        # Exact versions for every outside library
        if f.endswith("package.json"):
            try:
                pkg = json.loads(text)
            except ValueError:
                pkg = {}
            for sect in ("dependencies", "devDependencies"):
                for name, ver in (pkg.get(sect) or {}).items():
                    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", str(ver)):
                        add(f, 1, "pin-versions", f"{name} must be pinned to an exact version, not {ver}.")
        if f.startswith("supabase/functions/") and f.endswith(".ts"):
            for n, line in enumerate(lines, 1):
                for spec in re.findall(r"[\"'](npm:|jsr:)([^\"']+)[\"']", line):
                    if not re.search(r"@[0-9]+\.[0-9]+\.[0-9]+", spec[1].lstrip("@")):
                        add(f, n, "pin-versions", f"{spec[0]}{spec[1]} must name an exact version.")
        if f.startswith(".github/workflows/"):
            for n, line in enumerate(lines, 1):
                m = re.search(r"uses:\s*([^\s#]+)", line)
                if m and "@" not in m.group(1) and not m.group(1).startswith("./"):
                    add(f, n, "pin-versions", f"{m.group(1)} must name a version.")

        # Test numbers come from the test database, never from the clock (fixed stays fixed: run 49977950772)
        if f.endswith("_test.ts"):
            starts = [m.group(1) for line in lines if not line.strip().startswith("//") for m in NAMED_START.finditer(line)]
            named = re.compile(r"\b(?:" + "|".join(map(re.escape, starts)) + r")\s*\+\s*" + WRAP + CHANCE) if starts else None
            for n, line in enumerate(lines, 1):
                if "rules-ok:" in line or line.strip().startswith("//"):
                    continue
                if CLOCK_NUMBER.search(line) or (named and named.search(line)):
                    add(f, n, "test-number-from-clock", "A made-up website number (member, post, category) is not built from the clock: another test file can pick the same one. Take a block from tests/lib/test_numbers.ts: const BD = await numberBlock(); then BD + n.")

        # Plain writing for Stacey: no em dashes in what she reads
        if (f.startswith("docs/") or f in ("STATUS.md", "CLAUDE.md") or (f.startswith(("app/", "admin/", "shared/")) and f.endswith(".js"))):
            for n, line in enumerate(lines, 1):
                if EM_DASH in line:
                    add(f, n, "plain-writing", "No em dashes in anything Stacey or members read.")

        # The name people read is "Dela AI" (step 120, Stacey 2026-12-11); the old word stays only in names in code
        for n, line in name_on_screen.old_name_lines(f, text)[:5]:
            add(f, n, "name-dela-ai", "People read this text. Write \"Dela AI\", not the old name alone (python3 tools/name_on_screen.py fixes it; \"name-ok:\" and the reason keeps a line).")
    return problems


def check_commits(rng):
    """Fixed stays fixed: a commit that fixes a bug must add or change a test in the same commit."""
    problems = []
    try:
        log = subprocess.run(["git", "log", "--format=%H%x09%s", rng], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    except Exception as e:
        return [f"could not read commits {rng}: {e}"]
    for row in log.splitlines():
        sha, _, subject = row.partition("\t")
        if not re.match(r"(fix|fixes|fixed|bug)\b", subject.strip(), re.I) or "rules-ok:" in subject:
            continue
        changed = subprocess.run(["git", "show", "--name-only", "--format=", sha], cwd=ROOT, capture_output=True, text=True).stdout.split()
        if not any(is_test(c) for c in changed):
            problems.append(f"commit {sha[:7]} \"{subject}\"  [fixed-stays-fixed] A bug fix must come with a test that fails before the fix and passes after.")
    return problems


def main(argv):
    problems = check(tracked_files())
    if "--commits" in argv:
        rng = argv[argv.index("--commits") + 1]
        problems += check_commits(rng)
    if problems:
        print("Project rules: " + str(len(problems)) + " problem(s)")
        for p in problems:
            print("  " + p)
        return 1
    print("Project rules: all checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
