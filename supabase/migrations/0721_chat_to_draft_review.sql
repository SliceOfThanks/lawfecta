-- step 142 (docs/briefs/step-142-chat-to-sop-first-draft.md), the part after the draft: what the card
-- "Can someone new follow this?" says about a document made from a chat, and the finishing pass.
-- Additive and safe to run twice: one function that only reads, one small table and two functions for the plan of a
-- finishing pass, so a second click with the same request gets the same plan with no second AI call, and one small
-- table and two functions that count a member's free preparations (the quick answers card and the pass's questions),
-- and one function the nightly document job calls to clear out what is past its day.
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
-- document changes it is not handed back. It goes away after a day (dela_c2d_daily below, every night), with the
-- document, and with the member: deleting a person deletes their plans (AI review of the step, Data and privacy 1).
create table if not exists doc_finish_plans (
  person_id uuid not null references people(id) on delete cascade,
  request_id text not null,
  playbook_id uuid not null references playbooks(id) on delete cascade,
  version int not null,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  primary key (person_id, request_id)
);
-- A database that got this table from an earlier draft of this file (the link without "on delete cascade") gets the
-- link made again; everywhere else this finds nothing to do.
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'doc_finish_plans'::regclass and confrelid = 'people'::regclass and contype = 'f' and confdeltype <> 'c';
  if c is not null then
    execute format('alter table doc_finish_plans drop constraint %I', c);
    alter table doc_finish_plans add constraint doc_finish_plans_person_id_fkey foreign key (person_id) references people(id) on delete cascade;
  end if;
end $$;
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
-- has had the setting documents.chat.free_checks_per_day of them in the last 24 hours. Holds no words of anyone: of
-- the request that asked, only a fingerprint (md5) is kept, so the same request sent again is not counted twice.
create table if not exists ai_free_checks (
  id bigserial primary key,
  person_id uuid not null references people(id) on delete cascade,
  kind text not null check (kind in ('quick_answers', 'finish_plan')),
  at timestamptz not null default now(),
  request_hash text
);
alter table ai_free_checks add column if not exists request_hash text; -- for a database that has the table from an earlier draft of this file
create index if not exists ai_free_checks_person on ai_free_checks (person_id, at);
create unique index if not exists ai_free_checks_request on ai_free_checks (person_id, kind, request_hash) where request_hash is not null;
alter table ai_free_checks enable row level security;
revoke all on ai_free_checks from public, anon, authenticated;
revoke all on sequence ai_free_checks_id_seq from public, anon, authenticated;

-- Takes one free preparation for this member: true when Dela AI may be asked now. False when the day's number is used
-- up, and false when this same request already took one (AI review of the step, Tests 5 and Payments 3): a request sent
-- again is counted once and Dela AI is not asked a second time for it. p_max comes from the setting, read by the api;
-- nothing here stands in for it. One member's requests are counted one after the other.
drop function if exists dela_ai_free_check_claim(uuid, text, int); -- the earlier draft of this file, so that one function answers to the name
create or replace function dela_ai_free_check_claim(p_person uuid, p_kind text, p_max int, p_request text default null) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_hash text := case when coalesce(btrim(p_request), '') = '' then null else md5(p_request) end;
begin
  if p_person is null or p_max is null or p_max <= 0 or p_kind not in ('quick_answers', 'finish_plan') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_free_check:' || p_person::text, 0));
  delete from ai_free_checks where at < now() - interval '2 days'; -- rules-ok: housekeeping, not a business number (rows older than the day that is counted)
  if v_hash is not null and exists (select 1 from ai_free_checks where person_id = p_person and kind = p_kind and request_hash = v_hash) then return false; end if;
  if (select count(*) from ai_free_checks where person_id = p_person and at > now() - interval '1 day') >= p_max then return false; end if; -- rules-ok: "a day" is the unit of the setting documents.chat.free_checks_per_day
  insert into ai_free_checks (person_id, kind, request_hash) values (p_person, p_kind, v_hash);
  return true;
end $$;
revoke all on function dela_ai_free_check_claim(uuid, text, int, text) from public, anon, authenticated;

-- Gives one free preparation back: the api calls it when Dela AI could not be reached for that request, so a day of
-- trouble at the AI provider does not use up a member's free preparations. True when one was given back.
create or replace function dela_ai_free_check_return(p_person uuid, p_kind text, p_request text) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  if p_person is null or coalesce(btrim(p_request), '') = '' then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_free_check:' || p_person::text, 0));
  delete from ai_free_checks where person_id = p_person and kind = p_kind and request_hash = md5(p_request);
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function dela_ai_free_check_return(uuid, text, text) from public, anon, authenticated;

-- AI review of the step (Data and privacy 2): kept plans copy words of the document, so they are cleared every night
-- whether or not anyone saves a new plan, and the counted preparations past their day with them. The api's nightly
-- document job (playbooks_daily) calls this. A function of its own: no function of an earlier migration is changed.
create or replace function dela_c2d_daily() returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare n_plans int; n_checks int;
begin
  delete from doc_finish_plans where created_at < now() - interval '1 day'; -- rules-ok: housekeeping, not a business number (a plan is only needed for the minutes of one pass)
  get diagnostics n_plans = row_count;
  delete from ai_free_checks where at < now() - interval '2 days'; -- rules-ok: housekeeping, not a business number (rows older than the day that is counted)
  get diagnostics n_checks = row_count;
  return jsonb_build_object('ok', true, 'plans', n_plans, 'free_checks', n_checks);
end $$;
revoke all on function dela_c2d_daily() from public, anon, authenticated;
