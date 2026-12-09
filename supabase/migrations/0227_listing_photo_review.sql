-- Step 107, AI review of 2026-12-04 (issue 22): three changes to dela_profile_listing_photo from migration 0226.
-- 1. A member who removed their photo ("Use the default picture") has photo_listing_off in the profile; the listing
--    photo is then never written back, checked again here at the moment of writing.
-- 2. The audit record names DELA ('system') as the one who acted; the member's profile stays the target.
-- 3. The answer says whether the earlier listing copy is still used by another profile of the same person
--    (attorney and freelancer sides share the folder), so the server deletes it only when nothing uses it.
-- Additive: the same function name and arguments, a newer body. Safe to run twice.

create or replace function dela_profile_listing_photo(p_person uuid, p_side text, p_old text, p_new text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare mp member_profiles; v_unused boolean;
begin
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  if coalesce(p_new, '') <> '' and p_new !~ ('^profiles/' || p_person::text || '/listing-[0-9a-f]{16}\.(png|jpg|webp)$') then
    return jsonb_build_object('ok', false, 'reason', 'bad_file');
  end if;
  select * into mp from member_profiles where person_id = p_person and side = p_side for update;
  if mp.person_id is null then return jsonb_build_object('ok', false, 'reason', 'no_profile'); end if;
  if coalesce(mp.body->>'photo_listing_off', '') = 'true' then
    return jsonb_build_object('ok', false, 'reason', 'listing_off', 'version', mp.version);
  end if;
  -- Only while the profile still has what the server read: no ready-made picture, and no photo or the old listing photo
  if coalesce(mp.body->>'avatar', '') <> '' or coalesce(mp.body->>'photo_file', '') <> coalesce(p_old, '')
     or (coalesce(p_old, '') <> '' and p_old !~ '/listing-[0-9a-f]{16}\.(png|jpg|webp)$') then
    return jsonb_build_object('ok', false, 'reason', 'changed', 'version', mp.version);
  end if;
  if coalesce(mp.body->>'photo_file', '') = coalesce(p_new, '') then return jsonb_build_object('ok', true, 'version', mp.version, 'old_unused', false); end if;
  update member_profiles set body = jsonb_set(body, '{photo_file}', to_jsonb(coalesce(p_new, ''))), version = version + 1, updated_at = now()
  where person_id = p_person and side = p_side returning * into mp;
  v_unused := coalesce(p_old, '') <> '' and not exists (
    select 1 from member_profiles o where o.person_id = p_person and o.side <> p_side and o.body->>'photo_file' = p_old);
  perform dela_audit('system', null, 'profile_listing_photo', 'profile', p_person::text || ':' || p_side,
    jsonb_build_object('person', p_person, 'version', mp.version, 'photo', case when coalesce(p_new, '') = '' then 'removed' else 'copied' end));
  return jsonb_build_object('ok', true, 'version', mp.version, 'old_unused', v_unused);
end $$;
revoke all on function dela_profile_listing_photo(uuid, text, text, text) from public, anon, authenticated;
