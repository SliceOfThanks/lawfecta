# Feature brief: choose the AI models in the admin area (OpenAI and Claude, main and secondary)

Step: 131   Spec references: Architecture "AI" (Lawfecta's key by default, members may bring their own key, never a silent fallback to Lawfecta's key); step 2a (AI and files)
Status: questions answered (Stacey answered 1 and 2 on 2026-12-13; Claude answered 3 to 10 in acceleration mode on 2026-12-14)

## Who
The Lawfecta Team owner (Stacey). Nobody else: Team members who are not owners do not see the card, and members never see it.
Members on every plan are affected only in this way: the answers, drafts and checks they get on Lawfecta's key come from the model the owner chose.
A member who uses their own OpenAI or Claude key is not affected at all.

## What
The owner wants to see which AI runs Dela AI, choose the model from a list, add Claude next to OpenAI, say which of the two is the main AI (the one Lawfecta pays for first) and which is the secondary, and have the lists follow the providers' releases without any choice changing by itself.

Done looks like this:
- The admin area says in one line what runs now: the main AI and its model, the secondary AI and its model, and the speech to text model.
- A dropdown of OpenAI models and a dropdown of Claude models, read from the providers with Lawfecta's keys. A model that appeared in the last 14 days is marked "New". A model a provider stopped offering is marked "No longer offered".
- "Main AI": OpenAI or Claude. The other one is the secondary.
- "If the main AI fails, use the secondary": Yes or No. With Yes, a request the main provider could not answer runs once on the secondary, so the member still gets an answer.
- "Test this model" asks the chosen model one short question before anything is saved.
- A table of which model answered in the last 7 days, and how often the secondary stepped in.
- Every AI job on Lawfecta's key follows the main AI: Ask Dela AI, the helper buttons, and the background checks (file safety check, review check, message check, milestone check, meeting summary, dispute draft, the guide, playbook conversion and the rest). Before this step about 13 of them were fixed to OpenAI.

## Where
- Lawfecta (www.lawfecta.co), admin area, "AI and files" tab, first card: "AI models" (admin/dela-admin.js, aiModelsCard).
- The same four settings stay in the admin area under Settings, section "Files and AI", for the history and undo. They now refuse a model that is not on the provider's list.
- Members see one changed sentence: the reminder before client details go to Dela AI on Lawfecta's key names who receives the text (OpenAI, Anthropic (Claude), or both when the secondary is on).
- Server: supabase/functions/api/app.ts (lawfectaAsk and the routes /admin/ai-models, /admin/ai-models/refresh, /admin/ai-models/test), supabase/functions/api/lib/ai/providers.ts, migration 0620.

## When
- The lists refresh once a day by themselves (worker job ai_models_refresh) and whenever the owner presses "Refresh the list now".
- A change takes effect from the next request after "Save AI models".
- The secondary steps in only at the moment a request on the main AI fails, and only when that failure came within 40 seconds (a setting), so a slow failure does not run past the server's time limit.
- Nothing changes at release: the main AI stays OpenAI on gpt-5.4-mini and the secondary stays off until the owner chooses otherwise.

## Why
- The owner did not know which model ran Dela AI, and the model was a typed text box where a typo was silently replaced by another model.
- Claude as the main AI is the owner's preference; OpenAI stays connected as the backup.
- With the secondary on, an outage or an empty credit balance at one provider no longer stops Dela AI for members.
- The cost report to the Team is only right when the model that really answered is recorded, and it now is (provider, model, and whether the secondary answered).

## How it could go wrong
- A typed model name that does not exist: refused on save ("model_not_in_list"); the dropdown offers only models on the list.
- The chosen model is retired by the provider: it stays chosen and stays listed, marked "No longer offered", and the card shows a red note. Requests fail plainly with the secondary off, or run on the secondary with it on. No model is ever substituted quietly on Lawfecta's key.
- A provider's key is missing in Supabase secrets: the card says so in red, and the card will not save that provider as the main AI. If the main key goes missing later, the secondary runs everything while it is on.
- Both providers fail: each is tried once, the member gets the usual plain failure, and the Dela AI action is given back.
- A request that fails for its own reasons (too long, refused by the model, not accepted): not sent to the other provider. The same text would fail there or, for a refusal, should not be shopped around.
- Double counting: Dela AI actions are reserved once and settled once, whichever AI answers.
- A member's own key: never swapped to the other provider and never to Lawfecta's key. Unchanged rule, tested again here.
- Claude and JSON: the background checks need one JSON object and Claude has no JSON switch without a schema. The instruction is added to the request and the object is cut out of the answer, also when Claude wraps it in words or a code fence. An answer that still cannot be read counts as no check, as before.
- A model that does not accept the two optional Claude request fields (effort, safety fallback): the request is sent once more without them.
- A failed or empty list read: marks nothing as gone and is recorded with its reason.
- Someone who is not an owner: cannot read the card, refresh, test or save (server checks, not only the screen).
- Two owners saving at once: each setting saves on its own with history; the last save wins and both are in the history with undo.
- Speech to text: Claude's API does not take sound, so talking and recordings stay on OpenAI whichever AI is the main one. If OpenAI's key is missing, talking is off and the page says so.
- Cost surprise: choosing a costly model raises the cost of every small background check. The card's price note and the 7-day table make this visible; the choice is the owner's.
- Privacy wording: the reminder to members must name the provider that receives the text. It does. The sentence about keeping text "up to 30 days for abuse checks" is OpenAI's and is said only about OpenAI; see question 8. Saving Claude as the main AI, or turning the secondary on, first shows the owner a pop-up that names the company the text will go to.
- The secondary answers: the saved chat answer and the usage line both name the AI that wrote the answer, so the record of which company received a text is right.
- Known gap (AI review 96, for a later step): when both AIs fail, the usage line names the main AI only, not both that were tried. A save of several choices is made one setting at a time, so a refusal in the middle leaves the earlier ones saved; the card reloads and shows what is saved.

## Help article
None for members: this is an owner-only admin card, and no Help Center category is for the Lawfecta Team. The card carries its own "?" tip (ai_models) that explains main, secondary, the lists and who is affected. The two member articles that mention OpenAI ("Use your own AI key (OpenAI or Claude)" and "Dela AI actions and usage") speak about a member's own key and stay correct.

## Settings and switches it uses
- ai.default_provider (exists): the main AI, "openai" or "anthropic". Now checked on save.
- ai.model.openai, ai.model.anthropic, ai.model.transcribe (exist): the chosen models. Now checked against the provider's list on save.
- ai.secondary_on (new, false): whether the secondary steps in.
- ai.secondary_within_seconds (new, 40, at most 300): the secondary steps in only when the main AI failed within this many seconds.
- ai.models.new_days (new, 14): how long a newly seen model is marked "New".
- ai.price_cents_per_mtok (exists): Claude's prices were added (from Anthropic's price list, cached 2026-11-03). OpenAI's newer models have no price yet; see question 9.
- No new switch: the feature is owner-only and changes nothing until the owner saves a choice. Secrets: OPENAI_API_KEY and ANTHROPIC_API_KEY in Supabase, entered by Stacey.

## Questions to make it better
1. When the main AI fails, what should the secondary do? Stacey 2026-12-13: step in automatically.
2. Should the background jobs follow the main AI too? Stacey 2026-12-13: everything follows the main.
3. Should Lawfecta's key keep replacing a missing model with "the newest mini model"? Claude: no. The owner now chooses the model, so a quiet replacement would hide a wrong choice and a wrong cost. Members' own keys keep the replacement, because they cannot choose a model.
4. Which failures let the secondary step in? Claude: only the provider's own (down, too busy, out of credit, key refused, model gone). Not a request that is too long, refused or malformed.
5. How long may the main AI take to fail before the secondary is skipped? Claude: 40 seconds, as a setting, so the two tries together stay inside the server's time limit.
6. How long is a model "New"? Claude: 14 days, as a setting. Models found by the very first refresh are not marked.
7. Which OpenAI models go in the dropdown? Claude: chat models whose name starts with "gpt-", without dated copies and without speech, image, search, embedding and similar models. The "o" reasoning models are left out for now because they take different request fields; they can be added in a later step if Stacey wants them.
8. What does the member reminder say about Anthropic keeping text? Claude (changed after AI review 96): the sentence names the receiver. The words "may keep them up to 30 days for abuse checks" are said only about OpenAI, whose terms they are. Nothing is claimed about how long Anthropic keeps text until Stacey confirms the terms of Lawfecta's Anthropic account; then the sentence for Claude can say it. The card also asks the owner to confirm before member text starts going to another AI company.
9. Prices for the cost report? Claude: Claude's prices are added. OpenAI's prices for gpt-5.4-mini and newer could not be checked from here, so they are not guessed; the card says when the chosen model has no price and the report uses the default row until Stacey enters one in Settings, "AI provider prices".
10. Should speech to text move too? Claude: no. Claude's API does not take sound. The speech model gets its own dropdown, OpenAI only.

## Success looks like
- Deno tests supabase/functions/api/ai_models_test.ts (21) and the changed ai_files_test.ts pass; SQL test supabase/tests/ai_model_choice_test.sql passes; browser test tests/pw/ai-models-test.js passes; tools/rules_check.py is clean; GitHub Tests are green.
- On the site, as the owner (stacey@lawfecta.com), admin area, "AI and files": the "AI models" card shows "Now running"; "Refresh the list now" fills both dropdowns; "Test this model" answers for one OpenAI and one Claude model; saving Claude as the main AI changes the "Now running" line; one Ask Dela AI question is then answered and the 7-day table shows a Claude row; switching back to OpenAI works the same way.
- Only real use can prove: a real Claude answer for each background check, and a real fallback when a provider is really down (docs/PILOT_CHECKS.md).
