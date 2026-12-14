-- Step 131 tests (docs/briefs/step-131-ai-model-choice.md): the list of AI models the owner chooses from.
-- The first fill marks nothing as new; a later release is new for ai.models.new_days; a model a provider stops offering
-- stays listed, marked; a failed or empty read marks nothing as gone; the chosen model is never changed by a refresh;
-- a setting takes only a model on the list of the right provider and kind; the card is for owners; the daily job is
-- queued once a day; usage keeps which requests the secondary answered. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare own uuid; sup uuid; mem uuid; r jsonb; d jsonb; n int; failed boolean;
begin
  insert into people (bd_member_id, display_name, email) values (99301, 'Olive Owner', 'olive130@login.invalid') returning id into own;
  insert into staff_roles (person_id, role) values (own, 'owner');
  insert into people (bd_member_id, display_name, email) values (99302, 'Sid Support', 'sid130@login.invalid') returning id into sup;
  insert into staff_roles (person_id, role) values (sup, 'support');
  insert into people (bd_member_id, display_name, email) values (99303, 'Mia Member', 'mia130@login.invalid') returning id into mem;
  delete from ai_models; delete from ai_model_refreshes;
  update settings set value = '"openai"' where key = 'ai.default_provider';
  update settings set value = '"gpt-5.4-mini"' where key = 'ai.model.openai';
  update settings set value = '"claude-opus-5-5"' where key = 'ai.model.anthropic';

  -- The new settings exist, off and inside sensible limits
  perform t_ok(dela_setting('ai.secondary_on') = 'false'::jsonb, 'the secondary starts off');
  perform t_ok((dela_setting('ai.secondary_within_seconds') #>> '{}')::int = 40 and (dela_setting('ai.models.new_days') #>> '{}')::int = 14, 'the two number settings are seeded');

  -- Before any list is read, a model cannot be checked against it, so the typed value is accepted (nothing breaks on release day)
  perform t_ok(dela_ai_model_ok('openai', 'chat', 'gpt-anything'), 'with an empty list every model passes');

  -- First fill: nothing is new
  r := dela_ai_models_save('openai', '[{"id":"gpt-5.4-mini","name":"gpt-5.4-mini","kind":"chat","released_at":"2026-03-17T00:00:00Z"},{"id":"gpt-5.4","name":"gpt-5.4","kind":"chat"},{"id":"gpt-transcribe","name":"gpt-transcribe","kind":"speech"},{"id":"","name":"x"}]', true, '', 'manual');
  perform t_ok(r = '{"ok":true,"found":3,"added":0,"gone":0}'::jsonb, 'first fill: three models, none counted as new: ' || r::text);
  r := dela_ai_models_save('anthropic', '[{"id":"claude-opus-5-5","name":"Claude Opus 5.5","kind":"chat","released_at":"2026-09-01T00:00:00Z"}]', true, '', 'timer');
  d := dela_admin_ai_models(own);
  perform t_ok(jsonb_array_length(d->'models') = 4 and not exists (select 1 from jsonb_array_elements(d->'models') m where (m->>'is_new')::boolean), 'the first fill marks nothing as new');
  perform t_ok(d->>'main' = 'openai' and (d->>'secondary_on')::boolean = false and d->'chosen' = '{"openai":"gpt-5.4-mini","anthropic":"claude-opus-5-5","speech":"gpt-transcribe"}'::jsonb, 'the card says what is chosen: ' || (d->'chosen')::text);

  -- A release: new; a retirement: marked, still listed; the choice does not move
  r := dela_ai_models_save('openai', '[{"id":"gpt-5.4-mini","kind":"chat"},{"id":"gpt-6-mini","name":"gpt-6-mini","kind":"chat"},{"id":"gpt-transcribe","kind":"speech"}]', true, '', 'timer');
  perform t_ok(r = '{"ok":true,"found":3,"added":1,"gone":1}'::jsonb, 'a release and a retirement are counted: ' || r::text);
  d := dela_admin_ai_models(own);
  perform t_ok((select (m->>'is_new')::boolean and (m->>'offered')::boolean from jsonb_array_elements(d->'models') m where m->>'id' = 'gpt-6-mini'), 'a model seen for the first time is new');
  perform t_ok((select not (m->>'offered')::boolean and not (m->>'is_new')::boolean from jsonb_array_elements(d->'models') m where m->>'id' = 'gpt-5.4'), 'a model no longer offered stays listed, marked');
  perform t_ok((select m->>'name' = 'gpt-5.4-mini' and m->>'released_at' is not null from jsonb_array_elements(d->'models') m where m->>'id' = 'gpt-5.4-mini'), 'a refresh without a name or date keeps the ones it had');
  perform t_ok(dela_setting('ai.model.openai') = '"gpt-5.4-mini"'::jsonb, 'a refresh never changes the chosen model');

  -- New for ai.models.new_days only
  update ai_models set first_seen = now() - interval '15 days' where model_id = 'gpt-6-mini';
  perform t_ok((select not (m->>'is_new')::boolean from jsonb_array_elements(dela_admin_ai_models(own)->'models') m where m->>'id' = 'gpt-6-mini'), 'after 14 days a model is no longer marked new');
  update settings set value = '30' where key = 'ai.models.new_days';
  perform t_ok((select (m->>'is_new')::boolean from jsonb_array_elements(dela_admin_ai_models(own)->'models') m where m->>'id' = 'gpt-6-mini'), 'the number of days is a setting');
  update settings set value = '14' where key = 'ai.models.new_days';

  -- A model that comes back is offered again
  r := dela_ai_models_save('openai', '[{"id":"gpt-5.4-mini","kind":"chat"},{"id":"gpt-5.4","kind":"chat"},{"id":"gpt-6-mini","kind":"chat"},{"id":"gpt-transcribe","kind":"speech"}]', true, '', 'timer');
  perform t_ok((select offered from ai_models where model_id = 'gpt-5.4') and r->>'added' = '0', 'a model that is offered again is unmarked, and is not news');

  -- A failed read and an empty list mark nothing as gone
  r := dela_ai_models_save('openai', '[]', false, 'provider_down', 'timer');
  r := dela_ai_models_save('openai', '[]', true, '', 'timer');
  perform t_ok((select count(*) from ai_models where provider = 'openai' and offered) = 4, 'a failed or empty read keeps the list as it was');
  perform t_ok((select not ok and error = 'provider_down' from ai_model_refreshes where provider = 'openai' and error <> '' order by id desc limit 1), 'a failed read is recorded with its reason');
  perform t_ok(dela_ai_models_save('gemini', '[]', true, '', 'timer')->>'reason' = 'bad_provider', 'only OpenAI and Claude have a list');
  d := dela_admin_ai_models(own);
  perform t_ok(jsonb_array_length(d->'refreshes') = 2, 'the card shows the last read of each provider');

  -- The settings check
  perform t_ok(dela_ai_model_ok('openai', 'chat', 'gpt-6-mini') and not dela_ai_model_ok('openai', 'chat', 'gpt-typo') and not dela_ai_model_ok('openai', 'chat', 'gpt-transcribe')
    and not dela_ai_model_ok('anthropic', 'chat', 'gpt-6-mini') and dela_ai_model_ok('openai', 'speech', 'gpt-transcribe'), 'a model passes only on the list of its provider and kind');
  update ai_models set offered = false where model_id = 'gpt-5.4';
  perform t_ok(not dela_ai_model_ok('openai', 'chat', 'gpt-5.4'), 'a model no longer offered does not pass');
  perform t_ok(dela_admin_set_setting(own, 'ai.model.openai', '"gpt-typo"', 'C', 'test')->>'reason' = 'model_not_in_list', 'a typed model that is not on the list is refused');
  perform t_ok(dela_admin_set_setting(own, 'ai.model.anthropic', '"gpt-6-mini"', 'C', 'test')->>'reason' = 'model_not_in_list', 'an OpenAI model is refused as the Claude model');
  perform t_ok(dela_admin_set_setting(own, 'ai.model.transcribe', '"gpt-6-mini"', 'C', 'test')->>'reason' = 'model_not_in_list', 'a chat model is refused as the speech model');
  perform t_ok(dela_admin_set_setting(own, 'ai.default_provider', '"gemini"', 'C', 'test')->>'reason' = 'bad_value', 'the main AI is OpenAI or Claude');
  perform t_ok(dela_admin_set_setting(own, 'ai.secondary_within_seconds', '301', 'C', 'test')->>'reason' = 'bad_value' and (dela_admin_set_setting(own, 'ai.secondary_within_seconds', '300', 'C', 'test')->>'ok')::boolean, 'the wait has the same top limit as the server uses');
  perform t_ok(dela_admin_set_setting(own, 'ai.secondary_within_seconds', '-1', 'C', 'test')->>'reason' = 'bad_value' and dela_admin_set_setting(own, 'ai.models.new_days', '400', 'C', 'test')->>'reason' = 'bad_value', 'the number settings have limits');
  perform t_ok((dela_admin_set_setting(own, 'ai.model.openai', '"gpt-6-mini"', 'C', 'step 131 sql test')->>'ok')::boolean, 'a model on the list is saved');
  perform t_ok((dela_admin_set_setting(own, 'ai.default_provider', '"anthropic"', 'C', 'step 131 sql test')->>'ok')::boolean and (dela_admin_set_setting(own, 'ai.secondary_on', 'true', 'C', 'step 131 sql test')->>'ok')::boolean, 'the main AI and the secondary are saved');
  d := dela_admin_ai_models(own);
  perform t_ok(d->>'main' = 'anthropic' and (d->>'secondary_on')::boolean and d->'chosen'->>'openai' = 'gpt-6-mini', 'the card shows the new choices');
  perform t_ok((select count(*) from settings_history where reason = 'step 131 sql test') = 3, 'every change is in the settings history');
  -- Other settings still save as before
  perform t_ok((dela_admin_set_setting(own, 'ai.chat_history', '20', 'R', 'test')->>'ok')::boolean, 'a setting that is not about models saves as before');

  -- Prices: Claude's are in the table, the warning flag follows the chosen model
  perform t_ok(dela_setting('ai.price_cents_per_mtok') ? 'claude-opus-5-5' and dela_setting('ai.price_cents_per_mtok') ? 'gpt-4o', 'Claude prices were added and the old ones kept');
  perform t_ok((d->'priced'->>'anthropic')::boolean and not (d->'priced'->>'openai')::boolean, 'the card knows which chosen model has no price: ' || (d->'priced')::text);

  -- Owners only
  failed := false;
  begin perform dela_admin_ai_models(sup); exception when others then failed := true; end;
  perform t_ok(failed, 'a Team member who is not an owner cannot read the card');
  failed := false;
  begin perform dela_admin_ai_models(mem); exception when others then failed := true; end;
  perform t_ok(failed, 'a member cannot read the card');
  failed := false;
  begin r := dela_admin_set_setting(sup, 'ai.default_provider', '"openai"', 'C', 'test'); failed := coalesce((r->>'ok')::boolean, false) is not true; exception when others then failed := true; end;
  perform t_ok(failed and dela_setting('ai.default_provider') = '"anthropic"'::jsonb, 'a Team member who is not an owner cannot change the main AI');

  -- Usage keeps which requests the secondary answered
  n := (dela_admin_ai_models(own)->>'fallbacks_7d')::int;
  perform dela_ai_usage_log(jsonb_build_object('person_id', mem, 'side', 'attorney', 'task', 'chat', 'source', 'lawfecta', 'provider', 'openai', 'model', 'gpt-6-mini', 'ok', true, 'fallback', true));
  perform dela_ai_usage_log(jsonb_build_object('person_id', mem, 'side', 'attorney', 'task', 'chat', 'source', 'lawfecta', 'provider', 'anthropic', 'model', 'claude-opus-5-5', 'ok', true));
  d := dela_admin_ai_models(own);
  perform t_ok((d->>'fallbacks_7d')::int = n + 1, 'the card counts the requests the secondary answered');
  perform t_ok((select (x->>'fallback')::int = 1 and (x->>'calls')::int = 1 from jsonb_array_elements(d->'answered') x where x->>'model' = 'gpt-6-mini'), 'the table says which model answered, and how often as the secondary');
  perform t_ok((select not fallback from ai_usage where person_id = mem and provider = 'anthropic'), 'a request the main AI answered is not marked');

  -- The daily job is queued once a day
  delete from jobs where kind = 'ai_models_refresh';
  perform dela_maybe_queue_daily();
  perform dela_maybe_queue_daily();
  select count(*) into n from jobs where kind = 'ai_models_refresh';
  perform t_ok(n = 1, 'the daily refresh is queued, and only once a day (' || n || ')');
end $$;
rollback;
