#!/usr/bin/env python3
"""Export the Dela AI Help Center guides for HelpCrunch, Lawfecta's public FAQ and live chat knowledge base.

  python3 tools/helpcrunch_export.py      writes exports/helpcrunch/ (index.html, articles/, index.csv,
                                          add-later/, HOW-TO-IMPORT.md)

HelpCrunch is organised Category > Section > Article. Stacey 2026-11-30: the guides go into the four categories that
already exist there (Platform Overview, Attorney FAQs, Freelancer FAQs, For Agencies); only guides for features open
to everyone; a guide for a feature still limited to the Lawfecta Team or the access list goes to add-later/.
Numbers ({money:...}, {pct:...}, {num:...}) are filled from docs/help/helpcrunch/numbers.json, read from the site's
settings with dela_help_fill, because a public page cannot update itself. The export fails on any guide that has no
place in SECTIONS, and on anything left unconverted.
"""
import csv
import html
import json
import pathlib
import re
import shutil
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from help_seed import load  # noqa: E402  (same parser as the seed migrations)

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "exports" / "helpcrunch"
NUMBERS = ROOT / "docs" / "help" / "helpcrunch" / "numbers.json"
IMAGES = ROOT / "docs" / "images" / "help"
# The pictures are not copied into the export (Stacey 2026-12-22: the copies were 10 MB of the repository). An article
# page shows and links each picture where it already is, docs/images/help, three folders up from the page.
PICS_FROM_PAGE = "../../../docs/images/help/"

# Features still limited to the Lawfecta Team or the access list on 2026-11-30: their guides wait in add-later/
HELD_SWITCHES = {"library_areas", "library_sources", "library_checklists", "checklist_generate", "dela_conversation", "editor_workspace", "independent_review", "guided_onboarding", "onboarding_nudges", "proposals_while_checking", "tool_reading", "handoff_kit", "team_assignments", "linkedin_import", "settings_tabs", "chat_to_draft"}

# Category > Section > guides, in the order a reader needs them
# Step 143 (switch settings_tabs, held): when it is on for everyone, take it out of HELD_SWITCHES and place
# "settings-three-tabs" after "settings-and-account", and "ai-options", "own-api-key", "dela-ai-mcp-connector" after
# "dela-in-chatgpt-claude" (docs/handoff/release-step-143-ai-options.md, sections 3 and 5)
SECTIONS = [
    ("Platform Overview", "Getting started with Dela AI", "What Dela AI is, how to move around it, and the words it uses.",
     ["what-is-dela", "switching-sides", "words-you-will-see", "act-on-a-notice", "notifications-and-emails", "inbox-and-messages", "meetings-and-calls", "settings-and-account", "community"]),
    ("Platform Overview", "Dela AI", "Ask Dela AI, what it knows about you, its monthly actions, and using your own AI key.",
     ["ask-dela", "teach-dela", "dela-actions-and-usage", "own-ai-key", "dela-in-chatgpt-claude", "webhooks"]),
    ("Platform Overview", "Dela AI: money, agreements and safety", "Fees, agreements, disputes, reviews, and the rules that keep everyone safe.",
     ["fees-minimums-refunds", "agreements-and-signing", "monthly-and-repeat-work", "disputes-and-chargebacks", "reviews", "off-platform-rule", "sensitive-data"]),
    ("Platform Overview", "Dela AI plans", "What each plan includes and how to change it.",
     ["plans-and-limits", "change-plan"]),
    ("Attorney FAQs", "Dela AI: Getting started", "The first steps for attorneys and firms, and the questions attorneys ask most.",
     ["quick-start-attorney", "journey-solo-attorney", "journey-firm-business", "get-set-up", "verify-your-license", "firm-details", "customize-home", "faq-attorney"]),
    ("Attorney FAQs", "Dela AI: Library and documents", "Write, check, approve and share your firm's policies, workflows, SOPs and playbooks.",
     ["library-and-document-types", "create-a-document", "sop-page-layout", "link-workflows", "quality-check", "review-approve-versions", "library-roles", "pictures-in-documents", "swimlane-chart", "export-a-document", "import-from-scribe", "record-a-process", "files", "automate-or-delegate"]),
    ("Attorney FAQs", "Dela AI: Hiring freelancers", "Post a gig, find the right freelancer, compare proposals and keep a trusted bench.",
     ["post-a-gig", "check-the-scope", "find-talent", "bookmarks-tags-notes", "compare-proposals-and-hire", "trusted-bench"]),
    ("Attorney FAQs", "Dela AI: Paying for work", "Review and pay milestones, ask for changes, cancel and get refunds.",
     ["pay-and-review-milestones", "cancel-and-refunds"]),
    ("Freelancer FAQs", "Dela AI: Getting started", "The first steps for freelancers, and the questions freelancers ask most.",
     ["quick-start-freelancer", "journey-freelancer", "faq-freelancer"]),
    ("Freelancer FAQs", "Dela AI: Profile and matching", "A profile that gets you matched with the right attorneys.",
     ["profile-status-banner", "profile-menu", "become-match-ready", "choose-your-categories", "linkedin-check", "connect-linkedin", "your-live-profile", "contact-details-rule", "services-and-prices", "how-matching-works", "meeting-availability", "past-client-reviews", "write-a-community-article", "draft-an-article-with-dela"]),
    ("Freelancer FAQs", "Dela AI: Finding work and proposals", "Find gigs, ask questions and send proposals that win.",
     ["the-work-page", "gig-questions", "write-a-proposal", "free-until-hired", "joining-a-bench"]),
    ("Freelancer FAQs", "Dela AI: Delivering and getting paid", "Deliver milestones, pass Dela AI's check and get paid.",
     ["deliver-a-milestone", "set-up-payouts", "payout-holds"]),
    ("For Agencies", "Dela AI: Running your agency", "Set up and run an agency on Dela AI: the business check, your team and your profile.",
     ["journey-agency-owner", "run-your-agency", "business-check", "invite-your-team", "agency-dashboard", "agency-profile", "agency-plan-ends"]),
    ("For Agencies", "Dela AI: Agency work and money", "Proposals as an agency, your bench and the fee split, your own gigs and subcontracting.",
     ["propose-as-agency", "agency-bench-and-split", "agency-own-gigs", "subcontracting", "joining-an-agency-bench"]),
    ("For Agencies", "Dela AI: For agency team members", "Working inside an agency on Dela AI.",
     ["journey-agency-member", "working-in-an-agency"]),
]
CATEGORY_ORDER = ["Platform Overview", "Attorney FAQs", "Freelancer FAQs", "For Agencies"]
AUDIENCE_WORDS = {"everyone": "Every member", "attorney": "Attorneys", "freelancer": "Freelancers", "agency_owner": "Agency owners", "agency_member": "Agency team members"}


def fill(body, numbers, slug):
    def one(m):
        key = m.group(0)
        if key not in numbers:
            raise SystemExit(f"{slug}: no value for {key} in {NUMBERS.relative_to(ROOT)}")
        return numbers[key]
    return re.sub(r"\{(?:money|pct|num):[a-z0-9_.]+\}", one, body)


def inline(text, titles):
    """Markdown inline marks to HTML. help: links become the other guide's title; tab: links become the page name."""
    t = html.escape(text, quote=False)
    def link(m):
        words, target = m.group(1), m.group(2)
        if target.startswith("help:"):
            slug = target[5:]
            if slug in titles:  # the other article's real title, so the reader can find it by name in HelpCrunch
                return "<strong>" + html.escape(titles[slug], quote=False) + "</strong>"
            return words
        if target.startswith("tab:"):
            return "<strong>" + words + "</strong>"
        if target.startswith("https://"):
            return '<a href="' + html.escape(target) + '">' + words + "</a>"
        return words
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])\*([^*\n]+)\*(?![\w*])", r"<em>\1</em>", t)
    return t


def to_html(body, titles, slug, img_base):
    """The guide body (after numbers are filled) as clean HTML for HelpCrunch's editor."""
    out, lst, pics = [], None, []
    def close():
        nonlocal lst
        if lst:
            out.append("</" + lst + ">")
            lst = None
    for raw in body.splitlines():
        line = raw.rstrip()
        if not line.strip():
            close()
            continue
        m = re.match(r"^!\[([^\]]*)\]\(shot:([a-z0-9-]+)/([0-9]+)\.png\)$", line.strip())
        if m:
            cap, s, n = m.group(1), m.group(2), m.group(3)
            name = f"{s}-{n}.png"
            pics.append((name, IMAGES / s / f"{n}.png", cap))
            fig = '<p><img src="' + PICS_FROM_PAGE + s + "/" + n + '.png" data-src="' + img_base + s + "/" + n + '.png" alt="' + html.escape(cap) + '" width="640"><br><em>' + html.escape(cap) + "</em></p>"
            if lst:  # a picture under a numbered step stays inside that step
                out[-1] = out[-1][:-5] + fig + "</li>" if out[-1].endswith("</li>") else out[-1]
            else:
                out.append(fig)
            continue
        m = re.match(r"^\[\[flow:\s*(.+?)\]\]$", line.strip())
        if m:
            close()
            steps = [x.strip() for x in m.group(1).split(">") if x.strip()]
            out.append("<ol>" + "".join("<li>" + inline(x, titles) + "</li>" for x in steps) + "</ol>")
            continue
        m = re.match(r"^(#{2,3}) (.+)$", line)
        if m:
            close()
            tag = "h2" if len(m.group(1)) == 2 else "h3"
            out.append(f"<{tag}>" + inline(m.group(2), titles) + f"</{tag}>")
            continue
        m = re.match(r"^\s*([0-9]+)\. (.+)$", line)
        if m:
            if lst != "ol":
                close()
                out.append("<ol>")
                lst = "ol"
            out.append("<li>" + inline(m.group(2), titles) + "</li>")
            continue
        m = re.match(r"^\s*[-*] (.+)$", line)
        if m:
            if lst != "ul":
                close()
                out.append("<ul>")
                lst = "ul"
            out.append("<li>" + inline(m.group(1), titles) + "</li>")
            continue
        close()
        out.append("<p>" + inline(line.strip(), titles) + "</p>")
    close()
    text = "\n".join(out)
    for bad in ("{money:", "{pct:", "{num:", "help:", "tab:", "shot:", "[[", "](", "—", "<script"):
        if bad in text:
            raise SystemExit(f"{slug}: left unconverted: {bad!r}")
    return text, pics


PAGE_CSS = """
:root{--bg:#f6f7f9;--card:#fff;--ink:#14181f;--muted:#5b6472;--line:#dde1e7;--accent:#2f6fe4;--pink:#a3195b}
@media (prefers-color-scheme: dark){:root{--bg:#12151b;--card:#1b1f27;--ink:#eef1f5;--muted:#a3abb8;--line:#2c323d;--accent:#7aa7ff;--pink:#f19ab8}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}
main{max-width:860px;margin:0 auto;padding:24px 16px 64px}
a{color:var(--accent)} h1{font-size:28px;margin:8px 0 4px} .muted{color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 20px;margin:16px 0}
.fields{display:grid;grid-template-columns:max-content 1fr;gap:6px 14px;font-size:15px}
.fields b{color:var(--muted);font-weight:600}
.copy{background:var(--accent);color:#fff;border:0;border-radius:8px;padding:10px 16px;font-size:15px;font-weight:600;cursor:pointer}
.copied{color:#1f8a4c;font-weight:600;margin-left:10px}
.article img{max-width:100%;height:auto;border:1px solid var(--line);border-radius:8px}
.cat{font-size:22px;margin:28px 0 6px;color:var(--pink)} .sec{font-size:17px;margin:14px 0 4px}
.tree ol{margin:4px 0 10px 0} .tree li{margin:2px 0}
.nav{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:15px}
.pics li{margin:4px 0}
"""

COPY_JS = """
function copyArticle(){var el=document.getElementById('article').cloneNode(true);el.querySelectorAll('img[data-src]').forEach(function(i){i.setAttribute('src',i.getAttribute('data-src'));i.removeAttribute('data-src');});var shown=document.getElementById('article');var done=function(){document.getElementById('copied').textContent='Copied. Paste it into the HelpCrunch article editor.';};
try{if(navigator.clipboard&&window.ClipboardItem){navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([el.innerHTML],{type:'text/html'}),'text/plain':new Blob([shown.innerText],{type:'text/plain'})})]).then(done,fallback);return;}}catch(e){}
fallback();
function fallback(){var r=document.createRange();r.selectNodeContents(shown);var s=window.getSelection();s.removeAllRanges();s.addRange(r);try{document.execCommand('copy');done();}catch(e){document.getElementById('copied').textContent='Press Ctrl+C (Cmd+C on a Mac) to copy the selected article.';}}}
"""


def page(title, body):
    return ("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
            f"<title>{html.escape(title)}</title><style>{PAGE_CSS}</style></head><body><main>{body}</main><script>{COPY_JS}</script></body></html>\n")


def main():
    arts, errors = load()
    if errors:
        raise SystemExit("\n".join(errors))
    numbers = json.loads(NUMBERS.read_text(encoding="utf-8"))
    filled_on = numbers.pop("_read_on")
    img_base = numbers.pop("_image_base")
    by_slug = {a["slug"]: a for a in arts}
    held = sorted([a for a in arts if a.get("switch") in HELD_SWITCHES], key=lambda a: a["slug"])
    held_slugs = {a["slug"] for a in held}
    placed = [s for _, _, _, slugs in SECTIONS for s in slugs]
    for s in placed:
        if s not in by_slug:
            raise SystemExit(f"SECTIONS names {s}, which is not a guide")
        if s in held_slugs:
            raise SystemExit(f"SECTIONS names {s}, whose feature is not open to everyone yet")
    if len(set(placed)) != len(placed):
        raise SystemExit("a guide is placed twice in SECTIONS")
    missing = [a["slug"] for a in arts if a["slug"] not in placed and a["slug"] not in held_slugs]
    if missing:
        raise SystemExit("guides with no place in SECTIONS: " + ", ".join(missing))
    open_titles = {s: by_slug[s]["title"] for s in placed}

    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "articles").mkdir(parents=True)
    (OUT / "add-later").mkdir()

    rows, tree, n = [], {}, 0
    seen_pics = set()
    def write_article(a, cat, sec, sec_desc, order, folder, prev_next):
        body = fill(a["body"], numbers, a["slug"])
        has_numbers = body != a["body"]
        content, pics = to_html(body, open_titles, a["slug"], img_base)
        for name, src, _ in pics:
            if not src.exists():
                raise SystemExit(f"{a['slug']}: picture {src.relative_to(ROOT)} is missing")
            seen_pics.add(name)
        fname = f"{order:02d}-{a['slug']}.html" if folder == "articles" else f"{a['slug']}.html"
        up = "../index.html"
        prev, nxt = prev_next
        nav = '<p class="nav"><a href="' + up + '">‹ All articles</a><span>' + \
              ((' <a href="' + prev + '">Previous</a>') if prev else "") + ((' &nbsp; <a href="' + nxt + '">Next ›</a>') if nxt else "") + "</span></p>"
        pic_list = "".join('<li><a href="' + PICS_FROM_PAGE + src.relative_to(IMAGES).as_posix() + '" download="' + nm + '">' + nm + "</a> (" + html.escape(cap) + ")</li>" for nm, src, cap in pics)
        fields = ('<div class="card"><div class="fields">'
                  f"<b>Category</b><span>{html.escape(cat)}</span>"
                  f"<b>Section</b><span>{html.escape(sec)}</span>"
                  f"<b>Article title</b><span>{html.escape(a['title'])}</span>"
                  f"<b>Short description</b><span>{html.escape(a['summary'])}</span>"
                  f"<b>For</b><span>{AUDIENCE_WORDS.get(a['audience'], a['audience'])}</span>"
                  + (f"<b>Numbers</b><span>Prices and limits filled in on {filled_on}. Check them if a price changes.</span>" if has_numbers else "")
                  + "</div></div>")
        copy = '<p><button class="copy" type="button" onclick="copyArticle()">Copy article</button><span class="copied" id="copied" role="status"></span></p>'
        pics_card = ('<div class="card"><b>Pictures in this article</b> (upload these in HelpCrunch if a pasted picture does not show)<ul class="pics">' + pic_list + "</ul></div>") if pics else ""
        doc = nav + f"<h1>{html.escape(a['title'])}</h1>" + fields + copy + '<div class="card article" id="article">' + content + "</div>" + pics_card + nav
        (OUT / folder / fname).write_text(page(a["title"] + " (HelpCrunch export)", doc), encoding="utf-8")
        return fname, pics, has_numbers

    flat = [(cat, sec, desc, s) for cat, sec, desc, slugs in SECTIONS for s in slugs]
    names = [f"{i + 1:02d}-{s}.html" for i, (_, _, _, s) in enumerate(flat)]
    for i, (cat, sec, desc, s) in enumerate(flat):
        a = by_slug[s]
        fname, pics, has_numbers = write_article(a, cat, sec, desc, i + 1, "articles",
                                                 (names[i - 1] if i else None, names[i + 1] if i + 1 < len(names) else None))
        tree.setdefault(cat, {}).setdefault((sec, desc), []).append((a["title"], "articles/" + fname))
        rows.append([cat, sec, i + 1, a["title"], a["summary"], AUDIENCE_WORDS.get(a["audience"]), "articles/" + fname,
                     " ".join(nm for nm, _, _ in pics), "yes" if has_numbers else "no"])
    later = []
    for a in held:
        fname, pics, _ = write_article(a, "(add later)", "(add when the feature opens to everyone)", "", 0, "add-later", (None, None))
        later.append((a["title"], a.get("switch"), "add-later/" + fname))

    with open(OUT / "index.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["category", "section", "order", "article_title", "short_description", "for", "file", "pictures", "has_numbers"])
        w.writerows(rows)

    parts = ["<h1>Dela AI help articles for HelpCrunch</h1>",
             f'<p class="muted">{len(rows)} articles in {len(SECTIONS)} sections, inside the 4 categories that already exist in HelpCrunch. '
             f"Prices and limits filled in from Dela AI's settings on {filled_on}. Open an article, click <b>Copy article</b>, and paste it into HelpCrunch.</p>"]
    for cat in CATEGORY_ORDER:
        secs = tree.get(cat, {})
        parts.append(f'<h2 class="cat">{html.escape(cat)} <span class="muted">({sum(len(v) for v in secs.values())})</span></h2><div class="card tree">')
        for (sec, desc), items in secs.items():
            parts.append(f'<h3 class="sec">{html.escape(sec)} <span class="muted">({len(items)})</span></h3><p class="muted">{html.escape(desc)}</p><ol>')
            parts.extend(f'<li><a href="{href}">{html.escape(t)}</a></li>' for t, href in items)
            parts.append("</ol>")
        parts.append("</div>")
    parts.append(f'<h2 class="cat">Add later <span class="muted">({len(later)})</span></h2><div class="card tree"><p class="muted">'
                 "These features are open only to the Lawfecta Team or the access list today. Add each article when its feature opens to everyone.</p><ul>")
    parts.extend(f'<li><a href="{href}">{html.escape(t)}</a> <span class="muted">(feature switch: {html.escape(sw or "")})</span></li>' for t, sw, href in later)
    parts.append("</ul></div>")
    (OUT / "index.html").write_text(page("Dela AI help articles for HelpCrunch", "".join(parts)), encoding="utf-8")

    how = [
        "# How to add the Dela AI help articles to HelpCrunch",
        "",
        f"{len(rows)} articles, in {len(SECTIONS)} new sections inside the 4 categories you already have. Prices and limits were filled in from Dela AI's settings on {filled_on}.",
        "",
        "Open index.html in this folder (double-click it). It lists every category, section and article in order. Then, in HelpCrunch, Knowledge base, Articles:",
        "",
        "1. For each section in index.html: click \"ADD NEW...\" at the top right, then \"Section\". Choose its category (for example \"Attorney FAQs\"), type the section name exactly as index.html shows it, and paste the one-line description under it.",
        "2. For each article in that section, in order: open it from index.html and click \"Copy article\". In HelpCrunch click \"ADD NEW...\", then \"Article\". Choose the category and section shown at the top of the article page. Type the article title, paste the short description if HelpCrunch asks for one, then click in the article body and paste.",
        "3. Pictures: the pasted article shows its pictures straight away. To keep them in HelpCrunch itself, click each picture, delete it, and use HelpCrunch's picture button to upload the file listed under \"Pictures in this article\" (click its name there to save it; the pictures are in the project's folder docs/images/help, one folder for each article).",
        "4. Publish the article. When a section is done, open it on the knowledge base (\"VIEW KNOWLEDGE BASE\") and check one article reads well.",
        "",
        "Articles name other articles in bold (for example \"see **Disputes and chargebacks**\"). Once all are published you can turn those words into links in HelpCrunch if you like.",
        "",
        "The articles in add-later/ are for features open only to the Lawfecta Team or the access list today. Add each one when its feature opens to everyone.",
        "",
        "index.csv has the same list as a spreadsheet: category, section, order, title, short description, file, pictures, and whether the article has prices or limits to recheck when a price changes.",
        "",
    ]
    (OUT / "HOW-TO-IMPORT.md").write_text("\n".join(how), encoding="utf-8")
    print(f"HelpCrunch export: {len(rows)} articles in {len(SECTIONS)} sections, {len(later)} to add later, "
          f"{len(seen_pics)} pictures (read from docs/images/help, not copied), written to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
