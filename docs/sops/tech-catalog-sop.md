# SOP: Keeping the Lawfecta Tech Catalog up to date

Version 1, December 2026. Owner: Stacey (Lawfecta). Reviewed by: (name, date)

## 1. What this is about, in two minutes

**Lawfecta** is a website where small law firms find help with their office work. Attorneys post work ("gigs") and hire freelance paralegals, legal assistants and small support agencies to do it.

**DELA** is the part of Lawfecta where that happens. DELA also helps each law firm write down how its office work is done, step by step, so someone else can do it. To write good steps, DELA needs to know which software the firm uses (for example "Clio" for client files, or "DocuSign" for signatures).

**The Tech Catalog** is Lawfecta's list of legal software that DELA knows about: 33 products today, such as Clio, MyCase, DocuSign and QuickBooks. For each product it holds a short description, what kind of software it is (its "category"), who it suits, its price model and a few other facts. DELA uses this list to:
- show firms a list of tools to pick from when they set up ("What does your firm run on?"),
- suggest software that fits a firm,
- write steps that name the firm's real tools.

**The Google Sheet** called "Lawfecta Tech Catalog (DELA)" is where the Lawfecta Team keeps that list. Whatever is in the sheet's first tab, "Tools", is what the website uses. The website reads the sheet by itself every hour.

## 2. When to use this SOP

Use it when you need to:
- add a new software product to the catalog,
- change a fact about a product (its description, price model, website, category),
- mark a product as a Lawfecta partner, or remove that label,
- stop recommending a product for a while (pause it),
- add a new category or another new choice to a dropdown,
- review the software that members added themselves ("Suggested by members").

Do not use it for anything about a member's own account. Members' own tool choices are kept by DELA, not in this sheet.

## 3. Where things are

| What | Where |
|---|---|
| The sheet | Google Drive, "Lawfecta Tech Catalog (DELA)": https://docs.google.com/spreadsheets/d/1FUXctOkFaa5lbRpgzBYoHiqnr9NP0Pt4aMSpR9g4JKg/edit |
| The admin page | https://www.lawfecta.co/dela-admin?tab=catalog (Lawfecta Team login needed) |

The sheet has three tabs at the bottom:
- **Tools**: one row per product. This is the catalog itself.
- **Lists**: the choices that appear in the dropdowns of the Tools tab (for example every category).
- **Suggested by members**: products that law firms added themselves because they were not in the catalog. DELA fills this tab. Nothing here is on the website until the Team adds it to Tools.

![The Tools tab: one row per product, with dropdowns in the category, Yes/No and status columns](images/sheet-tools.png)

![The Lists tab: each column is the list of choices for one dropdown](images/sheet-lists.png)

## 4. The columns of the Tools tab

Each row is one product. The letter is the column's letter at the top of the sheet; the name is the heading in row 1. Before you change a cell, check the heading above it: several Yes/No columns look alike (free_plan in S, client_portal in Z, lawfecta_partner in AC). Columns with a dropdown only accept a choice from the list.

| Col | Heading | What to put | Dropdown? |
|---|---|---|---|
| A | tool_id | A short unique code, lowercase with dashes, for example clio-manage. Never change it once a product is live. | No |
| B | name | The product's name as the company writes it | No |
| C | vendor | The company that makes it | No |
| D | website | The product's web address, starting with https:// | No |
| E | category | What kind of software it is | Yes (from Lists) |
| F | subcategories | A few words, separated by semicolons | No |
| G | description | One or two plain sentences | No |
| H, I | best_for, not_good_for | Who it suits, and who it does not | No |
| J, K, L | practice_areas, firm_sizes, roles | One or more values, separated by a semicolon and a space, for example "Solo; 2-10". Use the words on the Lists tab. | No (see Lists) |
| M, N, O | key_features, ai_features, integrations | Short lists, separated by semicolons | No |
| P | platforms | For example "Web; iOS; Android" | No (see Lists) |
| Q | pricing_model | How it is priced | Yes (from Lists) |
| R | starting_price_usd_month | A number only, for example 39. Leave empty if unknown. | No |
| S | free_plan | Yes if the product has a free plan, else No | Yes |
| T | free_trial_days | A number, or empty | No |
| U | setup_time | How long it takes to start | Yes (from Lists) |
| V | learning_curve | Low, Medium or High | Yes |
| W, X | support, data_location | Separated by semicolons | No (see Lists) |
| Y | security | Short list, separated by semicolons | No |
| Z | client_portal | Yes if clients get their own login, else No | Yes |
| AA | alternatives | Other products, separated by semicolons | No |
| AB | notes_for_ai | A note for DELA about when to suggest this product | No |
| AC | lawfecta_partner | Yes if the company is a Lawfecta partner, else No. This only shows a label; it never moves the product up in what DELA recommends. | Yes |
| AD | status | active (recommended) or paused (kept, but never recommended) | Yes |
| AE | last_reviewed | The date someone last checked this row, as year-month-day (2026-12-01). Double-click to pick a date. | Date |

## 5. How to do each task

### A. Change a fact about a product (for example make it a partner)
1. Open the sheet and the **Tools** tab.
2. Find the product's row (Ctrl+F or Cmd+F, type its name).
3. Scroll right to the column you need and check its heading in row 1. For example, to make a product a partner, use column **AC, lawfecta_partner** (third from the right, just before "status"). Do not use column S (free_plan) or Z (client_portal), which are also Yes/No.
4. Click the cell. For a dropdown column, click the small arrow in the cell and choose. For a text column, type over it.
5. Set **last_reviewed** (column AE) to today (double-click, pick the date).
6. That is all. The website picks it up within the hour. To see it at once, see section 6.

### B. Add a new product
1. On the **Tools** tab, go to the first empty row under the last product.
2. Fill in at least: tool_id, name, vendor, website, category, description, best_for, firm_sizes, key_features, pricing_model, free_plan, lawfecta_partner, status (active) and last_reviewed. A row missing one of them stops the update (section 7).
3. Make sure the tool_id is not used by another row.

### C. Stop recommending a product, without deleting it
Set its **status** to **paused**. To recommend it again, set it back to **active**. Do not delete rows: see section 8.

Note: the admin page also has a "Pause" button on each product. The next change read from the sheet puts back the status written in the sheet, so always pause in the sheet.

### D. Add a new category (or another dropdown choice)
1. Open the **Lists** tab.
2. Type the new choice in the first empty cell at the bottom of the right column (column A is category, B pricing model, C setup time).
3. Go back to Tools: the new choice is now in the dropdown.
4. After the next read, the admin page names it once ("New category: ...") so nobody is surprised.

### E. Review the products members added ("Suggested by members")
1. Open the **Suggested by members** tab in the sheet, or the card **"Suggested by members"** on the admin page (below "Tools in the catalog now"). Each row is a product one or more firms added because it was not in the catalog: its name, website, the help link DELA found, how many firms use it, when it was first and last seen, and "Looks like" if DELA thinks it may be a product already in the catalog under another name.
2. Decide:
   - **Add it**: on the admin page click **"Copy as a row"** on that line, go to the first empty row of the Tools tab, click the first cell (column A) and paste. Name, website and a tool_id are filled in; fill in the rest as in B. Then set the row's **Decision** (column I of "Suggested by members") to "Added to Tools".
   - **Do not add it** (a duplicate, a typo, not legal software): set **Decision** to "No".
3. No member names are in this tab or on the card, only the number of firms. Do not look the firms up.

![The "Suggested by members" card on the admin page, with "Copy as a row"](images/catalog-suggested.png)

## 6. See a change on the website at once

The website reads the sheet every hour. To read it now:
1. Go to https://www.lawfecta.co/dela-admin?tab=catalog and log in with your Lawfecta Team account.
2. Near the top, in the card **"Google Sheet"**, click **"Read the sheet now"**.
3. Read the blue box above the button. It says what happened, for example "Read 10:41 AM: 33 tools, 1 changed (Clio Manage: lawfecta_partner Yes)", or "33 tools, no change". Check that the column name in brackets is the one you meant to change. If it names another column (for example "free_plan Yes" when you wanted a partner), the wrong cell was edited: put that cell back, change the right one, and click "Read the sheet now" again.
4. Scroll down to the card **"Tools in the catalog now"**: the change is there (for a partner, "Yes" in the Partner column).

![The "Google Sheet" card after "Read the sheet now"](images/catalog-google-sheet-card.png)

![The product's line in "Tools in the catalog now": Partner shows Yes](images/catalog-partner-row.png)

## 7. If the website did not take the change

The website only takes the sheet when every row is correct. If one cell is wrong, it changes nothing and the box in the card "Google Sheet" turns red, for example: "Not read: row 3, column lawfecta_partner: Use Yes or No. Nothing changed." A table under it lists every problem (Row, Column, What to fix). The Lawfecta Team also gets one notice.
1. Open the sheet, go to the row number and column named, and fix it (the table says what is expected).
2. Click "Read the sheet now" again (section 6).

![A mistake in the sheet: nothing changed, the row and column are named](images/catalog-not-read.png)

If the sheet would remove more than 3 products at once (for example rows were deleted by mistake, or a sort went wrong), the website waits and the box says "Waiting for you: the sheet would remove 4 tools (...). Nothing changed yet." Check the sheet:
- If the removals are right, click **"Confirm and replace the catalog"**.
- If not, click **"Cancel"** and restore the rows (in Google Sheets: File, Version history, See version history).

![A read that waits for you](images/catalog-waiting.png)

## 8. Rules that keep the catalog safe

- Never rename or delete the tabs, or change the first row (the column names). The website reads them by name.
- Do not delete product rows: pause them (status: paused). Firms may already use that product.
- Never change a tool_id once the product is live.
- Never type client information, passwords or personal details anywhere in the sheet. The Tools tab is published so the website can read it.
- Only the Lawfecta Team edits the sheet. Share it with "Editor" access only with Team members.
- While the sheet link is saved, the sheet is the source of the catalog. Uploading a file on the admin page ("Upload a new catalog") is replaced by the next change in the sheet, so change the sheet instead.

## 9. Backup

The card "Google Sheet" on the admin page has the button **"Download the current catalog"**. It gives a file of exactly what is on the website (named tech-catalog-year-month-day.csv). Google Sheets also keeps every earlier version (File, Version history).

## 10. Words used in this SOP

- **Lawfecta**: the website connecting law firms with freelance legal support.
- **DELA**: the part of Lawfecta that helps firms delegate office work.
- **Lawfecta Team**: the people who run Lawfecta (owner, reviewers, support).
- **Catalog**: the list of legal software DELA knows about.
- **Partner**: a software company with an agreement with Lawfecta. Shown as a label only.
- **Admin page / admin area**: the part of DELA only the Lawfecta Team can open.
