#!/usr/bin/env python3
"""Help Center articles (step 99): check every article in docs/help/articles and write the seed migration.

  python3 tools/help_seed.py          writes supabase/migrations/0179_help_seed.sql from the articles
  python3 tools/help_seed.py --check  fails if an article breaks a rule or the migration is out of date (GitHub Tests)

Rules: front matter with slug, title, audience, summary; the six required sections in order; links to other articles
(help:slug) point at an article that exists; pictures (shot:slug/n.png) are listed in tools/help_shots.mjs; every
**bold** name in "How to use it" appears in the member app's code, so the steps name real buttons and cards.
The seed inserts new articles only (on conflict do nothing): after that the admin Help tab is where articles change.

An article whose wave's seed is already applied somewhere keeps that seed byte for byte. To change its text, edit the
article and add "revised: <wave>" (a later wave) to its front matter: the earlier seed keeps the text it was released
with (copied from that seed file), and the later wave's seed updates the title, summary and body on the site only where
the article still has the text it was seeded with (the Team has not changed it in the admin Help tab), with a version.
An article revised a second time lists every wave, oldest first ("revised: 9, 12"): the earlier waves' seeds keep their
update byte for byte, and the newest wave's update also applies where the article still has an earlier update's text.
"""
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARTICLES = ROOT / "docs" / "help" / "articles"
# Each wave of articles gets its own seed migration, so a released migration never changes
SEEDS = {"2": ROOT / "supabase" / "migrations" / "0179_help_seed.sql", "3": ROOT / "supabase" / "migrations" / "0180_help_attorney.sql", "4": ROOT / "supabase" / "migrations" / "0185_help_members.sql", "5": ROOT / "supabase" / "migrations" / "0190_help_claim.sql", "6": ROOT / "supabase" / "migrations" / "0194_help_refer.sql", "7": ROOT / "supabase" / "migrations" / "0231_help_freelancer_writing.sql", "8": ROOT / "supabase" / "migrations" / "0234_help_library_areas.sql", "9": ROOT / "supabase" / "migrations" / "0237_help_library_sources.sql", "10": ROOT / "supabase" / "migrations" / "0242_help_freelancer_helpers.sql", "11": ROOT / "supabase" / "migrations" / "0244_help_library_checklists.sql", "12": ROOT / "supabase" / "migrations" / "0246_help_library_twelve_areas.sql", "13": ROOT / "supabase" / "migrations" / "0256_help_article_editor.sql", "14": ROOT / "supabase" / "migrations" / "0267_help_profile_two_way.sql", "15": ROOT / "supabase" / "migrations" / "0258_help_article_review.sql", "21": ROOT / "supabase" / "migrations" / "0298_help_library_invites.sql", "22": ROOT / "supabase" / "migrations" / "0291_help_promotions.sql", "20": ROOT / "supabase" / "migrations" / "0276_help_categories_two_way.sql", "18": ROOT / "supabase" / "migrations" / "0281_help_dela_conversation.sql", "19": ROOT / "supabase" / "migrations" / "0283_help_editor_workspace.sql", "23": ROOT / "supabase" / "migrations" / "0311_help_independent_review.sql",
         "24": ROOT / "supabase" / "migrations" / "0312_help_suggested_edits.sql",
         "27": ROOT / "supabase" / "migrations" / "0330_help_editor_mockups.sql",
         "28": ROOT / "supabase" / "migrations" / "0332_help_simple_page.sql",
         "29": ROOT / "supabase" / "migrations" / "0334_help_document_types.sql",
         # Wave 30 adds no article: it brings six articles in line with the document page of step 119h (new names)
         "30": ROOT / "supabase" / "migrations" / "0336_help_document_page_names.sql",
         "31": ROOT / "supabase" / "migrations" / "0337_help_document_stages.sql",
         # Wave 32 adds no article: it brings two articles in line with the renamed review settings (step 119h fixes)
         "32": ROOT / "supabase" / "migrations" / "0345_help_review_setting_names.sql",
         "40": ROOT / "supabase" / "migrations" / "0370_help_step_122.sql",
         # Wave 41 adds no article: the tools card of Ask Dela AI was renamed and gained a toggle and a picker (step 122d)
         "41": ROOT / "supabase" / "migrations" / "0381_help_step_122d.sql",
         # Wave 42 adds no article: pictures and several-part drafts in the chat beside a document, and optional menu paths (step 125)
         "42": ROOT / "supabase" / "migrations" / "0411_help_step125.sql",
         "45": ROOT / "supabase" / "migrations" / "0396_help_promotion_editor.sql",
         "65": ROOT / "supabase" / "migrations" / "0525_help_profile_menu_links.sql",
         # Wave 47: the swimlane chart editor on Workflow documents (step 126); 45 is step 112b, 46 is step 124 (held)
         "47": ROOT / "supabase" / "migrations" / "0391_help_swimlane_chart.sql",
         # Wave 52 adds no article: the swimlane chart article after Stacey's third check (step 126e): full screen,
         # lane names that stay in view, scrolling while dragging, the "Downloaded" message, no empty lanes from
         # Dela AI's drawing and the chart's own landscape page in the PDF
         "52": ROOT / "supabase" / "migrations" / "0393_help_swimlane_126e.sql",
         "49": ROOT / "supabase" / "migrations" / "0461_help_library_headings.sql",
         # Wave 48: a Workflow's "Start and end points" links it to what starts it and what comes next (step 126)
         "48": ROOT / "supabase" / "migrations" / "0441_help_workflow_links.sql",
         # Wave 62: the status banner at the top of the freelancer Profile page (step 130, switch profile_header)
         "62": ROOT / "supabase" / "migrations" / "0521_help_profile_header.sql",
         # Wave 66: one "Profile sections" menu on the freelancer Profile page (step 130c, switch profile_menu), and the
         # banner's checklist in milestones with "Help" beside the page (a revision of wave 62's article)
         "66": ROOT / "supabase" / "migrations" / "0523_help_profile_menu.sql",
         # Wave 56: the freelancer Services & skills section in order, main category, specialties, tasks (step 128)
         "56": ROOT / "supabase" / "migrations" / "0481_help_services_skills.sql",
         # Wave 76 adds no article: step 134 opened to everyone. The SOP page article names the "Linked checklist" box
         # and both advice headings of the "Review" tab; the swimlane chart article says an SOP has the chart too
         "76": ROOT / "supabase" / "migrations" / "0652_help_sop_page_open.sql",
         "77": ROOT / "supabase" / "migrations" / "0654_help_sop_or_policy.sql",
         # Wave 78 adds no article: step 134 release 2 opened to everyone. Six articles say a firm writes SOPs and
         # Policies, that Workflow and Playbook are older types with "Change to an SOP", and name the chat's buttons
         # "Generate SOP now" and "Generate policy now"
         "78": ROOT / "supabase" / "migrations" / "0655_help_two_types_revised.sql",
         # Wave 70 adds no article: services, articles, promotions and reviews are tabs of the freelancer Profile page,
         # and "Profile documents" is in its section menu (step 129)
         "70": ROOT / "supabase" / "migrations" / "0545_help_profile_tabs.sql",
         # Wave 46: "Generate with Dela AI" on a new checklist and headings inside a checklist (step 124)
         "46": ROOT / "supabase" / "migrations" / "0641_help_checklist_generate.sql",
         # Wave 71: "Connect LinkedIn" on the freelancer's LinkedIn check (step 140)
         "71": ROOT / "supabase" / "migrations" / "0701_help_connect_linkedin.sql",
         # Wave 75: how an SOP page is laid out, its boxes under "Details" and the one "Review" tab (step 134, switch sop_one_document)
         "75": ROOT / "supabase" / "migrations" / "0651_help_sop_one_document.sql",
         # Wave 79 adds no article: "The LinkedIn check" points to "Connect LinkedIn", the faster way in the same card (step 140)
         "79": ROOT / "supabase" / "migrations" / "0702_help_linkedin_check_connect.sql",
         # Wave 80 adds no article: the two Profile guides after the page was brought in line with Stacey's mock-up of
         # 2026-12-20 (step 130e): five milestones, one flat menu, "Edit name", "Change photo" and "Save changes"
         "80": ROOT / "supabase" / "migrations" / "0704_help_profile_mockup.sql",
         # Wave 92 (step 143; it was 82 until step 142 released wave 84 for the same guide first): the guide to the wait while Dela AI writes a document (status card, countdown, the line
         # in the left menu, the "ready" pop-up), and a link to it from the guide to the conversation. Wave 81 and
         # 0705 belong to another chat's work; 0706 (the switch gen_progress) and 0708 are this release's own migrations.
         # 0707 is kept for release 2 of step 143 and is in no release yet
         "92": ROOT / "supabase" / "migrations" / "0708_help_gen_wait.sql",
         # Wave 81 adds no article: the Profile guide after the Website, Booking link and LinkedIn profile address boxes
         # left the freelancer's form (step 130f, Stacey 2026-12-21)
         "81": ROOT / "supabase" / "migrations" / "0705_help_profile_no_links.sql",
         # Wave 83 adds no article: the swimlane chart article explains each button, grouped the way the screen is, under
         # the picture of the buttons that Stacey supplied (step 126f, Stacey 2026-12-21)
         "83": ROOT / "supabase" / "migrations" / "0710_help_swimlane_buttons.sql",
         # Wave 84: a draft made from a chat says what was written and what is left, the "Quick answers before I write
         # it" card and "Finish this with Dela AI" (step 142, switch chat_to_draft): one new guide, four revised
         "84": ROOT / "supabase" / "migrations" / "0722_help_chat_to_draft.sql",
         # Wave 86: Settings in three tabs, AI options, the own API key and the MCP connector (step 143, switch settings_tabs).
         # Waves 82, 84 and 85 are left for the steps of other chats still on their way (141 and 142).
         "86": ROOT / "supabase" / "migrations" / "0731_help_ai_options.sql",
         # Wave 88 adds no article: the older freelancer guides name the one Profile menu (step 130g, the page for everyone)
         "88": ROOT / "supabase" / "migrations" / "0740_help_profile_everyone.sql",
         # Wave 90: "Import from LinkedIn" on the Profile page, one guide for freelancers and one for attorneys (step 141,
         # switch linkedin_import)
         "90": ROOT / "supabase" / "migrations" / "0714_help_linkedin_import.sql",
         # Wave 91 adds no article: the freelancer's Profile guide names "Import from LinkedIn" where it named "Fill from
         # listing" (step 141 opened to everyone)
         "91": ROOT / "supabase" / "migrations" / "0745_help_profile_import_button.sql",
         # Wave 93 adds no article: step 143 opened to everyone. Eight older guides point to the AI options guides and
         # say where things are on the General tab, and two step 143 guides lose their "earlier layout" line. The three
         # guides to the earlier Settings page are taken down by 0751, outside the seeds
         "93": ROOT / "supabase" / "migrations" / "0750_help_ai_options_everyone.sql",
         # Wave 94 adds no article: two guides follow the card's new wording after step 142 fix 1 (messages in the chat,
         # the line for a score that did not go up, and a member's own AI key)
         "94": ROOT / "supabase" / "migrations" / "0753_help_chat_to_draft_fix1.sql",
         # Wave 96 adds no article (step 143 release 2, switch gen_background): the guide to the wait while Dela AI writes
         # says the writing runs in the background, the tab may be closed, and the news comes as a pop-up, a notification
         # and, to a member who has left, an email. The guide shows with the switch gen_progress, and one guide has one
         # text, so gen_background must always be in the same state as gen_progress from this wave on. Wave 95 is left
         # free for another chat; 0760 is the first migration number no branch uses
         "96": ROOT / "supabase" / "migrations" / "0760_help_gen_background.sql",
         # Wave 98 adds no article (step 143 fix 1): the same guide follows the corrected wait. The card has no last
         # line until the server has answered, the email has no title, a writing that did not finish in time is not
         # written twice, "We lost touch with Dela AI", and one pop-up for each SOP. Wave 97 and the migration numbers
         # 0761 to 0764 are left free for other chats
         "98": ROOT / "supabase" / "migrations" / "0767_help_gen_fix1.sql",
         # Wave 99: the new Community (step 144, switch community_hub)
         "99": ROOT / "supabase" / "migrations" / "0771_help_community_hub.sql",
         # Wave 100: the Community guide revised for labels, images, replies to a reply, pinned and closed (step 145)
         "100": ROOT / "supabase" / "migrations" / "0773_help_community_manage.sql",
         # Wave 101: Resources and the Marketplace in Community (step 146, switch community_market)
         "101": ROOT / "supabase" / "migrations" / "0789_help_community_market.sql",
         # Wave 102: the Member Vault in Community (step 147, switch community_vault)
         "102": ROOT / "supabase" / "migrations" / "0799_help_community_vault.sql",
         # Step 148 (release 3b): My Programs and program tools
         "103": ROOT / "supabase" / "migrations" / "0809_help_community_programs.sql",
         # Wave 110: "Get a profile audit from Dela AI" (step 149, switch profile_audit). Waves 100 to 109 and the
         # migration numbers 0772 to 0819 are left free for other chats (one holds waves up to 103 and numbers up to
         # 0809); 0820 is this step's own feature migration
         "110": ROOT / "supabase" / "migrations" / "0821_help_profile_audit.sql",
         # Wave 111: "Courses & Products" in Community's Learning menu (step 150, switch community_products); 0830 is
         # the step's feature migration
         "111": ROOT / "supabase" / "migrations" / "0831_help_community_products.sql",
         # Wave 112 adds no article (step 149 fix 1, after the live check of 2026-12-24): the same guide with "Part
         # missing" on a row, the waiting line, one "High priority" mark in a row, proposals shown as the profile shows
         # them, the Education line after the next run and what "Write it" uses
         "112": ROOT / "supabase" / "migrations" / "0832_help_profile_audit_fix1.sql",
         # Wave 113: the freelancer profile as an attorney sees it, new design (step 152, switch talent_profile_v2);
         # 0840 is the step's feature migration. (Written as wave 112; the profile audit's fix 1 released first.)
         "113": ROOT / "supabase" / "migrations" / "0841_help_talent_profile_v2.sql",
         # Wave 114 adds no article (step 150b): "Courses & Products" with a product opening inside Dela AI ("View
         # details", "Back to Courses & Products", "Open on the Lawfecta website"). 0850 is the step's feature
         # migration; 0842 is the fix that reads products from the website's groups list
         "114": ROOT / "supabase" / "migrations" / "0851_help_product_inline.sql",
         # Wave 115 adds no article (Stacey 2026-12-25: "Events should be its own tab not under learning"): the guide
         # "Marketplace and Resources" says Events is a link of its own in Community's row
         "115": ROOT / "supabase" / "migrations" / "0853_help_community_events_tab.sql",
         # Wave 120 adds no article (step 153, Stacey 2026-12-24): a freelancer on Free is hired without a subscription
         # and pays the Free plan's platform fee. "Start free, subscribe when hired" becomes "Get hired on the Free
         # plan", and seven guides that named the old rule follow. 0880 is the
         # feature migration (renumbered from 0860 so it follows step 154's 0870 and 0871, which the site got first)
         "120": ROOT / "supabase" / "migrations" / "0881_help_free_fee.sql",
         # Wave 125: the link to the state bar profile (step 154, switch license_bar_link); 0870 is the feature migration
         "125": ROOT / "supabase" / "migrations" / "0871_help_license_bar_link.sql",
         # Wave 126 adds no article (step 153 follow-up, AI review 162): "Get hired on the Free plan" names the button
         # "Update my fee to ..." with the paid plans' fee read from settings, where the number was typed in
         "126": ROOT / "supabase" / "migrations" / "0890_help_free_fee_pct.sql",
         # Wave 127: the "Articles" tab of Community lists the Lawfecta blog (step 155, switch community_blog); 0910 is
         # the feature migration. The guide "community-hub" keeps its text for members who have the switch off
         "127": ROOT / "supabase" / "migrations" / "0911_help_community_blog.sql"}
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
        revs = revs_of(a)
        if revs and (any(r not in SEEDS or not r.isdigit() for r in revs) or not a.get("wave", "").isdigit()
                     or [int(r) for r in revs] != sorted({int(r) for r in revs}) or int(revs[0]) <= int(a["wave"])):
            errors.append(f"{where}: revised must be waves in {sorted(SEEDS)} after the article's own wave, oldest first")
        elif revs and a.get("wave") in SEEDS and frozen(a["wave"], s) is None:
            errors.append(f"{where}: revised, but {SEEDS[a['wave']].relative_to(ROOT)} has no seeded text for {s}")
        elif any(frozen_revision(r, s) is None for r in revs[:-1]):
            errors.append(f"{where}: revised lists an earlier wave whose seed has no update for {s}")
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
    # Step 126f: a picture a person supplied (GIVEN in tools/help_shots.mjs) must be in docs/images/help, and the
    # script must never take it again (Stacey 2026-12-21: only her own picture on the swimlane chart article)
    given = re.search(r"export const GIVEN = \[(.*?)\];", shots_src, re.S)
    if not given:
        # AI review 132 (tests 4): a missing or renamed list must fail, never pass with no picture to protect
        errors.append("tools/help_shots.mjs: the list GIVEN of supplied pictures is missing (export const GIVEN = [...];)")
    for g in re.findall(r'"([a-z0-9-]+/[0-9]+)"', given.group(1) if given else ""):
        if not (ROOT / "docs" / "images" / "help" / (g + ".png")).is_file():
            errors.append(f"tools/help_shots.mjs: the supplied picture {g}.png is not in docs/images/help")
        if re.search(r'id: "' + re.escape(g) + '"', shots_src):
            errors.append(f"tools/help_shots.mjs: {g} is a supplied picture (GIVEN); SHOTS must not take it again")
    return errors


def q(v):
    return "'" + str(v).replace("'", "''") + "'"


HEAD = "insert into help_articles (slug, audience, kind, plans, switch_key, screen, title, summary, body, status, sort) values ("
TAIL = ") on conflict (slug) do nothing;"


def frozen(wave, slug):
    """The insert an already-released seed made for this article, exactly as it is in that seed file (None if absent)."""
    path = SEEDS.get(wave)
    if not path or not path.exists():
        return None
    text = path.read_text(encoding="utf-8")
    start = text.find(HEAD + q(slug) + ", ")
    if start < 0:
        return None
    end = text.find(TAIL, start)
    return None if end < 0 else text[start:end + len(TAIL)]


def revs_of(a):
    """The waves that revised this article, oldest first ("revised: 9, 12")."""
    return [r.strip() for r in a.get("revised", "").split(",") if r.strip()]


REV_HEAD = "-- {}: new text from docs/help/articles, only where the article still has the text it was seeded with"
REV_TAIL = "and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;\n"


def frozen_revision(wave, slug):
    """The update an already-released seed made to this article, exactly as it is in that seed file (None if absent)."""
    path = SEEDS.get(wave)
    if not path or not path.exists():
        return None
    text = path.read_text(encoding="utf-8")
    start = text.find(REV_HEAD.format(slug) + "\n")
    if start < 0:
        return None
    end = text.find(REV_TAIL, start)
    return None if end < 0 else text[start:end + len(REV_TAIL)]


def unquote(text, at):
    """The SQL string that starts at text[at] (a single quote): its value and the place just after it."""
    out, i = [], at + 1
    while True:
        j = text.index("'", i)
        out.append(text[i:j])
        if text[j:j + 2] == "''":
            out.append("'")
            i = j + 2
        else:
            return "".join(out), j + 1


def revised_text(block):
    """Title, summary and body that a released update wrote."""
    vals = []
    at = 0
    for name in ("set title = ", ", summary = ", ", body = "):
        at = block.index(name, at) + len(name)
        v, at = unquote(block, at)
        vals.append(v)
    return vals


# Texts read from the site, by wave and guide: the md5 of the body the site held when the wave was written, for a guide
# whose text on the site is not one the seeds can name (an earlier wave was held back and never applied there, or a
# migration outside the seeds changed the text in place). Each was read with a read-only select and had never been
# changed by the Team (updated_by empty). Without it the wave would skip the guide on the site and say nothing.
# Wave 88, read 2026-12-21: wave 70 (0545, the tabs text) was never applied on the site (AI review 142, tests 1).
SITE_BODIES = {"88": {"ask-dela": "fa32f43be0b591d66f765eb320735d39", "become-match-ready": "7d087cdd24655157920f29a4d5673496",
                      "claim-your-listing": "8cee167589a417bf45073a54663ec188", "contact-details-rule": "8464e24a3911fb1def182ea9061b14df",
                      "dela-helpers-for-freelancers": "7dc32a03a63debbd4cca863265c32a3b", "meetings-and-calls": "2e392600e7c5d4e6e892261ecc46db99",
                      "quick-start-freelancer": "308c62c93acb3b1fc3a3814dc3e3450d", "services-and-prices": "665ec72c5c531519c9e40c6ce2d032d5",
                      "your-live-profile": "715c012fdd96124ca73f52f0d09016d2"},
               # Wave 84, read 2026-12-22: the site's "editor-workspace" still holds its text of 2026-12-11, which no
               # seed names, so every wave since then skipped it without a word and 0722 would have too (step 142)
               "84": {"editor-workspace": "280aaa5cf71f1b380c146de98ef2fc26"}}


def revision(a, earlier=(), site=""):
    """The update a later wave makes to an article whose text changed after its own seed was applied. earlier: the
    released updates of earlier waves; the article may also still hold one of those texts. site: the md5 of the body
    read from the site (SITE_BODIES), accepted only while the Team has not changed the guide."""
    first = "(select v.snapshot->>'{}' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1)"
    return [f"-- {a['slug']}: new text from docs/help/articles, only where the article still has the text it was seeded with",
            "update help_articles a set title = " + q(a["title"]) + ", summary = " + q(a["summary"]) + ", body = " + q(a["body"])
            + ", version = a.version + 1, last_checked = current_date, updated_at = now()",
            "where a.slug = " + q(a["slug"]) + (" and ((" if earlier or site else " and ") + "a.title = " + first.format("title") + " and a.summary = " + first.format("summary")
            + " and a.body = " + first.format("body")
            + "".join(") or (a.title = " + q(t) + " and a.summary = " + q(su) + " and md5(a.body) = " + q(hashlib.md5(b.encode("utf-8")).hexdigest())
                      for t, su, b in (revised_text(e) for e in earlier))
            + (") or (a.updated_by is null and md5(a.body) = " + q(site) if site else "") + ("))" if earlier or site else "") + ";",
            "insert into help_article_versions (slug, version, snapshot, action)",
            "select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = " + q(a["slug"]) + " and a.body = " + q(a["body"]),
            "and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;", ""]


def sql(arts, wave, revised=()):
    out = [f"-- Step 99: Help Center articles, wave {wave}. GENERATED by tools/help_seed.py from docs/help/articles. Do not edit by hand.",
           "-- New articles only: an article the Team has already saved or changed in the admin Help tab is left alone.", ""]
    for a in sorted(arts, key=lambda x: x["slug"]):
        if a.get("revised"):
            out.append(frozen(wave, a["slug"]) or "")
            continue
        plans = [p.strip() for p in a.get("plans", "").split(",") if p.strip()]
        sw = a.get("switch") or ""
        out.append("insert into help_articles (slug, audience, kind, plans, switch_key, screen, title, summary, body, status, sort) values ("
                   + ", ".join([q(a["slug"]), q(a["audience"]), q(a.get("kind", "article")),
                                q("{" + ",".join(plans) + "}") + "::text[]",
                                q(sw) if sw else "null", q(a.get("screen", "")), q(a["title"]), q(a["summary"]), q(a["body"]),
                                "'published'", str(int(a.get("sort", "100") or 100))])
                   + ") on conflict (slug) do nothing;")
    out.append("")
    for a in sorted(revised, key=lambda x: x["slug"]):
        revs = revs_of(a)
        if wave != revs[-1]:
            out += (frozen_revision(wave, a["slug"]) or "").split("\n")
        else:
            out += revision(a, [frozen_revision(r, a["slug"]) or "" for r in revs[:-1]], SITE_BODIES.get(wave, {}).get(a["slug"], ""))
    out.append("insert into help_article_versions (slug, version, snapshot, action)")
    out.append("select a.slug, a.version, dela_help_row(a), 'created' from help_articles a")
    out.append("where not exists (select 1 from help_article_versions v where v.slug = a.slug) on conflict do nothing;")
    return "\n".join(out) + "\n"


def main(argv):
    arts, errors = load()
    errors += check(arts)
    texts = {w: sql([a for a in arts if a.get("wave") == w], w, [a for a in arts if w in revs_of(a)]) for w in SEEDS}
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
