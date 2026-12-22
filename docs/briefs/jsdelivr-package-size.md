# Feature brief: the download package of a version stays under jsDelivr's 50 MB limit

Step: tooling (nothing released to the site)   Spec references: docs/briefs/step-94-code-store.md
Status: built on claude/affectionate-darwin-izo6t7, 2026-12-22. Nothing was deleted. Removing files waits for Stacey's words.

## Who
The Claude chats that release. Members see nothing: their pages load from Dela AI's own copy (Supabase storage, bucket dela-code), which is filled from GitHub directly and has no size limit of this kind.

## What
On 2026-12-22 the release of commit 4c639799 could not deploy the server function: jsDelivr answered 403 "Package size exceeded the configured limit of 50 MB" for its files. The function was deployed from raw.githubusercontent.com instead.

What jsDelivr counts, found by trial on 2026-12-22:
- jsDelivr builds a "package" for each commit from GitHub's archive of that commit (the same file as "Download ZIP"). The size is the sum of the files in that archive. The archive of 4c639799 holds 50.19 MB.
- GitHub's archive leaves out every path that .gitattributes marks `export-ignore`. Proof: commit 2feefc8e has the marks; its file list on jsDelivr (cdn.jsdelivr.net/gh/SliceOfThanks/lawfecta@2feefc8e.../) shows no exports/ and no tests/ folder and answers 200, while the same request for 8c3f4f23 (50.25 MB, no marks) answers 403 with the size message.
- Over the limit, jsDelivr is unreliable and not always closed: single files are often still served (a quick path that skips the package), others get 403 or 429 "Too many requests". This is why some earlier releases near the limit went through.
- Dela AI's own copy (dela_code_pull) reads GitHub's file list and each file through GitHub's API, checks each fingerprint, and never uses the archive or jsDelivr. The marks change nothing there.

## Where
- .gitattributes (new): leaves out exports/, tests/, supabase/tests, docs/ except docs/images, and test files (*_test.ts, *-test.js). Every file stays in the repository.
- tools/package_size.py (new): measures the package. `--check` fails from 40 MB.
- tests/package_size_test.py (new) and .github/workflows/tests.yml ("Project rules" step).

## When
From the first release that contains commit 2feefc8e. A chat gets it by merging the branch claude/affectionate-darwin-izo6t7 (it is the live code 4c639799, the release records of step 130g, and this change).

## Why
The package was 50.25 MB and grows about 3.5 MB a week (43.1 MB on 2026-12-08). With the marks it is 21.8 MB and grows about 2 MB a week (18.0 MB on 2026-12-08), because documents, check files, tests and the HelpCrunch copy no longer count. That is about 14 weeks to the limit and about 9 weeks to the 40 MB check, which fails in GitHub Tests long before a release can fail.

## How it could go wrong
- A file a release reads through jsDelivr gets marked by mistake: the test names the files that must be in the package (the pages' code, the logo, the server function and its lib, a migration, a help picture).
- Someone sets code.source back to "jsdelivr": pages and help pictures are still in the package, so that way back still works.
- A marked file is asked for at jsDelivr: it is still served in most cases (the quick path), but nothing may rely on it. Nothing does: the release steps read only supabase/migrations, supabase/functions/api, app/, admin/ and shared/.
- The package grows past 40 MB again: GitHub Tests fails with the sentence that says what to do.
- jsDelivr changes how it counts: the server function can always be deployed from raw.githubusercontent.com for the same commit (proven on 2026-12-22, api 262), and a migration can be read from Dela AI's own copy.

## Help article
None. Members see nothing.

## Settings and switches it uses
None. The two numbers (50 MB, jsDelivr's limit; 40 MB, where the check stops) are tool constants in tools/package_size.py, not business numbers.

## Questions to make it better
Answered by Claude (acceleration mode), for Stacey to overrule:
1. Remove files or only leave them out of the package? Only leave them out. It solves the problem with nothing deleted and can be undone by deleting one file.
2. Which paths? Everything no release reads through jsDelivr: exports/, tests/, supabase/tests, docs/ except docs/images, test files. Leaving out only exports/ gives 39.7 MB, which is three weeks of room.
3. Which address for the server function's two imports? jsDelivr again, from the first commit that has the marks. If jsDelivr answers 403 or 429, use raw.githubusercontent.com for the same commit. Both give the same files.

Open, Stacey's decision (not needed for the limit any more; they only make the repository itself smaller):
- Stop keeping exports/helpcrunch/images in the repository (10 MB, exact copies of docs/images/help made by tools/helpcrunch_export.py). The import guide tells her to upload pictures from that folder, so the tool would have to link the pictures on GitHub under docs/images/help instead, and three hand-off documents that link into the folder would be corrected.
- Compress the 40 help pictures (10.7 MB, about 4 MB at 256 colours, same names). Members would see slightly flatter colours; each picture would need a look.
- Move old check files and reviews out (docs/tests 2.4 MB, docs/reviews 1.4 MB). Older hand-offs and STATUS entries link to them.
