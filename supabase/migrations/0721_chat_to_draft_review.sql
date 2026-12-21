-- step 142 (docs/briefs/step-142-chat-to-sop-first-draft.md), the part after the draft: what the card
-- "Can someone new follow this?" says about a document made from a chat, and the finishing pass.
-- Additive and safe to run twice: one function that only reads, one small table and two functions for the plan of a
-- finishing pass, so a second click with the same request gets the same plan with no second AI call, and one small
-- table and one function that count a member's free preparations (the quick answers card and the pass's questions).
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
-- suggestions, never an answer of the member. It is kept with the version of the document it was made from: after the
-- document changes it is not handed back. It goes away after a day, and with the document.
create table if not exists doc_finish_plans (
  person_id uuid not null references people(id),
  request_id text not null,
  playbook_id uuid not null references playbooks(id) on delete cascade,
  version int not null,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  primary key (person_id, request_id)
);
create index if not exists doc_finish_plans_playbook on doc_finish_plans (playbook_id);
create index if not exists doc_finish_plans_created on doc_finish_plans (created_at);
alter table doc_finish_plans enable row level security;
revoke all on doc_finish_plans from public, anon, authenticated;

-- Only the plan of the document as it is now: a plan made from an earlier version is not found
create or replace function dela_doc_finish_plan_get(p_person uuid, p_playbook uuid, p_request text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select f.answer from doc_finish_plans f join playbooks x on x.id = f.playbook_id
  where f.person_id = p_person and f.request_id = left(p_request, 80) and f.playbook_id = p_playbook and f.version = x.current_version
    and dela_pb_rank(dela_pb_role(p_person, x.org_id)) >= 3
$$;
revoke all on function dela_doc_finish_plan_get(uuid, uuid, text) from public, anon, authenticated;

-- p_version: the version of the document the plan was made from. Every save also clears out the plans, anyone's, that
-- are more than a day old: a plan only has to outlive a second click, and it copies words of the document.
create or replace function dela_doc_finish_plan_save(p_person uuid, p_playbook uuid, p_request text, p_version int, p_answer jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks;
begin
  delete from doc_finish_plans where created_at < now() - interval '1 day'; -- rules-ok: housekeeping, not a business number (a plan is only needed for the minutes of one pass)
  select * into x from playbooks where id = p_playbook;
  if x.id is null or coalesce(dela_pb_rank(dela_pb_role(p_person, x.org_id)), 0) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if coalesce(btrim(p_request), '') = '' or p_version is null or jsonb_typeof(p_answer) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  -- The same request for the same version keeps the plan it got; for a newer version the newer plan takes its place
  insert into doc_finish_plans (person_id, request_id, playbook_id, version, answer) values (p_person, left(p_request, 80), x.id, p_version, p_answer)
  on conflict (person_id, request_id) do update set playbook_id = excluded.playbook_id, version = excluded.version, answer = excluded.answer, created_at = now()
    where doc_finish_plans.playbook_id <> excluded.playbook_id or doc_finish_plans.version <> excluded.version;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_doc_finish_plan_save(uuid, uuid, text, int, jsonb) from public, anon, authenticated;

-- AI review of the step: preparing the quick answers card and the questions of a finishing pass can use no Dela AI
-- action (settings ai.credits.quick_answers and ai.credits.finish_plan at 0). So that scripted requests cannot run up
-- Lawfecta's AI bill, each free preparation is counted here, per member, and the api stops asking Dela AI once a member
-- has had the setting documents.chat.free_checks_per_day of them in the last 24 hours. Holds no words of anyone.
create table if not exists ai_free_checks (
  id bigserial primary key,
  person_id uuid not null references people(id) on delete cascade,
  kind text not null check (kind in ('quick_answers', 'finish_plan')),
  at timestamptz not null default now()
);
create index if not exists ai_free_checks_person on ai_free_checks (person_id, at);
alter table ai_free_checks enable row level security;
revoke all on ai_free_checks from public, anon, authenticated;
revoke all on sequence ai_free_checks_id_seq from public, anon, authenticated;

-- Takes one free preparation for this member, or answers false when the day's number is used up. p_max comes from the
-- setting, read by the api; nothing here stands in for it. One member's requests are counted one after the other.
create or replace function dela_ai_free_check_claim(p_person uuid, p_kind text, p_max int) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if p_person is null or p_max is null or p_max <= 0 or p_kind not in ('quick_answers', 'finish_plan') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_free_check:' || p_person::text, 0));
  delete from ai_free_checks where at < now() - interval '2 days'; -- rules-ok: housekeeping, not a business number (rows older than the day that is counted)
  if (select count(*) from ai_free_checks where person_id = p_person and at > now() - interval '1 day') >= p_max then return false; end if; -- rules-ok: "a day" is the unit of the setting documents.chat.free_checks_per_day
  insert into ai_free_checks (person_id, kind) values (p_person, p_kind);
  return true;
end $$;
revoke all on function dela_ai_free_check_claim(uuid, text, int) from public, anon, authenticated;
