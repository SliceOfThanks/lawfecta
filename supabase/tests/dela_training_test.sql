-- Step 122b tests (docs/briefs/step-122-dela-ai-guided-conversation.md): the Lawfecta Team's training material and
-- state rules for Dela AI. Closed to anon and authenticated; only the Lawfecta Team may read or write; every save is
-- a kept version; a double click makes one entry; and the server is given Live rows only: never a draft, a retired
-- entry, a rule of another state, a rule that has ended or one that has not started. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

-- Everything below is rolled back at the end
begin;
do $$
declare
  sup uuid; fin uuid; gro uuid; att uuid; r jsonb; r2 jsonb; t1 uuid; t2 uuid; t3 uuid; ca uuid; us uuid; tx uuid; old uuid; soon uuid; hr uuid; d date := date '2026-12-12'; n int;
begin
  perform t_ok((select state from feature_switches where key = 'dela_training') = 'off', 'the migration creates the switch off');
  perform t_ok(dela_int_setting('ai.training.max_chars', 0) = 6000 and dela_int_setting('ai.training.max_categories', 0) = 2, 'the two limits are settings');
  perform t_ok((select count(*) from dela_training) = 0 and (select count(*) from dela_state_rules) = 0, 'the tables start empty: nothing is Live and no rule is written for the Team');

  -- ---------- 1. Closed to the public ----------
  perform t_ok((select bool_and(c.relrowsecurity) from pg_class c where c.relname in ('dela_training', 'dela_training_versions', 'dela_state_rules', 'dela_state_rule_versions'))
    and not exists (select 1 from pg_policies where tablename in ('dela_training', 'dela_training_versions', 'dela_state_rules', 'dela_state_rule_versions')),
    'the four tables have row level security on and no policies');
  perform t_ok(not has_table_privilege('anon', 'dela_training', 'select') and not has_table_privilege('authenticated', 'dela_training', 'select')
    and not has_table_privilege('authenticated', 'dela_training', 'insert') and not has_table_privilege('anon', 'dela_state_rules', 'select')
    and not has_table_privilege('authenticated', 'dela_state_rules', 'update') and not has_table_privilege('authenticated', 'dela_training_versions', 'select')
    and not has_table_privilege('authenticated', 'dela_state_rule_versions', 'select'), 'anon and authenticated cannot touch the tables');
  perform t_ok(not has_function_privilege('anon', 'dela_admin_training_save(uuid, uuid, jsonb, int, text)', 'execute')
    and not has_function_privilege('authenticated', 'dela_admin_state_rule_save(uuid, uuid, jsonb, int, text)', 'execute')
    and not has_function_privilege('authenticated', 'dela_admin_training_status(uuid, uuid, text, int)', 'execute')
    and not has_function_privilege('anon', 'dela_training_for(text[])', 'execute') and not has_function_privilege('authenticated', 'dela_state_rules_for(text[], text[], date)', 'execute')
    and not has_function_privilege('authenticated', 'dela_training_load(uuid)', 'execute'), 'anon and authenticated cannot call the functions');

  insert into people (bd_member_id, display_name, email) values (9811, 'Sam Support', 'sam122b@login.invalid') returning id into sup;
  insert into people (bd_member_id, display_name, email) values (9812, 'Fay Finance', 'fay122b@login.invalid') returning id into fin;
  insert into people (bd_member_id, display_name, email) values (9813, 'Gil Growth', 'gil122b@login.invalid') returning id into gro;
  insert into people (bd_member_id, display_name, email) values (9814, 'Ann Attorney', 'ann122b@login.invalid') returning id into att;
  insert into staff_roles (person_id, role) values (sup, 'support'), (fin, 'finance'), (gro, 'growth');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  insert into bd_categories (key, kind, bd_id, top_key, parent_key, name, sort) values
    ('p9801', 'top', 9801, 'p9801', null, 'Marketing & Business Development', 1), ('p9802', 'top', 9802, 'p9802', null, 'Human Resources', 2),
    ('p9803', 'top', 9803, 'p9803', null, 'Old Category', 3),
    ('s9801', 'sub', 98010, 'p9801', null, 'Email Marketing', 1), ('s9802', 'sub', 98020, 'p9802', null, 'Onboarding', 1);
  update bd_categories set active = false where key = 'p9803';

  -- ---------- 2. Only the Lawfecta Team ----------
  begin
    perform dela_admin_training_save(att, null, '{"top_key":"p9801","title":"Not mine","body":"x"}'::jsonb, null, 'a1');
    perform t_ok(false, 'a member may not write training');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'a member who is not on the Team is refused: ' || sqlerrm); end;
  begin
    perform dela_admin_state_rule_save(gro, null, '{"state":"CA","topic":"A topic"}'::jsonb, null, 'g1');
    perform t_ok(false, 'growth staff may not write a rule');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'someone whose only role is growth is refused: ' || sqlerrm); end;
  begin
    perform dela_admin_training_list(att);
    perform t_ok(false, 'a member may not read the list');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'a member cannot read the list either'); end;
  begin
    perform dela_admin_training_categories(null);
    perform t_ok(false, 'nobody may not read the categories');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'a call with no person is refused'); end;

  -- ---------- 3. Training: validation, one entry per double click, versions ----------
  perform t_ok(dela_admin_training_save(sup, null, '{"top_key":"s9801","title":"Under a sub","body":"x"}'::jsonb, null, 'b1')->>'reason' = 'bad_category', 'the category must be a top-level category');
  perform t_ok(dela_admin_training_save(sup, null, '{"top_key":"p9803","title":"Gone","body":"x"}'::jsonb, null, 'b2')->>'reason' = 'bad_category', 'a category the website no longer has is refused');
  perform t_ok(dela_admin_training_save(sup, null, '{"top_key":"p9801","title":"ab","body":"x"}'::jsonb, null, 'b3')->>'reason' = 'title_needed', 'a title is needed');
  perform t_ok(dela_admin_training_save(sup, null, '{"top_key":"p9801","title":"Wrong sub","body":"x","sub_keys":["s9802"]}'::jsonb, null, 'b4')->>'reason' = 'bad_sub_category', 'a sub category of another category is refused');
  perform t_ok(dela_admin_training_save(sup, null, '{"top_key":"p9801","title":"No request"}'::jsonb, null, '')->>'reason' = 'bad_request', 'a new entry needs a request ID');
  r := dela_admin_training_save(sup, null, '{"top_key":"p9801","title":"Email campaigns","body":"Ask who approves each email before it is sent.","sub_keys":["s9801"],"keywords":[" Newsletter ","newsletter","Drip  Campaign",""]}'::jsonb, null, 'c1');
  t1 := (r->'entry'->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and r->'entry'->>'status' = 'draft' and (r->'entry'->>'version')::int = 1 and r->'entry'->'keywords' = '["newsletter","drip campaign"]'::jsonb
    and r->'entry'->>'top_name' = 'Marketing & Business Development', 'support creates a draft; keywords are trimmed, lower case, no doubles: ' || r::text);
  r2 := dela_admin_training_save(sup, null, '{"top_key":"p9801","title":"Email campaigns again","body":"Other words."}'::jsonb, null, 'c1');
  perform t_ok((r2->>'again')::boolean and (r2->'entry'->>'id')::uuid = t1 and (select count(*) from dela_training) = 1 and (select title from dela_training where id = t1) = 'Email campaigns',
    'the same request twice makes one entry and changes nothing');
  perform t_ok(dela_admin_training_status(fin, t1, 'published', 1)->>'reason' = 'bad_status', 'an unknown status is refused');
  perform t_ok(dela_admin_training_status(fin, t1, 'live', 7)->>'reason' = 'changed', 'a status change from an older version is refused');
  r := dela_admin_training_status(fin, t1, 'live', 1);
  perform t_ok((r->>'ok')::boolean and r->'entry'->>'status' = 'live' and (r->'entry'->>'version')::int = 2, 'any Team admin (here finance) makes it Live: a new version');
  r2 := dela_admin_training_status(fin, t1, 'live', 1);
  perform t_ok((r2->>'again')::boolean and (r2->'entry'->>'version')::int = 2 and (select count(*) from dela_training_versions where training_id = t1) = 2, 'a second click on "Make live" changes nothing');
  perform t_ok(dela_admin_training_save(sup, t1, '{"top_key":"p9801","title":"Email campaigns","body":"Stale."}'::jsonb, 1, null)->>'reason' = 'changed', 'a save from an older version is refused');
  r := dela_admin_training_save(sup, t1, '{"top_key":"p9801","title":"Email campaigns","body":"Ask who approves each email, and who checks the list, before it is sent."}'::jsonb, 2, null);
  perform t_ok((r->>'ok')::boolean and (r->'entry'->>'version')::int = 3 and r->'entry'->>'status' = 'draft', 'an edit is a new version and goes back to draft until it is made Live again');
  perform t_ok(dela_training_for(array['p9801']) = '[]'::jsonb, 'a draft is never given to the server');
  perform dela_admin_training_status(sup, t1, 'live', 3);
  perform t_ok((select array_agg(version || ':' || action order by version) from dela_training_versions where training_id = t1) = array['1:created', '2:live', '3:saved', '4:live']
    and (select snapshot->>'body' from dela_training_versions where training_id = t1 and version = 1) = 'Ask who approves each email before it is sent.',
    'every version is kept with its words');
  begin
    update dela_training_versions set action = 'x' where training_id = t1;
    perform t_ok(false, 'history can be changed');
  exception when others then perform t_ok(true, 'a kept version cannot be changed'); end;
  begin
    delete from dela_training_versions where training_id = t1;
    perform t_ok(false, 'history can be deleted');
  exception when others then perform t_ok(true, 'a kept version cannot be deleted'); end;
  perform t_ok((select count(*) from audit_log where object_type = 'dela_training' and object_id = t1::text and actor_id in (sup, fin)) = 4, 'each change is in the audit record');
  r := dela_admin_training_save(sup, null, '{"top_key":"p9801","title":"Short one","body":"Too short."}'::jsonb, null, 'c2');
  t3 := (r->'entry'->>'id')::uuid;
  perform t_ok(dela_admin_training_status(sup, t3, 'live', 1)->>'reason' = 'too_short', 'an entry with almost no text cannot go Live');
  r := dela_admin_training_save(sup, null, '{"top_key":"p9802","title":"Onboarding a new hire","body":"Ask which forms the firm collects on day one and who keeps them."}'::jsonb, null, 'c3');
  t2 := (r->'entry'->>'id')::uuid;
  perform dela_admin_training_status(sup, t2, 'live', 1);

  -- ---------- 4. What the server gets for a chat ----------
  r := dela_training_for(array['p9801']);
  perform t_ok(jsonb_array_length(r) = 1 and (r->0->>'id')::uuid = t1 and r->0->>'body' like 'Ask who approves each email, and who checks%', 'marketing gets marketing material, never HR material or a draft: ' || r::text);
  perform t_ok(jsonb_array_length(dela_training_for(array['p9802', 'p9801'])) = 2 and (dela_training_for(array['p9802', 'p9801'])->0->>'id')::uuid = t2, 'two categories come in the order asked');
  perform t_ok(dela_training_for('{}') = '[]'::jsonb and dela_training_for(null) = '[]'::jsonb, 'no category, no material');
  perform dela_admin_training_status(sup, t2, 'retired', 2);
  perform t_ok(dela_training_for(array['p9802']) = '[]'::jsonb, 'a retired entry is not given to the server');
  perform t_ok(dela_training_load(att)->>'on' = 'false' and dela_training_load(att)->'entries' is null, 'with the switch off the server is told so and gets nothing');
  update feature_switches set state = 'everyone' where key = 'dela_training';
  r := dela_training_load(att);
  perform t_ok(r->>'on' = 'true' and (r->>'max_categories')::int = 2 and (r->>'max_chars')::int = 6000
    and exists (select 1 from jsonb_array_elements(r->'tops') x where x->>'key' = 'p9801') and not exists (select 1 from jsonb_array_elements(r->'tops') x where x->>'key' = 'p9803')
    and exists (select 1 from jsonb_array_elements(r->'subs') x where x->>'key' = 's9801' and x->>'top_key' = 'p9801')
    and r->'entries' = '[{"top_key":"p9801","keywords":[]}]'::jsonb, 'with the switch on: the active categories and the Live entries'' keywords, no training text: ' || (r->'entries')::text);
  update feature_switches set state = 'off' where key = 'dela_training';

  -- ---------- 5. State rules: validation ----------
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"ZZ","topic":"A topic"}'::jsonb, null, 'd1')->>'reason' = 'bad_state', 'an unknown state code is refused');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"California","topic":"A topic"}'::jsonb, null, 'd2')->>'reason' = 'bad_state', 'a state name in place of its code is refused');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"A topic","source_url":"http://example.com/rule"}'::jsonb, null, 'd3')->>'reason' = 'https_only', 'an http source link is refused');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"A topic","source_url":"javascript:alert(1)"}'::jsonb, null, 'd4')->>'reason' = 'https_only', 'a link that is not an https address is refused');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"A topic","top_keys":["s9801"]}'::jsonb, null, 'd5')->>'reason' = 'bad_category', 'a rule''s categories must be top-level categories');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"A topic","effective_from":"2027-01-01","effective_until":"2026-01-01"}'::jsonb, null, 'd6')->>'reason' = 'bad_date', 'an end date before the start date is refused');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"A topic","effective_from":"next week"}'::jsonb, null, 'd7')->>'reason' = 'bad_date', 'a date that is not a date is refused');
  perform t_ok(dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"ab"}'::jsonb, null, 'd8')->>'reason' = 'topic_needed', 'a topic is needed');
  perform t_ok((select count(*) from dela_state_rules) = 0, 'nothing was saved by a refused form');

  r := dela_admin_state_rule_save(sup, null, '{"state":"ca","topic":"Test rule about AI use","top_keys":["p9801"],"triggers":["AI","Research"],"requirement":"TEST ONLY: the playbook names who checks AI output.","source_url":"https://example.com/ca/rule","effective_from":"2026-01-01"}'::jsonb, null, 'e1');
  ca := (r->'rule'->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and r->'rule'->>'state' = 'CA' and r->'rule'->>'status' = 'draft' and r->'rule'->'triggers' = '["ai","research"]'::jsonb, 'a rule is saved as a draft: ' || r::text);
  perform t_ok((dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"Twice"}'::jsonb, null, 'e1')->>'again')::boolean and (select count(*) from dela_state_rules) = 1, 'the same request twice makes one rule');
  perform t_ok(dela_state_rules_for(array['CA'], array['p9801'], d) = '[]'::jsonb, 'a draft rule is not given to the server');
  r := dela_admin_state_rule_save(sup, null, '{"state":"TX","topic":"No source yet","requirement":"TEST ONLY: something the playbook must hold."}'::jsonb, null, 'e2');
  tx := (r->'rule'->>'id')::uuid;
  perform t_ok(dela_admin_state_rule_status(sup, tx, 'live', 1)->>'reason' = 'source_needed', 'a rule with no source cannot go Live');
  perform t_ok(dela_admin_state_rule_save(sup, tx, '{"state":"TX","topic":"No source yet","requirement":"short","source_url":"https://example.com/tx"}'::jsonb, 1, null)->'rule'->>'version' = '2', 'an edit is a new version');
  perform t_ok(dela_admin_state_rule_status(sup, tx, 'live', 2)->>'reason' = 'too_short', 'a rule that does not say what the playbook must contain cannot go Live');
  perform dela_admin_state_rule_save(sup, tx, '{"state":"TX","topic":"Texas test rule","requirement":"TEST ONLY: something the playbook must hold.","source_url":"https://example.com/tx"}'::jsonb, 2, null);
  perform dela_admin_state_rule_status(fin, tx, 'live', 3);
  perform dela_admin_state_rule_status(fin, ca, 'live', 1);
  perform t_ok((select array_agg(version || ':' || action order by version) from dela_state_rule_versions where rule_id = tx) = array['1:created', '2:saved', '3:saved', '4:live'], 'every version of a rule is kept');
  begin
    delete from dela_state_rule_versions where rule_id = tx;
    perform t_ok(false, 'rule history can be deleted');
  exception when others then perform t_ok(true, 'a kept rule version cannot be deleted'); end;
  perform t_ok((select count(*) from audit_log where object_type = 'dela_state_rule' and object_id = tx::text) = 4, 'each rule change is in the audit record');

  r := dela_admin_state_rule_save(sup, null, '{"state":"US","topic":"Every state test rule","requirement":"TEST ONLY: applies in every state.","source_url":"https://example.com/us"}'::jsonb, null, 'e3');
  us := (r->'rule'->>'id')::uuid; perform dela_admin_state_rule_status(sup, us, 'live', 1);
  r := dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"Ended test rule","requirement":"TEST ONLY: this one has ended.","source_url":"https://example.com/old","effective_until":"2026-12-11"}'::jsonb, null, 'e4');
  old := (r->'rule'->>'id')::uuid; perform dela_admin_state_rule_status(sup, old, 'live', 1);
  r := dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"Not started test rule","requirement":"TEST ONLY: this one starts later.","source_url":"https://example.com/soon","effective_from":"2026-12-13"}'::jsonb, null, 'e5');
  soon := (r->'rule'->>'id')::uuid; perform dela_admin_state_rule_status(sup, soon, 'live', 1);
  r := dela_admin_state_rule_save(sup, null, '{"state":"CA","topic":"HR only test rule","top_keys":["p9802"],"requirement":"TEST ONLY: for HR playbooks.","source_url":"https://example.com/hr"}'::jsonb, null, 'e6');
  hr := (r->'rule'->>'id')::uuid; perform dela_admin_state_rule_status(sup, hr, 'live', 1);

  -- ---------- 6. Which rules the server gets ----------
  r := dela_state_rules_for(array['CA'], array['p9801'], d);
  perform t_ok((select array_agg(x->>'id' order by x->>'id') from jsonb_array_elements(r) x) = (select array_agg(i::text order by i::text) from unnest(array[ca, us]) i),
    'California marketing gets its own rule and the every-state rule; not Texas, not the ended one, not the one that has not started, not the HR one: ' || r::text);
  perform t_ok(r->0->>'state' = 'CA' and r->1->>'state' = 'US', 'the state''s own rules come before the every-state ones');
  perform t_ok(jsonb_array_length(dela_state_rules_for(array['ca '], array['p9801'], d)) = 2, 'the state code is read in any case');
  perform t_ok((select array_agg(x->>'state') from jsonb_array_elements(dela_state_rules_for(array['TX'], array['p9801'], d)) x) = array['TX', 'US'], 'Texas gets the Texas rule (it applies to every category) and no California rule');
  perform t_ok((select array_agg(x->>'state') from jsonb_array_elements(dela_state_rules_for('{}', array['p9801'], d)) x) = array['US'], 'with no state known, only the every-state rule');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_state_rules_for(array['CA'], array['p9801'], date '2026-12-11')) x where x->>'id' = old::text), 'the ended rule was given on its last day');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_state_rules_for(array['CA'], array['p9801'], date '2026-12-13')) x where x->>'id' = soon::text), 'the later rule is given from its first day');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_state_rules_for(array['CA'], array['p9801'], date '2025-12-31')) x where x->>'id' = ca::text), 'a rule is not given before its start date');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_state_rules_for(array['CA'], array['p9802'], d)) x where x->>'id' = hr::text)
    and not exists (select 1 from jsonb_array_elements(dela_state_rules_for(array['CA'], array['p9802'], d)) x where x->>'id' = ca::text), 'an HR chat gets the HR rule and not the marketing one');
  perform dela_admin_state_rule_status(sup, ca, 'retired', 2);
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_state_rules_for(array['CA'], array['p9801'], d)) x where x->>'id' = ca::text), 'a retired rule is not given to the server');

  -- ---------- 7. The page's lists ----------
  r := dela_admin_training_list(fin);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'entries') = 3 and r->'switch'->>'state' = 'off', 'the list shows every entry, drafts and retired too, and the switch');
  r := dela_admin_state_rules_list(fin);
  perform t_ok(jsonb_array_length(r->'rules') = 6, 'the rules list shows every rule');
  r := dela_admin_training_categories(sup);
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'tops') x where x->>'key' = 'p9801' and x->'subs'->0->>'key' = 's9801')
    and not exists (select 1 from jsonb_array_elements(r->'tops') x where x->>'key' = 'p9803'), 'the form gets the active top-level categories with their sub categories');
  -- A member taken off the Team is refused at the next call
  update staff_roles set revoked_at = now() where person_id = fin;
  begin
    perform dela_admin_training_status(fin, t3, 'retired', 1);
    perform t_ok(false, 'a removed Team member may still write');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'someone taken off the Team is refused at the next call'); end;
end $$;
rollback;
select 'dela training tests passed' as result;
