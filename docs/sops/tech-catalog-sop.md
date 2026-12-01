# SOP: Keeping the Lawfecta Tech Catalog up to date

Version 1, December 2026. Owner: Stacey (Lawfecta). Reviewed by: (name, date)

## 1. What this is about, in two minutes

**Lawfecta** is a website where small law firms find help with their office work. Attorneys post work ("gigs") and hire freelance paralegals, legal assistants and small support agencies to do it.

**DELA** is the part of Lawfecta where that happens. DELA also helps each law firm write down how its office work is done, step by step, so someone else can do it. To write good steps, DELA needs to know which software the firm uses (for example "Clio" for client files, or "DocuSign" for signatures).

**The Tech Catalog** is Lawfecta's list of legal software that DELA knows about: about 35 products today, such as Clio, MyCase, DocuSign and QuickBooks. For each product it holds a short description, what kind of software it is (its "category"), who it suits, its price model and a few other facts. DELA uses this list to:
- show firms a list of tools to pick from when they set up ("What does your firm run on?"),
- suggest software that fits a firm,
- write steps that name the firm's real tools.

**The Google Sheet** called "Lawfecta Tech Catalog (DELA)" is where the Lawfecta Team keeps that list. Whatever is in the sheet's first tab, "Tools", is what the website uses. The website reads the sheet by itself about once an hour.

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

## 4. The columns of the Tools tab

Each row is one product. Columns with a dropdown only accept a choice from the list.

| Column | What to put | Dropdown? |
|---|---|---|
| tool_id | A short unique code, lowercase with dashes, for example clio-manage. Never change it once a product is live. | No |
| name | The product's name as the company writes it | No |
| vendor | The company that makes it | No |
| website | The product's web address, starting with https:// | No |
| category | What kind of software it is | Yes (from Lists) |
| description | One or two plain sentences | No |
| best_for / not_good_for | Who it suits, and who it does not | No |
| practice_areas, firm_sizes, roles, platforms, support, data_location | One or more values, separated by a semicolon and a space, for example "Solo; 2-10". Use the words on the Lists tab. | No (see Lists) |
| key_features, ai_features, integrations, security, alternatives | Short lists, separated by semicolons | No |
| pricing_model | How it is priced | Yes (from Lists) |
| starting_price_usd_month | A number only, for example 39. Leave empty if unknown. | No |
| free_plan, client_portal | Yes or No | Yes |
| free_trial_days | A number, or empty | No |
| setup_time | How long it takes to start | Yes (from Lists) |
| learning_curve | Low, Medium or High | Yes |
| notes_for_ai | A note for DELA about when to suggest this product | No |
| lawfecta_partner | Yes if the company is a Lawfecta partner, else No. This only shows a label; it never moves the product up in what DELA recommends. | Yes |
| status | active (recommended) or paused (kept, but never recommended) | Yes |
| last_reviewed | The date someone last checked this row. Double-click to pick a date. | Date |

## 5. How to do each task

### A. Change a fact about a product (for example make it a partner)
1. Open the sheet and the **Tools** tab.
2. Find the product's row (Ctrl+F or Cmd+F, type its name).
3. Click the cell to change. For a dropdown column, click the small arrow in the cell and choose. For a text column, type over it.
4. Set **last_reviewed** to today (double-click, pick the date).
5. That is all. The website picks it up within the hour. To see it at once, see section 6.

### B. Add a new product
1. On the **Tools** tab, go to the first empty row under the last product.
2. Fill in at least: tool_id, name, vendor, website, category, description, best_for, firm_sizes, key_features, pricing_model, free_plan, lawfecta_partner, status (active) and last_reviewed. These are required; a row missing one of them stops the update (section 7).
3. Make sure the tool_id is not used by another row.

### C. Stop recommending a product, without deleting it
Set its **status** to **paused**. To recommend it again, set it back to **active**. Do not delete rows: see section 8.

### D. Add a new category (or another dropdown choice)
1. Open the **Lists** tab.
2. Type the new choice in the first empty cell at the bottom of the right column (column A is category, B pricing model, C setup time).
3. Go back to Tools: the new choice is now in the dropdown.

### E. Review the products members added ("Suggested by members")
1. Open the **Suggested by members** tab. Each row is a product one or more firms added because it was not in the catalog: its name, website, the help link DELA found, how many firms use it, when it was first and last seen, and "Looks like" if DELA thinks it may be a product already in the catalog under another name.
2. Decide:
   - **Add it**: copy the name and website into a new row on the Tools tab, fill in the rest as in B, then set this row's **Decision** to "Added to Tools".
   - **Do not add it** (a duplicate, a typo, not legal software): set **Decision** to "No".
3. No member names are in this tab. Do not look the firms up to add them.

## 6. See a change on the website at once

The website reads the sheet about once an hour. To read it now:
1. Go to https://www.lawfecta.co/dela-admin?tab=catalog and log in with your Lawfecta Team account.
2. In the card **"Google Sheet"**, click **"Read the sheet now"**.
3. Read the line under the button. It says what happened, for example "33 tools, no change", or "1 changed (Clio: partner Yes)".
4. Check the card **"Tools in the catalog now"** further down the page: the change is there.

## 7. If the website did not take the change

The website only takes the sheet when every row is correct. If one cell is wrong, it changes nothing and says why on the admin page, in the card "Google Sheet", for example: "Not read: row 5, column lawfecta_partner: Use Yes or No." The Lawfecta Team also gets one notice.
1. Open the sheet, go to the row and column named, and fix it (the messages say what is expected).
2. Click "Read the sheet now" again (section 6).

If the sheet would remove more than three products at once (for example rows were deleted by mistake, or a sort went wrong), the website waits and shows "Waiting for you: the sheet would remove N tools". Check the sheet. If the removals are right, click **"Confirm and replace the catalog"**; if not, click **"Cancel"** and restore the rows (File, Version history in Google Sheets).

## 8. Rules that keep the catalog safe

- Never rename or delete the tabs, or change the first row (the column names). The website reads them by name.
- Do not delete product rows: pause them (status: paused). Firms may already use that product.
- Never change a tool_id once the product is live.
- Never type client information, passwords or personal details anywhere in the sheet. It is published so the website can read it.
- Only the Lawfecta Team edits the sheet. Share it with "Editor" access only with Team members.

## 9. Backup

The admin page has the button **"Download the current catalog"** (card "Tools in the catalog now"). It gives a file of exactly what is on the website. Google Sheets also keeps every earlier version (File, Version history).

## 10. Words used in this SOP

- **Lawfecta**: the website connecting law firms with freelance legal support.
- **DELA**: the part of Lawfecta that helps firms delegate office work.
- **Lawfecta Team**: the people who run Lawfecta (owner, reviewers, support).
- **Catalog**: the list of legal software DELA knows about.
- **Partner**: a software company with an agreement with Lawfecta. Shown as a label only.
- **Admin page / admin area**: the part of DELA only the Lawfecta Team can open.
