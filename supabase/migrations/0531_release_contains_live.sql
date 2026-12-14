-- Step 132: a release must contain the code already live (docs/briefs/step-132-release-guard.md).
-- AI review 2026-12-14 (GitHub issue 84, Security): nothing stopped a release from dropping code that was live. On
-- 2026-12-13 a release built from an older copy (2c500088) took step 125 off the pages ten minutes after it went live
-- (163f1831); GitHub's compare said "diverged". From here dela_code_release refuses a version that does not contain
-- the live one. The database cannot wait for a web answer inside one call, so the worker asks GitHub (job code_check)
-- and keeps the answer here, tied to the live commit it was asked against. dela_code_go_back is the deliberate way
-- back to an older version, with a written reason. Additive: one table, one setting, eight new functions;
-- dela_code_pull and dela_code_release redefined with the same signatures.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('release.check_minutes', '10', 'Minutes a release waits for GitHub to say whether it contains the live version', 'Releases', 'minutes', 'C', 'Claude 2026-12-14',
    'After this long without an answer the release is refused with could_not_check and a plain reason (GitHub busy, code.repo wrong, or a server function older than step 132).')
on conflict (key) do nothing;

create table if not exists code_ancestry (
  commit text not null check (commit ~ '^[0-9a-f]{40}$'),
  -- The commit the site ran when GitHub was asked
  live text not null check (live ~ '^[0-9a-f]{40}$'),
  -- GitHub's compare of live...commit: ahead and identical contain the live code; unknown means no usable answer
  status text not null check (status in ('ahead', 'identical', 'behind', 'diverged', 'unknown')),
  ahead_by int not null default 0,
  behind_by int not null default 0,
  -- Why the answer is unknown, in plain words
  problem text not null default '',
  checked_at timestamptz not null default now(),
  -- worker: the server asked GitHub; by_hand: the releasing chat asked GitHub itself (dela_code_check_by_hand)
  answered_by text not null default 'worker' check (answered_by in ('worker', 'by_hand')),
  primary key (commit, live)
);
alter table code_ancestry enable row level security;

-- For the server only: GitHub's answer. A new answer replaces the old one (a commit pushed after an "unknown").
create or replace function dela_code_ancestry(p_commit text, p_live text, p_status text, p_ahead int, p_behind int, p_problem text default '') returns void language sql set search_path = public, extensions, pg_temp as $$
  insert into code_ancestry (commit, live, status, ahead_by, behind_by, problem, answered_by) values (p_commit, p_live, p_status, coalesce(p_ahead, 0), coalesce(p_behind, 0), left(coalesce(p_problem, ''), 200), 'worker')
  on conflict (commit, live) do update set status = excluded.status, ahead_by = excluded.ahead_by, behind_by = excluded.behind_by, problem = excluded.problem, answered_by = 'worker', checked_at = now()
$$;
revoke all on function dela_code_ancestry(text, text, text, int, int, text) from public, anon, authenticated;

-- Ask GitHub whether this version contains the version live now. Asked again, it asks again (after a push).
create or replace function dela_code_check(p_commit text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_live text := dela_setting_text('code_version', '');
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  -- A fresh copy that runs no exact commit has nothing to protect
  if v_live !~ '^[0-9a-f]{40}$' or v_live = p_commit then return jsonb_build_object('ok', true, 'status', 'nothing_to_check'); end if;
  perform dela_job_enqueue('code_check', jsonb_build_object('commit', p_commit, 'live', v_live), now(),
    'code_check:' || p_commit || ':' || v_live || ':' || encode(gen_random_bytes(6), 'hex'), null);
  return jsonb_build_object('ok', true, 'status', 'checking', 'live', v_live);
end $$;
revoke all on function dela_code_check(text) from public, anon, authenticated;

-- No answer yet: still waiting, or waited too long. Only the newest check counts, so asking again after a stuck check
-- starts the wait again. A setting that is not a whole number counts as 10 minutes.
create or replace function dela_code_check_wait(p_commit text, p_live text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_last timestamptz; v_status text; v_txt text := btrim(coalesce(dela_setting_text('release.check_minutes', '10'), '')); v_minutes int;
begin
  v_minutes := case when v_txt ~ '^[0-9]{1,4}$' then greatest(1, v_txt::int) else 10 end;
  select created_at, status into v_last, v_status from jobs
  where kind = 'code_check' and payload->>'commit' = p_commit and payload->>'live' = p_live order by created_at desc limit 1;
  if v_last is null then return jsonb_build_object('asked', false); end if;
  if v_status in ('failed', 'dead', 'canceled') or v_last < now() - make_interval(mins => v_minutes) then
    return jsonb_build_object('asked', true, 'stuck', true, 'say', 'GitHub gave no answer in ' || v_minutes || ' minutes: GitHub may be busy, the setting code.repo may be wrong, or the server function may be older than step 132. Fix that, then dela_code_check and release again.');
  end if;
  return jsonb_build_object('asked', true, 'stuck', false);
end $$;
revoke all on function dela_code_check_wait(text, text) from public, anon, authenticated;

-- Replaces 0171: copying a version also asks for the check, so the answer is there when the release is made
create or replace function dela_code_pull(p_commit text, p_migrations text[] default '{}') returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare c code_versions; v_try int;
begin
  if p_commit !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  if not exists (select 1 from code_ancestry where commit = p_commit and live = dela_setting_text('code_version', '') and status <> 'unknown') then perform dela_code_check(p_commit); end if;
  select * into c from code_versions where commit = p_commit for update;
  if c.commit is not null and c.status = 'ready' then return jsonb_build_object('ok', true, 'status', 'ready'); end if;
  insert into code_versions (commit, key) values (p_commit, encode(gen_random_bytes(16), 'hex'))
  on conflict (commit) do update set status = 'pulling', key = excluded.key, files = 0, attempt = code_versions.attempt + 1, todo = null, server_files = '[]', problem = '', started_at = now(), ready_at = null, sealed_at = null
  returning attempt into v_try;
  perform dela_job_enqueue('code_pull', jsonb_build_object('commit', p_commit, 'migrations', to_jsonb(coalesce(p_migrations, '{}'))), now(), 'code_pull:' || p_commit || ':try' || v_try, null);
  return jsonb_build_object('ok', true, 'status', 'pulling');
end $$;
revoke all on function dela_code_pull(text, text[]) from public, anon, authenticated;

-- May this version go live now? The same answer the release gives, and it never switches anything. It may ask GitHub
-- (a code_check job) when no answer is there yet.
create or replace function dela_code_verdict(p_commit text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_was text := dela_setting_text('code_version', ''); a code_ancestry; w jsonb; v_job_at timestamptz; v_job_status text;
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  if dela_setting_text('code.source', 'jsdelivr') = 'storage' and not exists (select 1 from code_versions where commit = p_commit and status = 'ready') then
    return jsonb_build_object('ok', false, 'reason', 'not_copied');
  end if;
  if v_was is not distinct from p_commit then return jsonb_build_object('ok', true, 'same', true, 'live', v_was); end if;
  -- A fresh copy that runs no exact commit has nothing to protect
  if v_was !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', true, 'live', v_was, 'status', 'nothing_to_check'); end if;
  select * into a from code_ancestry where commit = p_commit and live = v_was;
  if a.commit is null then
    w := dela_code_check_wait(p_commit, v_was);
    if (w->>'stuck')::boolean then
      return jsonb_build_object('ok', false, 'reason', 'could_not_check', 'live', v_was, 'say', w->>'say');
    end if;
    if not (w->>'asked')::boolean then perform dela_code_check(p_commit); end if;
    return jsonb_build_object('ok', false, 'reason', 'checking', 'live', v_was,
      'say', 'Checking with GitHub that this version contains the version live now (' || left(v_was, 7) || '). Ask again in a minute.');
  end if;
  if a.status = 'unknown' then
    -- Asked again (after a push, say) and not answered yet: wait for that answer, not the old one (AI review, issue 102)
    select created_at, status into v_job_at, v_job_status from jobs
    where kind = 'code_check' and payload->>'commit' = p_commit and payload->>'live' = v_was order by created_at desc limit 1;
    if v_job_at > a.checked_at and v_job_status in ('queued', 'running', 'delayed') then
      w := dela_code_check_wait(p_commit, v_was);
      if (w->>'stuck')::boolean then
        return jsonb_build_object('ok', false, 'reason', 'could_not_check', 'live', v_was, 'say', w->>'say');
      end if;
      return jsonb_build_object('ok', false, 'reason', 'checking', 'live', v_was,
        'say', 'Checking with GitHub again that this version contains the version live now (' || left(v_was, 7) || '). Ask again in a minute.');
    end if;
    return jsonb_build_object('ok', false, 'reason', 'could_not_check', 'live', v_was,
      'say', 'GitHub gave no usable answer (' || coalesce(nullif(a.problem, ''), 'no reason given') || '), so this version could not be checked against the version live now (' || left(v_was, 7) || '). Fix that, then dela_code_check and release again.');
  end if;
  if a.status not in ('ahead', 'identical') then
    return jsonb_build_object('ok', false, 'reason', 'drops_live', 'live', v_was, 'status', a.status, 'behind_by', a.behind_by,
      'say', 'This version does not contain the version live now (' || left(v_was, 7) || '; GitHub: ' || a.status || ', ' || a.behind_by || ' commits missing). Apply nothing. Merge ' || left(v_was, 7) || ' into the branch, push, pull and release the merge.');
  end if;
  return jsonb_build_object('ok', true, 'live', v_was, 'status', a.status);
end $$;
revoke all on function dela_code_verdict(text) from public, anon, authenticated;

-- Step one of every release, before any database change or server deploy: may this version go live? Changes nothing.
create or replace function dela_code_ready(p_commit text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v jsonb := dela_code_verdict(p_commit);
begin
  if (v->>'ok')::boolean then
    return v || jsonb_build_object('say', 'This version contains the version live now. Apply its database changes, deploy the server function, then dela_code_release.');
  end if;
  return v;
end $$;
revoke all on function dela_code_ready(text) from public, anon, authenticated;

-- The first line of a release's migration step (AI review, issue 102): an error, so nothing is applied, unless the
-- version may go live. The error says why, in the words of dela_code_ready.
create or replace function dela_code_ready_or_stop(p_commit text) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare v jsonb := dela_code_verdict(p_commit);
begin
  if not coalesce((v->>'ok')::boolean, false) then
    raise exception 'Release of % stopped before any change: % (%)', left(coalesce(p_commit, ''), 7), v->>'reason', coalesce(v->>'say', '');
  end if;
end $$;
revoke all on function dela_code_ready_or_stop(text) from public, anon, authenticated;

-- When the server cannot ask GitHub (GitHub refuses it for a long time, or the site went back to a server older than
-- step 132), the releasing chat asks GitHub itself (gh api repos/<code.repo>/compare/<live>...<commit>) and records the
-- answer here exactly as GitHub gave it. It writes a line in Release Control, Activity and tells the owner. GitHub's own
-- answer through the server replaces it if it comes later.
create or replace function dela_code_check_by_hand(p_commit text, p_status text, p_ahead int, p_behind int, p_note text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_live text := dela_setting_text('code_version', ''); v_note text := btrim(coalesce(p_note, '')); v_a int := coalesce(p_ahead, -1); v_b int := coalesce(p_behind, -1);
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  if coalesce(p_status, '') not in ('ahead', 'identical', 'behind', 'diverged') then
    return jsonb_build_object('ok', false, 'reason', 'bad_status', 'say', 'Copy the status GitHub gave: ahead, identical, behind or diverged.');
  end if;
  -- GitHub's numbers always match its status; numbers that do not were not copied from GitHub
  if v_a < 0 or v_b < 0 or (p_status = 'identical' and (v_a <> 0 or v_b <> 0)) or (p_status = 'ahead' and (v_a < 1 or v_b <> 0))
     or (p_status = 'behind' and (v_a <> 0 or v_b < 1)) or (p_status = 'diverged' and (v_a < 1 or v_b < 1)) then
    return jsonb_build_object('ok', false, 'reason', 'bad_numbers', 'say', 'Copy status, ahead_by and behind_by exactly as GitHub gave them.');
  end if;
  if length(v_note) < 10 then
    return jsonb_build_object('ok', false, 'reason', 'note_needed', 'say', 'Write in a sentence why the server could not ask GitHub, and what was asked.');
  end if;
  if v_live !~ '^[0-9a-f]{40}$' or v_live = p_commit then return jsonb_build_object('ok', true, 'status', 'nothing_to_check'); end if;
  insert into code_ancestry (commit, live, status, ahead_by, behind_by, problem, answered_by) values (p_commit, v_live, p_status, v_a, v_b, '', 'by_hand')
  on conflict (commit, live) do update set status = excluded.status, ahead_by = excluded.ahead_by, behind_by = excluded.behind_by, problem = '', answered_by = 'by_hand', checked_at = now();
  insert into audit_log (actor_type, action, object_type, object_id, detail) values ('system', 'release_check_by_hand', 'setting', 'code_version',
    jsonb_build_object('commit', p_commit, 'live', v_live, 'status', p_status, 'ahead_by', v_a, 'behind_by', v_b, 'note', left(v_note, 300)));
  perform dela_alert('health', 'A release check was answered by hand',
    'Dela AI could not ask GitHub itself, so the check of ' || left(p_commit, 7) || ' against the live ' || left(v_live, 7) || ' was answered by hand: ' || p_status || '. The reason given: ' || left(v_note, 300),
    'code_check_by_hand:' || p_commit || ':' || v_live);
  return dela_code_verdict(p_commit);
end $$;
revoke all on function dela_code_check_by_hand(text, text, int, int, text) from public, anon, authenticated;

-- Replaces 0172: the switch to a version. Refused when the version does not contain the version live now.
create or replace function dela_code_release(p_commit text, p_note text default '') returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v jsonb; v_was text;
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  -- One release at a time: a second release waits here, then is judged against the version the first one put live
  perform 1 from settings where key = 'code_version' for update;
  v := dela_code_verdict(p_commit);
  if not (v->>'ok')::boolean then return v; end if;
  if (v->>'same')::boolean then return jsonb_build_object('ok', true, 'code_version', p_commit); end if;
  v_was := dela_setting_text('code_version', '');
  insert into audit_log (actor_type, action, object_type, object_id, detail) values ('system', 'release_version', 'setting', 'code_version',
    jsonb_build_object('from', v_was, 'to', p_commit, 'note', left(coalesce(p_note, ''), 300)) - case when coalesce(p_note, '') = '' then 'note' else '' end);
  update settings set value = to_jsonb(p_commit) where key = 'code_version';
  return jsonb_build_object('ok', true, 'code_version', p_commit);
end $$;
revoke all on function dela_code_release(text, text) from public, anon, authenticated;

-- Going back on purpose to an older version (a release broke something). Only to a version that was live before, or
-- one GitHub says is an older copy of the live one ("behind"). It needs a written reason, writes an override line in
-- Release Control, Activity, and tells the owner.
create or replace function dela_code_go_back(p_commit text, p_note text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_was text; v_note text := btrim(coalesce(p_note, '')); v_drops text; v_before boolean;
begin
  if coalesce(p_commit, '') !~ '^[0-9a-f]{40}$' then return jsonb_build_object('ok', false, 'reason', 'bad_commit'); end if;
  if length(v_note) < 10 then return jsonb_build_object('ok', false, 'reason', 'note_needed', 'say', 'Write why this version goes back, in a sentence.'); end if;
  if dela_setting_text('code.source', 'jsdelivr') = 'storage' and not exists (select 1 from code_versions where commit = p_commit and status = 'ready') then
    return jsonb_build_object('ok', false, 'reason', 'not_copied');
  end if;
  perform 1 from settings where key = 'code_version' for update;
  v_was := dela_setting_text('code_version', '');
  if v_was is not distinct from p_commit then return jsonb_build_object('ok', true, 'code_version', p_commit); end if;
  select status into v_drops from code_ancestry where commit = p_commit and live = v_was;
  -- Was it live before? The Activity list holds every release; lines added afterwards name the short commit
  select exists (select 1 from audit_log where action = 'release_version' and object_id = 'code_version'
    and (detail->>'to' = p_commit or (length(detail->>'to') between 7 and 39 and left(p_commit, length(detail->>'to')) = detail->>'to'))) into v_before;
  if not v_before and v_drops is distinct from 'behind' then
    return jsonb_build_object('ok', false, 'reason', 'not_older', 'live', v_was, 'status', coalesce(v_drops, 'not checked'),
      'say', 'Going back is only to a version that was live before, or an older copy of the version live now. ' ||
        case when v_drops in ('ahead', 'identical') then 'This version contains the live one: release it with dela_code_release.' else 'Merge ' || left(v_was, 7) || ' into the branch and release the merge.' end);
  end if;
  insert into audit_log (actor_type, action, object_type, object_id, detail) values ('system', 'release_version', 'setting', 'code_version',
    jsonb_build_object('from', v_was, 'to', p_commit, 'note', left(v_note, 300), 'override', true, 'drops', coalesce(v_drops, 'not checked')));
  update settings set value = to_jsonb(p_commit) where key = 'code_version';
  perform dela_alert('health', 'Dela AI went back to an older version on purpose',
    'The site now runs ' || left(p_commit, 7) || ' in place of ' || left(v_was, 7) || '. The reason given: ' || left(v_note, 300) || ' Work released after ' || left(p_commit, 7) || ' may be off the pages until it is released again.',
    'code_go_back:' || p_commit || ':' || floor(extract(epoch from clock_timestamp()))::text);
  return jsonb_build_object('ok', true, 'code_version', p_commit, 'override', true);
end $$;
revoke all on function dela_code_go_back(text, text) from public, anon, authenticated;
