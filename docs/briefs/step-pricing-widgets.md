# Feature brief: Plan and pricing widgets

Step: marketing support (any phase)   Spec references: C-25 (separate Business offerings for firms and agencies), Decision Sheet sections 1, 2 and 4
Status: questions answered (Stacey, 2026-12-01)

## Who
Visitors to the Lawfecta site who are not members yet, and members comparing plans: attorneys, freelancers, and agency owners. All four tiers on each side (Free, Plus, Pro, Business).

## What
Four Brilliant Directories widgets that show the DELA plans:
- DELA-Plans-Attorney: the four attorney plans.
- DELA-Plans-Freelancer: the four freelancer plans.
- DELA-Plans-Agency: the four freelancer plans in agency wording, with Business shown as the agency plan.
- DELA-Plans-All: one widget with a toggle (Attorneys, Freelancers, Agencies).
Each widget has a Monthly and Yearly switch. Each plan has a button to that plan's signup page.
Done means a visitor can see price, fee per side and the approved limits for every plan, and click through to sign up.

## Where
BD pages Stacey chooses (for example a pricing page). Stacey pastes the code into BD Widget Manager herself. Nothing is stored in DELA.

## When
Shown whenever the page loads. The widgets change only when Stacey pastes a new copy. When a price or limit changes in config/decisions.json, Claude reruns tools/build_plan_widgets.mjs and sends the new code.

## Why
Visitors need to see what each plan costs and includes before they join. Separate widgets let each audience page show only its own plans; the combined widget serves a single pricing page.

## How it could go wrong
- Prices on the page drift from the approved numbers. Guard: the widgets are generated from config/decisions.json and a test fails when the committed widgets do not match the file.
- An unapproved number shows publicly. Guard: only Confirmed limits are shown; Open items (AI credits, exports, calendars, storage, published services) stay hidden.
- A widget changes the look of the current Lawfecta site. Guard: every style is scoped under the widget's own id.
- Two widgets on the same page clash. Guard: each widget has its own ids and its own link list.
- A button goes nowhere. Every link starts as the BD join page until Stacey puts in each plan's own signup page.
- BD strips or breaks code. Guard: BD widget rules (no backslashes, no regex functions, no outside web addresses, no widget shortcodes), checked by tools/rules_check.py.
- Phone screens: cards stack and nothing scrolls sideways.

## Settings and switches it uses
config/decisions.json: plans (monthly_cents, business names), fee.client_bps and fee.freelancer_bps (the one platform fee, 5% on every plan; the build stops if any plan's fee_bps differs), plans.annual (ten times monthly), limits with status C, fees.floor_cents_per_party, trial.days, trial.tier, seats.extra_monthly_cents. No switches; the widgets only show information.

## Questions to make it better (answered by Stacey, 2026-12-01)
1. What should the Agency widget show? Answer: the same four freelancer plans, in agency wording.
2. Where do numbers come from? Answer: built from config/decisions.json by a tool; Stacey pastes the result.
3. What do the buttons do? Answer: go to the signup page for each plan.
4. Show limits that are still Open? Answer: no, approved (Confirmed) numbers only.

## Success looks like
- Every Confirmed price and fee appears in the right widget, and the yearly price is ten times the monthly price.
- No Open limit appears.
- The toggle in the combined widget switches between Attorneys, Freelancers and Agencies; the Monthly and Yearly switch works in every widget.
- Every plan button goes to its signup link.
- Works on a phone and a desktop, and the rest of the BD page looks unchanged.
