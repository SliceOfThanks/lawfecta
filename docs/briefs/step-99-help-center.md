# Feature brief: Help Center (help docs for attorneys, freelancers and agencies)

Step: 99   Review it is built on: docs/help/EVALUATION.md   Article template: docs/help/TEMPLATE.md
Status: questions answered (Stacey 2026-11-29 for where, visuals, off features and order; the rest answered by Claude in acceleration mode, see below)

## Who
- Attorneys on every plan, including firms on Business with several seats.
- Freelancers on every plan.
- Agency owners and agency team members (freelancer Business plan).
- The Lawfecta Team, who write, edit and publish the articles.

## What
Members learn each feature from a full article: what this guide covers, what the feature is, why to use it, how to use it with annotated screenshots, the goal, and how to use it to full capacity. Done means a new member can go from sign-up to a first hire (attorney) or first payout (freelancer) using only the Help Center, and Ask DELA answers "how do I" questions from the same articles.

## Where
- DELA Help page (/dela?tab=help) becomes the Help Center: search, "Start here" for the member's side, journeys, articles by feature, glossary, FAQ.
- "Learn more" on each page header and inside each help tip opens the right article in a side panel, without leaving the page.
- Ask DELA and the DELA guide's typed questions use the published articles to answer.
- Admin area: a new Help tab to write, preview, publish and restore articles, with each article's state in words.

## When
- An article shows when it is Published and its feature's switch is on for that member.
- Screenshots are retaken by the test run each release; an article whose screen picture changed is listed for a wording check.
- A daily check puts on "Needs attention": a switch that is on with no published article, and an article that has not been checked for 6 months.

## Why
- Members onboard faster and use more of DELA (more documents, gigs, hires, repeat work), which is how Lawfecta earns fees and keeps plans.
- Fewer questions to the Lawfecta Team.
- Ask DELA stops guessing about DELA's own features.

## How it could go wrong
- An article shows a feature that is off: blocked by the switch rule, with a test.
- An attorney sees freelancer or agency money rules, or a team member sees agency money: articles are filtered by side and role; agency money articles are owner only.
- A wrong number (fee, limit, days): numbers are placeholders read from settings when the article is shown, never typed into the text.
- Screenshots show real member data: pictures are taken only from test accounts and sample members, with names blurred.
- Someone pastes a script or a link to a harmful site into an article: the article text is rendered as elements, never as raw HTML; links must be https; only the Lawfecta Team can edit.
- Two editors save at once: each save is a new version; the second save is refused if the version moved, and offers to reload.
- Ask DELA answers from an article that is hidden for this member: only articles the member can see are given to the AI.
- Article out of date after a release: the screenshot change list and the 6 month check catch it.

## Settings and switches it uses
- Switch help_center (off; on for the access list first).
- Setting help.review_months (6), help.ai_articles_max (3 articles given to Ask DELA per question).
- Every feature switch, through each article's switch field.
- Numbers shown in articles come from config/decisions.json and admin settings.

## Questions to make it better (with answers)
1. Where do members read help? Stacey: inside DELA.
2. Which visuals? Stacey: annotated screenshots and flow diagrams.
3. Off or unfinished features? Stacey: hide until switched on, and explain how an article gets switched on. Answer: each article names its feature's switch; turning the switch on shows the article to the same people at the same moment. The admin Help tab shows "Hidden: waiting on switch ..." with a button to that switch, and every new feature brief includes its help article.
4. Delivery? Stacey: in waves (Help Center plus Everyone articles, then Attorneys, then Freelancers, then Agencies with journeys and FAQ).
5. Who can edit articles? Claude: the Lawfecta Team owners and admins only; every save is kept as a version.
6. Is Help public for people who are not members yet? Claude: not now. Members only, signed in. A public copy can be added later.
7. Video? Claude: not in this step. An article can hold a YouTube, Vimeo or Loom link later, using the document editor's video block.
8. Feedback on articles? Claude: yes, "Was this helpful? Yes / No" with an optional short note, shown to the Team on the Help tab.

## Success looks like
- Attorney: opens Help, sees attorney articles only, searches "post a gig", follows the article with its pictures, posts a gig; "Learn more" on Projects opens the same article.
- Freelancer: sees freelancer articles only; "Set up payouts" matches the Earnings screen; asks Ask DELA "how do I get paid" and the answer follows the article and links it.
- Agency owner: sees agency articles including the fee split; a team member does not see agency money articles.
- Owner (admin): edits an article, publishes it, sees it as a member at once without a release; restores the earlier version; sees "Hidden: waiting on switch" for an off feature, turns the switch on for the access list, and the article appears for an access list member.
- Misuse: a member opens the address of an article for another side and gets "This article is for attorneys"; script text in an article shows as plain text; a hidden article is never quoted by Ask DELA.

## Last piece (2026-11-29): "Learn more" inside the "?" tips
Who: every member who opens a "?" tip. What: the tip keeps its few sentences and adds "Learn more", which opens the full guide in the help panel beside the page. Where: every tip built from D.HELP (D.term) and the proposal allowance tip on Work. Why: a tip explains a word; the guide explains the feature. How it could go wrong: a tip offering a guide the member may not open (the other side's, an agency role they lack, a feature that is off); a tip naming a guide that does not exist. Both are handled: the tip offers only guides in the member's own Help Center list, and tools/help_seed.py --check fails on a missing guide.
Questions answered in acceleration mode: Open in the side panel or the full Help Center? The panel, so the member stays on the page (it has "Open in Help Center"). Which guide when several fit? The first one this member can see, from a list in the code, best first. Help Center off? The tip is as before.
