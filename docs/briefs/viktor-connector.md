# Feature brief: Dela AI in Slack and Microsoft Teams with Viktor

Step: not numbered yet. The number is taken from the released code on the day the build starts (the newest step was 143 on 2026-12-23), so it cannot collide with another chat.   Spec references: step 2b (docs/briefs/step-2b-mcp-connector.md), security and sensitive data (docs/briefs/step-6d-security-sensitive-data.md)
Status: draft. Stacey asked for the research and this brief on 2026-12-23 ("do not build only plan", then "Write Viktor brief"). Nothing is built. Phase 1 starts on her word.

Written against the code the site runs (commit 8b6e207d, step 143), not against main.

## What was researched, and what is still unknown
Viktor (www.viktor.com) is an AI assistant a company adds to its Slack or Microsoft Teams. People mention it in a channel and it does work in the tools the company connected. It remembers the workspace, runs tasks on a schedule (for example a daily report), and holds sensitive actions for approval. It has a page for legal teams and built-in connections to Clio and Lawmatics.

Confirmed from Viktor's own documentation, as shown in search results:
- Viktor connects to any remote connector by its address ("MCP Server integration"). It must be reachable over HTTPS. Viktor works out the sign-in method by itself when the address is pasted.
- A workspace admin can turn off "Connect new integrations" for members.
- Viktor also has its own API and its own connector for other apps to send it work. API keys need a paid Viktor plan, and each run spends the workspace's credits.
- Viktor has a referral program that pays 15% on referred customers.

Not confirmed (this chat could not open www.viktor.com, only search results):
- U1. Whether a custom connection is shared by everyone in the Viktor workspace or belongs to the person who added it. Viktor's built-in connections are shared by default.
- U2. The price today. Reviews say a free tier with starting credits, and a paid plan at $50 for 20,000 credits or $100 for 40,000 credits a month.
- U3. How long Viktor keeps what it reads, and what its memory stores from a connector's answers.
- U4. Whether Viktor has a way for an outside product to be listed as a named integration.

Phase 1 exists to answer U1 to U3 before any member sees the feature.

## Who
- Attorneys, firm owners and staff whose firm uses Slack or Teams with Viktor.
- Freelancers and agency owners who use Viktor in their own workspace.
- All plans that have the connector today. Each side sees only its own tools and data, as in ChatGPT and Claude.
- Lawfecta Team: turns it on, sees connections and usage, can cut off any connection.

## What
The member connects Dela AI to Viktor once. After that they ask Viktor about their Dela AI work from Slack or Teams, and Viktor can bring it to them on a schedule.

Attorneys:
- "Which of my gigs have new proposals? Compare them."
- "Draft a gig from my client intake playbook."
- "Every Monday at 9, post what my freelancers finished and what is waiting on me."
- "Draft a reply to the last message on the billing job." The draft is saved in Dela AI to check and send.

Freelancers and agencies:
- "What work is due this week across my clients?"
- "Draft a proposal for this gig."
- A morning summary of new messages and meetings.

Done looks like: the member gets the same answers and drafts they get in ChatGPT or Claude, from the place their team already talks, and regular updates arrive without logging in.

Viktor uses the connector Dela AI already has (step 2b). The same tools, the same sign-in with the Lawfecta login, the same rules. Reading and drafting only. Money, hiring and signing stay on the Dela AI website.

Three phases:
1. Prove it. Connect Dela AI to a free Viktor workspace with a test account. No member sees anything. Answers U1 to U3.
2. Release behind a switch that is off. The screen changes under "Where", the help article, the check file.
3. Later, only if members use it: ask Viktor for a named Dela AI integration (U4) and join the referral program.

Not in this feature: Dela AI sending work to Viktor through Viktor's API. Each member would have to give Dela AI a Viktor key from a paid plan, every run would spend their credits, and Dela AI would hold one more secret.

## Where
- Dela AI, Settings, AI options, the card "Use Dela AI in ChatGPT and Claude": a third way to connect, "Slack or Teams with Viktor", with the same connector address and Viktor's own short steps. Shown only when the switch is on.
- The approval page (the page that asks the member to approve a connection): when the app asking is Viktor, a notice about shared workspaces (see "How it could go wrong", first point) and the sensitive data notice.
- The list of connected apps on the same Settings card: a Viktor connection is named "Viktor", with "Disconnect".
- Admin area, the Connected AI tab: Viktor connections are named and counted on their own line.
- No new website page, no widget change, no email.

## When
- Starts when the member pastes the connector address into Viktor and approves on Dela AI's page.
- Every call is checked like a website action: signed in, on the access list, not on hold, plan allows it, not paused.
- Ends when the member clicks "Disconnect", their access is removed, the Lawfecta Team cuts it off, or the connection goes unused for the connector's set number of days.
- A scheduled report in Viktor calls the connector each time it runs, with no person present.

## Why
- For the member: delegated work stays in view. ChatGPT and Claude wait to be asked; Viktor can post the update. Viktor also reaches the firm's other tools, so one request can read a matter in Clio and draft the matching gig in Dela AI.
- For Lawfecta: more gigs, proposals and replies, a reason to keep a paid plan, and a line for marketing ("Dela AI works in ChatGPT, Claude, Slack and Teams"). The cost is low because one connector serves all of them.

## How it could go wrong
- A shared connection (U1). If Viktor shares a custom connection with the whole workspace, anyone in the firm's Slack could ask Viktor to read the connecting attorney's messages, gigs and proposals. If Phase 1 shows it is shared: the approval page says so in plain words and asks the member to confirm, the help article shows how to keep the integration private in Viktor, and the feature opens to the access list only until the wording is reviewed. If Viktor cannot keep it private at all, the feature stays off.
- Answers posted in a public channel. Viktor answers where it was asked. The help article tells members to ask in a private channel or a direct message.
- Data leaves Dela AI. What Viktor reads sits with Viktor and its AI providers under the firm's own Viktor terms, and may be kept in Viktor's memory (U3). The approval page and the tool descriptions repeat the sensitive data notice. Sensitive data is never in Dela AI to begin with.
- Text in a document tells Viktor to do something. Dela AI offers Viktor reading and drafts only. Nothing is sent, posted, signed or paid from there.
- Scheduled reports call too often. The connector's per-member call limit applies. A report over the limit gets a plain "try again later" answer, and the website keeps working.
- The same request arrives twice. Every saving action already has a one-use key, so it happens once.
- A member leaves the firm or loses access. Their connection stops at the next call, as for ChatGPT and Claude.
- An attorney and a freelancer side on one login. One connection is tied to one side, as today.
- Viktor changes how it connects. The connector follows the open standard. The check file is run again when the connector's tools change.
- Someone pretends to be Viktor to get the friendlier screen. The name an app gives itself is only used for labels and notices. It never loosens a rule.
- Viktor is down. Nothing in Dela AI depends on it.
- An outage on Dela AI's side or the emergency pause on the "connector" area: Viktor gets a plain message and nothing else is affected.

## Help article
- Title: "Use Dela AI in Slack or Teams with Viktor". Audience: everyone. Plans: every plan that has the connector. Switch: the new switch below.
- It covers: what Viktor is and that it is a separate paid product from another company, connecting step by step, requests to copy, how to set a weekly report, keeping the connection private, asking in a private channel, and disconnecting.
- The article "Use DELA from ChatGPT or Claude" gets one line that points to it.
- Written with the build and hidden until the switch is on.

## Settings and switches it uses
- New switch viktor_connector (off, staff, access list, everyone). It only shows or hides the Viktor card, notice and article. The connector itself stays under mcp_connector.
- Existing: mcp_connector, mcp.name, the connector's calls per minute per member, its unused-days limit, the pause area "connector". Exact setting names are read from the released code at build time.
- No new business number. If the call limit has to change for scheduled reports, the new number is proposed to Stacey and waits for her word.

## Questions to make it better
Claude's recommended answer follows each one. Stacey can change any of them.
1. Is Viktor worth the work before a member asks for it? Recommended: run Phase 1 now (it is a test, not a build) and build Phase 2 only if it passes.
2. Who creates the Viktor workspace for the test? Recommended: Stacey creates a free one and adds it to a Slack workspace she owns. Claude does not create accounts in her name. Needs Stacey.
3. Which account connects in the test? Recommended: stacey+test-attorney@lawfecta.com, then stacey+test-freelancer@lawfecta.com, so no real work is read by Viktor.
4. Which plans get it? Recommended: the same plans as the ChatGPT and Claude connector.
5. May Viktor post or send in Dela AI? Recommended: no. Read and draft only, same as today.
6. If the connection is shared with the whole workspace (U1), open it anyway? Recommended: only with the notice and the member's confirmation, and to the access list first.
7. Name on screen: "Slack or Teams with Viktor"? Recommended: yes. The member knows Slack and Teams before they know Viktor.
8. Join Viktor's referral program and ask for a named integration? Recommended: after Phase 2 is open and members use it. Needs Stacey, it is a business agreement.
9. Mention Viktor in marketing before the lawyer's review of the data notice? Recommended: no.

## Success looks like
Phase 1 (by Claude and Stacey, in the test workspace):
- Viktor accepts the connector address and opens Dela AI's approval page.
- After approval, Viktor lists the test attorney's gigs and saves a reply draft that appears in Dela AI.
- A second person in the Slack workspace asks Viktor the same question. The result answers U1.
- A scheduled report runs twice and stays under the call limit.
- "Disconnect" in Dela AI stops Viktor at the next request.
- A written answer to U1, U2 and U3 is added to this brief.

Phase 2 (the check file, grouped by login):
- Freelancer: the Viktor card shows only with the switch on, a freelancer connection sees no attorney tools, a draft proposal is saved once when asked twice.
- Attorney: the approval page shows the shared workspace notice and the sensitive data notice when Viktor asks, the connection is listed as "Viktor", "Disconnect" works.
- Owner (admin area): the Connected AI tab counts Viktor connections on their own line, cutting one off stops it, the pause on "connector" stops Viktor while the website works.
- Check the results: with the switch off, no card, no notice and no article for any login.
