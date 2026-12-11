-- Step 118a (docs/briefs/step-118a-dela-conversation.md), Stacey 2026-12-11: Ask DELA builds a playbook with the
-- attorney as a conversation. DELA reads what it was given, asks about what is still missing, and the attorney can
-- click "Generate playbook now" at any time. Additive: one switch (off), two settings, one read-only function.
insert into feature_switches (key, label, gate) values
  ('dela_conversation', 'Ask DELA builds a document as a conversation: questions about what is missing, and a button to generate it now (step 118a)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

-- Stacey 2026-12-11 ("all as suggested", question 5): DELA's questions are free, writing the playbook counts as before.
-- The two limits keep "free" from becoming unlimited free chat. They are Claude's suggestion until Stacey confirms them.
insert into settings (key, value, label, section, unit, status, source, note) values
  ('ai.conversation.free_questions_per_chat', '8', 'Questions DELA may ask in one chat, while building a document, that do not count as a DELA action', 'Files and AI', 'questions', 'R', 'Claude 2026-12-11 (step 118a), waiting for Stacey', 'Only an answer that ends with a question about the document is free, and only among the first answers of a chat. After that each answer counts as one DELA action. 0 makes every answer count.'),
  ('ai.conversation.free_questions_per_month', '60', 'Free questions from DELA for one member in one calendar month, over all chats', 'Files and AI', 'questions', 'R', 'Claude 2026-12-11 (step 118a), waiting for Stacey', 'Stops a member from opening new chats to keep the questions free. 0 makes every answer count.')
on conflict (key) do nothing;

-- How many of DELA's answers this member got free this calendar month: chat answers on Lawfecta's key that were
-- logged with no DELA action. Read only.
create or replace function dela_ai_free_questions(p_person uuid, p_side text) returns int
language sql stable set search_path = public, extensions, pg_temp as $$
  select count(*)::int from ai_usage
  where person_id = p_person and side = p_side and task = 'chat' and source = 'lawfecta' and ok and credits = 0
    and at >= date_trunc('month', now())
$$;
revoke all on function dela_ai_free_questions(uuid, text) from public, anon, authenticated;
