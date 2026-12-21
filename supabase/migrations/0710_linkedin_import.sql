-- Step 141 (docs/briefs/step-141-import-from-linkedin.md), Stacey 2026-12-21: "Import from LinkedIn". A member uploads
-- the PDF LinkedIn makes of their own profile, or pastes its text, and Dela AI writes a draft of the profile sections
-- for them to review. Freelancers and attorneys both; each side has its own count and nothing mixes.
-- What the database keeps: one row for every import that gave a draft (who, which side, a hash of the file, free or
-- not). The file and its text are never kept. The draft is kept for one day, so the same file sent twice gets the same
-- answer and is counted once; after a day the draft is removed and only the count stays.
-- Additive and safe to run twice: one switch (off), five settings, one table, three functions. Older code never
-- reads any of it.

insert into feature_switches (key, label, gate) values
  ('linkedin_import', 'Import from LinkedIn: freelancers and attorneys fill their profile from their LinkedIn PDF; it takes the place of "Fill from listing"', 'Stacey checks it on the site with the two sample PDFs, then opens it to everyone')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('profile.import_free', '1'::jsonb, 'Import from LinkedIn: imports that use no Dela AI actions, for each member and side', 'Profiles and verification', 'imports', 'R', 'Step 141 brief, question 9 (Stacey 2026-12-21)', 'An attorney workspace and a freelancer workspace each have their own.'),
  ('ai.credits.profile_import', '2'::jsonb, 'Import from LinkedIn: Dela AI actions for each import after the free ones', 'Files and AI', 'actions', 'R', 'Step 141 brief, question 9 (Stacey 2026-12-21)', 'On Lawfecta''s key only. Nothing is counted on the member''s own key.'),
  ('profile.import_per_day', '5'::jsonb, 'Import from LinkedIn: imports a member may make in a day, for each side', 'Profiles and verification', 'a day', 'R', 'Step 141 brief, question 9 (Stacey 2026-12-21)', 'Only imports that gave a draft are counted.'),
  ('profile.import_max_mb', '5'::jsonb, 'Import from LinkedIn: the largest PDF', 'Profiles and verification', 'MB', 'R', 'Step 141 brief (Stacey 2026-12-21)', 'A larger file is refused with the reason.'),
  ('profile.import_max_pages', '15'::jsonb, 'Import from LinkedIn: the most pages a PDF may have', 'Profiles and verification', 'pages', 'R', 'Step 141 brief (Stacey 2026-12-21)', 'A longer file is refused with the reason.')
on conflict (key) do nothing;

-- One row for every import that gave a draft. answer is what the page was sent (the draft and the questions), kept one
-- day for a second request with the same file; then it is set to null. No file and no file text is ever stored.
create table if not exists linkedin_imports (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  file_hash text not null check (length(file_hash) between 32 and 128),
  kind text not null default 'pdf' check (kind in ('pdf', 'text')),
  free boolean not null default false,
  actions int not null default 0 check (actions >= 0),
  answer jsonb,
  created_at timestamptz not null default now()
);
create index if not exists linkedin_imports_person on linkedin_imports (person_id, side, created_at desc);
create index if not exists linkedin_imports_kept on linkedin_imports (created_at) where answer is not null;
alter table linkedin_imports enable row level security;
revoke all on linkedin_imports from public, anon, authenticated;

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
-- costs, and the limits. Changes nothing.
create or replace function dela_linkedin_import_state(p_person uuid, p_side text) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'on', dela_linkedin_import_why(p_person, p_side) = '',
    'free_left', greatest(dela_int_setting('profile.import_free', 1)
      - (select count(*) from linkedin_imports where person_id = p_person and side = p_side and free), 0)::int,
    'cost', greatest(dela_int_setting('ai.credits.profile_import', 2), 0),
    'per_day', greatest(dela_int_setting('profile.import_per_day', 5), 0),
    'used_today', (select count(*) from linkedin_imports where person_id = p_person and side = p_side and created_at > now() - interval '1 day')::int,
    'max_mb', greatest(dela_int_setting('profile.import_max_mb', 5), 1),
    'max_pages', greatest(dela_int_setting('profile.import_max_pages', 15), 1))
$$;
revoke all on function dela_linkedin_import_state(uuid, text) from public, anon, authenticated;

-- A file arrived. Permission is checked now. p_hash is the hash of the file (null when the file was too big to read):
-- the same file from the same member on the same side within a day gets its first answer back ("duplicate"), before
-- the day's limit is looked at. Otherwise: is the day's limit reached, and is this import free?
-- Nothing is counted here. Only dela_linkedin_import_done counts, when a draft exists.
create or replace function dela_linkedin_import_begin(p_person uuid, p_side text, p_hash text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_why text := dela_linkedin_import_why(p_person, p_side); st jsonb; k linkedin_imports;
begin
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  -- Drafts older than a day are removed, everyone's: only the count stays
  update linkedin_imports set answer = null where answer is not null and created_at < now() - interval '1 day';
  st := dela_linkedin_import_state(p_person, p_side);
  if p_hash is not null then
    select * into k from linkedin_imports where person_id = p_person and side = p_side and file_hash = p_hash and answer is not null
      and created_at > now() - interval '1 day' order by created_at desc limit 1;
    if k.id is not null then return st || jsonb_build_object('ok', true, 'duplicate', true, 'answer', k.answer); end if;
  end if;
  return st || jsonb_build_object('ok', true, 'duplicate', false,
    'limit_reached', (st->>'used_today')::int >= (st->>'per_day')::int,
    'free', (st->>'free_left')::int > 0,
    'made', (select count(*) from linkedin_imports where person_id = p_person and side = p_side)::int);
end $$;
revoke all on function dela_linkedin_import_begin(uuid, text, text) from public, anon, authenticated;

-- A draft exists: count the import. Permission and the day's limit are checked again at this moment, one import at a
-- time for a member. The same file a second time (two clicks, the page sending twice) returns the first answer and
-- counts nothing. p_free: this was one of the member's free imports (it is recorded as free only while one is left).
-- p_actions: the Dela AI actions it used (0 when free or on the member's own key).
create or replace function dela_linkedin_import_done(p_person uuid, p_side text, p_hash text, p_kind text, p_free boolean, p_actions int, p_answer jsonb) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_why text; st jsonb; k linkedin_imports; v_free boolean;
begin
  if length(coalesce(p_hash, '')) < 32 or coalesce(p_kind, '') not in ('pdf', 'text') or p_answer is null or jsonb_typeof(p_answer) <> 'object' then
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  v_why := dela_linkedin_import_why(p_person, p_side);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  perform 1 from people where id = p_person for update;
  select * into k from linkedin_imports where person_id = p_person and side = p_side and file_hash = p_hash and answer is not null
    and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if k.id is not null then
    return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', true, 'answer', k.answer);
  end if;
  st := dela_linkedin_import_state(p_person, p_side);
  if (st->>'used_today')::int >= (st->>'per_day')::int then return jsonb_build_object('ok', false, 'reason', 'import_daily_limit', 'per_day', (st->>'per_day')::int); end if;
  v_free := coalesce(p_free, false) and (st->>'free_left')::int > 0;
  insert into linkedin_imports (person_id, side, file_hash, kind, free, actions, answer) values (p_person, p_side, p_hash, p_kind, v_free, greatest(coalesce(p_actions, 0), 0), p_answer);
  return dela_linkedin_import_state(p_person, p_side) || jsonb_build_object('ok', true, 'duplicate', false);
end $$;
revoke all on function dela_linkedin_import_done(uuid, text, text, text, boolean, int, jsonb) from public, anon, authenticated;
