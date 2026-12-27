#!/usr/bin/env python3
"""Measure the download package of a version, the one jsDelivr builds its copy from.

  python3 tools/package_size.py            prints the size of the package of HEAD and its biggest folders
  python3 tools/package_size.py <commit>   the same for another commit
  python3 tools/package_size.py --check    fails when the package of HEAD is over WARN_MB (GitHub Tests runs this)

jsDelivr answers 403 "Package size exceeded the configured limit of 50 MB" for a version whose package is too big
(seen 2026-12-22 at commit 4c639799, docs/briefs/jsdelivr-package-size.md). The package is GitHub's archive of the
commit: every file of the repository except the paths .gitattributes marks export-ignore. The check stops well
before the limit, so there is time to mark more paths before a release fails.
"""
import collections
import subprocess
import sys
import tarfile

LIMIT_MB = 50   # jsDelivr's limit for a GitHub repository
WARN_MB = 40    # GitHub Tests fails from here: about four weeks of growth before the limit (2 MB a week in December 2026)
MB = 1024 * 1024


def measure(commit="HEAD", cwd=None):
    """(bytes of all files in the package, bytes by top folder) for a commit, as git archive builds it."""
    proc = subprocess.Popen(["git", "archive", "--format=tar", commit], stdout=subprocess.PIPE, cwd=cwd)
    total, by_dir = 0, collections.Counter()
    with tarfile.open(fileobj=proc.stdout, mode="r|") as tar:
        for m in tar:
            if not m.isfile():
                continue
            total += m.size
            parts = m.name.split("/")
            by_dir["/".join(parts[:2]) if len(parts) > 2 else parts[0]] += m.size
    if proc.wait() != 0:
        raise SystemExit(f"git archive failed for {commit}")
    return total, by_dir


def verdict(total, warn_mb=WARN_MB, limit_mb=LIMIT_MB):
    """'' when there is room, otherwise the sentence GitHub Tests shows."""
    if total <= warn_mb * MB:
        return ""
    return (f"The download package is {total / MB:.1f} MB. jsDelivr refuses a version over {limit_mb} MB, and this check "
            f"stops at {warn_mb} MB. Mark more paths export-ignore in .gitattributes (paths no release reads through "
            "jsDelivr), or ask Stacey before removing files. See docs/briefs/jsdelivr-package-size.md.")


def main(argv):
    check = "--check" in argv
    rest = [a for a in argv if a != "--check"]
    total, by_dir = measure(rest[0] if rest else "HEAD")
    print(f"Download package: {total / MB:.2f} MB (jsDelivr's limit {LIMIT_MB} MB, this check stops at {WARN_MB} MB)")
    for name, size in by_dir.most_common(8):
        print(f"  {size / MB:6.2f} MB  {name}")
    problem = verdict(total) if check else ""
    if problem:
        print(problem)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
