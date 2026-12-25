-- Step 149, fix 3 (docs/briefs/step-149-profile-audit.md, "Fix 3"): a proposal is put away once its box is saved with
-- other text. The live check of 2026-12-24 saved a new summary while a proposal for the old one was open in the audit
-- card: the row kept showing it, with "Use this summary", beside a "Your text now" it was not written for.
-- A help item now keeps which saved text its proposal was written for (rewrite_for: the short fingerprint of that text,
-- the same one the audit keeps for each box in box_hashes; it says "the same" or "changed" and nothing else). The api
-- shows the proposal only while the box holds that text, or the proposal itself. Nothing is deleted: the proposal stays
-- on the item. A proposal written before this migration has no rewrite_for and is shown as before.
-- Additive: one new column with a default, and the same functions with one more thing in them. Code from before this
-- migration keeps working: it sends no rewrite_for and no p_for, and both then stay empty.
alter table profile_audit_items add column if not exists rewrite_for text not null default '';

create or replace function dela_profile_audit_item_json(i profile_audit_items) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('id', i.id, 'audit_id', i.audit_id, 'part', i.part, 'target_field', i.target_field, 'source', i.source, 'kind', i.kind, 'priority', i.priority,
    'title', i.title, 'reason', i.reason, 'questions', i.questions, 'rewrite', i.rewrite, 'rewrite_at', i.rewrite_at, 'rewrite_request_id', i.rewrite_request_id,
    'rewrite_request_ids', to_jsonb(i.rewrite_request_ids), 'rewrite_for', i.rewrite_for, 'left_out', i.rewrite_left_out, 'software', i.software, 'state', i.state, 'state_at', i.state_at)
$$;

-- As in 0820, with rewrite_for: an item carried over from the audit before keeps what its proposal was written for.
-- items: [{..., rewrite, rewrite_at, rewrite_request_id, rewrite_request_ids, rewrite_for, left_out, software, state, state_at}]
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
    insert into profile_audit_items (audit_id, person_id, part, target_field, kind, priority, title, reason, questions, rewrite, rewrite_at, rewrite_request_id, rewrite_request_ids, rewrite_left_out, rewrite_for, software, state, state_at)
    values (v_id, p_person, i->>'part', case when i->>'target_field' in ('headline', 'summary', 'experience', 'education') and i->>'target_field' = i->>'part' then i->>'target_field' end, i->>'kind',
      case when i->>'priority' = 'high' then 'high' else 'recommended' end, left(coalesce(i->>'title', ''), 160), left(coalesce(i->>'reason', ''), 400),
      case when jsonb_typeof(i->'questions') = 'array' then i->'questions' else '[]'::jsonb end, left(coalesce(i->>'rewrite', ''), 3000),
      nullif(i->>'rewrite_at', '')::timestamptz, left(coalesce(i->>'rewrite_request_id', ''), 80),
      case when jsonb_typeof(i->'rewrite_request_ids') = 'array' then array(select left(x, 80) from jsonb_array_elements_text(i->'rewrite_request_ids') x limit 200) else '{}'::text[] end,
      left(coalesce(i->>'left_out', ''), 400), left(coalesce(i->>'rewrite_for', ''), 80), case when jsonb_typeof(i->'software') = 'array' then i->'software' end,
      case when i->>'state' in ('used', 'dismissed') then i->>'state' else 'new' end, nullif(i->>'state_at', '')::timestamptz)
    on conflict (audit_id, part, source) do nothing;
  end loop;
  return jsonb_build_object('ok', true, 'id', v_id, 'duplicate', false);
end $$;

-- As in 0820, with p_for: the fingerprint of the saved text of the box the proposal was written for. The function with
-- the six earlier arguments is replaced by this one, so one function answers to the name; a call with those six still
-- works (p_for is then empty, and the proposal is shown as before this migration).
drop function if exists dela_profile_audit_rewrite_set(uuid, uuid, text, text, jsonb, text);
create or replace function dela_profile_audit_rewrite_set(p_person uuid, p_item uuid, p_text text, p_request_id text, p_software jsonb default null, p_left_out text default '', p_for text default '') returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare i profile_audit_items; v_req text := left(btrim(coalesce(p_request_id, '')), 80);
begin
  if not dela_profile_audit_may(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if btrim(coalesce(p_text, '')) = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  update profile_audit_items set rewrite = left(p_text, 3000), rewrite_at = now(), rewrite_request_id = v_req,
    rewrite_request_ids = case when v_req = '' or v_req = any(rewrite_request_ids) then rewrite_request_ids else (rewrite_request_ids || v_req)[greatest(cardinality(rewrite_request_ids) + 1 - 199, 1):] end,
    rewrite_left_out = left(btrim(coalesce(p_left_out, '')), 400), rewrite_for = left(btrim(coalesce(p_for, '')), 80),
    software = case when jsonb_typeof(p_software) = 'array' then p_software end
  where id = p_item and person_id = p_person and target_field is not null returning * into i;
  if i.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'item', dela_profile_audit_item_json(i));
end $$;

revoke all on function dela_profile_audit_rewrite_set(uuid, uuid, text, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function dela_profile_audit_rewrite_set(uuid, uuid, text, text, jsonb, text, text) to service_role;
