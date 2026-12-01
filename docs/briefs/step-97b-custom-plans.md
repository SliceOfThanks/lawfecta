# Feature brief: custom plans that lower the fee

Step: 97b (the second release of step 97; 97a is docs/briefs/step-97-fees-and-custom-plans.md)
Spec references: migration 0041 (one fee for everyone), migration 0174 (every plan shows the charged fee), the admin Plans page, docs/briefs/step-96-fast-onboarding.md Part 2
Status: built in acceleration mode. Stacey 2026-11-28: "we do need to make it easy to custom create plans that lower it". Stacey 2026-11-30: "Yes, build 97b".

## Who
- The owner, on the admin Plans page.
- The members she gives a custom plan to (a partner group, founding members), on either side.

## What
A custom plan is **a name and a lower platform fee for one side** (attorneys or freelancers). It sits on top of the member's own standard plan: the standard plan still sets the price and every limit, the custom plan sets only the fee.

The owner can:
1. Click "New custom plan", fill four boxes (who it is for, the name, the fee in percent, an optional end date) and click "Create as a draft".
2. Click "Approve". From then on its fee is real.
3. Give it to one member by their member number, or link it to a website plan so everyone on that website plan gets it at their next sign-in.
4. Take it back from a member, or retire the whole plan.

## Where
- Admin area, Plans page, a new card "Custom plans" under the two tables of standard plans.
- Member app, Settings, Subscription, the line "Platform fee on jobs" in the card "Your current plan".
- The estimate "Platform fee (...)" a member sees before posting a gig.
- Database: migration 0191 (table `custom_plans`, three columns on `side_profiles`, the fee function).

## When
- A custom plan lowers nothing while it is a draft.
- Once approved and given, it applies to every agreement drafted after that. An agreement keeps the fees written into it when it was drafted, as before.
- After its end date, or once retired or taken back, new agreements use the standard fee again.

## Why
Since step 97a every standard plan charges the same fee and cannot be changed, so a typing mistake can never lower it. But Lawfecta needs a way to give a group a better fee on purpose. Before this release nothing could: the "Fee percent" box only changed what was shown.

## How it could go wrong
- **A fee typed too high or equal to the standard fee:** refused with "A custom plan is for a fee lower than the standard fee."
- **The standard fee is lowered later, below a custom plan's fee:** the member is charged the lower of the two, and the six-hour check reports the custom plan.
- **A custom plan changed after members signed up for it:** its fee cannot be changed once approved. To change it, retire it and make a new one, so the record always shows what was promised.
- **Someone other than the owner makes or gives one:** refused. The rest of the Lawfecta Team can only look.
- **A member gets a paid plan's limits for free by accident:** cannot happen. A custom plan never changes the member's standard plan.
- **A website plan that already gives a standard DELA plan is linked by mistake,** which would lower the fee for a whole paid plan: refused ("in use").
- **A member whose website plan changes:** a custom plan that came from the website plan goes away with it. One the owner gave by hand stays.
- **A member sees a plan that is not theirs:** the Subscription page shows a custom plan only to the member who has it.
- **A wrong member number:** "No DELA member has this member number."

## Settings and switches it uses
- Existing: `fee.client_bps`, `fee.freelancer_bps` (the standard fee, 5%), `fees.floor_cents_per_party` (the minimum fee of $10 per side, unchanged for every plan).
- No new setting and no switch: nothing changes for anyone until the owner approves a custom plan and gives it.
- `config/decisions.json` is unchanged: no business number is set by this release. Each custom plan's fee is the owner's decision, recorded in the decision log when she approves it.

## Questions Claude answered itself (acceleration mode, 2026-11-30)
1. **Does a custom plan copy a standard plan's price and limits ("Start from")?** No. It is only the fee, on top of the member's own plan. The approved plan said "start from a standard plan"; building it showed that giving such a plan to a member would silently move them to that plan's limits for free. Keeping the two apart means one custom fee works for a member on any tier, and nobody's limits change by accident.
2. **Who can make, approve, give, link and retire?** The owner only.
3. **Can the fee of an approved custom plan be edited?** No. Retire it and make a new one.
4. **Can a custom plan be listed with the standard plans for members to choose?** Not in this release. Members choose and pay for plans on the Lawfecta website; a custom plan is given by the owner or by a website plan. "Only members I give it to" is the only kind.
5. **A custom minimum fee?** Not in this release. The $10 minimum per side stays for everyone.
6. **A code a member types?** Not in this release, as the approved plan said.
7. **May the fee be 0%?** Yes. <!-- rules-ok: custom plan, the allowed exception -->
8. **What happens to members when a plan is retired?** They are taken off it at once and pay the standard fee on new agreements.
9. **Bench hires** (an agency hiring its own bench member): unchanged. The agency pays both sides in one fee, each side at the rate of the plan that side is on.
10. **The end date** counts in Central time, and the last day is still at the lower fee.

## Success looks like
- The owner makes "CoLab Partner" at 3% for attorneys in under a minute, approves it and gives it to a member.
- That member's fee function gives 3%; every other member's gives 5%; the member's own plan and limits are unchanged. <!-- rules-ok: custom plan, the allowed exception -->
- The member's Subscription page reads "3% with your "CoLab Partner" plan (the standard fee is 5%)".
- A website plan linked to it puts a member on it at sign-in.
- Retiring it puts everyone back on 5%, and the plan stays on record.
- The eight standard plans still show and charge the standard fee.
