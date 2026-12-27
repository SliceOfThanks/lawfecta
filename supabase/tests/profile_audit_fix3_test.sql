-- Step 149 fix 3 tests (migration 0835): a help item keeps which saved text its proposal was written for.
-- 1. dela_profile_audit_rewrite_set keeps p_for on the item and gives it back as rewrite_for; a call with the six
--    earlier arguments still works and leaves it empty; one function answers to the name.
-- 2. dela_profile_audit_write keeps rewrite_for on an item carried over from the audit before, and reads give it back.
-- 3. No function of the audit can be called from a browser.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- Everything below is rolled back at the end
begin;

do $$
declare fl uuid; r jsonb; a1 uuid; a2 uuid; it uuid; carried jsonb;
begin
  insert into people (bd_member_id, display_name, email) values (9149301, 'Fern Fix', 'fern149c@login.invalid') returning id into fl;
  perform dela_ensure_side(fl, 'freelancer', 'fl_pro', 'staff_grant');
  insert into member_profiles (person_id, side, body) values (fl, 'freelancer', '{"headline": "Paralegal", "summary": "I help small firms with discovery."}');
  update feature_switches set state = 'everyone' where key = 'profile_audit';

  r := dela_profile_audit_write(fl, '{"request_id": "f3-1", "profile_hash": "hash-1", "box_hashes": {"summary": "s-1"}, "levels": {"s1": {"level": 1, "reason": "r"}},
    "items": [{"part": "summary", "target_field": "summary", "kind": "rewrite", "priority": "recommended", "title": "t", "reason": "why", "questions": []}]}');
  a1 := (r->>'id')::uuid;
  select id into it from profile_audit_items where audit_id = a1 and part = 'summary';
  perform t_ok((select rewrite_for = '' from profile_audit_items where id = it) and dela_profile_audit_item(fl, it)->'item'->>'rewrite_for' = '', 'a new item has no rewrite_for');

  -- ---------- 1. The proposal keeps what it was written for ----------
  r := dela_profile_audit_rewrite_set(fl, it, 'I help solo family law attorneys with discovery.', 'rw-1', null, 'Left out nothing.', 'for-hash-1');
  perform t_ok((r->>'ok')::boolean and r->'item'->>'rewrite_for' = 'for-hash-1' and r->'item'->>'left_out' = 'Left out nothing.' and (select rewrite_for from profile_audit_items where id = it) = 'for-hash-1',
    'rewrite_set keeps p_for and gives it back as rewrite_for: ' || (r->'item')::text);
  perform t_ok(dela_profile_audit_read(fl)->'audit'->'items'->0->>'rewrite_for' = 'for-hash-1', 'the read of the audit gives rewrite_for with each item');
  r := dela_profile_audit_rewrite_set(fl, it, 'A second proposal.', 'rw-2', null, '', repeat('x', 200));
  perform t_ok(length(r->'item'->>'rewrite_for') = 80, 'rewrite_for is kept short');
  -- The call as the code before this migration sends it (six arguments, by name): it works, and rewrite_for is empty
  r := dela_profile_audit_rewrite_set(p_person => fl, p_item => it, p_text => 'A third proposal.', p_request_id => 'rw-3', p_software => null, p_left_out => '');
  perform t_ok((r->>'ok')::boolean and r->'item'->>'rewrite' = 'A third proposal.' and r->'item'->>'rewrite_for' = '', 'the earlier call with six arguments still works: ' || (r->'item')::text);
  r := dela_profile_audit_rewrite_set(fl, it, 'A fourth proposal.', 'rw-4');
  perform t_ok((r->>'ok')::boolean and r->'item'->>'rewrite_for' = '', 'and so does the shortest call');
  perform t_ok((select count(*) from pg_proc where proname = 'dela_profile_audit_rewrite_set') = 1, 'one function answers to the name dela_profile_audit_rewrite_set');

  -- ---------- 2. An item carried over to the next audit keeps it ----------
  r := dela_profile_audit_rewrite_set(fl, it, 'I help solo family law attorneys with discovery.', 'rw-5', null, '', 'for-hash-5');
  carried := dela_profile_audit_read(fl)->'audit'->'items';
  r := dela_profile_audit_write(fl, jsonb_build_object('request_id', 'f3-2', 'profile_hash', 'hash-2', 'box_hashes', '{"summary": "s-1"}'::jsonb, 'levels', '{"s1": {"level": 1, "reason": "r"}}'::jsonb, 'items', carried));
  a2 := (r->>'id')::uuid;
  perform t_ok(a2 <> a1 and (select rewrite_for = 'for-hash-5' and rewrite = 'I help solo family law attorneys with discovery.' from profile_audit_items where audit_id = a2 and part = 'summary'),
    'an item carried over to the next audit keeps its proposal and what the proposal was written for');
  r := dela_profile_audit_write(fl, '{"request_id": "f3-3", "profile_hash": "hash-3", "levels": {},
    "items": [{"part": "summary", "target_field": "summary", "kind": "rewrite", "priority": "recommended", "title": "t", "reason": "why", "questions": []}]}');
  perform t_ok((select rewrite_for = '' from profile_audit_items where audit_id = (r->>'id')::uuid and part = 'summary'), 'an item written as before this migration (no rewrite_for) stores an empty one');

  -- ---------- 3. Not callable from a browser ----------
  perform t_ok(not exists (select 1 from pg_proc p where p.proname like 'dela_profile_audit%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
    'no function of the audit can be called from a browser');
end $$;
rollback;
select 'profile audit fix 3 tests passed' as result;
