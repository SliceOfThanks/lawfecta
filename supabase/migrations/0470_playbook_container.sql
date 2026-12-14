-- Step 131: the playbook holds the whole process, and checklists that always come along
-- (docs/briefs/step-128-playbook-container.md, Stacey 2026-12-14, acceleration mode).
-- One switch, playbook_container (created off), and two settings, library.guidance_max_chars and
-- library.owner_role_max_chars.
-- With the switch on for a person:
--   * a Library heading (step 127) is a playbook: it gains "How we handle it" (guidance, five boxes) and an owner role,
--     and one document may sit under several headings, each keeping its own order;
--   * a judgment "Playbook" document's text can be copied into a heading's guidance (appended, once per request);
--   * checklists link to Workflows as well as SOPs, and a link can be "Always use this checklist" (always_use), which
--     the document's next approval pins: a gig drafted from that version gets the checklist attached by itself, and a
--     Team work assignment made from it starts its checklist run at once.
-- With the switch off every answer is as before step 131, including step 127's one heading per document: a document
-- kept under several headings shows under the first only, and a change that adds it to a heading takes it out of the
-- others, as before.
-- Additive and safe to run twice: new columns with defaults, the one-heading index dropped (the functions keep the
-- rule while the switch is off), functions replaced with the same signatures (dela_lib_heading_take_out gains an
-- optional last argument, so the old four-argument call still works), four functions patched in place.
-- Going back past this version: older code calls the same functions with the same arguments and gets the old answers
-- for everyone whose switch is off. Turn the switch off before going back.

insert into feature_switches (key, label, gate) values
  -- The label avoids the word "playbook": switch labels say "document" (0034, supabase/tests/document_wording_test.sql)
  ('playbook_container', 'Library headings hold the whole process ("How we handle it", one document in several); checklists always used with an SOP or Workflow (step 131)', 'Stacey reviews it on the site (step 131)')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('library.guidance_max_chars', '4000', 'Longest box in "How we handle it" on a Library heading', 'Library', 'characters', 'O', 'Claude (step 131, acceleration mode)',
   'Each of the five boxes (Guiding principles, Hard limits, Escalation, Scripts and templates, Examples). A longer box is refused with a plain message.'),
  ('library.owner_role_max_chars', '60', 'Longest owner role on a Library heading', 'Library', 'characters', 'O', 'Claude (step 131, acceleration mode)',
   'The role that owns a playbook (for example "Intake paralegal"). A longer one is refused with a plain message.')
on conflict (key) do nothing;

-- ---------- Columns ----------

alter table library_headings add column if not exists guidance jsonb not null default '{}';
alter table library_headings add column if not exists owner_role text not null default '';
-- The judgment documents copied in ("Move into a playbook"): [{request_id, playbook_id, version, by, at}], so a second
-- click with the same request, or the same document version again, appends nothing
alter table library_headings add column if not exists guidance_from jsonb not null default '[]';
-- The longest owner role is the setting library.owner_role_max_chars, which dela_lib_container_save applies (an
-- earlier draft of this migration kept a fixed number in a constraint: it goes)
alter table library_headings drop constraint if exists library_headings_owner_role_len;

-- One document under several playbooks (switch on). The rule of one heading while the switch is off lives in the
-- functions below; the primary key (heading_id, playbook_id) still refuses the same document twice in one playbook.
drop index if exists library_heading_items_one;
create index if not exists library_heading_items_playbook on library_heading_items (playbook_id);

-- "Always use this checklist": on the current link, and copied into the link as approved with each version, so work
-- made from a version keeps the value it was made under
alter table playbook_checklist_links add column if not exists always_use boolean not null default false;
alter table playbook_checklist_link_approvals add column if not exists always_use boolean not null default false;

-- A gig's checklist attached by itself because its document always uses it ("Attached because ...")
alter table gig_checklists add column if not exists auto_attached boolean not null default false;

-- ---------- Small helpers ----------

create or replace function dela_pc_on(p_person uuid) returns boolean language sql stable as $$
  select dela_switch_on('playbook_container', p_person)
$$;

-- The document types a checklist links to: SOPs, and Workflows too with the switch on
create or replace function dela_pc_link_type_ok(p_person uuid, p_type text) returns boolean language sql stable as $$
  select coalesce(p_type, '') = 'sop' or (coalesce(p_type, '') = 'workflow' and dela_pc_on(p_person))
$$;

-- The checklist that stops a document's approval (step 109c's dela_ck_link_block), for the person approving: a
-- Workflow's link counts only while the switch is on for them (a Workflow linked while it was on is approved as before
-- step 131 once it is off). SOPs exactly as step 109c.
create or replace function dela_pc_link_block(p_person uuid, p_sop uuid) returns uuid language sql stable as $$
  select case when (select doc_type from playbooks where id = p_sop) = 'workflow' and not dela_pc_on(p_person) then null else dela_ck_link_block(p_sop) end
$$;

-- A checklist's items (dela_ck_items) hold at least one a freelancer can do: one not marked "Attorney only"
create or replace function dela_pc_has_freelancer_item(p_items jsonb) returns boolean language sql immutable as $$
  select exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]' end) i
    where coalesce(i->>'role', '') <> 'attorney_only')
$$;

-- The longest guidance box, from Settings (library.guidance_max_chars). Null when the setting is missing or not a whole
-- number of 1 or more: the caller refuses with settings_missing; no number is typed in here as a backup.
create or replace function dela_lib_guidance_max() returns int language sql stable as $$
  select case when value #>> '{}' ~ '^[0-9]{1,6}$' and (value #>> '{}')::int >= 1 then (value #>> '{}')::int end
  from settings where key = 'library.guidance_max_chars'
$$;

-- The longest owner role, from Settings (library.owner_role_max_chars), read the same way: null when it is missing
create or replace function dela_lib_owner_role_max() returns int language sql stable as $$
  select case when value #>> '{}' ~ '^[0-9]{1,6}$' and (value #>> '{}')::int >= 1 then (value #>> '{}')::int end
  from settings where key = 'library.owner_role_max_chars'
$$;

-- The most documents under one heading, from Settings (library.heading_max_steps), read the same way: null when it is
-- missing or not a whole number of 1 or more (AI review of step 131: "50 documents" refuses with settings_missing)
create or replace function dela_lib_heading_max() returns int language sql stable as $$
  select case when value #>> '{}' ~ '^[0-9]{1,6}$' and (value #>> '{}')::int >= 1 then (value #>> '{}')::int end
  from settings where key = 'library.heading_max_steps'
$$;

-- The five boxes of "How we handle it", always all five, as strings
create or replace function dela_lib_guidance_json(g jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object('principles', coalesce(g->>'principles', ''), 'hard_limits', coalesce(g->>'hard_limits', ''),
    'escalation', coalesce(g->>'escalation', ''), 'scripts', coalesce(g->>'scripts', ''), 'examples', coalesce(g->>'examples', ''))
$$;

-- The first heading a document sits under, in the Library's order (the one shown while the switch is off)
create or replace function dela_lib_heading_first(p_playbook uuid) returns uuid language sql stable as $$
  select h.id from library_heading_items i join library_headings h on h.id = i.heading_id
  where i.playbook_id = p_playbook and h.removed_at is null order by h.sort, h.created_at, h.id limit 1
$$;

-- ---------- Headings as playbooks ----------

-- The firm's headings for the Library list: each with its steps in order. Switch on: a document may show under several
-- headings, and each heading carries its guidance and owner role. Switch off: exactly as step 127 (a document shows
-- under its first heading only).
create or replace function dela_lib_headings(p_person uuid, p_side text, p_org uuid) returns jsonb language plpgsql stable as $$
declare v_role text := dela_pb_role(p_person, p_org); v_pc boolean := dela_pc_on(p_person);
begin
  if v_role is null or not dela_lib_side_ok(p_side, p_org) then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'title', h.title, 'description', h.description, 'area_key', h.area_key,
      'sort', h.sort, 'updated_at', h.updated_at,
      'items', (select coalesce(jsonb_agg(i.playbook_id order by i.position), '[]') from library_heading_items i join playbooks p on p.id = i.playbook_id
                where i.heading_id = h.id and p.status <> 'deleted' and (p.status <> 'trash' or dela_pb_rank(v_role) >= 4)
                  and (v_pc or dela_lib_heading_first(i.playbook_id) = h.id)))
      || case when v_pc then jsonb_build_object('guidance', dela_lib_guidance_json(h.guidance), 'owner_role', h.owner_role) else '{}'::jsonb end
    order by h.sort, h.created_at), '[]')
    from library_headings h where h.org_id = p_org and h.removed_at is null);
end $$;

-- One heading as the list shows it (null when this person does not see it)
create or replace function dela_lib_heading_one(p_person uuid, p_side text, p_org uuid, p_id uuid) returns jsonb language sql stable as $$
  select e from jsonb_array_elements(dela_lib_headings(p_person, p_side, p_org)) e where e->>'id' = p_id::text
$$;

-- The steps of one heading, in order. Switch on: adding a document leaves it under its other headings. Switch off: as
-- step 127 (a document taken from another heading leaves it in the same change), and a document this page does not
-- show here because it shows under its first heading keeps its place at the end.
create or replace function dela_lib_heading_items_set(p_person uuid, p_side text, p_org uuid, p_id uuid, p_items uuid[], p_expected timestamptz) returns jsonb language plpgsql as $$
declare v_why text; x library_headings; v_items uuid[] := coalesce(p_items, '{}'); v_old uuid[]; v_max int; v_moved int := 0; v_admin boolean; v_others uuid[];
  v_pc boolean := dela_pc_on(p_person);
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  -- The Trash is the Library administrator's: below that, a playbook in the Trash is neither seen nor placed
  v_admin := dela_pb_rank(dela_pb_role(p_person, p_org)) >= 4;
  if array_position(v_items, null) is not null or cardinality(v_items) <> (select count(distinct u) from unnest(v_items) u) then
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  -- The limit is Stacey's setting; without it nothing is saved (no number in code). Read the safe way, as
  -- dela_lib_guidance_max does (AI review of step 131): a value that is not a whole number of 1 or more is missing too,
  -- never a database error
  v_max := dela_lib_heading_max();
  if v_max is null then return jsonb_build_object('ok', false, 'reason', 'settings_missing', 'setting', 'library.heading_max_steps'); end if;
  if cardinality(v_items) > v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_steps', 'max', v_max); end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  select * into x from library_headings where id = p_id and org_id = p_org for update;
  if x.id is null or x.removed_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org)); end if;
  -- Every step is a playbook of this firm that is not deleted
  if exists (select 1 from unnest(v_items) u left join playbooks p on p.id = u
             where p.id is null or p.org_id <> p_org or p.status = 'deleted' or (p.status = 'trash' and not v_admin)) then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  select coalesce(array_agg(playbook_id order by position), '{}') into v_old from library_heading_items where heading_id = x.id;
  -- Steps this person cannot see (in the Trash, for anyone below administrator) keep their place at the end, so a
  -- restored playbook is still under its heading
  if not v_admin then
    v_items := v_items || coalesce((select array_agg(i.playbook_id order by i.position) from library_heading_items i join playbooks p on p.id = i.playbook_id
      where i.heading_id = x.id and p.status = 'trash' and not (i.playbook_id = any(v_items))), '{}');
  end if;
  -- Switch off: a document kept here that shows under its first heading instead keeps its place at the end too
  if not v_pc then
    v_items := v_items || coalesce((select array_agg(i.playbook_id order by i.position) from library_heading_items i
      where i.heading_id = x.id and not (i.playbook_id = any(v_items)) and dela_lib_heading_first(i.playbook_id) is distinct from x.id), '{}');
  end if;
  if cardinality(v_items) > v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_steps', 'max', v_max); end if;
  if v_old = v_items then
    return jsonb_build_object('ok', true, 'changed', false, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  if p_expected is distinct from x.updated_at then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  if not v_pc then
    -- Taken from another heading: that heading changes too, and its steps are numbered again. Only the documents this
    -- change adds (a document already here, kept under another heading while the switch was on, stays where it is)
    select coalesce(array_agg(distinct i.heading_id), '{}') into v_others from library_heading_items i
      where i.playbook_id = any(v_items) and not (i.playbook_id = any(v_old)) and i.heading_id <> x.id;
    update library_headings h set updated_at = clock_timestamp() where h.id = any(v_others);
    delete from library_heading_items where playbook_id = any(v_items) and not (playbook_id = any(v_old)) and heading_id <> x.id;
    get diagnostics v_moved = row_count;
    update library_heading_items i set position = s.rn from
      (select heading_id, playbook_id, row_number() over (partition by heading_id order by position) as rn from library_heading_items where heading_id = any(v_others)) s
      where i.heading_id = s.heading_id and i.playbook_id = s.playbook_id;
  end if;
  delete from library_heading_items where heading_id = x.id;
  insert into library_heading_items (heading_id, playbook_id, position, added_by)
    select x.id, u, o::int, p_person from unnest(v_items) with ordinality as t(u, o);
  update library_headings set updated_at = clock_timestamp() where id = x.id returning * into x;
  perform dela_audit('member', p_person, 'library_heading_steps_set', 'library_heading', x.id::text,
    jsonb_build_object('steps', to_jsonb(v_items), 'before', to_jsonb(v_old), 'taken_from_other_headings', v_moved));
  return jsonb_build_object('ok', true, 'changed', true, 'updated_at', x.updated_at, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- "Take out of heading" (step 127, as fixed in f117d5b6: a step in the Trash stays unless the Library administrator takes
-- it out, the steps left are numbered again, one audit line per heading). Switch on, with p_heading: out of that one
-- playbook only (a document under several playbooks stays in the others) and only that one is numbered again. Without
-- p_heading, or with the switch off: out of every heading, as before. The old call (four arguments) still works.
drop function if exists dela_lib_heading_take_out(uuid, text, uuid, uuid[]);
create or replace function dela_lib_heading_take_out(p_person uuid, p_side text, p_org uuid, p_playbooks uuid[], p_heading uuid default null) returns jsonb language plpgsql as $$
declare v_why text; r record; n int := 0; v_admin boolean; v_one uuid;
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  v_admin := dela_pb_rank(dela_pb_role(p_person, p_org)) >= 4;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  if p_heading is not null and dela_pc_on(p_person) then
    if not exists (select 1 from library_headings h where h.id = p_heading and h.org_id = p_org and h.removed_at is null) then
      return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org));
    end if;
    v_one := p_heading;
  end if;
  -- A playbook in the Trash stays under its heading unless the Library administrator takes it out
  for r in select i.heading_id, array_agg(i.playbook_id) as ids from library_heading_items i join library_headings h on h.id = i.heading_id
           join playbooks p on p.id = i.playbook_id
           where h.org_id = p_org and i.playbook_id = any(coalesce(p_playbooks, '{}')) and (p.status <> 'trash' or v_admin)
             and (v_one is null or i.heading_id = v_one) group by i.heading_id loop
    delete from library_heading_items where heading_id = r.heading_id and playbook_id = any(r.ids);
    -- Close the gaps so the steps stay numbered 1, 2, 3
    update library_heading_items i set position = s.rn from
      (select playbook_id, row_number() over (order by position) as rn from library_heading_items where heading_id = r.heading_id) s
      where i.heading_id = r.heading_id and i.playbook_id = s.playbook_id;
    update library_headings set updated_at = clock_timestamp() where id = r.heading_id;
    perform dela_audit('member', p_person, 'library_heading_steps_taken_out', 'library_heading', r.heading_id::text, jsonb_build_object('playbooks', to_jsonb(r.ids)));
    n := n + cardinality(r.ids);
  end loop;
  return jsonb_build_object('ok', true, 'changed', n > 0, 'taken_out', n, 'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- Make or change a playbook (a heading) with the switch on: its title, "What this playbook covers", area, owner role
-- and "How we handle it". p_guidance null keeps the saved guidance; a box left out of it keeps its text. p_owner_role
-- null keeps the owner role. On a change, p_area null keeps the area, '' clears it, and a new area must be turned on
-- for the firm (area_not_enabled), as for a new playbook (AI review of step 131: "Save details" lost the area).
-- An area the playbook already has stays even when it was turned off since. request_id makes a double click save once; a change is
-- guarded by the heading's last change time (p_expected).
create or replace function dela_lib_container_save(p_person uuid, p_side text, p_org uuid, p_id uuid, p_title text, p_description text, p_area text,
  p_guidance jsonb, p_owner_role text, p_expected timestamptz, p_request_id text) returns jsonb language plpgsql as $$
declare v_why text; x library_headings; v_title text := btrim(coalesce(p_title, '')); v_desc text := btrim(coalesce(p_description, ''));
  v_area text := nullif(btrim(coalesce(p_area, '')), ''); v_max int; v_omax int; k text; v_g jsonb; v_owner text; v_changed text[] := '{}'; v_new_area text;
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if not dela_pc_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'container_off'); end if;
  if length(v_title) < 1 then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(v_title) > 80 then return jsonb_build_object('ok', false, 'reason', 'title_too_long'); end if;
  if length(v_desc) > 280 then return jsonb_build_object('ok', false, 'reason', 'description_too_long'); end if;
  if p_owner_role is not null then
    -- The limit is Stacey's setting; without it the owner role is not saved (no number in code)
    v_omax := dela_lib_owner_role_max();
    if v_omax is null then return jsonb_build_object('ok', false, 'reason', 'settings_missing', 'setting', 'library.owner_role_max_chars'); end if;
    if length(btrim(p_owner_role)) > v_omax then return jsonb_build_object('ok', false, 'reason', 'owner_role_too_long', 'max', v_omax); end if;
  end if;
  if p_guidance is not null then
    if jsonb_typeof(p_guidance) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    v_max := dela_lib_guidance_max();
    if v_max is null then return jsonb_build_object('ok', false, 'reason', 'settings_missing', 'setting', 'library.guidance_max_chars'); end if;
    for k in select key from jsonb_object_keys(p_guidance) as t(key) loop
      if k not in ('principles', 'hard_limits', 'escalation', 'scripts', 'examples') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
      if jsonb_typeof(p_guidance->k) <> 'string' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
      if length(btrim(p_guidance->>k)) > v_max then return jsonb_build_object('ok', false, 'reason', 'guidance_too_long', 'field', k, 'max', v_max); end if;
    end loop;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  if p_id is null then
    if v_area is not null and not dela_lib_area_enabled(p_org, v_area) then return jsonb_build_object('ok', false, 'reason', 'area_not_enabled'); end if;
    if nullif(p_request_id, '') is not null then
      select * into x from library_headings where org_id = p_org and request_id = p_request_id;
      if x.id is not null and x.removed_at is not null then
        return jsonb_build_object('ok', false, 'reason', 'not_found', 'headings', dela_lib_headings(p_person, p_side, p_org));
      end if;
      if x.id is not null then
        return jsonb_build_object('ok', true, 'changed', false, 'id', x.id, 'updated_at', x.updated_at, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id),
          'headings', dela_lib_headings(p_person, p_side, p_org));
      end if;
    end if;
    select coalesce(jsonb_object_agg(e.key, btrim(e.value #>> '{}')), '{}') into v_g from jsonb_each(coalesce(p_guidance, '{}')) e;
    insert into library_headings (org_id, area_key, title, description, sort, request_id, created_by, guidance, owner_role)
    values (p_org, v_area, v_title, v_desc,
      coalesce((select max(sort) + 1 from library_headings where org_id = p_org and removed_at is null), 0), nullif(p_request_id, ''), p_person,
      dela_lib_guidance_json(v_g), btrim(coalesce(p_owner_role, '')))
    returning * into x;
    perform dela_audit('member', p_person, 'library_heading_created', 'library_heading', x.id::text,
      jsonb_build_object('title', x.title, 'area_key', x.area_key, 'owner_role', x.owner_role, 'guidance_boxes', (select count(*) from jsonb_each_text(x.guidance) g where g.value <> '')));
    return jsonb_build_object('ok', true, 'changed', true, 'id', x.id, 'updated_at', x.updated_at, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id),
      'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  select * into x from library_headings where id = p_id and org_id = p_org for update;
  if x.id is null or x.removed_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_g := dela_lib_guidance_json(x.guidance);
  if p_guidance is not null then
    for k in select key from jsonb_object_keys(p_guidance) as t(key) loop
      v_g := jsonb_set(v_g, array[k], to_jsonb(btrim(p_guidance->>k)));
    end loop;
  end if;
  v_owner := coalesce(btrim(p_owner_role), x.owner_role);
  v_new_area := case when p_area is null then x.area_key else v_area end;
  if v_new_area is distinct from x.area_key and v_new_area is not null and not dela_lib_area_enabled(p_org, v_new_area) then
    return jsonb_build_object('ok', false, 'reason', 'area_not_enabled');
  end if;
  if x.title <> v_title then v_changed := v_changed || 'title'::text; end if;
  if v_new_area is distinct from x.area_key then v_changed := v_changed || 'area_key'::text; end if;
  if x.description <> v_desc then v_changed := v_changed || 'description'::text; end if;
  if x.owner_role <> v_owner then v_changed := v_changed || 'owner_role'::text; end if;
  v_changed := v_changed || coalesce((select array_agg(key order by key) from jsonb_each_text(v_g) n where n.value is distinct from dela_lib_guidance_json(x.guidance)->>n.key), '{}');
  if cardinality(v_changed) = 0 then
    return jsonb_build_object('ok', true, 'changed', false, 'id', x.id, 'updated_at', x.updated_at, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id),
      'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  if p_expected is distinct from x.updated_at then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id), 'headings', dela_lib_headings(p_person, p_side, p_org));
  end if;
  update library_headings set title = v_title, description = v_desc, area_key = v_new_area, owner_role = v_owner, guidance = v_g, updated_at = clock_timestamp() where id = x.id returning * into x;
  perform dela_audit('member', p_person, 'library_heading_saved', 'library_heading', x.id::text, jsonb_build_object('title', x.title, 'changed', to_jsonb(v_changed)));
  return jsonb_build_object('ok', true, 'changed', true, 'id', x.id, 'updated_at', x.updated_at, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id),
    'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- A list of texts as lines ("- one", "- two"), the empty ones left out
create or replace function dela_lib_lines(p jsonb) returns text language sql immutable as $$
  select coalesce(string_agg('- ' || btrim(x #>> '{}'), E'\n' order by n), '')
  from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]' end) with ordinality t(x, n)
  where jsonb_typeof(x) = 'string' and btrim(x #>> '{}') <> ''
$$;
-- Longer texts (scripts, examples) one after another, with a blank line between
create or replace function dela_lib_paras(p jsonb) returns text language sql immutable as $$
  select coalesce(string_agg(btrim(x #>> '{}'), E'\n\n' order by n), '')
  from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]' end) with ordinality t(x, n)
  where jsonb_typeof(x) = 'string' and btrim(x #>> '{}') <> ''
$$;
-- Two texts, the second after the first (one blank line between); an empty one is left out
create or replace function dela_lib_join(a text, b text) returns text language sql immutable as $$
  select case when coalesce(a, '') = '' then coalesce(b, '') when coalesce(b, '') = '' then a else a || E'\n\n' || b end
$$;

-- "Move into a playbook": a judgment "Playbook" document's text added to a heading's "How we handle it". Situations
-- covered and Guiding principles go to Guiding principles, followed by a "Preferred approach:" line and an
-- "Acceptable fallbacks:" line with their text; Hard limits, Escalation, Scripts and templates and Examples to their own
-- boxes. Appended after what the box holds, never over it. The same request again, or the same version of the same
-- document again, adds nothing (changed false). Nothing happens to the document itself: archiving it is the member's
-- own next choice.
-- p_body and p_version (AI review of step 131): the document's text with its sensitive data removed by the api
-- (app.ts libraryGuidanceFrom), copied instead of the stored text, for that version only: when the document has a newer
-- version by now the copy is refused (stale) and nothing is saved. Only the api calls this function (service role).
drop function if exists dela_lib_heading_guidance_from(uuid, text, uuid, uuid, uuid, text);
create or replace function dela_lib_heading_guidance_from(p_person uuid, p_side text, p_org uuid, p_heading uuid, p_playbook uuid, p_request_id text,
  p_body jsonb default null, p_version int default null) returns jsonb language plpgsql as $$
declare v_why text; x library_headings; p playbooks; b jsonb; v_req text := left(btrim(coalesce(p_request_id, '')), 80); v_max int; v_add jsonb; v_g jsonb; k text;
  v_principles text; v_fields text[] := '{}';
begin
  v_why := dela_lib_heading_gate(p_person, p_side, p_org);
  if v_why is not null then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if not dela_pc_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'container_off'); end if;
  if v_req = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  v_max := dela_lib_guidance_max();
  if v_max is null then return jsonb_build_object('ok', false, 'reason', 'settings_missing', 'setting', 'library.guidance_max_chars'); end if;
  perform pg_advisory_xact_lock(hashtextextended('library_headings:' || p_org::text, 0));
  select * into x from library_headings where id = p_heading and org_id = p_org for update;
  if x.id is null or x.removed_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  -- The same request again answers as the first time; the same request id for another document is refused
  if exists (select 1 from jsonb_array_elements(x.guidance_from) e where e->>'request_id' = v_req and e->>'playbook_id' is distinct from p_playbook::text) then
    return jsonb_build_object('ok', false, 'reason', 'request_reused');
  end if;
  if exists (select 1 from jsonb_array_elements(x.guidance_from) e where e->>'request_id' = v_req) then
    return jsonb_build_object('ok', true, 'changed', false, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id));
  end if;
  select * into p from playbooks where id = p_playbook;
  if p.id is null or p.org_id <> p_org or p.status = 'deleted' or (p.status = 'trash' and dela_pb_rank(dela_pb_role(p_person, p_org)) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if coalesce(p.doc_type, '') <> 'playbook' then return jsonb_build_object('ok', false, 'reason', 'bad_type'); end if;
  if exists (select 1 from jsonb_array_elements(x.guidance_from) e where e->>'playbook_id' = p.id::text and (e->>'version')::int = p.current_version) then
    return jsonb_build_object('ok', true, 'changed', false, 'already', true, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id));
  end if;
  if p_body is not null then
    if p_version is distinct from p.current_version or jsonb_typeof(p_body) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'stale'); end if;
    b := p_body;
  else
    select body into b from playbook_versions where playbook_id = p.id and version = p.current_version;
  end if;
  b := coalesce(b, '{}');
  v_principles := dela_lib_join(dela_lib_lines(coalesce(b->'situations', '[]') || coalesce(b->'principles', '[]')),
    case when btrim(coalesce(b->>'preferred', '')) <> '' then 'Preferred approach:' || E'\n' || btrim(b->>'preferred') else '' end);
  v_principles := dela_lib_join(v_principles, case when dela_lib_lines(b->'fallbacks') <> '' then 'Acceptable fallbacks:' || E'\n' || dela_lib_lines(b->'fallbacks') else '' end);
  v_add := jsonb_build_object('principles', v_principles, 'hard_limits', dela_lib_lines(b->'hard_limits'),
    'escalation', (select coalesce(string_agg('- ' || btrim(e->>'issue')
        || case when coalesce(btrim(e->>'decider_role'), '') <> '' or coalesce(btrim(e->>'how_fast'), '') <> ''
             then ' (' || concat_ws(', ', 'who decides: ' || nullif(btrim(coalesce(e->>'decider_role', '')), ''), 'how fast: ' || nullif(btrim(coalesce(e->>'how_fast', '')), '')) || ')' else '' end,
        E'\n' order by n), '')
      from jsonb_array_elements(case when jsonb_typeof(b->'escalation') = 'array' then b->'escalation' else '[]' end) with ordinality t(e, n)
      where jsonb_typeof(e) = 'object' and coalesce(btrim(e->>'issue'), '') <> ''),
    'scripts', dela_lib_paras(b->'scripts'), 'examples', dela_lib_paras(b->'examples'));
  if not exists (select 1 from jsonb_each_text(v_add) a where a.value <> '') then return jsonb_build_object('ok', false, 'reason', 'nothing_to_copy'); end if;
  v_g := dela_lib_guidance_json(x.guidance);
  for k in select key from jsonb_each_text(v_add) a where a.value <> '' loop
    v_g := jsonb_set(v_g, array[k], to_jsonb(dela_lib_join(v_g->>k, v_add->>k)));
    v_fields := v_fields || k;
    if length(v_g->>k) > v_max then return jsonb_build_object('ok', false, 'reason', 'guidance_too_long', 'field', k, 'max', v_max); end if;
  end loop;
  update library_headings set guidance = v_g, updated_at = clock_timestamp(),
    guidance_from = guidance_from || jsonb_build_array(jsonb_build_object('request_id', v_req, 'playbook_id', p.id, 'version', p.current_version, 'by', p_person, 'at', clock_timestamp()))
  where id = x.id returning * into x;
  perform dela_audit('member', p_person, 'library_heading_guidance_copied', 'library_heading', x.id::text,
    jsonb_build_object('playbook_id', p.id, 'version', p.current_version, 'title', p.title, 'boxes', to_jsonb(v_fields)));
  return jsonb_build_object('ok', true, 'changed', true, 'updated_at', x.updated_at, 'heading', dela_lib_heading_one(p_person, p_side, p_org, x.id),
    'headings', dela_lib_headings(p_person, p_side, p_org));
end $$;

-- ---------- Checklists on Workflows, and "Always use this checklist" ----------

-- The document's current link as the page shows it, with always_use when the switch is on (null without a link)
create or replace function dela_pc_link_json(p_person uuid, p_sop uuid) returns jsonb language sql stable as $$
  select case when dela_pc_on(p_person)
    then dela_ck_link_json(p_sop) || jsonb_build_object('always_use', (select l.always_use from playbook_checklist_links l where l.sop_id = p_sop and l.removed_at is null))
    else dela_ck_link_json(p_sop) end
$$;

-- At approval of a document version: as step 109c, and the link as approved carries always_use. A Workflow's link is
-- recorded only while the switch is on for the person approving (with it off a Workflow has no checklist, as before)
create or replace function dela_ck_link_snapshot(p_sop uuid, p_version int, p_person uuid) returns void language plpgsql as $$
declare l playbook_checklist_links; c playbooks; v_ver int;
begin
  select * into l from playbook_checklist_links where sop_id = p_sop and removed_at is null;
  if l.id is null then return; end if;
  if (select doc_type from playbooks where id = p_sop) = 'workflow' and not dela_pc_on(p_person) then return; end if;
  select * into c from playbooks where id = l.checklist_id;
  v_ver := coalesce(l.checklist_version, case when dela_ck_usable(c) then c.approved_version end);
  if v_ver is null then return; end if;
  if l.checklist_version is null then update playbook_checklist_links set checklist_version = v_ver, updated_at = now() where id = l.id; end if;
  insert into playbook_checklist_link_approvals (org_id, sop_id, sop_version, checklist_id, checklist_version, required, approved_by, always_use)
  values (l.org_id, p_sop, p_version, l.checklist_id, v_ver, l.required, p_person, l.always_use);
end $$;

-- One function for the buttons of the "Linked checklist" card: 'set', 'required', 'newer', 'remove' (step 109c), and
-- with the switch on 'always' ("Always use this checklist", p_required the tick's value) and Workflows as well as SOPs.
-- 'remove' works on any document that has a link, whatever the switch (a Workflow linked while it was on can always be
-- cleared). 'always' needs a checklist with at least one item a freelancer can do (not all "Attorney only").
-- An editor of the document's Library. A change on an approved document sends it back to draft, so the next approval
-- carries the new link. Same change twice: ok with changed false.
create or replace function dela_ck_link(p_person uuid, p_side text, p_sop uuid, p_action text, p_checklist uuid, p_required boolean) returns jsonb language plpgsql as $$
declare x playbooks; c playbooks; l playbook_checklist_links; v_role text; v_ver int; v_detail jsonb; v_pc boolean := dela_pc_on(p_person);
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into x from playbooks where id = p_sop for update;
  if x.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_role := dela_pb_role(p_person, x.org_id);
  if v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  -- With the switch off, 'always' is an unknown action, answered as before (bad_action after the checks of step 109c)
  if p_action = 'always' and v_pc then
    if coalesce(x.doc_type, '') not in ('sop', 'workflow') then return jsonb_build_object('ok', false, 'reason', 'bad_type'); end if;
  elsif not dela_pc_link_type_ok(p_person, x.doc_type)
    and not (p_action = 'remove' and exists (select 1 from playbook_checklist_links where sop_id = x.id and removed_at is null)) then
    return jsonb_build_object('ok', false, 'reason', 'sop_only');
  end if;
  if x.status in ('archived', 'trash') then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  select * into l from playbook_checklist_links where sop_id = x.id and removed_at is null for update;
  if p_action = 'set' then
    select * into c from playbooks where id = p_checklist;
    if c.id is null or c.org_id <> x.org_id or c.status in ('deleted', 'trash') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if coalesce(c.doc_type, '') <> 'checklist' then return jsonb_build_object('ok', false, 'reason', 'not_a_checklist'); end if;
    if c.status = 'archived' then return jsonb_build_object('ok', false, 'reason', 'checklist_archived'); end if;
    if l.id is not null and l.checklist_id = c.id and (p_required is null or p_required = l.required) then
      return jsonb_build_object('ok', true, 'changed', false, 'link', dela_pc_link_json(p_person, x.id));
    end if;
    if l.id is not null and l.checklist_id = c.id then
      update playbook_checklist_links set required = p_required, updated_at = now() where id = l.id;
    else
      if l.id is not null then update playbook_checklist_links set removed_at = now(), removed_by = p_person, updated_at = now() where id = l.id; end if;
      -- "Always use" goes with the link to the new checklist, like "required", but only for an editor who sees the tick
      -- (switch on): with it off the new link starts without it, so nothing carries over unseen
      insert into playbook_checklist_links (org_id, sop_id, checklist_id, checklist_version, required, created_by, always_use)
      values (x.org_id, x.id, c.id, c.approved_version, coalesce(p_required, case when l.id is not null then l.required else false end), p_person,
        case when l.id is not null and v_pc then l.always_use and c.approved_version is not null
          and dela_pc_has_freelancer_item(dela_ck_version_items(c.id, c.approved_version)) else false end);
    end if;
    v_detail := jsonb_build_object('checklist_id', c.id, 'checklist_title', c.title, 'checklist_version', c.approved_version);
  elsif p_action = 'required' then
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
    if p_required is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    if l.required = p_required then return jsonb_build_object('ok', true, 'changed', false, 'link', dela_pc_link_json(p_person, x.id)); end if;
    update playbook_checklist_links set required = p_required, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', l.checklist_id, 'required', p_required);
  elsif p_action = 'newer' then
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_checklist'); end if;
    select * into c from playbooks where id = l.checklist_id;
    if not dela_ck_usable(c) then return jsonb_build_object('ok', false, 'reason', 'checklist_not_approved'); end if;
    if l.checklist_version is not distinct from c.approved_version then return jsonb_build_object('ok', true, 'changed', false, 'link', dela_pc_link_json(p_person, x.id)); end if;
    update playbook_checklist_links set checklist_version = c.approved_version, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', c.id, 'from_version', l.checklist_version, 'checklist_version', c.approved_version);
  elsif p_action = 'remove' then
    if l.id is null then return jsonb_build_object('ok', true, 'changed', false, 'link', null); end if;
    update playbook_checklist_links set removed_at = now(), removed_by = p_person, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', l.checklist_id);
  elsif p_action = 'always' and v_pc then
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'no_link'); end if;
    if p_required is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    if l.always_use = p_required then return jsonb_build_object('ok', true, 'changed', false, 'link', dela_pc_link_json(p_person, x.id)); end if;
    -- Only an approved checklist that is not archived is always used (clearing the tick is always allowed)
    if p_required then
      select * into c from playbooks where id = l.checklist_id;
      if c.id is null or c.org_id <> x.org_id or c.status in ('deleted', 'trash') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
      if c.status = 'archived' then return jsonb_build_object('ok', false, 'reason', 'checklist_archived'); end if;
      if not dela_ck_usable(c) then return jsonb_build_object('ok', false, 'reason', 'checklist_not_approved'); end if;
      -- A checklist whose items are all "Attorney only" would leave every gig drafted from the document with nothing
      -- for the freelancer (it could never be posted): refused
      if not dela_pc_has_freelancer_item(dela_ck_version_items(c.id, coalesce(l.checklist_version, c.approved_version))) then
        return jsonb_build_object('ok', false, 'reason', 'no_freelancer_items');
      end if;
    end if;
    update playbook_checklist_links set always_use = p_required, updated_at = now() where id = l.id;
    v_detail := jsonb_build_object('checklist_id', l.checklist_id, 'always_use', p_required);
  else
    return jsonb_build_object('ok', false, 'reason', 'bad_action');
  end if;
  update playbooks set status = case when status in ('approved', 'in_review') then 'draft' else status end, updated_at = now() where id = x.id;
  perform dela_pb_log(x.id, p_person, 'checklist_' || case p_action when 'set' then 'linked' when 'required' then 'required_set' when 'newer' then 'newer_version'
    when 'always' then 'always_set' else 'removed' end, x.current_version, v_detail);
  perform dela_audit('member', p_person, 'checklist_link_' || p_action, 'playbook', x.id::text, v_detail);
  return jsonb_build_object('ok', true, 'changed', true, 'link', dela_pc_link_json(p_person, x.id), 'status', (select status from playbooks where id = x.id));
end $$;

-- A document's link for its page (step 109c). With the switch on: Workflows too, always_use on the current link, on
-- the approved link and at the top (the current link's for editors, the approved one's for readers).
create or replace function dela_ck_link_get(p_person uuid, p_side text, p_sop uuid) returns jsonb language plpgsql stable as $$
declare x playbooks; v_role text; a playbook_checklist_link_approvals; v_pc boolean := dela_pc_on(p_person); v_out jsonb; v_link jsonb;
begin
  if not dela_ck_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'checklists_off'); end if;
  select * into x from playbooks where id = p_sop;
  v_role := dela_pb_role(p_person, x.org_id);
  if x.id is null or v_role is null or not dela_lib_side_ok(p_side, x.org_id) or x.status = 'deleted' or (x.status = 'trash' and dela_pb_rank(v_role) < 4) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if x.approved_version is not null then a := dela_ck_link_for(x.id, x.approved_version); end if;
  v_link := case when dela_pb_rank(v_role) >= 3 then dela_pc_link_json(p_person, x.id) end;
  v_out := jsonb_build_object('ok', true, 'may_edit', dela_pb_rank(v_role) >= 3 and dela_pc_link_type_ok(p_person, x.doc_type) and x.status not in ('archived', 'trash'),
    'link', v_link,
    'approved', case when a.id is null then null else jsonb_build_object('checklist_id', a.checklist_id, 'title', (select title from playbooks where id = a.checklist_id),
      'checklist_version', a.checklist_version, 'required', a.required, 'sop_version', a.sop_version, 'items', dela_ck_version_items(a.checklist_id, a.checklist_version))
      || case when v_pc then jsonb_build_object('always_use', a.always_use) else '{}'::jsonb end end);
  if v_pc then
    v_out := v_out || jsonb_build_object('always_use', coalesce((v_link->>'always_use')::boolean, a.always_use, false), 'doc_type', x.doc_type);
  end if;
  return v_out;
end $$;

-- The documents that link to a checklist (step 109c). With the switch on: Workflows too, each with its type and
-- always_use (the current link's for editors, the approved one's for readers).
create or replace function dela_ck_sops_linking(p_person uuid, p_side text, p_checklist uuid) returns jsonb language plpgsql stable as $$
declare c playbooks; v_role text; v_pc boolean := dela_pc_on(p_person);
begin
  select * into c from playbooks where id = p_checklist;
  v_role := dela_pb_role(p_person, c.org_id);
  if c.id is null or v_role is null or not dela_lib_side_ok(p_side, c.org_id) then return '[]'; end if;
  if dela_pb_rank(v_role) < 3 then
    if not dela_ck_reader_sees(c) then return '[]'; end if;
    return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'doc_id', s.doc_id,
        'required', a.required, 'checklist_version', a.checklist_version)
        || case when v_pc then jsonb_build_object('doc_type', s.doc_type, 'always_use', a.always_use) else '{}'::jsonb end order by lower(s.title)), '[]')
      from playbooks s cross join lateral (select * from dela_ck_link_for(s.id, s.approved_version) z) a
      where s.org_id = c.org_id and (s.doc_type = 'sop' or (v_pc and s.doc_type = 'workflow')) and dela_ck_reader_sees(s) and a.checklist_id = c.id);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'status', s.status, 'doc_id', s.doc_id,
      'required', coalesce(l.required, a.required), 'checklist_version', coalesce(l.checklist_version, a.checklist_version))
      || case when v_pc then jsonb_build_object('doc_type', s.doc_type, 'always_use', coalesce(l.always_use, a.always_use, false)) else '{}'::jsonb end order by lower(s.title)), '[]')
    from playbooks s
    left join playbook_checklist_links l on l.sop_id = s.id and l.removed_at is null and l.checklist_id = c.id
    left join lateral (select * from dela_ck_link_for(s.id, s.approved_version) z) a on s.approved_version is not null and a.checklist_id = c.id
    where s.org_id = c.org_id and (s.doc_type = 'sop' or (v_pc and s.doc_type = 'workflow')) and (l.id is not null or a.id is not null)
      and s.status <> 'deleted' and (s.status <> 'trash' or dela_pb_rank(v_role) >= 4));
end $$;

-- The Library list's "Always uses a checklist" tag: the SOPs and Workflows of one firm's Library whose link as approved
-- with their approved version always uses its checklist. Only for a person who may read that Library on this side, and
-- only with the switch on (empty otherwise).
create or replace function dela_pc_always_ids(p_person uuid, p_side text, p_org uuid) returns uuid[] language plpgsql stable
set search_path = public, extensions, pg_temp as $$
declare v_role text := dela_pb_role(p_person, p_org);
begin
  if not dela_pc_on(p_person) or v_role is null or not dela_lib_side_ok(p_side, p_org) then return '{}'::uuid[]; end if;
  return (select coalesce(array_agg(x.id order by x.id), '{}'::uuid[]) from playbooks x
    cross join lateral (select * from dela_ck_link_for(x.id, x.approved_version) z) a
    where x.org_id = p_org and x.doc_type in ('sop', 'workflow') and x.approved_version is not null
      and x.status <> 'deleted' and (x.status <> 'trash' or dela_pb_rank(v_role) >= 4) and a.id is not null and a.always_use);
end $$;

-- ---------- The checklist that always comes along ----------

-- The gig's checklist as the page shows it (step 109c). One attached by itself also says why: auto_attached and
-- reason {document_title, checklist_title} (only on such a checklist, so every other answer is as before).
create or replace function dela_ck_gig_json(p_gig uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('checklist_id', gc.checklist_id, 'checklist_version', gc.checklist_version, 'title', gc.title, 'from_sop', gc.from_sop, 'updated_at', gc.updated_at,
    'items', gc.items, 'freelancer_items', (select count(*) from jsonb_array_elements(gc.items) x where x->>'scope' = 'freelancer'),
    'newer', (select c.approved_version > gc.checklist_version from playbooks c where c.id = gc.checklist_id and dela_ck_usable(c)))
    || case when gc.auto_attached then jsonb_build_object('auto_attached', true, 'reason', jsonb_build_object(
      'document_title', (select p.title from gigs g join playbooks p on p.id = g.playbook_id where g.id = gc.gig_id), 'checklist_title', gc.title)) else '{}'::jsonb end
  from gig_checklists gc where gc.gig_id = p_gig
$$;

-- What the gig draft attaches by itself, read before Dela AI drafts (so the grouping rides on the draft's one call): the
-- link approved with the document's approved version, when it always uses its checklist and the checklist is not
-- archived since. Items with the scope each starts in ("Attorney only" stays with the firm). Null when nothing comes along.
create or replace function dela_pc_always_preview(p_person uuid, p_side text, p_playbook uuid) returns jsonb language plpgsql stable as $$
declare x playbooks; l playbook_checklist_link_approvals; c playbooks; v_role text;
begin
  if not (dela_pc_on(p_person) and dela_ck_on(p_person)) then return null; end if;
  select * into x from playbooks where id = p_playbook;
  v_role := dela_pb_role(p_person, x.org_id);
  if x.id is null or x.approved_version is null or (v_role is null and not dela_client_role(p_person, p_side, x.org_id)) or not dela_lib_side_ok(p_side, x.org_id) then return null; end if;
  l := dela_ck_link_for(x.id, x.approved_version);
  if l.id is null or not l.always_use then return null; end if;
  select * into c from playbooks where id = l.checklist_id;
  if c.id is null or c.status in ('archived', 'trash', 'deleted') then return null; end if;
  -- Nothing comes along when no item is the freelancer's (dela_pc_gig_autoattach skips it the same way)
  if not dela_pc_has_freelancer_item(dela_ck_version_items(c.id, l.checklist_version)) then return null; end if;
  return jsonb_build_object('checklist_id', c.id, 'checklist_version', l.checklist_version, 'title', c.title, 'document_title', x.title,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i->>'id', 'text', i->>'text', 'required', coalesce((i->>'required')::boolean, true),
        'scope', case when i->>'role' = 'attorney_only' then 'firm' else 'freelancer' end) order by n), '[]')
      from jsonb_array_elements(dela_ck_version_items(c.id, l.checklist_version)) with ordinality t(i, n)));
end $$;

-- A gig drafted from a document version whose link always uses its checklist: the checklist is attached by itself, the
-- pinned version, "Attorney only" items with the firm and the others with the freelancer, no milestone yet. Runs inside
-- dela_gig_create, for the person drafting. Never fails the draft it rides on; a gig that already has a checklist keeps it.
create or replace function dela_pc_gig_autoattach(p_person uuid, p_gig uuid) returns boolean language plpgsql as $$
declare g gigs; l playbook_checklist_link_approvals; c playbooks; v_items jsonb; v_done boolean := false;
begin
  if not (dela_pc_on(p_person) and dela_ck_on(p_person)) then return false; end if;
  select * into g from gigs where id = p_gig;
  if g.id is null then return false; end if;
  l := dela_ck_link_pinned(g.checklist_link_id, g.playbook_id, g.playbook_version);
  if l.id is null or not l.always_use then return false; end if;
  select * into c from playbooks where id = l.checklist_id;
  if c.id is null or c.status in ('archived', 'trash', 'deleted') then return false; end if;
  select coalesce(jsonb_agg(x || jsonb_build_object('scope', case when x->>'role' = 'attorney_only' then 'firm' else 'freelancer' end, 'milestone', null) order by n), '[]')
  into v_items from jsonb_array_elements(dela_ck_version_items(c.id, l.checklist_version)) with ordinality t(x, n);
  -- The checklist can change after the tick (a newer version taken in): one with no item for the freelancer would make
  -- the gig impossible to post (checklist_no_scope), so it is not attached; "Use the checklist linked to this playbook"
  -- stays the attorney's choice
  if not exists (select 1 from jsonb_array_elements(v_items) x where x->>'scope' = 'freelancer') then return false; end if;
  insert into gig_checklists (gig_id, org_id, checklist_id, checklist_version, title, items, from_sop, updated_by, updated_at, auto_attached)
  values (g.id, g.org_id, c.id, l.checklist_version, c.title, v_items, true, p_person, clock_timestamp(), true)
  on conflict (gig_id) do nothing;
  v_done := found;
  if v_done then
    perform dela_audit('member', p_person, 'gig_checklist_auto_attached', 'gig', g.id::text,
      jsonb_build_object('checklist_id', c.id, 'checklist_version', l.checklist_version, 'playbook_id', g.playbook_id, 'playbook_version', g.playbook_version, 'link_id', l.id));
  end if;
  return v_done;
exception when others then
  raise warning 'checklist for gig % not attached: %', p_gig, sqlerrm;
  return false;
end $$;

-- A Team work assignment made from a document version whose link always uses its checklist: its run starts at once
-- (kind 'assignment', one run per assignment), started by the person who assigned it. The answer adds run_id with the
-- switch on (null when nothing starts) and nothing with it off. Never fails the assignment it rides on.
create or replace function dela_pc_assign_run(p_person uuid, p_assignment uuid) returns jsonb language plpgsql as $$
declare a team_assignments; l playbook_checklist_link_approvals; c playbooks; r checklist_runs; v_key text; v_id uuid;
begin
  if not dela_pc_on(p_person) then return '{}'::jsonb; end if;
  if not dela_ck_on(p_person) then return jsonb_build_object('run_id', null); end if;
  select * into a from team_assignments where id = p_assignment;
  if a.id is null or dela_team_role(p_person, a.id) = '' then return jsonb_build_object('run_id', null); end if;
  l := dela_ck_link_pinned(a.checklist_link_id, a.playbook_id, a.playbook_version);
  if l.id is null or not l.always_use then return jsonb_build_object('run_id', null); end if;
  v_key := 'assignment:' || a.id;
  select * into r from checklist_runs where occurrence_key = v_key;
  if r.id is not null then return jsonb_build_object('run_id', r.id); end if;
  if a.status in ('canceled', 'declined', 'done') then return jsonb_build_object('run_id', null); end if;
  -- The pinned version's items, as "Start checklist" takes them (step 109c)
  select * into c from playbooks where id = l.checklist_id;
  insert into checklist_runs (org_id, checklist_id, checklist_version, sop_id, sop_version, kind, occurrence_key, assignment_id, title, items, required, started_by)
  values (a.org_id, l.checklist_id, l.checklist_version, a.playbook_id, a.playbook_version, 'assignment', v_key, a.id, coalesce(c.title, 'Checklist'),
    dela_ck_version_items(l.checklist_id, l.checklist_version), l.required, p_person)
  on conflict (occurrence_key) do nothing returning id into v_id;
  if v_id is null then
    select * into r from checklist_runs where occurrence_key = v_key;
    return jsonb_build_object('run_id', r.id);
  end if;
  insert into checklist_run_history (run_id, action, person_id) values (v_id, 'started', p_person);
  perform dela_audit('member', p_person, 'checklist_run_started', 'checklist_run', v_id::text, jsonb_build_object('kind', 'assignment', 'checklist_id', l.checklist_id, 'auto', true, 'assignment_id', a.id));
  return jsonb_build_object('run_id', v_id);
exception when others then
  raise warning 'checklist run for assignment % not started: %', p_assignment, sqlerrm;
  return jsonb_build_object('run_id', null);
end $$;

-- ---------- Changes to existing functions (the replace pattern of 0243) ----------
do $mig$
declare v_src text; v_new text; v_find text;
begin
  -- A gig drafted from a document whose link always uses its checklist gets it attached by itself (switch on)
  v_src := pg_get_functiondef('dela_gig_create(uuid,jsonb)'::regprocedure);
  if position('dela_pc_gig_autoattach' in v_src) = 0 then
    v_find := '  perform dela_gig_event(v_id, ''drafted'', ''member'', p_person, jsonb_build_object(''playbook_id'', pb.id, ''version'', pb.approved_version));';
    v_new := replace(v_src, v_find, v_find || chr(10) || '  -- Step 131: the checklist the document always uses comes along (switch playbook_container)' || chr(10)
      || '  perform dela_pc_gig_autoattach(p_person, v_id);');
    if v_new = v_src then raise exception 'dela_gig_create changed (drafted event); update 0470'; end if;
    execute v_new;
  end if;

  -- A Team work assignment from such a document starts its run at once; the answer carries run_id (switch on)
  v_src := pg_get_functiondef('dela_team_assign(uuid,jsonb)'::regprocedure);
  if position('dela_pc_assign_run' in v_src) = 0 then
    v_find := 'return jsonb_build_object(''ok'', true, ''id'', v, ''duplicate'', true);';
    v_new := replace(v_src, v_find, 'return jsonb_build_object(''ok'', true, ''id'', v, ''duplicate'', true) || dela_pc_assign_run(p_person, v);');
    if v_new = v_src then raise exception 'dela_team_assign changed (duplicate); update 0470'; end if;
    v_src := v_new;
    v_find := '  return jsonb_build_object(''ok'', true, ''id'', v);';
    v_new := replace(v_src, v_find, '  return jsonb_build_object(''ok'', true, ''id'', v) || dela_pc_assign_run(p_person, v);');
    if v_new = v_src then raise exception 'dela_team_assign changed (answer); update 0470'; end if;
    execute v_new;
  end if;

  -- Approval: a Workflow's link stops the approval only while the switch is on for the person approving (SOPs as 0243)
  v_src := pg_get_functiondef('dela_pb_status(uuid,uuid,text)'::regprocedure);
  if position('dela_pc_link_block' in v_src) = 0 then
    v_find := 'dela_ck_link_block(x.id)';
    v_new := replace(v_src, v_find, 'dela_pc_link_block(p_person, x.id)');
    if v_new = v_src then raise exception 'dela_pb_status changed (checklist block); update 0470'; end if;
    execute v_new;
  end if;

  -- Another checklist attached by hand is no longer the one the document always uses ("Attached because ..." goes)
  v_src := pg_get_functiondef('dela_ck_gig_attach(uuid,text,uuid,uuid)'::regprocedure);
  if position('auto_attached' in v_src) = 0 then
    v_find := 'from_sop = excluded.from_sop, updated_by = excluded.updated_by, updated_at = excluded.updated_at;';
    v_new := replace(v_src, v_find, 'from_sop = excluded.from_sop, updated_by = excluded.updated_by, updated_at = excluded.updated_at,' || chr(10)
      || '    auto_attached = gig_checklists.auto_attached and gig_checklists.checklist_id = excluded.checklist_id;');
    if v_new = v_src then raise exception 'dela_ck_gig_attach changed (upsert); update 0470'; end if;
    execute v_new;
  end if;
end $mig$;

-- ---------- Grants ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'dela\_pc\_%' or p.proname in ('dela_lib_headings', 'dela_lib_heading_one', 'dela_lib_heading_items_set',
             'dela_lib_container_save', 'dela_lib_heading_guidance_from', 'dela_lib_heading_take_out', 'dela_lib_guidance_max', 'dela_lib_owner_role_max', 'dela_lib_heading_max', 'dela_lib_guidance_json', 'dela_lib_heading_first',
             'dela_lib_lines', 'dela_lib_paras', 'dela_lib_join', 'dela_ck_link', 'dela_ck_link_get', 'dela_ck_link_snapshot', 'dela_ck_sops_linking',
             'dela_ck_gig_json', 'dela_ck_gig_attach', 'dela_gig_create', 'dela_team_assign', 'dela_pb_status')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
