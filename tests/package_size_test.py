# Tests for tools/package_size.py and .gitattributes: the download package of a version (the one jsDelivr builds
# its copy from) stays well under jsDelivr's 50 MB limit, and it still holds everything a release reads from it.
# python3 -m unittest tests/package_size_test.py
import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
import package_size  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def git(d, *args):
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args], cwd=d, check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def archive_names(commit, cwd):
    out = subprocess.run(["git", "archive", "--format=tar", commit], cwd=cwd, check=True, stdout=subprocess.PIPE).stdout
    names = subprocess.run(["tar", "-t"], input=out, check=True, stdout=subprocess.PIPE).stdout.decode()
    return set(names.split("\n"))


class PackageSizeTest(unittest.TestCase):
    def test_marked_paths_are_left_out_and_nothing_else(self):
        # A small repository with the same kind of rules: the marked folder is not counted, the rest is
        with tempfile.TemporaryDirectory() as d:
            git(d, "init", "-q")
            os.makedirs(os.path.join(d, "exports"))
            os.makedirs(os.path.join(d, "app"))
            with open(os.path.join(d, "exports", "big.bin"), "wb") as fh:
                fh.write(b"x" * 5000)
            with open(os.path.join(d, "app", "page.js"), "wb") as fh:
                fh.write(b"y" * 300)
            git(d, "add", "-A")
            git(d, "commit", "-q", "-m", "all files")
            total, _ = package_size.measure("HEAD", cwd=d)
            self.assertEqual(total, 5300)
            with open(os.path.join(d, ".gitattributes"), "w") as fh:
                fh.write("/exports export-ignore\n")
            git(d, "add", "-A")
            git(d, "commit", "-q", "-m", "mark exports")
            total, by_dir = package_size.measure("HEAD", cwd=d)
            self.assertEqual(total, 300 + len("/exports export-ignore\n"))
            self.assertNotIn("exports", by_dir)

    def test_the_check_stops_before_the_limit(self):
        self.assertEqual(package_size.verdict(39 * package_size.MB), "")
        self.assertIn("jsDelivr", package_size.verdict(41 * package_size.MB))
        self.assertLess(package_size.WARN_MB, package_size.LIMIT_MB)

    def test_this_repository_has_room(self):
        # Fails before the fix of 2026-12-22: the package of commit 4c639799 was 50.19 MB and jsDelivr refused it
        total, _ = package_size.measure("HEAD", cwd=ROOT)
        self.assertEqual(package_size.verdict(total), "", f"{total / package_size.MB:.1f} MB")

    def test_the_package_still_holds_what_a_release_reads(self):
        # The pages' code, the server function, the migrations and the help pictures are read at a version's address
        # (jsDelivr, when Dela AI's own copy is not in use): none of them may be marked export-ignore
        names = archive_names("HEAD", ROOT)
        for needed in ("shared/dela-core.js", "app/dela-app.js", "admin/dela-admin.js", "brand/lawfecta-mark-192.png",
                       "supabase/functions/api/index.ts", "supabase/functions/api/app.ts",
                       "supabase/functions/api/lib/files/storage.ts", "supabase/functions/api/lib/code/store.ts",
                       "docs/images/help/what-is-dela/1.png"):
            self.assertTrue(needed in names, needed + " is missing from the package")
        self.assertTrue(any(n.startswith("supabase/migrations/") and n.endswith(".sql") for n in names))
        # and what no release reads is out
        for left_out in ("exports/helpcrunch/index.html", "docs/PLAN.md", "tests/rules_test.py"):
            self.assertFalse(left_out in names, left_out + " is in the package")


if __name__ == "__main__":
    unittest.main()
