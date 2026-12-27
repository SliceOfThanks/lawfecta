# Automations from the Dela AI chat: research and build plan

Version 2, written 2026-12-22. Research and planning only. Nothing was built, released or changed on the site.

Stacey's question (2026-12-22): when a member is chatting with Dela AI and an automation opportunity shows up, can Dela AI create an agentic AI workflow for that member, so they can build, evaluate, test and deploy it on Lawfecta? Then: "Need better research and plan on how it gets built."

What was read for this version:
- The code the site runs (release record 65, commit ba33fbdf, read through branch claude/bold-brown-ve6xjx at be837507, which also holds step 142, built and not yet released).
- docs/specs 00 to 05, docs/PLAN.md, config/decisions.json, the step 4d, 2b, 118a, 126 and 142 briefs.
- Public sources on how other products build this, the engineering patterns, security guidance and lawyer ethics guidance. Vendor pages could only be read as search extracts from this chat, so prices and exact wording must be checked on the page before anyone quotes them. Items marked (to confirm) were not checked against the primary page.

## 1. The answer

Yes. Build it as four releases. Each one is useful on its own, sits behind its own switch, and can stop there.

The main design choice, backed by every source: Dela AI writes a **fixed workflow with visible steps, with AI inside some steps**. It does not start a free-running agent that decides its own actions. The member reads the steps, tests them on real past items, and an attorney switches it on.

## 2. What the research found

### How other products build it

- Nearly all follow the same path: describe it in words, the AI drafts visible steps, the user inspects and edits, a test run, then a separate "turn on" click. Zapier Copilot, Make (Maia), n8n, Relay.app, Microsoft Copilot Studio and Google Workspace Studio all generate fixed workflows. https://help.zapier.com/hc/en-us/articles/38215656607757 , https://learn.microsoft.com/en-us/microsoft-copilot-studio/flow-nl , https://relay.app/features/human-in-the-loop
- Free-running agents (Zapier Agents, Lindy, Notion Custom Agents) are sold separately, cost more, and credit burn is the most common complaint. https://zapier.com/l/agents-pricing , https://www.notion.com/help/custom-agent-pricing
- Microsoft shows a plan for review before it builds, will not publish a flow with errors, and test runs cost nothing. https://learn.microsoft.com/en-us/microsoft-copilot-studio/flow-designer
- OpenAI's own Agent Builder and Evals products are being wound down in 2026 (to confirm). Do not build on a vendor's builder. https://openai.com/index/introducing-agentkit/

### Legal products

- Clio Workflows (announced 2026): a firm starts from an existing SOP or describes a process, Clio builds the steps, the firm inspects them and sets review points before enabling. Clio says it never finalizes an action without consent, keeps an AI event log, and lets admins turn AI off. https://www.clio.com/about/press/clio-unveils-legal-ai-product-launches/ , https://www.clio.com/blog/manage-ai/
- Lawmatics builds automations from one description "for you to review and approve". https://www.lawmatics.com/ai/merlin-copilot
- Harvey: a saved draft is not live; an admin approves; any edit to a published workflow needs fresh approval. https://help.harvey.ai/articles/manage-workflow-permissions-and-sharing
- What this means for Dela AI: starting from the firm's own SOPs is now the expected pattern, and Dela AI already holds those SOPs with structured steps.

### Spotting an opportunity without being asked

- No vendor publishes how often "want me to automate this?" offers are accepted.
- Research on coding assistants: suggestions at a natural stopping point got 52% engagement, and mid-task ones were dismissed 62% of the time. More frequent suggestions were used less. https://repository.tudelft.nl/record/uuid:344260ff-4494-497b-9761-c30e0b2229fc , https://arxiv.org/pdf/2410.04596
- Task mining tools rank candidates by how often the task runs, how repeatable it is and how simple it is, and a person still decides. https://docs.uipath.com/task-mining/automation-cloud/latest/user-guide/unassisted-task-mining-analysis-guide
- Rule for Dela AI: suggest once, with the evidence, after the member's question is answered, and remember a "no".

### Ethics guidance for lawyers (not legal advice)

- ABA Formal Opinion 512 (July 2024): competence, confidentiality with informed consent, supervision of non-lawyer help, communication and reasonable fees all apply to AI tools.
- California's updated guidance (2026) says more autonomy means a stronger duty of oversight and written firm policies. https://www.calbar.ca.gov/sites/default/files/portals/0/documents/ethics/Generative-AI-Practical-Guidance.pdf
- Alabama and Oregon opinions are reported to require a documented human checkpoint before an agent acts (to confirm; secondary sources only).
- Design consequences: an attorney approves before anything leaves the firm or changes a record, a log shows who approved what, each workflow states what data its AI steps see, and the firm has one off switch.

### What goes wrong in production

- Hidden instructions in content. A single crafted email made Microsoft 365 Copilot leak data with no click (EchoLeak, 2025). https://arxiv.org/html/2509.10540v1
- Too much freedom. An agent deleted a production database during a freeze (Replit, 2025). https://www.theregister.com/2025/07/22/replit_saastr_response/
- Approval fatigue. Anthropic reported that users approved 93% or more of permission prompts by reflex. https://www.anthropic.com/engineering/claude-code-auto-mode
- Duplicates and runaway cost when a retry repeats a send.
- Guidance from Anthropic and OpenAI agrees: use predefined steps for well-defined tasks, and keep agents for open-ended work. https://www.anthropic.com/engineering/building-effective-agents
- The security papers agree on one rule: once untrusted text has been read, it must be impossible for that text to trigger an action. A stored workflow gives this for free, because the steps and allowed actions are fixed before anything is read. https://arxiv.org/abs/2506.08837 , https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/

### Engineering

- Supabase limits: an Edge Function call may run 400 seconds on a paid plan, with 2 seconds of CPU. Database-to-function calls are fire and forget. So the jobs table must hold the truth. https://supabase.com/docs/guides/functions/limits
- The proven pattern is one job per step, with each step's result saved, so a retry skips finished steps. Outside actions carry a key that makes a repeat harmless. Waiting for approval is a saved state with an expiry.
- Outside workflow engines (Inngest, Trigger.dev, Cloudflare Workflows, Temporal) give waits and replay ready-made. Each would send firm data to a new company or need a new always-on server. A table-driven runner on the existing queue is reasonable at this size.
- Anthropic's hosted agents (Claude Managed Agents) offer schedules, approval pauses, hard dollar caps and a grader. They are in beta, Claude only, keep run history at Anthropic, and are not available under zero data retention. Members' own keys would put the runs in the member's Anthropic account. Borrow the designs, not the service.
- Testing: code checks first (right action, required fields, no forbidden action, within budget). An AI judge only for wording, as a plain pass or fail. Real past items make the best test cases. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents , https://hamel.dev/blog/posts/evals-faq/

## 3. What Dela AI's code gives us, and what it lacks

Paths are from the repository root. "app.ts" is supabase/functions/api/app.ts and "the browser file" is app/dela-app.js.

**Ready to reuse**
- The chat already emits hidden lines the code parses into cards (`PLAYBOOK:`, `TASK:`, `QUESTION:`; supabase/functions/api/lib/ai/ask.ts). The parsed card is saved in the message's `meta` and returned by `GET /ai/chat`.
- The chat rules already say: "When you notice double entry, a manual copy between tools, a hidden decision or a missing check, you may offer one improvement, worded as a proposal".
- Step 4d has the time-saved formula and the answer checks (lib/automate/model.ts: `hoursSaved`, `FREQUENCIES`, `RUNS_PER_MONTH`, `timeInputs`), and a "dismissed" table.
- SOP steps hold the tool, menu path, minutes, role and the "Attorney decides" mark. Step 126 adds "Starts when" and "Finished when".
- The job queue (table `jobs`, functions `dela_job_enqueue`, `dela_job_lease`, `dela_job_finish`, `dela_job_postpone`) with retries, leases and unique keys.
- The connector's actions (`mcpTools`, `mcpCall` in app.ts) are typed and permission-checked, and can be called inside the server with a member identity.
- AI plumbing: `runAi` reserves and settles AI actions, validates JSON answers, and refunds a failed call. Members' own keys already work.
- Switches, settings, per-plan limits, the emergency pause by area, holds and the audit log.
- Screen precedents: the "Decisions, Blockers & Work Progress" page, "Needs your attention" on Home, pages inside Ask Dela AI (`DW_PAGES`), admin tabs.

**Missing or in the way**
- The AI code has no tool calling (lib/ai/providers.ts). Version 1 does not need it: code picks the step, and the AI step answers in checked JSON.
- No tables for workflows, versions, runs or approvals.
- The worker runs jobs one at a time in time order. A long automation would delay emails. It checks the pause only for email jobs.
- `jobs.idempotency_key` is unique forever, so each step attempt needs its own key (run, step, attempt).
- The `waiting_approval` job state is never used. Keep the wait on the run record instead.
- Adding a new document kind is costly (the checklist kind took a migration of about 1,000 lines). Use separate tables.
- The connector's own safety checks (pause, plan, switch, name shield, log) sit outside `mcpCall`. The runner must do them itself and keep its own log.
- The connector's draft actions build their repeat-protection key from the connection and the playbook only. The runner must put the run in that key or a second run returns the first draft.
- `ai_usage.task` and `runAi` are fixed to "chat". A new task label needs a migration and one more argument.
- Tests assert the chat rules word for word, with `BUILD_RULES` and `BUILD_C2D` side by side. New rules go in a new block after them, never inside.
- The fixed part of the chat prompt is already about 24,000 characters. Keep the new block short.

## 4. Decisions this plan makes

- **Fixed steps.** A workflow is an ordered list of steps. Each step is one of: read (a Lawfecta action), think (an AI step that returns checked JSON), draft (a Lawfecta draft action), ask (wait for a person), notify.
- **Lawfecta writes the actions.** The AI never defines an action, a recipient or a web address. Recipients come from records.
- **Steps that read free text get no actions.** They return closed answers (choices, IDs, short fields) that code checks.
- **One approval per run**, showing everything the run will do, instead of a prompt per step.
- **Drafts only in the first live release.** Nothing is posted, sent, hired, paid or signed by an automation.
- **Switching on is a separate act by an attorney.** Any edit makes a new version that must pass its tests and be switched on again.
- **Own tables**, linked to the SOP and version they came from.
- **Own runner on the existing queue**, one step per job, with a cap per worker tick so email and payments are never delayed.
- **Every limit is a setting**, off or zero until Stacey sets it.
- **Suggest once per chat**, after the answer, and keep "No thanks" for that topic.

## 5. The four releases

Sizing is by comparison with step 142 (about 1,150 lines of product code and 2,400 lines of tests).

### Release 1: spot it and write the blueprint

Size: about one step 142. No runner, no new AI cost beyond one draft.

What the member sees
- In Ask Dela AI, after an answer, a card: "This could run on its own", with what repeats, how often, the minutes each time, the tools named, and "Estimated time saved". Buttons: "Plan this automation" and "No thanks".
- "Plan this automation" asks up to a few questions, then saves an automation blueprint: what starts it, numbered steps, which steps a person must approve, what data each step sees, and how to tell it worked.
- The blueprint page offers three ways forward: "Hire a freelancer to set it up" (the existing gig path), "Copy the build brief" (for Zapier, Make, Clio or other tools the firm uses), and "Run it in Dela AI", shown only when every step maps to an action Dela AI has. Until release 3 that button reads as coming later.
- Also reachable from an approved SOP, next to "Find what to automate or delegate".

How it is built
- ask.ts: a new rules block and one optional line, for example `AUTOMATION: title | REPEATS: ... | FREQ: weekly | MINUTES: 45 | TOOLS: a, b | TRIGGER: ...`, a type, and a strict reader that always strips the line. No retry when the line is missing.
- app.ts, `aiSend`: add the block behind the switch, parse it beside the other readers, save it as `meta.automation`. Drop it when the member already dismissed the same topic.
- Time saved: `hoursSaved` from lib/automate/model.ts, with the member confirming frequency and minutes.
- New tables by the 0015 pattern: `automation_blueprints`, `automation_blueprint_versions` (append-only), `automation_activity` (append-only), `automation_dismissals`. Each with row level security and no public policy.
- Routes: create from a chat card, create from an approved document, get, list, save (with base version), dismiss, and "fit" (code decides whether every step maps to a Lawfecta action).
- A blueprint writer in lib/automations, modeled on lib/documents/chatdraft.ts: prompt, JSON answer, a reader that rejects anything off the action list, and the same scrubbers documents use for credentials and sensitive data.
- The browser file: the card under the newest answer, a new page inside Ask Dela AI ("Automations") from the `DW_PAGES` pattern, and the blueprint page.
- Switch `automation_blueprints`. Settings: questions asked at most, AI cost of a blueprint, blueprints per plan. A new `ai_usage` task label.
- Help Center article for each side, check file, API tests with the stand-in AI, SQL tests, a browser suite.

### Release 2: try it on real past items

Size: about one and a half step 142s. Still nothing runs live.

What the member sees
- On a blueprint that fits Dela AI: "Try it on your last 5 items". Each result shows exactly what would have been drafted, for whom, and what the AI step decided.
- The member marks each result "Right" or "Wrong" with a note. Marked items become the blueprint's saved test set.
- A score: checks passed, items marked right, cost of the trial.

How it is built
- The action registry (lib/automations/actions.ts): for each action a name, a closed schema, a permission check, `simulate()` and `execute()`, a risk mark, and whether it reads free text. First actions wrap the connector's: list and read documents, gigs, proposals, engagements, meetings, recurring work, message threads; draft a gig from a playbook, save a document draft, suggest a document change, save a reply draft, save a proposal draft (freelancers). New: notify the member.
- The step runner in dry-run mode only, run inside one request for a small trial or as jobs for a larger one.
- Tables: `automation_runs` (mode dry or live), `automation_step_runs` (unique on run, step, attempt; holds the saved result), `automation_cases`, `automation_case_results`.
- Code checks on every result: the action is on the blueprint's list, required fields are present, the member may do it today, no sensitive data in the output, within the step and cost cap.
- An AI judge only for wording quality, pass or fail, and only when a setting turns it on.
- Trials are free up to a daily cap from settings, following the step 142 free-check pattern.

### Release 3: switch it on, approvals, activity

Size: two to three step 142s. This is the first release where something runs by itself, so the threat cases and the test set are written before the code, as spec 04 requires.

What the member sees
- "Switch on" on a blueprint version that reached the pass mark. Attorney only. The screen states what it will do, what it will never do, the data it sees and its limits.
- Starts: "Run now" and a schedule (daily or weekly at a set hour).
- One approval per run on a new page, "Automation approvals", and in "Needs your attention" on Home: the full output, "Approve", "Edit then approve", "Reject". An approval is for that exact content and expires.
- "Automation activity": every run, its steps, who approved, the cost, with "Pause" and "Switch off".
- A weekly summary: runs, approved without edits, edited, rejected, time saved.

How it is built
- Run states: queued, running, waiting for approval, waiting for time, succeeded, failed, canceled, expired, paused at budget.
- One job per step, job kind `automation_step`. In one transaction: save the step result, move the run forward, enqueue the next job. A retried job reads its saved result first.
- Outside effects only through the registry: write the intent, do it with a key built from run, step and action, mark it done. A crash in between is marked "in doubt" and shown to a person, never retried blind.
- Approval records hold the hash of the exact output, who must decide and the expiry. The decide route checks permission again, checks the hash, then enqueues the next step. A sweep expires old approvals.
- Fairness: a cap of automation steps per worker tick and per firm, enforced with `dela_job_postpone`. The AI call timeout stays below the job lease.
- Before every step: the emergency pause for a new area `automations` (added by the 0017 pattern), the switch, the plan limit, holds, and that the version is still the active one.
- Before every AI step: the run's cap on steps and AI actions. Over the cap pauses the run and tells the member.
- Limits as per-plan features by the 0215 pattern: active automations and runs a month. Numbers are Stacey's.
- Admin area: an "Automations" tab under Safety (every firm's automations, runs, failures, cost, "Stop all"), and the new pause area on the emergency card.
- Auto-pause when rejections or failures pass a setting.
- Each run on a member's own AI key uses that key and never falls back.

### Release 4: start from events, then outside tools

- Events inside Lawfecta as starts (a proposal arrives, a milestone is submitted, a meeting ends, recurring work is due), fed from the existing event records, with duplicate protection.
- Outside tools are a separate track with its own briefs: calendar and practice management, read-only first, as docs/PLAN.md already says. It waits for the confidential data decision (spec 00, open item O-07) and for the connectors.
- Standing permission for a narrow action ("always approve this kind") only after release 3 shows low edit and rejection rates.

## 6. First automations that fit release 3

Chosen because they use only what Dela AI holds and end in a draft or a notice.

- Weekly delegation summary: open gigs, proposals waiting, milestones to review, SOPs past review.
- After a meeting: draft the follow-up message and the task list from the notes the member saved.
- Recurring work due: draft the gig from the approved playbook for the attorney to post.
- New proposal: check it against the gig's scope and draft the comparison note.
- For freelancers: a draft status update for each active engagement, and a draft proposal when a gig matches their services.

## 7. Threat cases to write before release 3

- An SOP, message or proposal that says "ignore your rules" or "send this to...". Expected: treated as content; no action changes.
- A member whose role or plan changed after switching on. Expected: the next step stops.
- A step that runs twice after a crash. Expected: one draft.
- Two runs of the same automation at once. Expected: the second waits or is dropped.
- An approval given, then the draft changed. Expected: the approval no longer counts.
- A firm that floods the queue. Expected: other firms and email are not delayed.
- An "Attorney decides" step in the source SOP. Expected: never automated; the run stops and asks.
- Sensitive data in something the automation reads. Expected: blocked from the AI step and from the output.
- The AI is down or the member's own key fails. Expected: the run pauses with a clear message; Lawfecta's key is not used in its place.
- "Stop all" pressed mid-run. Expected: no further step starts.

## 8. What to measure

- Cards shown, opened, dismissed (to tune how often Dela AI suggests).
- Blueprints created, and which way forward was chosen.
- Trial pass rate.
- After switching on: approved without edits, edited, rejected, failed, cost per approved result, time saved against the estimate.
- Spec 04's test: the attorney's work must go down, and a high count of automatic actions proves nothing by itself.

## 9. Decisions for Stacey

Each has a recommendation. Releases 1 and 2 can be built on the first five.

1. Custom workflows per member, assembled only from actions Lawfecta defines? Recommended: yes.
2. May the chat show the card without being asked, at no cost until clicked, once per chat? Recommended: yes. (Her step 4d answer was that the paid review never runs by itself.)
3. Name on screen. Recommended: "Automations", with "automation blueprint" for the plan document.
4. Who can create and who can switch on. Recommended: attorneys and managers create; only an attorney switches on. Freelancers do both in their own workspace.
5. Does a blueprint count against the saved documents limit? Recommended: no, it has its own limit.
6. Which plans get release 3, and the numbers: active automations, runs a month, steps and AI actions per run, the pass mark, the approval expiry. Recommended: decide after a pilot with the Lawfecta Team that measures real cost.
7. Data in releases 1 to 3. Recommended: only what Dela AI already holds, under today's sensitive data rules.
8. Freelancers selling automation setup as a service. Recommended: yes, as a normal gig. No selling of automations themselves (the specs defer that).
9. Should the Lawfecta Team be able to see the content of a firm's runs in the admin area, or only counts and errors? Recommended: counts and errors only.

## 10. Before a build starts

- Step 142 is built and not released. Release 1 changes the same chat code, so it starts after step 142 is on the site, from the commit the site runs that day.
- Take the step number, migration numbers and help wave at that time. On 2026-12-22 the highest step is 143, the highest migration 0740 and the highest help wave 88, and other chats hold numbers.
- A feature brief with these decisions comes first (docs/briefs), then a mockup of the card and the blueprint page for Stacey to confirm.
- To confirm on the primary pages: the Alabama and Oregon opinions, the OpenAI builder wind-down, any vendor price quoted to anyone.
- Not needed for releases 1 to 3, noted for later: tool calling for both AI providers would need new code in lib/ai/providers.ts, and OpenAI's newest models are reported to need a different API for it (to confirm).
