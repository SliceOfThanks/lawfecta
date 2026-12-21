-- Step 141 (docs/briefs/step-141-import-from-linkedin.md), Stacey 2026-12-21: "Import from LinkedIn". A member uploads
-- the PDF LinkedIn makes of their own profile, or pastes its text, and Dela AI writes a draft of the profile sections
-- for them to review. Freelancers and attorneys both; each side has its own count and nothing mixes.
-- What the database keeps: one row for every import that gave a draft (who, which side, a hash of the file, free or
-- not, and whether the member ticked "This is my own LinkedIn profile" on a file with another name). The file, its
-- text and the name in it are never kept. The draft is kept for one day, so the same file sent twice gets the same
-- answer and is counted once; after a day the draft is removed (dela_linkedin_import_cleanup, run every hour by
-- 0712_linkedin_import_cron.sql and again whenever someone imports) and only the count stays.
-- A place is held before Dela AI runs (AI review of step 141, issue 129): dela_linkedin_import_begin writes a waiting
-- row that claims the free import, if one is left, and a place in the day's count, one member and side at a time. So
-- two files sent at the same moment get one free import, and a request past the day's limit is refused before the AI
-- runs. dela_linkedin_import_done completes the row; dela_linkedin_import_cancel removes it when no draft was made.
-- Additive and safe to run twice: one switch (off), five settings, one table, six functions. Older code never
-- reads any of it.

insert into feature_switches (key, label, gate) values
  ('linkedin_import', 'Import from LinkedIn: freelancers and attorneys fill their profile from their LinkedIn PDF; it takes the place of "Fill from listing"', 'Stacey checks it on the site with the two sample PDFs, then opens it to everyone')
on conflict (key) do nothing;

-- The same five rows as config/decisions.json (section "Profiles, reviews and risk"), approved by Stacey 2026-12-21
insert into settings (key, value, label, section, unit, status, source, note) values
  ('profile.import_free', '1'::jsonb, 'Import from LinkedIn: imports that use no Dela AI actions, for each member and side', 'Profiles, reviews and risk', 'imports', 'C', 'Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude)', 'An attorney workspace and a freelancer workspace each have their own. An import on the member''s own AI key does not use it up. Stacey''s "go" approved the brief''s words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages".'),
  ('ai.credits.profile_import', '2'::jsonb, 'Import from LinkedIn: Dela AI actions for each import after the free ones', 'Profiles, reviews and risk', 'credits', 'C', 'Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude)', 'On Lawfecta''s key only. Nothing is counted on the member''s own key. Stacey''s "go" approved the brief''s words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages".'),
  ('profile.import_per_day', '5'::jsonb, 'Import from LinkedIn: imports a member may make in a day, for each side', 'Profiles, reviews and risk', 'a day', 'C', 'Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude)', 'Only imports that gave a draft are counted. The day is the last 24 hours. Stacey''s "go" approved the brief''s words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages".'),
  ('profile.import_max_mb', '5'::jsonb, 'Import from LinkedIn: the largest PDF', 'Profiles, reviews and risk', 'MB', 'C', 'Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude)', 'A larger file is refused with the reason. Stacey''s "go" approved the brief''s words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages".'),
  ('profile.import_max_pages', '15'::jsonb, 'Import from LinkedIn: the most pages a PDF may have', 'Profiles, reviews and risk', 'pages', 'C', 'Stacey 2026-12-21 (approved with her "go" on the step 141 brief; suggested by Claude)', 'A longer file is refused with the reason. Stacey''s "go" approved the brief''s words: "first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages".')
on conflict (key) do nothing;

-- One row for every import. done_at is null while Dela AI is still reading (a held place); it is set when the draft
-- exists. answer is what the page was sent (the draft and the questions), kept one day for a second request with the
-- same file; then it is set to null. No file, no file text and no name from the file is ever stored.
-- name_ticked: the name in the file differed from the profile name and the member ticked "This is my own LinkedIn
-- profile" to go on (AI review of step 141, Data 2), so the Lawfecta Team can find these imports later.
create table if not exists linkedin_imports (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  file_hash text not null check (length(file_hash) between 32 and 128),
  kind text not null default 'pdf' check (kind in ('pdf', 'text')),
  free boolean not null default false,
  actions int not null default 0 check (actions >= 0),
  answer jsonb,
  name_ticked boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
alter table linkedin_imports add column if not exists name_ticked boolean not null default false;
alter table linkedin_imports add column if not exists done_at timestamptz;
create index if not exists linkedin_imports_person on linkedin_imports (person_id, side, created_at desc);
create index if not exists linkedin_imports_kept on linkedin_imports (created_at) where answer is not null;
create index if not exists linkedin_imports_waiting on linkedin_imports (created_at) where done_at is null;
alter table linkedin_imports enable row level security;
revoke all on linkedin_imports from public, anon, authenticated;

-- A held place counts for 10 minutes. An import takes well under a minute, and the api stops a request long before
-- 10 minutes, so a waiting row older than that belongs to a request that crashed: it holds nothing and is removed.
create or replace function dela_linkedin_import_live(r linkedin_imports) returns boolean
language sql stable set search_path = public, extensions, pg_temp as $$
  select r.done_at is not null or r.created_at > now() - interval '10 minutes'
$$;
revoke all on function dela_linkedin_import_live(linkedin_imports) from public, anon, authenticated;

-- The clean-up, for everyone: drafts older than one day are emptied (the count stays), and held places a crashed
-- request left behind are removed. Run every hour (0712_linkedin_import_cron.sql) and whenever someone imports.
create or replace function dela_linkedin_import_cleanup() returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_drafts int; v_waiting int;
begin
  update linkedin_imports set answer = null where answer is not null and created_at < now() - interval '1 day';
  get diagnostics v_drafts = row_count;
  delete from linkedin_imports where done_at is null and created_at < now() - interval '10 minutes';
  get diagnostics v_waiting = row_count;
  return jsonb_build_object('ok', true, 'drafts', v_drafts, 'waiting', v_waiting);
end $$;
revoke all on function dela_linkedin_import_cleanup() from public, anon, authenticated;

-- May this member import on this side now? '' when yes, otherwise the reason.
create or replace function dela_linkedin_import_why(p_person uuid, p_side text) returns text
language sql stable set search_path = public, extensions, pg_temp as $$
  select case
    when p_side is null or p_side not in ('attorney', 'freelancer') then 'no_side'
    when dela_profile_editable(p_person, p_side) <> '' then dela_profile_editable(p_person, p_side)
    when not dela_switch_on('linkedin_import', p_person) then 'import_off'
    else '' end
$$;
revoke all on function dela_linkedin_import_why(uuid, text) from public, anon, authenticated;

-- What the Profile page shows: is it on for this member, how many free imports are left on this side, what a later one
-- costs, and the limits. A held place (an import Dela AI is reading now) counts like a finished one. Changes nothing.
create or replace function dela_linkedin_import_state(p_person uuid, p_side text) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'on', dela_linkedin_import_why(p_person, p_side) = '',
    'free_left', greatest(dela_int_setting('profile.import_free', 1)
      - (select count(*) from linkedin_imports i where person_id = p_person and side = p_side and free and dela_linkedin_import_live(i)), 0)::int,
    'cost', greatest(dela_int_setting('ai.credits.profile_import', 2), 0),
    'per_day', greatest(dela_int_setting('profile.import_per_day', 5), 0),
    'used_today', (select count(*) from linkedin_imports i where person_id = p_person and side = p_side and created_at > now() - interval '1 day' and dela_linkedin_import_live(i))::int,
    'max_mb', greatest(dela_int_setting('profile.import_max_mb', 5), 1),
    'max_pages', greatest(dela_int_setting('profile.import_max_pages', 15), 1))
$$;
revoke all on function dela_linkedin_import_state(uuid, text) from public, anon, authenticated;

-- One import at a time for a member and side: held to the end of the transaction
create or replace function dela_linkedin_import_lock(p_person uuid, p_side text) returns void
language sql set search_path = public, extensions, pg_temp as $$
  select pg_advisory_xact_lock(hashtextextended('linkedin_import:' || p_person::text || ':' || coalesce(p_side, ''), 0))
$$;
revoke all on function dela_linkedin_import_lock(uuid, text) from public, anon, authenticated;

-- A file arrived. Permission is checked now. p_hash is the hash of the file (null when the file was too big to read:
-- then nothing is held). The same file from the same member on the same side within a day gets its first answer back
-- ("duplicate"), before the day's limit is looked at. Otherwise, one request at a time for this member and side: is
-- the day's limit reached? If not, a place is held: a waiting row that claims the free import when one is left
-- ("free") and counts in the day. Its id comes back as import_id. The same file sent twice at the same moment shares
-- one held place. The api then completes it (dela_linkedin_import_done) or gives it back (dela_linkedin_import_cancel).
create or replace function dela_linkedin_import_begin(p_person uuid, p_side text, p_hash text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_why text := dela_linkedin_import_why(p_person, p_side); st jsonb; k linkedin_imports; v_free boolean; v_id uuid;
begin
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if p_hash is not null and length(p_hash) not between 32 and 128 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform dela_linkedin_import_lock(p_person, p_side);
  -- The backup of the hourly clean-up: drafts older than a day and held places left by a crashed request, everyone's
  perform dela_linkedin_import_cleanup();
  if p_hash is not null then
    select * into k from linkedin_imports where person_id = p_person and side = p_side and file_hash = p_hash and answer is not null
      and created_at > now() - interval '1 day' order by created_at desc limit 1;
    if k.id is not null then return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', true, 'answer', k.answer); end if;
    -- The same file is being read right now (two clicks, two tabs): both requests share the one held place
    select * into k from linkedin_imports i where person_id = p_person and side = p_side and file_hash = p_hash and done_at is null
      and dela_linkedin_import_live(i) order by created_at desc limit 1;
    if k.id is not null then
      return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', false, 'limit_reached', false, 'free', k.free, 'import_id', k.id);
    end if;
  end if;
  st := dela_linkedin_import_state(p_person, p_side);
  if (st->>'used_today')::int >= (st->>'per_day')::int or p_hash is null then
    return st || jsonb_build_object('ok', true, 'duplicate', false, 'limit_reached', (st->>'used_today')::int >= (st->>'per_day')::int, 'free', false);
  end if;
  v_free := (st->>'free_left')::int > 0;
  insert into linkedin_imports (person_id, side, file_hash, free) values (p_person, p_side, p_hash, v_free) returning id into v_id;
  return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', false, 'limit_reached', false, 'free', v_free, 'import_id', v_id);
end $$;
revoke all on function dela_linkedin_import_begin(uuid, text, text) from public, anon, authenticated;

-- No draft was made (the file was refused, the AI failed, the import was refused at the end): the held place is given
-- back, so the failed run is not counted and a claimed free import is free again. Only a waiting row of this member
-- and side is ever removed; a finished import stays. Safe to call twice.
create or replace function dela_linkedin_import_cancel(p_person uuid, p_side text, p_id uuid) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_n int;
begin
  if p_person is null or p_id is null then return jsonb_build_object('ok', true, 'removed', 0); end if;
  perform dela_linkedin_import_lock(p_person, p_side);
  delete from linkedin_imports where id = p_id and person_id = p_person and side = p_side and done_at is null;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'removed', v_n);
end $$;
revoke all on function dela_linkedin_import_cancel(uuid, text, uuid) from public, anon, authenticated;

-- A draft exists: complete the held place p_id. Permission is checked again at this moment, one import at a time for
-- a member and side. The same file a second time (two clicks, the page sending twice) returns the first answer and
-- counts nothing more. When the held place is gone (given back by a second request with the same file, or older than
-- its 10 minutes), a place is taken now, and the day's limit is checked again: a refusal here tells the api to give
-- the member's Dela AI actions back.
-- p_free: the api ran this import as a free one. It is recorded as free only when the held place claimed the free
-- import (or, with no held place, while one is left).
-- p_own_key: the draft was written on the member's own AI key. That costs Lawfecta nothing, so it is recorded as not
-- free with 0 actions and the free import is still left (AI review of step 141, Payments 4).
-- p_actions: the Dela AI actions it used (recorded as 0 when free or on the member's own key).
-- p_name_ticked: the name in the file differed and the member ticked "This is my own LinkedIn profile".
drop function if exists dela_linkedin_import_done(uuid, text, text, text, boolean, int, jsonb);
create or replace function dela_linkedin_import_done(p_person uuid, p_side text, p_id uuid, p_hash text, p_kind text, p_free boolean, p_own_key boolean,
  p_actions int, p_name_ticked boolean, p_answer jsonb) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_why text; st jsonb; k linkedin_imports; r linkedin_imports; v_free boolean; v_actions int;
begin
  if length(coalesce(p_hash, '')) < 32 or coalesce(p_kind, '') not in ('pdf', 'text') or p_answer is null or jsonb_typeof(p_answer) <> 'object' then
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  v_why := dela_linkedin_import_why(p_person, p_side);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  perform dela_linkedin_import_lock(p_person, p_side);
  select * into k from linkedin_imports where person_id = p_person and side = p_side and file_hash = p_hash and answer is not null
    and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if k.id is not null then
    -- Counted already: a held place of this request's own, if another one exists, is given back
    delete from linkedin_imports where id = p_id and person_id = p_person and side = p_side and done_at is null;
    return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', true, 'answer', k.answer);
  end if;
  select * into r from linkedin_imports where id = p_id and person_id = p_person and side = p_side and file_hash = p_hash and done_at is null for update;
  if r.id is not null and not dela_linkedin_import_live(r) then
    delete from linkedin_imports where id = r.id;
    r := null;
  end if;
  if r.id is null then
    st := dela_linkedin_import_state(p_person, p_side);
    if (st->>'used_today')::int >= (st->>'per_day')::int then return jsonb_build_object('ok', false, 'reason', 'import_daily_limit', 'per_day', (st->>'per_day')::int); end if;
    v_free := coalesce(p_free, false) and (st->>'free_left')::int > 0;
  else
    v_free := r.free;
  end if;
  if coalesce(p_own_key, false) then v_free := false; end if;
  v_actions := case when v_free or coalesce(p_own_key, false) then 0 else greatest(coalesce(p_actions, 0), 0) end;
  if r.id is null then
    insert into linkedin_imports (person_id, side, file_hash, kind, free, actions, answer, name_ticked, done_at)
      values (p_person, p_side, p_hash, p_kind, v_free, v_actions, p_answer, coalesce(p_name_ticked, false), now());
  else
    update linkedin_imports set kind = p_kind, free = v_free, actions = v_actions, answer = p_answer, name_ticked = coalesce(p_name_ticked, false), done_at = now() where id = r.id;
  end if;
  return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', false, 'free', v_free, 'actions', v_actions);
end $$;
revoke all on function dela_linkedin_import_done(uuid, text, uuid, text, text, boolean, boolean, int, boolean, jsonb) from public, anon, authenticated;
