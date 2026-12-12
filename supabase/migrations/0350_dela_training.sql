-- Step 122b (docs/briefs/step-122-dela-ai-guided-conversation.md), Stacey 2026-12-12: the admin page "Dela AI training".
-- The Lawfecta Team writes training material for each top-level category freelancers are listed in, and state rules
-- (the state, the topic, what the playbook must contain, the source and the dates). Dela AI is sent only Live entries
-- of the categories a chat is about, and only Live rules of the firm's state inside their dates. A rule is recommended
-- to the attorney with its source; the attorney confirms it. Nothing here is written by Claude: the tables start empty.
-- Additive: one switch (off), two settings, four tables and their functions. Nothing older changes.
insert into feature_switches (key, label, gate) values
  ('dela_training', 'Dela AI uses the Lawfecta Team''s training material and state rules for the category a chat is about (step 122b)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

-- The same two rows, word for word, as config/decisions.json writes them into 0003.
insert into settings (key, value, label, section, unit, status, source, note) values ('ai.training.max_chars', '6000'::jsonb, 'Most training text, in characters, Dela AI is sent for one answer', 'UX Phase 4: approved version, AI helpers, appearance', 'characters', 'R', 'Claude 2026-12-12 (step 122b), waiting for Stacey', 'The Live training entries of the chat''s categories are cut to this length together. State rules are sent in full after them.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('ai.training.max_categories', '2'::jsonb, 'Most top-level categories one chat with Dela AI can use training material from', 'UX Phase 4: approved version, AI helpers, appearance', 'categories', 'R', 'Claude 2026-12-12 (step 122b), waiting for Stacey', 'Dela AI picks the categories from the conversation and shows them as its focus. The member can change them.') on conflict (key) do nothing;

-- ---------- Training material: one entry belongs to one top-level category ----------
create table if not exists dela_training (
  id uuid primary key default gen_random_uuid(),
  top_key text not null references bd_categories(key),
  sub_keys text[] not null default '{}',
  title text not null,
  body text not null default '',
  keywords text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'live', 'retired')),
  version int not null default 1,
  request_id text,
  created_by uuid not null references people(id),
  updated_by uuid not null references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists dela_training_request on dela_training (created_by, request_id) where request_id is not null;
create index if not exists dela_training_live on dela_training (top_key) where status = 'live';
alter table dela_training enable row level security;
revoke all on dela_training from public, anon, authenticated;

-- Every saved version, kept for good
create table if not exists dela_training_versions (
  id bigserial primary key,
  training_id uuid not null references dela_training(id),
  version int not null,
  snapshot jsonb not null,
  action text not null,
  saved_by uuid not null references people(id),
  saved_at timestamptz not null default now(),
  unique (training_id, version)
);
alter table dela_training_versions enable row level security;
revoke all on dela_training_versions from public, anon, authenticated;
drop trigger if exists dela_training_versions_append_only on dela_training_versions;
create trigger dela_training_versions_append_only before update or delete on dela_training_versions for each row execute function dela_no_change();

-- ---------- State rules: 'US' means every state ----------
create table if not exists dela_state_rules (
  id uuid primary key default gen_random_uuid(),
  state text not null check (state ~ '^[A-Z]{2}$'),
  topic text not null,
  top_keys text[] not null default '{}',
  triggers text[] not null default '{}',
  requirement text not null default '',
  source_url text not null default '' check (source_url = '' or source_url ~ '^https://'),
  effective_from date,
  effective_until date,
  status text not null default 'draft' check (status in ('draft', 'live', 'retired')),
  version int not null default 1,
  request_id text,
  created_by uuid not null references people(id),
  updated_by uuid not null references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_from is null or effective_until is null or effective_until >= effective_from)
);
create unique index if not exists dela_state_rules_request on dela_state_rules (created_by, request_id) where request_id is not null;
create index if not exists dela_state_rules_live on dela_state_rules (state) where status = 'live';
alter table dela_state_rules enable row level security;
revoke all on dela_state_rules from public, anon, authenticated;

create table if not exists dela_state_rule_versions (
  id bigserial primary key,
  rule_id uuid not null references dela_state_rules(id),
  version int not null,
  snapshot jsonb not null,
  action text not null,
  saved_by uuid not null references people(id),
  saved_at timestamptz not null default now(),
  unique (rule_id, version)
);
alter table dela_state_rule_versions enable row level security;
revoke all on dela_state_rule_versions from public, anon, authenticated;
drop trigger if exists dela_state_rule_versions_append_only on dela_state_rule_versions;
create trigger dela_state_rule_versions_append_only before update or delete on dela_state_rule_versions for each row execute function dela_no_change();

-- ---------- Small helpers ----------
-- The state codes a rule may carry: the 50 states, DC, and US for every state
create or replace function dela_training_states() returns text[] language sql immutable set search_path = public, extensions, pg_temp as $$
  select array['US', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
    'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY']
$$;

-- A list of words from the form: trimmed, lower case, no doubles, at most p_max of at most 60 characters
create or replace function dela_training_words(p jsonb, p_max int) returns text[] language sql immutable set search_path = public, extensions, pg_temp as $$
  select coalesce(array_agg(w order by o), '{}') from (
    select w, min(o) as o from (
      select lower(left(trim(regexp_replace(x, '\s+', ' ', 'g')), 60)) as w, o
      from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality t(x, o)) a
    where w <> '' group by w order by min(o) limit greatest(p_max, 0)) b
$$;

-- Any Lawfecta Team admin (Stacey 2026-12-12) may write an entry and make it Live. Checked at the moment of each call.
create or replace function dela_training_staff(p_actor uuid) returns void language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'finance']);
end $$;

create or replace function dela_training_row(t dela_training) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', t.id, 'top_key', t.top_key, 'top_name', (select name from bd_categories where key = t.top_key), 'sub_keys', to_jsonb(t.sub_keys),
    'title', t.title, 'body', t.body, 'keywords', to_jsonb(t.keywords), 'status', t.status, 'version', t.version, 'updated_at', t.updated_at,
    'updated_by', (select display_name from people where id = t.updated_by))
$$;

create or replace function dela_state_rule_row(r dela_state_rules) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', r.id, 'state', r.state, 'topic', r.topic, 'top_keys', to_jsonb(r.top_keys), 'triggers', to_jsonb(r.triggers),
    'requirement', r.requirement, 'source_url', r.source_url, 'effective_from', r.effective_from, 'effective_until', r.effective_until,
    'status', r.status, 'version', r.version, 'updated_at', r.updated_at, 'updated_by', (select display_name from people where id = r.updated_by))
$$;

-- ---------- The admin page ----------
-- The active top-level categories with their sub categories, for the two forms
create or replace function dela_admin_training_categories(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_training_staff(p_actor);
  return jsonb_build_object('ok', true, 'tops', coalesce((select jsonb_agg(jsonb_build_object('key', t.key, 'name', t.name,
      'subs', coalesce((select jsonb_agg(jsonb_build_object('key', s.key, 'name', s.name) order by s.sort, s.name)
        from bd_categories s where s.active and s.kind = 'sub' and s.top_key = t.key and s.parent_key is null), '[]'::jsonb)) order by t.sort, t.name)
    from bd_categories t where t.active and t.kind = 'top'), '[]'::jsonb));
end $$;

create or replace function dela_admin_training_list(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_training_staff(p_actor);
  return jsonb_build_object('ok', true,
    'switch', (select jsonb_build_object('key', key, 'state', state) from feature_switches where key = 'dela_training'),
    'max_chars', dela_int_setting('ai.training.max_chars', 6000), 'max_categories', dela_int_setting('ai.training.max_categories', 2),
    'entries', coalesce((select jsonb_agg(dela_training_row(t) order by t.top_key, t.updated_at desc) from dela_training t), '[]'::jsonb));
end $$;

-- Create (p_id null) or edit. A save always leaves the entry a draft: "Make live" is its own step. An edit needs the
-- version the form was opened with. A second create with the same request ID answers with the first one's entry.
create or replace function dela_admin_training_save(p_actor uuid, p_id uuid, p jsonb, p_version int, p_request_id text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare t dela_training; v_top text := coalesce(p->>'top_key', ''); v_title text := trim(coalesce(p->>'title', '')); v_body text := coalesce(p->>'body', '');
  v_subs text[]; v_keys text[] := dela_training_words(p->'keywords', 30); v_req text := nullif(left(trim(coalesce(p_request_id, '')), 80), '');
begin
  perform dela_training_staff(p_actor);
  if not exists (select 1 from bd_categories where key = v_top and kind = 'top' and active) then return jsonb_build_object('ok', false, 'reason', 'bad_category'); end if;
  if length(v_title) < 3 or length(v_title) > 120 then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(v_body) > 20000 then return jsonb_build_object('ok', false, 'reason', 'too_long'); end if;
  select coalesce(array_agg(distinct x), '{}') into v_subs from jsonb_array_elements_text(case when jsonb_typeof(p->'sub_keys') = 'array' then p->'sub_keys' else '[]'::jsonb end) x;
  if exists (select 1 from unnest(v_subs) x where not exists (select 1 from bd_categories c where c.key = x and c.kind = 'sub' and c.top_key = v_top and c.active)) then
    return jsonb_build_object('ok', false, 'reason', 'bad_sub_category');
  end if;
  if p_id is null then
    if v_req is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    insert into dela_training (top_key, sub_keys, title, body, keywords, request_id, created_by, updated_by)
    values (v_top, v_subs, v_title, v_body, v_keys, v_req, p_actor, p_actor)
    on conflict (created_by, request_id) where request_id is not null do nothing returning * into t;
    if t.id is null then
      select * into t from dela_training where created_by = p_actor and request_id = v_req;
      return jsonb_build_object('ok', true, 'again', true, 'entry', dela_training_row(t));
    end if;
    insert into dela_training_versions (training_id, version, snapshot, action, saved_by) values (t.id, t.version, dela_training_row(t), 'created', p_actor);
  else
    select * into t from dela_training where id = p_id for update;
    if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if p_version is distinct from t.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', t.version); end if;
    update dela_training set top_key = v_top, sub_keys = v_subs, title = v_title, body = v_body, keywords = v_keys, status = 'draft',
      version = version + 1, updated_by = p_actor, updated_at = now() where id = t.id returning * into t;
    insert into dela_training_versions (training_id, version, snapshot, action, saved_by) values (t.id, t.version, dela_training_row(t), 'saved', p_actor);
  end if;
  perform dela_audit('staff', p_actor, 'training_saved', 'dela_training', t.id::text, jsonb_build_object('version', t.version, 'top_key', t.top_key));
  return jsonb_build_object('ok', true, 'entry', dela_training_row(t));
end $$;

-- Draft, Live or Retired. Each change is a new version. Asking for the status the entry already has changes nothing.
create or replace function dela_admin_training_status(p_actor uuid, p_id uuid, p_status text, p_version int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare t dela_training;
begin
  perform dela_training_staff(p_actor);
  if p_status is null or p_status not in ('draft', 'live', 'retired') then return jsonb_build_object('ok', false, 'reason', 'bad_status'); end if;
  select * into t from dela_training where id = p_id for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.status = p_status then return jsonb_build_object('ok', true, 'again', true, 'entry', dela_training_row(t)); end if;
  if p_version is distinct from t.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', t.version); end if;
  if p_status = 'live' and length(trim(t.body)) < 20 then return jsonb_build_object('ok', false, 'reason', 'too_short'); end if;
  if p_status = 'live' and not exists (select 1 from bd_categories where key = t.top_key and kind = 'top' and active) then return jsonb_build_object('ok', false, 'reason', 'bad_category'); end if;
  update dela_training set status = p_status, version = version + 1, updated_by = p_actor, updated_at = now() where id = t.id returning * into t;
  insert into dela_training_versions (training_id, version, snapshot, action, saved_by) values (t.id, t.version, dela_training_row(t), p_status, p_actor);
  perform dela_audit('staff', p_actor, 'training_' || p_status, 'dela_training', t.id::text, jsonb_build_object('version', t.version));
  return jsonb_build_object('ok', true, 'entry', dela_training_row(t));
end $$;

create or replace function dela_admin_state_rules_list(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_training_staff(p_actor);
  return jsonb_build_object('ok', true, 'today', current_date,
    'rules', coalesce((select jsonb_agg(dela_state_rule_row(r) order by r.state, r.topic, r.updated_at desc) from dela_state_rules r), '[]'::jsonb));
end $$;

create or replace function dela_admin_state_rule_save(p_actor uuid, p_id uuid, p jsonb, p_version int, p_request_id text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r dela_state_rules; v_state text := upper(trim(coalesce(p->>'state', ''))); v_topic text := trim(coalesce(p->>'topic', '')); v_need text := coalesce(p->>'requirement', '');
  v_url text := trim(coalesce(p->>'source_url', '')); v_tops text[]; v_trig text[] := dela_training_words(p->'triggers', 30); v_from date; v_until date;
  v_req text := nullif(left(trim(coalesce(p_request_id, '')), 80), '');
begin
  perform dela_training_staff(p_actor);
  if not (v_state = any(dela_training_states())) then return jsonb_build_object('ok', false, 'reason', 'bad_state'); end if;
  if length(v_topic) < 3 or length(v_topic) > 120 then return jsonb_build_object('ok', false, 'reason', 'topic_needed'); end if;
  if length(v_need) > 4000 then return jsonb_build_object('ok', false, 'reason', 'too_long'); end if;
  if v_url <> '' and (v_url !~ '^https://[^\s/]+\.[^\s/]+(/\S*)?$' or length(v_url) > 500) then return jsonb_build_object('ok', false, 'reason', 'https_only'); end if;
  select coalesce(array_agg(distinct x), '{}') into v_tops from jsonb_array_elements_text(case when jsonb_typeof(p->'top_keys') = 'array' then p->'top_keys' else '[]'::jsonb end) x;
  if exists (select 1 from unnest(v_tops) x where not exists (select 1 from bd_categories c where c.key = x and c.kind = 'top' and c.active)) then
    return jsonb_build_object('ok', false, 'reason', 'bad_category');
  end if;
  begin
    v_from := nullif(trim(coalesce(p->>'effective_from', '')), '')::date;
    v_until := nullif(trim(coalesce(p->>'effective_until', '')), '')::date;
  exception when others then return jsonb_build_object('ok', false, 'reason', 'bad_date'); end;
  if v_from is not null and v_until is not null and v_until < v_from then return jsonb_build_object('ok', false, 'reason', 'bad_date'); end if;
  if p_id is null then
    if v_req is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
    insert into dela_state_rules (state, topic, top_keys, triggers, requirement, source_url, effective_from, effective_until, request_id, created_by, updated_by)
    values (v_state, v_topic, v_tops, v_trig, v_need, v_url, v_from, v_until, v_req, p_actor, p_actor)
    on conflict (created_by, request_id) where request_id is not null do nothing returning * into r;
    if r.id is null then
      select * into r from dela_state_rules where created_by = p_actor and request_id = v_req;
      return jsonb_build_object('ok', true, 'again', true, 'rule', dela_state_rule_row(r));
    end if;
    insert into dela_state_rule_versions (rule_id, version, snapshot, action, saved_by) values (r.id, r.version, dela_state_rule_row(r), 'created', p_actor);
  else
    select * into r from dela_state_rules where id = p_id for update;
    if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if p_version is distinct from r.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', r.version); end if;
    update dela_state_rules set state = v_state, topic = v_topic, top_keys = v_tops, triggers = v_trig, requirement = v_need, source_url = v_url,
      effective_from = v_from, effective_until = v_until, status = 'draft', version = version + 1, updated_by = p_actor, updated_at = now()
    where id = r.id returning * into r;
    insert into dela_state_rule_versions (rule_id, version, snapshot, action, saved_by) values (r.id, r.version, dela_state_rule_row(r), 'saved', p_actor);
  end if;
  perform dela_audit('staff', p_actor, 'state_rule_saved', 'dela_state_rule', r.id::text, jsonb_build_object('version', r.version, 'state', r.state));
  return jsonb_build_object('ok', true, 'rule', dela_state_rule_row(r));
end $$;

-- A rule goes Live only with what the playbook must contain and its source: Dela AI names the source to the attorney.
create or replace function dela_admin_state_rule_status(p_actor uuid, p_id uuid, p_status text, p_version int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r dela_state_rules;
begin
  perform dela_training_staff(p_actor);
  if p_status is null or p_status not in ('draft', 'live', 'retired') then return jsonb_build_object('ok', false, 'reason', 'bad_status'); end if;
  select * into r from dela_state_rules where id = p_id for update;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if r.status = p_status then return jsonb_build_object('ok', true, 'again', true, 'rule', dela_state_rule_row(r)); end if;
  if p_version is distinct from r.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', r.version); end if;
  if p_status = 'live' and length(trim(r.requirement)) < 10 then return jsonb_build_object('ok', false, 'reason', 'too_short'); end if;
  if p_status = 'live' and r.source_url = '' then return jsonb_build_object('ok', false, 'reason', 'source_needed'); end if;
  update dela_state_rules set status = p_status, version = version + 1, updated_by = p_actor, updated_at = now() where id = r.id returning * into r;
  insert into dela_state_rule_versions (rule_id, version, snapshot, action, saved_by) values (r.id, r.version, dela_state_rule_row(r), p_status, p_actor);
  perform dela_audit('staff', p_actor, 'state_rule_' || p_status, 'dela_state_rule', r.id::text, jsonb_build_object('version', r.version));
  return jsonb_build_object('ok', true, 'rule', dela_state_rule_row(r));
end $$;

-- ---------- What the server uses for a chat: Live rows only ----------
-- Is the feature on for this person, the two settings, the active categories, and each Live entry's category and
-- keywords (no training text: the text is read only for the categories the chat is about)
create or replace function dela_training_load(p_person uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  if p_person is null or not dela_switch_on('dela_training', p_person) then return jsonb_build_object('on', false); end if;
  return jsonb_build_object('on', true,
    'max_chars', dela_int_setting('ai.training.max_chars', 6000), 'max_categories', dela_int_setting('ai.training.max_categories', 2),
    'tops', coalesce((select jsonb_agg(jsonb_build_object('key', key, 'name', name) order by sort, name) from bd_categories where active and kind = 'top'), '[]'::jsonb),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('key', key, 'top_key', top_key, 'name', name) order by sort, name) from bd_categories where active and kind = 'sub'), '[]'::jsonb),
    'entries', coalesce((select jsonb_agg(jsonb_build_object('top_key', t.top_key, 'keywords', to_jsonb(t.keywords)))
      from dela_training t join bd_categories c on c.key = t.top_key and c.active and c.kind = 'top' where t.status = 'live'), '[]'::jsonb));
end $$;

-- The Live training entries of these top-level categories, in the order the categories were given
create or replace function dela_training_for(p_top_keys text[]) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'top_key', t.top_key, 'sub_keys', to_jsonb(t.sub_keys), 'title', t.title, 'body', t.body,
      'keywords', to_jsonb(t.keywords), 'version', t.version) order by array_position(p_top_keys, t.top_key), t.created_at), '[]'::jsonb)
  from dela_training t join bd_categories c on c.key = t.top_key and c.active and c.kind = 'top'
  where t.status = 'live' and t.top_key = any(coalesce(p_top_keys, '{}'))
$$;

-- The Live rules of these states (and of every state, 'US') that apply to these categories on this day. A rule with
-- no category applies to every category. A rule outside its dates is never returned.
create or replace function dela_state_rules_for(p_states text[], p_top_keys text[], p_today date) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'state', r.state, 'topic', r.topic, 'top_keys', to_jsonb(r.top_keys), 'triggers', to_jsonb(r.triggers),
      'requirement', r.requirement, 'source_url', r.source_url, 'effective_from', r.effective_from, 'effective_until', r.effective_until, 'status', r.status,
      'version', r.version) order by (r.state = 'US'), r.state, r.topic, r.created_at), '[]'::jsonb)
  from dela_state_rules r
  where r.status = 'live'
    and (r.state = 'US' or r.state in (select upper(trim(x)) from unnest(coalesce(p_states, '{}')) x))
    and (r.top_keys = '{}' or r.top_keys && coalesce(p_top_keys, '{}'))
    and (r.effective_from is null or r.effective_from <= coalesce(p_today, current_date))
    and (r.effective_until is null or r.effective_until >= coalesce(p_today, current_date))
$$;

revoke all on function dela_training_states() from public, anon, authenticated;
revoke all on function dela_training_words(jsonb, int) from public, anon, authenticated;
revoke all on function dela_training_staff(uuid) from public, anon, authenticated;
revoke all on function dela_training_row(dela_training) from public, anon, authenticated;
revoke all on function dela_state_rule_row(dela_state_rules) from public, anon, authenticated;
revoke all on function dela_admin_training_categories(uuid) from public, anon, authenticated;
revoke all on function dela_admin_training_list(uuid) from public, anon, authenticated;
revoke all on function dela_admin_training_save(uuid, uuid, jsonb, int, text) from public, anon, authenticated;
revoke all on function dela_admin_training_status(uuid, uuid, text, int) from public, anon, authenticated;
revoke all on function dela_admin_state_rules_list(uuid) from public, anon, authenticated;
revoke all on function dela_admin_state_rule_save(uuid, uuid, jsonb, int, text) from public, anon, authenticated;
revoke all on function dela_admin_state_rule_status(uuid, uuid, text, int) from public, anon, authenticated;
revoke all on function dela_training_load(uuid) from public, anon, authenticated;
revoke all on function dela_training_for(text[]) from public, anon, authenticated;
revoke all on function dela_state_rules_for(text[], text[], date) from public, anon, authenticated;
