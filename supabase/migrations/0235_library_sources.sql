-- Step 109b: DELA suggests the area, source files by area, one search (docs/briefs/step-109b-library-ai-area-sources.md,
-- plan docs/briefs/step-109-library-plan.md, Stacey's handoff docs/reviews/library-2026-12-08/handoff.txt, acceleration mode).
-- One switch, library_sources (created off; it works only with library_areas on). Five settings. One append-only table
-- (playbook_sources: the files a draft was actually made from), two playbook columns (DELA's reason, and the two areas
-- when DELA was unsure), and functions: which files may be a source, the source picker list, recording what was used,
-- the "Sources" card, DELA's area suggestion, and the Library search.
-- Additive and safe to run twice. With the switch off nothing members see changes. One line is added to
-- dela_pb_draft_purge by the 0225 pattern, so a never-saved draft that is deleted takes its source records with it.

insert into feature_switches (key, label, gate) values
  ('library_sources', 'Library: DELA suggests the area, source files by area, search inside files (step 109b; needs library_areas)', 'Stacey reviews it on the test site (step 109b)')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('library.source_suggestions', '3', 'Source files DELA suggests once an area is chosen', 'Library', 'files', 'C', 'Stacey 2026-12-08 (Library handoff: at most three suggestions)',
   'The best matches in the chosen area, before the member searches. "Find more in this area" shows the rest. 0: no suggestions; "Find more in this area" still works.'),
  ('library.source_max', '3', 'Source files a member can choose for one draft', 'Library', 'files', 'C', 'Stacey 2026-12-08 (Library handoff: up to three selected files for this release)',
   'A request with more is refused. The server checks each file again when DELA drafts. 0 turns source files off: the page shows no file picker and a request with files is refused.'),
  ('library.source_page', '10', 'Files on one page of "Find more in this area"', 'Library', 'files', 'R', 'Claude 2026-12-09 (step 109b brief, acceleration mode)',
   'A short list with pages, as the handoff asks.'),
  ('library.search_max', '50', 'Results in each group (Playbooks, Files) of one Library search', 'Library', 'results', 'R', 'Claude 2026-12-09 (step 109b brief, acceleration mode)',
   'More matches show "More results: add a word to narrow the search".'),
  ('ai.credits.area', '0', 'DELA actions for one area suggestion', 'Library', 'credits', 'R', 'Claude 2026-12-09 (step 109b brief, question 1: it rides on a draft the member already pays for)',
   'Lawfecta''s key only. 0 means the suggestion is free; nothing is reserved or counted. Nothing on the member''s own key.'),
  ('library.area_suggest_daily', '20', 'Times one person may click "Ask DELA to suggest an area" in a day on Lawfecta''s key', 'Library', 'suggestions', 'R', 'Claude 2026-12-09 (step 109b review: the free suggestion needs a cap)',
   'Counted per person per day (UTC). The suggestion made with a new draft is not counted. Members on their own key have no cap.'),
  ('library.area_wait_seconds', '20', 'Longest wait for DELA''s area answer', 'Library', 'seconds', 'R', 'Claude 2026-12-09 (step 109b review)',
   'After this the draft is kept without an area and the member chooses one.')
on conflict (key) do nothing;

-- DELA's area suggestion is logged in ai_usage as its own task: 'area' with a new draft, 'area_ask' when the member asks
alter table ai_usage drop constraint if exists ai_usage_task_check;
alter table ai_usage add constraint ai_usage_task_check check (task in ('chat', 'file', 'voice', 'key_test', 'client_check', 'conduct_review', 'milestone_check', 'review_check', 'dispute_draft', 'guide', 'area', 'area_ask'));

-- ---------- Columns and table ----------

alter table playbooks add column if not exists area_reason text;
alter table playbooks add column if not exists area_options text[] not null default '{}';
-- The playbook's change time just before DELA's own area answer (the first of several in a row). A person's area change
-- made from a page that loaded before DELA answered is not refused as stale when DELA's answer is the only change since.
alter table playbooks add column if not exists area_ai_before timestamptz;

-- The files a draft was actually made from: one row per playbook version and file (all versions of a file are one group).
-- The name and the area at that moment are kept, so the record still reads after the file is renamed, moved or deleted.
create table if not exists playbook_sources (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  playbook_id uuid not null references playbooks(id),
  version int not null check (version >= 1),
  file_id uuid not null references files(id),
  file_group uuid not null,
  file_name text not null,
  area_at_use text references library_area_catalog(key),
  used_by uuid not null references people(id),
  used_at timestamptz not null default now(),
  request_id text not null default '',
  unique (playbook_id, version, file_group)
);
create index if not exists playbook_sources_pb on playbook_sources (playbook_id, used_at desc);
alter table playbook_sources enable row level security;
revoke all on playbook_sources from anon, authenticated;
-- Append-only. Only the purge of a never-saved draft (dela_pb_draft_purge) may remove its rows.
drop trigger if exists playbook_sources_append_only on playbook_sources;
create trigger playbook_sources_append_only before update or delete on playbook_sources for each row execute function dela_no_change_unless_purge();

-- ---------- Small helpers ----------

-- A typed text for LIKE: % _ and the backslash are literal (used with escape '\')
create or replace function dela_like_escape(p text) returns text language sql immutable as $$
  select replace(replace(replace(coalesce(p, ''), '\', '\\'), '%', '\%'), '_', '\_')
$$;

-- The words of a task (title and description) that rank source files: lowercase, letters and digits, 3 or more long,
-- without a short list of common words
create or replace function dela_lib_task_words(p_task text) returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct w), '{}') from regexp_split_to_table(lower(left(coalesce(p_task, ''), 4000)), '[^a-z0-9]+') w
  where length(w) >= 3 and w <> all (array['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'when', 'what', 'your', 'our', 'are', 'was', 'were',
    'will', 'how', 'who', 'all', 'any', 'can', 'has', 'have', 'had', 'its', 'not', 'but', 'you', 'per', 'via', 'each', 'use', 'using', 'then', 'than',
    'them', 'they', 'their', 'there', 'about', 'after', 'before', 'over', 'out', 'new', 'one', 'two', 'get', 'set', 'make', 'need', 'needs', 'must',
    'should', 'would', 'could', 'may', 'also', 'only', 'other', 'some', 'such', 'more', 'most', 'very', 'just', 'like', 'every', 'which', 'while',
    'where', 'process', 'step', 'steps', 'file', 'files', 'pdf', 'docx', 'txt', 'doc'])
$$;

-- A file type in words, and a short use cue for the source picker (no AI)
create or replace function dela_lib_file_kind(p_ext text) returns text language sql immutable as $$
  select case lower(coalesce(p_ext, '')) when 'docx' then 'Word document' when 'pdf' then 'PDF' when 'txt' then 'Text' when 'md' then 'Text'
    when 'csv' then 'Spreadsheet (CSV)' when 'png' then 'Image' when 'jpg' then 'Image' else upper(coalesce(p_ext, '')) end
$$;
create or replace function dela_lib_file_cue(p_ext text) returns text language sql immutable as $$
  select case lower(coalesce(p_ext, '')) when 'docx' then 'Word guide' when 'pdf' then 'PDF form' when 'txt' then 'Text notes' when 'md' then 'Text notes'
    when 'csv' then 'Spreadsheet list' when 'png' then 'Image with text' when 'jpg' then 'Image with text' else 'Reference file' end
$$;

-- Every text of a playbook version in one string (the values of its body, in order), for the search
create or replace function dela_lib_body_text(p_body jsonb) returns text language sql immutable as $$
  select coalesce(string_agg(v #>> '{}', E'\n'), '') from jsonb_path_query(coalesce(p_body, '{}'::jsonb), 'strict $.**') v where jsonb_typeof(v) = 'string'
$$;

-- A document text without its formatting marks (lib/documents/marks.ts): pictures read as their caption, videos and links
-- as their words, no stars, underlines, heading or alignment marks, table bars; spaces collapsed. No markup comes out.
create or replace function dela_lib_plain(p text) returns text language sql immutable as $$
  select btrim(regexp_replace(
    replace(replace(
      regexp_replace(regexp_replace(regexp_replace(
        regexp_replace(regexp_replace(regexp_replace(regexp_replace(
          replace(replace(coalesce(p, ''), '\*', chr(1)), '\_', chr(2)),
          '!\[([^]\n]*)\]\(image:[^)\n]*\)', '\1', 'g'),
          '@\[([^]\n]*)\]\([^)\n]*\)', '\1', 'g'),
          '\[([^]\n]*)\]\(https?://[^)\s]*\)', '\1', 'g'),
          '(^|\n)\s*(\{(center|right|justify)\} )?#{2,3} ', '\1', 'g'),
        '\{(center|right|justify)\} ', '', 'g'),
        '\*\*|__|\*', '', 'g'),
        '\|', ' ', 'g'),
      chr(1), '*'), chr(2), '_'),
    '\s+', ' ', 'g'))
$$;

-- About 160 characters of a text around the first place any of the words appears (the start when none does)
create or replace function dela_lib_snippet(p_text text, p_words text[]) returns text language sql immutable as $$
  with t as (select coalesce(p_text, '') as s),
  hit as (select min(strpos(lower(t.s), lower(w))) filter (where strpos(lower(t.s), lower(w)) > 0) as at from t, unnest(coalesce(p_words, '{}')) w)
  select case when length(t.s) <= 160 then t.s
    else (case when greatest(coalesce(hit.at, 1) - 60, 1) > 1 then '...' else '' end)
      || btrim(substr(t.s, greatest(coalesce(hit.at, 1) - 60, 1), 160))
      || (case when greatest(coalesce(hit.at, 1) - 60, 1) + 160 <= length(t.s) then '...' else '' end) end
  from t, hit
$$;

-- ---------- Which files may be a source ----------

-- One place for the rule. '' when the file may be a source for this member, this firm and this area right now;
-- otherwise the reason. The member's own files organisation, a member of it (as on the Files page), a Files-tab file
-- (never one saved from a job, which DELA's AI never reads), the current version, finished its checks ('ready' with the
-- check clear or confirmed by a member, so never held), in this area, the area turned on, and DELA could read its text.
-- Recordings are not files (table recordings) and have no area, so they are never offered here.
create or replace function dela_lib_source_why(p_person uuid, p_side text, p_org uuid, p_file uuid, p_area text) returns text language plpgsql stable as $$
declare f files; v_area text := nullif(btrim(lower(coalesce(p_area, ''))), '');
begin
  if v_area is null then return 'no_area'; end if;
  if not exists (select 1 from library_area_catalog where key = v_area) then return 'bad_area'; end if;
  if p_org is null or not dela_lib_side_ok(p_side, p_org) or dela_side_org(p_person, p_side) is distinct from p_org or not dela_file_member(p_person, p_side, p_org) then
    return 'source_gone';
  end if;
  if not dela_lib_area_enabled(p_org, v_area) then return 'area_not_enabled'; end if;
  select * into f from files where id = p_file and org_id = p_org and purpose = 'member';
  if f.id is null or f.status in ('deleted', 'trash', 'refused', 'uploading') or not f.is_current then return 'source_gone'; end if;
  if f.from_job then return 'source_not_usable'; end if;
  if f.status = 'held' or f.check_state = 'flagged' then return 'source_held'; end if;
  if f.status <> 'ready' or f.check_state not in ('clear', 'confirmed') then return 'source_not_ready'; end if;
  if dela_file_area_of(f.group_id) is distinct from v_area then return 'source_other_area'; end if;
  if not exists (select 1 from file_texts t where t.file_id = f.id and btrim(t.body) <> '') then return 'source_unreadable'; end if;
  return '';
end $$;

create or replace function dela_lib_source_ok(p_person uuid, p_side text, p_org uuid, p_file uuid, p_area text) returns boolean language sql stable as $$
  select dela_lib_source_why(p_person, p_side, p_org, p_file, p_area) = ''
$$;

-- A file's name for a refusal, only to someone who may open the firm's files (empty otherwise)
create or replace function dela_lib_source_name(p_person uuid, p_side text, p_org uuid, p_file uuid) returns text language sql stable as $$
  select coalesce((select g.name from files g where g.id = p_file and g.org_id = p_org and g.purpose = 'member' and g.status <> 'deleted'
    and dela_side_org(p_person, p_side) = p_org and dela_file_member(p_person, p_side, p_org)), '')
$$;

-- Text of files the AI may read for a draft, for the side the member is signed in on: dela_pb_file_texts (0015) with the
-- side's own files rule (dela_file_member), so an agency that hires (freelancer side) drafts from its agency's files.
-- Only a Files-tab file (purpose 'member'), its current version, never one saved from a job (DELA's AI never reads those).
-- Used only with library_sources on (app.ts); with it off the old dela_pb_file_texts runs exactly as before. On the
-- attorney side it answers as the old one does for every Files-tab file. null if any file is not usable.
create or replace function dela_pb_file_texts_side(p_person uuid, p_side text, p_files uuid[]) returns jsonb language sql stable as $$
  select case when p_side not in ('attorney', 'freelancer')
              or count(*) filter (where not (f.status = 'ready' and f.check_state in ('clear', 'confirmed') and not f.from_job and f.purpose = 'member' and f.is_current
                and dela_file_member(p_person, p_side, f.org_id))) > 0
              or count(*) < cardinality(p_files) then null
         else coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'text', t.body)), '[]') end
  from files f left join file_texts t on t.file_id = f.id where f.id = any(p_files)
$$;

-- A list of ids without empties and repeats, in the order given
create or replace function dela_uuid_list(p uuid[]) returns uuid[] language sql immutable as $$
  select coalesce(array_agg(u order by o), '{}') from (select u, min(o) as o from unnest(coalesce(p, '{}')) with ordinality t(u, o) where u is not null group by u) z
$$;

-- Source files are off while library.source_max is 0 (the picker, the check and the record all say source_files_off)
create or replace function dela_lib_source_max() returns int language sql stable as $$
  select greatest(dela_int_setting('library.source_max', 3), 0)
$$;

-- The files of a drafting request, checked now: the ones that may be used, and the others with the reason
create or replace function dela_lib_sources_check(p_person uuid, p_side text, p_org uuid, p_files uuid[], p_area text) returns jsonb language plpgsql stable as $$
declare fid uuid; v_why text; v_ok jsonb := '[]'; v_skipped jsonb := '[]';
begin
  if not dela_switch_on('library_sources', p_person) then return jsonb_build_object('ok', false, 'reason', 'sources_off'); end if;
  if cardinality(dela_uuid_list(p_files)) > 0 and dela_lib_source_max() = 0 then return jsonb_build_object('ok', false, 'reason', 'source_files_off'); end if;
  foreach fid in array dela_uuid_list(p_files) loop
    v_why := dela_lib_source_why(p_person, p_side, p_org, fid, p_area);
    if v_why = '' then v_ok := v_ok || to_jsonb(fid);
    else v_skipped := v_skipped || jsonb_build_object('id', fid, 'reason', v_why, 'name', dela_lib_source_name(p_person, p_side, p_org, fid));
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'usable', v_ok, 'skipped', v_skipped);
end $$;

-- The source picker: usable files of one area, for someone who may draft in this Library. With no search and no page,
-- the first library.source_suggestions files (0: none, "Find more in this area" still lists them); otherwise pages of
-- library.source_page, filtered by name. Nothing while library.source_max is 0 (source files off).
-- Order (handoff): how many words of the task are in the file name, Word then PDF before other kinds, newest, name, id.
-- The same rules as dela_lib_source_why, written for the whole set.
create or replace function dela_lib_sources(p_person uuid, p_side text, p_org uuid, p_area text, p_query text, p_task text, p_page int, p_exclude uuid[] default '{}')
returns jsonb language plpgsql stable as $$
declare
  v_role text; v_area text := nullif(btrim(lower(coalesce(p_area, ''))), ''); v_q text := left(btrim(coalesce(p_query, '')), 200);
  v_words text[] := dela_lib_task_words(p_task); v_suggest boolean; v_size int; v_page int; v_total int; v_files jsonb;
begin
  if not dela_switch_on('library_sources', p_person) then return jsonb_build_object('ok', false, 'reason', 'sources_off'); end if;
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  v_role := dela_pb_role(p_person, p_org);
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if v_area is null then return jsonb_build_object('ok', false, 'reason', 'no_area'); end if;
  if not exists (select 1 from library_area_catalog where key = v_area) then return jsonb_build_object('ok', false, 'reason', 'bad_area'); end if;
  if not dela_lib_area_enabled(p_org, v_area) then return jsonb_build_object('ok', false, 'reason', 'area_not_enabled'); end if;
  if dela_lib_source_max() = 0 then return jsonb_build_object('ok', false, 'reason', 'source_files_off'); end if;
  v_suggest := v_q = '' and p_page is null;
  v_size := case when v_suggest then greatest(dela_int_setting('library.source_suggestions', 3), 0) else greatest(dela_int_setting('library.source_page', 10), 1) end;
  v_page := case when v_suggest then 1 else greatest(coalesce(p_page, 1), 1) end;
  -- Files come only from the member's own files organisation (another firm's Library has its own)
  if dela_side_org(p_person, p_side) is distinct from p_org or not dela_file_member(p_person, p_side, p_org) then
    return jsonb_build_object('ok', true, 'area', v_area, 'mode', case when v_suggest then 'suggestions' else 'page' end, 'total', 0, 'page', v_page, 'pages', 0, 'more', false, 'files', '[]'::jsonb);
  end if;
  with e as (
    select f.id, f.name, f.ext, f.updated_at,
      (select count(*) from unnest(v_words) w where strpos(lower(f.name), w) > 0) as score,
      case f.ext when 'docx' then 0 when 'pdf' then 1 else 2 end as kind_rank
    from files f
    where f.org_id = p_org and f.purpose = 'member' and not f.from_job and f.is_current and f.status = 'ready' and f.check_state in ('clear', 'confirmed')
      and dela_file_area_of(f.group_id) = v_area
      and exists (select 1 from file_texts t where t.file_id = f.id and btrim(t.body) <> '')
      and not (f.id = any (coalesce(p_exclude, '{}')))
      and (v_q = '' or f.name ilike '%' || dela_like_escape(v_q) || '%' escape '\')),
  r as (select e.*, row_number() over (order by score desc, kind_rank, updated_at desc, lower(name), id) as rn, count(*) over () as n from e)
  select coalesce(max(n), 0), coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'ext', ext, 'kind', dela_lib_file_kind(ext), 'cue', dela_lib_file_cue(ext),
      'area_key', v_area, 'updated_at', updated_at, 'match', score) order by rn) filter (where rn > (v_page - 1) * v_size and rn <= v_page * v_size), '[]')
  into v_total, v_files from r;
  return jsonb_build_object('ok', true, 'area', v_area, 'mode', case when v_suggest then 'suggestions' else 'page' end, 'total', v_total, 'page', v_page,
    'pages', case when v_size > 0 then ceil(v_total::numeric / v_size)::int else 0 end, 'more', v_total > v_page * v_size, 'files', v_files);
end $$;

-- ---------- What a draft was made from ----------

-- Records the files DELA actually drafted from, for one version of a playbook. Each file is checked again now; one that
-- no longer qualifies is left out and reported. A file is recorded once per version (a retry or double click adds
-- nothing). p_area: the area the files were chosen under (the playbook's own area when empty).
create or replace function dela_pb_sources_add(p_person uuid, p_side text, p_playbook uuid, p_version int, p_files uuid[], p_request text, p_area text default null)
returns jsonb language plpgsql as $$
declare
  x playbooks; v_role text; v_area text; fid uuid; f files; v_why text; n int; v_max int := dela_lib_source_max();
  v_ids uuid[]; v_added jsonb := '[]'; v_kept jsonb := '[]'; v_skipped jsonb := '[]';
begin
  if not dela_switch_on('library_sources', p_person) then return jsonb_build_object('ok', false, 'reason', 'sources_off'); end if;
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  select * into x from playbooks where id = p_playbook for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if x.status = 'trash' then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  if p_version is null or not exists (select 1 from playbook_versions where playbook_id = x.id and version = p_version) then
    return jsonb_build_object('ok', false, 'reason', 'bad_version');
  end if;
  v_ids := dela_uuid_list(p_files);
  if cardinality(v_ids) > 0 and v_max = 0 then return jsonb_build_object('ok', false, 'reason', 'source_files_off'); end if;
  if cardinality(v_ids) > v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_sources', 'max', v_max); end if;
  v_area := coalesce(nullif(btrim(lower(coalesce(p_area, ''))), ''), x.area_key);
  foreach fid in array v_ids loop
    v_why := dela_lib_source_why(p_person, p_side, x.org_id, fid, v_area);
    if v_why <> '' then
      v_skipped := v_skipped || jsonb_build_object('id', fid, 'reason', v_why, 'name', dela_lib_source_name(p_person, p_side, x.org_id, fid));
      continue;
    end if;
    select * into f from files where id = fid;
    insert into playbook_sources (org_id, playbook_id, version, file_id, file_group, file_name, area_at_use, used_by, request_id)
    values (x.org_id, x.id, p_version, f.id, f.group_id, f.name, v_area, p_person, left(coalesce(p_request, ''), 80))
    on conflict (playbook_id, version, file_group) do nothing;
    get diagnostics n = row_count;
    if n > 0 then
      v_added := v_added || to_jsonb(f.id);
      perform dela_audit('member', p_person, 'playbook_source_used', 'playbook', x.id::text, jsonb_build_object('file_id', f.id, 'version', p_version, 'area', v_area));
    else
      v_kept := v_kept || to_jsonb(f.id);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'added', v_added, 'already', v_kept, 'skipped', v_skipped);
end $$;

-- The "Sources" card: the files each version was made from, for anyone who may read the playbook (dela_pb_get's rule).
-- Someone who may not open the firm's files gets the names only: the same own-firm rule as the source picker and the
-- search (the Library's firm is the member's own files organisation on that side, and they are a member of it). A file
-- gone since (trashed, deleted, refused) or held for its check keeps its recorded name and is marked not available.
-- The area at the time shows to editors.
create or replace function dela_pb_sources(p_person uuid, p_playbook uuid) returns jsonb language plpgsql stable as $$
declare p playbooks; v_role text; v_files_ok boolean; v_editor boolean; v_side text;
begin
  if not dela_switch_on('library_sources', p_person) then return jsonb_build_object('ok', false, 'reason', 'sources_off'); end if;
  select * into p from playbooks where id = p_playbook;
  if p.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, p.org_id);
  if v_role is null or p.status = 'deleted' or (p.status = 'trash' and dela_pb_rank(v_role) < 4) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_side := case when dela_is_agency(p.org_id) then 'freelancer' else 'attorney' end;
  v_files_ok := dela_side_org(p_person, v_side) is not distinct from p.org_id and dela_file_member(p_person, v_side, p.org_id);
  v_editor := dela_pb_rank(v_role) >= 3;
  return jsonb_build_object('ok', true, 'files_access', v_files_ok, 'sources', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', case when v_files_ok and cur.id is not null then cur.id end,
      'name', case when v_files_ok and cur.id is not null then cur.name else s.file_name end,
      'version', s.version, 'used_at', s.used_at,
      'area_at_use', case when v_editor then s.area_at_use end,
      'available', v_files_ok and cur.id is not null) order by s.used_at desc, s.version desc, lower(s.file_name)), '[]')
    from playbook_sources s
    -- The file's current version when it can be opened: never one in the trash, deleted, refused or held for its check
    left join lateral (select g.id, g.name from files g where g.group_id = s.file_group and g.org_id = p.org_id and g.is_current
      and g.status not in ('trash', 'deleted', 'refused', 'held', 'uploading') and g.check_state <> 'flagged' limit 1) cur on true
    where s.playbook_id = p.id));
end $$;

-- ---------- DELA's area suggestion ----------

-- A playbook's area as the page shows it (the read rule of dela_pb_get). The two plausible areas only while it has none.
create or replace function dela_pb_area_of(p_person uuid, p_playbook uuid) returns jsonb language plpgsql stable as $$
declare p playbooks; v_role text;
begin
  select * into p from playbooks where id = p_playbook;
  if p.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, p.org_id);
  if v_role is null or p.status = 'deleted' or (p.status = 'trash' and dela_pb_rank(v_role) < 4) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'id', p.id, 'org_id', p.org_id, 'role', v_role, 'status', p.status, 'version', p.current_version,
    'area_key', p.area_key, 'area_method', p.area_method, 'area_reason', case when p.area_method = 'ai' then p.area_reason end,
    'area_options', case when p.area_key is null and p.area_method = 'ai' then to_jsonb(p.area_options) else '[]'::jsonb end, 'updated_at', p.updated_at);
end $$;

-- DELA's answer for a playbook's area. Never replaces a choice a person made (manual or carried) or one carried over
-- from the old categories; only a playbook with no area, or one DELA set, takes it. A clear answer stores an enabled key
-- with DELA's reason. An unsure answer (no key) stores up to two enabled areas to ask about and leaves the area empty
-- (on a playbook that must keep an area, the area stays). Edit access, checked now.
create or replace function dela_pb_area_suggest(p_person uuid, p_side text, p_playbook uuid, p_key text, p_reason text, p_options text[]) returns jsonb language plpgsql as $$
declare x playbooks; v_role text; v_key text := nullif(btrim(lower(coalesce(p_key, ''))), ''); v_reason text; v_opts text[]; v_old text; v_now timestamptz := clock_timestamp();
begin
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  if not dela_switch_on('library_sources', p_person) then return jsonb_build_object('ok', false, 'reason', 'sources_off'); end if;
  select * into x from playbooks where id = p_playbook for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if x.status = 'trash' then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  if x.area_method in ('manual', 'carried', 'migrated') then
    return jsonb_build_object('ok', false, 'reason', 'manual_kept', 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  if v_key is not null then
    if not exists (select 1 from library_area_catalog where key = v_key) then return jsonb_build_object('ok', false, 'reason', 'bad_area'); end if;
    if not dela_lib_area_enabled(x.org_id, v_key) then return jsonb_build_object('ok', false, 'reason', 'area_not_enabled'); end if;
  end if;
  v_reason := nullif(left(btrim(regexp_replace(coalesce(p_reason, ''), '[[:cntrl:]]+', ' ', 'g')), 200), '');
  select coalesce(array_agg(k order by o), '{}') into v_opts from (
    select k, min(o) as o from unnest(coalesce(p_options, '{}')) with ordinality u(k, o)
    where k is not null and exists (select 1 from library_area_catalog c where c.key = u.k) and dela_lib_area_enabled(x.org_id, u.k) group by k order by min(o) limit 2) z;
  v_old := x.area_key;
  if v_key is null and (x.approved_version is not null or x.status not in ('draft', 'in_review')) then v_key := x.area_key; end if;
  -- One change time for the area and the playbook, and the change time before DELA's answers (see dela_pb_area_set)
  update playbooks set area_key = v_key, area_method = 'ai', area_reason = v_reason, area_options = case when v_key is null then v_opts else '{}' end,
    area_ai_before = case when x.area_method = 'ai' and x.area_set_at = x.updated_at and x.area_ai_before is not null then x.area_ai_before else x.updated_at end,
    area_set_at = v_now, updated_at = v_now
  where id = x.id returning * into x;
  perform dela_pb_log(x.id, p_person, 'area_suggested', x.current_version, jsonb_build_object('from', v_old, 'to', v_key, 'method', 'ai'));
  perform dela_audit('member', p_person, 'playbook_area_suggested', 'playbook', x.id::text,
    jsonb_build_object('from', v_old, 'to', v_key, 'method', 'ai', 'options', to_jsonb(x.area_options)));
  return jsonb_build_object('ok', true, 'changed', v_old is distinct from v_key, 'area_key', x.area_key, 'area_method', x.area_method, 'area_reason', x.area_reason,
    'area_options', to_jsonb(x.area_options), 'updated_at', x.updated_at);
end $$;

-- "Ask DELA to suggest an area" on Lawfecta's key: free (ai.credits.area), so it has its own cap. Each ask is recorded
-- here BEFORE DELA is asked (state 'started'), counted and recorded in one locked step (dela_lib_area_ask_start), then
-- marked 'done' or 'failed' (dela_lib_area_ask_end). So asks sent at the same moment cannot pass the cap together. One
-- row per person and request_id (a retry of the same request is never counted twice). Rows are never deleted.
create table if not exists area_asks (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  day date not null,
  request_id text not null check (length(request_id) between 1 and 200),
  state text not null default 'started' check (state in ('started', 'done', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (person_id, request_id)
);
create index if not exists area_asks_day on area_asks (person_id, day);
alter table area_asks enable row level security;
revoke all on area_asks from anon, authenticated;
-- Never deleted; the only change is a started ask becoming done or failed
create or replace function dela_area_asks_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'area_asks rows are never deleted'; end if;
  if old.state <> 'started' or new.state = 'started' or new.id <> old.id or new.person_id <> old.person_id or new.side <> old.side
     or new.day <> old.day or new.request_id <> old.request_id or new.started_at <> old.started_at then
    raise exception 'an area ask only goes from started to done or failed';
  end if;
  return new;
end $$;
drop trigger if exists area_asks_guard on area_asks;
create trigger area_asks_guard before update or delete on area_asks for each row execute function dela_area_asks_guard();

-- '' when the member may ask now; otherwise the reason. At most library.area_suggest_daily asks per person per day (UTC),
-- counted from area_asks (every ask on Lawfecta's key, started, done or failed; the suggestion made with a new draft is
-- not an ask). And none once the member's DELA actions are used up: the same test dela_quota_reserve makes, read only,
-- so nothing is reserved. Members on their own or their firm's key are never asked here (app.ts).
create or replace function dela_lib_area_ask_check(p_person uuid, p_side text) returns jsonb language plpgsql stable as $$
declare v_max int := greatest(dela_int_setting('library.area_suggest_daily', 20), 0); v_n int; f features; v_who uuid; v_period date; v_ver bigint;
  v_enabled boolean; v_limit int; v_used int;
begin
  select count(*) into v_n from area_asks where person_id = p_person and day = (now() at time zone 'utc')::date;
  if v_n >= v_max then return jsonb_build_object('ok', false, 'reason', 'area_suggest_limit', 'limit', v_max); end if;
  select * into f from features where key = 'ai.runs';
  if f.key is null then return jsonb_build_object('ok', true); end if;
  if dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  v_who := dela_quota_subject(p_person, p_side, 'ai.runs');
  v_period := dela_period_start(f.period);
  v_ver := dela_effective_version(v_who, p_side);
  select pf.enabled, pf.quota_limit into v_enabled, v_limit from plan_features pf where pf.plan_version_id = v_ver and pf.feature_key = 'ai.runs';
  if not coalesce(v_enabled, false) then return jsonb_build_object('ok', false, 'reason', 'not_in_plan'); end if;
  if v_limit is null then return jsonb_build_object('ok', true); end if;
  v_limit := v_limit + dela_quota_bonus(v_who, p_side, 'ai.runs', v_period);
  select coalesce(sum(u.used + u.reserved), 0) into v_used from quota_usage u where u.person_id = v_who and u.side = p_side and u.feature_key = 'ai.runs' and u.period_start = v_period;
  if v_used + 1 > v_limit then return jsonb_build_object('ok', false, 'reason', 'no_credits_left'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- One locked step: the same request again returns its row (again: true, nothing counted); otherwise the cap and the
-- DELA actions are checked (dela_lib_area_ask_check) and a 'started' row is recorded. The lock is per person and day,
-- so a second ask waits until the first is recorded and then sees it in the count.
create or replace function dela_lib_area_ask_start(p_person uuid, p_side text, p_request text) returns jsonb language plpgsql as $$
declare v_day date := (now() at time zone 'utc')::date; v_req text := left(btrim(coalesce(p_request, '')), 200); a area_asks; c jsonb;
begin
  if p_person is null or p_side not in ('attorney', 'freelancer') or v_req = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtextextended('dela_area_ask:' || p_person::text || ':' || v_day::text, 0));
  select * into a from area_asks where person_id = p_person and request_id = v_req;
  if a.id is not null then return jsonb_build_object('ok', true, 'again', true, 'id', a.id, 'state', a.state); end if;
  c := dela_lib_area_ask_check(p_person, p_side);
  if not coalesce((c->>'ok')::boolean, false) then return c; end if;
  insert into area_asks (person_id, side, day, request_id) values (p_person, p_side, v_day, v_req) returning * into a;
  return jsonb_build_object('ok', true, 'again', false, 'id', a.id, 'state', a.state);
end $$;

-- A started ask is done (DELA answered) or failed (any problem, a late answer included). Once only.
create or replace function dela_lib_area_ask_end(p_id uuid, p_ok boolean) returns jsonb language plpgsql as $$
declare n int;
begin
  update area_asks set state = case when p_ok then 'done' else 'failed' end, finished_at = now() where id = p_id and state = 'started';
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0);
end $$;

-- ---------- A person's area change after DELA's answer (0233's dela_pb_area_set, one rule added) ----------
-- Unchanged from 0233 except: a manual change is not refused as stale when the only change since the page loaded is
-- DELA's own area answer (area_method 'ai', its change time the playbook's last, and the page's time not older than the
-- playbook just before DELA answered). Every other case keeps the stale check. One change time for the area and the
-- playbook, so that rule can tell DELA's write was the last one.
create or replace function dela_pb_area_set(p_person uuid, p_side text, p_playbook uuid, p_key text, p_expected timestamptz, p_method text default 'manual')
returns jsonb language plpgsql as $$
declare x playbooks; v_role text; v_old text; v_key text := nullif(btrim(coalesce(p_key, '')), ''); v_method text := coalesce(nullif(p_method, ''), 'manual'); v_now timestamptz;
  v_ai_only boolean;
begin
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  if v_method not in ('manual', 'ai', 'carried') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  select * into x from playbooks where id = p_playbook for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if x.status = 'trash' then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  if v_key is not null and not exists (select 1 from library_area_catalog where key = v_key) then return jsonb_build_object('ok', false, 'reason', 'bad_area'); end if;
  -- A carried area (the one chosen on "New playbook") never replaces an area the playbook already has. Checked here, under
  -- the row lock, so a choice made by hand in the same moment is kept.
  if v_method = 'carried' and x.area_key is not null then
    return jsonb_build_object('ok', true, 'changed', false, 'kept', true, 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  -- Saved already (a double click, or the same choice again)
  if x.area_key is not distinct from v_key and (v_method = 'ai' or x.area_method is not distinct from v_method) then
    return jsonb_build_object('ok', true, 'changed', false, 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  if v_method = 'ai' and x.area_method = 'manual' then
    return jsonb_build_object('ok', false, 'reason', 'manual_kept', 'area_key', x.area_key, 'updated_at', x.updated_at);
  end if;
  -- Step 109b: a person's change is not stale when the only change since their page loaded is DELA's own area answer
  -- (the area DELA set is the playbook's last change, and the page saw the playbook as it was before DELA answered)
  v_ai_only := v_method = 'manual' and p_expected is not null and x.area_method = 'ai' and x.area_set_at = x.updated_at
    and x.area_ai_before is not null and p_expected >= x.area_ai_before and p_expected < x.updated_at;
  if not v_ai_only and ((p_expected is null and v_method = 'manual') or (p_expected is not null and p_expected is distinct from x.updated_at)) then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
  end if;
  if v_key is null then
    if x.approved_version is not null or x.status not in ('draft', 'in_review') then return jsonb_build_object('ok', false, 'reason', 'needs_area', 'area_key', x.area_key); end if;
  elsif not dela_lib_area_enabled(x.org_id, v_key) then
    return jsonb_build_object('ok', false, 'reason', 'area_not_enabled', 'area_key', x.area_key);
  end if;
  v_old := x.area_key;
  -- clock_timestamp: two changes in one transaction still get different change times
  v_now := clock_timestamp();
  update playbooks set area_key = v_key, area_method = v_method, area_set_at = v_now, updated_at = v_now,
    area_ai_before = case when v_method <> 'ai' then null when x.area_method = 'ai' and x.area_set_at = x.updated_at and x.area_ai_before is not null then x.area_ai_before else x.updated_at end
  where id = x.id returning * into x;
  perform dela_pb_log(x.id, p_person, 'area_set', x.current_version, jsonb_build_object('from', v_old, 'to', v_key, 'method', v_method));
  perform dela_audit('member', p_person, 'playbook_area_set', 'playbook', x.id::text, jsonb_build_object('from', v_old, 'to', v_key, 'method', v_method));
  return jsonb_build_object('ok', true, 'changed', true, 'area_key', x.area_key, 'area_method', x.area_method, 'updated_at', x.updated_at);
end $$;


-- ---------- One Library search ----------

-- Plain word matching (no AI) over the playbooks this person may see in this Library and, in their own firm, its files.
-- Permissions first: the playbooks searched are only the ids dela_pb_list returns to this person (the Library list's own
-- rule, read from it, so a change to that rule reaches the search too; today it is the firm, never deleted, the trash
-- only for the Library administrator, the same rule as dela_pb_get). Then readers (and anyone without "drafts") search
-- only the approved version of playbooks that have one, never archived or in the trash; an editor who asks for drafts
-- also gets drafts and archived ones. Files: the member's own files organisation, current Files-tab files that finished
-- their checks (ready with the check clear or confirmed, never flagged, pending, held, in the trash or deleted) and never
-- one saved from a job: the source picker's rule (dela_lib_source_why). Every word must appear somewhere in the record.
-- One row per record; at most library.search_max per group.
create or replace function dela_lib_search(p_person uuid, p_side text, p_org uuid, p_query text, p_include_drafts boolean) returns jsonb language plpgsql stable as $$
declare
  v_role text; v_drafts boolean; v_max int := greatest(dela_int_setting('library.search_max', 50), 1); v_q text := left(btrim(coalesce(p_query, '')), 200);
  v_words text[]; v_pats text[]; v_pb jsonb; v_files jsonb; v_pb_n int; v_f_n int; v_files_ok boolean; v_list jsonb; v_seen uuid[];
begin
  if not dela_switch_on('library_sources', p_person) then return jsonb_build_object('ok', false, 'reason', 'search_off'); end if;
  if not dela_switch_on('library_areas', p_person) then return jsonb_build_object('ok', false, 'reason', 'areas_off'); end if;
  v_role := dela_pb_role(p_person, p_org);
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if length(v_q) < 2 then return jsonb_build_object('ok', true, 'query', v_q, 'playbooks', '[]'::jsonb, 'files', '[]'::jsonb, 'more', false); end if;
  select coalesce(array_agg(w order by o), '{}') into v_words from (select w, min(o) as o from regexp_split_to_table(v_q, '\s+') with ordinality t(w, o) where w <> '' group by w order by min(o) limit 8) z;
  select coalesce(array_agg('%' || dela_like_escape(w) || '%'), '{}') into v_pats from unnest(v_words) w;
  v_drafts := coalesce(p_include_drafts, false) and dela_pb_rank(v_role) >= 3;
  v_list := dela_pb_list(p_person, p_org);
  if not coalesce((v_list->>'ok')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select coalesce(array_agg((e->>'id')::uuid), '{}') into v_seen from jsonb_array_elements(coalesce(v_list->'playbooks', '[]'::jsonb)) e;

  with p0 as (
    select p.id, p.title, p.doc_id, p.doc_type, p.area_key, p.status, p.approved_version, p.current_version,
      coalesce(c.label, '') || ' ' || coalesce(p.area_key, '') as area_words,
      dela_lib_plain(coalesce(coalesce(av.body, cv.body)->>'purpose', coalesce(av.body, cv.body)->>'outcome', '')) as purpose,
      btrim(dela_lib_plain(dela_lib_body_text(av.body)) || ' ' || dela_lib_plain(dela_lib_body_text(cv.body))) as content
    from playbooks p
    left join library_area_catalog c on c.key = p.area_key
    left join playbook_versions av on av.playbook_id = p.id and av.version = p.approved_version
    left join playbook_versions cv on v_drafts and cv.playbook_id = p.id and cv.version = p.current_version and p.current_version is distinct from p.approved_version
    where p.org_id = p_org and p.id = any (v_seen)
      and (v_drafts or (p.approved_version is not null and p.status not in ('archived', 'trash')))),
  p1 as (
    select p0.*, case
        when exists (select 1 from unnest(v_pats) x where p0.title ilike x escape '\') then 1
        when exists (select 1 from unnest(v_pats) x where coalesce(p0.doc_id, '') ilike x escape '\') then 2
        when exists (select 1 from unnest(v_pats) x where p0.area_words ilike x escape '\') then 3
        when exists (select 1 from unnest(v_pats) x where p0.purpose ilike x escape '\') then 4
        else 5 end as hit
    from p0
    where not exists (select 1 from unnest(v_pats) x where not ((p0.title || ' ' || coalesce(p0.doc_id, '') || ' ' || p0.area_words || ' ' || p0.purpose || ' ' || p0.content) ilike x escape '\'))),
  p2 as (select p1.*, row_number() over (order by hit, lower(title), id) as rn, count(*) over () as n from p1)
  select coalesce(max(n), 0), coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'doc_id', doc_id, 'doc_type', doc_type, 'area_key', area_key,
      'status', status, 'approved_version', approved_version, 'version', current_version,
      'where', case hit when 1 then 'title' when 2 then 'id' when 3 then 'area' when 4 then 'purpose' else 'content' end,
      'snippet', case when exists (select 1 from unnest(v_pats) x where content ilike x escape '\') then dela_lib_snippet(content, v_words)
        when hit = 4 then dela_lib_snippet(purpose, v_words) else dela_lib_snippet(coalesce(nullif(purpose, ''), content), v_words) end)
      order by rn) filter (where rn <= v_max), '[]')
  into v_pb_n, v_pb from p2;

  v_files_ok := dela_side_org(p_person, p_side) is not distinct from p_org and dela_file_member(p_person, p_side, p_org);
  if v_files_ok then
    with f0 as (
      select f.id, f.name, f.group_id, f.status, f.ext, regexp_replace(coalesce(t.body, ''), '\s+', ' ', 'g') as body
      from files f left join file_texts t on t.file_id = f.id
      where f.org_id = p_org and f.purpose = 'member' and f.is_current and f.status = 'ready' and f.check_state in ('clear', 'confirmed') and not f.from_job),
    f1 as (
      select f0.*, exists (select 1 from unnest(v_pats) x where f0.name ilike x escape '\') as by_name
      from f0 where not exists (select 1 from unnest(v_pats) x where not ((f0.name || ' ' || f0.body) ilike x escape '\'))),
    f2 as (select f1.*, row_number() over (order by (not by_name), lower(name), id) as rn, count(*) over () as n from f1)
    select coalesce(max(n), 0), coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'ext', ext, 'kind', dela_lib_file_kind(ext), 'area_key', dela_file_area_of(group_id),
        'status', status, 'where', case when by_name then 'name' else 'content' end, 'snippet', dela_lib_snippet(body, v_words)) order by rn) filter (where rn <= v_max), '[]')
    into v_f_n, v_files from f2;
  else
    v_f_n := 0; v_files := '[]';
  end if;
  return jsonb_build_object('ok', true, 'query', v_q, 'drafts', v_drafts, 'playbooks', v_pb, 'files', v_files, 'files_shown', v_files_ok,
    'more', v_pb_n > v_max or v_f_n > v_max);
end $$;

-- ---------- The purge of a never-saved draft takes its source records ----------
do $mig$
declare v_src text; v_new text; v_find text := '  delete from playbook_versions where playbook_id = p_playbook;';
begin
  v_src := pg_get_functiondef('dela_pb_draft_purge(uuid)'::regprocedure);
  if position('playbook_sources' in v_src) > 0 then return; end if; -- already applied
  v_new := replace(v_src, v_find, '  delete from playbook_sources where playbook_id = p_playbook;' || chr(10) || v_find);
  if v_new = v_src then raise exception 'dela_pb_draft_purge changed; update 0235'; end if;
  execute v_new;
end $mig$;

-- ---------- Grants ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('dela_like_escape', 'dela_lib_task_words', 'dela_lib_file_kind', 'dela_lib_file_cue', 'dela_lib_body_text',
             'dela_lib_plain', 'dela_lib_snippet', 'dela_pb_file_texts_side', 'dela_lib_source_max', 'dela_lib_area_ask_start', 'dela_lib_area_ask_end', 'dela_area_asks_guard', 'dela_lib_area_ask_check', 'dela_pb_area_set', 'dela_lib_source_why', 'dela_lib_source_name', 'dela_uuid_list', 'dela_lib_sources_check', 'dela_lib_source_ok', 'dela_lib_sources', 'dela_pb_sources_add', 'dela_pb_sources',
             'dela_pb_area_of', 'dela_pb_area_suggest', 'dela_lib_search', 'dela_pb_draft_purge') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
