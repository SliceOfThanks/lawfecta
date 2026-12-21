# Release hand-off: choose the AI models (OpenAI and Claude, main and secondary), version step 133

Written 2026-12-14, released 2026-12-21. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the "AI models" card in the admin area. The Lawfecta Team owner chooses the OpenAI model and the Claude model from lists, says which is the main AI, and can let the secondary AI step in when the main AI fails.
- Version: step 133
- Where: Live (www.lawfecta.co)
- For: the Lawfecta Team owner. Attorneys and freelancers have nothing new to click.
- Switch: none. The card is for the owner only. Nothing changes for members until the owner saves a choice: the main AI stays OpenAI and the secondary stays off.
- In short: Dela AI on Lawfecta's AI can now run on Claude (Anthropic) or OpenAI, with the other as a backup. Members who use their own AI key are not affected. The reminder before client details go to Dela AI names the AI company that receives the text.
- Page: admin area, "AI and files", card "AI models" (https://www.lawfecta.co/dela-admin?tab=aifiles). For members: "Ask Dela AI" (https://www.lawfecta.co/dela?tab=ask), the client details reminder only.

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

Checked with git diff between the last released version (1cd34495) and this one: no file under docs/help/articles or docs/images/help changed.

## 3. Articles to create
None. The card is in the admin area, which has no Help Center category. It carries its own "?" tip.

## 4. Articles to revise
None. The two articles that name OpenAI, "Use your own AI key (OpenAI or Claude)" (category Everyone) and "Dela AI actions and usage" (category Everyone), speak only about a member's own key and stay correct word for word.

## 5. Articles to remove
None.

## 6. Articles moved or renamed
None.

## 7. Screenshots
None.

## 8. Wording members may ask about (for support answers, not an article change)
- The reminder in "Ask Dela AI" when a message holds client details and runs on Lawfecta's AI now reads, with OpenAI as the main AI: "This includes client details. They go to OpenAI to run Dela AI, which may keep them up to 30 days for abuse checks. Continue?"
- With Claude as the main AI it reads: "This includes client details. They go to Anthropic (Claude) to run Dela AI. Continue?"
- With the secondary on it names both, the main AI first, for example: "This includes client details. They go to Anthropic (Claude) or OpenAI to run Dela AI. OpenAI may keep them up to 30 days for abuse checks. Continue?"
- A member on their own AI key never sees this reminder, as before.
