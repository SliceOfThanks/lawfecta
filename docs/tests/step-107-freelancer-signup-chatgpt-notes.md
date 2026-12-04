# Notes for the step 107 ChatGPT test (freelancer sign-up fixes)

The prompt is docs/tests/step-107-freelancer-signup-chatgpt-prompt.md. It is the one ChatGPT test for this release; after it passes (or after any revisions), Michelle signs up again.

## What it covers
| Michelle's point (2026-12-04) | Steps |
|---|---|
| 1. Last name not carried to the listing form (website) | 1 (Stacey's answer a), 3 |
| 2. Listing photo not shown in DELA | 4, 19, 20, 21, 22 |
| 3. Tools under Experience | 7, 8, 20 |
| 4. Details typed twice | 3, 5 |
| 5. Inbox button contrast | 18 |
| 6. Service areas (website) | 1 (Stacey's answer b) |
| 7. Outside the US time zone | 10, 11, 12, 20 |
| 8. LinkedIn required but not marked | 14, 15, 16, 17 |
| Sign-up page wording (website) | 1 (Stacey's answer c) |

## Before the test
- Stacey runs the website connector prompt first: docs/handoff/bd-freelancer-listing-form-prompt.md. Points 1 and 6 depend on it.
- Stacey needs a photo file on her computer to upload on the listing (any head-and-shoulders picture that is not a real member).

## Left out on purpose
- Uploading a photo inside DELA: ChatGPT cannot pick a file. Covered by tests/pw/start-test.js and tests/pw/profiles-test.js.
- A listing photo that changes later, a photo host on another website, the default logo: covered by supabase/functions/api/profiles_test.ts and supabase/tests/listing_photo_test.sql.
- A browser set to Manila presetting the zone: ChatGPT's browser zone is unknown, so step 10 only writes down what it shows. Covered by tests/pw/start-test.js (member 5965).
- Dark appearance of the Inbox button: checked in the browser suite.
