-- Step 96b-3: what DELA knows about a firm's tools when a help site cannot be read, and keeping it current
-- (docs/briefs/step-96b-3-tool-materials.md). The live check of 96b-2 found Clio's help site answering DELA's reader
-- with 403 and a Cloudflare "Just a moment..." page, so Clio, the most used legal tool, had no note for any firm.
-- A. A help site that turns automatic readers away is recorded as "blocked" (never "no help pages"), and the Tech
--    catalog shows "Blocks readers" with the date DELA last tried. DELA never tries to get past a bot check.
-- B. The Lawfecta Team adds materials per product (files, links, a typed note). DELA writes the product's note from
--    them, with the source of each step; the Team can edit or remove it. Every firm whose tool has no readable help
--    site gets that note, marked "From the Lawfecta Team's materials", and every firm with that tool gets it as material.
-- C. Every 6 months (a setting) DELA reviews each confirmed help source it can read, with its changelog, release notes,
--    "what's new" and roadmap pages; it updates the shared note when something changed and tells the Team in one notice.
-- Additive: settings, columns, five tables, new functions; dela_firm_tools_list, dela_firm_tool_notes, dela_gig_tool_help,
-- dela_firm_tool_read_finish and dela_admin_tool_help keep their signatures and every field they returned. The daily
-- jobs and the daily summary each gain one line. Behind the existing switch tool_reading.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('tools.material_max_mb', '25'::jsonb, 'Largest file the Lawfecta Team adds as material for a tool', 'Guided setup and Automate or delegate', 'MB', 'R', 'Claude 2026-11-29 (step 96b-3, acceleration mode)',
    'The same as the file storage limit and the most DELA can send to speech to text at once. A longer video goes in as its transcript or captions file.'),
  ('tools.materials_per_tool', '20'::jsonb, 'Most materials (files, links and notes) for one tool', 'Guided setup and Automate or delegate', 'materials', 'R', 'Claude 2026-11-29 (step 96b-3, acceleration mode)', ''),
  ('tools.material_video_minutes', '90'::jsonb, 'Most minutes of one video or recording DELA learns from', 'Guided setup and Automate or delegate', 'minutes', 'R', 'Claude 2026-11-29 (step 96b-3, acceleration mode)',
    'What is said after this is not used.'),
  ('tools.review_months', '6'::jsonb, 'How often DELA reviews what it knows about each tool', 'Guided setup and Automate or delegate', 'months', 'R', 'Stacey 2026-11-29 (every 6 months)',
    'DELA reads each confirmed help site again, with its changelog, release notes and roadmap, and updates the note every firm uses.'),
  ('tools.review_pages_per_source', '8'::jsonb, 'Most pages DELA reads for one tool in a review', 'Guided setup and Automate or delegate', 'pages', 'R', 'Claude 2026-11-29 (step 96b-3, acceleration mode)',
    'The help home page, its main topic pages and the changelog, release notes, what''s new and roadmap pages.'),
  ('tools.review_cost_cap_cents', '300'::jsonb, 'Most Lawfecta spends on AI in one review run', 'Guided setup and Automate or delegate', 'cents', 'R', 'Claude 2026-11-29 (step 96b-3, acceleration mode)',
    'Reviews are free for firms. The tools not reviewed when the cap is reached wait for the next day.')
on conflict (key) do nothing;

-- The dela-files bucket takes the Team's videos, recordings and caption files too (Supabase only)
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $b$update storage.buckets
      set allowed_mime_types = (select array_agg(distinct t order by t) from unnest(coalesce(allowed_mime_types, '{}') || array['video/mp4', 'video/quicktime', 'video/webm', 'audio/mp4', 'audio/mpeg', 'audio/webm', 'text/vtt', 'text/plain', 'text/markdown']) t)
      where id = 'dela-files'$b$;
  end if;
end $$;

-- ---------- A. When DELA last tried each help address, and whether it blocks readers ----------
alter table tool_help_sources add column if not exists last_tried_at timestamptz;
alter table tool_help_sources add column if not exists last_result text not null default '';
alter table tool_help_sources add column if not exists blocked_at timestamptz;
alter table tool_help_sources add column if not exists reviewed_at timestamptz;

-- Where a firm's tool note comes from: its help pages, or the Lawfecta Team's materials (the shared note, read live)
alter table firm_tools add column if not exists learned_from text not null default 'help';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'firm_tools_learned_from_check') then
    alter table firm_tools add constraint firm_tools_learned_from_check check (learned_from in ('help', 'team'));
  end if;
end $$;

-- One reading of a help address: "ok", "blocked" or "failed". Only the product's rows with that address change.
create or replace function dela_tool_help_tried(p_name text, p_url text, p_result text) returns void language sql set search_path = public, extensions, pg_temp as $$
  update tool_help_sources set last_tried_at = now(), last_result = left(coalesce(p_result, ''), 20),
    blocked_at = case when p_result = 'blocked' then coalesce(blocked_at, now()) else null end
  where lower(name) = lower(btrim(coalesce(p_name, ''))) and rtrim(help_url, '/') = rtrim(coalesce(p_url, ''), '/')
$$;
revoke all on function dela_tool_help_tried(text, text, text) from public, anon, authenticated;

-- ---------- B. The Lawfecta Team's materials for a product ----------
create table if not exists tool_team_materials (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  kind text not null check (kind in ('file', 'link', 'note')),
  title text not null check (length(title) between 1 and 160),
  -- A transcript or captions file belongs to its video or recording
  parent_id uuid references tool_team_materials(id),
  ext text not null default '',
  storage_path text not null default '',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  sha256 text not null default '',
  scan text not null default '',
  url text not null default '' check (url = '' or url like 'https://%'),
  status text not null default 'uploading' check (status in ('uploading', 'checking', 'needs_transcript', 'ready', 'refused', 'removed')),
  refuse_reason text not null default '',
  -- The words DELA learns from, in parts that name where each comes from: a page, a time in a video, the link
  parts jsonb not null default '[]',
  text_from text not null default '' check (text_from in ('', 'file', 'transcribed', 'captions', 'page', 'typed', 'title')),
  minutes int not null default 0 check (minutes >= 0),
  cut boolean not null default false,
  link_state text not null default '' check (link_state in ('', 'read', 'blocked', 'failed')),
  request_id text not null check (length(request_id) between 1 and 120),
  added_by uuid references people(id),
  created_at timestamptz not null default now(),
  removed_by uuid references people(id),
  removed_at timestamptz
);
create unique index if not exists tool_team_materials_once on tool_team_materials (lower(name), request_id);
create index if not exists tool_team_materials_name on tool_team_materials (lower(name), created_at);
alter table tool_team_materials enable row level security;
revoke all on tool_team_materials from anon, authenticated;

-- The notes: DELA's from the Team's materials ("team") and the shared note of the 6-month review ("review"). Every
-- change is a new version (who, when, why); a removed note is a version with no note. Never changed or deleted.
create table if not exists tool_notes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  kind text not null check (kind in ('team', 'review')),
  version int not null check (version >= 1),
  note jsonb,
  made_by text not null check (made_by in ('dela', 'team')),
  person_id uuid references people(id),
  changes text not null default '',
  cost_cents int not null default 0 check (cost_cents >= 0),
  created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists tool_notes_version on tool_notes (lower(name), kind, version);
alter table tool_notes enable row level security;
revoke all on tool_notes from anon, authenticated;
drop trigger if exists tool_notes_append_only on tool_notes;
create trigger tool_notes_append_only before update or delete on tool_notes for each row execute function dela_no_change();

-- What happened to each product's materials and note, in order (append-only)
create table if not exists tool_team_history (
  id bigserial primary key,
  name text not null,
  material_id uuid,
  action text not null,
  person_id uuid references people(id),
  detail jsonb not null default '{}',
  at timestamptz not null default clock_timestamp()
);
create index if not exists tool_team_history_name on tool_team_history (lower(name), at desc);
alter table tool_team_history enable row level security;
revoke all on tool_team_history from anon, authenticated;
drop trigger if exists tool_team_history_append_only on tool_team_history;
create trigger tool_team_history_append_only before update or delete on tool_team_history for each row execute function dela_no_change();

create or replace function dela_tool_history(p_name text, p_material uuid, p_action text, p_person uuid, p_detail jsonb) returns void language sql set search_path = public, extensions, pg_temp as $$
  insert into tool_team_history (name, material_id, action, person_id, detail) values (p_name, p_material, p_action, p_person, coalesce(p_detail, '{}'))
$$;
revoke all on function dela_tool_history(text, uuid, text, uuid, jsonb) from public, anon, authenticated;

-- The note DELA wrote from the Team's materials, as it is now (null when there is none, or the Team removed it)
create or replace function dela_tool_team_note(p_name text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select n.note from tool_notes n where lower(n.name) = lower(btrim(coalesce(p_name, ''))) and n.kind = 'team' order by n.version desc limit 1
$$;
revoke all on function dela_tool_team_note(text) from public, anon, authenticated;

-- The note a firm's tool uses: the Team's note while the tool takes it from there, else what DELA read for the firm
create or replace function dela_tool_learned(p_name text, p_from text, p_learned jsonb) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_from = 'team' then coalesce(dela_tool_team_note(p_name), p_learned) else p_learned end
$$;
revoke all on function dela_tool_learned(text, text, jsonb) from public, anon, authenticated;

-- The firm's tools. Every field 96b-2 returned is kept; a tool whose note comes from the Team's materials says so,
-- and every tool lists the Team's materials for its product (titles; links only for links, never a private file).
create or replace function dela_firm_tools_list(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'url', t.url, 'source', t.source, 'read_state', t.read_state,
    'help_url', t.help_url, 'note', t.read_note, 'read_at', t.read_at,
    'lines', coalesce(e.v->'lines', '[]'), 'covers', coalesce(e.v->'covers', '[]'), 'links', coalesce(e.v->'links', '[]'),
    'from_team', t.learned_from = 'team' and tn.v is not null, 'team_sources', coalesce(tn.v->'sources', '[]')) order by lower(t.name)), '[]')
  from firm_tools t
    cross join lateral (select dela_tool_team_note(t.name) v) tn
    cross join lateral (select case when t.learned_from = 'team' and tn.v is not null then tn.v else t.learned end v) e
  where t.org_id = dela_side_org(p_person, 'attorney') and t.status = 'active'
$$;
revoke all on function dela_firm_tools_list(uuid) from public, anon, authenticated;

-- DELA's notes on a firm's tools for its own work (documents, gigs, Ask DELA): the firm's own note and, for every tool
-- the Team has materials on, the Team's note too. Only for a member of that firm, only while the switch reaches them.
create or replace function dela_firm_tool_notes(p_person uuid, p_org uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when not dela_tool_reading_on(p_person) or coalesce(dela_firm_role(p_person, p_org), '') = '' then '[]'::jsonb else
    coalesce((select jsonb_agg(x order by lower(x->>'name'), x->>'from') from (
      select jsonb_build_object('name', t.name, 'from', case when t.learned_from = 'team' and tn.v is not null then 'team' else 'help' end,
        'lines', coalesce(e.v->'lines', '[]'), 'terms', coalesce(e.v->'terms', '[]'), 'how', coalesce(e.v->'how', '[]'), 'links', coalesce(e.v->'links', '[]')) x
      from firm_tools t
        cross join lateral (select dela_tool_team_note(t.name) v) tn
        cross join lateral (select case when t.learned_from = 'team' and tn.v is not null then tn.v else t.learned end v) e
      where t.org_id = p_org and t.status = 'active' and t.read_state = 'done' and e.v is not null
      union all
      select jsonb_build_object('name', t.name, 'from', 'team', 'lines', coalesce(tn.v->'lines', '[]'), 'terms', coalesce(tn.v->'terms', '[]'),
        'how', coalesce(tn.v->'how', '[]'), 'links', coalesce(tn.v->'links', '[]'))
      from firm_tools t cross join lateral (select dela_tool_team_note(t.name) v) tn
      where t.org_id = p_org and t.status = 'active' and tn.v is not null and not (t.learned_from = 'team' and t.read_state = 'done')) q), '[]') end
$$;
revoke all on function dela_firm_tool_notes(uuid, uuid) from public, anon, authenticated;

-- The help pages of the tools a gig names, for the freelancer the gig was handed to: the links, and the titles of the
-- Team's files ("From the Lawfecta Team's materials"), never a link to a private file and never the notes themselves.
create or replace function dela_gig_tool_help(p_gig uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select jsonb_agg(jsonb_build_object('name', t.name,
      'links', coalesce(case when t.read_state = 'done' then e.v->'links' end, '[]') || case when e.v is distinct from tn.v then coalesce(tn.v->'links', '[]') else '[]' end,
      'team', coalesce((select jsonb_agg(jsonb_build_object('title', s->>'title')) from jsonb_array_elements(coalesce(tn.v->'sources', '[]')) s where s->>'kind' = 'file'), '[]'))
    order by lower(t.name))
    from gigs g join firm_tools t on t.org_id = g.org_id and t.status = 'active'
      cross join lateral (select dela_tool_team_note(t.name) v) tn
      cross join lateral (select case when t.learned_from = 'team' and tn.v is not null then tn.v else t.learned end v) e
    where g.id = p_gig and dela_tool_reading_on(g.created_by)
      and ((t.read_state = 'done' and jsonb_array_length(coalesce(e.v->'links', '[]')) > 0) or tn.v is not null)
      and exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(g.public->'tools') = 'array' then g.public->'tools' else '[]' end) x where lower(x) = lower(t.name))), '[]')
$$;
revoke all on function dela_gig_tool_help(uuid) from public, anon, authenticated;

-- Replaces 0181: the end of one reading. New: a reading whose help site blocks readers, or that found no help pages,
-- takes the Team's note when there is one (from "team": "done", marked as the Team's); a "done" from the help pages
-- is the firm's own again. Everything else as before.
create or replace function dela_firm_tool_read_finish(p_read uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r firm_tool_reads; t firm_tools; v_state text := p->>'state'; v_help text := left(coalesce(p->>'help_url', ''), 500); v_latest uuid; v_pages int;
  v_team boolean := coalesce(p->>'from', '') = 'team';
begin
  if coalesce(v_state, '') not in ('done', 'needs_you', 'stopped') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into r from firm_tool_reads where id = p_read for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.state <> 'queued' then return jsonb_build_object('ok', true, 'duplicate', true, 'state', r.state); end if;
  if v_state = 'done' and not v_team and coalesce(jsonb_typeof(p->'learned'), '') <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into t from firm_tools where id = r.tool_id for update;
  if v_state = 'done' and v_team and dela_tool_team_note(t.name) is null then return jsonb_build_object('ok', false, 'reason', 'no_team_note'); end if;
  v_pages := least(greatest(coalesce((p->>'pages')::int, 0), 0), 100);
  update firm_tool_reads set state = v_state, pages = v_pages, help_url = case when v_help like 'https://%' then v_help else '' end,
    links = case when v_state = 'done' and not v_team and jsonb_typeof(p->'learned'->'links') = 'array' then p->'learned'->'links' else '[]' end,
    outcome = left(coalesce(p->>'note', case when v_team then 'team' else '' end), 60), finished_at = now()
  where id = p_read;
  select id into v_latest from firm_tool_reads where tool_id = r.tool_id order by created_at desc, id desc limit 1;
  if t.status = 'active' and v_latest = p_read then
    if v_state = 'done' and v_team then
      update firm_tools set read_state = 'done', learned_from = 'team', read_note = left(coalesce(p->>'note', ''), 60), read_at = now(), reads = reads + 1 where id = t.id;
    elsif v_state = 'done' then
      update firm_tools set read_state = 'done', learned = p->'learned', learned_from = 'help', read_note = '', read_at = now(), reads = reads + 1,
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
  perform dela_audit('worker', null, 'firm_tool_read', 'organization', r.org_id::text, jsonb_build_object('tool', t.name, 'state', v_state, 'pages', v_pages, 'free', r.free,
    'note', left(coalesce(p->>'note', ''), 60), 'from', case when v_team then 'team' else 'help' end));
  return jsonb_build_object('ok', true, 'state', v_state);
end $$;
revoke all on function dela_firm_tool_read_finish(uuid, jsonb) from public, anon, authenticated;

-- A product the Team may add materials for: one in the list of help addresses (any state), by its own spelling
create or replace function dela_tool_product(p_name text) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select s.name from tool_help_sources s where lower(s.name) = lower(btrim(coalesce(p_name, '')))
  order by case s.state when 'confirmed' then 0 when 'proposed' then 1 else 2 end, s.created_at limit 1
$$;
revoke all on function dela_tool_product(text) from public, anon, authenticated;

-- "Add" on the Team materials card. A file gets its private storage path (never public); a link is read next by the
-- api (if its site lets readers in); a note is ready at once. The same request twice is one material. The api has
-- checked a link's address and cleaned the words.
create or replace function dela_admin_tool_material_start(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_name text; v_kind text := coalesce(p->>'kind', ''); v_req text := left(btrim(coalesce(p->>'request_id', '')), 120); m tool_team_materials; v_id uuid := gen_random_uuid();
  v_file text := btrim(coalesce(p->>'file_name', '')); v_ext text; v_size bigint := coalesce((p->>'size_bytes')::bigint, 0); v_parent tool_team_materials; v_title text;
  v_max int := dela_int_setting('tools.materials_per_tool', 20); v_mb int := dela_int_setting('tools.material_max_mb', 25);
begin
  perform dela_require_staff(p_actor, array['support']);
  v_name := dela_tool_product(p->>'name');
  if v_name is null then return jsonb_build_object('ok', false, 'reason', 'not_a_help_source'); end if;
  if v_kind not in ('file', 'link', 'note') or v_req = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into m from tool_team_materials where lower(name) = lower(v_name) and request_id = v_req;
  if m.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'id', m.id, 'status', m.status, 'storage_path', m.storage_path, 'ext', m.ext); end if;
  perform pg_advisory_xact_lock(hashtextextended('toolmaterials:' || lower(v_name), 0));
  if nullif(p->>'parent_id', '') is null and (select count(*) from tool_team_materials where lower(name) = lower(v_name) and parent_id is null and status not in ('removed', 'refused')) >= v_max then
    return jsonb_build_object('ok', false, 'reason', 'too_many_materials', 'max', v_max);
  end if;
  v_title := left(btrim(coalesce(p->>'title', '')), 160);
  if v_kind = 'file' then
    v_ext := lower(case when position('.' in v_file) > 0 then regexp_replace(v_file, '^.*[.]', '') else '' end);
    if nullif(p->>'parent_id', '') is not null then
      select * into v_parent from tool_team_materials where id = (p->>'parent_id')::uuid and lower(name) = lower(v_name) and status not in ('removed', 'refused');
      if v_parent.id is null or v_parent.ext not in ('mp4', 'mov', 'm4a', 'mp3', 'webm') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
      if v_ext not in ('vtt', 'srt', 'txt') then return jsonb_build_object('ok', false, 'reason', 'transcript_type'); end if;
    elsif v_ext not in ('pdf', 'docx', 'txt', 'md', 'mp4', 'mov', 'm4a', 'mp3', 'webm', 'vtt', 'srt') then
      return jsonb_build_object('ok', false, 'reason', 'file_type');
    end if;
    if v_size <= 0 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    if v_size > v_mb::bigint * 1048576 then return jsonb_build_object('ok', false, 'reason', 'file_too_big', 'max_mb', v_mb); end if;
    if v_title = '' then v_title := left(coalesce(nullif(v_file, ''), 'File'), 160); end if;
    insert into tool_team_materials (id, name, kind, title, parent_id, ext, storage_path, size_bytes, status, request_id, added_by)
    values (v_id, v_name, 'file', v_title, v_parent.id, v_ext, 'team/tools/' || v_id || '.' || v_ext, v_size, 'uploading', v_req, p_actor);
  elsif v_kind = 'link' then
    if coalesce(p->>'url', '') not like 'https://%' or length(p->>'url') > 500 then return jsonb_build_object('ok', false, 'reason', 'https_only'); end if;
    insert into tool_team_materials (id, name, kind, title, url, status, request_id, added_by)
    values (v_id, v_name, 'link', coalesce(nullif(v_title, ''), left(p->>'url', 160)), p->>'url', 'checking', v_req, p_actor);
  else
    if length(btrim(coalesce(p->>'body', ''))) < 10 then return jsonb_build_object('ok', false, 'reason', 'note_too_short'); end if;
    insert into tool_team_materials (id, name, kind, title, status, parts, text_from, request_id, added_by)
    values (v_id, v_name, 'note', coalesce(nullif(v_title, ''), 'A note from the Lawfecta Team'), 'ready',
      jsonb_build_array(jsonb_build_object('label', '', 'text', left(btrim(p->>'body'), 4000))), 'typed', v_req, p_actor);
  end if;
  perform dela_tool_history(v_name, v_id, 'material_added', p_actor, jsonb_build_object('kind', v_kind, 'title', coalesce(nullif(v_title, ''), p->>'url', 'A note from the Lawfecta Team')));
  perform dela_audit('staff', p_actor, 'tool_material_added', 'tool_material', v_id::text, jsonb_build_object('name', v_name, 'kind', v_kind));
  return jsonb_build_object('ok', true, 'id', v_id, 'name', v_name, 'status', (select status from tool_team_materials where id = v_id), 'storage_path', (select storage_path from tool_team_materials where id = v_id), 'ext', coalesce(v_ext, ''));
end $$;
revoke all on function dela_admin_tool_material_start(uuid, jsonb) from public, anon, authenticated;

-- One material, for the api's check (never sent to a browser)
create or replace function dela_tool_material_get(p_id uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select to_jsonb(m) - 'parts' from tool_team_materials m where m.id = p_id
$$;
revoke all on function dela_tool_material_get(uuid) from public, anon, authenticated;

-- The api's check is done: ready (with the words in parts), refused (the reason), or a video that waits for its
-- transcript. Once: a material already checked changes nothing. A transcript or captions file gives its words to its
-- video, which is then ready.
create or replace function dela_tool_material_checked(p_id uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare m tool_team_materials; v_status text := coalesce(p->>'status', '');
begin
  if v_status not in ('ready', 'refused', 'needs_transcript') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into m from tool_team_materials where id = p_id for update;
  if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if m.status not in ('uploading', 'checking') and not (m.status = 'needs_transcript' and v_status = 'ready') then
    return jsonb_build_object('ok', true, 'duplicate', true, 'status', m.status, 'name', m.name, 'parent_id', m.parent_id);
  end if;
  update tool_team_materials set status = v_status, refuse_reason = left(coalesce(p->>'reason', ''), 60),
    parts = case when v_status = 'ready' and jsonb_typeof(p->'parts') = 'array' then p->'parts' else parts end,
    text_from = case when v_status = 'ready' then coalesce(nullif(p->>'text_from', ''), text_from) else text_from end,
    minutes = greatest(coalesce((p->>'minutes')::int, minutes), 0), cut = coalesce((p->>'cut')::boolean, cut),
    sha256 = coalesce(nullif(p->>'sha256', ''), sha256), scan = coalesce(nullif(p->>'scan', ''), scan),
    size_bytes = coalesce((p->>'size_bytes')::bigint, size_bytes), link_state = coalesce(nullif(p->>'link_state', ''), link_state),
    storage_path = case when v_status = 'refused' then '' else storage_path end
  where id = p_id;
  if m.parent_id is not null and v_status = 'ready' then
    update tool_team_materials set status = 'ready', parts = coalesce(case when jsonb_typeof(p->'parts') = 'array' then p->'parts' end, parts), text_from = 'captions',
      minutes = greatest(coalesce((p->>'minutes')::int, 0), 0), cut = coalesce((p->>'cut')::boolean, false)
    where id = m.parent_id and status in ('checking', 'needs_transcript', 'ready');
  end if;
  perform dela_tool_history(m.name, m.id, case v_status when 'ready' then 'material_ready' when 'refused' then 'material_refused' else 'material_waits_for_transcript' end, null,
    jsonb_build_object('title', m.title, 'reason', coalesce(p->>'reason', ''), 'from', coalesce(p->>'text_from', '')));
  return jsonb_build_object('ok', true, 'status', v_status, 'name', m.name, 'parent_id', m.parent_id);
end $$;
revoke all on function dela_tool_material_checked(uuid, jsonb) from public, anon, authenticated;

-- "Remove" on a material: it stays in the history, its file (and its transcript's) leaves storage
create or replace function dela_admin_tool_material_remove(p_actor uuid, p_id uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare m tool_team_materials; v_paths text[];
begin
  perform dela_require_staff(p_actor, array['support']);
  select * into m from tool_team_materials where id = p_id and parent_id is null for update;
  if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if m.status = 'removed' then return jsonb_build_object('ok', true, 'duplicate', true, 'name', m.name, 'paths', '[]'::jsonb); end if;
  select array_agg(storage_path) filter (where storage_path <> '') into v_paths from tool_team_materials where id = p_id or parent_id = p_id;
  update tool_team_materials set status = 'removed', removed_by = p_actor, removed_at = now(), storage_path = '' where id = p_id or parent_id = p_id;
  perform dela_tool_history(m.name, m.id, 'material_removed', p_actor, jsonb_build_object('title', m.title));
  perform dela_audit('staff', p_actor, 'tool_material_removed', 'tool_material', m.id::text, jsonb_build_object('name', m.name, 'title', m.title));
  return jsonb_build_object('ok', true, 'name', m.name, 'paths', to_jsonb(coalesce(v_paths, '{}')));
end $$;
revoke all on function dela_admin_tool_material_remove(uuid, uuid) from public, anon, authenticated;

-- The materials DELA writes the note from (ready, with their words)
create or replace function dela_tool_materials_for_note(p_name text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'title', m.title, 'url', m.url, 'ext', m.ext, 'parts', m.parts, 'text_from', m.text_from, 'link_state', m.link_state)
    order by m.created_at), '[]')
  from tool_team_materials m where lower(m.name) = lower(btrim(coalesce(p_name, ''))) and m.parent_id is null and m.status = 'ready'
$$;
revoke all on function dela_tool_materials_for_note(text) from public, anon, authenticated;

-- A new version of the Team's note: DELA wrote it from the materials, or the Team edited or removed it (no note).
-- A Team edit names the version it started from, so two people editing at once cannot lose a change. Firms whose
-- tool's help site blocks readers or had no help pages get the note at once; when the note goes, they go back.
create or replace function dela_admin_tool_note_save(p_actor uuid, p_name text, p_note jsonb, p_made_by text, p_changes text, p_cost int, p_version int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_name text := dela_tool_product(p_name); v_now int; v_new int;
begin
  if p_made_by = 'team' or p_actor is not null then perform dela_require_staff(p_actor, array['support']); end if;
  if v_name is null then return jsonb_build_object('ok', false, 'reason', 'not_a_help_source'); end if;
  if coalesce(p_made_by, '') not in ('dela', 'team') or (p_note is not null and jsonb_typeof(p_note) <> 'object') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtextextended('toolnote:' || lower(v_name), 0));
  select coalesce(max(version), 0) into v_now from tool_notes where lower(name) = lower(v_name) and kind = 'team';
  if p_version is not null and p_version <> v_now then return jsonb_build_object('ok', false, 'reason', 'changed_meanwhile', 'version', v_now); end if;
  if p_note is null and (v_now = 0 or dela_tool_team_note(v_name) is null) then return jsonb_build_object('ok', true, 'duplicate', true, 'version', v_now); end if;
  v_new := v_now + 1;
  insert into tool_notes (name, kind, version, note, made_by, person_id, changes, cost_cents) values (v_name, 'team', v_new, p_note, p_made_by, p_actor, left(coalesce(p_changes, ''), 1000), greatest(coalesce(p_cost, 0), 0));
  if p_note is not null then
    update firm_tools set read_state = 'done', learned_from = 'team', read_at = now()
    where lower(name) = lower(v_name) and status = 'active' and read_state = 'needs_you' and read_note in ('blocked', 'no_help_pages');
  else
    update firm_tools set learned_from = 'help', read_state = case when learned is not null then 'done' else 'needs_you' end
    where lower(name) = lower(v_name) and status = 'active' and learned_from = 'team';
  end if;
  perform dela_tool_history(v_name, null, case when p_note is null then 'note_removed' when p_made_by = 'team' then 'note_edited' else 'note_written' end, p_actor, jsonb_build_object('version', v_new, 'changes', left(coalesce(p_changes, ''), 300)));
  perform dela_audit(case when p_actor is null then 'worker' else 'staff' end, p_actor, case when p_note is null then 'tool_note_removed' when p_made_by = 'team' then 'tool_note_edited' else 'tool_note_written' end,
    'tool_note', lower(v_name), jsonb_build_object('name', v_name, 'version', v_new));
  return jsonb_build_object('ok', true, 'version', v_new, 'name', v_name);
end $$;
revoke all on function dela_admin_tool_note_save(uuid, text, jsonb, text, text, int, int) from public, anon, authenticated;

-- The Team materials card: each product with materials, a note or a help site that blocks readers, and every
-- product name the Team may pick
create or replace function dela_admin_tool_materials(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_iv interval := make_interval(months => greatest(dela_int_setting('tools.review_months', 6), 1));
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'tool_reading'),
    'limits', jsonb_build_object('max_mb', dela_int_setting('tools.material_max_mb', 25), 'per_tool', dela_int_setting('tools.materials_per_tool', 20),
      'video_minutes', dela_int_setting('tools.material_video_minutes', 90), 'review_months', dela_int_setting('tools.review_months', 6)),
    'names', coalesce((select jsonb_agg(n order by lower(n)) from (select distinct on (lower(name)) name n from tool_help_sources where state <> 'rejected' order by lower(name), state) x), '[]'),
    'products', coalesce((select jsonb_agg(jsonb_build_object('name', p.name,
      'blocked', exists (select 1 from tool_help_sources s where lower(s.name) = lower(p.name) and s.last_result = 'blocked'),
      'firms', (select count(distinct t.org_id) from firm_tools t where lower(t.name) = lower(p.name) and t.status = 'active'),
      'firms_team', (select count(distinct t.org_id) from firm_tools t where lower(t.name) = lower(p.name) and t.status = 'active' and t.learned_from = 'team'),
      'materials', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'title', m.title, 'ext', m.ext, 'url', m.url, 'status', m.status, 'reason', m.refuse_reason,
          'size_bytes', m.size_bytes, 'minutes', m.minutes, 'cut', m.cut, 'text_from', m.text_from, 'link_state', m.link_state, 'scan', m.scan, 'created_at', m.created_at,
          'by', coalesce((select display_name from people where id = m.added_by), ''),
          'transcript', (select c.title from tool_team_materials c where c.parent_id = m.id and c.status = 'ready' order by c.created_at desc limit 1))
        order by m.created_at) from tool_team_materials m where lower(m.name) = lower(p.name) and m.parent_id is null and m.status <> 'removed'), '[]'),
      'note', (select jsonb_build_object('version', n.version, 'note', n.note, 'made_by', n.made_by, 'at', n.created_at, 'changes', n.changes,
          'by', coalesce((select display_name from people where id = n.person_id), '')) from tool_notes n where lower(n.name) = lower(p.name) and n.kind = 'team' order by n.version desc limit 1),
      'old', coalesce((select max(x) from (select max(m.created_at) x from tool_team_materials m where lower(m.name) = lower(p.name) and m.status = 'ready'
          union all select max(n.created_at) from tool_notes n where lower(n.name) = lower(p.name) and n.kind = 'team') y) < now() - v_iv, false),
      'history', coalesce((select jsonb_agg(jsonb_build_object('at', h.at, 'action', h.action, 'by', coalesce((select display_name from people where id = h.person_id), ''), 'detail', h.detail) order by h.at desc)
        from (select * from tool_team_history h where lower(h.name) = lower(p.name) order by h.at desc limit 15) h), '[]'))
      order by lower(p.name))
      from (select distinct on (lower(n)) n name from (
        select name n from tool_team_materials where status <> 'removed' union all select name from tool_notes union all select name from tool_help_sources where last_result = 'blocked') a order by lower(n), n) p), '[]'));
end $$;
revoke all on function dela_admin_tool_materials(uuid) from public, anon, authenticated;

-- Replaces 0181: the help addresses, now with when DELA last tried each one, whether it blocks readers, when it was
-- last reviewed and whether the Team has materials for the product. Every field 0181 returned is kept.
create or replace function dela_admin_tool_help(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'tool_reading'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'help_url', s.help_url, 'state', s.state, 'proposed_by', s.proposed_by, 'created_at', s.created_at,
      'decided_at', s.decided_at, 'decided_by', coalesce((select display_name from people where id = s.decided_by), ''),
      'firms', (select count(distinct t.org_id) from firm_tools t where lower(t.name) = lower(s.name) and t.status = 'active'),
      'last_tried_at', s.last_tried_at, 'last_result', s.last_result, 'blocked_at', s.blocked_at, 'reviewed_at', s.reviewed_at,
      'materials', (select count(*) from tool_team_materials m where lower(m.name) = lower(s.name) and m.parent_id is null and m.status = 'ready'),
      'review', (select jsonb_build_object('state', r.state, 'at', r.created_at, 'changes', r.changes) from tool_reviews r where lower(r.name) = lower(s.name) and r.state <> 'materials_old' order by r.created_at desc limit 1))
      order by case s.state when 'proposed' then 0 when 'confirmed' then 1 else 2 end, lower(s.name), s.created_at) from tool_help_sources s), '[]'),
    'reads_7d', (select count(*) from firm_tool_reads where created_at > now() - interval '7 days'),
    'needs_you', (select count(*) from firm_tools where status = 'active' and read_state = 'needs_you'),
    'review_months', dela_int_setting('tools.review_months', 6));
end $$;

-- ---------- C. The review every 6 months ----------
create table if not exists tool_review_runs (
  id uuid primary key default gen_random_uuid(),
  run_key text not null unique check (length(run_key) between 1 and 160),
  kind text not null check (kind in ('scheduled', 'now')),
  by_person uuid references people(id),
  names jsonb not null default '[]',
  cost_cents int not null default 0 check (cost_cents >= 0),
  summary jsonb not null default '{}',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notified_at timestamptz
);
alter table tool_review_runs enable row level security;
revoke all on tool_review_runs from anon, authenticated;

-- One line per product per run: what the review did (append-only)
create table if not exists tool_reviews (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references tool_review_runs(id),
  name text not null,
  help_url text not null default '',
  state text not null check (state in ('updated', 'unchanged', 'blocked', 'not_readable', 'failed', 'skipped_cap', 'materials_old')),
  changes text not null default '',
  pages int not null default 0 check (pages >= 0),
  cost_cents int not null default 0 check (cost_cents >= 0),
  created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists tool_reviews_once on tool_reviews (run_id, lower(name), (state = 'materials_old'));
alter table tool_reviews enable row level security;
revoke all on tool_reviews from anon, authenticated;
drop trigger if exists tool_reviews_append_only on tool_reviews;
create trigger tool_reviews_append_only before update or delete on tool_reviews for each row execute function dela_no_change();

-- What a run costs, in whole cents rounded up, from the price list DELA already keeps (ai.price_cents_per_mtok)
create or replace function dela_ai_cents(p_model text, p_in int, p_out int) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select ceil((greatest(coalesce(p_in, 0), 0) * coalesce((pr.p->>'in')::numeric, (dp.p->>'in')::numeric, 0)
    + greatest(coalesce(p_out, 0), 0) * coalesce((pr.p->>'out')::numeric, (dp.p->>'out')::numeric, 0)) / 1000000.0)::int
  from (select dela_setting('ai.price_cents_per_mtok') -> coalesce(p_model, '') as p) pr, (select dela_setting('ai.price_cents_per_mtok') -> 'default' as p) dp
$$;
revoke all on function dela_ai_cents(text, int, int) from public, anon, authenticated;

-- The help sources due for a review: confirmed, used by a firm the switch reaches or with the Team's materials, and
-- not reviewed (or read) within the interval
create or replace function dela_tool_review_due() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'help_url', s.help_url) order by lower(s.name)), '[]')
  from tool_help_sources s
  where s.state = 'confirmed'
    and (exists (select 1 from firm_tools t where lower(t.name) = lower(s.name) and t.status = 'active' and t.added_by is not null and dela_tool_reading_on(t.added_by))
      or exists (select 1 from tool_team_materials m where lower(m.name) = lower(s.name) and m.status = 'ready'))
    and coalesce(s.reviewed_at, (select max(t.read_at) from firm_tools t where lower(t.name) = lower(s.name) and t.learned_from = 'help' and t.read_state = 'done'), s.decided_at, s.created_at)
      < now() - make_interval(months => greatest(dela_int_setting('tools.review_months', 6), 1))
$$;
revoke all on function dela_tool_review_due() from public, anon, authenticated;

-- Products whose Team materials and note are older than the interval, not reminded within it
create or replace function dela_tool_materials_old() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  with iv as (select make_interval(months => greatest(dela_int_setting('tools.review_months', 6), 1)) v),
  p as (select lower(name) k, min(name) name, max(created_at) at from (select name, created_at from tool_team_materials where status = 'ready' and parent_id is null
          union all select name, created_at from tool_notes where kind = 'team') x group by lower(name))
  select coalesce(jsonb_agg(p.name order by p.k), '[]') from p, iv
  where p.at < now() - iv.v and dela_tool_team_note(p.name) is not null
    and not exists (select 1 from tool_reviews r where lower(r.name) = p.k and r.state = 'materials_old' and r.created_at > now() - iv.v)
$$;
revoke all on function dela_tool_materials_old() from public, anon, authenticated;

-- A review run. The scheduled one (once a day, only when something is due) or "Review now" on one confirmed source.
-- The same key twice is one run. The Team's materials that are old get their reminder line at once.
create or replace function dela_tool_review_start(p_key text, p_by uuid, p_source uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r tool_review_runs; v_due jsonb; v_old jsonb := '[]'; s tool_help_sources; v_id uuid; x text;
begin
  if coalesce(btrim(p_key), '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into r from tool_review_runs where run_key = left(p_key, 160);
  if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'run_id', r.id, 'names', r.names); end if;
  if p_source is not null then
    perform dela_require_staff(p_by, array['support']);
    select * into s from tool_help_sources where id = p_source;
    if s.id is null or s.state <> 'confirmed' then return jsonb_build_object('ok', false, 'reason', 'confirm_it_first'); end if;
    v_due := jsonb_build_array(jsonb_build_object('name', s.name, 'help_url', s.help_url));
  else
    if coalesce((select state from feature_switches where key = 'tool_reading'), 'off') = 'off' then return jsonb_build_object('ok', true, 'nothing', true, 'reason', 'reading_off'); end if;
    v_due := dela_tool_review_due();
    v_old := dela_tool_materials_old();
    if jsonb_array_length(v_due) = 0 and jsonb_array_length(v_old) = 0 then return jsonb_build_object('ok', true, 'nothing', true); end if;
  end if;
  insert into tool_review_runs (run_key, kind, by_person, names) values (left(p_key, 160), case when p_source is null then 'scheduled' else 'now' end, p_by, v_due)
  on conflict (run_key) do nothing returning id into v_id;
  if v_id is null then select id into v_id from tool_review_runs where run_key = left(p_key, 160); return jsonb_build_object('ok', true, 'duplicate', true, 'run_id', v_id, 'names', v_due); end if;
  for x in select jsonb_array_elements_text(v_old) loop
    insert into tool_reviews (run_id, name, state, changes) values (v_id, x, 'materials_old',
      'The Lawfecta Team''s materials for ' || x || ' are older than ' || dela_int_setting('tools.review_months', 6) || ' months. Check they are still current.') on conflict do nothing;
  end loop;
  if p_source is not null then perform dela_audit('staff', p_by, 'tool_review_now', 'tool_help', p_source::text, jsonb_build_object('name', s.name)); end if;
  if jsonb_array_length(v_due) = 0 then perform dela_tool_review_finish(v_id); end if;
  return jsonb_build_object('ok', true, 'run_id', v_id, 'names', v_due);
end $$;

-- What the job for one product needs, checked when it runs: the run, the source still confirmed, not reviewed yet in
-- this run, what DELA knew before (the last shared note, else the newest note a firm read from that address), the
-- run's cost so far and the cap
create or replace function dela_tool_review_job(p_run uuid, p_name text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r tool_review_runs; s tool_help_sources; v_prev jsonb;
begin
  select * into r from tool_review_runs where id = p_run;
  if r.id is null or not exists (select 1 from jsonb_array_elements(r.names) x where lower(x->>'name') = lower(p_name)) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if exists (select 1 from tool_reviews v where v.run_id = p_run and lower(v.name) = lower(p_name) and v.state <> 'materials_old') then return jsonb_build_object('ok', false, 'reason', 'done_already'); end if;
  select * into s from tool_help_sources where lower(name) = lower(p_name) and state = 'confirmed';
  if s.id is null then return jsonb_build_object('ok', false, 'reason', 'not_confirmed'); end if;
  select n.note into v_prev from tool_notes n where lower(n.name) = lower(s.name) and n.kind = 'review' order by n.version desc limit 1;
  if v_prev is null then
    select t.learned into v_prev from firm_tools t where lower(t.name) = lower(s.name) and t.learned is not null and t.learned_from = 'help'
      and (t.help_url = '' or rtrim(t.help_url, '/') = rtrim(s.help_url, '/')) order by t.read_at desc nulls last limit 1;
  end if;
  return jsonb_build_object('ok', true, 'run_id', r.id, 'kind', r.kind, 'name', s.name, 'help_url', s.help_url, 'blocked', s.last_result = 'blocked', 'previous', v_prev,
    'cost_cents', r.cost_cents, 'cap_cents', dela_int_setting('tools.review_cost_cap_cents', 300), 'pages', dela_int_setting('tools.review_pages_per_source', 8),
    'pages_per_tool', dela_int_setting('tools.pages_per_tool', 5));
end $$;
revoke all on function dela_tool_review_job(uuid, text) from public, anon, authenticated;

-- What the review of one product found (once per run). "updated": a new version of the shared note, given to every
-- firm that reads that tool from the confirmed address, and to firms whose tool had no note because the site blocked
-- readers or had no help pages. "skipped_cap" leaves the product due for the next day.
create or replace function dela_tool_review_record(p_run uuid, p_name text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r tool_review_runs; s tool_help_sources; v_state text := coalesce(p->>'state', ''); v_id uuid; v_cost int := greatest(coalesce((p->>'cost_cents')::int, 0), 0); v_ver int; v_firms int := 0; v_left int;
begin
  if v_state not in ('updated', 'unchanged', 'blocked', 'not_readable', 'failed', 'skipped_cap') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if v_state = 'updated' and coalesce(jsonb_typeof(p->'note'), '') <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into r from tool_review_runs where id = p_run for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into s from tool_help_sources where lower(name) = lower(p_name) and state = 'confirmed';
  insert into tool_reviews (run_id, name, help_url, state, changes, pages, cost_cents)
  values (p_run, coalesce(s.name, p_name), coalesce(s.help_url, ''), v_state, left(coalesce(p->>'changes', ''), 2000), least(greatest(coalesce((p->>'pages')::int, 0), 0), 100), v_cost)
  on conflict do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  update tool_review_runs set cost_cents = cost_cents + v_cost where id = p_run;
  if s.id is not null then
    if v_state in ('updated', 'unchanged', 'blocked', 'not_readable') then update tool_help_sources set reviewed_at = now() where id = s.id; end if;
    if v_state in ('updated', 'unchanged') then perform dela_tool_help_tried(s.name, s.help_url, 'ok');
    elsif v_state = 'blocked' and coalesce((p->>'tried')::boolean, true) then perform dela_tool_help_tried(s.name, s.help_url, 'blocked');
    elsif v_state = 'not_readable' then perform dela_tool_help_tried(s.name, s.help_url, 'failed'); end if;
  end if;
  if v_state = 'updated' and s.id is not null then
    select coalesce(max(version), 0) + 1 into v_ver from tool_notes where lower(name) = lower(s.name) and kind = 'review';
    insert into tool_notes (name, kind, version, note, made_by, changes, cost_cents) values (s.name, 'review', v_ver, p->'note', 'dela', left(coalesce(p->>'changes', ''), 1000), v_cost);
    update firm_tools set learned = p->'note', learned_from = 'help', read_state = 'done', read_note = '', read_at = now()
    where lower(name) = lower(s.name) and status = 'active' and (help_url = '' or rtrim(help_url, '/') = rtrim(s.help_url, '/'))
      and ((read_state = 'done' and learned_from = 'help') or (read_state = 'needs_you' and read_note in ('blocked', 'no_help_pages')) or learned_from = 'team');
    get diagnostics v_firms = row_count;
    perform dela_tool_history(s.name, null, 'review_updated', null, jsonb_build_object('version', v_ver, 'firms', v_firms, 'changes', left(coalesce(p->>'changes', ''), 300)));
    perform dela_audit('worker', null, 'tool_review_updated', 'tool_help', s.id::text, jsonb_build_object('name', s.name, 'firms', v_firms));
  end if;
  select jsonb_array_length(r.names) - (select count(*) from tool_reviews v where v.run_id = p_run and v.state <> 'materials_old') into v_left;
  if v_left <= 0 then perform dela_tool_review_finish(p_run); end if;
  return jsonb_build_object('ok', true, 'state', v_state, 'firms', v_firms);
end $$;
revoke all on function dela_tool_review_record(uuid, text, jsonb) from public, anon, authenticated;

-- The end of a run (once): one notice to the Team (the owner and support) listing what was updated and what needs a
-- look, with a link to the Tech catalog page. Nothing to say, no notice.
create or replace function dela_tool_review_finish(p_run uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r tool_review_runs; v_upd text; v_look text; n_upd int; n_look int; o uuid; v_body text;
begin
  select * into r from tool_review_runs where id = p_run for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.notified_at is not null then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  select count(*), string_agg('- ' || name || ': ' || coalesce(nullif(replace(changes, chr(10), '; '), ''), 'updated'), chr(10) order by lower(name)) into n_upd, v_upd
  from tool_reviews where run_id = p_run and state = 'updated';
  select count(*), string_agg('- ' || case state
      when 'blocked' then name || '''s help site blocks readers: check the Team materials are still current.'
      when 'not_readable' then 'DELA could not read ' || name || '''s help site this time.'
      when 'failed' then 'DELA could not finish the review of ' || name || '.'
      when 'skipped_cap' then name || ' waits for the next day (the cost cap for one run was reached).'
      else changes end, chr(10) order by lower(name)) into n_look, v_look
  from tool_reviews where run_id = p_run and state in ('blocked', 'not_readable', 'failed', 'skipped_cap', 'materials_old');
  update tool_review_runs set finished_at = now(), notified_at = now(),
    summary = jsonb_build_object('updated', n_upd, 'look', n_look, 'unchanged', (select count(*) from tool_reviews where run_id = p_run and state = 'unchanged'))
  where id = p_run;
  if n_upd + n_look = 0 then return jsonb_build_object('ok', true, 'updated', 0, 'look', 0); end if;
  v_body := case when n_upd > 0 then 'Updated (every firm using the tool now has the new note):' || chr(10) || v_upd else 'Nothing was updated.' end ||
    case when n_look > 0 then chr(10) || chr(10) || 'Needs a look:' || chr(10) || v_look else '' end || chr(10) || chr(10) || 'Open the admin area, Tech catalog.';
  for o in select distinct person_id from staff_roles where revoked_at is null and role in ('owner', 'support') loop
    perform dela_notify(jsonb_build_object('person_id', o, 'kind', 'tool_review', 'in_app', true, 'email', false,
      'title', left('DELA reviewed what it knows about tools: ' || n_upd || ' updated, ' || n_look || case when n_look = 1 then ' needs a look' else ' need a look' end, 200),
      'body', left(v_body, 2000), 'link', '/dela-admin?tab=catalog', 'dedupe_key', 'toolreview:' || p_run || ':' || o));
  end loop;
  return jsonb_build_object('ok', true, 'updated', n_upd, 'look', n_look);
end $$;
revoke all on function dela_tool_review_finish(uuid) from public, anon, authenticated;
revoke all on function dela_tool_review_start(text, uuid, uuid) from public, anon, authenticated;
revoke all on function dela_admin_tool_help(uuid) from public, anon, authenticated;

-- The daily summary's line: the scheduled review that finished in the last day, if any
create or replace function dela_tool_review_line() returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select ' Tool review: ' || coalesce((summary->>'updated')::int, 0) || ' updated, ' || coalesce((summary->>'look')::int, 0) ||
      case when coalesce((summary->>'look')::int, 0) = 1 then ' needs a look' else ' need a look' end || ' (admin area, Tech catalog).'
    from tool_review_runs where kind = 'scheduled' and finished_at > now() - interval '1 day' and coalesce((summary->>'updated')::int, 0) + coalesce((summary->>'look')::int, 0) > 0
    order by finished_at desc limit 1), '')
$$;
revoke all on function dela_tool_review_line() from public, anon, authenticated;

-- The review joins the daily jobs, and its line the daily summary
do $mig$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('dela_maybe_queue_daily'::regproc);
  if position('tool_review' in v_def) = 0 then
    v_new := replace(v_def, $r$perform dela_job_enqueue('bench_daily', '{}', now(), 'bench_daily:' || local::date);$r$,
      $r$perform dela_job_enqueue('bench_daily', '{}', now(), 'bench_daily:' || local::date);
    perform dela_job_enqueue('tool_review', '{}', now(), 'tool_review:' || local::date);$r$);
    if v_new = v_def then raise exception 'dela_maybe_queue_daily: bench_daily line not found'; end if;
    execute v_new;
  end if;
  v_def := pg_get_functiondef('dela_daily_summary'::regproc);
  if position('dela_tool_review_line' in v_def) = 0 then
    v_new := replace(v_def, $r$if dela_paused('all') then body := body || ' DELA is paused.'; end if;$r$,
      $r$body := body || dela_tool_review_line();
  if dela_paused('all') then body := body || ' DELA is paused.'; end if;$r$);
    if v_new = v_def then raise exception 'dela_daily_summary: paused line not found'; end if;
    execute v_new;
  end if;
end $mig$;
