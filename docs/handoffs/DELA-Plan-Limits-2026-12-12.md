# Saved documents and document exports in each attorney plan (for the pricing widgets)

Written 2026-12-12 for Stacey, for step 123. Use it to update the attorney plan widgets on Lawfecta
(www.lawfecta.co). Only two rows of the attorney pricing table change. Prices and the platform fee did not change
(5% on every plan). Freelancer and agency plans did not change.

Your words, 2026-12-12: "they should be able to save unlimited playbooks (documents) on paid plans, free plans can do
up to 10" and "free plans get 0 exports per month".

## The two rows that change (attorney plans)

| Row | Free ($0) | Plus ($19 a month) | Pro ($49 a month) | Business (firm) ($99 a month) |
|---|---|---|---|---|
| Saved documents | 10 | No cap | No cap | No cap |
| Document exports per month | 0 | 15 | 30 | No cap |

What each cell was before:

| Row | Free | Plus | Pro | Business (firm) |
|---|---|---|---|---|
| Saved documents | 3 | 15 | 50 | No cap |
| Document exports per month | 3 | 15 | 30 | No cap |

So five cells change: Saved documents on Free (3 to 10), Plus (15 to No cap) and Pro (50 to No cap), and Document
exports per month on Free (3 to 0). Business stays as it is on both rows. Exports on Plus and Pro stay at 15 and 30.

Row names: Dela AI calls the first row "Saved documents". The widget files in GitHub still call it "Saved
playbooks". If your widget says "Saved playbooks", you can keep it or change it to "Saved documents" so it matches
what members see inside Dela AI.

For the Free cell of "Document exports per month" you can write "0" or "Not included". Both are true. A free
attorney cannot export a document until they move to Plus or higher.

## Freelancer and agency plans

Nothing changes. The row "Playbook exports per month" stays at Free 0 (not included), Plus 2, Pro 5 and Business
(agency) 15. An agency's Library has no limit on saved documents, as before.

## The rules behind the numbers (the same as before)

- Saved documents: archived documents and documents in the trash do not count.
- If an attorney on Free has more than 10 saved documents, for example after moving down from a paid plan, nothing
  is deleted. The 10 documents they changed most recently can be edited. The others are read-only until they
  archive some or upgrade.
- One export is one document in one month. Downloading the same document again that month, in any format (Word,
  PDF, Markdown, Web page or Step checklist), uses nothing more.
- The export count starts again on the 1st of each month. Unused exports do not carry over.
- On Business, the whole firm shares one export count, with no cap.

Suggested small print for a widget, if there is room: "Free keeps up to 10 documents. Exports start on Plus."

## Where the numbers live

- To change a number: admin area (https://www.lawfecta.co/dela-admin), heading "PLANS AND SETTINGS", then "Plans", the
  lines "Saved documents" and "Document exports per month" on each attorney plan. The change applies at once; no
  release is needed.
- Export counting for everyone is one setting: admin area, "PLANS AND SETTINGS", "Settings", under "Documents", the
  setting "Exports of your own library count against the monthly export allowance" (key exports.own_library_counts).
  While it is false, nobody is limited, a free attorney included.
- The saved documents limit blocks only while the switch "usage_limits_enforced" is on (admin area, "Switches").
- The settings file in the code: config/decisions.json, rows "att.playbooks_saved" and "att.exports".
- The older note on exports, written 2026-12-01, is here:
  https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-turing-hqpq32/docs/handoffs/DELA-Export-Limits-for-Pricing-Widgets.md
  Its attorney table shows Free 3, which this note replaces.
