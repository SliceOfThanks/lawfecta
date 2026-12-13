-- Step 122c: "Find it for me" (Stacey 2026-12-12). While an attorney builds a playbook in Ask DELA, for a tool DELA has
-- no help notes on, DELA searches the web for the tool's help center with the AI provider's own web search (no new
-- vendor), reads it with the existing tool reading (step 96b-2) and keeps the note for the firm.
-- Stacey's rules: the cost in Dela AI actions is stated before every use; a member on their own AI key uses that key and
-- no Dela AI actions; no new vendor.
-- Behind its own switch, tool_web_search, which starts OFF. It also needs tool_reading, because the reading is what it starts.
-- Additive: one switch, three settings, one table, one column, three check lists that gain one value each, new
-- functions, and three functions of 0181 replaced with the same answers plus the new value. Safe to run twice.

insert into feature_switches (key, label, gate) values
  ('tool_web_search', '"Find it for me": DELA searches the web for a tool''s help center and reads it (step 122c)', 'Stacey reads the step 122c check report first')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('ai.tools.find_cost_actions', '1'::jsonb, 'Dela AI actions one "Find it for me" uses', 'Guided setup and Automate or delegate', 'actions', 'R', 'Stacey 2026-12-12 (step 122c, "Find it for me")',
    'Shown before every use. Charged only when DELA found a help site and started reading it. A member on their own AI key uses that key and no Dela AI actions.'),
  ('ai.tools.search_max_results', '5'::jsonb, 'Most web addresses DELA looks at in one "Find it for me"', 'Guided setup and Automate or delegate', 'addresses', 'R', 'Stacey 2026-12-12 (step 122c, "Find it for me")',
    'Only public https addresses are looked at, best match first.'),
  ('ai.tools.search_per_day', '20'::jsonb, 'Most "Find it for me" searches for one firm in a day', 'Guided setup and Automate or delegate', 'searches', 'R', 'Stacey 2026-12-12 (step 122c, "Find it for me")',
    'Keeps the cost known and stops a loop of searches.')
on conflict (key) do nothing;

-- The AI usage log gains the task "tool_find" (every value it had is kept)
alter table ai_usage drop constraint if exists ai_usage_task_check;
alter table ai_usage add constraint ai_usage_task_check check (task in ('chat', 'file', 'voice', 'key_test', 'client_check', 'conduct_review', 'milestone_check', 'review_check', 'dispute_draft', 'guide', 'area', 'area_ask', 'tool_find'));

-- A firm's tool can now come from a search, and a reading can be started by one
alter table firm_tools drop constraint if exists firm_tools_source_check;
alter table firm_tools add constraint firm_tools_source_check check (source in ('catalog', 'pasted', 'search'));
alter table firm_tool_reads drop constraint if exists firm_tool_reads_reason_check;
alter table firm_tool_reads add constraint firm_tool_reads_reason_check check (reason in ('saved', 'added', 'again', 'help_link', 'find'));
-- A reading that "Find it for me" started is already paid for by the find: its note uses no more Dela AI actions, and
-- it does not use one of the firm's free readings either
alter table firm_tool_reads add column if not exists paid boolean not null default false;

-- Who "Find it for me" reaches: the reading must reach them too. At "staff" the listed test accounts get it as well.
create or replace function dela_tool_find_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_tool_reading_on(p_person)
    and (dela_switch_on('tool_web_search', p_person)
      or ((select state from feature_switches where key = 'tool_web_search') = 'staff' and dela_test_member(p_person)))
$$;
revoke all on function dela_tool_find_on(uuid) from public, anon, authenticated;

-- One row per "Find it for me": who asked, for which product, how it ended and what was charged. The same request
-- twice finds its row here, so it searches once and charges once. Web pages and the search's words are never kept.
create table if not exists tool_finds (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  person_id uuid not null references people(id),
  request_id text not null check (length(request_id) between 1 and 80),
  name text not null check (length(name) between 1 and 60),
  state text not null default 'started' check (state in ('started', 'found', 'not_found', 'failed', 'refused')),
  source text not null default '' check (source in ('', 'lawfecta', 'own')),
  reservation_id uuid,
  charged int not null default 0 check (charged >= 0),
  result jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz
);
create unique index if not exists tool_finds_once on tool_finds (person_id, request_id);
create index if not exists tool_finds_org on tool_finds (org_id, created_at);
alter table tool_finds enable row level security;
revoke all on tool_finds from anon, authenticated;

-- Searches this firm made in the last day. A find refused before any search (no actions left, AI off) is not one.
create or replace function dela_tool_find_used(p_org uuid) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select count(*)::int from tool_finds where org_id = p_org and state <> 'refused' and created_at > now() - interval '1 day'
$$;
revoke all on function dela_tool_find_used(uuid) from public, anon, authenticated;

-- May this member use "Find it for me" now, for this product? Checked for the quote and again when the find starts:
-- the switch, an attorney's own firm, the owner or a manager (the same right as "Add a tool"), a usable name, a tool
-- DELA has no notes on yet, room on the firm's list, and the firm's searches today.
create or replace function dela_tool_find_check(p_person uuid, p_name text, p_max int) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); v_name text := btrim(coalesce(p_name, '')); t firm_tools;
  v_used int; v_cap int := dela_int_setting('ai.tools.search_per_day', 20);
begin
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if not dela_tool_find_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'find_off'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if length(v_name) > 60 then return jsonb_build_object('ok', false, 'reason', 'bad_name'); end if;
  if v_name <> '' then
    select * into t from firm_tools where org_id = v_org and status = 'active' and lower(name) = lower(v_name);
    if t.id is not null and t.read_state = 'done' then return jsonb_build_object('ok', false, 'reason', 'already_known', 'tool_id', t.id); end if;
    if t.id is not null and t.read_state = 'reading' then return jsonb_build_object('ok', false, 'reason', 'reading_now', 'tool_id', t.id); end if;
    if t.id is null and (select count(*) from firm_tools where org_id = v_org and status = 'active') >= greatest(coalesce(p_max, 30), 1) then
      return jsonb_build_object('ok', false, 'reason', 'too_many_tools', 'max', p_max);
    end if;
  end if;
  v_used := dela_tool_find_used(v_org);
  if v_used >= v_cap then return jsonb_build_object('ok', false, 'reason', 'daily_cap_reached', 'used_today', v_used, 'per_day', v_cap); end if;
  return jsonb_build_object('ok', true, 'org_id', v_org, 'used_today', v_used, 'per_day', v_cap);
end $$;
revoke all on function dela_tool_find_check(uuid, text, int) from public, anon, authenticated;

-- Start one find. The same request again returns how the first one ended (or "in_progress" while it runs). A find
-- that never ended (the server stopped) is closed as failed after three minutes and its reserved actions are given back.
create or replace function dela_tool_find_start(p_person uuid, p_request text, p_name text, p_max int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); v_name text := btrim(coalesce(p_name, '')); v_req text := left(btrim(coalesce(p_request, '')), 80);
  r tool_finds; c jsonb; v_id uuid;
begin
  if v_req = '' or v_name = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  perform pg_advisory_xact_lock(hashtextextended('toolfinds:' || v_org::text, 0));
  select * into r from tool_finds where person_id = p_person and request_id = v_req for update;
  if r.id is not null then
    if r.state = 'started' and r.created_at > clock_timestamp() - interval '3 minutes' then return jsonb_build_object('ok', false, 'reason', 'in_progress'); end if;
    if r.state = 'started' then
      if r.reservation_id is not null then perform dela_quota_finish(r.reservation_id, false); end if;
      update tool_finds set state = 'failed', charged = 0, result = jsonb_build_object('ok', false, 'reason', 'search_failed'), finished_at = now() where id = r.id returning * into r;
    end if;
    return jsonb_build_object('ok', true, 'duplicate', true, 'find_id', r.id, 'state', r.state, 'result', r.result);
  end if;
  c := dela_tool_find_check(p_person, v_name, p_max);
  if not (c->>'ok')::boolean then return c; end if;
  -- One running find per firm and tool: a second click from a reloaded page or another tab (a new request) waits for the first
  if exists (select 1 from tool_finds where org_id = v_org and lower(name) = lower(v_name) and state = 'started' and created_at > clock_timestamp() - interval '3 minutes') then
    return jsonb_build_object('ok', false, 'reason', 'in_progress');
  end if;
  insert into tool_finds (org_id, person_id, request_id, name) values (v_org, p_person, v_req, v_name) returning id into v_id;
  return jsonb_build_object('ok', true, 'find_id', v_id);
end $$;
revoke all on function dela_tool_find_start(uuid, text, text, int) from public, anon, authenticated;

-- Which key the find runs on and the actions reserved for it, kept so an unfinished find can give them back
create or replace function dela_tool_find_reserved(p_find uuid, p_source text, p_reservation uuid) returns void language sql set search_path = public, extensions, pg_temp as $$
  update tool_finds set source = case when p_source = 'lawfecta' then 'lawfecta' else 'own' end, reservation_id = p_reservation where id = p_find and state = 'started'
$$;
revoke all on function dela_tool_find_reserved(uuid, text, uuid) from public, anon, authenticated;

-- The end of one find, once: a second finish changes nothing
create or replace function dela_tool_find_finish(p_find uuid, p_state text, p_result jsonb, p_charged int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r tool_finds;
begin
  if coalesce(p_state, '') not in ('found', 'not_found', 'failed', 'refused') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into r from tool_finds where id = p_find for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.state <> 'started' then return jsonb_build_object('ok', true, 'duplicate', true, 'state', r.state, 'result', r.result); end if;
  update tool_finds set state = p_state, result = coalesce(p_result, '{}'), charged = case when p_state = 'found' then greatest(coalesce(p_charged, 0), 0) else 0 end, finished_at = now() where id = p_find;
  perform dela_audit('member', r.person_id, 'firm_tool_find', 'organization', r.org_id::text,
    jsonb_build_object('tool', r.name, 'state', p_state, 'source', r.source, 'charged', case when p_state = 'found' then greatest(coalesce(p_charged, 0), 0) else 0 end, 'reason', left(coalesce(p_result->>'reason', ''), 40)));
  return jsonb_build_object('ok', true, 'state', p_state);
end $$;
revoke all on function dela_tool_find_finish(uuid, text, jsonb, int) from public, anon, authenticated;

-- ---------- The three functions of 0181 that gain the new value ----------

-- One tool added to the firm's list. As in 0181, and a tool DELA found by a search ("search": its address is the help
-- site DELA found, public https, checked by the api).
create or replace function dela_firm_tool_add(p_person uuid, p_tool jsonb, p_max int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); v_id uuid; v_name text := left(btrim(coalesce(p_tool->>'name', '')), 60);
begin
  if not dela_tool_reading_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'reading_off'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if v_name = '' or coalesce(p_tool->>'source', '') not in ('catalog', 'pasted', 'search') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if p_tool->>'source' = 'search' and not dela_tool_find_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'find_off'); end if;
  if p_tool->>'source' in ('pasted', 'search') and coalesce(p_tool->>'url', '') not like 'https://%' then return jsonb_build_object('ok', false, 'reason', 'https_only'); end if;
  perform pg_advisory_xact_lock(hashtextextended('firmtools:' || v_org::text, 0));
  select id into v_id from firm_tools where org_id = v_org and status = 'active' and lower(name) = lower(v_name);
  if v_id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'id', v_id, 'tools', dela_firm_tools_list(p_person)); end if;
  if (select count(*) from firm_tools where org_id = v_org and status = 'active') >= greatest(coalesce(p_max, 30), 1) then return jsonb_build_object('ok', false, 'reason', 'too_many_tools', 'max', p_max); end if;
  insert into firm_tools (org_id, name, url, source, added_by) values (v_org, v_name, case when p_tool->>'source' in ('pasted', 'search') then left(p_tool->>'url', 500) else '' end, p_tool->>'source', p_person) returning id into v_id;
  perform dela_audit('member', p_person, 'firm_tool_added', 'organization', v_org::text, jsonb_build_object('name', v_name));
  return jsonb_build_object('ok', true, 'id', v_id, 'tools', dela_firm_tools_list(p_person));
end $$;
revoke all on function dela_firm_tool_add(uuid, jsonb, int) from public, anon, authenticated;

-- Start one reading. As in 0181, and the reason "find": started by "Find it for me", only while that switch reaches
-- the member. It is marked paid (the find paid for it) and is not one of the firm's free readings.
create or replace function dela_firm_tool_read_start(p_person uuid, p_tool uuid, p_reason text, p_request text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); t firm_tools; r firm_tool_reads; v_free boolean; v_id uuid;
begin
  if not dela_tool_reading_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'reading_off'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if coalesce(p_reason, '') not in ('saved', 'added', 'again', 'help_link', 'find') or coalesce(btrim(p_request), '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if p_reason = 'find' and not dela_tool_find_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'find_off'); end if;
  select * into t from firm_tools where id = p_tool and org_id = v_org and status = 'active' for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into r from firm_tool_reads where tool_id = p_tool and request_id = left(p_request, 120);
  if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'read_id', r.id, 'free', r.free); end if;
  select * into r from firm_tool_reads where tool_id = p_tool and state = 'queued' and created_at > now() - interval '15 minutes' order by created_at desc limit 1;
  if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'reading', true, 'read_id', r.id, 'free', r.free); end if;
  perform pg_advisory_xact_lock(hashtextextended('toolreads:' || v_org::text, 0));
  v_free := p_reason <> 'find' and (dela_firm_tool_budget(v_org)->>'free_left')::int > 0;
  if not v_free and p_reason in ('saved', 'added') then
    update firm_tools set read_state = 'needs_you', read_note = 'free_used' where id = p_tool;
    return jsonb_build_object('ok', false, 'reason', 'free_used');
  end if;
  insert into firm_tool_reads (tool_id, org_id, person_id, reason, request_id, free, paid) values (p_tool, v_org, p_person, p_reason, left(p_request, 120), v_free, p_reason = 'find') returning id into v_id;
  update firm_tools set read_state = 'reading', read_note = '' where id = p_tool;
  return jsonb_build_object('ok', true, 'read_id', v_id, 'free', v_free);
end $$;
revoke all on function dela_firm_tool_read_start(uuid, uuid, text, text) from public, anon, authenticated;

-- What the reading job needs. As in 0181; "free" is also true for a reading a find already paid for, so its note
-- uses no Dela AI actions (a member on their own AI key still uses that key).
create or replace function dela_firm_tool_read_job(p_read uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r firm_tool_reads; t firm_tools; v_help text; v_from text; b jsonb;
begin
  select * into r from firm_tool_reads where id = p_read;
  if r.id is null or r.state <> 'queued' then return jsonb_build_object('ok', false, 'reason', 'done_already'); end if;
  select * into t from firm_tools where id = r.tool_id;
  if t.id is null or t.status <> 'active' then return jsonb_build_object('ok', false, 'reason', 'tool_removed'); end if;
  if not dela_tool_reading_on(r.person_id) then return jsonb_build_object('ok', false, 'reason', 'reading_off'); end if;
  if dela_side_org(r.person_id, 'attorney') is distinct from r.org_id or dela_firm_role(r.person_id, r.org_id) not in ('owner', 'manager') then
    return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only');
  end if;
  v_help := nullif(t.help_url, '');
  v_from := case when v_help is not null then 'firm' end;
  if v_help is null then v_help := dela_tool_help_confirmed(t.name); v_from := case when v_help is not null then 'catalog' end; end if;
  b := dela_firm_tool_budget(r.org_id);
  return jsonb_build_object('ok', true, 'read_id', r.id, 'tool_id', t.id, 'org_id', r.org_id, 'person_id', r.person_id, 'name', t.name, 'source', t.source,
    'url', t.url, 'help_url', coalesce(v_help, ''), 'help_from', coalesce(v_from, ''), 'free', r.free or r.paid, 'paid', r.paid,
    'budget', least((b->>'pages_per_tool')::int, (b->>'pages_left')::int));
end $$;
revoke all on function dela_firm_tool_read_job(uuid) from public, anon, authenticated;
