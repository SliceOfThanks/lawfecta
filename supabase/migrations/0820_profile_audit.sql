-- Step 149 (docs/briefs/step-149-profile-audit.md, Stacey 2026-12-24): the profile audit by Dela AI, for freelancers.
-- A freelancer asks Dela AI to review their saved profile, part by part. Each criterion gets a level (0 Missing, 1 Vague,
-- 2 Useful, 3 Strong), each part at most one help item (a rewrite, a few questions, or advice). The server works out
-- the number from the levels and the weights; the AI never returns one. Nothing here writes the profile.
-- Behind the switch profile_audit (off). The number has its own switch, profile_audit_score (off).
-- Additive: two switches, five settings, four tables and functions. Nothing is removed, renamed or replaced.

insert into feature_switches (key, label, gate) values
  ('profile_audit', 'Profile audit by Dela AI: a freelancer''s profile reviewed part by part, with rewrites and questions (step 149)', 'Stacey''s agent check of step 149, then her word'),
  ('profile_audit_score', 'Profile audit: the number, the points and the bands (step 149; needs profile_audit)', 'The trial of the score in the step 149 brief, then Stacey''s word')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('ai.credits.profile_audit', '1'::jsonb, 'Profile audit: Dela AI actions for one audit run (Lawfecta''s key only)', 'Profile audit', 'credits', 'C', 'Stacey 2026-12-24 (step 149 brief: each audit run uses a Dela AI action)', 'Nothing is counted on the member''s own key. A failed or unusable answer uses none.'),
  ('ai.credits.profile_audit_rewrite', '1'::jsonb, 'Profile audit: Dela AI actions for each rewrite, each draft from answers and each "Try again" (Lawfecta''s key only)', 'Profile audit', 'credits', 'C', 'Stacey 2026-12-24 (step 149 brief: "each one is one action")', 'Nothing is counted on the member''s own key. A failed or unusable answer uses none.'),
  ('profile_audit.weights', '{"h1":7,"h2":8,"s1":5,"s2":8,"s3":7,"e1":12,"e2":7,"e3":7,"e4":8,"e5":6,"k1":6,"k2":4,"d1":5,"p1":5,"p2":3,"p3":2}'::jsonb, 'Profile audit: the points of each criterion (they add up to 100)', 'Profile audit', 'points', 'C', 'Stacey 2026-12-24 (step 149 brief, the weights table: "It looks good")', 'Experience is the largest part (40). A criterion that does not apply leaves the total.'),
  ('profile_audit.bands', '[{"min":0,"name":"Getting started"},{"min":40,"name":"Taking shape"},{"min":65,"name":"Clear"},{"min":85,"name":"Strong"}]'::jsonb, 'Profile audit: where each band of the score starts, and its name', 'Profile audit', 'score', 'C', 'Stacey 2026-12-24 (step 149 brief, question 9; suggested by Claude)', 'Below 40 Getting started, 40 to 64 Taking shape, 65 to 84 Clear, 85 and above Strong.'),
  ('profile_audit.questions_max', '5'::jsonb, 'Profile audit: the most questions Dela AI asks for one part', 'Profile audit', 'questions', 'C', 'Stacey 2026-12-24 (step 149 brief: "Up to 5 short questions"; suggested by Claude)', 'Between 1 and 8. Any answer may be left empty.')
on conflict (key) do nothing;

-- One row for each audit run. Append-only: the history is kept, a correction is a new run. A row is never changed.
-- The one way a row leaves is dela_profile_audit_erase (the Lawfecta Team, with a reason, written to the audit log):
-- an audit holds a copy of what the member wrote, and a member may ask for their copies to be removed.
create table if not exists profile_audits (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  side text not null default 'freelancer' check (side = 'freelancer'),
  created_at timestamptz not null default now(),
  request_id text not null check (length(request_id) between 1 and 80),
  profile_hash text not null,
  box_hashes jsonb not null default '{}',
  levels jsonb not null default '{}',
  integrity jsonb not null default '{}',
  score numeric,
  source text not null default '',
  provider text not null default '',
  model text not null default '',
  unique (person_id, request_id)
);
alter table profile_audits enable row level security;
revoke all on profile_audits from public, anon, authenticated;
create index if not exists profile_audits_person on profile_audits (person_id, created_at desc);
create or replace function dela_profile_audits_append_only() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  -- Only dela_profile_audit_erase sets this, for its own transaction; every other delete and every update is refused
  if tg_op = 'DELETE' and current_setting('dela.profile_audit_erase', true) = 'on' then return old; end if;
  raise exception 'profile_audits is append-only';
end $$;
revoke all on function dela_profile_audits_append_only() from public, anon, authenticated;
drop trigger if exists profile_audits_append_only on profile_audits;
create trigger profile_audits_append_only before update or delete on profile_audits for each row execute function dela_profile_audits_append_only();

-- The help items of an audit: at most one for each part. The answers a member types to the questions are never stored.
-- source: 'audit' now; 'completed_gig' is kept for the later step (recommendations from completed gigs).
create table if not exists profile_audit_items (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references profile_audits(id),
  person_id uuid not null references people(id),
  part text not null check (part in ('headline', 'summary', 'experience', 'services', 'education', 'whole')),
  target_field text check (target_field in ('headline', 'summary', 'experience', 'education')),
  source text not null default 'audit' check (source in ('audit', 'completed_gig')),
  kind text not null check (kind in ('rewrite', 'questions', 'advice')),
  priority text not null default 'recommended' check (priority in ('high', 'recommended')),
  title text not null default '',
  reason text not null default '',
  questions jsonb not null default '[]',
  rewrite text not null default '',
  rewrite_at timestamptz,
  rewrite_request_id text not null default '',
  -- Every request id a rewrite of this item was asked with: a request that comes again is answered from here
  rewrite_request_ids text[] not null default '{}',
  -- What Dela AI said it left out of the proposal and why (one sentence, or empty)
  rewrite_left_out text not null default '',
  software jsonb,
  state text not null default 'new' check (state in ('new', 'used', 'dismissed')),
  state_at timestamptz,
  created_at timestamptz not null default now(),
  unique (audit_id, part, source)
);
alter table profile_audit_items enable row level security;
revoke all on profile_audit_items from public, anon, authenticated;
create index if not exists profile_audit_items_person on profile_audit_items (person_id, audit_id);

-- What the member told the audit about their profile ("Nothing to add" on Education)
create table if not exists profile_audit_prefs (
  person_id uuid primary key references people(id),
  education_none boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table profile_audit_prefs enable row level security;
revoke all on profile_audit_prefs from public, anon, authenticated;

-- The work Dela AI is doing for a member right now: one row while an audit run or a rewrite waits for the AI's answer,
-- so a second request for the same work (two tabs, a double click) waits for the first and never calls the AI too.
-- work_key: 'run:' + the profile hash + ':' + the id of the audit before (or 'first'), or 'rewrite:' + the item id.
-- A claim is released when the request ends; one left behind (a request that died) is taken over once it is older
-- than the time the api passes in (AUDIT_INFLIGHT in lib/profiles/audit.ts, the one place that number lives).
create table if not exists profile_audit_inflight (
  person_id uuid not null references people(id),
  work_key text not null check (length(work_key) between 1 and 200),
  token uuid not null default gen_random_uuid(),
  claimed_at timestamptz not null default clock_timestamp(),
  primary key (person_id, work_key)
);
alter table profile_audit_inflight enable row level security;
revoke all on profile_audit_inflight from public, anon, authenticated;

-- May this person use the audit: the switch is on for them and they have a Freelancer workspace that is not closed
create or replace function dela_profile_audit_may(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('profile_audit', p_person)
    and exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = 'freelancer' and sp.status <> 'closed')
$$;

create or replace function dela_profile_audit_item_json(i profile_audit_items) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', i.id, 'audit_id', i.audit_id, 'part', i.part, 'target_field', i.target_field, 'source', i.source, 'kind', i.kind, 'priority', i.priority,
    'title', i.title, 'reason', i.reason, 'questions', i.questions, 'rewrite', i.rewrite, 'rewrite_at', i.rewrite_at, 'rewrite_request_id', i.rewrite_request_id,
    'rewrite_request_ids', to_jsonb(i.rewrite_request_ids), 'left_out', i.rewrite_left_out, 'software', i.software, 'state', i.state, 'state_at', i.state_at)
$$;

create or replace function dela_profile_audit_json(a profile_audits) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', a.id, 'created_at', a.created_at, 'request_id', a.request_id, 'profile_hash', a.profile_hash, 'box_hashes', a.box_hashes,
    'levels', a.levels, 'integrity', a.integrity, 'score', a.score, 'source', a.source, 'provider', a.provider, 'model', a.model,
    'items', (select coalesce(jsonb_agg(dela_profile_audit_item_json(i) order by i.created_at, i.id), '[]') from profile_audit_items i where i.audit_id = a.id))
$$;

-- Everything a call needs, in one read: the switches, the saved freelancer profile, the names of its categories, the
-- member's choices, the latest audit with its help items, and the score of the audit before it.
-- p_request_id: when an audit of this person already has it, that audit is returned as "same" (the request came twice).
create or replace function dela_profile_audit_read(p_person uuid, p_request_id text default null) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare mp member_profiles; a profile_audits; b profile_audits; s profile_audits; v_cats jsonb;
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  select * into mp from member_profiles where person_id = p_person and side = 'freelancer';
  select * into a from profile_audits where person_id = p_person order by created_at desc, id desc limit 1;
  if a.id is not null then
    select * into b from profile_audits where person_id = p_person and id <> a.id order by created_at desc, id desc limit 1;
  end if;
  if coalesce(p_request_id, '') <> '' then select * into s from profile_audits where person_id = p_person and request_id = p_request_id; end if;
  select coalesce(jsonb_agg(c.name order by c.name), '[]') into v_cats
    from (select distinct dela_category_name(k) as name from jsonb_array_elements_text(case when jsonb_typeof(mp.body->'categories') = 'array' then mp.body->'categories' else '[]'::jsonb end) k) c
    where c.name is not null;
  return jsonb_build_object('ok', true, 'on', true, 'score_on', dela_switch_on('profile_audit_score', p_person),
    'exists', mp.person_id is not null, 'body', coalesce(mp.body, '{}'), 'version', coalesce(mp.version, 0),
    'categories', v_cats, 'category_top', coalesce(dela_category_name(mp.body->>'category_top'), ''),
    'prefs', jsonb_build_object('education_none', coalesce((select education_none from profile_audit_prefs where person_id = p_person), false)),
    'audit', case when a.id is null then null else dela_profile_audit_json(a) end,
    'prev', case when b.id is null then null else jsonb_build_object('id', b.id, 'score', b.score, 'created_at', b.created_at) end,
    'same', case when s.id is null then null else s.id end);
end $$;

-- Stores one audit run with its help items. The same request_id twice stores one audit and returns it. So do two runs
-- of the same saved profile sent at the same moment: the second finds the audit the first stored (same profile_hash).
-- p: request_id, profile_hash, box_hashes, levels, integrity, score (null while an integrity check is in review), source,
-- provider, model (of the very AI call that judged this run; empty when nothing was asked),
-- items: [{part, target_field, kind, priority, title, reason, questions, rewrite, rewrite_at, rewrite_request_id, rewrite_request_ids, left_out, software, state, state_at}]
-- (an item carried over from the audit before keeps its rewrite and its state).
-- A rewrite goes to the box of its own part only: target_field is kept when it names the item's part.
create or replace function dela_profile_audit_write(p_person uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_req text := left(btrim(coalesce(p->>'request_id', '')), 80); v_id uuid; l profile_audits; i jsonb; v_score numeric;
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if v_req = '' or coalesce(p->>'profile_hash', '') = '' or coalesce(jsonb_typeof(p->'levels'), '') <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  -- One at a time for a person, so the same request sent twice at once still stores one audit
  perform pg_advisory_xact_lock(hashtext('profile_audit:' || p_person::text));
  select id into v_id from profile_audits where person_id = p_person and request_id = v_req;
  if v_id is not null then return jsonb_build_object('ok', true, 'id', v_id, 'duplicate', true); end if;
  -- The profile was already audited as it is now (another run of it finished first): that audit is the answer
  select * into l from profile_audits where person_id = p_person order by created_at desc, id desc limit 1;
  if l.id is not null and l.profile_hash = left(p->>'profile_hash', 80) then return jsonb_build_object('ok', true, 'id', l.id, 'duplicate', true); end if;
  v_score := case when jsonb_typeof(p->'score') = 'number' then least(greatest((p->>'score')::numeric, 0), 100) else null end;
  -- The time of the clock, not of the transaction: two runs stored in one transaction still have an order
  insert into profile_audits (person_id, created_at, request_id, profile_hash, box_hashes, levels, integrity, score, source, provider, model)
  values (p_person, clock_timestamp(), v_req, left(p->>'profile_hash', 80), coalesce(p->'box_hashes', '{}'), p->'levels', coalesce(p->'integrity', '{}'), v_score,
    left(coalesce(p->>'source', ''), 20), left(coalesce(p->>'provider', ''), 40), left(coalesce(p->>'model', ''), 80))
  returning id into v_id;
  for i in select * from jsonb_array_elements(case when jsonb_typeof(p->'items') = 'array' then p->'items' else '[]'::jsonb end) loop
    continue when i->>'part' not in ('headline', 'summary', 'experience', 'services', 'education', 'whole') or i->>'kind' not in ('rewrite', 'questions', 'advice');
    insert into profile_audit_items (audit_id, person_id, part, target_field, kind, priority, title, reason, questions, rewrite, rewrite_at, rewrite_request_id, rewrite_request_ids, rewrite_left_out, software, state, state_at)
    values (v_id, p_person, i->>'part', case when i->>'target_field' in ('headline', 'summary', 'experience', 'education') and i->>'target_field' = i->>'part' then i->>'target_field' end, i->>'kind',
      case when i->>'priority' = 'high' then 'high' else 'recommended' end, left(coalesce(i->>'title', ''), 160), left(coalesce(i->>'reason', ''), 400),
      case when jsonb_typeof(i->'questions') = 'array' then i->'questions' else '[]'::jsonb end, left(coalesce(i->>'rewrite', ''), 3000),
      nullif(i->>'rewrite_at', '')::timestamptz, left(coalesce(i->>'rewrite_request_id', ''), 80),
      case when jsonb_typeof(i->'rewrite_request_ids') = 'array' then array(select left(x, 80) from jsonb_array_elements_text(i->'rewrite_request_ids') x limit 200) else '{}'::text[] end,
      left(coalesce(i->>'left_out', ''), 400), case when jsonb_typeof(i->'software') = 'array' then i->'software' end,
      case when i->>'state' in ('used', 'dismissed') then i->>'state' else 'new' end, nullif(i->>'state_at', '')::timestamptz)
    on conflict (audit_id, part, source) do nothing;
  end loop;
  return jsonb_build_object('ok', true, 'id', v_id, 'duplicate', false);
end $$;

-- One help item of this person, with the box hashes of its audit. Another person's item is "not_found".
-- latest: it belongs to the person's newest audit (only those can be rewritten).
create or replace function dela_profile_audit_item(p_person uuid, p_item uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare i profile_audit_items; a profile_audits;
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  select * into i from profile_audit_items where id = p_item and person_id = p_person;
  if i.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into a from profile_audits where id = i.audit_id;
  return jsonb_build_object('ok', true, 'item', dela_profile_audit_item_json(i), 'box_hashes', a.box_hashes, 'levels', a.levels,
    'latest', not exists (select 1 from profile_audits x where x.person_id = p_person and (x.created_at, x.id) > (a.created_at, a.id)));
end $$;

-- Keeps the proposal Dela AI wrote for an item (the latest one replaces the one before). Never touches the profile.
-- Every request id is remembered on the item, so the same request sent again later is answered with what is stored.
create or replace function dela_profile_audit_rewrite_set(p_person uuid, p_item uuid, p_text text, p_request_id text, p_software jsonb default null, p_left_out text default '') returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare i profile_audit_items; v_req text := left(btrim(coalesce(p_request_id, '')), 80);
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if btrim(coalesce(p_text, '')) = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  update profile_audit_items set rewrite = left(p_text, 3000), rewrite_at = now(), rewrite_request_id = v_req,
    rewrite_request_ids = case when v_req = '' or v_req = any(rewrite_request_ids) then rewrite_request_ids else (rewrite_request_ids || v_req)[greatest(cardinality(rewrite_request_ids) + 1 - 199, 1):] end,
    rewrite_left_out = left(btrim(coalesce(p_left_out, '')), 400),
    software = case when jsonb_typeof(p_software) = 'array' then p_software end
  where id = p_item and person_id = p_person and target_field is not null returning * into i;
  if i.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'item', dela_profile_audit_item_json(i));
end $$;

-- The member's own mark on an item: new, used ("Use this") or dismissed. Setting the same state again changes nothing.
-- "used" is only for an item of the person's newest audit that has a proposal: anything else is bad_state.
create or replace function dela_profile_audit_state_set(p_person uuid, p_item uuid, p_state text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare i profile_audit_items;
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if p_state is null or p_state not in ('new', 'used', 'dismissed') then return jsonb_build_object('ok', false, 'reason', 'bad_state'); end if;
  select * into i from profile_audit_items where id = p_item and person_id = p_person;
  if i.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_state = 'used' and i.state <> 'used' and (i.rewrite = ''
      or i.audit_id is distinct from (select a.id from profile_audits a where a.person_id = p_person order by a.created_at desc, a.id desc limit 1)) then
    return jsonb_build_object('ok', false, 'reason', 'bad_state');
  end if;
  update profile_audit_items set state_at = case when state = p_state then state_at else now() end, state = p_state
  where id = p_item and person_id = p_person returning * into i;
  return jsonb_build_object('ok', true, 'item', dela_profile_audit_item_json(i));
end $$;

create or replace function dela_profile_audit_prefs_set(p_person uuid, p_education_none boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if p_education_none is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into profile_audit_prefs (person_id, education_none) values (p_person, p_education_none)
  on conflict (person_id) do update set education_none = excluded.education_none, updated_at = now();
  return jsonb_build_object('ok', true, 'prefs', jsonb_build_object('education_none', p_education_none));
end $$;

-- Takes the claim on one piece of work, or says another request holds it ("busy"). A claim older than p_expiry_seconds
-- was left behind and is taken over. The token is what releases it, so a request never releases another one's claim.
create or replace function dela_profile_audit_claim(p_person uuid, p_key text, p_expiry_seconds int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_key text := left(btrim(coalesce(p_key, '')), 200); v_token uuid;
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if v_key = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into profile_audit_inflight as f (person_id, work_key) values (p_person, v_key)
  on conflict (person_id, work_key) do update set token = gen_random_uuid(), claimed_at = clock_timestamp()
    where f.claimed_at < clock_timestamp() - make_interval(secs => greatest(coalesce(p_expiry_seconds, 0), 1))
  returning f.token into v_token;
  if v_token is null then return jsonb_build_object('ok', false, 'reason', 'busy'); end if;
  return jsonb_build_object('ok', true, 'token', v_token);
end $$;

-- Gives the claim back. Not tied to the switch: a claim is always released, whatever happened meanwhile.
create or replace function dela_profile_audit_release(p_person uuid, p_key text, p_token uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  delete from profile_audit_inflight where person_id = p_person and work_key = left(btrim(coalesce(p_key, '')), 200) and token = p_token;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'released', n > 0);
end $$;

-- For the Lawfecta Team (owner or support): removes every stored audit of one person, with the help items and their
-- proposals, and any claim in flight. These hold copies of what the member wrote on their profile. The member's
-- choices (profile_audit_prefs) and the profile itself stay. One line goes to the audit log: who, whom, the reason and
-- how many rows, never the text. A second call finds nothing, removes nothing and logs nothing.
create or replace function dela_profile_audit_erase(p_actor uuid, p_person uuid, p_reason text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_reason text := left(btrim(coalesce(p_reason, '')), 300); v_items int; v_audits int; v_claims int;
begin
  perform dela_require_staff(p_actor, array['support']);
  if v_reason = '' then return jsonb_build_object('ok', false, 'reason', 'reason_needed'); end if;
  if p_person is null or not exists (select 1 from people where id = p_person) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  -- The same lock as a run being stored, so an audit written at this moment is either removed too or comes after
  perform pg_advisory_xact_lock(hashtext('profile_audit:' || p_person::text));
  delete from profile_audit_inflight where person_id = p_person;
  get diagnostics v_claims = row_count;
  delete from profile_audit_items where person_id = p_person or audit_id in (select id from profile_audits where person_id = p_person);
  get diagnostics v_items = row_count;
  perform set_config('dela.profile_audit_erase', 'on', true);
  delete from profile_audits where person_id = p_person;
  get diagnostics v_audits = row_count;
  perform set_config('dela.profile_audit_erase', 'off', true);
  if v_audits + v_items + v_claims > 0 then
    perform dela_audit('staff', p_actor, 'profile_audit_erased', 'person', p_person::text,
      jsonb_build_object('reason', v_reason, 'audits', v_audits, 'items', v_items, 'claims', v_claims));
  end if;
  return jsonb_build_object('ok', true, 'erased', v_audits + v_items + v_claims > 0, 'audits', v_audits, 'items', v_items, 'claims', v_claims);
end $$;

-- For the Lawfecta Team: the latest audit of a member (the date, the score, the levels and the checks). Read only.
-- Stored audits stay readable here when the switch is off.
create or replace function dela_profile_audit_admin(p_actor uuid, p_bd bigint) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare p people; a profile_audits;
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  select * into p from people where bd_member_id = p_bd;
  if p.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into a from profile_audits where person_id = p.id order by created_at desc, id desc limit 1;
  return jsonb_build_object('ok', true, 'person_id', p.id, 'name', p.display_name, 'bd_member_id', p.bd_member_id,
    'audits', (select count(*) from profile_audits where person_id = p.id),
    'audit', case when a.id is null then null else jsonb_build_object('id', a.id, 'created_at', a.created_at, 'levels', a.levels, 'integrity', a.integrity,
      'score', a.score, 'source', a.source, 'provider', a.provider, 'model', a.model) end);
end $$;

-- For the People list of the admin area: the latest audit of each of these members, in short, keyed by member number
create or replace function dela_profile_audit_admin_list(p_actor uuid, p_bds bigint[]) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  return (select coalesce(jsonb_object_agg(x.bd, x.j), '{}') from (
    select distinct on (pe.id) pe.bd_member_id::text bd, jsonb_build_object('id', a.id, 'created_at', a.created_at, 'score', a.score, 'integrity', a.integrity) j
    from people pe join profile_audits a on a.person_id = pe.id
    where pe.bd_member_id = any(coalesce(p_bds, '{}'))
    order by pe.id, a.created_at desc, a.id desc) x);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_profile_audit_may(uuid)', 'dela_profile_audit_item_json(profile_audit_items)', 'dela_profile_audit_json(profile_audits)',
    'dela_profile_audit_read(uuid, text)', 'dela_profile_audit_write(uuid, jsonb)', 'dela_profile_audit_item(uuid, uuid)',
    'dela_profile_audit_rewrite_set(uuid, uuid, text, text, jsonb, text)', 'dela_profile_audit_state_set(uuid, uuid, text)', 'dela_profile_audit_prefs_set(uuid, boolean)',
    'dela_profile_audit_admin(uuid, bigint)', 'dela_profile_audit_admin_list(uuid, bigint[])',
    'dela_profile_audit_claim(uuid, text, int)', 'dela_profile_audit_release(uuid, text, uuid)', 'dela_profile_audit_erase(uuid, uuid, text)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;

-- ---------- The settings check: the most questions for one part is a whole number from 1 to 8 ----------
-- The same way migration 0620 added its checks: the admin area's "save a setting" refuses the value, with the reason
-- bad_value and a sentence, before anything is written. The api reads the setting as it is, so no other value gets in.
do $mig$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('dela_admin_set_setting'::regproc);
  if position('profile_audit.questions_max' in v_def) = 0 then
    v_new := replace(v_def, $r$  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$,
      $r$  if p_key = 'profile_audit.questions_max' and not coalesce((p_value #>> '{}') ~ '^[1-8]$', false) then
    return jsonb_build_object('ok', false, 'reason', 'bad_value', 'message', 'Enter a whole number from 1 to 8.'); end if;

  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$);
    if v_new = v_def then raise exception 'dela_admin_set_setting: settings_history line not found'; end if;
    execute v_new;
  end if;
end $mig$;
