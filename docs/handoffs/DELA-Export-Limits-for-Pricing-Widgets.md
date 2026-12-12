# Document exports in each plan (for the pricing widgets)

Update 2026-12-12 (step 123): Attorney Free now has 0 document exports a month, where this note says 3. The newer
note is docs/handoffs/DELA-Plan-Limits-2026-12-12.md. The rest of this note still holds.

Written 2026-12-01 for Stacey, after step 105 went live on www.lawfecta.co. Use it to update the plan widgets on the
website. Prices and the platform fee did not change (5% on every plan).

## Attorney plans

| Plan | Price | Document exports per month |
|---|---|---|
| Free | $0 | 3 |
| Plus | $19 a month | 15 |
| Pro | $49 a month | 30 |
| Business (firm) | $99 a month | No cap |

Suggested widget line, exactly as DELA shows it: **Document exports per month**, with the values 3, 15, 30 and
"No cap".

This replaces the old attorney line "Playbook exports per month" (0, 2, 5, 15). That old line no longer applies to
attorneys. If a widget still shows it on an attorney plan, take it off.

## Freelancer and agency plans

Nothing changed for freelancers. The line on these plans is still **Playbook exports per month**:

| Plan | Price | Playbook exports per month |
|---|---|---|
| Free | $0 | Not included (the widget shows 0) |
| Plus | $12 a month | 2 |
| Pro | $29 a month | 5 |
| Business (agency) | $59 a month | 15 |

Who it affects: only agencies that hire and keep their own Library. A freelancer working alone has no Library, so
nothing to export. Since this release the agency number is counted. Today all three agencies on the site are on
Business (agency), so each may export 15 documents a month.

## What counts as one export (the same on every plan)

- One export is one document in one month. Downloading the same document again that month, in any format (Word,
  PDF, Markdown, Web page or Step checklist), uses nothing more.
- A draft and the approved version of the same document count once.
- The count starts again at midnight Pacific time on the 1st of each month. Unused exports do not carry over.
- On Business, the whole firm shares one count, with no cap.
- Not counted: the Word copy of an engagement document after a milestone is accepted.

Suggested small print for a widget, if there is room: "One document counts once a month. Downloading it again in
another format is free."

## What members see

- Under the export buttons on a document: "2 of 3 document exports left this month. Downloading a document again
  this month is free." At 0: "No document exports left this month. They reset on Jan 1, 2027. Documents you already
  exported this month still download." Business sees no line.
- At the limit, a box titled "Limit reached" with the count, the reset date, an "Upgrade to ..." button and "Not now".
- Subscription page, "Usage & Limits" tab: "Document exports per month", for example "2 of 3 this month".
- Help Center: the guide "Export a document".

## Where the numbers live

- To change a number: admin area (https://www.lawfecta.co/dela-admin), heading "PLANS AND SETTINGS", then "Plans", the
  line "Document exports per month" on each attorney plan. The change applies at once; no release is needed.
- To stop counting for everyone: admin area, "PLANS AND SETTINGS", "Settings", under "Documents", the setting
  "Exports of your own library count against the monthly export allowance" (key exports.own_library_counts), set to
  false. Exports are then unlimited until it is set back to true.
- The settings file in the code: config/decisions.json, rows "att.exports" (attorneys) and "exports" (freelancers and
  agencies).

## Widget code already rebuilt (for reference only)

These files were rebuilt from the settings with the new attorney line. They are not on the website until someone
pastes them there:

- Attorney plans: https://github.com/SliceOfThanks/lawfecta/blob/claude/happy-thompson-bltbx8/widgets/pricing/DELA-Plans-Attorney.html
- All plans: https://github.com/SliceOfThanks/lawfecta/blob/claude/happy-thompson-bltbx8/widgets/pricing/DELA-Plans-All.html
- Freelancer and agency widgets did not change.
