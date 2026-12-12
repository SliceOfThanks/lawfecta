# Feature brief: the upgrade path, work kept at a limit, and new attorney plan limits

Step: 123   Spec references: step 9b (usage limits), step 16 and 19 (Subscription), step 105 (export limits), widget DELA-No-Website-Dashboard
Status: questions answered by Claude (acceleration mode); built; NOT released (Stacey 2026-12-12: "do not release anything until i say its ok")

## What Stacey reported (2026-12-12)
1. In Dela AI she clicked "Generate playbook now" and was told she had saved 3 of 3 documents, although she expected a Pro plan.
2. "Upgrade" took her to the website's account page (https://www.lawfecta.co/account/upgrade), which showed freelancer plans, then for the test attorney "You currently have the best plan available", with the website's left menu showing. Members must never see that menu, and as much as possible must happen inside /dela.
3. Going to upgrade cost her the playbook work she had done in the conversation.
4. New numbers: paid attorney plans save documents without a limit, Free saves up to 10. Free gets 0 document exports a month.

## What was found
- The "3 of 3" was on the owner account (stacey@lawfecta.com). Its attorney workspace is on Attorney Free, set by the Lawfecta Team. The test attorney (stacey+test-attorney@lawfecta.com) is on Attorney Pro with 8 of 50 saved and was never blocked. The limit check itself worked as built.
- The owner's website membership is Freelancer Free (website plan 3). The website has one membership per account, so its upgrade page offered freelancer plans to an attorney workspace.
- The test attorney's website plan is "Test account (hidden)" (website plan 18). The website has no upgrade set up for it, so it said "best plan available". That page has no form, and the widget that hides the left menu only worked on a page with a form.
- Every "Upgrade" button in Dela AI opened the website in the same tab. The page the member was working on was replaced. The conversation was still saved in Dela AI, but nothing said so, and the member had to find it again.

## Who
Attorneys on every plan (the limits and the pop-ups are on the attorney side). Freelancers and agencies for the Subscription page and the plan review. The Lawfecta Team for accounts whose plan the team set.

## What
- Every "Upgrade" button opens the plans of the member's own workspace inside Dela AI: Subscription, "Compare Plans" (dela?tab=subscription&sub=compare), in a new tab. The page they were on stays as it is.
- The pop-up "Limit reached" says the plans open in a new tab and that nothing is lost. The conversation says it is saved and how to continue ("Generate playbook now" again).
- The website is reached only from the plan review ("Continue to the Lawfecta website", new tab), as before.
- A member whose Dela AI plan was set by the Lawfecta Team (the owner's workspaces, test accounts, a plan given by hand) is not sent to the website, which cannot change that plan and may offer the other side's plans. The review and the Subscription page show "Contact the Lawfecta Team" instead.
- Website widget DELA-No-Website-Dashboard 1.2.0: the left menu is hidden on every /account page, also one with no form.
- Attorney plan numbers: Saved documents Free 10, Plus, Pro and Business no limit. Document exports per month Free 0, Plus 15, Pro 30, Business no limit.

## Where
app/dela-app.js (upgradeButton, upgradeHref, limitPopup, dwGenerate, planChangeReview, subscriptionView), widgets/DELA-No-Website-Dashboard.html, migrations 0340 (plan numbers) and 0341 (help articles), config/decisions.json.

## When
The numbers apply from the release. An attorney on Free with more than 10 saved documents keeps them all; the newest ones above 10 are read-only, as the rule has been since step 9b. An attorney on Free who already exported this month can still download those documents again this month.

## Why
Upgrades are how Lawfecta earns. A member who hits a limit must reach the right plans in one click, on the right side, without losing work and without the website's own account pages.

## How it could go wrong
- A member with both workspaces: each workspace shows its own plans in Dela AI. The website can sell only the side of the website membership; the other side is set by the team.
- The website's upgrade page lists what the website is set up to offer for the member's current website plan. Dela AI cannot see or change that. A prompt for Stacey's website connector reads each plan's upgrade options and puts attorney plans with attorney plans and freelancer plans with freelancer plans.
- Two clicks on "Upgrade": two tabs with the same page, nothing else.
- Free at 0 exports: the export buttons stay and open "Limit reached" with the upgrade, a repeat download of a document exported earlier this month stays free.
- Old browser tab on the old code: its buttons still go to the website as before; nothing breaks.

## Help article
Revised, not new: the articles that state the saved documents limit and the Free exports (list in docs/handoff/release-step-123-upgrade-path-and-plan-limits.md). No switch: these are fixes and numbers Stacey gave.

## Settings and switches it uses
att.playbooks_saved, att.exports (plan features, config/decisions.json), usage.upgrade_url (the website's address, unchanged), usage_limits_enforced, exports.own_library_counts. No new switch.

## Questions to make it better (answered by Claude, Stacey can ask for a change)
1. Where does "Upgrade" go? Subscription, "Compare Plans", inside Dela AI, in a new tab. The website only from the review.
2. An account whose plan the team set: "Contact the Lawfecta Team", never the website. The owner changes her own plan in the admin area.
3. Do the new numbers apply to freelancers and agencies? No. Stacey's words were about documents (playbooks), which attorneys save. Freelancer Free already has 0 exports and an agency's Library has no limit.
4. Paid export numbers: unchanged (Plus 15, Pro 30, Business no limit).
5. Free with 0 exports: keep the buttons and show the upgrade, so the member sees what a paid plan gives.
6. Free with more than 10 documents: read-only above 10, nothing deleted (the existing rule).
7. The owner's attorney workspace stays on Attorney Free until Stacey says which plan she wants on it.
8. Can Dela AI open the website's checkout for one chosen plan? Not proven: the website's page for members who are logged in was not seen. It stays on the upgrade page until the connector report shows a direct address.

## Success looks like
- At a limit, "Upgrade" opens Compare Plans for the workspace's side in a new tab; the first tab still shows the work.
- The team-set account sees "Contact the Lawfecta Team" in the review, no website link.
- Attorney Free: 10 saved documents, export refused with the upgrade. Attorney Plus, Pro, Business: no saved documents limit.
- On https://www.lawfecta.co/account/upgrade the left menu is not shown, with or without plans to offer.
