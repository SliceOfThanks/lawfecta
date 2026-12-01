# Check 45 (step 97b, custom plans): the report

Run 2026-11-30 by Claude in Stacey's browser, as the owner. **16 of 16 steps PASS, 0 FAIL.** Confirmed in the database afterwards: "TEST Partner check" is retired, nobody is on a custom plan, every member is at the standard fee, and the six actions are in the audit log.

## Notes from the report, and what was done
1. The plan was given on the attorney side, but the owner's member page showed her freelancer workspace, so the lower fee was not visible there. Done: the card now says the fee applies to that side's work only and where a member with both workspaces sees it.
2. The fee box showed a grey "3" that looked typed in. Done: the box is empty; the name box says "For example: CoLab Partner".
3. After "Take back" the message showed before the card caught up. Done: the card is redrawn first, then the message shows.
4. A retired card read like a live plan. Done: "Retired on (date). It gave ... a platform fee of 3%. Nobody is on it now; it is kept for the record." <!-- rules-ok: custom plan, the allowed exception -->
5. "1 member(s)". Done: "1 member" or "2 members".
6. The page moved after some clicks, so a click could land on the wrong button. Not changed in this release: the card is redrawn after each action. To look at with the next work on the admin pages.
7. The message box covers the buttons under it for a few seconds. Not changed: it is the admin area's shared message.
8. "Create as a draft" looks faded while it saves. Left as it is: it is off for that moment so it cannot be clicked twice.
9. The two pop-ups were answered in code by Claude's browser, as the rules for Claude tests say.
