# Check 101 (claim your listing), ChatGPT run 1, 2026-11-30

Result: 4 of 31 PASS (steps 1, 24, 27, 31). All 27 FAILs had one cause.

Cause: the website saves the DELA-Claim widget's script on one line (read from https://www.lawfecta.co/claim). The script's "//" notes then hid everything after the first one, so it never ran and the page stayed on "Loading your listing...". No request reached DELA: nothing was claimed, no code was sent.

Knock-on FAILs, not faults of their own:
- 21 to 23, 25 to 26: "Almost there" for 710 and 711, because the claim never ran and they are still on the claim plans.
- 28: the 711 link's "Opened" time came from Claude's own server check before the test.
- 30: the agent rightly did not submit.

Fix 132a528: DELA-Claim 1.0.1 (and DELA-Security 1.1.1) use /* */ notes only; tests/php/claim_widget_test.ts runs each script on one line; rules_check widget-line-comment. Stacey re-pastes widget 27, then the same check runs again.
