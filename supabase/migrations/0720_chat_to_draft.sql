-- Step 142 (docs/briefs/step-142-chat-to-sop-first-draft.md, Stacey 2026-12-21: "go"): from the Dela AI chat to a
-- draft that reads as finished. Dela AI writes the draft from the chat's own record (the newest answers included),
-- says who the document is written for, asks a few quick answers before it writes, and one finishing pass covers
-- what is left.
-- Additive: one switch, off, and two settings. No table, column or function changes. The new AI calls are logged
-- under the task "chat", which ai_usage already allows. Safe to run twice.
insert into feature_switches (key, label, gate) values ('chat_to_draft', 'From the chat to a finished draft: who the document is written for, quick answers before the draft and one finishing pass (step 142)', 'Stacey checks it on the site, then opens it to everyone') on conflict (key) do nothing;

-- The same rows, word for word, as config/decisions.json writes them into 0003
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.chat.quick_answers_max', '5'::jsonb, 'Quick answers Dela AI asks for before it writes a draft from a chat', 'Library', 'points', 'R', 'Claude 2026-12-21 (step 142 brief, Stacey''s go)', 'The points on the card "Quick answers before I write it" in Ask Dela AI. Each one is optional and "Write it now" is always there. With the setting missing the card is not shown and the draft is written at once.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.chat.finish_max_parts', '12'::jsonb, 'Points one "Finish this with Dela AI" pass covers, and parts of the document it may change', 'Library', 'parts', 'R', 'Claude 2026-12-21 (step 142 brief, Stacey''s go)', 'What is left after that many is counted and stays for the next pass. All answers are added as one version and undone together. With the setting missing the pass is not offered. The ordinary chat beside a document keeps its own limit (documents.chat.max_parts).') on conflict (key) do nothing;
