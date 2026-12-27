# Automations: the attorney's experience on screen

Written 2026-12-22. Research and evaluation only. Nothing was built, released or changed on the site.

Stacey's request (2026-12-22): "Evaluate and research the fronted experience for attorneys." This is a companion to the build plan in docs/research/agentic-workflows-from-chat.md, and it changes parts of that plan (section 7).

How this was done:
- The attorney screens were read from the code the site runs (release record 65, read at commit be837507), with the on-screen wording quoted. The screens were not opened in a browser for this review, and the two help pictures looked at show an older layout.
- Stacey's past comments on attorney screens were taken from docs/briefs and STATUS.md.
- Outside research came from search extracts, because most vendor and survey pages could not be opened from this chat. Items marked (to confirm) were not checked on the primary page.
- No real attorney's reaction to "Automate or delegate" is recorded anywhere in the project. That is the largest gap in this evaluation.

## 1. The short answer

The plan's steps are right. The screens the plan described would not fit how attorneys use Dela AI today. Six changes:

1. One page called "Automations" with three tabs, in place of three new menu items.
2. Approvals appear where attorneys already look: Home "Needs your attention", the bell, and "Decisions & blockers".
3. The chat card waits its turn. It shows only when no other card is asking something, once per chat.
4. The word "blueprint" is dropped. An automation is settings on top of an approved SOP.
5. The word "Automate" already means "a tool outside Lawfecta does it" on several screens. That has to be settled before any screen is drawn.
6. The first thing an attorney sees after planning must never be a low score.

## 2. Who the attorney is

- Most small-firm attorneys now use AI, mostly general tools such as ChatGPT. Clio 2026: 71% of solos and 75% of small firms use AI for legal work, and more than half have no written AI policy. https://www.clio.com/about/press/2026-solo-small-firm-report/
- Accuracy is the top worry (75% of lawyers, ABA survey published 2025). https://lawnext.com/2025/03/aba-tech-survey-finds-growing-adoption-of-ai-in-legal-practice-with-efficiency-gains-as-primary-driver.html
- Barriers to firm-wide use: data security 46%, ethics 42%, privilege 39%, trust in results 39%. More than half of firms give no AI training (8am 2026). https://www.8am.com/press-releases/8am-2026-legal-industry-report/
- Only 39% of the working day was billable in 2025 (all firm sizes). https://www.clio.com/about/press/2026-legal-trends-report/
- ABA Formal Opinion 512 asks for "an appropriate degree of independent verification or review" of AI output.
- Not found: who in a small firm sets tools up (attorney or staff), and current phone use for work. Both should be asked in the pilot.
- Stacey's own description (2026-11-24): "attorneys are not technical people and they don't have time to learn a new system".

What this means for the screens: every screen answers three questions before anything else. What will this do? What will it see? What happens if I do nothing?

## 3. What attorneys see in Dela AI today

### Menu

- Sidebar: Home, Projects, Ask Dela AI, Library, then Talent, Meetings, Get set up, Community, then Profile, the "Dela AI actions" usage card, Settings, Help.
- Inside Ask Dela AI, the pages sit in a "Chats & pages" dropdown under "Workspace pages": Chat with Dela AI, My playbooks, Delegation opportunities, Gig drafts, Playbook changes, Decisions & blockers, Dela AI instructions.
- These pages are two clicks deep and below the list of chats, so they are easy to miss.
- An attorney with something waiting can already look in five places: Home "Needs your attention", the bell, "Decisions & blockers", "Playbook changes" and Projects.
- Stacey removed items from the menu on 2026-11-24 ("organizing menu").

### The chat

- Under the newest answer there can already be up to four buttons ("Review delegation tasks", "Prepare gig draft", "Generate SOP now", "Correct Dela AI's understanding"), a question card with up to seven buttons, the "Show Dela AI instead of typing" choices and tool cards.
- The code has one rule about this: the "Quick answers before I write it" card takes the question card's place "so one card asks at a time". Nothing else is ordered.
- Answers already split work into "Tasks that can be delegated" and "Keep with an attorney". That split is the natural moment for an automation offer.
- The step 142 card "Quick answers before I write it" is the best model for the planning questions: each answer optional, "Dela AI suggests: ..." with "Use this", "Does not apply", and it never blocks.

### "Automate or delegate" today

- It sits in a narrow side panel that opens from the "Delegate" button on an approved document. The panel is too narrow for its own form (the placeholder is cut off in the help picture).
- It asks "How often does this run?" and "How long does it take each time?", then lists up to 5 ideas, each badged "Delegate" or "Automate".
- "Automate" rows name an outside tool and offer "Add this tool to the steps" and "Hire a freelancer to set it up".
- The Help Center says: "Each is marked Delegate (a person does it) or Automate (a tool does it)".
- The Delegation Opportunities page mentions automation in one line that sends the attorney back to the Library.

### Approval patterns attorneys already know

- Document approval: "Approve this version", an inline confirmation "Yes, approve it" / "Cancel", tags "You may approve" / "Not you".
- Suggested change: two columns, "Before · current wording" and "After · proposed wording", with "Apply to draft" and "Reject".
- Milestone review: the delivered work, "Dela AI's check, point by point" (Met, Missing, Could not tell), then "Accept and release payment" or "Ask for changes" with a note, and an inline confirmation that states the amount and "Accepting cannot be undone."
- "Decisions, Blockers & Work Progress": a queue with filter pills on the left and details on the right. Its button opens the item elsewhere. Nothing is approved on that page.
- Home "Needs your attention": three rows with an action word ("Review delivery"), then "View all N items".

The milestone review is the closest match to "one approval per run showing the full draft".

### Gaps on today's screens that Automations would run into

- All "out of Dela AI actions" and "your key did not work" messages assume the attorney is sitting there. There is no wording for work that stops in the background.
- Emails have one switch for all reminders and alerts. There is no choice by topic and no digest.
- Notifications have no category for automations.
- There is no standard line that says Dela AI's output needs the attorney's review. Several near versions exist.
- The sensitive data notice appears where a person types. An automation reads data with nobody typing, so the notice does not cover it.
- No "what's new" surface exists. New features have appeared quietly as their switch opened.
- No written visual or accessibility standard exists. The code does have focus handling, screen reader announcements, 44px targets and a 290px layout test.

## 4. What Stacey's past feedback says

- Keep it streamlined. "there isn't too much going on. We want it to be very streamlined." (2026-12-21)
- Show the way through. "it's not clear how a user moves through this workflow" (2026-12-12)
- Do not make them carry things between screens. "they have to find the link to the SOP and playbook and enter it manually" (2026-12-12)
- Short lists. "need to only show the most recent 3-5 otherwise that panel will take up the whole screen" (2026-11-23)
- Own tabs. "It should be their own tabs" and not boxes at the bottom of a page (2026-12-14)
- Things must be findable. "I cannot find it" (2026-12-14)
- Status must be true. "it says no suggestions waiting, but there's literally suggestions there" (2026-12-12)
- The phone layout matters. "mobile version is an absolute mess" (2026-12-12)
- Mockups are matched exactly, "colors & all" (2026-11-23).

The clearest warning is step 142. Stacey answered nine questions and then saw "50/100, Needs work, See what to fix (11)". The brief's own words: "Attorneys will leave at this screen". An automation plan that opens with a readiness score would repeat that.

Defects that fix steps keep correcting on attorney screens, and that this feature must be tested for from the start: the page jumping while Dela AI works, lost typing, double clicks, stale counts, asking again for something already answered, new notices pushing buttons out from under the pointer, and the same action offered in two places.

## 5. What outside research adds

- Legal products for small firms present steps as a list and call the stops "approval points" (Clio). Lawmatics' drag-and-drop canvas draws complaints about a steep learning curve. https://www.g2.com/products/lawmatics/reviews
- They say "workflow" and "approval". "Agent" is used by products for large firms (Harvey).
- No legal product was found that offers "try it on your past items". This would set Dela AI apart.
- Unrequested AI help can lower adoption when it feels like a threat, and suggestions the person asks to see work better than ones shown by default. https://arxiv.org/html/2509.09309v1 , https://arxiv.org/pdf/2404.12670
- Repeated look-alike approvals get approved by reflex. Clinical alerts are overridden 49 to 96% of the time. A prompt should show the effect, in full, and be cheap to check. https://pubmed.ncbi.nlm.nih.gov/27274015/
- Superhuman reports 60% of its automatic drafts are sent unedited (vendor figure). Useful, and also a sign of how fast review becomes a rubber stamp.
- An "Approve" link inside an email is unsafe. Mail security scanners open links and can trigger the approval. The email should lead to the approval page.
- Zapier and Relay give every approval an expiry, a reminder and a stated result if nobody answers.
- Apple Shortcuts gives each automation one plain choice: ask before running, or run without asking.
- Accessibility (WCAG 2.2): anything with a legal or financial effect must be reversible, checked or confirmed; targets at least 24px; status changes announced; a sticky "Approve" bar must not hide the focused item.
- A record of who approved what and when, which the attorney can export for the file, follows from the supervision duty (Model Rule 5.3).
- Not found: any published number on approvals piling up or being abandoned. This has to be measured in the pilot.

## 6. Evaluation of the planned experience, screen by screen

### Spot: the offer in the chat

- Problem: the plan added a card under any answer. The chat is already crowded, and the offer would compete with "Generate SOP now".
- Recommendation: one slot. The offer never shows while a question card, the quick answers card or a write-up is active. Once per chat. "No thanks" sticks for that topic.
- It appears only when the answer has named repeatable work, next to the "Tasks that can be delegated" list.
- It says what will happen on a click: Dela AI plans it, nothing runs, no Dela AI action is used until the attorney clicks.
- Second entry point, and the stronger one: a third kind of row in the "Automate or delegate" results on an approved SOP, so the attorney sees "a person does it", "a tool does it" and "Dela AI does it" side by side.

### Plan: the questions

- Reuse the quick answers card. Every question optional, a suggested answer with "Use this", never more than the setting allows.
- Never ask "How often" and "How long" again when the attorney already answered them in "Automate or delegate".
- An automation starts from an approved SOP. If the chat has no SOP yet, the path is "Generate SOP now" first, then the automation. One path leads to the other, and the two buttons never compete.

### The plan page

- A numbered list of steps. No canvas, no flowchart.
- Each step carries one of two labels: "Runs on its own" or "Needs you".
- Under each step, one line: what it reads.
- A box at the top answers the three questions: what it does, what it never does without approval, what happens if you do nothing.
- Steps the SOP marks as attorney decisions show as "Needs you" and cannot be changed.
- No score. One status line in words, for example "Ready to try" or "2 answers needed".
- Advanced choices (schedule, limits) folded away until asked for.

### Try it

- "Try it on your last 5 items" shows each result in full with what it was based on.
- "Right" and "Wrong" with an optional note.
- Results lead with what worked. The count of wrong ones comes with a way to fix each.
- A clear line on every result: "This is a trial. Nothing was saved or sent."

### Switch on

- Full-width page, built like the milestone confirmation: what it will do, what it will never do, what it sees, its limits, an estimate of the Dela AI actions it uses in a month, and who approves.
- Inline confirmation, never a browser pop-up.
- Every new automation starts as "ask me before each run". Less review is offered only after a run of clean approvals, as a setting Stacey controls.

### Approve a run

- One page per run, modelled on the milestone review: the full draft first, then "What this is based on", then Dela AI's point-by-point check, then the buttons.
- Three actions: "Approve", "Edit then approve", "Reject" with a reason.
- What differs from the last approved run is highlighted, so repeated approvals do not blur together.
- The confirmation states exactly what happens next and where the draft goes.
- The page states when the approval expires and that nothing happens if the attorney does not answer.
- No "approve all" in the first releases.
- The same approver rule as documents (the author or the library's administrator), so attorneys learn one rule.

### Where approvals show up

- Home "Needs your attention", the bell under "Needs your action", and "Decisions & blockers", each opening the run page directly.
- Email: a link to the approval page, never a working "Approve" link.
- Email needs a topic choice or a daily digest before this goes to members. Today's single switch would make it all or nothing with gig alerts.

### Activity and control

- A tab on the Automations page: every run, what started it, each step, who approved, the Dela AI actions used.
- "Export" for the attorney's file.
- "Pause" on each automation and one "Pause all" for the firm.
- A paused state with its own wording for "out of Dela AI actions" and "your key did not work", and a notice to the attorney when it happens.
- A new approved version of the SOP never changes a running automation silently. The attorney is asked whether to move it to the new version.

### The page and the menu

- One entry, "Automations", under "Workspace pages" next to "Decisions & blockers".
- Three tabs: "Waiting for you", "Your automations", "Activity".
- It opens on "Waiting for you" when something is waiting.

### First introduction

- Through the Dela AI guide on Home, as a next step, only for a firm that has an approved SOP with suitable steps.
- One sentence in the "Automate or delegate" results, plus the Help Center article.

### Plans and roles

- Follow the existing pattern: a feature outside the plan is hidden, or shown with the existing upgrade line and button.
- Staff without the right see the existing kind of message: an attorney approves; ask the supervising attorney to open this page.

## 7. What this changes in the build plan

- "Automation blueprint" as a separate document becomes settings on an approved SOP version. The tables stay separate, as planned; the attorney sees one thing, an automation attached to an SOP.
- Three pages become one page with three tabs.
- "Automation approvals" as a new inbox becomes rows in the three existing places, plus the "Waiting for you" tab.
- The chat card becomes the second entry point. The approved SOP is the first.
- Release 1 adds: the "Dela AI does it" row in "Automate or delegate", and a decision on the word "Automate".
- Release 3 adds: paused-run wording and notices, email by topic or digest, a notification category, the export, and the rule for a new SOP version.
- New in every release: a standard line that the attorney reviews Dela AI's output, and a data line on each step, because the typing notice does not cover automatic runs.
- The promise lines already on screen, such as "Nothing is approved, published or shared until you decide", must stay true. In the first releases they do, because every run ends in a draft.

## 8. Wording decisions for Stacey

Each has a recommendation.

1. What "Automate" means on screen. Today it means a tool outside Lawfecta. Recommended: keep the badges "Delegate" and "Automate" as they are, and add a third, "Dela AI can do this", so nothing already learned changes meaning.
2. The name of the page. Recommended: "Automations".
3. No "blueprint". Recommended: "automation" for the thing, "steps" for its content, "trial" for the test run.
4. Never "agent" on attorney screens. Recommended: yes, never.
5. The two step labels. Recommended: "Runs on its own" and "Needs you".
6. The standard review line on every run. Recommended: "Dela AI prepared this draft. Read it before you approve. Nothing is saved or sent until you do."

## 9. A short test with real attorneys, on a clickable mockup

Six questions, before any build beyond release 1.

1. "What will happen if you click this?" Good: a plan is drafted and nothing runs. Bad: thinks it starts acting.
2. "Tell me what it does by itself and where it stops for you." Good: names each stop in under a minute. Bad: misses one.
3. "What information does step 3 see?" Good: answers from the screen. Bad: guesses, or says "everything".
4. "Here is a draft waiting. Do what you would do." Good: reads the basis, then edits or approves. Bad: approves unread, or will not act.
5. "Something went wrong last Tuesday. Show me what happened and who approved it." Good: finds the entry and the export. Bad: looks in the chat or gives up.
6. "You are away for a week. What happens to waiting items, and how do you stop everything?" Good: states the expiry rule and finds "Pause all". Bad: believes items send themselves.

## 10. What to measure in the pilot

- Offers shown, opened, dismissed.
- Time from "a run is waiting" to a decision, and how many expire.
- Share approved without edits, edited, rejected. A very high unedited share with very short reading time is a warning sign.
- Whether attorneys or staff do the setup.
- Phone or desktop for approvals.

## 11. Not verified

- How the screens look in a browser today.
- The full list of events that email an attorney.
- Whether a "manager" role exists on the attorney side (some messages still mention one).
- Survey figures and vendor details, which came from search extracts.
- Any real attorney's reaction. None is on record.
