-- Step 82e, release A and B (docs/briefs/step-82e-release-a-b.md): polish of the sets of master documents. Additive:
-- nothing is removed or renamed, and the server code released before this keeps working with the same calls and answers.
-- A1. The list of a set gives each step whole, and names the tools of the set and of each document.
-- A2. A running draft holds its cost for 3 minutes at least (the setting could be set to 1 before).
-- A3. A tool's help page that Dela AI read is kept, so the next documents that name the same link use the same text.
-- B.  The budget keeps a running draft's expected cost set aside until its cost arrives, however long the draft runs.

-- ---------- A1. The list of a set ----------
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_pipeline_sets(uuid, text)'::regprocedure) into strict v_def;
  -- Each step whole
  v_new := replace(v_def, $a$left(st->>'text', 400)$a$, $b$st->>'text'$b$);
  if v_new = v_def then raise exception '0937: dela_pipeline_sets did not change (whole step)'; end if;
  v_def := v_new;
  -- The tools of the set: every name once, in order of the alphabet
  v_new := replace(v_def, $a$'areas', coalesce(jsonb_agg(distinct m.practice_area) filter (where m.practice_area <> ''), '[]'),$a$,
    $b$'areas', coalesce(jsonb_agg(distinct m.practice_area) filter (where m.practice_area <> ''), '[]'),
        'tools', (select coalesce(jsonb_agg(tn.name order by tn.name), '[]') from (select distinct btrim(tt->>'name') as name from pipeline_masters mt
            cross join lateral jsonb_array_elements(case when jsonb_typeof(mt.tools) = 'array' then mt.tools else '[]' end) tt
          where mt.set_key = m.set_key and btrim(coalesce(tt->>'name', '')) <> '') tn),$b$);
  if v_new = v_def then raise exception '0937: dela_pipeline_sets did not change (tools of the set)'; end if;
  v_def := v_new;
  -- The tools of one document, in the order the sheet gave them
  v_new := replace(v_def, $a$'status', m.status, 'version', m.version,$a$,
    $b$'tools', (select coalesce(jsonb_agg(btrim(dt->>'name') order by dn), '[]') from jsonb_array_elements(case when jsonb_typeof(m.tools) = 'array' then m.tools else '[]' end) with ordinality as de(dt, dn)
            where btrim(coalesce(dt->>'name', '')) <> ''),
          'status', m.status, 'version', m.version,$b$);
  if v_new = v_def then raise exception '0937: dela_pipeline_sets did not change (tools of a document)'; end if;
  execute v_new;
end $m$;
revoke all on function dela_pipeline_sets(uuid, text) from public, anon, authenticated;

-- ---------- A2. The hold: between 3 and 30 minutes ----------
-- The longest a draft can hold budget, in one place. A draft that has not ended after this long is taken for lost
-- (the server stopped), so it cannot hold budget forever.
create or replace function dela_pipeline_hold_max() returns interval language sql immutable set search_path = public, extensions, pg_temp as $$
  select interval '30 minutes'
$$;
revoke all on function dela_pipeline_hold_max() from public, anon, authenticated;

-- A value that is not a whole number counts as 3, so a slip in Settings cannot stop the budget from being read
create or replace function dela_pipeline_hold() returns interval language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  return make_interval(mins => least(greatest(dela_int_setting('pipeline.prep_hold_minutes', 3), 3), (extract(epoch from dela_pipeline_hold_max()) / 60)::int));
exception when others then
  return interval '3 minutes';
end $$;
revoke all on function dela_pipeline_hold() from public, anon, authenticated;

update settings set note = replace(note, 'Between 1 and 30.', 'Between 3 and 30.') where key = 'pipeline.prep_hold_minutes';

-- ---------- A3. Kept help pages ----------
insert into settings (key, value, label, section, unit, status, source, note) values
  ('pipeline.help_page_keep_days', '30'::jsonb, 'Pipeline: days a tool''s help page is kept after Dela AI read it', 'Pipeline', 'days', 'R', 'Claude 2027-01-02 (step 82e release A)',
    'When Dela AI reads a tool''s help page for one prepared document, it keeps what it read and uses it for the next documents that name the same link. The same link then gives the same result, and the tool''s site is read less often. After this many days the page is read again. If the site refuses at that point, the kept copy is still used.')
on conflict (key) do nothing;

create table if not exists pipeline_help_pages (
  url_key text primary key,
  url text not null,
  text text not null,
  read_at timestamptz not null default now(),
  reads int not null default 1
);
alter table pipeline_help_pages enable row level security;
revoke all on pipeline_help_pages from anon, authenticated;

-- One page, one key: the site's name in small letters, no "#part" at the end, no last slash. The path keeps its
-- letters as written (a document number can differ by case), and a "#/" or "#!" part stays: some help sites use it as the page.
create or replace function dela_pipeline_url_key(p_url text) returns text language plpgsql immutable set search_path = public, extensions, pg_temp as $$
declare u text := btrim(coalesce(p_url, '')); h text := substring(u from '^[A-Za-z][A-Za-z0-9+.-]*://[^/?#]*');
begin
  if h is not null then u := lower(h) || substr(u, length(h) + 1); end if;
  u := regexp_replace(u, '#(?![/!]).*$', '');
  return regexp_replace(btrim(u), '/$', '');
end $$;
revoke all on function dela_pipeline_url_key(text) from public, anon, authenticated;

-- The kept copy of a help page, and whether it is new enough to use without reading the site again
create or replace function dela_pipeline_help_page(p_actor uuid, p_url text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare h pipeline_help_pages; v_days int;
begin
  perform dela_pipeline_prep_staff(p_actor);
  begin v_days := least(greatest(dela_int_setting('pipeline.help_page_keep_days', 30), 1), 3650); exception when others then v_days := 30; end;
  select * into h from pipeline_help_pages where url_key = dela_pipeline_url_key(p_url);
  if h.url_key is null then return jsonb_build_object('ok', true, 'found', false, 'fresh', false, 'text', '', 'read_at', null); end if;
  return jsonb_build_object('ok', true, 'found', true, 'fresh', h.read_at > now() - make_interval(days => v_days), 'text', h.text, 'read_at', h.read_at);
end $$;
revoke all on function dela_pipeline_help_page(uuid, text) from public, anon, authenticated;

-- Keep what was read. A page with almost no text (a sign-in wall, an error) is not kept over a good copy.
create or replace function dela_pipeline_help_page_keep(p_actor uuid, p_url text, p_text text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_key text := dela_pipeline_url_key(p_url); v_text text := btrim(coalesce(p_text, ''));
begin
  perform dela_pipeline_prep_staff(p_actor);
  if v_key not like 'https://_%' or length(v_key) > 1000 then return jsonb_build_object('ok', false, 'reason', 'bad_url'); end if;
  if length(v_text) < 80 then return jsonb_build_object('ok', false, 'reason', 'too_short'); end if;
  insert into pipeline_help_pages (url_key, url, text) values (v_key, left(btrim(p_url), 2000), left(v_text, 6000))
  on conflict (url_key) do update set url = excluded.url, text = excluded.text, read_at = now(), reads = pipeline_help_pages.reads + 1;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_pipeline_help_page_keep(uuid, text, text) from public, anon, authenticated;

-- ---------- B. The budget holds a draft's cost until the draft ends ----------
-- One row for each draft (run) of a master document. Open (ended_at empty) from the start of the draft until its cost
-- is recorded or the draft ends. The budget sets one expected cost aside for each open run.
create table if not exists pipeline_runs (
  master_id uuid not null references pipeline_masters(id) on delete cascade,
  run int not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  primary key (master_id, run)
);
alter table pipeline_runs enable row level security;
revoke all on pipeline_runs from anon, authenticated;
create index if not exists pipeline_runs_open on pipeline_runs (started_at) where ended_at is null;

create or replace function dela_pipeline_run_end(p_master uuid, p_run int) returns void language sql set search_path = public, extensions, pg_temp as $$
  update pipeline_runs set ended_at = now() where master_id = p_master and run = p_run and ended_at is null
$$;
revoke all on function dela_pipeline_run_end(uuid, int) from public, anon, authenticated;

-- The start of a draft writes its run
do $m$
declare v_def text; v_new text; v_at int; v_end int;
begin
  select pg_get_functiondef('dela_pipeline_master_start(uuid, jsonb)'::regprocedure) into strict v_def;
  v_at := strpos(v_def, 'draft_run = draft_run + 1');
  if v_at = 0 then raise exception '0937: dela_pipeline_master_start has no run number'; end if;
  -- The end of the statement that hands out the run number
  v_end := v_at + strpos(substr(v_def, v_at), ';') - 1;
  if v_end < v_at or substr(v_def, v_end - length('returning * into m') , length('returning * into m') + 1) <> 'returning * into m;' then
    raise exception '0937: dela_pipeline_master_start is not as expected (end of the run statement)';
  end if;
  v_new := substr(v_def, 1, v_end) || $b$
  insert into pipeline_runs (master_id, run) values (m.id, m.draft_run) on conflict (master_id, run) do update set started_at = now(), ended_at = null;$b$ || substr(v_def, v_end + 1);
  execute v_new;
end $m$;
revoke all on function dela_pipeline_master_start(uuid, jsonb) from public, anon, authenticated;

-- The end of a draft and the fallback record of its cost end the run they name (no run named: the newest one, as
-- older code means). That covers a late answer of an older draft and the same answer arriving twice.
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_pipeline_master_done(uuid, uuid, jsonb, text, int, int, jsonb, text, int)'::regprocedure) into strict v_def;
  v_new := replace(v_def, $a$if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;$a$,
    $b$if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  perform dela_pipeline_run_end(p_id, coalesce(p_run, m.draft_run));$b$);
  if v_new = v_def then raise exception '0937: dela_pipeline_master_done did not change'; end if;
  execute v_new;
  select pg_get_functiondef('dela_pipeline_spend_add(uuid, uuid, text, int, int, int)'::regprocedure) into strict v_def;
  v_new := replace(v_def, $a$if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_drafting'); end if;$a$,
    $b$if m.id is null then return jsonb_build_object('ok', false, 'reason', 'not_drafting'); end if;
  perform dela_pipeline_run_end(p_master, coalesce(p_run, m.draft_run));$b$);
  if v_new = v_def then raise exception '0937: dela_pipeline_spend_add did not change'; end if;
  execute v_new;
end $m$;
revoke all on function dela_pipeline_master_done(uuid, uuid, jsonb, text, int, int, jsonb, text, int) from public, anon, authenticated;
revoke all on function dela_pipeline_spend_add(uuid, uuid, text, int, int, int) from public, anon, authenticated;

-- Whatever else ends a document's draft (its "drafting since" is emptied) ends its newest run too
create or replace function pipeline_masters_run_end() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  perform dela_pipeline_run_end(new.id, new.draft_run);
  return new;
end $$;
revoke all on function pipeline_masters_run_end() from public, anon, authenticated;
drop trigger if exists pipeline_masters_run_end on pipeline_masters;
create trigger pipeline_masters_run_end after update of drafting_since on pipeline_masters for each row
  when (old.drafting_since is not null and new.drafting_since is null) execute function pipeline_masters_run_end();

-- The month's budget. Held: one expected cost for each run that started and has not ended, up to the longest hold.
-- A document that is being drafted with no run row (its draft started before this release) is held the older way, by
-- its "drafting since" and the hold setting. A draft is never counted both ways: the older way skips a document whose
-- newest run has a row.
create or replace function dela_pipeline_budget() returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_tz text := coalesce(nullif(dela_setting('quota.timezone') #>> '{}', ''), 'America/Los_Angeles'); v_from timestamptz; v_budget bigint; v_spent bigint; v_est bigint; v_n int; v_held bigint;
begin
  begin
    v_from := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  exception when others then
    v_tz := 'America/Los_Angeles'; v_from := date_trunc('month', now() at time zone v_tz) at time zone v_tz;
  end;
  -- All in millionths of a dollar
  begin v_budget := round(greatest(coalesce((dela_setting('pipeline.prep_budget_dollars') #>> '{}')::numeric, 0), 0) * 1000000)::bigint; exception when others then v_budget := 0; end;
  v_est := greatest(dela_int_setting('pipeline.prep_estimate_cents', 40), 1)::bigint * 10000;
  select coalesce(sum(micros), 0)::bigint, count(*) filter (where ok) into v_spent, v_n from pipeline_spend where at >= v_from;
  select ((select count(*) from pipeline_runs r where r.ended_at is null and r.started_at > now() - dela_pipeline_hold_max())
    + (select count(*) from pipeline_masters m where m.drafting_since > now() - dela_pipeline_hold()
        and not exists (select 1 from pipeline_runs r where r.master_id = m.id and r.run = m.draft_run))) * v_est into v_held;
  return jsonb_build_object('budget_cents', (v_budget / 10000)::int, 'spent_cents', ceil(v_spent / 10000.0)::int, 'held_cents', (v_held / 10000)::int,
    'left_cents', (greatest(v_budget - v_spent - v_held, 0) / 10000)::int, 'estimate_cents', (v_est / 10000)::int,
    'room', v_budget - v_spent - v_held >= v_est, 'about_left', (greatest(v_budget - v_spent - v_held, 0) / v_est)::int, 'drafted_this_month', v_n, 'month', to_char(now() at time zone v_tz, 'FMMonth YYYY'), 'timezone', v_tz);
end $$;
revoke all on function dela_pipeline_budget() from public, anon, authenticated;
-- 0937 complete
