-- Step 132: a release must contain the code already live (docs/briefs/step-132-release-guard.md).
-- AI review 2026-12-14 (GitHub issue 84, Security): nothing stopped a release from dropping code that was live. On
-- 2026-12-13 a release built from an older copy (2c500088) took step 125 off the pages ten minutes after it went live
-- (163f1831); GitHub's compare said "diverged". From here dela_code_release refuses a version that does not contain
-- the live one. The database cannot wait for a web answer inside one call, so the worker asks GitHub (job code_check)
-- and keeps the answer here, tied to the live commit it was asked against. dela_code_go_back is the deliberate way
-- back, with a written reason. Additive: one table, three new functions, dela_code_pull and dela_code_release
-- redefined with the same signatures.

create table if not exists code_ancestry (
  commit text not null check (commit ~ '^[0-9a-f]{40}$'),
  -- The commit the site ran when GitHub was asked
  live text not null check (live ~ '^[0-9a-f]{40}$'),
  -- GitHub's compare of live...commit: ahead and identical contain the live code; unknown means GitHub did not know
  status text not null check (status in ('ahead', 'identical', 'behind', 'diverged', 'unknown')),
  ahead_by int not null default 0,
  behind_by int not null default 0,
  checked_at timestamptz not null default now(),
  primary key (commit, live)
);
alter table code_ancestry enable row level security;

-- For the server only: GitHub's answer
create or replace function dela_code_ancestry(p_commit text, p_live text, p_status text, p_ahead int, p_behind int) returns void language sql set search_path = public, extensions, pg_temp as $$
  insert into code_ancestry (commit, live, status, ahead_by, behind_by) values (p_commit, p_live, p_status, coalesce(p_ahead, 0), coalesce(p_behind, 0))
  on conflict (commit, live) do update set status = excluded.status, ahead_by = excluded.ahead_by, behind_by = excluded.behind_by, checked_at = now()
$$;
revoke all on function dela_code_ancestry(text, text, text, int, int) from public, anon, authenticated;

-- Ask GitHub whether this version contains the version live now. Asking twice in one minute asks once.
create or replace function dela_code_check(p_commit text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_live text := dela_setting_text('code_version', '');
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  -- A fresh copy that runs no exact commit has nothing to protect
  if v_live !~ '^[0-9a-f]{40}$' or v_live = p_commit then return jsonb_build_object('ok', true, 'status', 'nothing_to_check'); end if;
  perform dela_job_enqueue('code_check', jsonb_build_object('commit', p_commit, 'live', v_live), now(),
    'code_check:' || p_commit || ':' || v_live || ':' || floor(extract(epoch from clock_timestamp()) / 60)::text, null);
  return jsonb_build_object('ok', true, 'status', 'checking', 'live', v_live);
end $$;
revoke all on function dela_code_check(text) from public, anon, authenticated;

-- Replaces 0171: copying a version also asks for the check, so the answer is there when the release is made
create or replace function dela_code_pull(p_commit text, p_migrations text[] default '{}') returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c code_versions; v_try int;
begin
  if p_commit !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  perform dela_code_check(p_commit);
  select * into c from code_versions where commit = p_commit for update;
  if c.commit is not null and c.status = 'ready' then return jsonb_build_object('ok', true, 'status', 'ready'); end if;
  insert into code_versions (commit, key) values (p_commit, encode(gen_random_bytes(16), 'hex'))
  on conflict (commit) do update set status = 'pulling', key = excluded.key, files = 0, attempt = code_versions.attempt + 1, todo = null, server_files = '[]', problem = '', started_at = now(), ready_at = null, sealed_at = null
  returning attempt into v_try;
  perform dela_job_enqueue('code_pull', jsonb_build_object('commit', p_commit, 'migrations', to_jsonb(coalesce(p_migrations, '{}'))), now(), 'code_pull:' || p_commit || ':try' || v_try, null);
  return jsonb_build_object('ok', true, 'status', 'pulling');
end $$;
revoke all on function dela_code_pull(text, text[]) from public, anon, authenticated;

-- Replaces 0172: the switch to a version. Refused when the version does not contain the version live now.
create or replace function dela_code_release(p_commit text, p_note text default '') returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_was text := dela_setting_text('code_version', ''); a code_ancestry;
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  if dela_setting_text('code.source', 'jsdelivr') = 'storage' and not exists (select 1 from code_versions where commit = p_commit and status = 'ready') then
    return jsonb_build_object('ok', false, 'reason', 'not_copied');
  end if;
  if v_was is not distinct from p_commit then return jsonb_build_object('ok', true, 'code_version', p_commit); end if;
  if v_was ~ '^[0-9a-f]{40}$' then
    select * into a from code_ancestry where commit = p_commit and live = v_was;
    if a.commit is null then
      perform dela_code_check(p_commit);
      return jsonb_build_object('ok', false, 'reason', 'checking', 'live', v_was,
        'say', 'Checking with GitHub that this version contains the version live now (' || left(v_was, 7) || '). Ask again in a minute.');
    end if;
    if a.status = 'unknown' then
      return jsonb_build_object('ok', false, 'reason', 'could_not_check', 'live', v_was,
        'say', 'GitHub did not know this version, so it could not be checked against the version live now (' || left(v_was, 7) || '). Push the commit, then dela_code_check and release again.');
    end if;
    if a.status not in ('ahead', 'identical') then
      return jsonb_build_object('ok', false, 'reason', 'drops_live', 'live', v_was, 'status', a.status, 'behind_by', a.behind_by,
        'say', 'This version does not contain the version live now (' || left(v_was, 7) || '; GitHub: ' || a.status || ', ' || a.behind_by || ' commits missing). Merge ' || left(v_was, 7) || ' into the branch, push, pull and release the merge. To go back on purpose, use dela_code_go_back with the reason.');
    end if;
  end if;
  insert into audit_log (actor_type, action, object_type, object_id, detail) values ('system', 'release_version', 'setting', 'code_version',
    jsonb_build_object('from', v_was, 'to', p_commit, 'note', left(coalesce(p_note, ''), 300)) - case when coalesce(p_note, '') = '' then 'note' else '' end);
  update settings set value = to_jsonb(p_commit) where key = 'code_version';
  return jsonb_build_object('ok', true, 'code_version', p_commit);
end $$;
revoke all on function dela_code_release(text, text) from public, anon, authenticated;

-- Going back on purpose to a version that does not contain the live one (a release broke something). It needs a
-- written reason, writes an override line in Release Control, Activity, and tells the owner.
create or replace function dela_code_go_back(p_commit text, p_note text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_was text := dela_setting_text('code_version', ''); v_note text := btrim(coalesce(p_note, '')); v_drops text;
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  if length(v_note) < 10 then return jsonb_build_object('ok', false, 'reason', 'note_needed', 'say', 'Write why this version goes back, in a sentence.'); end if;
  if dela_setting_text('code.source', 'jsdelivr') = 'storage' and not exists (select 1 from code_versions where commit = p_commit and status = 'ready') then
    return jsonb_build_object('ok', false, 'reason', 'not_copied');
  end if;
  if v_was is not distinct from p_commit then return jsonb_build_object('ok', true, 'code_version', p_commit); end if;
  select status into v_drops from code_ancestry where commit = p_commit and live = v_was;
  insert into audit_log (actor_type, action, object_type, object_id, detail) values ('system', 'release_version', 'setting', 'code_version',
    jsonb_build_object('from', v_was, 'to', p_commit, 'note', left(v_note, 300), 'override', true, 'drops', coalesce(v_drops, 'not checked')));
  update settings set value = to_jsonb(p_commit) where key = 'code_version';
  perform dela_alert('health', 'Dela AI went back to an older version on purpose',
    'The site now runs ' || left(p_commit, 7) || ' in place of ' || left(v_was, 7) || '. The reason given: ' || left(v_note, 300) || ' Work released after ' || left(p_commit, 7) || ' may be off the pages until it is released again.',
    'code_go_back:' || p_commit || ':' || floor(extract(epoch from clock_timestamp()))::text);
  return jsonb_build_object('ok', true, 'code_version', p_commit, 'override', true);
end $$;
revoke all on function dela_code_go_back(text, text) from public, anon, authenticated;
