-- Step 148 (docs/briefs/step-148-community-programs.md, Release 3b of docs/briefs/community-hub-plan.md):
-- My Programs and program tools. The website sells a program as a digital product, Heights Platform holds the course,
-- and Dela AI shows the member their programs and the tools that come with them.
-- Everything sits behind the new switch community_programs AND the switch community_hub of step 144. With either one
-- off, nothing here is reachable and the site looks as it did.
-- Additive: one switch, five settings, six tables and functions. Nothing is removed or renamed.
-- Two integrations are built and OFF, each a setting: programs.purchase_webhook (the website's "One-Time Purchase"
-- webhook) and programs.heights_sync (enroll and unenroll on Heights Platform). Enrolling a member by hand works
-- without them.

insert into feature_switches (key, label, gate) values ('community_programs', 'My Programs and program tools: "Learning" in Community, a program page, tools opened inside Dela AI, "My tools" on the Work page, the admin page Programs (step 148)',
  'Stacey''s agent check of step 148, then her word. Shows only where community_hub is on too.')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('programs.purchase_webhook', 'false'::jsonb, 'Enroll a member in a program when the website reports that they bought its digital product', 'Community', '', 'R', 'Claude 2026-12-24 (step 148)',
    'Off until one test purchase has shown the webhook''s field names. Needs the secret PROGRAMS_WEBHOOK_SECRET in Supabase. With it off, the Lawfecta Team adds buyers by hand on the admin page Programs.'),
  ('programs.heights_sync', 'false'::jsonb, 'Send program enrollments and removals to Heights Platform', 'Community', '', 'R', 'Claude 2026-12-24 (step 148)',
    'Off until one real Heights call has shown its field names and the connection is written. With it off, each enrollment reads "Heights: not sent".'),
  ('programs.webhook_fields', '{"purchase_id": ["order_id", "invoice_id", "transaction_id", "purchase_id", "id"], "product_id": ["product_id", "digital_product_id", "item_id"], "member_id": ["user_id", "member_id", "buyer_id"], "event": ["event", "type", "status", "action"], "refund_values": ["refund", "refunded", "cancelled", "canceled", "chargeback"]}'::jsonb,
    'The field names Dela AI reads in the website''s One-Time Purchase webhook', 'Community', '', 'O', 'Claude 2026-12-24 (step 148)',
    'Not proven. One test purchase shows the real names; correct this list then. For each kind the first name found in the webhook is used.'),
  ('programs.tool_load_seconds', '15'::jsonb, 'Seconds Dela AI waits for a program tool to show before it offers "Open in a new tab"', 'Community', 'seconds', 'R', 'Claude 2026-12-24 (step 148)', 'Between 3 and 120.'),
  ('programs.heights_tries', '5'::jsonb, 'Times Dela AI tries to send one enrollment to Heights Platform before it stops and shows the problem', 'Community', 'tries', 'R', 'Claude 2026-12-24 (step 148)', 'Between 1 and 10.')
on conflict (key) do nothing;

-- A program. bd_product_id: the website digital product that sells it. heights_course_id: its course or bundle on
-- Heights Platform. course_url: the link "Go to course" opens. refund_rule: what a refund does to access.
create table if not exists programs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 80),
  summary text not null default '' check (length(summary) <= 300),
  audience text not null default 'freelancer' check (audience in ('attorney', 'freelancer', 'both')),
  bd_product_id text not null default '' check (bd_product_id ~ '^[A-Za-z0-9_-]{0,40}$'),
  heights_course_id text not null default '' check (length(heights_course_id) <= 80),
  heights_kind text not null default 'course' check (heights_kind in ('course', 'bundle')),
  course_url text not null default '' check (course_url = '' or (course_url ~ '^https://[^[:space:]<>"\\]+$' and length(course_url) <= 300)),
  refund_rule text not null default 'keep' check (refund_rule in ('keep', 'remove')),
  published boolean not null default false,
  created_by uuid references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table programs enable row level security;
create unique index if not exists programs_product on programs (bd_product_id) where bd_product_id <> '';
create unique index if not exists programs_name on programs (lower(btrim(name)));

-- The headings the Lawfecta Team groups a program's tools under
create table if not exists program_tool_groups (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id),
  name text not null check (length(btrim(name)) between 2 and 60),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table program_tool_groups enable row level security;
create index if not exists program_tool_groups_program on program_tool_groups (program_id, sort);

-- A tool: a web page on the Lawfecta website, kept as its path only, so it can never point at another site
create table if not exists program_tools (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id),
  group_id uuid references program_tool_groups(id),
  title text not null check (length(btrim(title)) between 2 and 80),
  line text not null default '' check (length(line) <= 200),
  path text not null check (left(path, 1) = '/' and length(path) between 2 and 300),
  sort int not null default 0,
  hidden boolean not null default false,
  created_by uuid references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table program_tools enable row level security;
create index if not exists program_tools_program on program_tools (program_id, sort);

-- What the website's webhook reported. One row for each purchase id and kind (purchase, refund), so the same report
-- twice changes nothing. state: enrolled, look (the Team must look: unknown product or member), refund_kept,
-- refund_removed, handled (the Team dealt with it by hand). payload: the report's fields, shortened, for the Team.
create table if not exists program_purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_id text not null check (length(purchase_id) between 1 and 120),
  event text not null check (event in ('purchase', 'refund')),
  product_id text not null default '',
  bd_member_id bigint,
  program_id uuid references programs(id),
  person_id uuid references people(id),
  state text not null default 'new' check (state in ('new', 'enrolled', 'look', 'refund_kept', 'refund_removed', 'handled')),
  reason text not null default '',
  payload jsonb not null default '{}',
  handled_by uuid references people(id),
  handled_at timestamptz,
  handled_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (purchase_id, event)
);
alter table program_purchases enable row level security;
create index if not exists program_purchases_look on program_purchases (created_at desc) where state = 'look';
create index if not exists program_purchases_member on program_purchases (bd_member_id) where state = 'look';

-- Who is in a program now. One row for each member and program; the history is in program_enrollment_events.
-- heights_want: what Heights Platform should be told (enroll, unenroll, or nothing when the program has no course).
-- heights_state: not_sent, sent, problem (with heights_reason).
create table if not exists program_enrollments (
  program_id uuid not null references programs(id),
  person_id uuid not null references people(id),
  active boolean not null,
  source text not null check (source in ('hand', 'purchase', 'refund')),
  since timestamptz not null default now(),
  heights_want text not null default '' check (heights_want in ('', 'enroll', 'unenroll')),
  heights_state text not null default 'not_sent' check (heights_state in ('not_sent', 'sent', 'problem')),
  heights_reason text not null default '',
  heights_tries int not null default 0,
  heights_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (program_id, person_id)
);
alter table program_enrollments enable row level security;
create index if not exists program_enrollments_person on program_enrollments (person_id) where active;

-- The enrollment history. Append-only: a removal is a new record, nothing is changed or deleted.
create table if not exists program_enrollment_events (
  id bigserial primary key,
  program_id uuid not null references programs(id),
  person_id uuid not null references people(id),
  action text not null check (action in ('enroll', 'remove')),
  source text not null check (source in ('hand', 'purchase', 'refund')),
  note text not null default '' check (length(note) <= 500),
  actor uuid references people(id),
  purchase uuid references program_purchases(id),
  created_at timestamptz not null default now()
);
alter table program_enrollment_events enable row level security;
create index if not exists program_enrollment_events_program on program_enrollment_events (program_id, created_at desc);
create or replace function dela_program_events_append_only() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  raise exception 'program_enrollment_events is append-only';
end $$;
revoke all on function dela_program_events_append_only() from public, anon, authenticated;
drop trigger if exists program_enrollment_events_append_only on program_enrollment_events;
create trigger program_enrollment_events_append_only before update or delete on program_enrollment_events for each row execute function dela_program_events_append_only();

-- ---------- Small helpers ----------

-- Open to this member: both switches
create or replace function dela_programs_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_hub_on(p_person) and dela_switch_on('community_programs', p_person)
$$;

create or replace function dela_program_flag(p_key text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select value = 'true'::jsonb from settings where key = p_key), false)
$$;

-- The website's own host, from the setting site.url. Empty unless that address starts with https.
create or replace function dela_program_site_host() returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select case when s ~* '^https://[a-z0-9.-]+(:[0-9]+)?(/.*)?$' then lower(substring(s from '^https://([^/]+)')) else '' end
  from (select btrim(dela_setting_text('site.url', '')) s) x
$$;

-- What the Team typed for a tool's page, as a path on the website, or null when it is not one. A full address is
-- taken only when it starts with https and its host is the website's own (with or without "www."). Everything else
-- (another site, http, javascript:, data:, an address without a scheme, a path that starts with two slashes) is null.
create or replace function dela_program_path(p_input text) returns text language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v text := btrim(coalesce(p_input, '')); v_host text := dela_program_site_host(); v_in text;
begin
  if v = '' or v_host = '' then return null; end if;
  if v ~* '^https://' then
    v_in := lower(substring(v from '^[Hh][Tt][Tt][Pp][Ss]://([^/?#]*)'));
    if v_in is null or v_in = '' or position('@' in v_in) > 0 then return null; end if;
    if regexp_replace(v_in, '^www[.]', '') <> regexp_replace(v_host, '^www[.]', '') then return null; end if;
    v := substring(v from '^[Hh][Tt][Tt][Pp][Ss]://[^/?#]*(.*)$');
    if left(v, 1) <> '/' then v := '/' || v; end if;
  end if;
  if left(v, 1) <> '/' or length(v) < 2 or length(v) > 300 then return null; end if;
  if substr(v, 2, 1) in ('/', E'\\') then return null; end if;
  if v ~ '[[:space:][:cntrl:]<>"`\\]' then return null; end if;
  return v;
end $$;

-- The address a tool opens: the website's address and the tool's path. Null when the site address is not https.
create or replace function dela_program_tool_url(p_path text) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select case when dela_program_site_host() <> '' and dela_program_path(p_path) is not null then 'https://' || dela_program_site_host() || dela_program_path(p_path) end
$$;

-- This member is in this program now, in this workspace: both switches on, the program published, for their side,
-- and an enrollment that is active. The one rule every member function uses.
create or replace function dela_program_mine(p_person uuid, p_side text, p_program uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_programs_on(p_person) and exists (select 1 from programs g join program_enrollments e on e.program_id = g.id
    where g.id = p_program and g.published and g.audience in ('both', p_side) and e.person_id = p_person and e.active)
$$;

-- ---------- Enrollment ----------

-- Puts a member in a program or takes them out. The one place that changes an enrollment: it writes the history
-- record, keeps the current state, queues the Heights call when that setting is on, and tells the member.
-- Doing it twice changes nothing the second time.
create or replace function dela_program_enroll_set(p_program uuid, p_person uuid, p_active boolean, p_source text, p_note text, p_actor uuid, p_purchase uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare g programs; e program_enrollments; v_event bigint; v_want text; v_side text;
begin
  perform pg_advisory_xact_lock(hashtext('program_enrollment:' || p_program::text || ':' || p_person::text));
  select * into g from programs where id = p_program;
  if g.id is null or not exists (select 1 from people where id = p_person) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from program_enrollments where program_id = p_program and person_id = p_person;
  if coalesce(e.active, false) = p_active then return jsonb_build_object('ok', true, 'unchanged', true); end if;
  insert into program_enrollment_events (program_id, person_id, action, source, note, actor, purchase)
    values (p_program, p_person, case when p_active then 'enroll' else 'remove' end, p_source, left(btrim(coalesce(p_note, '')), 500), p_actor, p_purchase) returning id into v_event;
  v_want := case when g.heights_course_id = '' then '' when p_active then 'enroll' else 'unenroll' end;
  insert into program_enrollments (program_id, person_id, active, source, since, heights_want, heights_state, heights_reason, heights_tries, heights_at, updated_at)
    values (p_program, p_person, p_active, p_source, now(), v_want, 'not_sent', '', 0, null, now())
  on conflict (program_id, person_id) do update set active = excluded.active, source = excluded.source, since = excluded.since,
    heights_want = excluded.heights_want, heights_state = 'not_sent', heights_reason = '', heights_tries = 0, heights_at = null, updated_at = now();
  if v_want <> '' and dela_program_flag('programs.heights_sync') then
    perform dela_job_enqueue('heights_sync', jsonb_build_object('program_id', p_program, 'person_id', p_person), now(), 'heights:' || v_event, p_person);
  end if;
  perform dela_audit(case when p_actor is null then 'system' else 'staff' end, p_actor, case when p_active then 'program_enrolled' else 'program_enrollment_removed' end, 'program', p_program::text,
    jsonb_strip_nulls(jsonb_build_object('person', p_person, 'source', p_source, 'note', nullif(left(btrim(coalesce(p_note, '')), 500), ''), 'purchase', p_purchase)));
  if p_active and g.published and dela_programs_on(p_person) then
    select s.side into v_side from side_profiles s where s.person_id = p_person and (g.audience = 'both' or s.side = g.audience) order by (s.side = 'freelancer') desc limit 1;
    if v_side is not null then
      perform dela_notify(jsonb_build_object('person_id', p_person, 'side', v_side, 'kind', 'message', 'title', 'You are in ' || left(g.name, 100),
        'body', 'Your program is in Community, under "Learning". Its course and tools are there.', 'link', '/dela?tab=community&program=' || g.id, 'dedupe_key', 'program:' || g.id || ':' || p_person || ':' || v_event));
    end if;
  end if;
  return jsonb_build_object('ok', true, 'event', v_event);
end $$;

-- ---------- What a member sees ----------

-- "My Programs": the programs this member is in, for the workspace they are in
create or replace function dela_my_programs(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  if not dela_programs_on(p_person) then return jsonb_build_object('ok', true, 'on', false, 'programs', '[]'::jsonb); end if;
  return jsonb_build_object('ok', true, 'on', true, 'programs', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'summary', g.summary, 'course', g.course_url <> '', 'since', e.since,
      'tools', (select count(*) from program_tools t where t.program_id = g.id and not t.hidden and dela_program_path(t.path) is not null)) order by lower(g.name), g.id), '[]')
    from programs g join program_enrollments e on e.program_id = g.id and e.person_id = p_person and e.active
    where g.published and g.audience in ('both', p_side)));
end $$;

-- One program: what it is, the course link and its tools under their headings. A tool's address is never in this
-- answer: it is given one tool at a time by dela_my_program_tool. A member who is not in the program gets the same
-- "not found" whether the program exists or not.
create or replace function dela_my_program(p_person uuid, p_side text, p_program uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare g programs; e program_enrollments;
begin
  if not dela_program_mine(p_person, p_side, p_program) then return jsonb_build_object('ok', false, 'reason', case when dela_programs_on(p_person) then 'not_found' else 'not_open' end); end if;
  select * into g from programs where id = p_program;
  select * into e from program_enrollments where program_id = p_program and person_id = p_person;
  return jsonb_build_object('ok', true, 'program', jsonb_build_object('id', g.id, 'name', g.name, 'summary', g.summary, 'course_url', g.course_url, 'since', e.since),
    'groups', (select coalesce(jsonb_agg(x.j order by x.s, x.n, x.i), '[]') from (
      select coalesce(gr.sort, 2147483647) s, lower(coalesce(gr.name, '')) n, coalesce(gr.id::text, '') i,
        jsonb_build_object('id', gr.id, 'name', coalesce(gr.name, ''), 'tools', jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'line', t.line) order by t.sort, lower(t.title), t.id)) j
      from program_tools t left join program_tool_groups gr on gr.id = t.group_id
      where t.program_id = g.id and not t.hidden and dela_program_path(t.path) is not null group by gr.id, gr.sort, gr.name) x));
end $$;

-- One tool's address, only for a member who is in its program (the first lock). The page itself keeps the website's
-- own protection (the second lock).
create or replace function dela_my_program_tool(p_person uuid, p_side text, p_tool uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare t program_tools; g programs; v_url text;
begin
  if not dela_programs_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  select * into t from program_tools where id = p_tool;
  if t.id is null or t.hidden or not dela_program_mine(p_person, p_side, t.program_id) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_url := dela_program_tool_url(t.path);
  if v_url is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into g from programs where id = t.program_id;
  return jsonb_build_object('ok', true, 'tool', jsonb_build_object('id', t.id, 'title', t.title, 'line', t.line, 'program_id', g.id, 'program', g.name), 'url', v_url,
    'wait_seconds', least(greatest(dela_int_setting('programs.tool_load_seconds', 15), 3), 120));
end $$;

-- "My tools": the tools of every program this member is in, for the side panel on the Work page. Only the member's
-- own: there is no way to ask for another member's list.
create or replace function dela_my_tools(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  if not dela_programs_on(p_person) then return jsonb_build_object('ok', true, 'on', false, 'programs', '[]'::jsonb); end if;
  return jsonb_build_object('ok', true, 'on', true, 'programs', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name,
      'tools', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title) order by coalesce(gr.sort, 2147483647), t.sort, lower(t.title), t.id), '[]')
        from program_tools t left join program_tool_groups gr on gr.id = t.group_id where t.program_id = g.id and not t.hidden and dela_program_path(t.path) is not null)) order by lower(g.name), g.id), '[]')
    from programs g join program_enrollments e on e.program_id = g.id and e.person_id = p_person and e.active
    where g.published and g.audience in ('both', p_side)));
end $$;

-- ---------- The website's purchase report ----------

-- Works out one report: finds the program by its digital product and the buyer by their website member number.
-- A report it cannot place goes on the Team's "to look at" list; nothing is dropped. Safe to run again.
create or replace function dela_program_purchase_apply(p_id uuid, p_actor uuid default null) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare u program_purchases; g programs; v_person uuid; r jsonb;
begin
  select * into u from program_purchases where id = p_id for update;
  if u.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if u.state not in ('new', 'look') then return jsonb_build_object('ok', true, 'unchanged', true, 'state', u.state); end if;
  if u.product_id <> '' then select * into g from programs where bd_product_id = u.product_id; end if;
  if g.id is null then
    update program_purchases set state = 'look', reason = 'unknown_product', updated_at = now() where id = u.id;
    return jsonb_build_object('ok', true, 'state', 'look', 'reason', 'unknown_product');
  end if;
  select id into v_person from people where bd_member_id = u.bd_member_id;
  if v_person is null then
    update program_purchases set state = 'look', reason = 'unknown_member', program_id = g.id, updated_at = now() where id = u.id;
    return jsonb_build_object('ok', true, 'state', 'look', 'reason', 'unknown_member');
  end if;
  if u.event = 'purchase' then
    r := dela_program_enroll_set(g.id, v_person, true, 'purchase', 'Website purchase ' || u.purchase_id, p_actor, u.id);
    update program_purchases set state = 'enrolled', reason = '', program_id = g.id, person_id = v_person, updated_at = now() where id = u.id;
    return jsonb_build_object('ok', true, 'state', 'enrolled');
  end if;
  -- A refund follows the program's rule
  if g.refund_rule = 'remove' then
    r := dela_program_enroll_set(g.id, v_person, false, 'refund', 'Website refund ' || u.purchase_id, p_actor, u.id);
    update program_purchases set state = 'refund_removed', reason = '', program_id = g.id, person_id = v_person, updated_at = now() where id = u.id;
    return jsonb_build_object('ok', true, 'state', 'refund_removed');
  end if;
  update program_purchases set state = 'refund_kept', reason = '', program_id = g.id, person_id = v_person, updated_at = now() where id = u.id;
  perform dela_audit('system', p_actor, 'program_refund_kept', 'program', g.id::text, jsonb_build_object('person', v_person, 'purchase', u.id));
  return jsonb_build_object('ok', true, 'state', 'refund_kept');
end $$;

-- A report arrives. p: purchase_id, product_id, member_id, refund (true or false), payload (shortened by the api).
-- The same purchase id and kind a second time changes nothing.
create or replace function dela_program_purchase_in(p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_pid text := left(btrim(coalesce(p->>'purchase_id', '')), 120); v_event text := case when coalesce((p->>'refund')::boolean, false) then 'refund' else 'purchase' end;
  v_product text := left(btrim(coalesce(p->>'product_id', '')), 40); v_member bigint; v_id uuid;
begin
  if not dela_program_flag('programs.purchase_webhook') then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  if v_pid = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if coalesce(p->>'member_id', '') ~ '^[0-9]{1,15}$' and (p->>'member_id')::bigint > 0 then v_member := (p->>'member_id')::bigint; end if;
  insert into program_purchases (purchase_id, event, product_id, bd_member_id, payload)
    values (v_pid, v_event, v_product, v_member, coalesce(p->'payload', '{}'::jsonb))
  on conflict (purchase_id, event) do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  perform dela_audit('system', null, 'program_purchase_reported', 'program_purchase', v_id::text, jsonb_build_object('event', v_event, 'product', v_product, 'member', v_member));
  return dela_program_purchase_apply(v_id) || jsonb_build_object('id', v_id);
end $$;

-- A buyer who was not yet a Dela AI member when they bought: their waiting reports are worked out the first time
-- they open My Programs
create or replace function dela_program_purchases_claim(p_person uuid) returns int language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_bd bigint; r record; n int := 0;
begin
  if not dela_program_flag('programs.purchase_webhook') then return 0; end if;
  select bd_member_id into v_bd from people where id = p_person;
  for r in select id from program_purchases where state = 'look' and reason = 'unknown_member' and bd_member_id = v_bd order by created_at, id loop
    perform dela_program_purchase_apply(r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- Heights Platform ----------

-- What the job should send for one enrollment, or nothing
create or replace function dela_heights_next(p_program uuid, p_person uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare e program_enrollments; g programs; q people;
begin
  if not dela_program_flag('programs.heights_sync') then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  select * into e from program_enrollments where program_id = p_program and person_id = p_person;
  select * into g from programs where id = p_program;
  if e.program_id is null or e.heights_want = '' or e.heights_state = 'sent' or g.heights_course_id = '' then return jsonb_build_object('ok', false, 'reason', 'nothing'); end if;
  select * into q from people where id = p_person;
  return jsonb_build_object('ok', true, 'action', e.heights_want, 'email', coalesce(q.email, ''), 'name', coalesce(q.display_name, ''), 'course_id', g.heights_course_id, 'kind', g.heights_kind,
    'tries', e.heights_tries, 'max_tries', least(greatest(dela_int_setting('programs.heights_tries', 5), 1), 10));
end $$;

-- The result of one try. A success counts only if what was sent is still what is wanted (a member removed while
-- the enroll call was on its way is sent again as a removal).
create or replace function dela_heights_done(p_program uuid, p_person uuid, p_action text, p_ok boolean, p_error text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare e program_enrollments;
begin
  select * into e from program_enrollments where program_id = p_program and person_id = p_person for update;
  if e.program_id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if e.heights_want <> p_action then return jsonb_build_object('ok', true, 'again', true); end if;
  if p_ok then
    update program_enrollments set heights_state = 'sent', heights_reason = '', heights_tries = heights_tries + 1, heights_at = now(), updated_at = now() where program_id = p_program and person_id = p_person;
  else
    update program_enrollments set heights_state = 'problem', heights_reason = left(btrim(coalesce(p_error, '')), 300), heights_tries = heights_tries + 1, heights_at = now(), updated_at = now() where program_id = p_program and person_id = p_person;
  end if;
  perform dela_audit('worker', null, case when p_ok then 'program_heights_sent' else 'program_heights_problem' end, 'program', p_program::text,
    jsonb_strip_nulls(jsonb_build_object('person', p_person, 'action', p_action, 'error', case when p_ok then null else left(btrim(coalesce(p_error, '')), 300) end)));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- The admin page "Programs" ----------

create or replace function dela_admin_programs(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  return jsonb_build_object('ok', true, 'site_host', dela_program_site_host(),
    'purchase_webhook', dela_program_flag('programs.purchase_webhook'), 'heights_sync', dela_program_flag('programs.heights_sync'),
    'programs', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'audience', g.audience, 'published', g.published, 'bd_product_id', g.bd_product_id,
        'heights_course_id', g.heights_course_id, 'refund_rule', g.refund_rule,
        'tools', (select count(*) from program_tools t where t.program_id = g.id and not t.hidden),
        'enrolled', (select count(*) from program_enrollments e where e.program_id = g.id and e.active)) order by lower(g.name), g.id), '[]') from programs g),
    'look', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'purchase_id', u.purchase_id, 'event', u.event, 'product_id', u.product_id, 'bd_member_id', u.bd_member_id, 'reason', u.reason,
        'program', (select name from programs where id = u.program_id), 'created_at', u.created_at, 'payload', u.payload) order by u.created_at desc, u.id), '[]')
      from (select * from program_purchases where state = 'look' order by created_at desc, id limit 100) u),
    'look_total', (select count(*) from program_purchases where state = 'look'));
end $$;

create or replace function dela_admin_program(p_actor uuid, p_program uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare g programs;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  select * into g from programs where id = p_program;
  if g.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'site_host', dela_program_site_host(), 'heights_sync', dela_program_flag('programs.heights_sync'),
    'program', jsonb_build_object('id', g.id, 'name', g.name, 'summary', g.summary, 'audience', g.audience, 'bd_product_id', g.bd_product_id, 'heights_course_id', g.heights_course_id,
      'heights_kind', g.heights_kind, 'course_url', g.course_url, 'refund_rule', g.refund_rule, 'published', g.published, 'created_at', g.created_at, 'updated_at', g.updated_at),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('id', gr.id, 'name', gr.name, 'sort', gr.sort,
        'tools', (select count(*) from program_tools t where t.group_id = gr.id)) order by gr.sort, lower(gr.name), gr.id), '[]') from program_tool_groups gr where gr.program_id = g.id),
    'tools', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'group_id', t.group_id, 'group', coalesce(gr.name, ''), 'title', t.title, 'line', t.line, 'path', t.path, 'sort', t.sort, 'hidden', t.hidden,
        'url', dela_program_tool_url(t.path)) order by coalesce(gr.sort, 2147483647), lower(coalesce(gr.name, '')), t.sort, lower(t.title), t.id), '[]')
      from program_tools t left join program_tool_groups gr on gr.id = t.group_id where t.program_id = g.id),
    'enrollments', (select coalesce(jsonb_agg(jsonb_build_object('person_id', e.person_id, 'name', coalesce(q.display_name, ''), 'email', coalesce(q.email, ''), 'bd_member_id', q.bd_member_id,
        'active', e.active, 'source', e.source, 'since', e.since, 'heights_want', e.heights_want, 'heights_state', e.heights_state, 'heights_reason', e.heights_reason, 'heights_at', e.heights_at,
        'right_side', exists (select 1 from side_profiles s where s.person_id = e.person_id and (g.audience = 'both' or s.side = g.audience))) order by e.active desc, e.since desc, e.person_id), '[]')
      from program_enrollments e join people q on q.id = e.person_id where e.program_id = g.id),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'person_id', v.person_id, 'name', coalesce(q.display_name, ''), 'action', v.action, 'source', v.source, 'note', v.note,
        'by', (select display_name from people where id = v.actor), 'created_at', v.created_at) order by v.id desc), '[]')
      from (select * from program_enrollment_events where program_id = g.id order by id desc limit 300) v join people q on q.id = v.person_id));
end $$;

-- Create or change a program. p: id (empty = new), name, summary, audience, bd_product_id, heights_course_id,
-- heights_kind, course_url, refund_rule, published. A key that is left out keeps its value.
create or replace function dela_admin_program_save(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; g programs; v_new boolean := false;
  v_name text; v_summary text; v_aud text; v_product text; v_course text; v_kind text; v_url text; v_rule text; v_pub boolean;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_id is not null then
    select * into g from programs where id = v_id for update;
    if g.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  else
    v_new := true;
  end if;
  v_name := btrim(regexp_replace(case when p ? 'name' then coalesce(p->>'name', '') else coalesce(g.name, '') end, '\s+', ' ', 'g'));
  v_summary := btrim(case when p ? 'summary' then coalesce(p->>'summary', '') else coalesce(g.summary, '') end);
  v_aud := case when p ? 'audience' then coalesce(p->>'audience', '') else coalesce(g.audience, 'freelancer') end;
  v_product := btrim(case when p ? 'bd_product_id' then coalesce(p->>'bd_product_id', '') else coalesce(g.bd_product_id, '') end);
  v_course := btrim(case when p ? 'heights_course_id' then coalesce(p->>'heights_course_id', '') else coalesce(g.heights_course_id, '') end);
  v_kind := case when p ? 'heights_kind' then coalesce(p->>'heights_kind', '') else coalesce(g.heights_kind, 'course') end;
  v_url := btrim(case when p ? 'course_url' then coalesce(p->>'course_url', '') else coalesce(g.course_url, '') end);
  v_rule := case when p ? 'refund_rule' then coalesce(p->>'refund_rule', '') else coalesce(g.refund_rule, 'keep') end;
  v_pub := case when p ? 'published' then coalesce((p->>'published')::boolean, false) else coalesce(g.published, false) end;
  if length(v_name) < 2 or length(v_name) > 80 then return jsonb_build_object('ok', false, 'reason', 'name_needed'); end if;
  if length(v_summary) > 300 then return jsonb_build_object('ok', false, 'reason', 'summary_too_long'); end if;
  if v_aud not in ('attorney', 'freelancer', 'both') or v_kind not in ('course', 'bundle') or v_rule not in ('keep', 'remove') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if v_product !~ '^[A-Za-z0-9_-]{0,40}$' then return jsonb_build_object('ok', false, 'reason', 'product_bad'); end if;
  if length(v_course) > 80 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if v_url <> '' and (v_url !~ '^https://[^[:space:]<>"\\]+$' or length(v_url) > 300) then return jsonb_build_object('ok', false, 'reason', 'course_link_bad'); end if;
  if exists (select 1 from programs where lower(btrim(name)) = lower(v_name) and id is distinct from v_id) then return jsonb_build_object('ok', false, 'reason', 'name_taken'); end if;
  if v_product <> '' and exists (select 1 from programs where bd_product_id = v_product and id is distinct from v_id) then return jsonb_build_object('ok', false, 'reason', 'product_taken'); end if;
  if v_new then
    insert into programs (name, summary, audience, bd_product_id, heights_course_id, heights_kind, course_url, refund_rule, published, created_by)
      values (v_name, v_summary, v_aud, v_product, v_course, v_kind, v_url, v_rule, v_pub, p_actor) returning id into v_id;
  else
    update programs set name = v_name, summary = v_summary, audience = v_aud, bd_product_id = v_product, heights_course_id = v_course, heights_kind = v_kind,
      course_url = v_url, refund_rule = v_rule, published = v_pub, updated_at = now() where id = v_id;
  end if;
  perform dela_audit('staff', p_actor, case when v_new then 'program_created' else 'program_saved' end, 'program', v_id::text,
    jsonb_build_object('name', v_name, 'audience', v_aud, 'product', v_product, 'heights', v_course, 'kind', v_kind, 'course_url', v_url, 'refund_rule', v_rule, 'published', v_pub));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- A heading for tools. p: id (empty = new), program_id, name, sort, remove (true: only a heading with no tools).
create or replace function dela_admin_program_group_save(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_program uuid := nullif(p->>'program_id', '')::uuid; gr program_tool_groups;
  v_name text := btrim(regexp_replace(coalesce(p->>'name', ''), '\s+', ' ', 'g'));
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_id is not null then
    select * into gr from program_tool_groups where id = v_id for update;
    if gr.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    v_program := gr.program_id;
    if coalesce((p->>'remove')::boolean, false) then
      if exists (select 1 from program_tools where group_id = gr.id) then return jsonb_build_object('ok', false, 'reason', 'group_in_use'); end if;
      delete from program_tool_groups where id = gr.id;
      perform dela_audit('staff', p_actor, 'program_group_removed', 'program', v_program::text, jsonb_build_object('group', gr.id, 'name', gr.name));
      return jsonb_build_object('ok', true, 'removed', true);
    end if;
    if not p ? 'name' then v_name := gr.name; end if;
  elsif not exists (select 1 from programs where id = v_program) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if length(v_name) < 2 or length(v_name) > 60 then return jsonb_build_object('ok', false, 'reason', 'name_needed'); end if;
  if exists (select 1 from program_tool_groups where program_id = v_program and lower(btrim(name)) = lower(v_name) and id is distinct from v_id) then return jsonb_build_object('ok', false, 'reason', 'name_taken'); end if;
  if v_id is null then
    insert into program_tool_groups (program_id, name, sort) values (v_program, v_name, coalesce(nullif(p->>'sort', '')::int, (select coalesce(max(sort), 0) + 10 from program_tool_groups where program_id = v_program))) returning id into v_id;
  else
    update program_tool_groups set name = v_name, sort = coalesce(nullif(p->>'sort', '')::int, sort) where id = v_id;
  end if;
  perform dela_audit('staff', p_actor, 'program_group_saved', 'program', v_program::text, jsonb_build_object('group', v_id, 'name', v_name));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- A tool. p: id (empty = new), program_id, group_id ('' = no heading), title, line, path (a path on the website, or
-- a full https address on the website's own host), sort, hidden. A key that is left out keeps its value.
create or replace function dela_admin_program_tool_save(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_program uuid := nullif(p->>'program_id', '')::uuid; t program_tools; v_new boolean := false;
  v_group uuid; v_title text; v_line text; v_path text; v_sort int; v_hidden boolean;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_id is not null then
    select * into t from program_tools where id = v_id for update;
    if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    v_program := t.program_id;
  else
    v_new := true;
    if not exists (select 1 from programs where id = v_program) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  end if;
  v_group := case when p ? 'group_id' then nullif(p->>'group_id', '')::uuid else t.group_id end;
  v_title := btrim(regexp_replace(case when p ? 'title' then coalesce(p->>'title', '') else coalesce(t.title, '') end, '\s+', ' ', 'g'));
  v_line := btrim(case when p ? 'line' then coalesce(p->>'line', '') else coalesce(t.line, '') end);
  v_path := case when p ? 'path' then dela_program_path(p->>'path') else t.path end;
  v_sort := case when p ? 'sort' and coalesce(p->>'sort', '') ~ '^-?[0-9]{1,6}$' then (p->>'sort')::int else t.sort end;
  v_hidden := case when p ? 'hidden' then coalesce((p->>'hidden')::boolean, false) else coalesce(t.hidden, false) end;
  if length(v_title) < 2 or length(v_title) > 80 then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(v_line) > 200 then return jsonb_build_object('ok', false, 'reason', 'line_too_long'); end if;
  if v_path is null then return jsonb_build_object('ok', false, 'reason', 'page_not_on_site', 'site_host', dela_program_site_host()); end if;
  if v_group is not null and not exists (select 1 from program_tool_groups where id = v_group and program_id = v_program) then return jsonb_build_object('ok', false, 'reason', 'group_not_found'); end if;
  if v_new then
    insert into program_tools (program_id, group_id, title, line, path, sort, hidden, created_by)
      values (v_program, v_group, v_title, v_line, v_path, coalesce(v_sort, (select coalesce(max(sort), 0) + 10 from program_tools where program_id = v_program)), v_hidden, p_actor) returning id into v_id;
  else
    update program_tools set group_id = v_group, title = v_title, line = v_line, path = v_path, sort = coalesce(v_sort, sort), hidden = v_hidden, updated_at = now() where id = v_id;
  end if;
  perform dela_audit('staff', p_actor, case when v_new then 'program_tool_added' else 'program_tool_saved' end, 'program', v_program::text,
    jsonb_build_object('tool', v_id, 'title', v_title, 'path', v_path, 'group', v_group, 'hidden', v_hidden));
  return jsonb_build_object('ok', true, 'id', v_id, 'path', v_path);
end $$;

-- The Team adds a member to a program or takes them out, with a note. p: program_id, action (enroll, remove),
-- member (their email or website member number, to add) or person_id, note (needed).
create or replace function dela_admin_program_enroll(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_program uuid := nullif(p->>'program_id', '')::uuid; v_action text := coalesce(p->>'action', ''); v_member text := lower(btrim(coalesce(p->>'member', '')));
  v_person uuid := nullif(p->>'person_id', '')::uuid; v_note text := left(btrim(coalesce(p->>'note', '')), 500); g programs; r jsonb; n int;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_action not in ('enroll', 'remove') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into g from programs where id = v_program;
  if g.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_person is null and v_member <> '' then
    if v_member ~ '^[0-9]{1,15}$' then select id into v_person from people where bd_member_id = v_member::bigint;
    else
      select count(*), (array_agg(id))[1] into n, v_person from people where lower(email) = v_member;
      if n > 1 then return jsonb_build_object('ok', false, 'reason', 'member_not_clear'); end if;
    end if;
  end if;
  if v_person is null or not exists (select 1 from people where id = v_person) then return jsonb_build_object('ok', false, 'reason', 'member_not_found'); end if;
  if length(v_note) < 5 then return jsonb_build_object('ok', false, 'reason', 'note_needed'); end if;
  r := dela_program_enroll_set(g.id, v_person, v_action = 'enroll', 'hand', v_note, p_actor, null);
  return r || jsonb_build_object('person_id', v_person,
    'right_side', exists (select 1 from side_profiles s where s.person_id = v_person and (g.audience = 'both' or s.side = g.audience)));
end $$;

-- A report on the "to look at" list. p: id, action (retry: work it out again, for example after the program or the
-- member was added; handled: the Team dealt with it, with a note).
create or replace function dela_admin_program_purchase(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_action text := coalesce(p->>'action', ''); v_note text := left(btrim(coalesce(p->>'note', '')), 500); u program_purchases; r jsonb;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  select * into u from program_purchases where id = v_id for update;
  if u.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if u.state <> 'look' then return jsonb_build_object('ok', true, 'unchanged', true, 'state', u.state); end if;
  if v_action = 'retry' then
    r := dela_program_purchase_apply(u.id, p_actor);
    perform dela_audit('staff', p_actor, 'program_purchase_retried', 'program_purchase', u.id::text, jsonb_build_object('state', r->>'state', 'reason', r->>'reason'));
    return r;
  elsif v_action = 'handled' then
    if length(v_note) < 5 then return jsonb_build_object('ok', false, 'reason', 'note_needed'); end if;
    update program_purchases set state = 'handled', handled_by = p_actor, handled_at = now(), handled_note = v_note, updated_at = now() where id = u.id;
    perform dela_audit('staff', p_actor, 'program_purchase_handled', 'program_purchase', u.id::text, jsonb_build_object('note', v_note));
    return jsonb_build_object('ok', true, 'state', 'handled');
  end if;
  return jsonb_build_object('ok', false, 'reason', 'bad_request');
end $$;

-- "Send to Heights again" on one enrollment. p: program_id, person_id.
create or replace function dela_admin_program_heights(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_program uuid := nullif(p->>'program_id', '')::uuid; v_person uuid := nullif(p->>'person_id', '')::uuid; e program_enrollments; g programs; v_want text;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  select * into e from program_enrollments where program_id = v_program and person_id = v_person for update;
  select * into g from programs where id = v_program;
  if e.program_id is null or g.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if g.heights_course_id = '' then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;
  if not dela_program_flag('programs.heights_sync') then return jsonb_build_object('ok', false, 'reason', 'heights_off'); end if;
  v_want := case when e.active then 'enroll' else 'unenroll' end;
  update program_enrollments set heights_want = v_want, heights_state = 'not_sent', heights_reason = '', heights_tries = 0, updated_at = now() where program_id = v_program and person_id = v_person;
  perform dela_job_enqueue('heights_sync', jsonb_build_object('program_id', v_program, 'person_id', v_person), now(), 'heights:again:' || v_program || ':' || v_person || ':' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS'), v_person);
  perform dela_audit('staff', p_actor, 'program_heights_resent', 'program', v_program::text, jsonb_build_object('person', v_person, 'action', v_want));
  return jsonb_build_object('ok', true, 'action', v_want);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_programs_on(uuid)', 'dela_program_flag(text)', 'dela_program_site_host()', 'dela_program_path(text)', 'dela_program_tool_url(text)', 'dela_program_mine(uuid, text, uuid)',
    'dela_program_enroll_set(uuid, uuid, boolean, text, text, uuid, uuid)', 'dela_my_programs(uuid, text)', 'dela_my_program(uuid, text, uuid)', 'dela_my_program_tool(uuid, text, uuid)', 'dela_my_tools(uuid, text)',
    'dela_program_purchase_apply(uuid, uuid)', 'dela_program_purchase_in(jsonb)', 'dela_program_purchases_claim(uuid)', 'dela_heights_next(uuid, uuid)', 'dela_heights_done(uuid, uuid, text, boolean, text)',
    'dela_admin_programs(uuid)', 'dela_admin_program(uuid, uuid)', 'dela_admin_program_save(uuid, jsonb)', 'dela_admin_program_group_save(uuid, jsonb)', 'dela_admin_program_tool_save(uuid, jsonb)',
    'dela_admin_program_enroll(uuid, jsonb)', 'dela_admin_program_purchase(uuid, jsonb)', 'dela_admin_program_heights(uuid, jsonb)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
