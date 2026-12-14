#!/usr/bin/env python3
"""The name people read is "Dela AI" (step 112, Stacey 2026-12-11), never "DELA" alone.

  python3 tools/name_on_screen.py          rewrites the text people read in the files below
  python3 tools/name_on_screen.py --check  fails if a text people read still says "DELA" (rules_check, GitHub Tests)

Only text is changed: string literals in the JavaScript and TypeScript files, the wording in the settings sheet,
the help articles, and the visible words of the widgets. Code comments, names in code (dela_ functions, DELA-App
and the other widget names, file names, addresses, keys) are left as they are.
A line that must keep the old word says so with "name-ok:" and the reason.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW = "Dela AI"

# Files whose string literals are text people read (browser code, server code and their tests)
CODE_GLOBS = ["app/*.js", "admin/*.js", "shared/*.js", "supabase/functions/api/**/*.ts", "tests/pw/*.js", "tests/pw/*.ts",
              "tests/*.mjs", "tools/build_plan_widgets.mjs", "tools/help_shots.mjs"]
# Files that are text all the way through
TEXT_GLOBS = ["config/decisions.json", "docs/help/articles/**/*.md", "docs/help/TEMPLATE.md", "supabase/tests/*.sql",
              "tools/helpcrunch_export.py", "exports/helpcrunch/**/*.html", "exports/helpcrunch/**/*.csv", "exports/helpcrunch/**/*.md"]
# Widgets: PHP and HTML, where only the words between tags and inside quotes are read by people
WIDGET_GLOBS = ["widgets/*.php", "widgets/*.html"]
SKIP = {"tests/promote_test.mjs", "tests/ai_review_test.mjs", "tests/test_lists_test.mjs", "tests/claim_guard_test.mjs"}

# The old word, when it is a word of its own and not part of a name in code:
# not after a letter, digit, "/", ".", "_", "-", "#"; not before a letter, digit, "_", or "-" and a capital (DELA-App)
# (a string in code may write a new line or a tab just before it, as backslash and a letter)
PRE = r"(?:(?<![A-Za-z0-9/._#-])|(?<=\\[ntr]))"
WORD = re.compile(PRE + r"DELA(?![A-Za-z0-9_])(?!-[A-Z])")
# Names that keep the old word: the two database projects and the monthly GitHub issue
KEEP = re.compile(r"DELA (?:Staging|Live|health report)\b")
# Doubles that would read badly ("Dela AI's AI"): they all become the name alone
DOUBLES = [(re.compile(PRE + r"DELA(?:\\?'s|’s)(?: own)? AI\b"), NEW),
           (re.compile(PRE + r"DELA AI\b"), NEW)]


def rename(text):
    """The text with the old word replaced, outside the names that keep it."""
    held = []

    def hold(m):
        held.append(m.group(0))
        return "\x00%d\x00" % (len(held) - 1)

    text = KEEP.sub(hold, text)
    for rx, to in DOUBLES:
        text = rx.sub(to, text)
    text = WORD.sub(NEW, text)
    # One card title that would read badly
    text = text.replace("Which AI " + NEW + " uses", "Which AI model " + NEW + " uses")
    return re.sub("\x00(\\d+)\x00", lambda m: held[int(m.group(1))], text)


REGEX_BEFORE = set("(,=:[!&|?{};+-*%<>~^\n")
REGEX_WORDS = ("return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do")


def js_spans(src):
    """Yields (start, end, kind) over JavaScript or TypeScript: kind is "str" (the inside of a string literal or the
    text of a template literal), "com" (a comment) or "code"."""
    i, n = 0, len(src)
    out = []
    code_from = 0
    last = "\n"      # the last character of code that is not a space
    word = ""        # the last word of code
    stack = []       # for template literals: the brace depth at which each "${" was opened
    depth = 0

    def flush(to):
        if to > code_from:
            out.append((code_from, to, "code"))

    while i < n:
        c = src[i]
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            flush(i)
            j = src.find("\n", i)
            j = n if j < 0 else j
            out.append((i, j, "com"))
            i = code_from = j
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            flush(i)
            j = src.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append((i, j, "com"))
            i = code_from = j
            continue
        if c == "/" and (last in REGEX_BEFORE or word in REGEX_WORDS):
            # a regular expression: skip to its closing slash, minding classes and escapes
            j, cls = i + 1, False
            while j < n and src[j] != "\n":
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "[":
                    cls = True
                elif src[j] == "]":
                    cls = False
                elif src[j] == "/" and not cls:
                    break
                j += 1
            flush(i + 1)
            out.append((i + 1, j, "str"))   # the words a test looks for on the screen
            code_from = j
            i = j + 1
            last, word = "/", ""
            continue
        if c in "'\"":
            flush(i + 1)
            j = i + 1
            while j < n and src[j] != c and src[j] != "\n":
                j += 2 if src[j] == "\\" else 1
            out.append((i + 1, j, "str"))
            i = code_from = j
            if i < n:
                i += 1
            last, word = c, ""
            continue
        if c == "`" or (c == "}" and stack and stack[-1] == depth):
            if c == "}":
                stack.pop()
            flush(i + 1)
            j = i + 1
            while j < n and src[j] != "`" and not (src[j] == "$" and j + 1 < n and src[j + 1] == "{"):
                j += 2 if src[j] == "\\" else 1
            out.append((i + 1, j, "str"))
            code_from = j
            if j < n and src[j] == "$":
                stack.append(depth)
                i = j + 2
                last, word = "{", ""
            else:
                i = j + 1
                last, word = "`", ""
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        if not c.isspace():
            word = (word + c) if (c.isalnum() or c == "_") and (last.isalnum() or last == "_") else (c if c.isalnum() or c == "_" else "")
            last = c
        elif c == "\n" and last not in REGEX_BEFORE:
            pass
        i += 1
    flush(n)
    return out


def do_code(src):
    parts, pos = [], 0
    for a, b, kind in js_spans(src):
        parts.append(src[pos:a])
        seg = src[a:b]
        if kind == "str":
            line_a = src.rfind("\n", 0, a) + 1
            line_b = src.find("\n", b)
            if "name-ok:" not in src[line_a:len(src) if line_b < 0 else line_b]:
                seg = rename(seg)
        parts.append(seg)
        pos = b
    parts.append(src[pos:])
    return "".join(parts)


def do_text(src):
    return "\n".join(l if "name-ok:" in l else rename(l) for l in src.split("\n"))


def do_widget(src):
    """Widgets: comments (PHP, JavaScript and HTML) keep their words; everything else people may read."""
    out, inside = [], ""
    for line in src.split("\n"):
        t = line.strip()
        if inside:
            out.append(line)
            if inside in line:
                inside = ""
            continue
        if t.startswith("/*") or t.startswith("<!--"):
            out.append(line)
            end = "*/" if t.startswith("/*") else "-->"
            if end not in t:
                inside = end
            continue
        out.append(line if t.startswith("//") or t.startswith("*") or "name-ok:" in line else rename(line))
    return "\n".join(out)


def files():
    seen = []
    for globs, fn in ((CODE_GLOBS, do_code), (TEXT_GLOBS, do_text), (WIDGET_GLOBS, do_widget)):
        for g in globs:
            for p in sorted(ROOT.glob(g)):
                rel = p.relative_to(ROOT).as_posix()
                if p.is_file() and rel not in SKIP and (p, fn) not in seen:
                    seen.append((p, fn))
    return seen


def handler_for(rel):
    """The reader for a file by its path from the top of the project, or None when people do not read it."""
    if rel in SKIP:
        return None
    for globs, fn in ((CODE_GLOBS, do_code), (TEXT_GLOBS, do_text), (WIDGET_GLOBS, do_widget)):
        for g in globs:
            # "**/" is any folders (or none), "*" is anything inside one folder
            rx = "".join("(?:.*/)?" if part == "**/" else "[^/]*" if part == "*" else re.escape(part) for part in re.split(r"(\*\*/|\*)", g))
            if re.fullmatch(rx, rel):
                return fn
    return None


def old_name_lines(rel, src):
    """(line number, line) for each line of this file that still shows the old word to people."""
    fn = handler_for(rel)
    if not fn:
        return []
    new = fn(src)
    if new == src:
        return []
    return [(k, a.strip()[:140]) for k, (a, b) in enumerate(zip(src.split("\n"), new.split("\n")), 1) if a != b]


def problems():
    """(file, line number, line) for every text that still holds the old word."""
    found = []
    for p, fn in files():
        src = p.read_text(encoding="utf-8")
        new = fn(src)
        if new != src:
            for k, (a, b) in enumerate(zip(src.split("\n"), new.split("\n")), 1):
                if a != b:
                    found.append((p.relative_to(ROOT).as_posix(), k, a.strip()[:160]))
    return found


def main():
    if "--check" in sys.argv:
        found = problems()
        for f, k, line in found[:40]:
            print("%s:%d: says DELA where people read it; write Dela AI: %s" % (f, k, line))
        if found:
            print("%d line(s). Run python3 tools/name_on_screen.py to fix them." % len(found))
        return 1 if found else 0
    changed = 0
    for p, fn in files():
        src = p.read_text(encoding="utf-8")
        new = fn(src)
        if new != src:
            p.write_text(new, encoding="utf-8")
            changed += 1
            print("changed", p.relative_to(ROOT).as_posix())
    print(changed, "file(s) changed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
