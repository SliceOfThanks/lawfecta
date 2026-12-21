-- step 142 (docs/briefs/step-142-chat-to-sop-first-draft.md), the part after the draft: what the card
-- "Can someone new follow this?" says about a document made from a chat, and the finishing pass.
-- Additive and safe to run twice: one function that only reads, one small table and two functions for the plan of a
-- finishing pass, so a second click with the same request gets the same plan with no second AI call.
-- The switch chat_to_draft and its settings come from 0720. Nothing here answers while that switch is off.

-- What the card needs beside the review itself: whether the document came from a chat, how many messages the member
-- wrote in that chat (only for the chat's owner, null for everyone else), and the newest earlier review with a score
-- of a lower version than the newest review (null when there is none).
create or replace function dela_doc_review_c2d(p_person uuid, p_playbook uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare x playbooks; r doc_independent_reviews; b doc_independent_reviews; v_answers int;
begin
  select * into x from playbooks where id = p_playbook;
  if x.id is null or dela_pb_role(p_person, x.org_id) is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not coalesce(dela_switch_on('chat_to_draft', p_person), false) then return jsonb_build_object('ok', true, 'on', false); end if;
  if x.from_chat is not null then
    select case when c.person_id = p_person then (select count(*)::int from ai_messages m where m.chat_id = c.id and m.role = 'user') end into v_answers from ai_chats c where c.id = x.from_chat;
  end if;
  select * into r from doc_independent_reviews where playbook_id = x.id order by created_at desc, id desc limit 1;
  if r.id is not null then
    select * into b from doc_independent_reviews o where o.playbook_id = x.id and o.score is not null and o.version < r.version order by o.created_at desc, o.id desc limit 1;
  end if;
  return jsonb_build_object('ok', true, 'on', true, 'from_chat', x.from_chat is not null, 'answers', v_answers,
    'before', case when b.id is null then null else jsonb_build_object('score', b.score, 'version', b.version) end);
end $$;
revoke all on function dela_doc_review_c2d(uuid, uuid) from public, anon, authenticated;

-- The plan of one finishing pass, kept by the request that asked for it. It holds the questions and Dela AI's
-- suggestions, never an answer of the member. It goes away with the document.
create table if not exists doc_finish_plans (
  person_id uuid not null references people(id),
  request_id text not null,
  playbook_id uuid not null references playbooks(id) on delete cascade,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  primary key (person_id, request_id)
);
create index if not exists doc_finish_plans_playbook on doc_finish_plans (playbook_id);
alter table doc_finish_plans enable row level security;
revoke all on doc_finish_plans from public, anon, authenticated;

create or replace function dela_doc_finish_plan_get(p_person uuid, p_playbook uuid, p_request text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select f.answer from doc_finish_plans f join playbooks x on x.id = f.playbook_id
  where f.person_id = p_person and f.request_id = left(p_request, 80) and f.playbook_id = p_playbook and dela_pb_rank(dela_pb_role(p_person, x.org_id)) >= 3
$$;
revoke all on function dela_doc_finish_plan_get(uuid, uuid, text) from public, anon, authenticated;

create or replace function dela_doc_finish_plan_save(p_person uuid, p_playbook uuid, p_request text, p_answer jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks;
begin
  select * into x from playbooks where id = p_playbook;
  if x.id is null or coalesce(dela_pb_rank(dela_pb_role(p_person, x.org_id)), 0) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if coalesce(btrim(p_request), '') = '' or jsonb_typeof(p_answer) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into doc_finish_plans (person_id, request_id, playbook_id, answer) values (p_person, left(p_request, 80), x.id, p_answer) on conflict (person_id, request_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_doc_finish_plan_save(uuid, uuid, text, jsonb) from public, anon, authenticated;
