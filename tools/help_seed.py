#!/usr/bin/env python3
"""Help Center articles (step 99): check every article in docs/help/articles and write the seed migration.

  python3 tools/help_seed.py          writes supabase/migrations/0179_help_seed.sql from the articles
  python3 tools/help_seed.py --check  fails if an article breaks a rule or the migration is out of date (GitHub Tests)

Rules: front matter with slug, title, audience, summary; the six required sections in order; links to other articles
(help:slug) point at an article that exists; pictures (shot:slug/n.png) are listed in tools/help_shots.mjs; every
**bold** name in "How to use it" appears in the member app's code, so the steps name real buttons and cards.
The seed inserts new articles only (on conflict do nothing): after that the admin Help tab is where articles change.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARTICLES = ROOT / "docs" / "help" / "articles"
# Each wave of articles gets its own seed migration, so a released migration never changes
SEEDS = {"2": ROOT / "supabase" / "migrations" / "0179_help_seed.sql", "3": ROOT / "supabase" / "migrations" / "0180_help_attorney.sql", "4": ROOT / "supabase" / "migrations" / "0185_help_members.sql", "5": ROOT / "supabase" / "migrations" / "0190_help_claim.sql", "6": ROOT / "supabase" / "migrations" / "0194_help_refer.sql", "7": ROOT / "supabase" / "migrations" / "0231_help_freelancer_writing.sql", "8": ROOT / "supabase" / "migrations" / "0234_help_library_areas.sql", "9": ROOT / "supabase" / "migrations" / "0242_help_connect_linkedin.sql"}
SHOTS = ROOT / "tools" / "help_shots.mjs"
CODE = [ROOT / "app" / "dela-app.js", ROOT / "shared" / "dela-core.js", ROOT / "app" / "dela-claim.js", ROOT / "app" / "dela-refer.js", ROOT / "widgets" / "DELA-ClaimButton.php"]
REQUIRED = ["What this guide covers", "What it is", "Why you would use it", "How to use it", "The goal", "Use it to full capacity"]
AUDIENCES = {"everyone", "attorney", "freelancer", "agency_owner", "agency_member"}
KINDS = {"article", "quick_start", "journey", "faq", "glossary"}
# Bold words in the steps that are not screen names (people, plan names, step titles)
NOT_UI = {"Get verified.", "Teach DELA about your firm.", "Write your first document.", "Post a gig.", "Hire.",
          "Complete your profile.", "Pass the LinkedIn check.", "Confirm availability.", "Send a proposal.", "Set up payouts.",
          "Monthly", "Free", "Plus", "Pro", "Business", "match-ready",
          # Built from words in the code ("Switch to " + side + " workspace")
          "Switch to attorney workspace", "Switch to freelancer workspace"}


def parse(path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        raise ValueError("no front matter")
    meta = {}
    for line in m.group(1).splitlines():
        k, _, v = line.partition(":")
        v = v.strip()
        if v in ('""', "''"):
            v = ""
        meta[k.strip()] = v
    meta["body"] = m.group(2).strip() + "\n"
    return meta


def load():
    arts, errors = [], []
    for p in sorted(ARTICLES.rglob("*.md")):
        try:
            a = parse(p)
        except ValueError as e:
            errors.append(f"{p.relative_to(ROOT)}: {e}")
            continue
        a["path"] = str(p.relative_to(ROOT))
        arts.append(a)
    return arts, errors


def check(arts):
    errors = []
    slugs = {a.get("slug") for a in arts}
    shots_src = SHOTS.read_text(encoding="utf-8") if SHOTS.exists() else ""
    code = "\n".join(c.read_text(encoding="utf-8") for c in CODE)
    seen = set()
    for a in arts:
        where = a["path"]
        s = a.get("slug", "")
        if not re.match(r"^[a-z0-9][a-z0-9-]{1,79}$", s):
            errors.append(f"{where}: bad slug {s!r}")
        if s in seen:
            errors.append(f"{where}: slug {s} used twice")
        seen.add(s)
        if pathlib.Path(where).stem != s:
            errors.append(f"{where}: the file name must be the slug")
        if a.get("wave") not in SEEDS:
            errors.append(f"{where}: wave must be one of {sorted(SEEDS)} (add a new seed file to SEEDS for a new wave)")
        if a.get("audience") not in AUDIENCES:
            errors.append(f"{where}: audience must be one of {sorted(AUDIENCES)}")
        if a.get("kind", "article") not in KINDS:
            errors.append(f"{where}: kind must be one of {sorted(KINDS)}")
        if not (3 <= len(a.get("title", "")) <= 120):
            errors.append(f"{where}: title must be 3 to 120 characters")
        if not (10 <= len(a.get("summary", "")) <= 300):
            errors.append(f"{where}: summary must be 10 to 300 characters")
        heads = re.findall(r"^## (.+)$", a["body"], re.M)
        at = [heads.index(h) if h in heads else -1 for h in REQUIRED]
        for h, i in zip(REQUIRED, at):
            if i < 0:
                errors.append(f"{where}: missing the section \"## {h}\"")
        if all(i >= 0 for i in at) and at != sorted(at):
            errors.append(f"{where}: the six sections must be in the template's order")
        for link in re.findall(r"\]\(help:([a-z0-9-]+)\)", a["body"]):
            if link not in slugs:
                errors.append(f"{where}: links to help:{link}, which is not an article")
        for shot in re.findall(r"\]\(shot:([a-z0-9-]+/[0-9]+)\.png\)", a["body"]):
            if f'"{shot}"' not in shots_src:
                errors.append(f"{where}: picture shot:{shot}.png is not listed in tools/help_shots.mjs")
        how = re.search(r"^## How to use it\n(.*?)(?=^## )", a["body"], re.M | re.S)
        for name in re.findall(r"\*\*([^*]+)\*\*", how.group(1) if how else ""):
            # A bold label ending in ":", "?" or "." starts a list item (a step title, a question, a word); it is not a screen name
            if name in NOT_UI or name.rstrip().endswith((":", "?", ".")):
                continue
            if name not in code:
                errors.append(f"{where}: the step names **{name}**, which is not in the member app")
        for bad in ("—", "<script", "javascript:"):
            if bad in a["body"]:
                errors.append(f"{where}: contains {bad!r}")
    # Every guide a "?" tip offers under "Learn more" (D.HELP_GUIDE in shared/dela-core.js) must exist, and every
    # word in D.HELP must have at least one guide, so each tip opens its full guide
    core = (ROOT / "shared" / "dela-core.js").read_text(encoding="utf-8")
    words = re.search(r"D\.HELP = \{(.*?)\n  \};", core, re.S)
    guide = re.search(r"D\.HELP_GUIDE = \{(.*?)\n  \};", core, re.S)
    if not words or not guide:
        errors.append("shared/dela-core.js: D.HELP or D.HELP_GUIDE not found")
    else:
        keys = re.findall(r"^    ([a-z_]+):", words.group(1), re.M)
        mapped = dict(re.findall(r"^    ([a-z_]+): \[([^\]]*)\]", guide.group(1), re.M))
        for k in keys:
            if k not in mapped:
                errors.append(f"shared/dela-core.js: the tip word {k} has no guide in D.HELP_GUIDE")
        for k, v in mapped.items():
            for g in re.findall(r'"([a-z0-9-]+)"', v):
                if g not in slugs:
                    errors.append(f"shared/dela-core.js: D.HELP_GUIDE.{k} names {g}, which is not an article")
    return errors


def q(v):
    return "'" + str(v).replace("'", "''") + "'"


def sql(arts, wave):
    out = [f"-- Step 99: Help Center articles, wave {wave}. GENERATED by tools/help_seed.py from docs/help/articles. Do not edit by hand.",
           "-- New articles only: an article the Team has already saved or changed in the admin Help tab is left alone.", ""]
    for a in sorted(arts, key=lambda x: x["slug"]):
        plans = [p.strip() for p in a.get("plans", "").split(",") if p.strip()]
        sw = a.get("switch") or ""
        out.append("insert into help_articles (slug, audience, kind, plans, switch_key, screen, title, summary, body, status, sort) values ("
                   + ", ".join([q(a["slug"]), q(a["audience"]), q(a.get("kind", "article")),
                                q("{" + ",".join(plans) + "}") + "::text[]",
                                q(sw) if sw else "null", q(a.get("screen", "")), q(a["title"]), q(a["summary"]), q(a["body"]),
                                "'published'", str(int(a.get("sort", "100") or 100))])
                   + ") on conflict (slug) do nothing;")
    out.append("")
    out.append("insert into help_article_versions (slug, version, snapshot, action)")
    out.append("select a.slug, a.version, dela_help_row(a), 'created' from help_articles a")
    out.append("where not exists (select 1 from help_article_versions v where v.slug = a.slug) on conflict do nothing;")
    return "\n".join(out) + "\n"


def main(argv):
    arts, errors = load()
    errors += check(arts)
    texts = {w: sql([a for a in arts if a.get("wave") == w], w) for w in SEEDS}
    if "--check" in argv:
        for w, out in SEEDS.items():
            if not out.exists() or out.read_text(encoding="utf-8") != texts[w]:
                errors.append(f"{out.relative_to(ROOT)} is out of date: run python3 tools/help_seed.py")
    if errors:
        print("\n".join(errors))
        print(f"Help articles: {len(errors)} problem(s)")
        return 1
    if "--check" not in argv:
        for w, out in SEEDS.items():
            out.write_text(texts[w], encoding="utf-8")
    print(f"Help articles: {len(arts)} checked" + ("" if "--check" in argv else ", seed migrations written"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
