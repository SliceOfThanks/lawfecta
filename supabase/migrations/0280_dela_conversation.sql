-- Step 118a (docs/briefs/step-118a-dela-conversation.md), Stacey 2026-12-11: Ask DELA builds a playbook with the
-- attorney as a conversation. DELA reads what it was given, asks about what is still missing, and the attorney can
-- click "Generate playbook now" at any time. Additive: one switch (off), three settings, one table and one function.
insert into feature_switches (key, label, gate) values
  ('dela_conversation', 'Ask DELA builds a document as a conversation: questions about what is missing, and a button to generate it now (step 118a)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

-- Stacey 2026-12-11 ("all as suggested", question 5): DELA's questions are free, writing the playbook counts as before.
-- The two limits keep "free" from becoming unlimited free chat. They are Claude's suggestion until Stacey confirms them.
-- The same three rows, word for word, as config/decisions.json writes them into 0003 (AI review issue 51).
insert into settings (key, value, label, section, unit, status, source, note) values ('ai.conversation.free_questions_per_chat', '8'::jsonb, 'Questions DELA may ask in one chat, while building a document, that do not count as a DELA action', 'UX Phase 4: approved version, AI helpers, appearance', 'questions', 'R', 'Claude 2026-12-11 (step 118a), waiting for Stacey', 'Only a short answer that ends with a question about the document is free. After that each answer counts as one DELA action. 0 makes every answer count.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('ai.conversation.free_questions_per_month', '60'::jsonb, 'Free questions from DELA for one member in one calendar month, over all chats', 'UX Phase 4: approved version, AI helpers, appearance', 'questions', 'R', 'Claude 2026-12-11 (step 118a), waiting for Stacey', 'Stops a member from opening new chats to keep the questions free. 0 makes every answer count.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('ai.conversation.free_question_max_chars', '700'::jsonb, 'Longest answer from DELA that can be a free question', 'UX Phase 4: approved version, AI helpers, appearance', 'characters', 'R', 'Claude 2026-12-11 (step 118a), waiting for Stacey', 'A longer answer counts as one DELA action, so a full answer can never pass as a question.') on conflict (key) do nothing;

-- Each free question is one row, claimed in one step. AI review issue 50: the count and the claim happen together under
-- a lock on the member, so several messages sent at the same moment cannot all take the last free question, and the
-- chat's count is the chat's whole history, not only the part sent to the AI. Append-only.
create table if not exists ai_free_questions (
  id bigserial primary key,
  at timestamptz not null default now(),
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  chat_id uuid not null,
  request_id text not null,
  unique (chat_id, request_id)
);
create index if not exists ai_free_questions_person on ai_free_questions (person_id, side, at desc);
alter table ai_free_questions enable row level security;
revoke all on ai_free_questions from public, anon, authenticated;
drop trigger if exists ai_free_questions_append_only on ai_free_questions;
create trigger ai_free_questions_append_only before update or delete on ai_free_questions for each row execute function dela_no_change();

-- True when this answer may be free: the limits are read here, at the moment of the claim. The same request asked
-- again keeps its claim and takes no second one.
create or replace function dela_ai_free_question_claim(p_person uuid, p_side text, p_chat uuid, p_request text) returns boolean
language plpgsql set search_path = public, extensions, pg_temp as $$
declare
  v_chat int := greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_chat', 0), 0), 0);
  v_month int := greatest(coalesce(dela_int_setting('ai.conversation.free_questions_per_month', 0), 0), 0);
begin
  if p_person is null or p_chat is null or coalesce(p_request, '') = '' or v_chat = 0 or v_month = 0 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_free_question:' || p_person::text, 0));
  -- Whose chat it is comes first (AI review issue 51): a repeated request keeps its claim only for the chat's own member
  if not exists (select 1 from ai_chats where id = p_chat and person_id = p_person and side = p_side) then return false; end if;
  if exists (select 1 from ai_free_questions where chat_id = p_chat and request_id = p_request) then return true; end if;
  if (select count(*) from ai_free_questions where chat_id = p_chat) >= v_chat then return false; end if;
  if (select count(*) from ai_free_questions where person_id = p_person and side = p_side and at >= date_trunc('month', now())) >= v_month then return false; end if;
  insert into ai_free_questions (person_id, side, chat_id, request_id) values (p_person, p_side, p_chat, left(p_request, 80));
  return true;
end $$;
revoke all on function dela_ai_free_question_claim(uuid, text, uuid, text) from public, anon, authenticated;
