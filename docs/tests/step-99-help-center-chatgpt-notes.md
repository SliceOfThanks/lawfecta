# Notes for the step 99 Help Center check

The prompt is docs/tests/step-99-help-center-chatgpt-prompt.md. Three logins (test attorney, test freelancer, owner), 25 steps.

What changes on the site during the test:
- Two "Was this helpful?" answers are saved (one per test account). They are kept, as all answers are.
- One Ask DELA question by the test attorney (1 DELA action).
- The owner edits the "Reviews" guide and then restores version 1, so the guide's words end as they started. Two new versions are kept in its history.

What the automatic tests cover that this check does not:
- A guide for a feature whose switch is off is hidden, and links to it read as plain words (every switch the 24 guides use is on for everyone on the site, so this cannot be seen there).
- An agency owner or team member sees only their guides (no agency guides exist yet; they come in wave 5).
- Search ranking, numbers changing when a setting changes, a stale save refused, and Ask DELA never reading the other side's guides.

Prepared before the test: the help_center switch is on for the access list. The test accounts 687 and 688 are on the access list.
