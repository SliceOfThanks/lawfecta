# Tests for tools/helpcrunch_export.py, the HelpCrunch copy of the Help Center.
# python3 -m unittest tests/helpcrunch_export_test.py
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
import helpcrunch_export  # noqa: E402


class HelpCrunchExportTest(unittest.TestCase):
    def test_no_held_guide_in_a_public_section(self):
        # A guide whose feature is not open to everyone (its switch is in HELD_SWITCHES) waits in add-later/ and
        # has no place in SECTIONS; the export stops when it has both. Step 126e: the swimlane guide had both since
        # step 126, so the export could not run.
        arts, errors = helpcrunch_export.load()
        self.assertEqual(errors, [])
        held = {a["slug"] for a in arts if a.get("switch") in helpcrunch_export.HELD_SWITCHES}
        placed = [s for _, _, _, slugs in helpcrunch_export.SECTIONS for s in slugs]
        self.assertEqual(sorted(held & set(placed)), [])
        # Step 134 (Stacey 2026-12-18, "Open both to everyone"): swimlane_editor and sop_one_document are open, so
        # their guides are no longer held and have their place in "Dela AI: Library and documents"
        placed = {g for _, _, _, slugs in helpcrunch_export.SECTIONS for g in slugs}
        for g in ("swimlane-chart", "sop-page-layout"):
            self.assertNotIn(g, held, g + " is open to everyone")
            self.assertIn(g, placed, g + " has its section")

    def test_pictures_are_linked_where_they_are_and_never_copied(self):
        # Stacey 2026-12-22: exports/helpcrunch/images held a second copy of every help picture (10 MB). A page now
        # shows and links each picture in docs/images/help, and the address pasted into HelpCrunch stays the public one.
        body = "1. Open the page.\n\n![The menu on the left](shot:what-is-dela/2.png)\n"
        content, pics = helpcrunch_export.to_html(body, {}, "what-is-dela", "https://pictures.example.invalid/help/")
        self.assertIn('src="../../../docs/images/help/what-is-dela/2.png"', content)
        self.assertIn('data-src="https://pictures.example.invalid/help/what-is-dela/2.png"', content)
        self.assertNotIn("../images/", content)
        self.assertTrue(pics[0][1].exists(), "the linked picture is in docs/images/help")
        root = helpcrunch_export.ROOT
        self.assertFalse((root / "exports" / "helpcrunch" / "images").exists(), "no copies of the pictures are kept")
        page = (root / "exports" / "helpcrunch" / "articles" / "01-what-is-dela.html").read_text(encoding="utf-8")
        self.assertNotIn("../images/", page)
        for rel in set(__import__("re").findall(r'(?:src|href)="(\.\./\.\./\.\./docs/images/help/[^"]+)"', page)):
            self.assertTrue((root / "exports" / "helpcrunch" / "articles" / rel).resolve().exists(), rel)

    def test_every_placed_guide_exists_once(self):
        arts, _ = helpcrunch_export.load()
        slugs = {a["slug"] for a in arts}
        placed = [s for _, _, _, slugs_ in helpcrunch_export.SECTIONS for s in slugs_]
        self.assertEqual([s for s in placed if s not in slugs], [])
        self.assertEqual(len(placed), len(set(placed)))


if __name__ == "__main__":
    unittest.main()
