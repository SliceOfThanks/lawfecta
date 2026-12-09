# Feature brief: monthly document export limits for attorney plans

Step: 105   Spec references: C-28 (exports), step 9b usage limits
Status: approved to build (Stacey 2026-12-01: "Prove the plan, confirm that you are working on it")

## Who
Attorneys on every attorney plan, and the people in their firm who can export from the Library. Freelancer and
agency libraries are not part of this step: they keep the shared "exports" allowance as it is.

## What
Each attorney plan allows a number of document exports a month: Free 3, Plus 15, Pro 30, Business unlimited.
One export is one document in a month. Downloading the same document again that month, in any format (Word, PDF,
Markdown, Web page, Step checklist), approved version or draft, uses nothing more. At the limit, a "Limit reached"
pop-up says how many were exported, the reset date, that already exported documents still download, and offers
"Upgrade".

## Where
- The Library, on a document: the "Export the approved version:" row and the "Export:" row under the quality check.
- The connector tool export_playbook (same server function, counted the same way).
- The Subscription page shows "Document exports per month" with the count, while counting is on.
- Admin area, Plans: the four attorney plans have the new line "Document exports per month", which Stacey can change
  there without a release.

## When
The count starts on the 1st of each month (the same month boundary as the other monthly allowances) and does not
carry over.

## Why
Exports take Lawfecta's work out of the platform. A small free allowance lets a firm try it; paid plans give more,
and Business none. It is a clear reason to upgrade.

## How it could go wrong
- Two clicks or two formats at once: the allowance key is the person (the firm on Business), the document and the
  month, so repeats are counted once, even at the same moment.
- A re-download at the limit: allowed, because the repeat is found before the limit is checked.
- Downgrade mid-month: the lower number applies for the rest of the month; nothing downloaded is taken back.
- A plan without the new line (a plan version made before this step, or a new plan made by hand without it): the
  export is refused as "not in plan". The migration adds the line to the four current attorney plan versions.
- Custom plans only set the fee, so the standard plan underneath sets the limit.
- Exports made before this release do not count: the new key starts fresh.

## Help article
"Export a document" (docs/help/articles/attorney/export-a-document.md) gains the limits, the once-a-month rule and
what the pop-up means. It is an existing article, so on the site it is changed in the admin Help tab (the seed only
adds new articles).

## Settings and switches it uses
- config/decisions.json: att.exports (Free 3, Plus 15, Pro 30, Business null). The freelancer row "exports" is unchanged.
- Setting exports.own_library_counts: counting happens only while it is true. Turned on for the test site with this
  release; Stacey decides when it is on for members.

## Questions to make it better (Stacey's answers 2026-12-01)
1. The paid plan prices of $15 and $30: prices or exports? Answer: exports. Prices stay $19, $49, $99.
2. The numbers per plan? Answer: Free 3, Plus 15, Pro 30, Business unlimited (Pro 30 confirmed over 50).
3. What counts as one export? Answer: one document a month; a second download of it that month is free.
4. Build size? Answer: a one-hour build. The "2 of 3 exports left this month" line under the buttons is left for later.

## Success looks like
- Free attorney: three documents export; a fourth opens "Limit reached" with the reset date and "Upgrade";
  re-downloading one of the three in another format works.
- Business never stops. With the setting off nobody is limited. Freelancer numbers are unchanged.
- Tests: supabase/functions/api/export_limits_test.ts.
