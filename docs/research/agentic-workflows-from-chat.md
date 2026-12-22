# Agentic AI workflows from the Dela AI chat: evaluation and plan

Written 2026-12-22. Research and planning only. Nothing was built, released or changed on the site.

Stacey's question (2026-12-22): when a member is chatting with Dela AI and an automation opportunity shows up, can Dela AI create an agentic AI workflow for that member, so they can build, evaluate, test and deploy it on Lawfecta?

Read from: the code the site runs (release record 65, commit ba33fbdf, read through branch claude/bold-brown-ve6xjx), docs/specs 00 to 05, docs/PLAN.md, config/decisions.json, docs/briefs/step-4d-guided-setup-delegate-automate.md.

## The answer

Yes, it can be done, in stages. The first stage is small and low risk. The full version (an agent that acts in a member's outside tools on its own) depends on two things Dela AI does not have today: connections to those tools, and an approved way to handle client data.

## What Dela AI has today

- The chat already notices this kind of thing. Its rules say that when it sees double entry, a manual copy between tools, a hidden decision or a missing check, it may offer one improvement.
- "Automate or delegate" (step 4d) finds steps to automate in an approved document, and estimates the hours saved each month. Its "Automate" answer only names a tool, or offers "Hire a freelancer to set it up". Nothing runs.
- SOP steps already hold what an automation needs: the tool, the menu path, the minutes, the role, the trigger and the "Attorney decides" mark.
- A background job queue that runs every minute, retries, and has an unused "waiting for approval" state.
- Outgoing webhooks, sealed storage for members' AI keys, AI action counting, switches, an emergency pause and an audit log.
- The connector for ChatGPT and Claude has 20 or so typed, permission-checked actions (read and draft only). These are the best base for the actions an agent may take.

## What is missing

- The chat cannot take actions. It only writes text and cards.
- Dela AI has no connection out to a member's tools (Clio, Gmail, Outlook, calendars, Drive). "Connected apps" on the AI options screen means ChatGPT and Claude connecting in.
- There is nowhere to store a workflow, its versions or its runs, and nothing that runs steps.
- There is no approval inbox, no test run, no scoring of results, no spending cap per run, and no plan limit for automations.

## What the specs say

- Spec 04 (Phase 2, Agentic Operations and MCP) already describes agents with this flow: choose a role, see its job description, set what data it may use, set its freedom and budget, do a dry run on sample data, inspect what it would do, activate. Everything with real consequences starts switched off.
- Spec 04 has a catalog of nine roles that Lawfecta defines. It does not cover Dela AI spotting an opportunity in a chat and building a custom agent for it. That is new and needs Stacey's decision.
- Approval: "Approval binds exact action/target/amount/content version and expires." A "looks good" in the chat cannot switch an automation on.
- Never: legal judgment, signing for someone, unlimited spending, messages to clients the attorney did not see, reuse of one client's information for another.
- Proposed test bar before real use: right at least 95% of the time on low-risk test cases.
- Rollout order: dry run first, then human approval of every action, then narrow standing permissions, then more only with evidence.
- Spec 01: the AI may not define its own tools. It picks from a fixed list that Lawfecta wrote.
- Spec 00: Phase 2 is conditional. Confidential client data stays out until a separate security and legal approval (open item O-07). No separate AI credit purchases at launch.
- Step 4d, Stacey 2026-11-06: the review never runs on its own, because each review uses AI actions. An offer in the chat that costs nothing until the member clicks seems to fit, but it is her call.
- Selling agents made by members or outside developers is deferred in specs 03, 04 and 05.
- A mismatch to settle: docs/MVP_OVERVIEW.md and docs/PLAN.md describe Phase 2 as "connect the tools members already use". Spec 04 describes it as agents. This plan treats them as one track.

## How it would work for a member

1. Spot. During a chat, Dela AI shows a card: what repeats, how often, how long it takes, the estimated hours saved each month. Showing the card is free.
2. Build. The member clicks. Dela AI asks a few questions and writes the workflow: what starts it, each step, what it may read, which actions it may take, which steps need a person, and its spending cap. It is saved as a versioned document.
3. Evaluate. Dela AI writes test cases from the SOP and the member's own examples, runs the workflow on them, and scores each result against the "Finished when" rules. The member sees the score and the failures.
4. Test. A dry run on recent real items shows exactly what it would have done. Nothing is sent or changed.
5. Deploy. The member approves that exact version on the website. At first every action waits for approval in one inbox. A stop button is always there.
6. Watch. An activity page shows each run, what was approved or changed by hand, and the cost. A weekly summary reports time saved.

## Stages

**Stage 0: spot it and write the blueprint (small, low risk)**
- The chat card, plus an "automation blueprint" document.
- Three ways forward from the blueprint: "Hire a freelancer to set it up" (exists), a build brief the member takes to their own tool (Zapier, Make, Clio's own automations), or "Run it in Dela AI" when stage 1 exists.
- Needs no new connection and no client data. It also creates gigs.

**Stage 1: agents that work inside Lawfecta only**
- Uses only what Dela AI already holds: documents, gigs, proposals, messages, meetings, recurring work.
- Every output is a draft or a proposed action that the member approves.
- Good first candidates: a weekly delegation summary, follow-ups after a meeting, a gig draft when a recurring task is due, a check of each new proposal against the scope, a reminder when an SOP has not been reviewed.
- Includes the evaluate, test, deploy and watch steps above.

**Stage 2: read from the member's tools**
- Calendar and practice management first, read-only, as docs/PLAN.md already says.
- Needs the confidential data decision (O-07).

**Stage 3: act in the member's tools**
- Each action approved, then narrow standing permissions.
- Delete actions never requested.

## What would run the agents

| Option | For | Against |
|---|---|---|
| Our own runner on the existing job queue, with the AI choosing from a fixed list of Lawfecta actions | Fits the current setup. Works with Lawfecta's key and members' own OpenAI or Anthropic keys. The approval state already exists. Full control of logs and data. | We build the step runner, approvals, caps and test scoring. Each step must be its own job (a worker run lasts 50 seconds). Needs its own lane so it never delays email or payments. |
| Anthropic's hosted agents (Claude Managed Agents) | Schedules, pause for approval, a hard dollar cap per run, versioned agents and a built-in grader that reworks a result until it meets a rubric. Much less to build. | Beta. Claude only. Run history is stored at Anthropic until deleted, and it is not available under zero data retention or HIPAA terms, so it needs the legal review before any client data. Billed for running time (about $0.08 an hour) on top of AI usage. |
| The member's own automation tool (Zapier, Make, their practice software) | Nothing to run or secure at Lawfecta. Works today as the stage 0 route. | Lawfecta cannot test, watch or improve it. |

Recommendation: the member's own tool as a stage 0 route; our own runner for stage 1, because stage 1 steps are mostly fixed rules with AI only where reading or writing is needed; look at the hosted option again at stage 2, after the data review.

## Risks

- Unauthorized practice and supervision. The agent must never make a legal call. Keep the "Attorney decides" rule enforced by code, and let only an attorney approve and activate.
- Client data. Most real firm automations (intake, billing, email) touch it. Stage 1 avoids it. The sensitive data checks run today only on what a member types or uploads; a runner needs them on what it reads and writes too.
- Instructions hidden in documents or messages. Treat everything the agent reads as content. Check every action in code.
- Cost. A run is several AI calls. A Free plan's 25 actions a month would be used up within days. It needs its own limits and a cap per run.
- Doing something twice. Every action needs a key that makes a repeat harmless, as money actions have now.
- More work for the attorney. Spec 04: "A high number of autonomous actions is not a success metric if the attorney spends more time correcting them." Measure edits and rejections.
- Lawfecta's own business. An automated step is a step no freelancer is hired for. Pairing every automation with "Hire a freelancer to set it up" and to maintain it keeps the marketplace in the loop.

## Decisions for Stacey, each with a recommendation

1. May Dela AI build a custom workflow for one member, or only offer roles from a Lawfecta catalog? Recommended: custom, assembled only from actions and triggers Lawfecta defines.
2. May the chat show the opportunity card without being asked? Recommended: yes, and it costs nothing until the member clicks.
3. Which stage first? Recommended: stage 0, then stage 1.
4. Data in stage 1. Recommended: only what Dela AI already holds, with the existing sensitive data rules.
5. Who can switch an automation on. Recommended: attorneys for a firm; managers can prepare one. Freelancers for their own workspace.
6. Which plans, and the limits (active automations, runs a month, cap per run). Recommended: build it with settings that are off, measure real cost in a pilot with the Lawfecta Team, then set the numbers.
7. Freelancers. Recommended: the same feature on their side for their own work (proposals, updates, opportunities), with separate limits, and "automation setup" as a service they can sell. No selling of agents.
8. The test bar before an automation may be switched on. Recommended: 95% on its test cases and one clean dry run.
9. What the feature is called on screen.

## If Stacey says go

- A feature brief first (docs/briefs), with these questions and her answers. The step number is taken at that time: the highest in use on 2026-12-22 is 143, and other chats reserve numbers.
- Stage 0 touches the chat rules, the chat card and one new document type. It needs one switch and a Help Center article.
- Stage 1 needs new tables (workflows, versions, runs, approvals), a new AI usage task kind, the fixed action list, the runner lane, the inbox, the activity page, plan settings in config/decisions.json, and the threat cases and test set written before the code, as spec 04 asks.
