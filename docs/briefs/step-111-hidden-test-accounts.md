# Feature brief: hidden test accounts

Step: 111   Spec references: step 95 (test members, docs/briefs/step-95-test-members.md), CLAUDE.md "Owner" (agent tests), docs/tests/AGENT-RULES.md
Status: questions answered by Claude in acceleration mode (Stacey 2026-11-19), building

## Who
- The agents that test DELA for Stacey (ChatGPT and Claude), who log in as test accounts on the live site, www.lawfecta.co.
- Every real member, attorney or freelancer, on every plan: they must never see a test account or anything it made.
- The admins: Stacey (owner), and Michelle's two accounts (michelle@teamlawfecta.com, hello@teamlawfecta.com). They see test accounts as they are, so they can check a test.

## What
Stacey 2026-12-09: "I need to ensure we have a test account(s) that the ChatGPT can test as needed, but DOES not show up to users except admin accounts (stacey, michelle, hello@teamlawfecta)."

A small set of permanent test accounts that:
- never show to a real member: not in Talent, matches, gig lists, gig pages, the Community, profiles, reviews, counts, notices or emails;
- see only each other and the admins, so a test never reaches a real member: a test freelancer finds only the test attorney's gigs, and a test attorney finds only test freelancers;
- cannot move money and have their license, LinkedIn and business checks passed by DELA (what step 95 already does for listed test members), with no end date;
- are hidden on the website too (the website's member search and profile pages), through a website plan whose members are not searchable.

Done looks like: a check file names only these accounts and the owner; a real member, logged in, can find none of them anywhere; an admin sees them, marked "Test account".

## Where
- Database: a new migration (table `test_accounts`, one rule `dela_can_see(viewer, other)` used by every list and every action that names another member; `dela_test_member` also answers yes for a test account, so step 95's checks, payment block and "staff" switches apply).
- Server: every route listed under "Places covered" below.
- Admin area: MEMBERS, People: the line "Test account" on a person, and the owner's "Make test account" / "Stop being a test account" buttons. "Admins who see test accounts" in the same place.
- Website (Brilliant Directories, www.lawfecta.co): one membership plan "Test account (hidden)", not searchable, not on the sign-up or pricing pages. Done through Stacey's website connector.

## When
From the moment the owner marks the account until she unmarks it. No end date: these are the standing accounts every check file uses.

## Why
The live site is the only site, and checks run on it. Since 2026-12-01 the check files named test accounts that no longer existed. Stacey needs accounts that always work for an agent and never confuse, contact or mislead a real member.

## How it could go wrong
- **A list is missed** and a test freelancer appears in a real attorney's Talent search. The rule sits in one function, and a test (supabase/tests and tests/pw) logs in as a real member and looks in every place listed below.
- **A test account reaches a real member by id** (an old link, a gig id typed by hand, a message to a person id). Every action that names another member checks the same rule and answers "not_found", as if the member did not exist.
- **A real member reaches a test account by id** (an old profile link). Same answer: "not_found".
- **Counts give it away** ("12 freelancers match"). Counts use the same rule.
- **Emails and notices**: a test account's action can only reach test accounts and admins, so no real member gets one.
- **An admin who is also a member** (Stacey has an Attorney and a Freelancer workspace) sees test accounts in her own lists too. That is wanted: she checks the tests.
- **A real member is marked by mistake.** Only the owner can mark, the person's name and email show before she confirms, each change is in the audit log, and unmarking brings everything back.
- **The website shows the account.** The website plan is not searchable and has no public profile page. The connector reports the plan's settings back.
- **Money**: a test account can never pay or set up payouts (step 95 guard).

## Help article
None for members: they never see this. The admin Guide gets a short section "Test accounts" (what they are, who sees them, how to mark one).

## Settings and switches it uses
- No business number. No switch: hiding is always on for a marked account (an open decision that would show test accounts to members is not a choice to leave open).
- Who counts as an admin viewer: the Lawfecta Team (staff roles) plus the list `test_viewers`, set by the owner in the admin area. Seeded on the site with Michelle's two accounts on Stacey's word of 2026-12-09.

## Questions answered by Claude (acceleration mode)
1. Should test accounts also see only each other, or the whole site? **Only each other and the admins.** A test then never sends a proposal, message or invitation to a real member, and the agent's lists are short and predictable.
2. Do admins see test accounts in their own member screens (Stacey's Attorney and Freelancer workspaces)? **Yes**, marked "Test account", so she can check a test as a member would.
3. Does a test account keep step 95's behaviour (checks passed by DELA, no payments)? **Yes, for as long as it is marked**, with no 30-day end.
4. Michelle is not on the Lawfecta Team in DELA. How is she an admin viewer? **A short list "Admins who see test accounts"**, kept by the owner, separate from Team roles, so seeing test accounts gives her no other admin power.
5. How many accounts? **Four**: a test attorney (Attorney Pro), a test freelancer (Freelancer Pro), a second test freelancer (Freelancer Free, to test plan limits), and a test agency owner (Freelancer Business, owns an agency). Stacey creates them on the website with her connector; DELA marks them when they first log in.
6. Which emails? **stacey+test-attorney@lawfecta.com, stacey+test-freelancer@lawfecta.com, stacey+test-freelancer2@lawfecta.com, stacey+test-agency@lawfecta.com.** They reach Stacey's own inbox, so she sets each password herself with "Forgot password", and no password goes through a chat.
7. What happens to the old test data (people 687, 688, 703 to 719)? **Left alone** in this step. Their website accounts are gone, so nobody can log in as them; they are marked as test accounts so their old gigs and profiles stop showing to real members.

## Success looks like
- A real member (a database test person) finds no test account or test gig in any place below; an admin and a test account do.
- Every action from a test account toward a real member, and from a real member toward a test account, answers "not_found".
- The owner marks and unmarks an account in the admin area; the audit log has both.
- The check file (owner login plus the test accounts) passes on www.lawfecta.co.

## Places covered
(Filled from the inventory of the code, below.)
