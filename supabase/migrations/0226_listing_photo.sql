-- Michelle's freelancer sign-up test (2026-12-04, docs/briefs/step-107-freelancer-signup-fixes.md):
-- the photo a member uploads on their website listing becomes their DELA photo by itself, with no
-- "Fill from my Lawfecta listing" click. The server copies the picture into the member's own profile folder
-- (profiles/<person>/listing-<16 hex>.png, .jpg or .webp) and this function records it in the profile.
-- It never replaces a photo the member uploaded in DELA or a ready-made picture they chose.
-- Additive: one new function and one setting. Nothing existing changes. Safe to run twice.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('bd.photo_hosts', '[]', 'Other website addresses a listing photo may come from', 'Profiles and verification', '', 'O', 'Claude',
   'The website''s own address is always allowed. Add a picture host here only if the website keeps listing photos elsewhere.')
on conflict (key) do nothing;

create or replace function dela_profile_listing_photo(p_person uuid, p_side text, p_old text, p_new text) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare mp member_profiles;
begin
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_side'); end if;
  if coalesce(p_new, '') <> '' and p_new !~ ('^profiles/' || p_person::text || '/listing-[0-9a-f]{16}\.(png|jpg|webp)$') then
    return jsonb_build_object('ok', false, 'reason', 'bad_file');
  end if;
  select * into mp from member_profiles where person_id = p_person and side = p_side for update;
  if mp.person_id is null then return jsonb_build_object('ok', false, 'reason', 'no_profile'); end if;
  -- Only while the profile still has what the server read: no ready-made picture, and no photo or the old listing photo
  if coalesce(mp.body->>'avatar', '') <> '' or coalesce(mp.body->>'photo_file', '') <> coalesce(p_old, '')
     or (coalesce(p_old, '') <> '' and p_old !~ '/listing-[0-9a-f]{16}\.(png|jpg|webp)$') then
    return jsonb_build_object('ok', false, 'reason', 'changed', 'version', mp.version);
  end if;
  if coalesce(mp.body->>'photo_file', '') = coalesce(p_new, '') then return jsonb_build_object('ok', true, 'version', mp.version); end if;
  update member_profiles set body = jsonb_set(body, '{photo_file}', to_jsonb(coalesce(p_new, ''))), version = version + 1, updated_at = now()
  where person_id = p_person and side = p_side returning * into mp;
  perform dela_audit('member', p_person, 'profile_listing_photo', 'profile', p_person::text || ':' || p_side,
    jsonb_build_object('version', mp.version, 'photo', case when coalesce(p_new, '') = '' then 'removed' else 'copied' end));
  return jsonb_build_object('ok', true, 'version', mp.version);
end $$;
revoke all on function dela_profile_listing_photo(uuid, text, text, text) from public, anon, authenticated;
