-- Step 116 (Stacey 2026-12-11, docs/briefs/step-116-profile-two-way.md): the profile form and the public directory
-- page always match. DELA remembers what the public page held the last time the two were matched (bd_snapshot),
-- takes an edit made on the website when the form opens, and clears on the website a box cleared in DELA.
-- Additive: one column, one switch, three functions. Nothing existing is changed.
alter table member_profiles add column if not exists bd_snapshot jsonb;

insert into feature_switches (key, label, gate) values
  ('profile_two_way', 'Profile form and public page always match (edits on the website come back into DELA, a cleared box is cleared on the website)', 'Stacey 2026-12-11: the form fields and the public page reflect one another when changed and saved')
on conflict (key) do nothing;

-- What the server needs before it reads the public page
create or replace function dela_profile_sync_state(p_person uuid, p_side text) returns jsonb
language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select jsonb_build_object('exists', true, 'version', mp.version, 'bd_state', mp.bd_state, 'snapshot', mp.bd_snapshot)
    from member_profiles mp where mp.person_id = p_person and mp.side = p_side), jsonb_build_object('exists', false))
$$;

-- Take what was edited on the public page into the profile, and remember what the public page holds now.
-- p_changes: the boxes to replace (may be empty). Refused when the profile changed since the server read it, or
-- while a save is on its way to the public page. Never sends anything to the website.
create or replace function dela_profile_listing_pull(p_person uuid, p_side text, p_version int, p_changes jsonb, p_snapshot jsonb, p_missing jsonb, p_score int) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare mp member_profiles; v_keys text[]; v_before jsonb;
begin
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  if jsonb_typeof(coalesce(p_changes, '{}')) <> 'object' or jsonb_typeof(coalesce(p_snapshot, '{}')) <> 'object' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtextextended('profile:' || p_person::text || p_side, 0));
  select * into mp from member_profiles where person_id = p_person and side = p_side for update;
  if mp.person_id is null then return jsonb_build_object('ok', false, 'reason', 'no_profile'); end if;
  if mp.version <> p_version or mp.bd_state = 'waiting' then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', mp.version); end if;
  select coalesce(array_agg(k order by k), '{}') into v_keys from jsonb_object_keys(coalesce(p_changes, '{}')) k;
  if cardinality(v_keys) = 0 then
    update member_profiles set bd_snapshot = p_snapshot where person_id = p_person and side = p_side;
    return jsonb_build_object('ok', true, 'version', mp.version, 'changed', 0);
  end if;
  -- What the replaced boxes said before, kept in the audit history so a wrong change can be put back (AI review issue 49)
  select coalesce(jsonb_object_agg(k, coalesce(mp.body->k, 'null'::jsonb)), '{}') into v_before from unnest(v_keys) k;
  update member_profiles set body = body || p_changes, bd_snapshot = p_snapshot, version = version + 1, updated_at = now(),
    missing = coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p_missing, '[]')) x), '{}'), score = coalesce(p_score, score)
  where person_id = p_person and side = p_side returning * into mp;
  perform dela_audit('system', null, 'profile_listing_pull', 'profile', p_person::text || ':' || p_side, jsonb_build_object('version', mp.version, 'fields', to_jsonb(v_keys), 'before', v_before));
  return jsonb_build_object('ok', true, 'version', mp.version, 'changed', cardinality(v_keys), 'state', dela_profile_refresh(p_person, p_side));
end $$;

-- After a save reached the public page: remember what the page holds (only while the profile is still that version)
create or replace function dela_profile_snapshot_set(p_person uuid, p_side text, p_version int, p_snapshot jsonb) returns void
language sql set search_path = public, extensions, pg_temp as $$
  update member_profiles set bd_snapshot = p_snapshot where person_id = p_person and side = p_side and version = p_version and bd_state = 'done'
$$;

revoke all on function dela_profile_sync_state(uuid, text) from public, anon, authenticated;
revoke all on function dela_profile_listing_pull(uuid, text, int, jsonb, jsonb, jsonb, int) from public, anon, authenticated;
revoke all on function dela_profile_snapshot_set(uuid, text, int, jsonb) from public, anon, authenticated;
grant execute on function dela_profile_sync_state(uuid, text) to service_role;
grant execute on function dela_profile_listing_pull(uuid, text, int, jsonb, jsonb, jsonb, int) to service_role;
grant execute on function dela_profile_snapshot_set(uuid, text, int, jsonb) to service_role;
