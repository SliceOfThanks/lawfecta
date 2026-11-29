-- Step 96b-2: DELA reads the public help pages of the tools a firm runs on (docs/briefs/step-96b-2-tool-help-reading.md;
-- plan docs/briefs/step-96-fast-onboarding.md, section 1b, decisions 5, 6 and 7).
-- For each tool the attorney saved on "What does your firm run on?", DELA finds that product's help site (the help
-- address the Lawfecta Team confirmed for it, the help link the attorney pasted, or the help pages found on the product
-- website the attorney pasted), reads a few public pages and keeps a short note: three lines on how the tool works, what
-- it calls things, how the main law office tasks are done, and the links it used. Never copies of the pages.
-- Attorneys only (decision 7). Behind its own switch, tool_reading, which starts OFF. At "staff" it reaches the Lawfecta
-- Team and the listed test accounts, as guided_onboarding does.
-- Additive: one switch, settings, two tables, new columns on firm_tools, new functions. dela_firm_tools_list keeps every
-- field it returned and gains the reading's fields.

insert into feature_switches (key, label, gate) values
  ('tool_reading', 'DELA reads the public help pages of the tools a firm runs on and uses what it learned (step 96b-2)', 'Stacey reads the step 96b-2 check report first')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('tools.free_reads_per_firm', '20'::jsonb, 'Tool readings per firm that do not use the member''s DELA actions', 'Guided setup and Automate or delegate', 'readings', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)',
    'Reading is free at onboarding so the first document can name the real steps. After this many, "Read again" uses DELA actions like any other AI task.'),
  ('tools.pages_per_tool', '5'::jsonb, 'Most help pages DELA reads for one tool at a time', 'Guided setup and Automate or delegate', 'pages', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)', 'The help home page and the pages on matters, contacts, documents, billing and the like.'),
  ('tools.pages_per_firm_day', '60'::jsonb, 'Most help pages DELA reads for one firm in a day', 'Guided setup and Automate or delegate', 'pages', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)', 'Keeps the cost known and stops a loop of "Read again".'),
  ('tools.page_max_kb', '600'::jsonb, 'Largest part of one help page DELA reads', 'Guided setup and Automate or delegate', 'KB', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)', 'The rest of a longer page is not read.'),
  ('tools.fetch_seconds', '8'::jsonb, 'Longest DELA waits for one help page', 'Guided setup and Automate or delegate', 'seconds', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)', ''),
  ('tools.read_seconds', '60'::jsonb, 'Longest DELA spends reading one tool''s help pages', 'Guided setup and Automate or delegate', 'seconds', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)', ''),
  ('tools.max_redirects', '3'::jsonb, 'Most redirects DELA follows for one help page', 'Guided setup and Automate or delegate', 'redirects', 'R', 'Claude 2026-11-29 (step 96b-2, acceleration mode)', 'Each one is checked again: public https addresses only.')
on conflict (key) do nothing;

-- Who DELA reads tools for. With the switch at "staff" (the Lawfecta Team) the listed test accounts get it too.
create or replace function dela_tool_reading_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('tool_reading', p_person)
    or ((select state from feature_switches where key = 'tool_reading') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_tool_reading_on(uuid) from public, anon, authenticated;

-- ---------- The help address of each product (the Tech catalog's help addresses) ----------
-- One row per product and address. The Lawfecta Team confirms at most one address per product on the admin page "Tech
-- catalog"; only a confirmed one is used for other firms. A firm's own pasted link is used for that firm at once, and
-- an address DELA found or a firm pasted is proposed here for the Team to check.
create table if not exists tool_help_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  help_url text not null check (help_url like 'https://%' and length(help_url) <= 500),
  state text not null default 'proposed' check (state in ('proposed', 'confirmed', 'rejected')),
  proposed_by text not null default 'firm' check (proposed_by in ('seed', 'firm', 'team')),
  proposed_org uuid references organizations(id),
  decided_by uuid references people(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists tool_help_sources_one on tool_help_sources (lower(name), help_url);
create unique index if not exists tool_help_sources_confirmed on tool_help_sources (lower(name)) where state = 'confirmed';
alter table tool_help_sources enable row level security;
revoke all on tool_help_sources from anon, authenticated;

-- Help centers of the common tools on "What does your firm run on?", proposed by Claude for the Team to check and
-- confirm. Not used for any firm until the Team confirms them.
insert into tool_help_sources (name, help_url, proposed_by) values
  ('Clio', 'https://help.clio.com', 'seed'), ('MyCase', 'https://supportcenter.mycase.com', 'seed'), ('PracticePanther', 'https://support.practicepanther.com', 'seed'),
  ('Smokeball', 'https://support.smokeball.com', 'seed'), ('Filevine', 'https://support.filevine.com', 'seed'), ('CosmoLex', 'https://support.cosmolex.com', 'seed'),
  ('NetDocuments', 'https://support.netdocuments.com', 'seed'), ('Microsoft 365', 'https://support.microsoft.com', 'seed'), ('Google Workspace', 'https://support.google.com/a', 'seed'),
  ('Adobe Acrobat', 'https://helpx.adobe.com/acrobat.html', 'seed'), ('DocuSign', 'https://support.docusign.com', 'seed'), ('Dropbox', 'https://help.dropbox.com', 'seed'),
  ('Box', 'https://support.box.com', 'seed'), ('QuickBooks', 'https://quickbooks.intuit.com/learn-support', 'seed'), ('Calendly', 'https://help.calendly.com', 'seed'),
  ('Zoom', 'https://support.zoom.com', 'seed'), ('Slack', 'https://slack.com/help', 'seed'), ('Notion', 'https://www.notion.so/help', 'seed'),
  ('Asana', 'https://help.asana.com', 'seed'), ('Zapier', 'https://help.zapier.com', 'seed'), ('Monday.com', 'https://support.monday.com', 'seed')
on conflict do nothing;

create or replace function dela_tool_help_confirmed(p_name text) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select help_url from tool_help_sources where lower(name) = lower(btrim(p_name)) and state = 'confirmed'
$$;
revoke all on function dela_tool_help_confirmed(text) from public, anon, authenticated;

-- ---------- What DELA learned about each firm's tools ----------
alter table firm_tools add column if not exists read_note text not null default '';
alter table firm_tools add column if not exists read_at timestamptz;
alter table firm_tools add column if not exists reads int not null default 0;

-- One row per reading of one tool: who asked, whether it was free, the pages read and the links used. The note itself
-- is kept on the tool (firm_tools.learned); the help pages are never copied.
create table if not exists firm_tool_reads (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references firm_tools(id),
  org_id uuid not null references organizations(id),
  person_id uuid not null references people(id),
  reason text not null check (reason in ('saved', 'added', 'again', 'help_link')),
  request_id text not null check (length(request_id) between 1 and 120),
  free boolean not null default false,
  state text not null default 'queued' check (state in ('queued', 'done', 'needs_you', 'stopped')),
  pages int not null default 0 check (pages >= 0),
  help_url text not null default '',
  links jsonb not null default '[]',
  outcome text not null default '',
  -- The clock, not the transaction's start, so the newest reading of a tool is always the last one asked for
  created_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz
);
create unique index if not exists firm_tool_reads_once on firm_tool_reads (tool_id, request_id);
create index if not exists firm_tool_reads_org on firm_tool_reads (org_id, created_at);
alter table firm_tool_reads enable row level security;
revoke all on firm_tool_reads from anon, authenticated;

-- The firm's tools, now with what DELA learned. Every field 96b returned is kept.
create or replace function dela_firm_tools_list(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'url', t.url, 'source', t.source, 'read_state', t.read_state,
    'help_url', t.help_url, 'note', t.read_note, 'read_at', t.read_at,
    'lines', coalesce(t.learned->'lines', '[]'), 'covers', coalesce(t.learned->'covers', '[]'), 'links', coalesce(t.learned->'links', '[]')) order by lower(t.name)), '[]')
  from firm_tools t where t.org_id = dela_side_org(p_person, 'attorney') and t.status = 'active'
$$;
revoke all on function dela_firm_tools_list(uuid) from public, anon, authenticated;

-- How many readings this firm has left that do not use DELA actions, and pages left today
create or replace function dela_firm_tool_budget(p_org uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'free_left', greatest(dela_int_setting('tools.free_reads_per_firm', 20) - (select count(*) from firm_tool_reads r where r.org_id = p_org and r.free)::int, 0),
    'pages_left', greatest(dela_int_setting('tools.pages_per_firm_day', 60) - coalesce((select sum(r.pages) from firm_tool_reads r where r.org_id = p_org and r.created_at > now() - interval '1 day'), 0)::int, 0),
    'pages_per_tool', dela_int_setting('tools.pages_per_tool', 5))
$$;
revoke all on function dela_firm_tool_budget(uuid) from public, anon, authenticated;

-- Start one reading. Checked at the moment it runs: the switch, an attorney's own firm, the owner or a manager, a tool
-- the firm still has. The same request again (a second click) returns the same reading; a tool already being read is
-- not read twice. A reading DELA starts by itself (the tool was just saved) runs only while it is free; "Read again"
-- and a pasted help link may use DELA actions once the free ones are used.
create or replace function dela_firm_tool_read_start(p_person uuid, p_tool uuid, p_reason text, p_request text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); t firm_tools; r firm_tool_reads; v_free boolean; v_id uuid;
begin
  if not dela_tool_reading_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'reading_off'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if coalesce(p_reason, '') not in ('saved', 'added', 'again', 'help_link') or coalesce(btrim(p_request), '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into t from firm_tools where id = p_tool and org_id = v_org and status = 'active' for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into r from firm_tool_reads where tool_id = p_tool and request_id = left(p_request, 120);
  if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'read_id', r.id, 'free', r.free); end if;
  select * into r from firm_tool_reads where tool_id = p_tool and state = 'queued' and created_at > now() - interval '15 minutes' order by created_at desc limit 1;
  if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'reading', true, 'read_id', r.id, 'free', r.free); end if;
  perform pg_advisory_xact_lock(hashtextextended('toolreads:' || v_org::text, 0));
  v_free := (dela_firm_tool_budget(v_org)->>'free_left')::int > 0;
  if not v_free and p_reason in ('saved', 'added') then
    update firm_tools set read_state = 'needs_you', read_note = 'free_used' where id = p_tool;
    return jsonb_build_object('ok', false, 'reason', 'free_used');
  end if;
  insert into firm_tool_reads (tool_id, org_id, person_id, reason, request_id, free) values (p_tool, v_org, p_person, p_reason, left(p_request, 120), v_free) returning id into v_id;
  update firm_tools set read_state = 'reading', read_note = '' where id = p_tool;
  return jsonb_build_object('ok', true, 'read_id', v_id, 'free', v_free);
end $$;
revoke all on function dela_firm_tool_read_start(uuid, uuid, text, text) from public, anon, authenticated;

-- What the reading job needs, checked again when the job runs: the switch, the member's role, the tool still there.
-- The help address: the firm's own link first, then the one the Team confirmed for this product, then (for a pasted
-- tool) DELA looks for the help pages on the product's website.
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
    'url', t.url, 'help_url', coalesce(v_help, ''), 'help_from', coalesce(v_from, ''), 'free', r.free,
    'budget', least((b->>'pages_per_tool')::int, (b->>'pages_left')::int));
end $$;
revoke all on function dela_firm_tool_read_job(uuid) from public, anon, authenticated;

-- The end of one reading (once: a second finish changes nothing). "done" keeps DELA's note on the tool; "needs_you"
-- keeps the note DELA had before and says why in read_note; "stopped" (the tool was removed or the member may no
-- longer change the firm's tools) changes nothing on the tool. A help address DELA found, or the firm pasted, is
-- proposed for the Team to confirm, unless the product has a confirmed one.
create or replace function dela_firm_tool_read_finish(p_read uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r firm_tool_reads; t firm_tools; v_state text := p->>'state'; v_help text := left(coalesce(p->>'help_url', ''), 500); v_latest uuid; v_pages int;
begin
  if coalesce(v_state, '') not in ('done', 'needs_you', 'stopped') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into r from firm_tool_reads where id = p_read for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.state <> 'queued' then return jsonb_build_object('ok', true, 'duplicate', true, 'state', r.state); end if;
  if v_state = 'done' and coalesce(jsonb_typeof(p->'learned'), '') <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  v_pages := least(greatest(coalesce((p->>'pages')::int, 0), 0), 100);
  update firm_tool_reads set state = v_state, pages = v_pages, help_url = case when v_help like 'https://%' then v_help else '' end,
    links = case when v_state = 'done' and jsonb_typeof(p->'learned'->'links') = 'array' then p->'learned'->'links' else '[]' end,
    outcome = left(coalesce(p->>'note', ''), 60), finished_at = now()
  where id = p_read;
  select * into t from firm_tools where id = r.tool_id for update;
  select id into v_latest from firm_tool_reads where tool_id = r.tool_id order by created_at desc, id desc limit 1;
  -- Only the newest reading of a tool changes it, and never a tool the firm removed
  if t.status = 'active' and v_latest = p_read then
    if v_state = 'done' then
      update firm_tools set read_state = 'done', learned = p->'learned', read_note = '', read_at = now(), reads = reads + 1,
        help_url = case when help_url = '' and v_help like 'https://%' and coalesce(p->>'help_from', '') = 'found' then v_help else help_url end
      where id = t.id;
      if v_help like 'https://%' and coalesce(p->>'help_from', '') in ('found', 'firm') and dela_tool_help_confirmed(t.name) is null then
        insert into tool_help_sources (name, help_url, proposed_by, proposed_org) values (t.name, v_help, 'firm', r.org_id) on conflict do nothing;
      end if;
    elsif v_state = 'needs_you' then
      update firm_tools set read_state = 'needs_you', read_note = left(coalesce(p->>'note', 'no_help_pages'), 60), read_at = now(), reads = reads + 1 where id = t.id;
    else
      update firm_tools set read_state = case when learned is not null then 'done' else 'not_read' end, read_note = left(coalesce(p->>'note', ''), 60) where id = t.id and read_state = 'reading';
    end if;
  end if;
  perform dela_audit('worker', null, 'firm_tool_read', 'organization', r.org_id::text, jsonb_build_object('tool', t.name, 'state', v_state, 'pages', v_pages, 'free', r.free, 'note', left(coalesce(p->>'note', ''), 60)));
  return jsonb_build_object('ok', true, 'state', v_state);
end $$;
revoke all on function dela_firm_tool_read_finish(uuid, jsonb) from public, anon, authenticated;

-- One tool added from the Profile page ("Your firm's tools"); the api has cleaned it like the path's list
create or replace function dela_firm_tool_add(p_person uuid, p_tool jsonb, p_max int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); v_id uuid; v_name text := left(btrim(coalesce(p_tool->>'name', '')), 60);
begin
  if not dela_tool_reading_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'reading_off'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if v_name = '' or coalesce(p_tool->>'source', '') not in ('catalog', 'pasted') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if p_tool->>'source' = 'pasted' and coalesce(p_tool->>'url', '') not like 'https://%' then return jsonb_build_object('ok', false, 'reason', 'https_only'); end if;
  perform pg_advisory_xact_lock(hashtextextended('firmtools:' || v_org::text, 0));
  select id into v_id from firm_tools where org_id = v_org and status = 'active' and lower(name) = lower(v_name);
  if v_id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'id', v_id, 'tools', dela_firm_tools_list(p_person)); end if;
  if (select count(*) from firm_tools where org_id = v_org and status = 'active') >= greatest(coalesce(p_max, 30), 1) then return jsonb_build_object('ok', false, 'reason', 'too_many_tools', 'max', p_max); end if;
  insert into firm_tools (org_id, name, url, source, added_by) values (v_org, v_name, case when p_tool->>'source' = 'pasted' then left(p_tool->>'url', 500) else '' end, p_tool->>'source', p_person) returning id into v_id;
  perform dela_audit('member', p_person, 'firm_tool_added', 'organization', v_org::text, jsonb_build_object('name', v_name));
  return jsonb_build_object('ok', true, 'id', v_id, 'tools', dela_firm_tools_list(p_person));
end $$;
revoke all on function dela_firm_tool_add(uuid, jsonb, int) from public, anon, authenticated;

-- "Remove" on the Profile page. A reading still waiting stops; what DELA learned goes with the tool.
create or replace function dela_firm_tool_remove(p_person uuid, p_tool uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); t firm_tools;
begin
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  select * into t from firm_tools where id = p_tool and org_id = v_org for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status = 'removed' then return jsonb_build_object('ok', true, 'duplicate', true, 'tools', dela_firm_tools_list(p_person)); end if;
  update firm_tools set status = 'removed', removed_at = now() where id = p_tool;
  update firm_tool_reads set state = 'stopped', outcome = 'tool_removed', finished_at = now() where tool_id = p_tool and state = 'queued';
  perform dela_audit('member', p_person, 'firm_tool_removed', 'organization', v_org::text, jsonb_build_object('name', t.name));
  return jsonb_build_object('ok', true, 'tools', dela_firm_tools_list(p_person));
end $$;
revoke all on function dela_firm_tool_remove(uuid, uuid) from public, anon, authenticated;

-- "Paste a link to its help site" on a tool that needs it. The api has checked the address (public https).
create or replace function dela_firm_tool_help_set(p_person uuid, p_tool uuid, p_url text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); n int;
begin
  if not dela_tool_reading_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'reading_off'); end if;
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if dela_firm_role(p_person, v_org) not in ('owner', 'manager') then return jsonb_build_object('ok', false, 'reason', 'owner_or_manager_only'); end if;
  if coalesce(p_url, '') not like 'https://%' or length(p_url) > 500 then return jsonb_build_object('ok', false, 'reason', 'https_only'); end if;
  update firm_tools set help_url = p_url where id = p_tool and org_id = v_org and status = 'active';
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_firm_tool_help_set(uuid, uuid, text) from public, anon, authenticated;

-- DELA's notes on a firm's tools, for its own work (documents, gigs, Ask DELA): only tools it read, only for a member
-- of that firm, only while the switch reaches them. Never the pages themselves.
create or replace function dela_firm_tool_notes(p_person uuid, p_org uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when not dela_tool_reading_on(p_person) or coalesce(dela_firm_role(p_person, p_org), '') = '' then '[]'::jsonb else
    coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'lines', coalesce(t.learned->'lines', '[]'), 'terms', coalesce(t.learned->'terms', '[]'),
      'how', coalesce(t.learned->'how', '[]'), 'links', coalesce(t.learned->'links', '[]')) order by lower(t.name))
      from firm_tools t where t.org_id = p_org and t.status = 'active' and t.read_state = 'done' and t.learned is not null), '[]') end
$$;
revoke all on function dela_firm_tool_notes(uuid, uuid) from public, anon, authenticated;

-- The help pages of the tools a gig names, for the freelancer the gig was handed to. The api calls this only after the
-- gig's own check has passed for that freelancer (invited, applied or hired). Only the links, never the firm's notes.
create or replace function dela_gig_tool_help(p_gig uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'links', coalesce(t.learned->'links', '[]')) order by lower(t.name))
    from gigs g join firm_tools t on t.org_id = g.org_id and t.status = 'active' and t.read_state = 'done' and jsonb_array_length(coalesce(t.learned->'links', '[]')) > 0
    where g.id = p_gig and dela_tool_reading_on(g.created_by)
      and exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(g.public->'tools') = 'array' then g.public->'tools' else '[]' end) x where lower(x) = lower(t.name))), '[]')
$$;
revoke all on function dela_gig_tool_help(uuid) from public, anon, authenticated;

-- ---------- The admin area: the help addresses on the "Tech catalog" page ----------
create or replace function dela_admin_tool_help(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'tool_reading'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'help_url', s.help_url, 'state', s.state, 'proposed_by', s.proposed_by, 'created_at', s.created_at,
      'decided_at', s.decided_at, 'decided_by', coalesce((select display_name from people where id = s.decided_by), ''),
      'firms', (select count(distinct t.org_id) from firm_tools t where lower(t.name) = lower(s.name) and t.status = 'active'))
      order by case s.state when 'proposed' then 0 when 'confirmed' then 1 else 2 end, lower(s.name), s.created_at) from tool_help_sources s), '[]'),
    'reads_7d', (select count(*) from firm_tool_reads where created_at > now() - interval '7 days'),
    'needs_you', (select count(*) from firm_tools where status = 'active' and read_state = 'needs_you'));
end $$;
revoke all on function dela_admin_tool_help(uuid) from public, anon, authenticated;

-- Confirm or reject one address. Confirming one replaces the product's earlier confirmed address (it goes back to
-- "rejected"), so a product has one confirmed address at a time.
create or replace function dela_admin_tool_help_decide(p_actor uuid, p_id uuid, p_confirm boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare s tool_help_sources;
begin
  perform dela_require_staff(p_actor, array['support']);
  select * into s from tool_help_sources where id = p_id for update;
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_confirm then
    if s.state = 'confirmed' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
    update tool_help_sources set state = 'rejected', decided_by = p_actor, decided_at = now() where lower(name) = lower(s.name) and state = 'confirmed';
    update tool_help_sources set state = 'confirmed', decided_by = p_actor, decided_at = now() where id = p_id;
  else
    if s.state = 'rejected' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
    update tool_help_sources set state = 'rejected', decided_by = p_actor, decided_at = now() where id = p_id;
  end if;
  perform dela_audit('staff', p_actor, case when p_confirm then 'tool_help_confirmed' else 'tool_help_rejected' end, 'tool_help', p_id::text, jsonb_build_object('name', s.name, 'help_url', s.help_url));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_admin_tool_help_decide(uuid, uuid, boolean) from public, anon, authenticated;

-- The Team adds a help address for a product itself (the api has checked it): confirmed at once
create or replace function dela_admin_tool_help_add(p_actor uuid, p_name text, p_url text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid; v_name text := left(btrim(coalesce(p_name, '')), 60);
begin
  perform dela_require_staff(p_actor, array['support']);
  if v_name = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if coalesce(p_url, '') not like 'https://%' or length(p_url) > 500 then return jsonb_build_object('ok', false, 'reason', 'https_only'); end if;
  insert into tool_help_sources (name, help_url, proposed_by, state, decided_by, decided_at) values (v_name, p_url, 'team', 'proposed', p_actor, now())
  on conflict (lower(name), help_url) do nothing returning id into v_id;
  if v_id is null then select id into v_id from tool_help_sources where lower(name) = lower(v_name) and help_url = p_url; end if;
  return dela_admin_tool_help_decide(p_actor, v_id, true) || jsonb_build_object('id', v_id);
end $$;
revoke all on function dela_admin_tool_help_add(uuid, text, text) from public, anon, authenticated;

-- The Profile card "Your firm's tools" and the path's tools screen: the list, whether this member may change it, and
-- how many readings are left free
create or replace function dela_firm_tools_view(p_person uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney'); b jsonb;
begin
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if not dela_tool_reading_on(p_person) then return jsonb_build_object('ok', true, 'on', false, 'tools', '[]'::jsonb); end if;
  b := dela_firm_tool_budget(v_org);
  return jsonb_build_object('ok', true, 'on', true, 'can_edit', dela_firm_role(p_person, v_org) in ('owner', 'manager'), 'tools', dela_firm_tools_list(p_person),
    'free_left', (b->>'free_left')::int, 'pages_left', (b->>'pages_left')::int);
end $$;
revoke all on function dela_firm_tools_view(uuid) from public, anon, authenticated;
