-- Step 109c: checklists, checklist runs and checklists on gigs (docs/briefs/step-109c-library-checklists.md, plan
-- docs/briefs/step-109-library-plan.md, Stacey's handoff docs/reviews/library-2026-12-08/handoff.txt, acceleration mode).
-- One switch, library_checklists (created off; every function needs library_areas on too). Three settings.
-- A checklist is a playbook record with doc_type 'checklist': areas, versions, review, approval, search and permissions
-- come from the playbook machinery. Its body has items [{id, text, required, role}] with IDs kept across versions.
-- Tables: playbook_checklist_links (the SOP's current link), playbook_checklist_link_approvals (append-only: the link as
-- approved with each SOP approval), checklist_runs, checklist_run_items, checklist_run_history (append-only),
-- gig_checklists (one per gig), and the column milestone_submissions.checklist_open (the warning stored with a submission).
-- Additive and safe to run twice. With the switch off nothing members see changes: nothing is gated, and no route
-- answers differently. A checklist never stands in the way of money: on a job it warns and never blocks.
-- Work keeps the link it was made under: each Team work assignment and each gig pins the approved link of its SOP
-- version when it is made (checklist_link_id), so a later change of the link, approved again, applies to new work only.
-- A monthly engagement gets a month's run when that month is paid, never for a renewal that is not paid.
-- Going back: before going back past this version, turn the switch library_checklists off. The database refuses any
-- save that would change a record's type into or out of "checklist" (dela_ck_version_guard, dela_ck_doc_type_guard),
-- so the older version, which does not know the type, cannot save a checklist as an SOP: its save of a checklist fails
-- and the checklist stays as it was.

insert into feature_switches (key, label, gate) values
  ('library_checklists', 'Library: checklists, checklist runs, checklists linked to SOPs and on gigs (step 109c; needs library_areas)', 'Stacey reviews it on the test site (step 109c)')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('library.checklist_max_items', '100', 'Most items in one checklist', 'Library', 'items', 'C', 'Stacey 2026-12-08 (Library handoff, step 109c brief)',
   'A checklist with more items cannot be approved. DELA keeps items short: one action each.'),
  ('library.checklist_item_max_chars', '200', 'Longest checklist item', 'Library', 'characters', 'C', 'Stacey 2026-12-08 (Library handoff, step 109c brief)',
   'A longer item is flagged by the quality check and blocks approval until it is shortened.'),
  ('ai.credits.milestones_from_checklist', '"same_as_gig_draft"', 'DELA actions for one "Suggest milestones from the checklist"', 'Library', 'credits', 'C',
   'Stacey 2026-12-08 (step 109c brief, question 10: the same as drafting milestones today)',
   'same_as_gig_draft means it costs what the gig draft costs (ai.credits.chat), read when it runs. A number here replaces it. Lawfecta''s key only; nothing is counted on the member''s own key.')
on conflict (key) do nothing;

-- A checklist is a playbook type
alter table playbooks drop constraint if exists playbooks_doc_type_check;
alter table playbooks add constraint playbooks_doc_type_check check (doc_type is null or doc_type in ('policy', 'workflow', 'sop', 'playbook', 'checklist'));

-- A checklist stays a checklist, and nothing else becomes one, whatever code writes the row (an older version after
-- going back, an AI fix, a type change). New records are made in two steps (dela_pb_create writes version 1 with no
-- type yet, then dela_doc_apply sets the type the body has), so a record with no type may get a checklist body only as
-- its first version, and its type may then become "checklist" only when that body is a checklist.
create or replace function dela_ck_version_guard() returns trigger language plpgsql as $$
declare v_type text; v_ck boolean := coalesce(new.body->>'type', '') = 'checklist';
begin
  select doc_type into v_type from playbooks where id = new.playbook_id;
  if v_type = 'checklist' and not v_ck then
    raise exception 'checklist_type_fixed: playbook % is a checklist, so each new version must be a checklist', new.playbook_id;
  end if;
  if v_ck and (v_type is not null and v_type <> 'checklist' or v_type is null and new.version <> 1) then
    raise exception 'checklist_type_fixed: playbook % is not a checklist, so it cannot get a checklist version', new.playbook_id;
  end if;
  return new;
end $$;
drop trigger if exists playbook_versions_checklist_guard on playbook_versions;
create trigger playbook_versions_checklist_guard before insert on playbook_versions for each row execute function dela_ck_version_guard();

create or replace function dela_ck_doc_type_guard() returns trigger language plpgsql as $$
declare v_ck boolean;
begin
  if new.doc_type is not distinct from old.doc_type then return new; end if;
  if old.doc_type = 'checklist' then
    raise exception 'checklist_type_fixed: playbook % is a checklist and cannot become a %', old.id, coalesce(new.doc_type, 'record with no type');
  end if;
  if new.doc_type = 'checklist' and old.doc_type is not null then
    raise exception 'checklist_type_fixed: playbook % is a % and cannot become a checklist', old.id, old.doc_type;
  end if;
  v_ck := coalesce((select body->>'type' from playbook_versions where playbook_id = new.id and version = new.current_version), '') = 'checklist';
  if (new.doc_type = 'checklist') <> v_ck then
    raise exception 'checklist_type_fixed: the type of playbook % must match its current version', old.id;
  end if;
  return new;
end $$;
drop trigger if exists playbooks_checklist_type_guard on playbooks;
create trigger playbooks_checklist_type_guard before update of doc_type on playbooks for each row execute function dela_ck_doc_type_guard();

-- ---------- Tables ----------

-- The SOP's current link to a checklist (one current link per SOP; removed links stay as records).
-- checklist_version is the pinned approved version; null while the checklist has none yet (pinned when the SOP is approved).
create table if not exists playbook_checklist_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  sop_id uuid not null references playbooks(id),
  checklist_id uuid not null references playbooks(id),
  checklist_version int check (checklist_version is null or checklist_version >= 1),
  required boolean not null default false,
  created_by uuid not null references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by uuid references people(id),
  check (sop_id <> checklist_id)
);
create unique index if not exists playbook_checklist_links_current on playbook_checklist_links (sop_id) where removed_at is null;
create index if not exists playbook_checklist_links_ck on playbook_checklist_links (checklist_id);
alter table playbook_checklist_links enable row level security;
revoke all on playbook_checklist_links from anon, authenticated;

-- The link as approved with an SOP version (append-only). The latest row for an SOP version is the one that applies.
create table if not exists playbook_checklist_link_approvals (
  id bigserial primary key,
  org_id uuid not null references organizations(id),
  sop_id uuid not null references playbooks(id),
  sop_version int not null check (sop_version >= 1),
  checklist_id uuid not null references playbooks(id),
  checklist_version int not null check (checklist_version >= 1),
  required boolean not null,
  approved_by uuid not null references people(id),
  approved_at timestamptz not null default now()
);
create index if not exists playbook_checklist_link_approvals_sop on playbook_checklist_link_approvals (sop_id, sop_version, id desc);
create index if not exists playbook_checklist_link_approvals_ck on playbook_checklist_link_approvals (checklist_id);
alter table playbook_checklist_link_approvals enable row level security;
revoke all on playbook_checklist_link_approvals from anon, authenticated;
drop trigger if exists playbook_checklist_link_approvals_append_only on playbook_checklist_link_approvals;
create trigger playbook_checklist_link_approvals_append_only before update or delete on playbook_checklist_link_approvals for each row execute function dela_no_change_unless_purge();

-- One use of a checklist. The items are a snapshot taken at the start, so a later edit cannot change the run.
create table if not exists checklist_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  checklist_id uuid not null references playbooks(id),
  checklist_version int not null check (checklist_version >= 1),
  sop_id uuid references playbooks(id),
  sop_version int,
  kind text not null check (kind in ('assignment', 'standalone', 'job')),
  occurrence_key text not null unique,
  assignment_id uuid references team_assignments(id),
  agreement_id uuid references agreements(id),
  period_id uuid references monthly_periods(id),
  title text not null,
  items jsonb not null default '[]',
  required boolean not null default false,
  state text not null default 'open' check (state in ('open', 'completed')),
  started_by uuid not null references people(id),
  started_at timestamptz not null default now(),
  completed_by uuid references people(id),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists checklist_runs_ck on checklist_runs (checklist_id, started_at desc);
create index if not exists checklist_runs_assignment on checklist_runs (assignment_id) where assignment_id is not null;
create index if not exists checklist_runs_agreement on checklist_runs (agreement_id) where agreement_id is not null;
create index if not exists checklist_runs_period on checklist_runs (period_id) where period_id is not null;
alter table checklist_runs enable row level security;
revoke all on checklist_runs from anon, authenticated;

-- The saved state of each item of a run (one row per item once it was first ticked); revision counts the changes
create table if not exists checklist_run_items (
  run_id uuid not null references checklist_runs(id),
  item_id text not null,
  state text not null check (state in ('open', 'done')),
  revision int not null default 1,
  by_person uuid not null references people(id),
  at timestamptz not null default now(),
  primary key (run_id, item_id)
);
alter table checklist_run_items enable row level security;
revoke all on checklist_run_items from anon, authenticated;

-- Every change of a run, append-only
create table if not exists checklist_run_history (
  id bigserial primary key,
  run_id uuid not null references checklist_runs(id),
  item_id text,
  action text not null check (action in ('started', 'done', 'open', 'completed')),
  revision int,
  person_id uuid not null references people(id),
  at timestamptz not null default now()
);
create index if not exists checklist_run_history_run on checklist_run_history (run_id, id);
alter table checklist_run_history enable row level security;
revoke all on checklist_run_history from anon, authenticated;
drop trigger if exists checklist_run_history_append_only on checklist_run_history;
create trigger checklist_run_history_append_only before update or delete on checklist_run_history for each row execute function dela_no_change_unless_purge();

-- The gig's checklist: one per gig, the pinned approved version, and per item who does it and its milestone (0-based
-- index into the gig's milestone list, or null). Items stay a snapshot of the pinned version.
create table if not exists gig_checklists (
  gig_id uuid primary key references gigs(id),
  org_id uuid not null references organizations(id),
  checklist_id uuid not null references playbooks(id),
  checklist_version int not null check (checklist_version >= 1),
  title text not null,
  items jsonb not null default '[]',
  from_sop boolean not null default false,
  updated_by uuid not null references people(id),
  updated_at timestamptz not null default now()
);
alter table gig_checklists enable row level security;
revoke all on gig_checklists from anon, authenticated;
-- "Suggest milestones from the checklist" running now: the request that claimed it and when (one at a time per gig, so
-- two tabs clicking together spend one DELA action). Never part of what the page compares (updated_at stays).
alter table gig_checklists add column if not exists suggest_request text;
alter table gig_checklists add column if not exists suggest_at timestamptz;

-- The open required freelancer items of the milestone when it was submitted (a warning only, never a block)
alter table milestone_submissions add column if not exists checklist_open jsonb not null default '[]';

-- The approved link (a row of playbook_checklist_link_approvals) a Team work assignment or a gig was made under. Set
-- when the row is made and never changed, so work already assigned keeps its checklist and its "required".
alter table team_assignments add column if not exists checklist_link_id bigint;
alter table gigs add column if not exists checklist_link_id bigint;

-- ---------- Small helpers ----------

-- The switch: library_checklists and library_areas both on for this person
create or replace function dela_ck_on(p_person uuid) returns boolean language sql stable as $$
  select dela_switch_on('library_checklists', p_person) and dela_switch_on('library_areas', p_person)
$$;

-- A verified attorney: the attorney side's verification is "verified" (a license that counts, or the website check),
-- the same answer the profile and the gig posting use
create or replace function dela_ck_verified(p_person uuid) returns boolean language sql stable as $$
  select coalesce(dela_profile_state(p_person, 'attorney')->>'verification', '') = 'verified'
$$;

-- The items of a checklist body, cleaned: [{id, text, required, role}] (an item without id or text is left out)
create or replace function dela_ck_items(p_body jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'text', left(x->>'text', 2000),
      'required', coalesce((x->>'required')::boolean, true), 'role', left(coalesce(x->>'role', ''), 60)) order by n), '[]')
  from jsonb_array_elements(case when jsonb_typeof(p_body->'items') = 'array' then p_body->'items' else '[]' end) with ordinality t(x, n)
  where jsonb_typeof(x) = 'object' and coalesce(x->>'id', '') <> '' and coalesce(btrim(x->>'text'), '') <> ''
$$;

-- The checklist limits, read from Settings in this one place (the api reads them through it too): the most items
-- (library.checklist_max_items) and the longest item (library.checklist_item_max_chars). A setting that is missing or is
-- not a whole number of 1 or more is an error the caller shows plainly (checklist_settings_missing, naming it); no number
-- is typed in here as a backup.
create or replace function dela_ck_limits() returns jsonb language plpgsql stable as $$
declare v_n int; v_c int;
begin
  select case when value #>> '{}' ~ '^[0-9]{1,6}$' then (value #>> '{}')::int end into v_n from settings where key = 'library.checklist_max_items';
  select case when value #>> '{}' ~ '^[0-9]{1,6}$' then (value #>> '{}')::int end into v_c from settings where key = 'library.checklist_item_max_chars';
  if coalesce(v_n, 0) < 1 then return jsonb_build_object('ok', false, 'reason', 'checklist_settings_missing', 'setting', 'library.checklist_max_items'); end if;
  if coalesce(v_c, 0) < 1 then return jsonb_build_object('ok', false, 'reason', 'checklist_settings_missing', 'setting', 'library.checklist_item_max_chars'); end if;
  return jsonb_build_object('ok', true, 'max_items', v_n, 'item_max_chars', v_c);
end $$;

-- The items of one version of a checklist
create or replace function dela_ck_version_items(p_checklist uuid, p_version int) returns jsonb language sql stable as $$
  select coalesce((select dela_ck_items(v.body) from playbook_versions v where v.playbook_id = p_checklist and v.version = p_version), '[]')
$$;

-- The link as approved with an SOP version (the latest approval of that version), or null
create or replace function dela_ck_link_for(p_sop uuid, p_version int) returns playbook_checklist_link_approvals language sql stable as $$
  select * from playbook_checklist_link_approvals where sop_id = p_sop and sop_version = p_version order by id desc limit 1
$$;

-- The link a piece of work was made under (its pinned row), or null: the row must belong to the work's SOP version
create or replace function dela_ck_link_pinned(p_pin bigint, p_sop uuid, p_version int) returns playbook_checklist_link_approvals language sql stable as $$
  select * from playbook_checklist_link_approvals where id = p_pin and sop_id = p_sop and sop_version = p_version
$$;

-- When a Team work assignment or a gig is made from an SOP version: pin the link approved with that version. Never
-- fails the insert it rides on.
create or replace function dela_ck_pin_link() returns trigger language plpgsql as $$
begin
  if new.checklist_link_id is null and new.playbook_id is not null and new.playbook_version is not null then
    new.checklist_link_id := (dela_ck_link_for(new.playbook_id, new.playbook_version)).id;
  end if;
  return new;
exception when others then
  raise warning 'checklist link for % % not pinned: %', tg_table_name, new.id, sqlerrm;
  return new;
end $$;
drop trigger if exists team_assignments_checklist_pin on team_assignments;
create trigger team_assignments_checklist_pin before insert on team_assignments for each row execute function dela_ck_pin_link();
drop trigger if exists gigs_checklist_pin on gigs;
create trigger gigs_checklist_pin before insert on gigs for each row execute function dela_ck_pin_link();

-- A checklist that can be pinned: an approved version, and not archived, in the trash or deleted
create or replace function dela_ck_usable(c playbooks) returns boolean language sql immutable as $$
  select c.id is not null and c.doc_type = 'checklist' and c.approved_version is not null and c.status not in ('archived', 'trash', 'deleted')
$$;

-- An SOP whose current link names a checklist with no approved version (or one archived, in the trash or deleted)
-- cannot be approved: the checklist that blocks, or null
create or replace function dela_ck_link_block(p_sop uuid) returns uuid language sql stable as $$
  select l.checklist_id from playbook_checklist_links l join playbooks c on c.id = l.checklist_id
  where l.sop_id = p_sop and l.removed_at is null and not dela_ck_usable(c)
$$;

-- At approval of an SOP version: a link still waiting for its checklist's approval is pinned now, and the link as
-- approved is recorded for that version
create or replace function dela_ck_link_snapshot(p_sop uuid, p_version int, p_person uuid) returns void language plpgsql as $$
declare l playbook_checklist_links; c playbooks; v_ver int;
begin
  select * into l from playbook_checklist_links where sop_id = p_sop and removed_at is null;
  if l.id is null then return; end if;
  select * into c from playbooks where id = l.checklist_id;
  v_ver := coalesce(l.checklist_version, case when dela_ck_usable(c) then c.approved_version end);
  if v_ver is null then return; end if;
  if l.checklist_version is null then update playbook_checklist_links set checklist_version = v_ver, updated_at = now() where id = l.id; end if;
  insert into playbook_checklist_link_approvals (org_id, sop_id, sop_version, checklist_id, checklist_version, required, approved_by)
  values (l.org_id, p_sop, p_version, l.checklist_id, v_ver, l.required, p_person);
end $$;

-- ---------- Linking a checklist to an SOP ----------

-- One function for the four buttons: 'set' (Add checklist, Change checklist), 'required' (Require checklist for
-- completion), 'newer' (Use newer version), 'remove' (Remove checklist). An editor of the SOP's Library. A change on an
-- approved SOP sends it back to draft (like any edit), so the next approval carries the new link. Same change twice:
-- ok with changed false.
create or replace function dela_ck_link(p_person uuid, p_side text, p_sop uuid, p_action text, p_checklist uuid, p_required boolean) returns jsonb language plpgsql as $$
declare x playbooks; c playbooks; l playbook_checklist_links; v_role text; v_ver int; v_detail jsonb;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into x from playbooks where id = p_sop for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if coalesce(x.doc_type, '') <> 'sop' then return jsonb_build_object('ok', false, 'reason', 'sop_only'); end if;
  if x.status in ('archived', 'trash') then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  select * into l from playbook_checklist_links where sop_id = x.id and removed_at is null for update;
  if p_action = 'set' then
    select * into c from playbooks where id = p_checklist;
    if c.id is null or c.org_id <> x.org_id or c.status in ('deleted', 'trash') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if coalesce(c.doc_type, '') <> 'checklist' then return jsonb_build_object('ok', false, 'reason', 'not_a_checklist'); end if;
    if c.status = 'archived' then return jsonb_build_object('ok', false, 'reason', 'checklist_archived'); end if;
    if l.id is not null and l.checklist_id = c.id and (p_required is null or p_required = l.required) then
      return jsonb_build_object('ok', true, 'changed', false, 'link', dela_ck_link_json(x.id));
    end if;
    if l.id is not null and l.checklist_id = c.id then
      update playbook_checklist_links set required = p_required, updated_at = now() where id = l.id;
    else
      if l.id is not null then update playbook_checklist_links set removed_at = now(), removed_by = p_person, updated_at = now() where id = l.id; end if;
      insert into playbook_checklist_links (org_id, sop_id, checklist_id, checklist_version, required, created_by)
      values (x.org_id, x.id, c.id, c.approved_version, coalesce(p_required, case when l.id is not null then l.required else false end), p_person);
    end if;
    v_detail := jsonb_build_object('checklist_id', c.id, 'checklist_title', c.title, 'checklist_version', c.approved_version);
  elsif p_action = 'required' then
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
    if p_required is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    if l.required = p_required then return jsonb_build_object('ok', true, 'changed', false, 'link', dela_ck_link_json(x.id)); end if;
    update playbook_checklist_links set required = p_required, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', l.checklist_id, 'required', p_required);
  elsif p_action = 'newer' then
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
    select * into c from playbooks where id = l.checklist_id;
    if not dela_ck_usable(c) then return jsonb_build_object('ok', false, 'reason', 'checklist_not_approved'); end if;
    if l.checklist_version is not distinct from c.approved_version then return jsonb_build_object('ok', true, 'changed', false, 'link', dela_ck_link_json(x.id)); end if;
    update playbook_checklist_links set checklist_version = c.approved_version, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', c.id, 'from_version', l.checklist_version, 'checklist_version', c.approved_version);
  elsif p_action = 'remove' then
    if l.id is null then return jsonb_build_object('ok', true, 'changed', false, 'link', null); end if;
    update playbook_checklist_links set removed_at = now(), removed_by = p_person, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', l.checklist_id);
  else
    return jsonb_build_object('ok', false, 'reason', 'bad_action');
  end if;
  update playbooks set status = case when status in ('approved', 'in_review') then 'draft' else status end, updated_at = now() where id = x.id;
  perform dela_pb_log(x.id, p_person, 'checklist_' || case p_action when 'set' then 'linked' when 'required' then 'required_set' when 'newer' then 'newer_version' else 'removed' end, x.current_version, v_detail);
  perform dela_audit('member', p_person, 'checklist_link_' || p_action, 'playbook', x.id::text, v_detail);
  return jsonb_build_object('ok', true, 'changed', true, 'link', dela_ck_link_json(x.id), 'status', (select status from playbooks where id = x.id));
end $$;

-- The SOP's current link as the page shows it (null without one)
create or replace function dela_ck_link_json(p_sop uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('checklist_id', c.id, 'title', c.title, 'checklist_version', l.checklist_version, 'latest_approved', c.approved_version,
    'newer', c.approved_version is not null and l.checklist_version is not null and c.approved_version > l.checklist_version,
    'pending', l.checklist_version is null, 'required', l.required, 'checklist_status', c.status, 'area_key', c.area_key, 'updated_at', l.updated_at,
    'items', jsonb_array_length(case when l.checklist_version is null then '[]' else dela_ck_version_items(c.id, l.checklist_version) end))
  from playbook_checklist_links l join playbooks c on c.id = l.checklist_id where l.sop_id = p_sop and l.removed_at is null
$$;

-- What a reader below editor rank may see of a Library record: one with an approved version, not archived or in the
-- trash (the rule of Library search for non-editors). Titles of drafts and records waiting for review stay with editors.
create or replace function dela_ck_reader_sees(p playbooks) returns boolean language sql immutable as $$
  select p.id is not null and p.approved_version is not null and p.status not in ('archived', 'trash', 'deleted')
$$;

-- An SOP's link for its page: the current link (what the next approval carries) and the one approved with the
-- approved version. A reader below editor rank gets only the approved link (the current one may name a draft checklist
-- and is what editors are still changing).
create or replace function dela_ck_link_get(p_person uuid, p_side text, p_sop uuid) returns jsonb language plpgsql stable as $$
declare x playbooks; v_role text; a playbook_checklist_link_approvals;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into x from playbooks where id = p_sop;
  v_role := dela_pb_role(p_person, x.org_id);
  if x.id is null or v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if x.approved_version is not null then a := dela_ck_link_for(x.id, x.approved_version); end if;
  return jsonb_build_object('ok', true, 'may_edit', dela_pb_rank(v_role) >= 3 and x.doc_type = 'sop' and x.status not in ('archived', 'trash'),
    'link', case when dela_pb_rank(v_role) >= 3 then dela_ck_link_json(x.id) end,
    'approved', case when a.id is null then null else jsonb_build_object('checklist_id', a.checklist_id, 'title', (select title from playbooks where id = a.checklist_id),
      'checklist_version', a.checklist_version, 'required', a.required, 'sop_version', a.sop_version, 'items', dela_ck_version_items(a.checklist_id, a.checklist_version)) end);
end $$;

-- The approved checklists of a Library a link or a gig can pick, the given area first
create or replace function dela_ck_choices(p_person uuid, p_side text, p_org uuid, p_area text) returns jsonb language plpgsql stable as $$
declare v_role text;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  v_role := dela_pb_role(p_person, p_org);
  if (v_role is null and not dela_client_role(p_person, p_side, p_org)) or not dela_lib_side_ok(p_side, p_org) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'checklists', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'area_key', c.area_key, 'approved_version', c.approved_version,
      'items', jsonb_array_length(dela_ck_version_items(c.id, c.approved_version))) order by (c.area_key is not distinct from nullif(p_area, '')) desc, lower(c.title)), '[]')
    from playbooks c where c.org_id = p_org and dela_ck_usable(c)));
end $$;

-- The SOPs that link to a checklist (currently, or as approved), the ones this reader may open. A reader below editor
-- rank gets only approved SOPs whose approved version links to it, with the link as approved (never a draft's title,
-- and never a link editors are still changing); a checklist that is itself a draft shows them nothing.
create or replace function dela_ck_sops_linking(p_person uuid, p_side text, p_checklist uuid) returns jsonb language plpgsql stable as $$
declare c playbooks; v_role text;
begin
  select * into c from playbooks where id = p_checklist;
  v_role := dela_pb_role(p_person, c.org_id);
  if c.id is null or v_role is null or not dela_lib_side_ok(p_side, c.org_id) then return '[]'; end if;
  if dela_pb_rank(v_role) < 3 then
    if not dela_ck_reader_sees(c) then return '[]'; end if;
    return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'doc_id', s.doc_id,
        'required', a.required, 'checklist_version', a.checklist_version) order by lower(s.title)), '[]')
      from playbooks s cross join lateral (select * from dela_ck_link_for(s.id, s.approved_version) z) a
      where s.org_id = c.org_id and s.doc_type = 'sop' and dela_ck_reader_sees(s) and a.checklist_id = c.id);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'doc_id', s.doc_id,
      'required', coalesce(l.required, a.required), 'checklist_version', coalesce(l.checklist_version, a.checklist_version)) order by lower(s.title)), '[]')
    from playbooks s
    left join playbook_checklist_links l on l.sop_id = s.id and l.removed_at is null and l.checklist_id = c.id
    left join lateral (select * from dela_ck_link_for(s.id, s.approved_version) z) a on s.approved_version is not null and a.checklist_id = c.id
    where s.org_id = c.org_id and s.doc_type = 'sop' and (l.id is not null or a.id is not null)
      and s.status <> 'deleted' and (s.status <> 'trash' or dela_pb_rank(v_role) >= 4));
end $$;

-- ---------- Checklist runs ----------

-- What this person is to a run: 'assignee', 'assigner' (Team work), 'starter' (a standalone run), 'reader' (an editor
-- or administrator of the Library), 'freelancer' or 'client' (a job), or '' (nothing: not_found)
create or replace function dela_ck_run_access(p_person uuid, p_side text, r checklist_runs) returns text language plpgsql stable as $$
declare v_role text; v_t text; v_a text;
begin
  if r.id is null then return ''; end if;
  if r.kind = 'job' then
    v_a := dela_agreement_role(p_person, p_side, r.agreement_id);
    return case v_a when 'attorney' then 'client' when 'freelancer' then 'freelancer' else '' end;
  end if;
  v_role := dela_pb_role(p_person, r.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, r.org_id) then return ''; end if;
  if r.kind = 'assignment' then
    v_t := dela_team_role(p_person, r.assignment_id);
    if v_t <> '' then return v_t; end if;
  elsif r.started_by = p_person then return 'starter';
  end if;
  return case when dela_pb_rank(v_role) >= 3 then 'reader' else '' end;
end $$;

-- May this person tick this item of the run (the reason when not): a job's freelancer ticks the freelancer's items,
-- its client the firm's items; Team work's assignee and a standalone run's starter tick the run's items; an item marked
-- "Attorney only" only a verified attorney of the firm who may see the run
create or replace function dela_ck_tick_refusal(p_person uuid, p_side text, r checklist_runs, p_access text, p_item jsonb) returns text language sql stable as $$
  select case
    when r.kind = 'job' and p_access = 'freelancer' then case when coalesce(p_item->>'scope', 'firm') = 'freelancer' then '' else 'not_found' end
    when r.kind = 'job' and p_access = 'client' and coalesce(p_item->>'scope', 'firm') <> 'firm' then 'freelancer_item'
    when p_item->>'role' = 'attorney_only' then case when p_side = 'attorney' and dela_ck_verified(p_person) then '' else 'attorney_only' end
    when r.kind = 'job' then case when p_access = 'client' then '' else 'not_allowed' end
    when r.kind = 'assignment' then case when p_access = 'assignee' then '' else 'assignee_only' end
    else case when p_access = 'starter' then '' else 'not_allowed' end end
$$;

-- The milestones a job run counts against (the agreement's, or the month's for a monthly engagement), in order
create or replace function dela_ck_run_milestones(r checklist_runs) returns setof milestones language sql stable as $$
  select m.* from milestones m where m.agreement_id = r.agreement_id
    and ((r.period_id is null and m.period_id is null) or m.period_id = r.period_id) order by m.seq
$$;

-- The run's milestones as [{k, id, status}]: k is the 0-based place by seq among all of them, canceled ones included,
-- so canceling one never renumbers the others. The server and the page count the same way.
create or replace function dela_ck_run_ms(r checklist_runs) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('k', z.k, 'id', z.id, 'status', z.status) order by z.k), '[]')
  from (select m.id, m.status, (row_number() over (order by m.seq) - 1)::int as k from dela_ck_run_milestones(r) m) z
$$;

-- The 0-based milestone an item counts under: its own, when that milestone exists and is not canceled. Otherwise null,
-- and the item shows under "Not under a milestone" (never moved to another milestone, never hidden).
create or replace function dela_ck_place(p_item jsonb, p_ms jsonb) returns int language sql immutable as $$
  select case when jsonb_typeof(p_item->'milestone') = 'number'
    and exists (select 1 from jsonb_array_elements(p_ms) m where (m->>'k')::numeric = (p_item->>'milestone')::numeric and m->>'status' <> 'canceled')
    then (p_item->>'milestone')::numeric::int end
$$;

-- A run as a page shows it to this person. A job's freelancer never gets the firm's items.
create or replace function dela_ck_run_json(p_person uuid, p_side text, r checklist_runs, p_access text) returns jsonb language plpgsql stable as $$
declare v_items jsonb; v_prog jsonb := null; v_ms jsonb := '[]'; v_names jsonb;
begin
  if r.kind = 'job' then v_ms := dela_ck_run_ms(r); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'text', x->>'text', 'required', coalesce((x->>'required')::boolean, true), 'role', coalesce(x->>'role', ''),
      'scope', x->'scope', 'milestone', x->'milestone', 'place', case when r.kind = 'job' then dela_ck_place(x, v_ms) end,
      'state', coalesce(ri.state, 'open'), 'revision', coalesce(ri.revision, 0),
      'by', (select display_name from people where id = ri.by_person), 'at', ri.at,
      'may_tick', r.state = 'open' and dela_ck_tick_refusal(p_person, p_side, r, p_access, x) = '') order by n), '[]')
  into v_items
  from jsonb_array_elements(r.items) with ordinality t(x, n)
  left join checklist_run_items ri on ri.run_id = r.id and ri.item_id = x->>'id'
  where p_access <> 'freelancer' or x->>'scope' = 'freelancer';
  if r.kind = 'job' then
    select coalesce(jsonb_agg(jsonb_build_object('seq', m.seq, 'milestone_id', m.id, 'title', m.title, 'status', m.status, 'index', m.k,
        'done', (select count(*) from jsonb_array_elements(r.items) x left join checklist_run_items ri on ri.run_id = r.id and ri.item_id = x->>'id'
                 where x->>'scope' = 'freelancer' and dela_ck_place(x, v_ms) = m.k and ri.state = 'done'),
        'total', (select count(*) from jsonb_array_elements(r.items) x where x->>'scope' = 'freelancer' and dela_ck_place(x, v_ms) = m.k)) order by m.seq), '[]')
    into v_prog from (select z.*, (row_number() over (order by z.seq) - 1)::int as k from dela_ck_run_milestones(r) z) m where m.status <> 'canceled';
  end if;
  v_names := jsonb_build_object('started_by', (select display_name from people where id = r.started_by), 'completed_by', (select display_name from people where id = r.completed_by));
  return jsonb_build_object('id', r.id, 'kind', r.kind, 'title', r.title, 'checklist_id', r.checklist_id, 'checklist_version', r.checklist_version,
    'sop_id', r.sop_id, 'sop_version', r.sop_version, 'assignment_id', r.assignment_id, 'agreement_id', r.agreement_id,
    'period_n', (select n from monthly_periods where id = r.period_id), 'required', r.required, 'state', r.state,
    'started_by', v_names->'started_by', 'started_at', r.started_at, 'completed_by', v_names->'completed_by', 'completed_at', r.completed_at, 'access', p_access,
    'may_complete', r.kind <> 'job' and r.state = 'open' and p_access in ('assignee', 'starter'),
    'items', v_items, 'done', (select count(*) from jsonb_array_elements(v_items) i where i->>'state' = 'done'), 'total', jsonb_array_length(v_items),
    'firm', case when r.kind = 'job' and p_access = 'client' then jsonb_build_object(
      'done', (select count(*) from jsonb_array_elements(v_items) i where i->>'scope' = 'firm' and i->>'state' = 'done'),
      'total', (select count(*) from jsonb_array_elements(v_items) i where i->>'scope' = 'firm')) end,
    'progress', v_prog);
end $$;

-- Start (or resume) a run: from Team work (p_kind 'assignment', p_ref the assignment) or straight from an approved
-- checklist (p_kind 'standalone', p_ref the checklist; request_id makes the click idempotent). One run per
-- occurrence: a second start answers the same run with duplicate true.
create or replace function dela_ck_run_start(p_person uuid, p_side text, p_kind text, p_ref uuid, p_request_id text) returns jsonb language plpgsql as $$
declare a team_assignments; c playbooks; l playbook_checklist_link_approvals; r checklist_runs; v_key text; v_role text; v_t text; v_id uuid;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  if p_kind = 'assignment' then
    select * into a from team_assignments where id = p_ref;
    v_t := dela_team_role(p_person, p_ref);
    -- Still a member of the firm (a removed team member keeps no access to old Team work), on the firm's side
    if a.id is null or v_t = '' or dela_pb_role(p_person, a.org_id) is null or not dela_lib_side_ok(p_side, a.org_id) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    l := dela_ck_link_pinned(a.checklist_link_id, a.playbook_id, a.playbook_version);
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
    v_key := 'assignment:' || a.id;
    select * into r from checklist_runs where occurrence_key = v_key;
    if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'run', dela_ck_run_json(p_person, p_side, r, dela_ck_run_access(p_person, p_side, r))); end if;
    if v_t <> 'assignee' then return jsonb_build_object('ok', false, 'reason', 'assignee_only'); end if;
    if a.status in ('canceled', 'declined', 'done') then return jsonb_build_object('ok', false, 'reason', 'not_now', 'status', a.status); end if;
    -- The pinned version's items never change, so work assigned under it starts its run even when the checklist was
    -- archived or moved to the trash since (a required checklist never blocks that work for good)
    select * into c from playbooks where id = l.checklist_id;
    insert into checklist_runs (org_id, checklist_id, checklist_version, sop_id, sop_version, kind, occurrence_key, assignment_id, title, items, required, started_by)
    values (a.org_id, c.id, l.checklist_version, a.playbook_id, a.playbook_version, 'assignment', v_key, a.id, c.title, dela_ck_version_items(c.id, l.checklist_version), l.required, p_person)
    on conflict (occurrence_key) do nothing returning id into v_id;
  elsif p_kind = 'standalone' then
    if length(coalesce(p_request_id, '')) < 1 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    select * into c from playbooks where id = p_ref;
    v_role := dela_pb_role(p_person, c.org_id);
    if c.id is null or v_role is null or not dela_lib_side_ok(p_side, c.org_id) or c.status = 'deleted' or (c.status = 'trash' and dela_pb_rank(v_role) < 4) or coalesce(c.doc_type, '') <> 'checklist' then
      return jsonb_build_object('ok', false, 'reason', 'not_found');
    end if;
    v_key := 'standalone:' || c.id || ':' || p_person || ':' || left(p_request_id, 80);
    select * into r from checklist_runs where occurrence_key = v_key;
    if r.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'run', dela_ck_run_json(p_person, p_side, r, dela_ck_run_access(p_person, p_side, r))); end if;
    if c.approved_version is null then return jsonb_build_object('ok', false, 'reason', 'checklist_not_approved'); end if;
    if c.status in ('archived', 'trash') then return jsonb_build_object('ok', false, 'reason', 'checklist_archived'); end if;
    insert into checklist_runs (org_id, checklist_id, checklist_version, kind, occurrence_key, title, items, started_by)
    values (c.org_id, c.id, c.approved_version, 'standalone', v_key, c.title, dela_ck_version_items(c.id, c.approved_version), p_person)
    on conflict (occurrence_key) do nothing returning id into v_id;
  else
    return jsonb_build_object('ok', false, 'reason', 'bad_kind');
  end if;
  if v_id is null then
    select * into r from checklist_runs where occurrence_key = v_key;
    return jsonb_build_object('ok', true, 'duplicate', true, 'run', dela_ck_run_json(p_person, p_side, r, dela_ck_run_access(p_person, p_side, r)));
  end if;
  insert into checklist_run_history (run_id, action, person_id) values (v_id, 'started', p_person);
  perform dela_audit('member', p_person, 'checklist_run_started', 'checklist_run', v_id::text, jsonb_build_object('kind', p_kind, 'checklist_id', c.id));
  select * into r from checklist_runs where id = v_id;
  return jsonb_build_object('ok', true, 'run', dela_ck_run_json(p_person, p_side, r, dela_ck_run_access(p_person, p_side, r)));
end $$;

-- A run, for anyone who may see it
create or replace function dela_ck_run_get(p_person uuid, p_side text, p_run uuid) returns jsonb language plpgsql stable as $$
declare r checklist_runs; v_access text;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into r from checklist_runs where id = p_run;
  v_access := dela_ck_run_access(p_person, p_side, r);
  if v_access = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'run', dela_ck_run_json(p_person, p_side, r, v_access));
end $$;

-- Tick or untick one item. p_state is the wanted state ('done' or 'open'); p_revision the item's revision the page
-- saw. The same state again: ok with changed false. Another revision: stale, with the saved state. Each change is a
-- new history line. A completed run is read-only.
create or replace function dela_ck_item_set(p_person uuid, p_side text, p_run uuid, p_item text, p_state text, p_revision int) returns jsonb language plpgsql as $$
declare r checklist_runs; v_access text; x jsonb; ri checklist_run_items; v_why text; a agreements; v_rev int;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  if p_state not in ('done', 'open') then return jsonb_build_object('ok', false, 'reason', 'bad_state'); end if;
  select * into r from checklist_runs where id = p_run for update;
  v_access := dela_ck_run_access(p_person, p_side, r);
  if v_access = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select e into x from jsonb_array_elements(r.items) e where e->>'id' = p_item limit 1;
  if x is null or (v_access = 'freelancer' and coalesce(x->>'scope', 'firm') <> 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into ri from checklist_run_items where run_id = r.id and item_id = p_item;
  if r.state = 'completed' then return jsonb_build_object('ok', false, 'reason', 'run_completed', 'item', dela_ck_item_json(r.id, p_item)); end if;
  if r.kind = 'job' then
    select * into a from agreements where id = r.agreement_id;
    if a.status in ('canceled', 'completed') then return jsonb_build_object('ok', false, 'reason', 'job_closed', 'item', dela_ck_item_json(r.id, p_item)); end if;
  end if;
  v_why := dela_ck_tick_refusal(p_person, p_side, r, v_access, x);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if coalesce(ri.state, 'open') = p_state then return jsonb_build_object('ok', true, 'changed', false, 'item', dela_ck_item_json(r.id, p_item)); end if;
  if p_revision is distinct from coalesce(ri.revision, 0) then return jsonb_build_object('ok', false, 'reason', 'stale', 'item', dela_ck_item_json(r.id, p_item)); end if;
  insert into checklist_run_items (run_id, item_id, state, revision, by_person, at) values (r.id, p_item, p_state, 1, p_person, now())
  on conflict (run_id, item_id) do update set state = excluded.state, revision = checklist_run_items.revision + 1, by_person = excluded.by_person, at = excluded.at
  returning revision into v_rev;
  insert into checklist_run_history (run_id, item_id, action, revision, person_id) values (r.id, p_item, p_state, v_rev, p_person);
  update checklist_runs set updated_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'changed', true, 'item', dela_ck_item_json(r.id, p_item));
end $$;

-- One item's saved state
create or replace function dela_ck_item_json(p_run uuid, p_item text) returns jsonb language sql stable as $$
  select jsonb_build_object('id', p_item, 'state', coalesce(ri.state, 'open'), 'revision', coalesce(ri.revision, 0),
    'by', (select display_name from people where id = ri.by_person), 'at', ri.at)
  from (select 1) one left join checklist_run_items ri on ri.run_id = p_run and ri.item_id = p_item
$$;

-- The first required item still open in a run, in the checklist's order (null when none)
create or replace function dela_ck_next_open(p_run uuid, p_items jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object('id', x->>'id', 'text', x->>'text')
  from jsonb_array_elements(p_items) with ordinality t(x, n)
  left join checklist_run_items ri on ri.run_id = p_run and ri.item_id = x->>'id'
  where coalesce((x->>'required')::boolean, true) and coalesce(ri.state, 'open') <> 'done' order by n limit 1
$$;

-- "Complete checklist": one transaction; refused while a required item is open (it names the first one). A job's
-- checklist has no completion: the milestone review closes the work.
create or replace function dela_ck_run_complete(p_person uuid, p_side text, p_run uuid) returns jsonb language plpgsql as $$
declare r checklist_runs; v_access text; v_next jsonb;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into r from checklist_runs where id = p_run for update;
  v_access := dela_ck_run_access(p_person, p_side, r);
  if v_access = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.kind = 'job' then return jsonb_build_object('ok', false, 'reason', 'not_for_jobs'); end if;
  if r.state = 'completed' then return jsonb_build_object('ok', true, 'duplicate', true, 'run', dela_ck_run_json(p_person, p_side, r, v_access)); end if;
  if v_access not in ('assignee', 'starter') then return jsonb_build_object('ok', false, 'reason', case when r.kind = 'assignment' then 'assignee_only' else 'not_allowed' end); end if;
  v_next := dela_ck_next_open(r.id, r.items);
  if v_next is not null then return jsonb_build_object('ok', false, 'reason', 'required_open', 'item', v_next); end if;
  update checklist_runs set state = 'completed', completed_by = p_person, completed_at = now(), updated_at = now() where id = r.id returning * into r;
  insert into checklist_run_history (run_id, action, person_id) values (r.id, 'completed', p_person);
  perform dela_audit('member', p_person, 'checklist_run_completed', 'checklist_run', r.id::text, jsonb_build_object('checklist_id', r.checklist_id, 'kind', r.kind));
  return jsonb_build_object('ok', true, 'run', dela_ck_run_json(p_person, p_side, r, v_access));
end $$;

-- The checklist's own page: the SOPs linking to it (the ones the reader may open), whether a new run can start, and
-- the past runs this person may see (Team work and standalone runs; job runs live on their job pages)
create or replace function dela_ck_page(p_person uuid, p_side text, p_checklist uuid) returns jsonb language plpgsql stable as $$
declare c playbooks; v_role text; v_lim jsonb;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into c from playbooks where id = p_checklist;
  v_role := dela_pb_role(p_person, c.org_id);
  if c.id is null or v_role is null or not dela_lib_side_ok(p_side, c.org_id) or c.status = 'deleted' or (c.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if coalesce(c.doc_type, '') <> 'checklist' then return jsonb_build_object('ok', false, 'reason', 'not_a_checklist'); end if;
  v_lim := dela_ck_limits();
  if not (v_lim->>'ok')::boolean then return v_lim; end if;
  -- agency: an agency's Library is on the freelancer side, where nobody records an "Attorney only" item, so its editor
  -- does not offer that choice
  return jsonb_build_object('ok', true, 'may_start', dela_ck_usable(c) and c.status <> 'archived', 'agency', coalesce(dela_is_agency(c.org_id), false),
    'max_items', v_lim->'max_items', 'item_max_chars', v_lim->'item_max_chars',
    'sops', dela_ck_sops_linking(p_person, p_side, c.id),
    'runs', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'state', r.state, 'checklist_version', r.checklist_version,
        'started_by', (select display_name from people where id = r.started_by), 'started_at', r.started_at, 'completed_at', r.completed_at,
        'assignment_title', (select title from team_assignments where id = r.assignment_id),
        'done', (select count(*) from checklist_run_items ri where ri.run_id = r.id and ri.state = 'done'), 'total', jsonb_array_length(r.items)) order by r.started_at desc), '[]')
      from (select * from checklist_runs r0 where r0.checklist_id = c.id and r0.kind <> 'job' and dela_ck_run_access(p_person, p_side, r0) <> '' order by r0.started_at desc limit 50) r));
end $$;

-- The checklist of one Team work assignment: whether its SOP version has one, required or not, and the run if started
create or replace function dela_ck_assignment(p_person uuid, p_side text, p_assignment uuid) returns jsonb language plpgsql stable as $$
declare a team_assignments; l playbook_checklist_link_approvals; r checklist_runs; v_t text;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into a from team_assignments where id = p_assignment;
  v_t := dela_team_role(p_person, p_assignment);
  if a.id is null or v_t = '' or dela_pb_role(p_person, a.org_id) is null or not dela_lib_side_ok(p_side, a.org_id) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  l := dela_ck_link_pinned(a.checklist_link_id, a.playbook_id, a.playbook_version);
  if l.id is null then return jsonb_build_object('ok', true, 'has_checklist', false); end if;
  select * into r from checklist_runs where occurrence_key = 'assignment:' || a.id;
  -- The same rule as the gate and "Start checklist": the pinned version, whatever became of the Library checklist since
  return jsonb_build_object('ok', true, 'has_checklist', true, 'checklist_id', l.checklist_id, 'title', coalesce(r.title, (select title from playbooks where id = l.checklist_id)),
    'checklist_version', l.checklist_version, 'required', l.required,
    'may_start', r.id is null and v_t = 'assignee' and a.status not in ('canceled', 'declined', 'done'),
    'run', case when r.id is null then null else jsonb_build_object('id', r.id, 'state', r.state, 'completed_at', r.completed_at,
      'done', (select count(*) from checklist_run_items ri where ri.run_id = r.id and ri.state = 'done'), 'total', jsonb_array_length(r.items)) end);
end $$;

-- The gate on Team work: with the switch on for the person acting and a required checklist on the SOP version, the
-- assignment is not marked done (submitted, or approved) until its run is completed. Null when nothing stands in the way.
create or replace function dela_ck_gate(p_person uuid, p_assignment uuid) returns jsonb language plpgsql stable as $$
declare a team_assignments; l playbook_checklist_link_approvals; r checklist_runs;
begin
  if not dela_ck_on(p_person) then return null; end if;
  select * into a from team_assignments where id = p_assignment;
  l := dela_ck_link_pinned(a.checklist_link_id, a.playbook_id, a.playbook_version);
  if l.id is null or not l.required then return null; end if;
  select * into r from checklist_runs where occurrence_key = 'assignment:' || a.id;
  if r.state = 'completed' then return null; end if;
  return jsonb_build_object('ok', false, 'reason', 'checklist_open', 'run_id', r.id,
    'item', case when r.id is null then (select jsonb_build_object('id', x->>'id', 'text', x->>'text') from jsonb_array_elements(dela_ck_version_items(l.checklist_id, l.checklist_version)) with ordinality t(x, n)
      where coalesce((x->>'required')::boolean, true) order by n limit 1) else dela_ck_next_open(r.id, r.items) end);
end $$;

-- ---------- Checklists on gigs ----------

-- The gig's checklist for a person who manages the gig; refusals for the others
create or replace function dela_ck_gig_ctx(p_person uuid, p_side text, p_gig uuid) returns text language sql stable as $$
  select case when not dela_ck_on(p_person) then 'checklists_off'
    when not exists (select 1 from gigs g where g.id = p_gig) or not dela_gig_client(p_person, p_side, p_gig) then 'not_found'
    when exists (select 1 from agreements a where a.gig_id = p_gig and a.signed_at is not null) then 'gig_signed' else '' end
$$;

create or replace function dela_ck_gig_json(p_gig uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('checklist_id', gc.checklist_id, 'checklist_version', gc.checklist_version, 'title', gc.title, 'from_sop', gc.from_sop, 'updated_at', gc.updated_at,
    'items', gc.items, 'freelancer_items', (select count(*) from jsonb_array_elements(gc.items) x where x->>'scope' = 'freelancer'),
    'newer', (select c.approved_version > gc.checklist_version from playbooks c where c.id = gc.checklist_id and dela_ck_usable(c)))
  from gig_checklists gc where gc.gig_id = p_gig
$$;

-- Attach a checklist while the gig has no signed agreement: any approved checklist of the gig's firm, or (p_checklist
-- null) the one linked to the gig's SOP version. Items marked "Attorney only" stay with the firm; the others start in
-- the freelancer's scope, with no milestone. The same checklist and version again: ok with changed false.
create or replace function dela_ck_gig_attach(p_person uuid, p_side text, p_gig uuid, p_checklist uuid) returns jsonb language plpgsql as $$
declare g gigs; c playbooks; l playbook_checklist_link_approvals; gc gig_checklists; v_why text; v_ver int; v_items jsonb;
begin
  select * into g from gigs where id = p_gig for update;
  v_why := dela_ck_gig_ctx(p_person, p_side, p_gig);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  -- The link the gig was made under (pinned when the gig was made from its SOP version)
  l := dela_ck_link_pinned(g.checklist_link_id, g.playbook_id, g.playbook_version);
  if p_checklist is null then
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_linked_checklist'); end if;
    select * into c from playbooks where id = l.checklist_id;
    v_ver := l.checklist_version;
    if c.status in ('archived', 'trash', 'deleted') then return jsonb_build_object('ok', false, 'reason', 'checklist_archived'); end if;
  else
    select * into c from playbooks where id = p_checklist;
    if c.id is null or c.org_id <> g.org_id or c.status in ('trash', 'deleted') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if coalesce(c.doc_type, '') <> 'checklist' then return jsonb_build_object('ok', false, 'reason', 'not_a_checklist'); end if;
    if c.status = 'archived' then return jsonb_build_object('ok', false, 'reason', 'checklist_archived'); end if;
    if c.approved_version is null then return jsonb_build_object('ok', false, 'reason', 'checklist_not_approved'); end if;
    v_ver := c.approved_version;
  end if;
  select * into gc from gig_checklists where gig_id = g.id for update;
  if gc.gig_id is not null and gc.checklist_id = c.id and gc.checklist_version = v_ver then
    return jsonb_build_object('ok', true, 'changed', false, 'checklist', dela_ck_gig_json(g.id));
  end if;
  select coalesce(jsonb_agg(x || jsonb_build_object('scope', case when x->>'role' = 'attorney_only' then 'firm' else 'freelancer' end, 'milestone', null) order by n), '[]')
  into v_items from jsonb_array_elements(dela_ck_version_items(c.id, v_ver)) with ordinality t(x, n);
  -- "linked to this playbook" stays true when the same checklist is chosen by hand (its newer version, for example)
  insert into gig_checklists (gig_id, org_id, checklist_id, checklist_version, title, items, from_sop, updated_by, updated_at)
  values (g.id, g.org_id, c.id, v_ver, c.title, v_items, p_checklist is null or l.checklist_id is not distinct from c.id, p_person, clock_timestamp())
  on conflict (gig_id) do update set checklist_id = excluded.checklist_id, checklist_version = excluded.checklist_version, title = excluded.title, items = excluded.items,
    from_sop = excluded.from_sop, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform dela_audit('member', p_person, 'gig_checklist_attached', 'gig', g.id::text, jsonb_build_object('checklist_id', c.id, 'checklist_version', v_ver, 'from_sop', p_checklist is null));
  return jsonb_build_object('ok', true, 'changed', true, 'checklist', dela_ck_gig_json(g.id));
end $$;

-- Who does each item ("freelancer" or "firm") and its milestone (0-based index into the gig's milestone list, or null).
-- p_items [{id, scope?, milestone?}]: a key left out keeps the value; milestone null clears it. p_expected is the
-- updated_at the page last saw (null skips the check); another one answers stale with the saved checklist.
create or replace function dela_ck_gig_update(p_person uuid, p_side text, p_gig uuid, p_items jsonb, p_expected timestamptz) returns jsonb language plpgsql as $$
declare gc gig_checklists; v_why text; u jsonb; v_items jsonb; v_changed boolean; v_status text;
begin
  select status into v_status from gigs where id = p_gig for update;
  v_why := dela_ck_gig_ctx(p_person, p_side, p_gig);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  select * into gc from gig_checklists where gig_id = p_gig for update;
  if gc.gig_id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
  if jsonb_typeof(p_items) <> 'array' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if p_expected is not null and date_trunc('milliseconds', p_expected) <> date_trunc('milliseconds', gc.updated_at) then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'checklist', dela_ck_gig_json(p_gig));
  end if;
  for u in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(u) <> 'object' or not exists (select 1 from jsonb_array_elements(gc.items) x where x->>'id' = u->>'id') then return jsonb_build_object('ok', false, 'reason', 'unknown_item'); end if;
    if u ? 'scope' and coalesce(u->>'scope', '') not in ('freelancer', 'firm') then return jsonb_build_object('ok', false, 'reason', 'bad_scope'); end if;
    if u ? 'milestone' and jsonb_typeof(u->'milestone') <> 'null' and (jsonb_typeof(u->'milestone') <> 'number' or (u->>'milestone')::numeric <> floor((u->>'milestone')::numeric)
       or (u->>'milestone')::numeric < 0 or (u->>'milestone')::numeric > 99) then
      return jsonb_build_object('ok', false, 'reason', 'bad_milestone');
    end if;
  end loop;
  select coalesce(jsonb_agg(z order by n), '[]') into v_items from (
    select n, case when y->>'role' = 'attorney_only' or y->>'scope' = 'firm' then jsonb_set(jsonb_set(y, '{scope}', '"firm"'), '{milestone}', 'null') else y end as z
    from (select n, x
        || case when uu.w ? 'scope' then jsonb_build_object('scope', uu.w->>'scope') else '{}' end
        || case when uu.w ? 'milestone' then jsonb_build_object('milestone', case when jsonb_typeof(uu.w->'milestone') = 'null' then null else ((uu.w->>'milestone')::numeric)::int end) else '{}' end as y
      from jsonb_array_elements(gc.items) with ordinality t(x, n)
      left join lateral (select e as w from jsonb_array_elements(p_items) e where e->>'id' = x->>'id' limit 1) uu on true) s) q;
  v_changed := v_items is distinct from gc.items;
  -- Once the gig is posted, freelancers applied for a scope: it is never emptied (removing the whole checklist before
  -- anyone signs stays allowed)
  if v_changed and coalesce(v_status, 'draft') <> 'draft' and not exists (select 1 from jsonb_array_elements(v_items) x where x->>'scope' = 'freelancer') then
    return jsonb_build_object('ok', false, 'reason', 'checklist_no_scope', 'checklist', dela_ck_gig_json(p_gig));
  end if;
  if v_changed then
    update gig_checklists set items = v_items, updated_by = p_person, updated_at = clock_timestamp() where gig_id = p_gig;
  end if;
  return jsonb_build_object('ok', true, 'changed', v_changed, 'checklist', dela_ck_gig_json(p_gig));
end $$;

create or replace function dela_ck_gig_remove(p_person uuid, p_side text, p_gig uuid) returns jsonb language plpgsql as $$
declare v_why text; gc gig_checklists;
begin
  perform 1 from gigs where id = p_gig for update;
  v_why := dela_ck_gig_ctx(p_person, p_side, p_gig);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  delete from gig_checklists where gig_id = p_gig returning * into gc;
  if gc.gig_id is null then return jsonb_build_object('ok', true, 'changed', false); end if;
  perform dela_audit('member', p_person, 'gig_checklist_removed', 'gig', p_gig::text, jsonb_build_object('checklist_id', gc.checklist_id));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- "Suggest milestones from the checklist", claimed in one locked step before DELA runs: the same checks as a change
-- (the manager, before signing, the page's copy not old), then one request at a time per gig. Another request while one
-- is running answers busy and DELA is not asked, so it spends nothing. The same request again (a retry) keeps its claim.
-- A claim older than two minutes no longer holds (DELA's own time limit is shorter, so a claim left by a request
-- that stopped half way never blocks the button for long).
create or replace function dela_ck_gig_suggest_claim(p_person uuid, p_side text, p_gig uuid, p_request text, p_expected timestamptz) returns jsonb language plpgsql as $$
declare v_why text; gc gig_checklists;
begin
  if length(coalesce(p_request, '')) < 1 then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform 1 from gigs where id = p_gig for update;
  v_why := dela_ck_gig_ctx(p_person, p_side, p_gig);
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  select * into gc from gig_checklists where gig_id = p_gig for update;
  if gc.gig_id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
  if p_expected is not null and date_trunc('milliseconds', p_expected) <> date_trunc('milliseconds', gc.updated_at) then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'checklist', dela_ck_gig_json(p_gig));
  end if;
  if gc.suggest_at > clock_timestamp() - interval '2 minutes' and gc.suggest_request is distinct from left(p_request, 80) then
    return jsonb_build_object('ok', false, 'reason', 'busy');
  end if;
  update gig_checklists set suggest_request = left(p_request, 80), suggest_at = clock_timestamp() where gig_id = p_gig;
  return jsonb_build_object('ok', true, 'checklist', dela_ck_gig_json(p_gig));
end $$;

-- The claim ends when the request ends (saved, refused or failed)
create or replace function dela_ck_gig_suggest_release(p_gig uuid, p_request text) returns void language sql as $$
  update gig_checklists set suggest_request = null, suggest_at = null where gig_id = p_gig and suggest_request = left(p_request, 80)
$$;

-- A new checklist sent again with the same request id (a second click, a retry after a dropped connection): the record
-- the first one saved, found before the Library's limit is checked, so a repeat never reads as "the Library is full".
-- Only for someone who may add to that Library (the api checks the role first).
create or replace function dela_ck_saved_request(p_person uuid, p_side text, p_org uuid, p_request text) returns uuid language sql stable as $$
  select p.id from playbooks p where p.org_id = p_org and p.request_id = left(p_request, 80)
    and dela_pb_rank(dela_pb_role(p_person, p_org)) >= 3 and dela_lib_side_ok(p_side, p_org)
$$;

-- An area key that is in the catalog (the same check the area itself gets when it is set)
create or replace function dela_ck_area_known(p_key text) returns boolean language sql stable as $$
  select exists (select 1 from library_area_catalog where key = p_key)
$$;

-- The gig's checklist: everything for a person who manages the gig; for anyone else who may see the gig, only its
-- title and how many items are the freelancer's (before and after hiring: the items open on the job)
create or replace function dela_ck_gig_get(p_person uuid, p_side text, p_gig uuid) returns jsonb language plpgsql stable as $$
declare gc gig_checklists;
begin
  if not dela_ck_on(p_person) then return null; end if;
  select * into gc from gig_checklists where gig_id = p_gig;
  if dela_gig_client(p_person, p_side, p_gig) then
    return jsonb_build_object('full', true, 'signed', exists (select 1 from agreements a where a.gig_id = p_gig and a.signed_at is not null),
      'linked_available', exists (select 1 from gigs g where g.id = p_gig and (dela_ck_link_pinned(g.checklist_link_id, g.playbook_id, g.playbook_version)).id is not null),
      'checklist', dela_ck_gig_json(p_gig));
  end if;
  if gc.gig_id is null or p_side <> 'freelancer' or dela_gig_access(p_person, p_gig) = '' then return null; end if;
  return jsonb_build_object('full', false, 'checklist', jsonb_build_object('title', gc.title, 'freelancer_items', (select count(*) from jsonb_array_elements(gc.items) x where x->>'scope' = 'freelancer')));
end $$;

-- ---------- The job: a run made from the gig's checklist when the agreement is signed ----------

-- The run of a job (p_period null) or of one month of a monthly engagement. Never fails the signing it rides on.
create or replace function dela_ck_job_create(p_agreement uuid, p_period uuid) returns void language plpgsql as $$
declare a agreements; g gigs; gc gig_checklists; v_key text; v_id uuid;
begin
  select * into a from agreements where id = p_agreement;
  if a.gig_id is null then return; end if;
  -- The gig and its checklist are read with a share lock: a change of the gig's checklist that is saving right now
  -- (it holds the gig's row) finishes first and the job gets that copy; one that comes after sees the signature and is
  -- refused (gig_signed). The job never keeps an older copy while the change reports saved.
  select * into g from gigs where id = a.gig_id for share;
  select * into gc from gig_checklists where gig_id = a.gig_id for share;
  if gc.gig_id is null then return; end if;
  if jsonb_typeof(gc.items) <> 'array' then raise exception 'the gig checklist items are not a list'; end if;
  v_key := case when p_period is null then 'job:' || a.id else 'period:' || p_period end;
  insert into checklist_runs (org_id, checklist_id, checklist_version, sop_id, sop_version, kind, occurrence_key, agreement_id, period_id, title, items, started_by)
  values (gc.org_id, gc.checklist_id, gc.checklist_version, g.playbook_id, g.playbook_version, 'job', v_key, a.id, p_period, gc.title, gc.items, a.attorney_person)
  on conflict (occurrence_key) do nothing returning id into v_id;
  if v_id is not null then insert into checklist_run_history (run_id, action, person_id) values (v_id, 'started', a.attorney_person); end if;
exception when others then
  raise warning 'checklist run for agreement % not made: %', p_agreement, sqlerrm;
end $$;

-- Both sides signed (signed_at set for the first time): the job's run. A monthly engagement gets one per month instead.
-- Never fails the signing: anything wrong is logged and the signing goes on.
create or replace function dela_ck_after_sign() returns trigger language plpgsql as $$
begin
  if new.signed_at is not null and (tg_op = 'INSERT' or old.signed_at is null) and coalesce(new.kind, 'one_off') <> 'monthly' then
    perform dela_ck_job_create(new.id, null);
  end if;
  return null;
exception when others then
  raise warning 'checklist run at signing of agreement % not made: %', new.id, sqlerrm;
  return null;
end $$;
drop trigger if exists agreements_checklist_run on agreements;
create trigger agreements_checklist_run after insert or update of signed_at on agreements for each row execute function dela_ck_after_sign();

-- A month's run is made when that month is paid (status 'paid', from monthly_periods in 0049). The next month's row is
-- made as a draft a few days before billing and may never be paid (canceled, or a failed renewal): it gets no run.
-- Never fails the period change it rides on.
create or replace function dela_ck_after_period() returns trigger language plpgsql as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    perform dela_ck_job_create(new.agreement_id, new.id);
  end if;
  return null;
exception when others then
  raise warning 'checklist run for month % not made: %', new.id, sqlerrm;
  return null;
end $$;
drop trigger if exists monthly_periods_checklist_run on monthly_periods;
create trigger monthly_periods_checklist_run after insert or update of status on monthly_periods for each row execute function dela_ck_after_period();

-- The open required freelancer items of a milestone (its run, its place among the run's milestones)
create or replace function dela_ck_milestone_open(p_milestone uuid) returns jsonb language plpgsql stable as $$
declare m milestones; r checklist_runs; v_ms jsonb; v_k int;
begin
  select * into m from milestones where id = p_milestone;
  if m.id is null then return '[]'; end if;
  select * into r from checklist_runs where kind = 'job' and agreement_id = m.agreement_id and ((m.period_id is null and period_id is null) or period_id = m.period_id)
  order by started_at desc limit 1;
  if r.id is null then return '[]'; end if;
  -- The same place as the job card: the item's own milestone, counted among all the run's milestones
  v_ms := dela_ck_run_ms(r);
  select (z->>'k')::int into v_k from jsonb_array_elements(v_ms) z where z->>'id' = m.id::text;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'text', x->>'text') order by n), '[]')
    from jsonb_array_elements(r.items) with ordinality t(x, n)
    left join checklist_run_items ri on ri.run_id = r.id and ri.item_id = x->>'id'
    where x->>'scope' = 'freelancer' and coalesce((x->>'required')::boolean, true) and coalesce(ri.state, 'open') <> 'done'
      and dela_ck_place(x, v_ms) = v_k);
exception when others then
  return '[]';
end $$;

-- "Submit for review": the open items are stored with the submission so the attorney's review shows them. A warning
-- only: it never blocks the submission, and nothing here touches money. Only when checklists are on for the freelancer
-- on the job at the moment of submitting: a freelancer who cannot see the checklist is never recorded as leaving its
-- items open (the attorney's review then says nothing about open items for that submission).
create or replace function dela_ck_submission_open() returns trigger language plpgsql as $$
declare v_fl uuid;
begin
  select a.freelancer_person into v_fl from milestones m join agreements a on a.id = m.agreement_id where m.id = new.milestone_id;
  if v_fl is null or not dela_ck_on(v_fl) then
    new.checklist_open := '[]';
    return new;
  end if;
  new.checklist_open := coalesce(dela_ck_milestone_open(new.milestone_id), '[]');
  return new;
exception when others then
  new.checklist_open := '[]';
  return new;
end $$;
drop trigger if exists milestone_submissions_checklist_open on milestone_submissions;
create trigger milestone_submissions_checklist_open before insert on milestone_submissions for each row execute function dela_ck_submission_open();

-- The warning stored with one submission, for its freelancer or the client side
create or replace function dela_ck_submission_warning(p_person uuid, p_side text, p_submission uuid) returns jsonb language plpgsql stable as $$
declare s milestone_submissions; m milestones;
begin
  if not dela_ck_on(p_person) then return '[]'; end if;
  select * into s from milestone_submissions where id = p_submission;
  select * into m from milestones where id = s.milestone_id;
  if m.id is null or dela_agreement_role(p_person, p_side, m.agreement_id) = '' then return '[]'; end if;
  return coalesce(s.checklist_open, '[]');
end $$;

-- The job page's "Checklist" card, for both sides: the current run (the latest month for a monthly engagement) with
-- progress by milestone, the earlier months, and the warnings stored with submissions. The client side also learns
-- whether checklists are on for the freelancer on the job (freelancer_on): when not, the freelancer cannot see or tick
-- the items, and the card says so.
create or replace function dela_ck_job(p_person uuid, p_side text, p_agreement uuid) returns jsonb language plpgsql stable as $$
declare v_role text; r checklist_runs; v_access text;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  v_role := dela_agreement_role(p_person, p_side, p_agreement);
  if v_role = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_access := case v_role when 'attorney' then 'client' else 'freelancer' end;
  select * into r from checklist_runs where agreement_id = p_agreement and kind = 'job'
    order by (select mp.n from monthly_periods mp where mp.id = checklist_runs.period_id) desc nulls last, started_at desc, id limit 1;
  if r.id is null then return jsonb_build_object('ok', true, 'has_checklist', false); end if;
  return jsonb_build_object('ok', true, 'has_checklist', true, 'role', v_access, 'run', dela_ck_run_json(p_person, p_side, r, v_access),
    'freelancer_on', case when v_access = 'client' then dela_ck_on((select freelancer_person from agreements where id = p_agreement)) end,
    'runs', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'period_n', (select n from monthly_periods where id = x.period_id), 'state', x.state, 'started_at', x.started_at,
        'done', (select count(*) from jsonb_array_elements(x.items) i join checklist_run_items ri on ri.run_id = x.id and ri.item_id = i->>'id'
                 where ri.state = 'done' and (v_access = 'client' or i->>'scope' = 'freelancer')),
        'total', (select count(*) from jsonb_array_elements(x.items) i where v_access = 'client' or i->>'scope' = 'freelancer'))
        order by (select mp.n from monthly_periods mp where mp.id = x.period_id) desc nulls last, x.started_at desc), '[]')
      from checklist_runs x where x.agreement_id = p_agreement and x.kind = 'job'),
    'warnings', (select coalesce(jsonb_agg(jsonb_build_object('submission_id', s.id, 'milestone_id', s.milestone_id, 'seq', m.seq, 'n', s.n, 'at', s.created_at, 'open', s.checklist_open) order by s.created_at desc), '[]')
      from milestone_submissions s join milestones m on m.id = s.milestone_id where m.agreement_id = p_agreement and jsonb_array_length(s.checklist_open) > 0));
end $$;

-- ---------- Changes to existing functions (the replace pattern of 0233 and 0235) ----------
do $mig$
declare v_src text; v_new text; v_find text;
begin
  -- Approval: an SOP whose linked checklist has no approved version waits (switch on), and the link is recorded with
  -- the approved version
  v_src := pg_get_functiondef('dela_pb_status(uuid,uuid,text)'::regprocedure);
  if position('dela_ck_link_block' in v_src) = 0 then
    v_find := '''needs_area'', ''area_key'', x.area_key);' || chr(10) || '    end if;';
    v_new := replace(v_src, v_find, v_find || chr(10) || '    -- Step 109c: an SOP is approved only once its linked checklist has an approved version' || chr(10)
      || '    if dela_ck_on(p_person) and dela_ck_link_block(x.id) is not null then return jsonb_build_object(''ok'', false, ''reason'', ''checklist_not_approved'', ''checklist_id'', dela_ck_link_block(x.id)); end if;');
    if v_new = v_src then raise exception 'dela_pb_status changed (area check); update 0243'; end if;
    v_src := v_new;
    v_find := '    if x.doc_type is not null then insert into document_changes (playbook_id, version, kind, what, person_id) values (x.id, x.current_version, ''approval'', ''Approved'', p_person); end if;';
    v_new := replace(v_src, v_find, v_find || chr(10) || '    perform dela_ck_link_snapshot(x.id, x.current_version, p_person);');
    if v_new = v_src then raise exception 'dela_pb_status changed (approval line); update 0243'; end if;
    execute v_new;
  end if;

  -- Team work: a required checklist is completed before the work is marked done (switch on)
  v_src := pg_get_functiondef('dela_team_act(uuid,uuid,text,text,integer)'::regprocedure);
  if position('dela_ck_gate' in v_src) = 0 then
    v_find := '    update team_assignments set status = ''submitted'', submitted_at = now() where id = a.id;';
    v_new := replace(v_src, v_find, '    if dela_ck_gate(p_person, a.id) is not null then return dela_ck_gate(p_person, a.id); end if;' || chr(10) || v_find);
    if v_new = v_src then raise exception 'dela_team_act changed (submit); update 0243'; end if;
    v_src := v_new;
    v_find := '    update team_assignments set status = case p_action when ''approve'' then ''done'' else ''changes_requested'' end, reviewed_at = now() where id = a.id;';
    v_new := replace(v_src, v_find, '    if p_action = ''approve'' and dela_ck_gate(p_person, a.id) is not null then return dela_ck_gate(p_person, a.id); end if;' || chr(10) || v_find);
    if v_new = v_src then raise exception 'dela_team_act changed (approve); update 0243'; end if;
    execute v_new;
  end if;

  -- Posting a gig: a checklist with no item in the freelancer's scope stops it (switch on)
  v_src := pg_get_functiondef('dela_gig_publish(uuid,uuid)'::regprocedure);
  if position('checklist_no_scope' in v_src) = 0 then
    v_find := '  if g.status <> ''draft'' then return jsonb_build_object(''ok'', false, ''reason'', ''gig_closed''); end if;';
    v_new := replace(v_src, v_find, v_find || chr(10) || '  if dela_ck_on(p_person) and exists (select 1 from gig_checklists gc where gc.gig_id = g.id and not exists (select 1 from jsonb_array_elements(gc.items) x where x->>''scope'' = ''freelancer'')) then'
      || chr(10) || '    return jsonb_build_object(''ok'', false, ''reason'', ''checklist_no_scope'');' || chr(10) || '  end if;');
    if v_new = v_src then raise exception 'dela_gig_publish changed; update 0243'; end if;
    execute v_new;
  end if;

  -- A checklist is not a process: no gig is drafted from it, it is not in the gig lists, and it cannot be automated
  v_src := pg_get_functiondef('dela_gig_create(uuid,jsonb)'::regprocedure);
  if position('''checklist''' in v_src) = 0 then
    v_new := replace(v_src, 'if pb.doc_type in (''policy'', ''playbook'') then', 'if pb.doc_type in (''policy'', ''playbook'', ''checklist'') then');
    if v_new = v_src then raise exception 'dela_gig_create changed; update 0243'; end if;
    execute v_new;
  end if;
  v_src := pg_get_functiondef('dela_gigs_mine_side(uuid,text)'::regprocedure);
  if position('''checklist''' in v_src) = 0 then
    v_new := replace(v_src, 'coalesce(pb.doc_type, '''') not in (''policy'', ''playbook'')', 'coalesce(pb.doc_type, '''') not in (''policy'', ''playbook'', ''checklist'')');
    if v_new = v_src then raise exception 'dela_gigs_mine_side changed; update 0243'; end if;
    execute v_new;
  end if;
  v_src := pg_get_functiondef('dela_gigs_mine(uuid)'::regprocedure);
  if position('''checklist''' in v_src) = 0 then
    v_new := replace(v_src, 'coalesce(pb.doc_type, '''') not in (''policy'', ''playbook'')', 'coalesce(pb.doc_type, '''') not in (''policy'', ''playbook'', ''checklist'')');
    if v_new = v_src then raise exception 'dela_gigs_mine changed; update 0243'; end if;
    execute v_new;
  end if;
  v_src := pg_get_functiondef('dela_automate_state(uuid,uuid)'::regprocedure);
  if position('''checklist''' in v_src) = 0 then
    v_new := replace(v_src, 'x.doc_type <> ''policy''', 'x.doc_type not in (''policy'', ''checklist'')');
    if v_new = v_src then raise exception 'dela_automate_state changed; update 0243'; end if;
    execute v_new;
  end if;

  -- "Make this monthly": the new monthly gig carries the finished gig's checklist, so each paid month gets its run
  v_src := pg_get_functiondef('dela_make_monthly(uuid,text,uuid)'::regprocedure);
  if position('gig_checklists' in v_src) = 0 then
    v_find := '  update gigs set reservation_id = (q->>''reservation_id'')::uuid where id = v_gig;';
    v_new := replace(v_src, v_find, v_find || chr(10) || '  -- Step 109c: the finished gig''s checklist goes with it (the saved copy, who does each item and its milestone)' || chr(10)
      || '  insert into gig_checklists (gig_id, org_id, checklist_id, checklist_version, title, items, from_sop, updated_by, updated_at)' || chr(10)
      || '  select v_gig, gc.org_id, gc.checklist_id, gc.checklist_version, gc.title, gc.items, gc.from_sop, p_person, clock_timestamp() from gig_checklists gc where gc.gig_id = g.id' || chr(10)
      || '  on conflict (gig_id) do nothing;');
    if v_new = v_src then raise exception 'dela_make_monthly changed; update 0243'; end if;
    execute v_new;
  end if;

  -- The purge of a never-saved draft takes its checklist links with it
  v_src := pg_get_functiondef('dela_pb_draft_purge(uuid)'::regprocedure);
  if position('playbook_checklist_links' in v_src) = 0 then
    v_find := '  delete from playbook_versions where playbook_id = p_playbook;';
    v_new := replace(v_src, v_find, '  delete from playbook_checklist_links where sop_id = p_playbook or checklist_id = p_playbook;' || chr(10) || v_find);
    if v_new = v_src then raise exception 'dela_pb_draft_purge changed; update 0243'; end if;
    execute v_new;
  end if;
end $mig$;

-- ---------- Grants ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'dela\_ck\_%' or p.proname in ('dela_pb_status', 'dela_team_act', 'dela_gig_publish', 'dela_gig_create',
             'dela_gigs_mine_side', 'dela_gigs_mine', 'dela_automate_state', 'dela_pb_draft_purge', 'dela_make_monthly')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
