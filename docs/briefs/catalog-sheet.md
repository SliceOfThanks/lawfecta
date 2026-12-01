# Feature brief: the Tech catalog follows a Google Sheet

Step: 4 (Tech catalog), follow-up of step 96b   Plan: /root/.claude/plans/what-csv-you-didnt-majestic-lamport.md (approved by Stacey 2026-12-01)
Status: questions answered (acceleration mode, Stacey 2026-11-19), built and tested, not released

## Who
- The Lawfecta Team (owner and support) keeps the Tech catalog in a Google Sheet they can all open and edit.
- Only the owner saves the sheet link and the Apps Script address. Support reads the sheet now, confirms or cancels a read that waits, and downloads the catalog. Reviewers see the card.
- Attorneys are not shown anything new. The tools they add on "What does your firm run on?" or in Profile, card "Your firm's tools", become suggestions for the Team (only a count of firms, never who).

## What
- The 33 tools live in the sheet "Lawfecta Tech Catalog (DELA)" (tab "Tools", same 31 columns as data/tech-catalog/catalog-2026-11-05.csv; tab "Lists" for the dropdowns; tab "Suggested by members").
- DELA reads the Tools tab, published to the web as CSV, every catalog.sheet_sync_minutes (60) and at once on "Read the sheet now". Done for Stacey: change a tool's lawfecta_partner to Yes in the sheet, click "Read the sheet now", see "Yes" under Partner.
- "Download the current catalog" gives the CSV of what DELA uses now. Uploading it again (or putting it in the sheet) changes nothing.
- The card "Upload a new catalog" stays as a backup.

## Where
- Admin area (https://www.hirelegalhelp.com/dela-admin?tab=catalog), Tech catalog page:
  - card "Google Sheet" near the top: the line with the last read ("Read 10:14 AM: 33 tools, no change"), "Read the sheet now", "Download the current catalog", the box "Google Sheet link (published as CSV)" with "Save", the box "Apps Script web address" with "Save". A read that waits shows "Confirm and replace the catalog" and "Cancel". Problems are listed in a table (Row, Column, What to fix).
  - card "Suggested by members" below "Tools in the catalog now": Tool, Website, Firms using it, First seen, Looks like, and "Copy as a row".
- One notice (in the admin area and by email) to the owner and support when a read fails (once per distinct problem) or waits.
- The sheet's tab "Suggested by members", written by the Apps Script docs/tools/catalog-sheet-apps-script.gs.

## When
- The worker queues one read per period of catalog.sheet_sync_minutes while a sheet link or a script address is saved (dela_maybe_queue_catalog_sheet, job catalog_sheet_sync). The same job sends new or changed suggestions.
- Saving a sheet link reads it at once.
- Emptying the link (Save with an empty box) stops the reads.

## Why
- Today the only way to change one label is to upload the whole CSV again, and Stacey has no copy at hand. A shared sheet lets the Team edit one cell, with Google's own history, and the website follows within the hour.
- Members' own tools show the Team what to add next, without anyone copying from member profiles.

## How it works (and why it is safe)
- One import path: every read goes through readCatalog (the same columns and Yes/No, status, learning curve, date and firm size rules as an upload) and dela_catalog_preview / dela_catalog_confirm. Each change is a new catalog version with the file name "Google Sheet", in the name of the person who saved the link, plus the audit lines catalog_replaced and catalog_sheet_read. An unchanged sheet makes no version.
- A sheet with any problem changes nothing. The card names the first row and column ("Not read: row 5, column lawfecta_partner: Use Yes or No.") and lists the rest.
- A read that removes more than catalog.sheet_max_removals (3) tools waits. "Confirm and replace the catalog" uses it; "Cancel" keeps the catalog until the sheet changes again.
- A category nobody used before is accepted and named ("New category: E-filing").
- Multi-value columns filled by a multi-select dropdown (firm_sizes, support, data_location, platforms, practice_areas, roles) accept "A, B" (Google Sheets) as well as "A; B". The other list columns are free text and split on semicolons only, so "8,000 plus app connections" stays whole. Stored as before.
- The fetch is lib/tools/fetch.ts safeGet: https only, no private addresses, each redirect checked again, and for this read only docs.google.com and the googleusercontent.com host Google redirects to; CSV only; at most catalog.sheet_max_kb (1024 KB) and catalog.sheet_fetch_seconds (20). An unreachable link changes nothing and the card says why.
- Only a docs.google.com/spreadsheets link published as CSV (output=csv, or export?format=csv) is saved. The edit link is refused with what to do instead. The link is a setting, not a secret: the catalog is public product information.
- Suggestions: firm_tools rows (active) whose name (letters and digits) or website host is not a catalog tool's. Kept in catalog_suggestions with name, website, help link (a confirmed help address, or one DELA found), firms count, first and last seen, and "Looks like" (one name starts with the other, the name is a catalog tool's vendor, or the website is on the same domain). No member, person or firm id.
- Sent to the Apps Script as {"payload": "<JSON>", "signature": "<HMAC-SHA256 hex>"} with CATALOG_SHEET_SECRET (Apps Script cannot read request headers, so the signature is in the body). The payload holds the time; the script refuses anything older than 10 minutes or with a wrong signature. Without the script address or the secret nothing is sent and the card says "Suggestions are not sent to the sheet: ..." The script only writes columns A to H of "Suggested by members" and never touches Tools, Lists or the Decision column.
- "Copy as a row" copies a tab separated row in the catalog's column order (tool_id from the name, name, website, status active, lawfecta_partner No, last_reviewed today); a value that would start a formula is written as text.

## How it could go wrong
- A deleted row or a bad sort: waits for confirmation (more than 3 removals) or the version history has the old catalog (upload the earlier CSV, or download it before).
- Someone types "Maybe": nothing changes, one notice, the row is named.
- Google down or the tab unpublished: nothing changes, one notice per distinct reason, the next read tries again.
- A link redirected anywhere other than Google: refused ("host_not_allowed").
- A manual upload while the sheet is linked: the next change in the sheet replaces it. The upload card and the Team help say so.
- A tool paused with "Pause" is active again after the next change from the sheet unless its status in the sheet is paused (the same rule as an upload). The Team help says so.
- Two reads at once (the job and "Read the sheet now"): the state row is locked; the preview is idempotent on the file's hash, so the same sheet is one version.
- The person who saved the link leaves the Team: the read stops with "the person who saved the link is no longer on the Lawfecta Team. Save the link again."
- A member types a formula as a tool name: written as text in the sheet and in "Copy as a row".
- A leaked script address: without the secret nobody can write to the sheet; it only ever writes the suggestions tab.
- Wrong tab published (Lists instead of Tools): the header check refuses it ("These columns are missing").

## Help article
Team help only (admin area "How this page works" for the Tech catalog page, and the "?" tips catalog_sheet and catalog_suggest). Members see no change, so no member Help Center article (member help belongs to the Help Center chat).

## Settings and switches it uses
New settings (config/decisions.json, section "Tech catalog"): catalog.sheet_csv_url (empty = off), catalog.sheet_sync_minutes (60), catalog.sheet_max_removals (3), catalog.sheet_script_url (empty = off), catalog.sheet_max_kb (1024), catalog.sheet_fetch_seconds (20), catalog.suggest_batch (50). Also uses catalog.max_rows and tools.max_redirects. The secret CATALOG_SHEET_SECRET (Supabase Edge Function secret, never in code). No new switch: an empty link is off. The switch tech_catalog still decides whether members get recommendations.

## Questions to make it better (acceleration mode: Claude's answers, Stacey may ask for a change)
1. Who may save the sheet link? Answer: the owner only; support may read now, confirm and cancel.
2. How many removals before a read waits? Answer: more than 3 (catalog.sheet_max_removals).
3. Should every hourly read write an audit line? Answer: no. Only a read that changes something, waits, or fails for a new reason; the last read time is on the card.
4. Should the notice go by email too? Answer: yes, once per distinct problem or waiting read, to the owner and support.
5. Should the sheet override a manual upload? Answer: yes, while a link is saved the sheet is the source; the upload card says so.
6. Should "Download the current catalog" keep pauses made with "Pause"? Answer: no, it writes the status as read, so reading it back changes nothing.
7. Which multi-value columns accept commas? Answer: the six that the sheet fills from a multi-select dropdown; free text lists keep semicolons only.
8. Suggestion matching: exact name (letters and digits) or website host means "in the catalog"; a near match is "Looks like: X" and stays a suggestion for the Team to decide.
9. Should a member's name or firm go to the sheet? Answer: never, only the number of firms.
10. The Decision column on "Suggested by members" (Stacey's plan, point 7): not read by DELA in this release. The Team copies an accepted row to Tools (the next read adds it) and sets Decision for its own tracking; a "No" there hides nothing in DELA yet. Simple to add later if wanted.
11. Should the gid of the Tools tab be checked? Answer: no fixed number in code; a wrong tab fails the header check and changes nothing.

## Stacey's one-time steps
1. Publish the Tools tab. Open the sheet https://docs.google.com/spreadsheets/d/1FUXctOkFaa5lbRpgzBYoHiqnr9NP0Pt4aMSpR9g4JKg/edit . Click File (top left), then Share, then "Publish to the web". In the first box choose "Tools" (not "Entire document"); in the second box choose "Comma-separated values (.csv)". Click "Publish", then OK. Copy the link it shows (it starts https://docs.google.com/spreadsheets/d/e/ and ends output=csv).
2. Save it in DELA. Open https://www.hirelegalhelp.com/dela-admin?tab=catalog . Near the top, card "Google Sheet", paste the link in the box "Google Sheet link (published as CSV)" and click "Save" beside it. The line above the buttons then says "Read ...: 33 tools, no change" (or "first catalog").
3. (For suggestions on the sheet; skip it and they are only listed on the page.) In the sheet, click Extensions (top menu), then "Apps Script". Delete what is in the editor, paste the whole file https://github.com/SliceOfThanks/lawfecta/blob/claude/catalog-sheet/docs/tools/catalog-sheet-apps-script.gs and click the save icon. In the menu next to "Run" choose "setup", click "Run", and allow access with your Google account when asked. Open "Execution log" at the bottom: copy the long value after "CATALOG_SHEET_SECRET = ".
4. Add the secret in Supabase. Open supabase.com, project "Lawfecta AI" (the test site's project), left menu "Edge Functions", then "Secrets". Click "Add new secret": name CATALOG_SHEET_SECRET, value the one you copied. Save.
5. Deploy the script. Back in Apps Script click "Deploy" (top right), then "New deployment". Click the gear next to "Select type" and choose "Web app". "Execute as": Me. "Who has access": Anyone. Click "Deploy" and copy the "Web app" address (it ends in /exec).
6. Save it in DELA: https://www.hirelegalhelp.com/dela-admin?tab=catalog , card "Google Sheet", box "Apps Script web address", paste, "Save". Within the hour the card "Suggested by members" says "Suggestions sent to the sheet".

## Success looks like
- Owner (one login): save the published link, see "Read ...: 33 tools"; change Clio Manage's lawfecta_partner to Yes in the sheet, "Read the sheet now", see "1 changed (Clio Manage: lawfecta_partner Yes)" and "Yes" under Partner; type "Maybe" in a partner cell, see "Not read: row N, column lawfecta_partner: Use Yes or No." and nothing changed; put it back; "Download the current catalog" and open the file (31 columns, 33 tools); "Suggested by members" lists a tool the test attorney added, without the attorney's name; "Copy as a row".
- Check the results (sheet): the tab "Suggested by members" has the suggestion within the hour once the script is deployed.
