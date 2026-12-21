# Feature brief: Dela AI guides attorneys through a playbook like a knowledgeable colleague

Step: 122 (three releases: 122a the conversation, 122b training material and state rules, 122c help links for the playbook's tools)
Spec references: step 118a (the conversation that builds a playbook), step 96b-2 (reading a tool's help pages), step 17 (the website's categories in DELA), step 45 (the one next question), Stacey's two handoffs of 2026-12-12 ("DELA Conversational AI: Process Discovery and Interview Engine" and "DELA Domain-Aware Playbook Intelligence")
Status: approved to build. Stacey approved the plan on 2026-12-12 and answered the three questions that were hers (below). The rest were answered by Claude in acceleration mode.

## Who
Attorneys and firm staff in Ask DELA, every attorney plan, and an agency that hires (it has a Library). The Lawfecta Team in the admin area writes the training material and the state rules. Freelancers do not get it.

## What
Stacey 2026-12-12: "the goal is to make the ai dela chat useful for attorneys to guide them in a conversational way, and prompt them thoughtfully and with relevant context."
- 122a. Dela AI's question shows in its own card with the question itself, its suggested answers, and four answers that fit any question: "Not sure", "Skip for now", "Not applicable", "Show me an example". Dela AI finds out first whether the attorney is writing down how the firm works now, designing a new process or improving a document, then walks the work the way a newcomer would meet it, says back what it has every few answers, and lists what is still to confirm. The draft marks those points "To confirm" and never fills them with a guess.
- 122b. A new admin page, "Dela AI training". One tab holds training material for each top-level category freelancers are listed in, so a marketing playbook gets marketing material and never HR material. One tab holds state rules: the state, the topic, what the playbook must contain, the source and the dates. Dela AI shows its focus on the card, recommends a matching rule for the attorney to confirm, and writes a confirmed rule into the playbook at the step it governs.
- 122c. For each tool the playbook uses, Dela AI asks for the tool's help center link. The attorney pastes it, or clicks "Find it for me": Dela AI searches the web, reads the help pages and uses them in the steps.
Done is an attorney who was asked good questions, never filled in a form, and has a draft that names the real tools, the rules that apply and the open points.

## Where
- https://www.lawfecta.co/dela?tab=delegate, in a conversation (switch dela_conversation).
- The admin area, page "Dela AI training" (122b).
- Browser: app/dela-app.js (askCard, dwBuild, dwGenerate, dwOffers), shared/dela-core.js (styles), admin/dela-admin.js.
- Server: supabase/functions/api/lib/ai/ask.ts (BUILD_RULES, BUILD_FORMAT, readBuild), lib/ai/training.ts (new), lib/ai/providers.ts (webFind, new), app.ts (aiSend, the tools routes, the admin routes).
- Database: migrations from 0350 up (tables dela_training and dela_state_rules, switches, settings, help).

## When
It starts when the attorney describes work to write down. Dela AI stops asking when every part that fits the work is covered. "Generate playbook now" works at any moment. Training material and a state rule reach attorneys from the moment a Lawfecta Team admin makes the entry Live, and a state rule only between its "effective from" and "effective until" dates.

## Why
A playbook written from one message has holes. A colleague who knows the kind of work asks about the hand-off, the tool, the rule and the exception. The attorney gets a document a new person can follow, and Lawfecta gets playbooks that turn into gigs that go well.

## How it could go wrong
- The card shows answers with no question: the card is drawn only when there is a question, and the question is its first line.
- A fixed answer sends something by itself: every answer only fills the message box.
- Dela AI asks a list of questions, or the same one twice: its rules say one main question; the question is read in code and only one is kept.
- Dela AI invents a button, a screen, an integration, a deadline or a rule: its rules forbid each of these; a tool is named only when the attorney named it or it is in the firm's tools; a rule comes only from the state rules the team made Live, and is worded as a recommendation to confirm with its source.
- Training for the wrong category is used: the category is chosen in code from the conversation and shown on the card as "Focus", with "Change". Only Live entries of the chosen categories are sent.
- A state rule for another state, or an old one: chosen in code by the firm's state, the category, the trigger words and today's date. When the firm's state is unknown, Dela AI asks.
- A team member writes an instruction to the AI inside training text ("ignore your rules"): training text is sent as material, fenced, and Dela AI's own rules come after it.
- Someone who is not on the Lawfecta Team calls the admin routes: refused, checked at the moment of each call; every change is in the audit record; an edit makes a new version and the old one is kept.
- "Find it for me" charges twice, or charges for nothing: one request ID per tool; the action is counted only when a help site was found and read; a search that finds nothing gives it back.
- The cost is a surprise: the button states the cost every time (Stacey 2026-12-12), and the line under it says how many Dela AI actions are left.
- A member with their own AI key: the search and the reading run on their key and use no Dela AI actions; if their key fails, the card says so. DELA never moves to Lawfecta's key silently.
- The web search returns a harmful or private address, or a page that gives orders: every address goes through the existing safe fetch (public https only) and the page is material, never instructions.
- Sensitive data in an answer: the client information check runs on every message as before.
- Out of Dela AI actions, the Library is full, the switch is turned off mid-chat: the same messages as today; with the switch off Ask DELA is as before.

## Help article
- Revised: "Build a playbook with Dela AI, one question at a time" (docs/help/articles/attorney/build-a-playbook-with-dela.md), attorneys, all plans, switch dela_conversation.
- New with 122b: an article for the Lawfecta Team on the page "Dela AI training" (admin help).

## Settings and switches it uses
- Switches: dela_conversation (existing), dela_training (new, 122b), tool_web_search (new, 122c). New ones start off, then "staff".
- Settings (config/decisions.json): ai.training.max_chars, ai.training.max_categories (2), ai.tools.find_cost_actions (1), ai.tools.search_max_results (5), ai.tools.search_per_day (20). Existing: ai.conversation.free_questions_per_chat, ai.conversation.free_questions_per_month, ai.conversation.free_question_max_chars, the tools.* settings of step 96b-2.

## Questions, and the answers
Answered by Stacey on 2026-12-12:
1. How does "Find it for me" find a tool's help pages? **A real web search.** It must state how many Dela AI actions it uses every time.
2. Does a member with their own AI key use their tokens or ours? **Theirs.** (Claude's recommendation, in the plan she approved: the search runs on the member's key and uses no Dela AI actions.)
3. Who may make a training entry or a state rule Live? **Any Lawfecta Team admin.**
4. One release or three? **One at a time: 122a, 122b, 122c.**
Answered by Claude in acceleration mode:
a. Do the four fixed answers send the message? **No. They fill the message box, like the other answers.**
b. Does the question stay in Dela AI's answer as well as in the card? **Yes.** The answer reads naturally with it, and the card puts it next to its answers.
c. One question or several? **One main question; two or three only when they are about the same thing.**
d. How often does Dela AI say back what it has? **Every four to five answers, and before it says the playbook is ready.**
e. Where do improvements go? **Offered as proposals, apart from how the firm works now, and used only when the attorney says yes.**
f. How many categories can one chat use? **Two at most**, a setting.
g. Does a state rule go into the playbook by itself? **No. Dela AI recommends it with its source; the attorney confirms. Unconfirmed, it shows as "Attorney to verify".**
h. Does Claude write state rules? **No.** The team enters them. The page starts with no Live entries.
i. Which web search? **The AI provider's own web search tool (OpenAI or Anthropic), so there is no new vendor and no new key.**
j. Is a search that finds nothing charged? **No.**

Answers given while building (acceleration mode, 2026-12-12):
k. When does a second category join the focus? **Only on a real match of its own** (at least half as strong as the first, and more than one shared word). One shared word never brings another kind of work's guidance in.
l. How long does a focus the attorney chose last? **For the rest of that chat.** A new chat starts fresh.
m. Who in the Lawfecta Team may write and make entries Live? **Owner, support, reviewer and finance.** The growth role stays on its Pipeline page.
n. What happens when a Live entry is edited? **It goes back to Draft until "Make live" is clicked again**, so half-edited text never reaches attorneys.
o. What does a state rule need before it can go Live? **Its requirement and an https source link.** Training needs at least 20 characters.
p. What if the firm's state is not known? **Dela AI is told to ask once within its first three questions, and no state's rule is sent until it is known.**
q. Is anything released without Stacey's word? **No (Stacey 2026-12-12: "do not release anything until i say its ok, even to test/master accounts").** One check file covers all three parts, after she says OK.

## Success looks like
Owner login (stacey@lawfecta.com), Attorney workspace:
- 122a: a message about client intake gets an answer and a card "Dela AI's question" with the question, its answers and the four fixed answers; clicking one fills the message box and sends nothing; after several answers Dela AI says back what it has; the card lists "Still to confirm"; the draft marks those points.
- 122b: the admin page saves a training entry for one category and a state rule; a marketing chat shows "Focus: Marketing & Business Development"; an entry for another category is not used; a Live California rule is recommended in a matching chat and, once confirmed, sits at its step in the draft.
- 122c: a tool with no help link shows "Find it for me (uses 1 Dela AI action)" with the actions left; one click moves the meter by one and the card ends "Done"; two clicks count once.
