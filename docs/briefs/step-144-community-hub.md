# Feature brief: the new Community, release 1 (layout and discussions)

Step: 144   Spec references: docs/briefs/community-hub-plan.md ("Release 1"), docs/audits/community-2026-12/AUDIT.md, the mockups in docs/mockups/community
Status: approved to build (Stacey 2026-12-23: "Start Release 1"). Acceleration mode: Claude answered its own questions below.

## Who
Attorneys, freelancers, agency owners, agency team members and the Lawfecta Team. Every plan. The Agency Owners Lounge is for the owner of an active agency.

## What
The Community page gets the layout of Stacey's mockups, and discussions get what they lack today.
- A heading with one line for the kind of member, a search box, and a row of links: "Overview", "Discussions", "Articles", "Events".
- "Overview": a welcome card with "Ask the Community" (and "Write an article" for freelancers and agencies), "Recent discussions" with "Latest", "Needs an answer" and "Solved", the newest articles, and on the right "Your spaces" and "Upcoming event". Attorneys also get "Discover member offerings" with "Member Services" and "Member Promotions".
- "Discussions": the spaces as buttons in a row, "Search this space", the three filters, and "New discussion".
- A discussion opens in a pop-up: the post, the replies, "Your reply" and "Post reply".
- New: the author can edit their own post or reply; the person who started a discussion can mark one reply as the answer, which makes the discussion "Solved"; a new space, "Agency Owners Lounge".
- "Blog" is called "Articles".
Done means: a member finds a discussion by search or filter, asks in the right space knowing who will read it, gets an answer, and marks it.

## Where
Dela AI, "Community" in the left menu: https://www.lawfecta.co/dela?tab=community. The left menu and the top bar do not change (Stacey 2026-12-23). No admin screen is added: the Team moderates in the same pop-up.

## When
A member opens Community. A reply notifies the discussion's author, as today. Marking an answer notifies the member who wrote it.

## Why
Members could not search, could not fix a typo, and could not tell answered questions from open ones. Agency owners had no room of their own. A Community that answers questions brings members back and gives attorneys and freelancers a reason to meet on Lawfecta.

## How it could go wrong
- A member reads a space that is not theirs: every list, search and pop-up asks the same access function on the server (dela_community_may). A discussion in a space the member may not read answers "not found", also by its link.
- An agency team member opens the Agency Owners Lounge: refused on the server; the space is not listed for them.
- An agency owner drops below Freelancer Business: the lounge closes for them; their posts stay.
- Editing to slip in contact details or client data: an edit goes through the same cleaning and the same sensitive-data check as a new post.
- Editing someone else's post, or a post the Team removed: refused.
- Editing to change what people already answered: the post shows "Edited", and the earlier text is kept (table community_edits) for the Team.
- Marking an answer in someone else's discussion: only the author of the discussion and the Team may. The marked reply must belong to that discussion and be visible. If the Team removes the marked reply, the discussion is no longer "Solved".
- Two clicks on "Post discussion" or "Post reply": one post (request_id, as today).
- Search with odd characters (%, _, quotes): treated as plain text.
- A member on hold: cannot post, reply or edit (as today for posting).
- The switch is off: the page is exactly today's page, with today's tabs.
- The website does not answer: Articles and Events show the last copy with its time, as today; discussions are not affected.

## Help article
"Community" (docs/help/articles/everyone/community.md) describes today's page and stays for members without the switch. A new article, "The new Community: ask, answer and find discussions" (slug community-hub, audience everyone, switch community_hub), ships with this release. When the switch goes to everyone, the old article is set to draft in that step.

## Settings and switches it uses
- New switch community_hub, off. Needs community on.
- New setting community.edits_per_day (30, status C, Claude 2026-12-23): edits one member may make in a day.
- Existing: community.topics_per_day (5), community.replies_per_day (40), master.page_size, the switches community, master_pages, article_editor.

## Questions to make it better (answered by Claude, acceleration mode)
1. Which links are in the row now? "Overview", "Discussions", "Articles", "Events". "Learning" (with Resources and My Programs), "Member Vault" and "Marketplace" arrive with releases 2 and 3, because a link to an empty page helps nobody. Events stands alone until Learning has more than one page.
2. What does "Needs an answer" mean? A discussion with no visible reply. "Solved" means its author marked a reply as the answer.
3. Who may mark the answer? The member who started the discussion, and the Lawfecta Team. They may change it or take it back ("Not the answer").
4. How long may a member edit? Any time, while the post is up. It shows "Edited". The earlier text is kept for the Team.
5. Who is in the Agency Owners Lounge? The owner of an active agency, in their Freelancer workspace, and the Lawfecta Team. Managers and team members are not.
6. Space names? As the mockups write them: "Everyone", "Freelancer Lounge", "Agency Owners Lounge", "Help with Lawfecta", and "Attorney Room" (kept, Stacey 2026-12-23: "KEEP"). The lines under them: "All Lawfecta members", "Freelancers and agencies", "Agency owners only", "Product questions and peer support", "Attorneys only".
7. Pop-up or page for a discussion? A pop-up, as in the mockups. The link in a notice still opens it.
8. "Improve with Dela AI" in the composer? Left out of this release. It spends AI actions and needs its own limits and brief.
9. What is left out until its own release? "Preferences", "Saved", "Save" on posts and the weekly digest card (2027); "Recommended resources" and "Resources" (release 2); the "Member Vault" card (release 3).
10. What does the search box search? Discussions (titles, text and replies) in the spaces the member may read, and articles. Its hint says "Search discussions and articles", so it promises only what it does.
11. "Write an article"? Shown to freelancers and agencies. It opens the article editor on the Profile, which already says who may write.
12. Old discussions? All 15 stay in their spaces. A discussion with no reply shows "Needs an answer".

## Success looks like
- With the switch off, every check of today's boards passes unchanged (new tests written before the build).
- With it on: each kind of member sees their own heading, spaces and cards; the lounge is closed to non-owners on the server; search and the three filters return only what the member may read; edit and "Mark as the answer" work for the right person and are refused for everyone else; the Team's "Remove" and "Put back" still work.
- One check file for Stacey's agent, grouped by login: test freelancer, test agency owner, test attorney, the owner, then "Check the results".
