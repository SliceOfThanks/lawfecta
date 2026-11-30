# Notes for the Refer and earn check (step 103)

Not part of the prompt. What Claude prepares on the site before Stacey sends the check file, and what to undo after.

Before the check:
- Switch referrals at "list" (owner, the Lawfecta Team and the access list). Said in Release Control, Activity.
- The test attorney (BD 687) and test freelancer (BD 688) on the access list (channel access).
- DELA's sign up date of the test attorney (people.registered_at, BD 687) set to yesterday, so DELA treats it as a new member who may save an invite (claim window 30 days). The website account is not changed. Audit line referral_test_prepare.
- The /invite page and the website card exist (docs/handoff/bd-refer-and-earn-prompt.md, widgets installed by Stacey).

After the check:
- Put 687's registered_at back to the value written in the audit line.
- Leave the test invite, its credit lines and the reversal: they are the record of the check (ledger entries are never deleted).
- Steps 21 and 23 open browser OK/Cancel boxes (POP-UP). ChatGPT handles them. For a Claude run, tell Claude to run window.confirm = () => true and window.prompt = () => "Test" in the page first.
