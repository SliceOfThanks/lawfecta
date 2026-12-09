# Feature brief: hidden test accounts

Step: 111   Spec references: step 95 (test members, docs/briefs/step-95-test-members.md), CLAUDE.md "Owner" (agent tests), docs/tests/AGENT-RULES.md
Status: questions answered by Claude in acceleration mode (Stacey 2026-11-19), building

## Who
- The agents that test DELA for Stacey (ChatGPT and Claude), who log in as test accounts on the live site, www.lawfecta.co.
- Every real member, attorney or freelancer, on every plan: they must never see a test account or anything it made.
- The admins: Stacey (owner), and Michelle's two accounts (michelle@teamlawfecta.com, hello@teamlawfecta.com). They see test accounts as they are, so they can check a test.

## What
Stacey 2026-12-09: "I need to ensure we have a test account(s) that the ChatGPT can test as needed, but DOES not show up to users except admin accounts (stacey, michelle, hello@teamlawfecta)." Then: "We don't need a map. They only see each other in recommendations and the talent directory. They shouldn't be recommended because they are test accounts."

A small set of permanent test accounts that:
- never show to a real member in the Talent directory or in any recommendation: a gig's recommended freelancers, "Recommended gigs" and "Open gigs" on Work and Home, and the "A new gig fits you" alerts;
- see only each other and the admins in those same places, so a test freelancer is recommended only the test attorney's gigs, and a test attorney finds only test freelancers;
- cannot move money and have their license, LinkedIn and business checks passed by DELA (step 95), with no end date;
- get their DELA workspace and plan from the entry, so the website can keep them on a plan of their own that its member search does not show.

Done looks like: a real member finds none of them in Talent or recommendations; an admin sees them; a check file names only these accounts and the owner.

## Where
- Database, migration 0240_hidden_test_accounts: tables `test_accounts` and `test_viewers`; the rule `dela_can_see(viewer, other)`; `dela_test_member` also answers yes for a test account; the entry gives the workspace and plan at first sign-in (`dela_test_account_apply`, called by the step 95 trigger).
- The five places patched with the rule: `dela_talent_search` (Talent), `dela_gig_match_refresh` and `dela_gig_matches` (a gig's recommended freelancers), `dela_work` (Recommended gigs and Open gigs, also used by Home), `dela_gig_alerts_send` (gig alerts).
- Marking: `dela_test_account_add(email, website member id, plan, note)`, `dela_test_account_remove(id)`, `dela_test_viewer_set(website member id, on, note)`. Claude runs them on Stacey's word; no admin screen in this step.
- Website (www.lawfecta.co): the four accounts are made by Stacey's website connector on a membership plan that is not searchable.
- Tests: supabase/tests/hidden_test_accounts_test.sql.

## When
From the moment the owner marks the account until she unmarks it. No end date: these are the standing accounts every check file uses.

## Why
The live site is the only site, and checks run on it. Since 2026-12-01 the check files named test accounts that no longer existed. Stacey needs accounts that always work for an agent and never confuse, contact or mislead a real member.

## How it could go wrong
- **A test account shows somewhere else** (a gig page opened by link, the Community, an old message). Out of scope by Stacey's choice: she named Talent and recommendations. Nothing in those other places lists members to strangers.
- **An old recommendation was stored before the account was marked.** The lists that show stored matches (the attorney's recommended freelancers, Work) check the rule when they read, not only when the match was made.
- **A real member is marked by mistake.** Only Claude marks, on Stacey's word; each change is in the audit log; unmarking brings the account back at once.
- **A stranger signs up first with a listed email.** The entry serves the first website account that arrives with it and no other. The emails are Stacey's own plus-addresses and are not published.
- **The website lists the account.** The connector puts the accounts on a plan whose members are not searchable and reports the setting back.
- **Money**: a test account can never pay or set up payouts (step 95 guard).

## Help article
None: members never see this, and nothing changes on a member's screen. Recorded in docs/tests/AGENT-RULES.md for the people who write check files.

## Settings and switches it uses
- No business number and no switch: hiding is always on for a marked account.
- Admins who see test accounts: the Lawfecta Team (staff roles: Stacey) and the list `test_viewers` (Michelle's accounts 2386 and 2387, on Stacey's word of 2026-12-09).

## Questions answered by Claude (acceleration mode)
1. Should test accounts see members in Talent and recommendations? **No, only each other and the admins** (Stacey's words: "they only see each other"). A test then never recommends a real gig to an agent or a test freelancer to a real attorney.
2. Do admins see test accounts in their own member screens? **Yes**, so Stacey can check a test as a member would.
3. Does a test account keep step 95's behaviour? **Yes, for as long as it is marked**, with no 30-day end.
4. Michelle is not on the Lawfecta Team in DELA. How is she an admin viewer? **A short list of viewers**, separate from Team roles, so it gives her no other power.
5. How many accounts? **Four**: test attorney (Attorney Pro), test freelancer (Freelancer Pro), second test freelancer (Freelancer Free, for plan limits), test agency owner (Freelancer Business).
6. Which emails? **stacey+test-attorney@lawfecta.com, stacey+test-freelancer@lawfecta.com, stacey+test-freelancer2@lawfecta.com, stacey+test-agency@lawfecta.com.** They reach Stacey's inbox, so she sets each password with "Forgot password" and no password goes through a chat.
7. The old test and sample people still in DELA (no website account any more)? **Marked as test accounts too**, so their open test gigs and sample profiles stop being recommended to real members.
8. An admin screen to mark accounts? **Not in this step**: four accounts, marked once by Claude. A screen can follow if Stacey wants to do it herself.

## Success looks like
- A real member (a database test person) finds no test account or test gig in any place below; an admin and a test account do.
- Every action from a test account toward a real member, and from a real member toward a test account, answers "not_found".
- The owner marks and unmarks an account in the admin area; the audit log has both.
- The check file (owner login plus the test accounts) passes on www.lawfecta.co.

