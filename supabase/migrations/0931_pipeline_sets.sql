-- Step 82e, release 2 (docs/briefs/step-82e-prepared-process-pack.md): sets of master SOPs for attorney claim listings.
-- The team uploads two sheets through the Team connector: "Documents" (what to draft, in named sets) and "Attorneys"
-- (which sets each attorney gets). Dela AI drafts each master once, on Lawfecta's key, and copies it to every attorney
-- named, with no AI for the copies. A copy waits until the attorney claims, then lands in their Library as their own
-- draft, under the heading the sheet names, with no "Prepared by Lawfecta" notice (Stacey 2026-12-31).
-- A monthly budget in dollars replaces the count per day for these documents (Stacey 2026-12-31: $80, all of it usable
-- in one day, easy to raise or lower). The owner and the role Growth may prepare (Stacey: anyone with the Team connector).
-- Additive: the older one-document tool (playbook_prefill) and its functions keep working.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('pipeline.prep_budget_dollars', '80'::jsonb, 'Pipeline: AI budget for prepared documents in a month', 'Pipeline', 'dollars', 'C', 'Stacey 2026-12-31 (step 82e)',
    'The most Dela AI may spend on Lawfecta''s AI key in one calendar month to draft master documents for attorney claim listings. All of it may be used in one day. Raise it to give room at once; lower it below what was spent and drafting stops until the 1st; 0 stops drafting. Copies to attorneys cost nothing.'),
  ('pipeline.prep_estimate_cents', '40'::jsonb, 'Pipeline: the expected cost of one prepared document, in cents', 'Pipeline', 'cents', 'R', 'Claude 2027-01-01 (step 82e)',
    'Before each draft Dela AI checks that this much of the month''s budget is left. It also gives the "about how many more" figure on the Pipeline page.'),
  ('pipeline.docs_per_attorney', '3'::jsonb, 'Pipeline: most prepared documents for one attorney', 'Pipeline', 'documents', 'C', 'Stacey 2026-12-31 (step 82e)',
    'Three fills the Free plan''s Library. SOPs and checklists count together.'),
  ('pipeline.set_attorneys_per_call', '100'::jsonb, 'Pipeline: most attorneys in one "apply" call of the Team connector', 'Pipeline', 'attorneys', 'R', 'Claude 2027-01-01 (step 82e)', ''),
  ('pipeline.practice_areas', '["Family Law", "Civil Litigation", "Criminal Defense", "Personal Injury", "Mass Tort Litigation", "Bankruptcy", "Estate Planning", "Probate & Trust Administration", "Business / Corporate Law", "Real Estate Law", "Immigration Law", "Employment Law", "Intellectual Property", "Landlord Tenant Law", "Worker Compensation", "Administrative Law", "Education Law", "Insurance Defense"]'::jsonb,
    'Pipeline: the areas of law a prepared document can be written for', 'Pipeline', 'list', 'C', 'Stacey 2027-01-01 (step 82e)',
    'The names the "practice_area" column of the Documents sheet may use. Website categories do not apply to attorneys, so the area of law comes from the sheet.'),
  ('pipeline.sop_subjects', '{
    "new_consult": {"name": "Handle a new consult request", "by_area": true, "trigger": "A prospective client asks for a consultation.", "done": "The consult is held, or declined, and the outcome is recorded."},
    "intake": {"name": "Take in a new client", "by_area": true, "trigger": "A prospective client decides to hire the firm.", "done": "The engagement is signed and the client is set up as a client of the firm."},
    "matter_opening": {"name": "Open a new matter", "by_area": true, "trigger": "A signed engagement agreement is received.", "done": "The matter is open, with its file, its team and its first tasks."},
    "discovery": {"name": "Prepare and track discovery", "by_area": true, "trigger": "Discovery is served or received in a matter.", "done": "Responses are served on time and the production is logged."},
    "closing_matter": {"name": "Close a matter", "by_area": true, "trigger": "The work on a matter is finished.", "done": "The file is closed, the client is told, and records are kept as the firm requires."},
    "conflict_check": {"name": "Run a conflict check", "by_area": false, "trigger": "A prospective client or a new party is named.", "done": "The conflict check is recorded and an attorney has decided."},
    "legal_research": {"name": "Assign and review legal research", "by_area": false, "trigger": "An attorney needs research on a question.", "done": "The research memo is reviewed by the attorney and saved to the matter."},
    "billing": {"name": "Prepare and send monthly invoices", "by_area": false, "trigger": "The billing period ends.", "done": "Invoices are approved by an attorney and sent."}
  }'::jsonb, 'Pipeline: the subjects a prepared SOP can have', 'Pipeline', 'list', 'R', 'Claude 2027-01-01 (step 82e)',
    'Each subject has a "name" (the start of the SOP title), "by_area" (true when it is written for one area of law), "trigger" (what starts it) and "done" (what finished looks like). The "subject" column of the Documents sheet uses the keys. Edit, add or remove subjects here.')
on conflict (key) do nothing;

-- The price of the model Lawfecta's key uses (Anthropic's price list, 2026-12: $4 in, $20 out for a million tokens)
update settings set value = value || '{"claude-opus-5-6": {"in": 400, "out": 2000}}'::jsonb where key = 'ai.price_cents_per_mtok' and jsonb_typeof(value) = 'object' and not value ? 'claude-opus-5-6';

-- ---------- Tables ----------
create table if not exists pipeline_masters (
  id uuid primary key default gen_random_uuid(),
  set_name text not null check (length(set_name) between 1 and 80),
  set_key text not null,
  doc_key text not null,
  type text not null default 'sop' check (type in ('sop', 'checklist')),
  subject text not null default '',
  title text not null default '',
  practice_area text not null default '',
  focus text not null default '',
  heading text not null default '',
  sort int not null default 0,
  checklist_for text not null default '',
  roles jsonb not null default '[]',
  tools jsonb not null default '[]',
  details text not null default '',
  body jsonb,
  status text not null default 'pending' check (status in ('pending', 'drafted', 'failed')),
  drafting_since timestamptz,
  version int not null default 0,
  -- Millionths of a dollar: a token's price is a whole number of them, so nothing is rounded
  cost_micros bigint not null default 0,
  notes jsonb not null default '[]',
  problem text not null default '',
  created_by uuid references people(id),
  created_at timestamptz not null default now(),
  drafted_by uuid references people(id),
  drafted_at timestamptz,
  unique (set_key, doc_key)
);
alter table pipeline_masters enable row level security;
revoke all on pipeline_masters from anon, authenticated;

-- What drafting cost, one row for each AI call. Append-only: the month's spend is the sum.
create table if not exists pipeline_spend (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references people(id),
  master_id uuid references pipeline_masters(id),
  model text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  micros bigint not null default 0,
  ok boolean not null default true
);
alter table pipeline_spend enable row level security;
revoke all on pipeline_spend from anon, authenticated;
create index if not exists pipeline_spend_at on pipeline_spend (at);
create or replace function pipeline_spend_keep() returns trigger language plpgsql as $$
begin raise exception 'pipeline_spend is append-only'; end $$;
drop trigger if exists pipeline_spend_keep on pipeline_spend;
create trigger pipeline_spend_keep before update or delete on pipeline_spend for each row execute function pipeline_spend_keep();

alter table pipeline_playbooks add column if not exists master_id uuid references pipeline_masters(id);
alter table pipeline_playbooks add column if not exists master_version int;
alter table pipeline_playbooks add column if not exists set_name text not null default '';
alter table pipeline_playbooks add column if not exists heading text not null default '';
alter table pipeline_playbooks add column if not exists sort int not null default 0;
-- One document per attorney from the older tool, as before; from sets, one per master
drop index if exists pipeline_playbooks_one;
create unique index if not exists pipeline_playbooks_one on pipeline_playbooks (bd_member_id) where status <> 'withdrawn' and master_id is null;
create unique index if not exists pipeline_playbooks_master on pipeline_playbooks (bd_member_id, master_id) where status <> 'withdrawn' and master_id is not null;

alter table pipeline_attorneys add column if not exists practice_areas text[] not null default '{}';
alter table pipeline_attorneys add column if not exists states text[] not null default '{}';
alter table pipeline_attorneys add column if not exists tools jsonb not null default '[]';

-- ---------- Who may, and the budget ----------
create or replace function dela_pipeline_prep_staff(p_actor uuid) returns void language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['growth']);
end $$;
revoke all on function dela_pipeline_prep_staff(uuid) from public, anon, authenticated;

-- What a call cost, in millionths of a dollar. The price list is in cents for a million tokens.
create or replace function dela_pipeline_micros(p_model text, p_in int, p_out int) returns bigint language sql stable set search_path = public, extensions, pg_temp as $$
  -- A model with no saved price counts at the highest price in the list, never at zero (AI review 171)
  select ceil((greatest(coalesce(p_in, 0), 0) * coalesce((pr.p->>'in')::numeric, hi.pin, 0)
    + greatest(coalesce(p_out, 0), 0) * coalesce((pr.p->>'out')::numeric, hi.pout, 0)) / 100.0)::bigint
  from (select dela_setting('ai.price_cents_per_mtok') -> coalesce(p_model, '') as p) pr,
    (select max((e.value->>'in')::numeric) pin, max((e.value->>'out')::numeric) pout from jsonb_each(coalesce(dela_setting('ai.price_cents_per_mtok'), '{}'::jsonb)) e where jsonb_typeof(e.value) = 'object') hi
$$;
revoke all on function dela_pipeline_micros(text, int, int) from public, anon, authenticated;

-- The month is the calendar month in the site's time zone (quota.timezone)
create or replace function dela_pipeline_budget() returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_tz text := coalesce(nullif(dela_setting('quota.timezone') #>> '{}', ''), 'America/Los_Angeles'); v_from timestamptz; v_budget bigint; v_spent bigint; v_est bigint; v_n int;
begin
  begin
    v_from := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  exception when others then
    v_tz := 'America/Los_Angeles'; v_from := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  end;
  -- All three in millionths of a dollar
  begin v_budget := round(greatest(coalesce((dela_setting('pipeline.prep_budget_dollars') #>> '{}')::numeric, 0), 0) * 1000000)::bigint; exception when others then v_budget := 0; end;
  v_est := greatest(dela_int_setting('pipeline.prep_estimate_cents', 40), 1)::bigint * 10000;
  select coalesce(sum(micros), 0)::bigint, count(*) filter (where ok) into v_spent, v_n from pipeline_spend where at >= v_from;
  return jsonb_build_object('budget_cents', (v_budget / 10000)::int, 'spent_cents', ceil(v_spent / 10000.0)::int, 'left_cents', (greatest(v_budget - v_spent, 0) / 10000)::int, 'estimate_cents', (v_est / 10000)::int,
    'room', v_budget - v_spent >= v_est, 'about_left', (greatest(v_budget - v_spent, 0) / v_est)::int, 'drafted_this_month', v_n, 'month', to_char(now() at time zone v_tz, 'FMMonth YYYY'), 'timezone', v_tz);
end $$;
revoke all on function dela_pipeline_budget() from public, anon, authenticated;

create or replace function dela_pipeline_set_key(p text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select lower(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'))
$$;
revoke all on function dela_pipeline_set_key(text) from public, anon, authenticated;

-- ---------- Masters ----------
-- Start a draft. p: set, doc_key, type, subject, title, practice_area, focus, heading, sort, checklist_for, roles, tools,
-- details, replace. The budget is checked here, under a lock, before any AI runs.
create or replace function dela_pipeline_master_start(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare m pipeline_masters; v_set text := left(btrim(regexp_replace(coalesce(p->>'set', ''), '\s+', ' ', 'g')), 80); v_key text := left(btrim(coalesce(p->>'doc_key', '')), 200); b jsonb; v_notes jsonb;
begin
  perform dela_pipeline_prep_staff(p_actor);
  if not dela_switch_on('pipeline_prefill', p_actor) then return jsonb_build_object('ok', false, 'reason', 'prefill_off'); end if;
  if v_set = '' or v_key = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtext('dela_pipeline_budget'));
  select * into m from pipeline_masters where set_key = dela_pipeline_set_key(v_set) and doc_key = v_key;
  if m.id is not null and m.status = 'drafted' and not coalesce((p->>'replace')::boolean, false) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'id', m.id, 'title', m.title, 'version', m.version, 'budget', dela_pipeline_budget());
  end if;
  b := dela_pipeline_budget();
  if not (b->>'room')::boolean then return jsonb_build_object('ok', false, 'reason', 'budget_reached', 'budget', b); end if;
  if m.id is null then
    insert into pipeline_masters (set_name, set_key, doc_key, created_by) values (v_set, dela_pipeline_set_key(v_set), v_key, p_actor) returning * into m;
  end if;
  update pipeline_masters set type = case when p->>'type' = 'checklist' then 'checklist' else 'sop' end, subject = left(coalesce(p->>'subject', ''), 60), title = left(btrim(coalesce(p->>'title', '')), 200),
    practice_area = left(coalesce(p->>'practice_area', ''), 100), focus = left(coalesce(p->>'focus', ''), 300), heading = left(btrim(coalesce(p->>'heading', '')), 80),
    sort = coalesce(nullif(p->>'sort', '')::int, 0), checklist_for = left(coalesce(p->>'checklist_for', ''), 200),
    roles = case when jsonb_typeof(p->'roles') = 'array' then p->'roles' else '[]' end, tools = case when jsonb_typeof(p->'tools') = 'array' then p->'tools' else '[]' end,
    details = left(coalesce(p->>'details', ''), 6000), status = case when status = 'drafted' then 'drafted' else 'pending' end, problem = ''
  where id = m.id;
  -- The Lawfecta Team's own note on each tool named, when there is one
  select coalesce(jsonb_agg(jsonb_build_object('name', t->>'name', 'note', dela_tool_team_note(t->>'name'))) filter (where dela_tool_team_note(t->>'name') is not null), '[]') into v_notes
  from jsonb_array_elements(case when jsonb_typeof(p->'tools') = 'array' then p->'tools' else '[]' end) t;
  return jsonb_build_object('ok', true, 'duplicate', false, 'id', m.id, 'tool_notes', v_notes, 'budget', b);
end $$;
revoke all on function dela_pipeline_master_start(uuid, jsonb) from public, anon, authenticated;

-- The draft came back (p_body) or failed (p_body null). The tokens are recorded either way.
create or replace function dela_pipeline_master_done(p_actor uuid, p_id uuid, p_body jsonb, p_model text, p_in int, p_out int, p_notes jsonb, p_problem text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare m pipeline_masters; v_cost bigint := dela_pipeline_micros(p_model, p_in, p_out); v_ok boolean := coalesce(jsonb_typeof(p_body) = 'object', false);
begin
  perform dela_pipeline_prep_staff(p_actor);
  select * into m from pipeline_masters where id = p_id for update;
  if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if coalesce(p_in, 0) + coalesce(p_out, 0) > 0 then
    insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros, ok) values (p_actor, p_id, left(coalesce(p_model, ''), 80), greatest(coalesce(p_in, 0), 0), greatest(coalesce(p_out, 0), 0), v_cost, v_ok);
  end if;
  if v_ok then
    update pipeline_masters set body = p_body, title = left(coalesce(nullif(btrim(p_body->>'title'), ''), title), 200), status = 'drafted', version = version + 1, cost_micros = cost_micros + v_cost,
      notes = case when jsonb_typeof(p_notes) = 'array' then p_notes else '[]' end, problem = '', drafted_by = p_actor, drafted_at = now(), drafting_since = null where id = p_id returning * into m;
    perform dela_audit('staff', p_actor, 'pipeline_master_drafted', 'pipeline_master', p_id::text, jsonb_build_object('set', m.set_name, 'title', m.title, 'version', m.version, 'micros', v_cost));
  else
    update pipeline_masters set status = case when status = 'drafted' then 'drafted' else 'failed' end, cost_micros = cost_micros + v_cost, problem = left(coalesce(p_problem, ''), 300), drafting_since = null where id = p_id returning * into m;
  end if;
  return jsonb_build_object('ok', v_ok, 'id', m.id, 'set', m.set_name, 'title', m.title, 'version', m.version, 'cost_cents', ceil(v_cost / 10000.0)::int, 'budget', dela_pipeline_budget());
end $$;
revoke all on function dela_pipeline_master_done(uuid, uuid, jsonb, text, int, int, jsonb, text) from public, anon, authenticated;

-- The sets and where they stand. p_set empty: every set in short. p_set given: its documents with their steps.
create or replace function dela_pipeline_sets(p_actor uuid, p_set text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_key text := dela_pipeline_set_key(p_set);
begin
  perform dela_pipeline_prep_staff(p_actor);
  return jsonb_build_object('ok', true, 'on', dela_switch_on('pipeline_prefill', p_actor), 'budget', dela_pipeline_budget(),
    'subjects', dela_setting('pipeline.sop_subjects'), 'practice_areas', dela_setting('pipeline.practice_areas'), 'docs_per_attorney', dela_int_setting('pipeline.docs_per_attorney', 3),
    'sets', (select coalesce(jsonb_agg(s.j order by s.set_name), '[]') from (
      select min(m.set_name) as set_name, jsonb_build_object('set', min(m.set_name), 'documents', count(*), 'drafted', count(*) filter (where m.status = 'drafted'), 'ready', bool_and(m.status = 'drafted'),
        'cost_cents', ceil(sum(m.cost_micros) / 10000.0)::int,
        'areas', coalesce(jsonb_agg(distinct m.practice_area) filter (where m.practice_area <> ''), '[]'),
        'attorneys_waiting', (select count(distinct x.bd_member_id) from pipeline_playbooks x join pipeline_masters mm on mm.id = x.master_id where mm.set_key = m.set_key and x.status = 'waiting'),
        'attorneys_delivered', (select count(distinct x.bd_member_id) from pipeline_playbooks x join pipeline_masters mm on mm.id = x.master_id where mm.set_key = m.set_key and x.status = 'delivered'),
        'docs', case when v_key <> '' then jsonb_agg(jsonb_build_object('id', m.id, 'doc_key', m.doc_key, 'type', m.type, 'subject', m.subject, 'title', m.title, 'practice_area', m.practice_area, 'heading', m.heading, 'order', m.sort,
          'status', m.status, 'version', m.version, 'problem', m.problem, 'notes', m.notes, 'roles', case when jsonb_typeof(m.body->'roles') = 'array' then m.body->'roles' else '[]' end,
          'chart', m.body ? 'swimlane', 'steps', (select coalesce(jsonb_agg(jsonb_build_object('role', st->>'role', 'text', left(st->>'text', 400), 'tool', st->>'system') order by o), '[]')
            from jsonb_array_elements(case when jsonb_typeof(m.body->'steps') = 'array' then m.body->'steps' else '[]' end) with ordinality as e(st, o))) order by m.heading, m.sort, m.created_at) else null end) as j
      from pipeline_masters m where v_key = '' or m.set_key = v_key group by m.set_key) s));
end $$;
revoke all on function dela_pipeline_sets(uuid, text) from public, anon, authenticated;

-- ---------- Copies to attorneys: no AI ----------
-- p: attorneys [{bd_member_id, sets [names], firm_practice_areas [..], states [..], tools [{name, help_url}]}], dry_run
create or replace function dela_pipeline_set_apply(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r jsonb; a pipeline_attorneys; v_bd bigint; v_sets text[]; v_areas text[]; v_states text[]; v_out jsonb := '[]'; v_dry boolean := coalesce((p->>'dry_run')::boolean, false);
  v_max int := greatest(dela_int_setting('pipeline.docs_per_attorney', 3), 1); v_have int; v_new int; v_skip int; v_reason text; v_detail text; m pipeline_masters; v_body jsonb;
  v_added int := 0; v_ok int := 0; v_refused int := 0; v_n int := 0; s text;
begin
  perform dela_pipeline_prep_staff(p_actor);
  if not dela_switch_on('pipeline_prefill', p_actor) then return jsonb_build_object('ok', false, 'reason', 'prefill_off'); end if;
  if jsonb_typeof(p->'attorneys') <> 'array' or jsonb_array_length(p->'attorneys') = 0 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if jsonb_array_length(p->'attorneys') > greatest(dela_int_setting('pipeline.set_attorneys_per_call', 100), 1) then
    return jsonb_build_object('ok', false, 'reason', 'too_many_attorneys', 'most', greatest(dela_int_setting('pipeline.set_attorneys_per_call', 100), 1));
  end if;
  for r in select * from jsonb_array_elements(p->'attorneys') loop
    v_n := v_n + 1; v_reason := ''; v_detail := ''; v_new := 0; v_skip := 0;
    v_bd := case when coalesce(r->>'bd_member_id', '') ~ '^[0-9]{1,12}$' then (r->>'bd_member_id')::bigint else 0 end;
    select coalesce(array_agg(distinct dela_pipeline_set_key(x)) filter (where btrim(x) <> ''), '{}') into v_sets from jsonb_array_elements_text(case when jsonb_typeof(r->'sets') = 'array' then r->'sets' else '[]' end) x;
    select coalesce(array_agg(left(btrim(x), 100)) filter (where btrim(x) <> ''), '{}') into v_areas from jsonb_array_elements_text(case when jsonb_typeof(r->'firm_practice_areas') = 'array' then r->'firm_practice_areas' else '[]' end) x;
    select coalesce(array_agg(upper(left(btrim(x), 40))) filter (where btrim(x) <> ''), '{}') into v_states from jsonb_array_elements_text(case when jsonb_typeof(r->'states') = 'array' then r->'states' else '[]' end) x;
    select * into a from pipeline_attorneys where bd_member_id = v_bd;
    if v_bd < 1 then v_reason := 'bad_member_number';
    elsif a.bd_member_id is null then v_reason := 'not_in_pipeline';
    elsif a.left_out then v_reason := 'left_out';
    elsif dela_claim_taken(v_bd) then v_reason := 'already_claimed';
    elsif cardinality(v_sets) = 0 then v_reason := 'no_set';
    end if;
    if v_reason = '' then
      foreach s in array v_sets loop
        if not exists (select 1 from pipeline_masters where set_key = s) then v_reason := 'unknown_set'; v_detail := s; exit; end if;
        if exists (select 1 from pipeline_masters where set_key = s and status <> 'drafted') then v_reason := 'set_not_ready'; v_detail := s; exit; end if;
      end loop;
    end if;
    if v_reason = '' and cardinality(v_areas) > 0 then
      select mm.practice_area into v_detail from pipeline_masters mm where mm.set_key = any(v_sets) and mm.practice_area <> '' and not (lower(mm.practice_area) = any(select lower(x) from unnest(v_areas) x)) limit 1;
      if v_detail is not null and v_detail <> '' then v_reason := 'area_not_in_firm'; else v_detail := ''; end if;
    end if;
    if v_reason = '' then
      select count(*) into v_have from pipeline_playbooks where bd_member_id = v_bd and status <> 'withdrawn';
      select count(*) into v_new from pipeline_masters mm where mm.set_key = any(v_sets) and not exists (select 1 from pipeline_playbooks x where x.bd_member_id = v_bd and x.master_id = mm.id and x.status <> 'withdrawn');
      select count(*) into v_skip from pipeline_masters mm where mm.set_key = any(v_sets) and exists (select 1 from pipeline_playbooks x where x.bd_member_id = v_bd and x.master_id = mm.id and x.status <> 'withdrawn');
      if v_have + v_new > v_max then v_reason := 'too_many_documents'; v_detail := (v_have + v_new)::text || ' of ' || v_max::text; end if;
    end if;
    if v_reason <> '' then
      v_refused := v_refused + 1;
      v_out := v_out || jsonb_build_object('row', v_n, 'bd_member_id', v_bd, 'ok', false, 'reason', v_reason, 'detail', coalesce(v_detail, ''));
      continue;
    end if;
    if not v_dry then
      for m in select * from pipeline_masters mm where mm.set_key = any(v_sets) and not exists (select 1 from pipeline_playbooks x where x.bd_member_id = v_bd and x.master_id = mm.id and x.status <> 'withdrawn') order by mm.heading, mm.sort, mm.created_at loop
        -- The copy is the master as it stands now; the states the firm works in are the only thing filled in for it
        v_body := m.body || jsonb_build_object('jurisdiction', left(array_to_string(v_states, ', '), 200));
        insert into pipeline_playbooks (bd_member_id, title, body, prepared_by, request_id, master_id, master_version, set_name, heading, sort)
        values (v_bd, left(m.title, 200), v_body, p_actor, 'set:' || m.id::text || ':' || gen_random_uuid()::text, m.id, m.version, m.set_name, m.heading, m.sort);
      end loop;
      update pipeline_attorneys set practice_areas = case when cardinality(v_areas) > 0 then v_areas else practice_areas end, states = case when cardinality(v_states) > 0 then v_states else states end,
        practice_area = case when practice_area = '' and cardinality(v_areas) > 0 then v_areas[1] else practice_area end, state = case when state = '' and cardinality(v_states) > 0 then left(v_states[1], 2) else state end,
        tools = case when jsonb_typeof(r->'tools') = 'array' and jsonb_array_length(r->'tools') > 0 then r->'tools' else tools end where bd_member_id = v_bd;
      if v_new > 0 and not exists (select 1 from pipeline_events where bd_member_id = v_bd and stage = 'playbook_made') then
        insert into pipeline_events (bd_member_id, stage, by_person, tool, note) values (v_bd, 'playbook_made', p_actor, 'Dela AI', left(v_new::text || ' prepared from sets', 200));
      end if;
      if v_new > 0 then perform dela_audit('staff', p_actor, 'pipeline_set_applied', 'bd_member', v_bd::text, jsonb_build_object('sets', to_jsonb(v_sets), 'documents', v_new)); end if;
    end if;
    v_ok := v_ok + 1; v_added := v_added + v_new;
    v_out := v_out || jsonb_build_object('row', v_n, 'bd_member_id', v_bd, 'ok', true, 'name', a.name, 'added', v_new, 'already', v_skip);
  end loop;
  return jsonb_build_object('ok', true, 'dry_run', v_dry, 'attorneys', v_ok, 'refused', v_refused, 'documents', v_added, 'rows', v_out, 'docs_per_attorney', v_max);
end $$;
revoke all on function dela_pipeline_set_apply(uuid, jsonb) from public, anon, authenticated;

-- Take back copies that still wait (the attorney has not claimed). p: set, bd_member_ids (empty: every attorney of the set)
create or replace function dela_pipeline_set_withdraw(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_key text := dela_pipeline_set_key(p->>'set'); v_ids bigint[]; v_n int; v_att int;
begin
  perform dela_pipeline_prep_staff(p_actor);
  if v_key = '' or not exists (select 1 from pipeline_masters where set_key = v_key) then return jsonb_build_object('ok', false, 'reason', 'unknown_set'); end if;
  select coalesce(array_agg(x::bigint), '{}') into v_ids from jsonb_array_elements_text(case when jsonb_typeof(p->'bd_member_ids') = 'array' then p->'bd_member_ids' else '[]' end) x where x ~ '^[0-9]{1,12}$';
  with gone as (
    update pipeline_playbooks x set status = 'withdrawn' from pipeline_masters m where m.id = x.master_id and m.set_key = v_key and x.status = 'waiting' and (cardinality(v_ids) = 0 or x.bd_member_id = any(v_ids)) returning x.bd_member_id)
  select count(*), count(distinct bd_member_id) into v_n, v_att from gone;
  perform dela_audit('staff', p_actor, 'pipeline_set_withdrawn', 'pipeline_set', v_key, jsonb_build_object('documents', v_n, 'attorneys', v_att));
  return jsonb_build_object('ok', true, 'documents', v_n, 'attorneys', v_att,
    'delivered_kept', (select count(*) from pipeline_playbooks x join pipeline_masters m on m.id = x.master_id where m.set_key = v_key and x.status = 'delivered' and (cardinality(v_ids) = 0 or x.bd_member_id = any(v_ids))));
end $$;
revoke all on function dela_pipeline_set_withdraw(uuid, jsonb) from public, anon, authenticated;

-- ---------- Delivery ----------
-- The older function keeps answering for the older tool's one document only
create or replace function dela_pipeline_waiting(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', x.id, 'title', x.title, 'body', x.body, 'org_id', sp.org_id)
  from people pe join side_profiles sp on sp.person_id = pe.id and sp.side = 'attorney' and sp.status = 'active'
    join pipeline_playbooks x on x.bd_member_id = pe.bd_member_id and x.status = 'waiting' and x.master_id is null
  where pe.id = p_person and dela_switch_on('playbook_library', p_person) limit 1
$$;
revoke all on function dela_pipeline_waiting(uuid) from public, anon, authenticated;

-- Every document that waits for this person, in the order of the sheet
create or replace function dela_pipeline_waiting_all(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'body', x.body, 'org_id', sp.org_id, 'set', x.master_id is not null) order by x.master_id is not null, x.heading, x.sort, x.prepared_at), '[]')
  from people pe join side_profiles sp on sp.person_id = pe.id and sp.side = 'attorney' and sp.status = 'active'
    join pipeline_playbooks x on x.bd_member_id = pe.bd_member_id and x.status = 'waiting'
  where pe.id = p_person and dela_switch_on('playbook_library', p_person)
$$;
revoke all on function dela_pipeline_waiting_all(uuid) from public, anon, authenticated;

-- A copy from a set is now the attorney's document: mark it, and put it under its heading (made when the firm has none
-- by that name), after the documents already there
create or replace function dela_pipeline_delivered_set(p_id uuid, p_playbook uuid, p_person uuid) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare x pipeline_playbooks; v_org uuid; v_heading uuid; v_title text;
begin
  update pipeline_playbooks set status = 'delivered', playbook_id = p_playbook, delivered_at = now() where id = p_id and status = 'waiting' returning * into x;
  if x.id is null then return; end if;
  v_title := left(btrim(coalesce(x.heading, '')), 80);
  if v_title = '' then return; end if;
  select org_id into v_org from playbooks where id = p_playbook;
  if v_org is null or exists (select 1 from library_heading_items where playbook_id = p_playbook) then return; end if;
  perform pg_advisory_xact_lock(hashtext('dela_lib_heading:' || v_org::text));
  select id into v_heading from library_headings where org_id = v_org and removed_at is null and lower(title) = lower(v_title) order by created_at limit 1;
  if v_heading is null then
    insert into library_headings (org_id, title, sort, created_by) values (v_org, v_title, coalesce((select max(sort) + 1 from library_headings where org_id = v_org and removed_at is null), 0), p_person) returning id into v_heading;
  end if;
  insert into library_heading_items (heading_id, playbook_id, position, added_by)
  values (v_heading, p_playbook, coalesce((select max(position) + 1 from library_heading_items where heading_id = v_heading), 0), p_person) on conflict do nothing;
  update library_headings set updated_at = now() where id = v_heading;
end $$;
revoke all on function dela_pipeline_delivered_set(uuid, uuid, uuid) from public, anon, authenticated;

-- A document from a set carries no notice and offers no gig (Stacey: "as if they generated them"; a gig is separate).
-- Its first opening is still "playbook opened".
create or replace function dela_pipeline_pb_note(p_person uuid, p_playbook uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x pipeline_playbooks; v_status text; v_gig boolean;
begin
  select * into x from pipeline_playbooks where playbook_id = p_playbook and status = 'delivered';
  if x.id is null then return null; end if;
  if dela_pb_rank(dela_pb_role(p_person, (select org_id from playbooks where id = p_playbook))) < 1 then return null; end if;
  if x.opened_at is null and not dela_is_staff(p_person) then
    update pipeline_playbooks set opened_at = now() where id = x.id;
    if not exists (select 1 from pipeline_events where bd_member_id = x.bd_member_id and stage = 'playbook_opened') then
      insert into pipeline_events (bd_member_id, stage, by_person, tool) values (x.bd_member_id, 'playbook_opened', p_person, 'Dela AI');
    end if;
  end if;
  if x.master_id is not null then return null; end if;
  select status into v_status from playbooks where id = p_playbook;
  v_gig := exists (select 1 from gigs where playbook_id = p_playbook);
  return jsonb_build_object('prepared', true, 'prepared_at', x.prepared_at, 'source_host', split_part(split_part(x.source_url, '://', 2), '/', 1),
    'gig_suggested', x.gig_suggested and v_status = 'approved' and not v_gig);
end $$;
revoke all on function dela_pipeline_pb_note(uuid, uuid) from public, anon, authenticated;

-- The attorney's record lists every prepared document
create or replace function dela_pipeline_playbooks_of(p_bd bigint) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', x.title, 'set', x.set_name, 'heading', x.heading, 'status', x.status, 'prepared_at', x.prepared_at, 'delivered_at', x.delivered_at, 'opened_at', x.opened_at,
    'document_status', (select status from playbooks where id = x.playbook_id)) order by x.heading, x.sort, x.prepared_at), '[]')
  from pipeline_playbooks x where x.bd_member_id = p_bd and x.status <> 'withdrawn'
$$;
revoke all on function dela_pipeline_playbooks_of(bigint) from public, anon, authenticated;

-- The Pipeline page shows the budget
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_admin_pipeline' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$jsonb_build_object('ok', true, 'on',$a$, $b$jsonb_build_object('ok', true, 'budget', dela_pipeline_budget(), 'sets', dela_pipeline_sets(p_actor, '')->'sets', 'prep_on', dela_switch_on('pipeline_prefill', p_actor), 'on',$b$);
  if v_new = v_def then raise exception 'step 82e: dela_admin_pipeline did not change'; end if;
  execute v_new;
end $m$;

-- The older one-document tool keeps to its own rows: a copy from a set is never counted as its document or withdrawn by it
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_pipeline_prefill_gate' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$where bd_member_id = p_bd and status <> 'withdrawn';$a$, $b$where bd_member_id = p_bd and status <> 'withdrawn' and master_id is null;$b$);
  v_new := replace(v_new, $a$where prepared_at > now() - interval '24 hours';$a$, $b$where prepared_at > now() - interval '24 hours' and master_id is null;$b$);
  if v_new = v_def then raise exception 'step 82e: dela_pipeline_prefill_gate did not change'; end if;
  execute v_new;
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_pipeline_prefill_save' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$where bd_member_id = v_bd and status = 'waiting';$a$, $b$where bd_member_id = v_bd and status = 'waiting' and master_id is null;$b$);
  if v_new = v_def then raise exception 'step 82e: dela_pipeline_prefill_save did not change'; end if;
  execute v_new;
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_pipeline_gig_suggest' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$where bd_member_id = p_bd and status <> 'withdrawn';$a$, $b$where bd_member_id = p_bd and status <> 'withdrawn' and master_id is null;$b$);
  if v_new = v_def then raise exception 'step 82e: dela_pipeline_gig_suggest did not change'; end if;
  execute v_new;
  select pg_get_functiondef(p.oid) into v_def from pg_proc p where p.proname = 'dela_pipeline_playbook_of' and p.pronamespace = 'public'::regnamespace;
  v_new := replace(v_def, $a$x.bd_member_id = p_bd and x.status <> 'withdrawn'$a$, $b$x.bd_member_id = p_bd and x.status <> 'withdrawn' and x.master_id is null$b$);
  if v_new = v_def then raise exception 'step 82e: dela_pipeline_playbook_of did not change'; end if;
  execute v_new;
end $m$;

-- The switch covers both tools now, and its condition is met (Stacey 2026-12-31: no lawyer's review is needed for this)
update feature_switches set label = 'Prepare a document for a pipeline attorney: sets of master documents from the team''s two sheets (step 82e), or one from their public website as a marked draft (step 82b)',
  gate = 'Stacey 2026-12-31: no lawyer''s review is needed before this is on. Drafting a master uses Lawfecta''s AI key, inside the month''s budget (Settings, section Pipeline).'
where key = 'pipeline_prefill';
