# Release hand-off: Dela AI guides the playbook conversation, version step 122

Written 2026-12-13. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the conversation that builds a playbook in Ask Dela AI. (1) The card "Dela AI's question" shows the question itself, its suggested answers and four fixed answers: "Not sure", "Skip for now", "Not applicable", "Show me an example". (2) A better interview: Dela AI first finds out what you want, asks one question at a time, sums up every few answers, and never states a legal rule or deadline on its own. (3) The card "Your playbook so far" also shows what you are doing, "Rules to keep in mind" ("Confirmed by you" or "Attorney to verify") and "Still to confirm". (4) "Focus" on that card, with "Change" and "Use this focus": Dela AI uses Lawfecta's guidance for that kind of work only, and recommends state rules with their source. (5) The card "Your tools' help pages", with "Read this link" and "Find it for me".
- Version: step 122 (commit 0c176a49)
- Where: Live (www.lawfecta.co)
- For: attorneys
- Switch: parts 1 to 3 ride on dela_conversation, which is on for everyone. Part 4 is behind dela_training and part 5 behind tool_web_search; both are on for the Lawfecta Team only (state "staff"), for testing.
- In short: an attorney who builds a playbook by talking with Dela AI now sees every question on its own card, can answer "Not sure" without being stuck, gets a summary every few answers, and sees on the card what is still to confirm and which rules to keep in mind. The Lawfecta Team also sees the focus of the chat and can have Dela AI find and read a tool's help center.
- Page: Ask Dela AI (https://www.lawfecta.co/dela?tab=delegate)
- Numbers: "Find it for me" uses 1 Dela AI action (setting ai.tools.find_cost_actions). The article does not state the number: it says the button states how many it uses.

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 1
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

Note for the outside knowledge base: the revised article is one article for the whole conversation, and it shows whenever dela_conversation is on. It therefore already describes "Focus", "Your tools' help pages", "Read this link" and "Find it for me", which members do not see until dela_training and tool_web_search are turned on for everyone. If you publish the article outside before then, leave out step 5, the three "Focus" sentences in step 6, the bullets about the state, the recommended rule, "Find it for me" and "Focus", and add them when the two switches go on for everyone. The text is marked below.

The admin page "Dela AI training" (Category training and State rules) is for the Lawfecta Team. Its help is inside the admin area, on that page, under "How this page works", and in the admin Guide. It has no Help Center article, and nothing about it goes into the outside knowledge base.

## 3. Articles to create
None

## 4. Articles to revise

### Build a playbook with Dela AI, one question at a time
- Category: Platform Overview
- Section: Dela AI
- For: attorneys
- Shows only when: switch dela_conversation is on
- File in this project: docs/help/articles/attorney/build-a-playbook-with-dela.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/optimistic-gates-qwk1zg/docs/help/articles/attorney/build-a-playbook-with-dela.md)
- Why: the question card, the interview, the card "Your playbook so far", the focus and the tool help pages changed or were added in step 122.

The title and the summary line did not change. Each change below is in the order it appears in the article.

Change 1, "What it is", the whole paragraph.
- Old: A conversation in Ask Dela AI. You describe a task your firm does. Dela AI says back what it understood and asks about the most useful thing it still does not know. It asks one question at a time and picks each question from what you told it. A card at the right, **Your playbook so far**, shows which parts of a complete playbook Dela AI has.
- New: A conversation in Ask Dela AI. You describe a task your firm does. Dela AI first finds out what you want: to write down how your firm does the work today, to design a new process, or to improve one you have. Then it walks through the work the way a new person would meet it: what starts it, what is needed, who does each step, which tool is used, what gets decided, what can go wrong and what done looks like. It asks one question at a time and picks each question from what you told it. A card at the right, **Your playbook so far**, shows which parts of a complete playbook Dela AI has, what is still to confirm and which rules to keep in mind.

Change 2, "How to use it", step 3.
- Old: 3. Read Dela AI's answer. It says what it understood and ends with one question. Under the question you may see suggested answers. Click one to put it in the message box, or type your own, then click **Send**.
- New: 3. Read Dela AI's answer. It says what it understood and ends with one question. The card **Dela AI's question** under the answer repeats the question and shows suggested answers. Click one to put it in the message box, or type your own, then click **Send**. Every question also offers **Not sure**, **Skip for now**, **Not applicable** and **Show me an example**.

Change 3, "How to use it", a new step 5 (Lawfecta Team only until tool_web_search is on for everyone). The old step 5 becomes step 6 and the old step 6 becomes step 7.
- New: 5. When you name a tool Dela AI has no help pages for, the card **Your tools' help pages** shows under the answer. Paste the link to the tool's help center and click **Read this link**. If you do not have the link, click **Find it for me**: Dela AI searches the web for the tool's help center and reads it. The button says how many Dela AI actions it uses before you click.

Change 4, "How to use it", the old step 5, now step 6. The three sentences about **Focus** are for the Lawfecta Team only until dela_training is on for everyone.
- Old: 5. Look at the card **Your playbook so far** at the right of the page. It shows from Dela AI's first answer on. Each part says "Dela AI has this" or "Not yet". A part that does not fit your task says "Does not apply".
- New: 6. Look at the card **Your playbook so far** at the right of the page. It shows from Dela AI's first answer on. Each part says "Dela AI has this" or "Not yet". A part that does not fit your task says "Does not apply". Under the title the card says what you are doing, for example "Writing down how your firm does it today". **Focus** names the kind of work Dela AI is concentrating on; click **Change** next to it to pick another and click **Use this focus**. **Rules to keep in mind** lists each rule as "Confirmed by you" or "Attorney to verify". **Still to confirm** lists what Dela AI does not know yet.

Change 5, "How to use it", the old step 6, now step 7. Only the number changed.
- Old: 6. Click **Generate playbook now** whenever you are ready. The button is under Dela AI's newest answer and at the bottom of the card. Dela AI writes the playbook and opens the draft in your Library. This takes about a minute.
- New: 7. Click **Generate playbook now** whenever you are ready. The button is under Dela AI's newest answer and at the bottom of the card. Dela AI writes the playbook and opens the draft in your Library. This takes about a minute.

Change 6, "Use it to full capacity", four new bullets after the bullet that starts "If Dela AI got something wrong" and before the bullet that starts "Paste the help link of a tool Dela AI does not know". The third and fourth are for the Lawfecta Team only until dela_training is on for everyone.
- New: - Click **Not sure** when you do not know an answer. Dela AI keeps the point under **Still to confirm** and marks it "To confirm" in the draft, so nothing is guessed.
- New: - Every few answers Dela AI sums up what it has and what is still to confirm. Read it and correct anything that is off.
- New: - Tell Dela AI which state or states your firm practises in. It asks once when it does not know, because rules differ by state.
- New: - When a rule may apply to the work, Dela AI recommends it, names its source and asks you to confirm. A rule you confirm is written into the playbook at the step it governs. A rule you have not confirmed shows in the draft as "Attorney to verify".

Change 7, "Rules and common mistakes", three new bullets after the bullet "A help link must be a public help or support page. A page behind a login is refused." and before the bullet that starts "The first playbook asks for your firm profile once". The second is for the Lawfecta Team only until tool_web_search is on for everyone, the third until dela_training is on for everyone.
- New: - Dela AI does not decide which rules apply to your firm, and it does not state a legal deadline on its own. You confirm each rule. Check the source before you rely on it.
- New: - **Find it for me** uses a Dela AI action only when Dela AI finds the help site and reads it. A search that finds nothing uses none. With your own AI key, the search runs on your key and uses no Dela AI actions.
- New: - **Focus** decides which of Lawfecta's guidance Dela AI uses. A marketing playbook uses marketing guidance only. If the focus is wrong, change it before you go on.

Change 8, "If something goes wrong", one new bullet after the bullet that starts "A message that your Library is full" and before the bullet that starts "Dela AI asks about something you already said" (Lawfecta Team only until tool_web_search is on for everyone).
- New: - **Find it for me** says it could not find the tool's help center: paste the link to the help center and click **Read this link**. No Dela AI action was used.

Steps added or removed: one step added, the new step 5 (full text in change 3). No step removed. The old steps 5 and 6 are now steps 6 and 7.

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None

No picture was added in this release, because the project is at its file host's size limit. An annotated screenshot of the card "Dela AI's question" (pointing at the question and at the four fixed answers) would be good to add to step 3 of the article later, once there is room.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff c6d39d7b: one article changed, no picture changed).
- [x] Every button and box name matches the screen (checked against app/dela-app.js: "Dela AI's question", "Not sure", "Skip for now", "Not applicable", "Show me an example", "Your tools' help pages", "Read this link", "Find it for me", "Focus", "Change", "Use this focus", "Rules to keep in mind", "Confirmed by you", "Attorney to verify", "Still to confirm", "Generate playbook now").
- [x] Every number comes from settings and matches config/decisions.json (ai.tools.find_cost_actions is 1; the article states no number).
- [x] Every category and section name matches this project (Platform Overview, Dela AI, as in the earlier hand-off for this article).
- [x] Every screenshot shows the released version (there are none).
