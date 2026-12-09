# Feature brief: "exports left" line under the export buttons

Step: 105b   Spec references: step 105 (docs/briefs/step-105-export-limits.md)
Status: approved to build (Stacey 2026-12-01: "build the exports left line")

## Who
Attorneys on Free, Plus and Pro, and their team in the Library. Agency libraries (freelancer side) see the same line
for their own allowance. Business (no limit) sees no line.

## What
Under each row of export buttons on a document, one line says how many document exports are left this month, for
example "2 of 3 document exports left this month. Downloading a document again this month is free." At 0 it says
"No document exports left this month. They reset on Jan 1, 2027. Documents you already exported this month still
download." The line updates after each export and after the "Limit reached" box.

## Where
The Library, on a document: under "Export the approved version:" and under "Export:" in the quality check card.

## When
Only while counting is on (setting exports.own_library_counts). With counting off, or on an unlimited plan, no line.

## Why
Members see the limit before they hit it, which avoids a surprise and makes the upgrade reason clear.

## How it could go wrong
- A stale number after an export: the page reads the member's allowances again after every export.
- A firm sharing one count (Business has no limit, so no line; other shared cases say "for your firm").
- Counting switched off later: the line disappears, because the allowance says whether it is counted.

## Help article
"Export a document" already describes the limit; one sentence added about the line.

## Settings and switches it uses
exports.own_library_counts; the plan limits att.exports and exports. No new setting.

## Questions to make it better (answered by Claude, acceleration mode)
1. Show the line on Business? No: there is no limit to show.
2. Show the reset date before 0? No: only at 0, to keep the line short.
3. Server change? No: the allowance already carries the remaining count; a small database change adds whether it is
   counted (migration 0225), so the server function stays as it is.

## Success looks like
Free attorney: "3 of 3 ... left" before, "2 of 3" after one export, unchanged after a re-download, the 0 wording at the
limit; no line on Business or with counting off. Test: tests/pw/export-limits-test.js.
