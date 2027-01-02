# Prepared documents for attorney claim listings: the two sheets

For the Lawfecta Team (the owner and the team role "Growth"). Step 82e. The switch is "Prepare a document for a pipeline attorney" (admin area, Switches).

## What this does

1. You fill in two sheets.
2. In a Claude chat with the "Lawfecta Team" connector, Dela AI checks both sheets.
3. Dela AI drafts each document once. That draft is a "master".
4. You read the masters.
5. Dela AI copies the masters to every attorney in the Attorneys sheet. Copies use no AI and cost nothing.
6. When an attorney claims their listing and opens Dela AI, the documents are in their Library as their own drafts, under the headings you chose.

Nobody is emailed or contacted by any of this. Outreach still goes out from Instantly.

## Before you start

- The attorneys are imported in the Brilliant Directories back office on an attorney claim plan.
- They are in the pipeline. The tool claim_import_check reads new listings from the website and adds attorneys to the pipeline.
- They have not claimed yet. A claimed attorney's Library is their own.

## Sheet 1: Documents

Template: docs/templates/sop-set-documents.csv. One row is one document.

| Column | What goes in it | Needed |
|---|---|---|
| set | The name of the set, for example "Family Law starter". Attorneys are given sets by this name. | Yes |
| type | sop or checklist. | No (sop) |
| subject | One key from the subject list below. | Yes, unless you give a title |
| title | Your own title, when no subject on the list fits. | Yes, unless you give a subject |
| practice_area | One area of law from the list below. | Yes for the first five subjects |
| focus | A narrower topic, for example "divorce with children". | No |
| heading | The heading in the attorney's Library the document sits under. Empty: it sits under "Not under a heading". | No |
| order | A whole number. Documents arrive in this order under their heading. | No |
| checklist_for | Only for a checklist row: the subject or the title of the SOP in the same set it is the checklist for. | Yes for a checklist |
| roles | The job titles that do the work, separated by semicolons. Two or more roles give the SOP a swimlane chart. | No |
| tools | The tools the firm uses for this work, separated by semicolons. | No |
| tool_help | The help center address for each tool, in the same order, separated by semicolons. Each starts with https://. Leave a gap for a tool with none. | No |
| details | What you want the SOP to cover, in your own words. | No, and it makes the draft much better |

A checklist row needs only set, type and checklist_for. Dela AI writes the checklist from that SOP's draft, so the SOP is drafted first. The checklist takes the SOP's heading and order, arrives right after it, and is linked to it. Add a checklist only where you want one. It counts as one of the attorney's documents.

Subjects written for one area of law: new_consult, intake, matter_opening, discovery, closing_matter.
General subjects: conflict_check, legal_research, billing.
The list is a setting you can change: admin area, Settings, section "Pipeline", the row "Pipeline: the subjects a prepared SOP can have".

Areas of law: Family Law; Civil Litigation; Criminal Defense; Personal Injury; Mass Tort Litigation; Bankruptcy; Estate Planning; Probate & Trust Administration; Business / Corporate Law; Real Estate Law; Immigration Law; Employment Law; Intellectual Property; Landlord Tenant Law; Worker Compensation; Administrative Law; Education Law; Insurance Defense.
That list is the row "Pipeline: the areas of law a prepared document can be written for".

Never put sensitive data in the details: no SSNs, ID numbers, account numbers, health information, logins or passwords. Dela AI also removes contact details, client names and passwords before the AI sees the text.

## Sheet 2: Attorneys

Template: docs/templates/sop-set-attorneys.csv. One row is one attorney.

| Column | What goes in it | Needed |
|---|---|---|
| bd_member_id | The website member number. | Yes |
| sets | The set names this attorney gets, separated by semicolons. | Yes |
| firm_practice_areas | The firm's areas of law, from the list above, separated by semicolons. When filled in, a set with a document for another area is refused for this attorney. | No |
| states | The states the firm works in, separated by semicolons. Each copy carries them. | No |
| tools | The firm's tools, separated by semicolons. Kept with the attorney in the pipeline. | No |

## The limits

- 3 documents for one attorney (it fills the Free plan's Library). A row that would go over is refused whole. The number is a setting.
- 100 attorneys in one "copy" call. Claude sends a longer sheet in parts.
- One document is drafted in each call, so a call stays short.
- The AI budget for a calendar month (Pacific time). It starts at $80 and all of it can be used in one day. Change it in the admin area, Settings, section "Pipeline", the row "Pipeline: AI budget for prepared documents in a month". The Pipeline page shows what is spent and left in the card "AI budget for prepared documents".
- A master is the same text for every attorney in its set. A firm that needs its own wording gets a set of its own.
- Dela AI does not state a deadline, a filing fee, a statute or a court rule as fact. It writes "per your court's rules" or adds a step to look it up.

## The prompts for Claude

Attach both CSV files to the chat each time.

### 1. Check

```
Use the Lawfecta Team connector. I attached two CSV files: the Documents sheet and the Attorneys sheet.

Call sop_set_check once, with every row of the Documents sheet as "documents" and every row of the Attorneys sheet as "attorneys". Send each row as an object with the column names as keys and the cell text as it is.

Show me: how many rows are ready in each sheet, every problem with its sheet and row number, the estimated cost, and what is left of this month's budget.

Do not call any other tool. Do not draft anything yet.
```

### 2. Draft the masters

```
Use the Lawfecta Team connector. For each row of the Documents sheet that was ready, call sop_set_draft once with that row as "document". One row for each call. Do every SOP row first, then the checklist rows.

After each call, show me the title, the heading, whether it has a chart, every step in full, what it cost and what is left of the budget.

If a call says the budget is used up, stop and tell me. Do not call sop_set_apply yet.
```

To have one document written again, after changing its details in the sheet:

```
Use the Lawfecta Team connector. Call sop_set_draft with the row for "<the title>" as "document" and replace: true. Show me the new steps and the cost.
```

Read every master before you go on. Each result shows "Starts when", "Before you start", every step with who does it, the quality check and "Done when". Send prompt 3 only when they are good. A copy holds the text as it was when it was made.

### 3. Copy to the attorneys

```
Use the Lawfecta Team connector. I have read the masters and they are good.

Call sop_set_apply with the rows of the Attorneys sheet as "attorneys", at most 100 rows for each call.

Give me a table: member number, name, documents added, or the reason the row was refused. Then the totals. Do not contact anyone.
```

### 4. See where things stand

```
Use the Lawfecta Team connector. Call sop_set_status and show me each set, how many attorneys wait for it, how many have it, and what is left of this month's budget.
```

### 5. Take copies back (only for attorneys who have not claimed)

```
Use the Lawfecta Team connector. Call sop_set_withdraw with set "<the set name>" and bd_member_ids [<member numbers>]. Tell me how many documents were taken back.
```

### 6. Refresh copies after a master changed (only for attorneys who have not claimed)

A copy does not change when its master is drafted again. To give waiting attorneys the new text:

```
Use the Lawfecta Team connector.

1. Call sop_set_withdraw with set "<the set name>" and bd_member_ids [<member numbers>]. Tell me how many documents were taken back.
2. Call sop_set_draft with the row for "<the title>" as "document" and replace: true. Show me all of the new draft and the cost. Stop and wait for me.
```

Then, after you read the new draft, send prompt 3 again.

## Warnings in the check and when copying

- "The set uses <tool>, which is not in this attorney's tools": the row still goes ahead. The copy will name that tool. Give that firm a set without it, or leave it for the attorney to edit.
- The same warning shows when you copy (prompt 3), taken from the tools of the set's saved documents.
- A help page Dela AI has read is kept and used for the next documents that name the same link. The result then says "the kept copy of its help center page was used".
- A tool's help page that could not be read comes with the reason. A site that blocks automatic readers will not work with any address: add a Lawfecta Team note for that tool on the Tech catalog page instead.

## If a draft seems stuck, or a help page is wrong

- Asking for the same document again while Dela AI still drafts it is refused and costs nothing. Wait a few minutes and ask again.
- If a kept help page is wrong, draft the row again with "replace: true" and "forget_help_pages: true". Dela AI drops the kept copy and reads the site again.

## Documents of one set agree with each other

- Dela AI reads the documents already drafted in a set before it drafts the next one, and the result says "Written to agree with".
- Draft the document the others depend on first (for example the conflict check before intake).
- If two documents still disagree, say the order in the "details" cell of the row and draft that row again.

## What the attorney sees

- After they claim and open Dela AI: the documents in their Library, under "Needs your review", each under its heading.
- Each is their own draft, written "First draft by Dela AI". Nothing on it says it was prepared by Lawfecta, so your outreach email says it.
- A checklist from the sheet sits right after its SOP and is linked to it.
- If the attorney's plan has no room in the Library, the rest waits and arrives once there is room. sop_set_status shows what is waiting.
- Every step is marked as Dela AI's suggestion until they confirm it. They can change, approve or delete each document.
- An SOP with two or more roles has a swimlane chart drawn from its steps.
