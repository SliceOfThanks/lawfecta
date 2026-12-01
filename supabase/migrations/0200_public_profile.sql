-- Step 101, public profiles (Stacey 2026-12-01: "The old profiles should never show"). Every website profile page sends
-- the visitor to DELA: a claim listing to its claim page, anyone else to the public profile page (/profile?m=MEMBER).
-- A freelancer or agency who shows in Talent gets their Talent profile, as attorneys see it, without work samples.
-- Anyone else gets a short card that the api builds from the website listing. Additive: one function.
create or replace function dela_public_profile(p_bd bigint) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_person uuid; r jsonb;
begin
  select id into v_person from people where bd_member_id = p_bd and status = 'active';
  if v_person is null or not dela_talent_shown(v_person) then return jsonb_build_object('ok', true, 'mode', 'card'); end if;
  r := dela_freelancer_profile(v_person, v_person);
  if not coalesce((r->>'ok')::boolean, false) then return jsonb_build_object('ok', true, 'mode', 'card'); end if;
  -- Work samples open only for members who hire; a public page never lists them
  return r || jsonb_build_object('mode', 'profile', 'samples_allowed', false, 'samples', '[]'::jsonb);
end $$;
revoke all on function dela_public_profile(bigint) from public, anon, authenticated;

-- The Help Center article said to click "Claim this listing" on the listing's website page. That page now opens the
-- claim page itself, so the live article says so (the seed file keeps its first wording; the Help tab owns it now).
do $help$
declare v_old text := 'Open the link Lawfecta sent you, or click **Claim this listing** on your listing''s page.';
  v_new text := 'Open the link Lawfecta sent you, or your listing''s page on the Lawfecta website. Both open the claim page, under **Claim this listing**.';
begin
  if to_regclass('public.help_articles') is null then return; end if;
  update help_articles set body = replace(body, v_old, v_new), version = version + 1
  where slug = 'claim-your-listing' and position(v_old in body) > 0;
  if found then
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'claim-your-listing' on conflict do nothing;
  end if;
end $help$;
