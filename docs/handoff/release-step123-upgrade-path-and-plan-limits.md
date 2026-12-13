# Release hand-off: the upgrade path and the new attorney plan limits, version step 123

Written 2026-12-13. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the upgrade path in Dela AI and new limits on the attorney plans.
- Version: step 123
- Where: Live (www.lawfecta.co)
- For: attorneys and freelancers (the upgrade path); attorneys (the plan numbers)
- Switch: none. The upgrade path is on for every member. The plan numbers are the approved attorney plans (admin area, Plans). The saved-document limit is enforced while the switch usage_limits_enforced is on (it is on for everyone). Exports are counted while the setting exports.own_library_counts is on (it is on).
- In short: every "Upgrade" button in Dela AI now opens the plans for the member's own workspace (Subscription, "Compare Plans") in a new browser tab, so the page the member was working on stays as it is and no work is lost. Attorney plans changed: Free saves up to 10 documents and Plus, Pro and Business have no limit on saved documents; Free has 0 document exports a month (Plus 15, Pro 30, Business no limit, as before).
- Page: Subscription, "Compare Plans" (https://www.lawfecta.co/dela?tab=subscription&sub=compare)
- Numbers, read from the approved plans (config/decisions.json, att.playbooks_saved and att.exports): saved documents Free 10, Plus no limit, Pro no limit, Business no limit; document exports a month Free 0, Plus 15, Pro 30, Business no limit. The platform fee is 5% on every plan and did not change.

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 4
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 1 (replace)

## 3. Articles to create
None

## 4. Articles to revise

### Change your plan
- Category: Platform Overview
- Section: Dela AI plans
- For: attorneys and freelancers
- File in this project: docs/help/articles/everyone/change-plan.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-turing-hqpq32/docs/help/articles/everyone/change-plan.md)
- Why: Every Upgrade button now opens the plans in a new tab, the review box comes before the website, and a plan set by the Lawfecta Team is changed by the team.

Each change below is one line or paragraph of the article, in the order it appears.

Change 1.
- Old: Plans are paid on the Lawfecta website. Dela AI's **Subscription** page shows the plans and sends you to the website to change.
- New: Plans are paid on the Lawfecta website. Dela AI's **Subscription** page shows the plans for your workspace, attorney or freelancer, and sends you to the website to change. Every **Upgrade** button in Dela AI opens that page in a new tab, so the page you were working on stays as it is.

Change 2.
- Old: 2. Click **Upgrade to** or **Downgrade to** on the plan you want. The website opens in a new tab.
- Old: 3. Finish the change on the website.
- Old: 4. Come back to Dela AI. Your new limits apply once the website confirms the change.
- New: 2. Click **Upgrade to** or **Downgrade to** on the plan you want. A box named **Review your plan change** shows what changes.
- New: 3. Click **Continue to the Lawfecta website**. The website opens in a new tab.
- New: 4. Finish the change on the website.
- New: 5. Come back to the Dela AI tab and reload the page. Your new limits apply once the website confirms the change.

Change 3.
- Old: (nothing; these lines are added)
- New: - Reaching a limit never deletes your work. When a box named **Limit reached** opens, click **Upgrade**: the plans open in a new tab, and your conversation or document stays in the first tab. After the change, go back to that tab and try again.
- New: - If the Lawfecta Team set your plan, the review shows **Contact the Lawfecta Team** in place of the website button. The team changes that plan for you.

### Plans and limits
- Category: Platform Overview
- Section: Dela AI plans
- For: attorneys and freelancers
- File in this project: docs/help/articles/everyone/plans-and-limits.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-turing-hqpq32/docs/help/articles/everyone/plans-and-limits.md)
- Why: New attorney numbers: saved documents 10 on Free and no limit on paid plans; document exports 0 on Free.

Each change below is one line or paragraph of the article, in the order it appears.

Change 1.
- Old: - For attorneys: saved documents and open gigs at one time. Business adds seats for the firm.
- New: - For attorneys: saved documents (10 on Free, no limit on Plus, Pro and Business), document exports each month (0 on Free, 15 on Plus, 30 on Pro, no limit on Business) and open gigs at one time. Business adds seats for the firm.

Change 2.
- Old: - Archived and deleted documents do not count toward the document limit.
- New: - Attorney Free keeps up to 10 saved documents. Archived and deleted documents do not count. Plus, Pro and Business have no limit on saved documents.
- New: - If a library on Free holds more than 10 documents, for example after a downgrade, nothing is deleted. The 10 you changed most recently can be edited. The others are read-only until you archive some or upgrade.

### Export a document
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- For: attorneys
- File in this project: docs/help/articles/attorney/export-a-document.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-turing-hqpq32/docs/help/articles/attorney/export-a-document.md)
- Why: Attorney Free has 0 document exports a month.

Each change below is one line or paragraph of the article, in the order it appears.

Change 1.
- Old: Every document can be exported. Drafts are marked DRAFT on every page; the approved version exports clean.
- New: Every document can be exported. How many you can export each month depends on your plan. Drafts are marked DRAFT on every page; the approved version exports clean.

Change 2.
- Old: - Your plan sets how many documents you can export each month: Free 3, Plus 15, Pro 30, Business no limit. When the limit counts for your account, the Subscription page shows how many you have used.
- New: - Your plan sets how many documents you can export each month: Free 0, Plus 15, Pro 30, Business no limit. Free has no monthly exports: to export, upgrade to Plus or higher. When the limit counts for your account, the Subscription page shows how many you have used.

Change 3.
- Old: - Under the export buttons, a line shows how many exports you have left this month. On Business there is no line, because there is no limit.
- New: - On Plus and Pro, a line under the export buttons shows how many exports you have left this month. On Business there is no line, because there is no limit. On Free the line says "Document exports are not included in your plan. Upgrade to export a document."

Change 4.
- Old: - **"Limit reached" opens when you export:** you have exported your plan's number of documents this month. You can still download any document you already exported this month. To export another one, wait for the reset date shown in the message or choose "Upgrade". See [Plans and limits](help:plans-and-limits).
- New: - **"Limit reached" opens when you export:** you have exported your plan's number of documents this month. You can still download any document you already exported this month. To export another one, wait for the reset date shown in the message or choose "Upgrade". On Free the box opens at the first export, because the plan has no monthly exports: choose "Upgrade" to move to Plus or higher. See [Plans and limits](help:plans-and-limits).

### The Library and the four document types
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- For: attorneys
- File in this project: docs/help/articles/attorney/library-and-document-types.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-turing-hqpq32/docs/help/articles/attorney/library-and-document-types.md)
- Why: Attorney Free keeps 10 saved documents; Plus, Pro and Business have no limit.

Each change below is one line or paragraph of the article, in the order it appears.

Change 1.
- Old: - Your plan sets how many documents you can keep; archived and deleted ones do not count. See [Plans and limits](help:plans-and-limits).
- New: - On Free you can keep 10 documents; archived and deleted ones do not count. Plus, Pro and Business have no limit. See [Plans and limits](help:plans-and-limits).

Change 2.
- Old: - **You cannot create a document:** you may have reached your plan's document limit. Archive one you no longer need, or upgrade.
- New: - **You cannot create a document:** on Free, you may have reached the limit of 10 saved documents. Archive one you no longer need, or upgrade to Plus or higher, where there is no limit.

Steps added or removed: in "Change your plan", "How to use it" goes from 4 steps to 5. The old step 2 is split into the new steps 2 and 3 (the review box, then the website button); the old steps 3 and 4 become steps 4 and 5. The full text is in Change 2 of that article above. No steps changed in the other three articles.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Replace | docs/images/help/change-plan/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-turing-hqpq32/docs/images/help/change-plan/1.png) | "Change your plan", step 1 | Box 1 is around the tab "Compare Plans". Under it the four attorney plan cards show the new numbers: Free "Saved documents: 10" and "Document exports per month: not included"; Plus, Pro and Business "Saved documents: no cap". | Compare Plans |

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff c6d39d7b to this release).
- [x] Every button and box name matches the screen ("Compare Plans", "Review your plan change", "Continue to the Lawfecta website", "Contact the Lawfecta Team", "Limit reached", "Upgrade").
- [x] Every number comes from settings and matches config/decisions.json.
- [x] Every category and section name matches this project (exports/helpcrunch/index.csv).
- [x] Every screenshot shows the released version.
