-- Step 149 tests: the profile audit by Dela AI (migration 0820).
-- The two switches start off and the numbers are settings; the tables have row level security and no policy; an audit
-- is append-only; the same request twice stores one audit; help items (one for a part), their states and the stored
-- rewrite; another person's item; the member's choices; attorneys and a switch that is off; the admin reads.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare
  fl uuid; fl2 uuid; att uuid; team uuid; r jsonb; a1 uuid; a2 uuid; it uuid; it2 uuid; it3 uuid; ok boolean; w jsonb; n numeric;
begin
  -- ---------- 1. What the migration creates ----------
  perform t_ok((select count(*) from feature_switches where key in ('profile_audit', 'profile_audit_score') and state = 'off') = 2, 'the migration creates both switches off');
  perform t_ok(dela_int_setting('ai.credits.profile_audit', 0) = 1 and dela_int_setting('ai.credits.profile_audit_rewrite', 0) = 1 and dela_int_setting('profile_audit.questions_max', 0) = 5,
    'one action for an audit, one for each rewrite, five questions at most: all settings');
  w := dela_setting('profile_audit.weights');
  select sum(v.value::numeric) into n from jsonb_each_text(w) v;
  perform t_ok(n = 100 and (select count(*) from jsonb_object_keys(w)) = 16, 'sixteen weights that add up to 100');
  perform t_ok((w->>'e1')::int + (w->>'e2')::int + (w->>'e3')::int + (w->>'e4')::int + (w->>'e5')::int = 40 and (w->>'h1')::int + (w->>'h2')::int = 15
    and (w->>'s1')::int + (w->>'s2')::int + (w->>'s3')::int = 20 and (w->>'k1')::int + (w->>'k2')::int = 10 and (w->>'d1')::int = 5 and (w->>'p1')::int + (w->>'p2')::int + (w->>'p3')::int = 10,
    'the parts weigh 15, 20, 40, 10, 5 and 10; Experience is the largest');
  perform t_ok((select jsonb_agg((b->>'min')::int order by (b->>'min')::int) from jsonb_array_elements(dela_setting('profile_audit.bands')) b) = '[0, 40, 65, 85]'::jsonb
    and (select string_agg(b->>'name', ', ' order by (b->>'min')::int) from jsonb_array_elements(dela_setting('profile_audit.bands')) b) = 'Getting started, Taking shape, Clear, Strong', 'the four bands and their names');
  perform t_ok((select bool_and(status = 'C' and source like 'Stacey 2026-12-24%' and section = 'Profile audit' and label <> '') from settings
    where key in ('ai.credits.profile_audit', 'ai.credits.profile_audit_rewrite', 'profile_audit.weights', 'profile_audit.bands', 'profile_audit.questions_max')), 'each setting says where it comes from');
  perform t_ok((select bool_and(c.relrowsecurity) from pg_class c where c.relname in ('profile_audits', 'profile_audit_items', 'profile_audit_prefs'))
    and not exists (select 1 from pg_policies where tablename in ('profile_audits', 'profile_audit_items', 'profile_audit_prefs'))
    and not exists (select 1 from unnest(array['profile_audits', 'profile_audit_items', 'profile_audit_prefs']) t, unnest(array['anon', 'authenticated']) u, unnest(array['select', 'insert', 'update', 'delete']) x
      where has_table_privilege(u, t, x)),
    'the three tables have row level security, no policy and no right for a browser role: only the api reaches them');
  perform t_ok(not exists (select 1 from pg_proc p where p.proname like 'dela_profile_audit%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
    'no function of the audit can be called from a browser');

  insert into people (bd_member_id, display_name, email) values (9149001, 'Fran Freelancer', 'fran149@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9149002, 'Otto Other', 'otto149@login.invalid') returning id into fl2;
  insert into people (bd_member_id, display_name, email) values (9149003, 'Ada Attorney', 'ada149@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9149004, 'Tess Team', 'tess149@login.invalid') returning id into team;
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  insert into member_profiles (person_id, side, body) values (fl, 'freelancer', '{"headline": "Civil Litigation Paralegal", "summary": "I help small firms with discovery."}');

  -- ---------- 2. Off: nothing is read or stored ----------
  perform t_ok(dela_profile_audit_read(fl) = '{"ok": true, "on": false}'::jsonb, 'with the switch off the read says only that it is off');
  perform t_ok(dela_profile_audit_write(fl, '{"request_id": "r1", "profile_hash": "h", "levels": {}}')->>'reason' = 'not_open'
    and dela_profile_audit_prefs_set(fl, true)->>'reason' = 'not_open' and dela_profile_audit_state_set(fl, gen_random_uuid(), 'used')->>'reason' = 'not_open'
    and dela_profile_audit_rewrite_set(fl, gen_random_uuid(), 'x', 'r')->>'reason' = 'not_open' and dela_profile_audit_item(fl, gen_random_uuid())->>'reason' = 'not_open',
    'and every write is refused');
  perform t_ok((select count(*) from profile_audits where person_id in (fl, att)) = 0 and (select count(*) from profile_audit_prefs where person_id in (fl, att)) = 0, 'nothing was stored');

  update feature_switches set state = 'everyone' where key = 'profile_audit';

  -- ---------- 3. On: the read, and who may ----------
  r := dela_profile_audit_read(fl);
  perform t_ok((r->>'on')::boolean and not (r->>'score_on')::boolean and (r->>'exists')::boolean and r->'body'->>'headline' = 'Civil Litigation Paralegal'
    and r->'audit' = 'null'::jsonb and r->'prev' = 'null'::jsonb and r->'prefs' = '{"education_none": false}'::jsonb and r->'categories' = '[]'::jsonb, 'the read gives the saved profile and no audit yet: ' || r::text);
  perform t_ok(dela_profile_audit_read(att) = '{"ok": true, "on": false}'::jsonb and dela_profile_audit_write(att, '{"request_id": "r1", "profile_hash": "h", "levels": {}}')->>'reason' = 'not_open',
    'an attorney has no audit: there is no Freelancer workspace to audit');
  perform t_ok((dela_profile_audit_read(fl2)->>'exists')::boolean = false and dela_profile_audit_read(fl2)->'body' = '{}'::jsonb, 'a freelancer with no saved profile reads an empty one');
  update feature_switches set state = 'staff' where key = 'profile_audit_score';
  perform t_ok(not (dela_profile_audit_read(fl)->>'score_on')::boolean, 'the number has its own switch: on for the Lawfecta Team only, a member does not have it');
  update feature_switches set state = 'everyone' where key = 'profile_audit_score';
  perform t_ok((dela_profile_audit_read(fl)->>'score_on')::boolean, 'and on for everyone, they do');

  -- ---------- 4. Storing a run ----------
  perform t_ok(dela_profile_audit_write(fl, '{"request_id": "", "profile_hash": "h", "levels": {}}')->>'reason' = 'bad_request'
    and dela_profile_audit_write(fl, '{"request_id": "r1", "levels": {}}')->>'reason' = 'bad_request' and dela_profile_audit_write(fl, '{"request_id": "r1", "profile_hash": "h"}')->>'reason' = 'bad_request',
    'a request, a profile hash and levels are needed');
  r := dela_profile_audit_write(fl, jsonb_build_object('request_id', 'r1', 'profile_hash', 'hash-1', 'box_hashes', '{"headline": "a", "summary": "b"}'::jsonb,
    'levels', '{"h1": {"level": 3, "reason": "Names the role.", "carried": false}, "d1": {"level": null, "reason": "", "carried": false}}'::jsonb,
    'integrity', '{"g1": {"status": "clear", "note": "", "part": "whole"}}'::jsonb, 'score', 61.25, 'source', 'lawfecta', 'provider', 'openai', 'model', 'gpt-test',
    'items', '[{"part": "summary", "target_field": "summary", "kind": "rewrite", "priority": "high", "title": "Say who you help", "reason": "An attorney wants to know.", "questions": []},
               {"part": "summary", "target_field": "summary", "kind": "questions", "title": "A second item for the same part"},
               {"part": "services", "target_field": "headline", "kind": "advice", "priority": "urgent", "title": "Check your categories", "reason": "One does not match."},
               {"part": "photo", "kind": "advice", "title": "Not a part"}, {"part": "education", "kind": "score", "title": "Not a kind"},
               {"part": "education", "target_field": "salary", "kind": "questions", "title": "Add your education", "questions": ["Which courses?"]}]'::jsonb));
  a1 := (r->>'id')::uuid;
  perform t_ok((r->>'ok')::boolean and not (r->>'duplicate')::boolean and a1 is not null, 'the run is stored: ' || r::text);
  perform t_ok((select count(*) from profile_audit_items where audit_id = a1) = 3 and (select count(*) from profile_audit_items where audit_id = a1 and part = 'summary') = 1,
    'at most one help item for a part; an unknown part and an unknown kind are not stored');
  perform t_ok((select priority from profile_audit_items where audit_id = a1 and part = 'services') = 'recommended' and (select target_field from profile_audit_items where audit_id = a1 and part = 'education') is null
    and (select priority from profile_audit_items where audit_id = a1 and part = 'summary') = 'high', 'a priority or a box the server does not know is not kept');
  perform t_ok((select target_field from profile_audit_items where audit_id = a1 and part = 'services') is null, 'and a part without a text box never has one to rewrite');
  perform t_ok((select bool_and(source = 'audit' and state = 'new' and rewrite = '') from profile_audit_items where audit_id = a1), 'an item starts new, from the audit, with no rewrite');
  r := dela_profile_audit_write(fl, '{"request_id": "r1", "profile_hash": "other", "levels": {"h1": {"level": 0}}, "score": 1}');
  perform t_ok((r->>'duplicate')::boolean and (r->>'id')::uuid = a1 and (select count(*) from profile_audits where person_id = fl) = 1 and (select score from profile_audits where id = a1) = 61.25,
    'the same request twice stores one audit and changes nothing');
  r := dela_profile_audit_read(fl, 'r1');
  perform t_ok((r->>'same')::uuid = a1 and (r->'audit'->>'id')::uuid = a1 and (r->'audit'->>'score')::numeric = 61.25 and jsonb_array_length(r->'audit'->'items') = 3
    and r->'audit'->'levels'->'d1'->'level' = 'null'::jsonb and r->'audit'->>'source' = 'lawfecta' and r->'audit'->>'provider' = 'openai' and r->'audit'->>'model' = 'gpt-test', 'the read gives the latest audit with its items, and knows the request: ' || (r->'audit')::text);
  perform t_ok(dela_profile_audit_read(fl, 'r-new')->'same' = 'null'::jsonb, 'a new request is not known');
  -- An older AI answer of this person is never taken for the one that judged a run (the run says which it was)
  insert into ai_usage (person_id, side, task, source, provider, model, ok) values (fl, 'freelancer', 'chat', 'lawfecta', 'anthropic', 'some-other-model', true);
  -- The same saved profile audited again under another request (two runs sent at once): the stored audit is the answer
  r := dela_profile_audit_write(fl, '{"request_id": "r1-twin", "profile_hash": "hash-1", "levels": {"h1": {"level": 0}}, "score": 5}');
  perform t_ok((r->>'ok')::boolean and (r->>'duplicate')::boolean and (r->>'id')::uuid = a1 and (select count(*) from profile_audits where person_id = fl) = 1,
    'a second run of the same saved profile stores nothing and answers with the first: ' || r::text);
  r := dela_profile_audit_write(fl, '{"request_id": "r-held", "profile_hash": "hash-h", "levels": {}, "score": null}');
  perform t_ok((r->>'ok')::boolean and (select count(*) from profile_audits where person_id = fl and request_id = 'r-held' and score is null) = 1, 'a held score is stored as no score');
  perform t_ok((select provider = '' and model = '' from profile_audits where person_id = fl and request_id = 'r-held'), 'a run that says no provider stores none, whatever the usage log holds');
  r := dela_profile_audit_write(fl, '{"request_id": "r-big", "profile_hash": "hash-b", "levels": {}, "score": 250}');
  perform t_ok((r->>'ok')::boolean and (select score from profile_audits where person_id = fl and request_id = 'r-big') = 100, 'a score is never above 100');
  r := dela_profile_audit_write(fl, '{"request_id": "r1", "profile_hash": "hash-new", "levels": {}}');
  perform t_ok((r->>'duplicate')::boolean and (r->>'id')::uuid = a1, 'an old request sent again after newer audits still answers with its own audit');

  -- ---------- 5. Append-only ----------
  ok := false;
  begin update profile_audits set score = 99 where id = a1; exception when others then ok := true; end;
  perform t_ok(ok, 'an audit cannot be changed');
  ok := false;
  begin delete from profile_audits where id = a1; exception when others then ok := true; end;
  perform t_ok(ok, 'an audit cannot be deleted');

  -- ---------- 6. Items: the rewrite, the states, another person ----------
  select id into it from profile_audit_items where audit_id = a1 and part = 'summary';
  select id into it2 from profile_audit_items where audit_id = a1 and part = 'services';
  r := dela_profile_audit_item(fl, it);
  perform t_ok((r->>'ok')::boolean and r->'item'->>'kind' = 'rewrite' and r->'box_hashes'->>'summary' = 'b' and not (r->>'latest')::boolean, 'an item of an older audit says it is not the latest: ' || r::text);
  perform t_ok(dela_profile_audit_item(fl2, it)->>'reason' = 'not_found' and dela_profile_audit_state_set(fl2, it, 'dismissed')->>'reason' = 'not_found'
    and dela_profile_audit_rewrite_set(fl2, it, 'Theirs now.', 'x')->>'reason' = 'not_found', 'another person cannot read, mark or rewrite it');
  perform t_ok((select state = 'new' and rewrite = '' from profile_audit_items where id = it), 'and it is unchanged');
  r := dela_profile_audit_rewrite_set(fl, it, 'I help solo family law attorneys with discovery.', 'rw-1', '["Clio"]', 'I left out the client name.');
  perform t_ok((r->>'ok')::boolean and r->'item'->>'rewrite' = 'I help solo family law attorneys with discovery.' and r->'item'->>'rewrite_request_id' = 'rw-1' and r->'item'->'software' = '["Clio"]'::jsonb
    and (r->'item'->>'rewrite_at') is not null and r->'item'->>'left_out' = 'I left out the client name.' and r->'item'->'rewrite_request_ids' = '["rw-1"]'::jsonb, 'the proposal is kept on the item, with what was left out');
  r := dela_profile_audit_rewrite_set(fl, it, 'A second proposal.', 'rw-b');
  r := dela_profile_audit_rewrite_set(fl, it, 'A third proposal.', 'rw-1');
  perform t_ok(r->'item'->'rewrite_request_ids' = '["rw-1", "rw-b"]'::jsonb and r->'item'->>'left_out' = '' and (dela_profile_audit_item(fl, it)->'item'->'rewrite_request_ids') ? 'rw-b',
    'every request id a rewrite was asked with is remembered, once each: ' || (r->'item')::text);
  perform t_ok(dela_profile_audit_rewrite_set(fl, it, '   ', 'rw-2')->>'reason' = 'bad_request' and dela_profile_audit_rewrite_set(fl, it2, 'Text for advice', 'rw-3')->>'reason' = 'not_found',
    'an empty proposal is refused, and an advice item has no box to write for');
  perform t_ok((select body->>'summary' from member_profiles where person_id = fl and side = 'freelancer') = 'I help small firms with discovery.', 'the profile itself is never written');
  perform t_ok(dela_profile_audit_state_set(fl, it, 'published')->>'reason' = 'bad_state' and dela_profile_audit_state_set(fl, it, null)->>'reason' = 'bad_state', 'only new, used and dismissed are states');
  r := dela_profile_audit_state_set(fl, it, 'dismissed');
  perform t_ok(r->'item'->>'state' = 'dismissed' and (r->'item'->>'state_at') is not null and r->'item'->>'rewrite' <> '', 'dismissed, and the proposal stays');
  perform t_ok(dela_profile_audit_state_set(fl, it, 'new')->'item'->>'state' = 'new', 'and restored');
  perform t_ok(dela_profile_audit_state_set(fl, it, 'used')->>'reason' = 'bad_state' and (select state from profile_audit_items where id = it) = 'new', 'an item of an older audit cannot be marked used');

  -- A carried item keeps its rewrite and its state in the next audit
  r := dela_profile_audit_write(fl, jsonb_build_object('request_id', 'r2', 'profile_hash', 'hash-2', 'levels', '{"h1": {"level": 2}}'::jsonb, 'score', 70,
    'items', jsonb_build_array(jsonb_build_object('part', 'summary', 'target_field', 'summary', 'kind', 'rewrite', 'title', 'Say who you help', 'rewrite', 'Kept text.', 'rewrite_at', now()::text,
      'rewrite_request_id', 'rw-1', 'rewrite_request_ids', '["rw-1", "rw-b"]'::jsonb, 'left_out', 'Left out a guess.', 'state', 'used', 'state_at', now()::text, 'software', '["Clio"]'::jsonb),
      jsonb_build_object('part', 'headline', 'target_field', 'headline', 'kind', 'rewrite', 'title', 'Say your specialty'))));
  a2 := (r->>'id')::uuid;
  perform t_ok((select state = 'used' and rewrite = 'Kept text.' and rewrite_at is not null and state_at is not null and software = '["Clio"]'::jsonb
    and rewrite_request_ids = array['rw-1', 'rw-b'] and rewrite_left_out = 'Left out a guess.' from profile_audit_items where audit_id = a2 and part = 'summary'),
    'an item carried into the next audit keeps its proposal, its state, its request ids and what was left out');
  select id into it3 from profile_audit_items where audit_id = a2 and part = 'headline';
  perform t_ok(dela_profile_audit_state_set(fl, it3, 'used')->>'reason' = 'bad_state', 'an item with no proposal cannot be marked used');
  r := dela_profile_audit_rewrite_set(fl, it3, 'Family law paralegal', 'rw-h');
  perform t_ok(dela_profile_audit_state_set(fl, it3, 'used')->'item'->>'state' = 'used' and dela_profile_audit_state_set(fl, it3, 'used')->'item'->>'state' = 'used', 'with a proposal, on the newest audit, it can (and twice changes nothing)');
  r := dela_profile_audit_read(fl);
  perform t_ok((r->'audit'->>'id')::uuid = a2 and r->'prev'->>'score' is not null, 'the newest audit is the latest and the one before gives the previous score: ' || (r->'prev')::text);
  perform t_ok((dela_profile_audit_item(fl, (select id from profile_audit_items where audit_id = a2 and part = 'summary'))->>'latest')::boolean, 'and its item is of the latest audit');

  -- ---------- 7. The member's choices ----------
  perform t_ok(dela_profile_audit_prefs_set(fl, null)->>'reason' = 'bad_request', 'a choice is yes or no');
  r := dela_profile_audit_prefs_set(fl, true);
  perform t_ok(r->'prefs' = '{"education_none": true}'::jsonb and (dela_profile_audit_read(fl)->'prefs'->>'education_none')::boolean, 'Education: nothing to add');
  r := dela_profile_audit_prefs_set(fl, false);
  perform t_ok(r->'prefs' = '{"education_none": false}'::jsonb and not (dela_profile_audit_read(fl)->'prefs'->>'education_none')::boolean
    and (select count(*) from profile_audit_prefs where person_id = fl) = 1, 'and taken back, in one row');

  -- ---------- 8. The Lawfecta Team ----------
  r := dela_profile_audit_admin(team, 9149001);
  perform t_ok((r->>'ok')::boolean and (r->'audit'->>'id')::uuid = a2 and (r->'audit'->>'score')::numeric = 70 and (r->>'audits')::int = 4 and r->>'name' = 'Fran Freelancer', 'the team reads the latest audit: ' || r::text);
  perform t_ok(dela_profile_audit_admin(team, 9149002)->'audit' = 'null'::jsonb and dela_profile_audit_admin(team, 914900999)->>'reason' = 'not_found', 'a member with no audit, and a number that is nobody');
  r := dela_profile_audit_admin_list(team, array[9149001, 9149002, 9149003]::bigint[]);
  perform t_ok((r->'9149001'->>'id')::uuid = a2 and not r ? '9149002' and not r ? '9149003', 'the list gives the latest audit of those who have one: ' || r::text);
  ok := false;
  begin perform dela_profile_audit_admin(fl, 9149001); exception when others then ok := true; end;
  perform t_ok(ok, 'a member cannot read the admin view');
  ok := false;
  begin perform dela_profile_audit_admin_list(att, array[9149001]::bigint[]); exception when others then ok := true; end;
  perform t_ok(ok, 'nor the list');

  -- ---------- 9. The switch is turned off after audits exist ----------
  update feature_switches set state = 'off' where key = 'profile_audit';
  perform t_ok(dela_profile_audit_read(fl) = '{"ok": true, "on": false}'::jsonb and (select count(*) from profile_audits where person_id = fl) = 4, 'the member reads nothing and the stored audits stay');
  perform t_ok((dela_profile_audit_admin(team, 9149001)->'audit'->>'id')::uuid = a2, 'the team still reads them');
end $$;
rollback;
select 'profile audit tests passed' as result;
