# Feature brief: no empty strip above the Dela AI header

Step: fix (no step number)   Spec references: none
Status: questions answered by Claude (acceleration mode), built, RELEASED 2026-12-26 as record 87 (Stacey: "Yes release it")

## Who
Every member and the Lawfecta Team, on both sides, on every plan.

## What
Stacey 2026-12-25 sent a phone picture of empty space above the Dela AI header and asked why it is there on a phone and on a computer. Done means: the header starts at the very top of the page.

## Where
The page www.lawfecta.co/dela (and the admin page, which starts the same way). Code: shared/dela-core.js, D.noGapAround, called by D.mount.

## When
Each time the app starts on a page.

## Why
Measured on the site at 393 and 1440 pixels wide: the website's editor wraps the DELA-App widget in a paragraph, the browser splits it into an empty paragraph above the app and one below, and the website's stylesheet gives every paragraph a 10 pixel bottom margin. The app drew nothing above its header. So 10 pixels came from the page.

## How it could go wrong
- A paragraph with words or a picture beside the app is the website's own content: it is left alone (both tested). A paragraph with only a hard space is hidden (tested). A paragraph with only a line break is left shown.
- Only paragraphs right beside the app are looked at; scripts and style blocks between are skipped, nothing further away is touched.
- The paragraph is hidden, not deleted, so the page's own code still finds it.

## Help article
None: nothing a member does changes.

## Settings and switches it uses
None. A layout fix with no switch.

## Questions to make it better
1. Fix it in the app or in the website page? Answer: in the app, so it keeps working when the page is edited again.
2. Hide or delete the empty paragraph? Answer: hide.

## Not explained yet
Stacey's phone picture shows about 60 pixels, so about 50 are not from this cause. The page's code and the website's stylesheets hold no rule for signed-in members and no banner. Two candidates, not confirmed: something the website prints only for a signed-in member, or Safari on the phone. Stacey sent the computer picture 2026-12-26 (a test account, signed in, Profile page): only the thin strip is above the header there. So the website adds nothing more for a signed-in member, and the extra space on the phone is not from the page layout found here. Safari on the phone is the candidate left, not confirmed. To look again on the phone after this fix is released.

## Success looks like
tests/pw/page-gap-test.js: at a phone width and a computer width the app starts at 0 pixels, nothing is left under it, and a paragraph with words stays. On the real page in a test browser, with the fix applied: 10 pixels before, 0 after, at both widths.
