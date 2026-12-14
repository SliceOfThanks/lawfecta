-- Step 131: the owner chooses which AI models run Dela AI (docs/briefs/step-131-ai-model-choice.md, Stacey 2026-12-13).
-- A list of the models OpenAI and Claude offer, refreshed once a day and on demand; the model for each provider, the
-- main AI and a secondary that steps in when the main provider fails, all chosen in the admin area ("AI and files").
-- Nothing changes on its own: the main AI stays OpenAI with the model already set, and the secondary starts off.
-- Additive and safe to run twice: two tables, one column, three settings, new functions, and two existing functions
-- extended in place (the settings check and the daily jobs).

-- ---------- The model list ----------

create table if not exists ai_models (
  provider text not null check (provider in ('openai', 'anthropic')),
  model_id text not null check (length(model_id) between 1 and 120),
  kind text not null default 'chat' check (kind in ('chat', 'speech')),
  display_name text not null default '',
  released_at timestamptz,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  offered boolean not null default true,
  primary key (provider, model_id)
);
alter table ai_models enable row level security;

create table if not exists ai_model_refreshes (
  id bigserial primary key,
  at timestamptz not null default now(),
  provider text not null check (provider in ('openai', 'anthropic')),
  ok boolean not null,
  error text not null default '',
  found int not null default 0,
  added int not null default 0,
  gone int not null default 0,
  trigger text not null default 'timer' check (trigger in ('timer', 'manual'))
);
alter table ai_model_refreshes enable row level security;

alter table ai_usage add column if not exists fallback boolean not null default false;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('ai.secondary_on', 'false', 'If the main AI fails, use the secondary AI', 'Platform rules decided by Stacey', '', 'C', 'Stacey 2026-12-13 (step 131: the secondary steps in automatically)',
   'On Lawfecta''s key only. When the main provider is down, too busy, out of credit or refuses the key, the same request runs once on the other provider. Starts off; the owner turns it on in the admin area, "AI and files", "AI models".'),
  ('ai.secondary_within_seconds', '40', 'The secondary AI steps in only when the main AI failed within this many seconds', 'Platform rules decided by Stacey', 'seconds', 'O', 'Claude 2026-12-14 (step 131 brief, acceleration mode)',
   'Keeps a slow failure from running past the server''s time limit. After this long the member gets the usual message and can try again.'),
  ('ai.models.new_days', '14', 'Days a newly released model is marked "New" in the model list', 'Platform rules decided by Stacey', 'days', 'O', 'Claude 2026-12-14 (step 131 brief, acceleration mode)',
   'Models found by the first refresh are not marked "New": only models that appear later are.')
on conflict (key) do nothing;

-- Claude prices for the cost shown to the Lawfecta Team (cents per million tokens; Anthropic's published price list as of 2026-11-03; Stacey can correct any of them in Settings, "AI provider prices").
-- Only models with no price yet are added; a price the owner set is kept. Never changes what a member is charged.
update settings set value = '{"claude-opus-5-5":{"in":400,"out":2000},"claude-opus-5":{"in":500,"out":2500},"claude-sonnet-5-5":{"in":200,"out":1000},"claude-sonnet-5":{"in":200,"out":1000},"claude-haiku-5-5":{"in":10,"out":50},"claude-haiku-4-5":{"in":100,"out":500},"claude-fable-5-2":{"in":800,"out":4000}}'::jsonb || value
where key = 'ai.price_cents_per_mtok' and not (value ? 'claude-opus-5-5');

-- One usage line; "fallback" is true when the secondary AI answered
create or replace function dela_ai_usage_log(p jsonb) returns void language sql set search_path = public, extensions, pg_temp as $$
  insert into ai_usage (person_id, side, task, source, key_id, provider, model, input_tokens, output_tokens, audio_seconds, credits, ok, error, fallback)
  values ((p->>'person_id')::uuid, p->>'side', p->>'task', p->>'source', nullif(p->>'key_id', '')::uuid, coalesce(p->>'provider', ''), left(coalesce(p->>'model', ''), 80),
          greatest(coalesce((p->>'input_tokens')::int, 0), 0), greatest(coalesce((p->>'output_tokens')::int, 0), 0), greatest(coalesce((p->>'audio_seconds')::int, 0), 0),
          greatest(coalesce((p->>'credits')::int, 0), 0), coalesce((p->>'ok')::boolean, false), left(coalesce(p->>'error', ''), 60), coalesce((p->>'fallback')::boolean, false))
$$;
revoke all on function dela_ai_usage_log(jsonb) from public, anon, authenticated;

-- Saves what one provider offers now. p_models: [{id, name, kind, released_at}]. A failed or empty answer changes
-- nothing in the list (a provider that is down must not mark every model as gone). The chosen model is never changed here.
create or replace function dela_ai_models_save(p_provider text, p_models jsonb, p_ok boolean, p_error text, p_trigger text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare n_found int := 0; n_added int := 0; n_gone int := 0; v_first boolean;
begin
  if p_provider not in ('openai', 'anthropic') then return jsonb_build_object('ok', false, 'reason', 'bad_provider'); end if;
  if p_ok and jsonb_typeof(p_models) = 'array' and jsonb_array_length(p_models) > 0 then
    v_first := not exists (select 1 from ai_models where provider = p_provider);
    select count(*) into n_found from jsonb_array_elements(p_models) m where coalesce(m->>'id', '') <> '';
    with ins as (
      insert into ai_models (provider, model_id, kind, display_name, released_at, first_seen)
      select p_provider, left(m->>'id', 120), case when m->>'kind' = 'speech' then 'speech' else 'chat' end, left(coalesce(m->>'name', ''), 120),
        nullif(m->>'released_at', '')::timestamptz,
        -- The first fill is not news: those models are dated back so none is marked "New"
        case when v_first then now() - interval '10 years' else now() end
      from jsonb_array_elements(p_models) m where coalesce(m->>'id', '') <> ''
      on conflict (provider, model_id) do nothing returning 1)
    select count(*) into n_added from ins;
    update ai_models a set last_seen = now(), offered = true,
      display_name = case when coalesce(m->>'name', '') <> '' then left(m->>'name', 120) else a.display_name end,
      released_at = coalesce(nullif(m->>'released_at', '')::timestamptz, a.released_at)
    from jsonb_array_elements(p_models) m where a.provider = p_provider and a.model_id = left(m->>'id', 120);
    with g as (
      update ai_models a set offered = false where a.provider = p_provider and a.offered
        and not exists (select 1 from jsonb_array_elements(p_models) m where left(m->>'id', 120) = a.model_id) returning 1)
    select count(*) into n_gone from g;
    if v_first then n_added := 0; end if;
  end if;
  insert into ai_model_refreshes (provider, ok, error, found, added, gone, trigger)
  values (p_provider, coalesce(p_ok, false), left(coalesce(p_error, ''), 60), n_found, n_added, n_gone, case when p_trigger = 'manual' then 'manual' else 'timer' end);
  return jsonb_build_object('ok', true, 'found', n_found, 'added', n_added, 'gone', n_gone);
end $$;
revoke all on function dela_ai_models_save(text, jsonb, boolean, text, text) from public, anon, authenticated;

-- True when the list for that provider and kind is still empty (nothing to check against yet) or holds the model as offered
create or replace function dela_ai_model_ok(p_provider text, p_kind text, p_model text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select not exists (select 1 from ai_models where provider = p_provider and kind = p_kind and offered)
    or exists (select 1 from ai_models where provider = p_provider and kind = p_kind and offered and model_id = p_model)
$$;
revoke all on function dela_ai_model_ok(text, text, text) from public, anon, authenticated;

-- What the "AI models" card shows. Owners only: these choices decide what Lawfecta pays the AI providers.
create or replace function dela_admin_ai_models(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_days int := greatest(coalesce((dela_setting('ai.models.new_days') #>> '{}')::int, 14), 0);
  v_prices jsonb := coalesce(dela_setting('ai.price_cents_per_mtok'), '{}'::jsonb);
begin
  perform dela_require_staff(p_actor, '{}');
  return jsonb_build_object(
    'main', dela_setting('ai.default_provider') #>> '{}',
    'secondary_on', coalesce((dela_setting('ai.secondary_on') #>> '{}')::boolean, false),
    'chosen', jsonb_build_object('openai', dela_setting('ai.model.openai') #>> '{}', 'anthropic', dela_setting('ai.model.anthropic') #>> '{}', 'speech', dela_setting('ai.model.transcribe') #>> '{}'),
    'new_days', v_days,
    'models', (select coalesce(jsonb_agg(jsonb_build_object('provider', m.provider, 'id', m.model_id, 'kind', m.kind, 'name', m.display_name, 'released_at', m.released_at,
        'first_seen', m.first_seen, 'offered', m.offered, 'is_new', m.offered and m.first_seen > now() - make_interval(days => v_days), 'priced', v_prices ? m.model_id)
        order by m.provider, m.kind, m.released_at desc nulls last, m.model_id desc), '[]') from ai_models m),
    'priced', jsonb_build_object('openai', v_prices ? (dela_setting('ai.model.openai') #>> '{}'), 'anthropic', v_prices ? (dela_setting('ai.model.anthropic') #>> '{}')),
    'refreshes', (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('provider', r.provider, 'at', r.at, 'ok', r.ok, 'error', r.error, 'found', r.found, 'added', r.added, 'gone', r.gone) x
      from (select distinct on (provider) * from ai_model_refreshes order by provider, id desc) r) t),
    'answered', (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('provider', u.provider, 'model', u.model, 'calls', count(*), 'failed', count(*) filter (where not u.ok),
        'fallback', count(*) filter (where u.fallback)) x
      from ai_usage u where u.source = 'lawfecta' and u.at > now() - interval '7 days' and u.provider <> '' group by u.provider, u.model order by count(*) desc limit 20) t),
    'fallbacks_7d', (select count(*) from ai_usage u where u.fallback and u.at > now() - interval '7 days'));
end $$;
revoke all on function dela_admin_ai_models(uuid) from public, anon, authenticated;

-- ---------- The settings check: a model must be one the provider offers ----------
do $mig$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('dela_admin_set_setting'::regproc);
  if position('model_not_in_list' in v_def) = 0 then
    v_new := replace(v_def, $r$  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$,
      $r$  if p_key = 'ai.default_provider' and p_value #>> '{}' not in ('openai', 'anthropic') then return jsonb_build_object('ok', false, 'reason', 'bad_value'); end if;
  if p_key in ('ai.model.openai', 'ai.model.anthropic', 'ai.model.transcribe') and not dela_ai_model_ok(
      case when p_key = 'ai.model.anthropic' then 'anthropic' else 'openai' end, case when p_key = 'ai.model.transcribe' then 'speech' else 'chat' end, p_value #>> '{}')
    then return jsonb_build_object('ok', false, 'reason', 'model_not_in_list'); end if;
  if (p_key = 'ai.secondary_within_seconds' and not coalesce((p_value #>> '{}')::numeric between 0 and 300, false))
    or (p_key = 'ai.models.new_days' and not coalesce((p_value #>> '{}')::numeric between 0 and 365, false)) then return jsonb_build_object('ok', false, 'reason', 'bad_value'); end if;

  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$);
    if v_new = v_def then raise exception 'dela_admin_set_setting: settings_history line not found'; end if;
    execute v_new;
  end if;

  -- The list is refreshed with the other daily jobs
  v_def := pg_get_functiondef('dela_maybe_queue_daily'::regproc);
  if position('ai_models_refresh' in v_def) = 0 then
    v_new := replace(v_def, $r$perform dela_job_enqueue('ai_key_reminders', '{}', now(), 'ai_key_reminders:' || local::date);$r$,
      $r$perform dela_job_enqueue('ai_key_reminders', '{}', now(), 'ai_key_reminders:' || local::date);
  perform dela_job_enqueue('ai_models_refresh', '{}', now(), 'ai_models_refresh:' || local::date);$r$);
    if v_new = v_def then raise exception 'dela_maybe_queue_daily: ai_key_reminders line not found'; end if;
    execute v_new;
  end if;
end $mig$;
