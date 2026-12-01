# Check 103 and 103b: Refer and earn (ChatGPT, live site www.lawfecta.co)

## Check 103 (2026-11-30): 20 PASS, 3 FAIL, 3 blocked
- Steps 1 to 14, 17 to 19, 24 to 26 PASS: the page, the rules, links per side, Copy, the Home card, the invite page (good and made-up codes), the claim box, admin counts, the below-zero refusal, the Help Center guide.
- Steps 15, 16, 20 FAIL; 21 to 23 blocked: the test attorney (687) could not save the test freelancer's (688) invite: "You cannot use your own invite code". Cause: both accounts use the owner's mailbox with a +tag, which the rule read as the same person. Fix: migration 0209 (commit 42cc47f): such an invite is saved for a Lawfecta Team review ("same mailbox") and nothing is credited until approved.

## Check 103b (2026-12-01): 10 PASS, 2 "FAIL" that were not faults
- Save put the invite into review with the green status; Approve moved it to waiting; Give credit now gave $25 to each on their own side; Take back added two -$25 reversals; held credit back to $0 / $0. The database agrees (one referral, reversed; ledger 2500, 2500, -2500, -2500).
- Steps 3 and 8 were marked FAIL only because the short messages at the bottom of the screen ("Saved. The Lawfecta Team will check it.", "Done") disappeared before ChatGPT read them; the results they report were on the screen. In ChatGPT's in-app browser the Approve reason box did not open (that browser blocks such boxes); in Chrome it did.
- After the check: the test attorney's DELA sign up date was put back (audit line referral_test_restore).
