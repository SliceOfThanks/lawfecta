-- Step 115 (Stacey 2026-12-11): one profile. "Everything they enter on the backend should be reflected in their
-- profile ... there should be 1 profile, not a Lawfecta profile and a DELA profile form."
-- Every save now updates the member's directory listing (the api decides; the member has no tick box any more).
-- Additive: two new functions, nothing removed or renamed. Safe to run twice.

-- Which workspace updates a person's directory listing. A person has one listing on the website. With one workspace
-- it is that one. With both, it is the workspace their website plan belongs to (plan_source 'bd'); when that does
-- not decide it, the workspace whose profile is already on the listing, then the one with a saved profile, then
-- the workspace they had first.
create or replace function dela_profile_listing_side(p_person uuid, p_side text) returns text
language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select sp.side from side_profiles sp where sp.person_id = p_person and sp.side in ('attorney', 'freelancer')
    order by (coalesce(sp.plan_source, '') = 'bd') desc,
      exists (select 1 from member_profiles mp where mp.person_id = sp.person_id and mp.side = sp.side and mp.bd_state = 'done') desc,
      exists (select 1 from member_profiles mp where mp.person_id = sp.person_id and mp.side = sp.side) desc,
      sp.created_at, sp.side limit 1), p_side)
$$;
revoke all on function dela_profile_listing_side(uuid, text) from public, anon, authenticated;
grant execute on function dela_profile_listing_side(uuid, text) to service_role;

-- Sends the saved profiles that never reached their directory listing (the old tick box was off for them).
-- Only real website members (a website member id below 900000; sample and QA people have none on the website),
-- only the workspace that updates the listing, only when the switch bd_profile_sync is on for the person, and only
-- profiles that were never sent (bd_state 'none'). The worker (bd_profile_push) fills the listing fields that have a
-- value and never clears one. Running it again adds nothing: the job key is the same as a save's.
create or replace function dela_profile_bd_backfill(p_side text, p_limit int default 500) returns jsonb
language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record; n int := 0; ids bigint[] := '{}';
begin
  if p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  for r in
    select mp.person_id, mp.side, mp.version, pe.bd_member_id
    from member_profiles mp join people pe on pe.id = mp.person_id
    where mp.side = p_side and pe.status = 'active' and pe.bd_member_id is not null and pe.bd_member_id > 0 and pe.bd_member_id < 900000
      and mp.bd_state = 'none'
      and dela_profile_listing_side(mp.person_id, mp.side) = mp.side
      and dela_switch_on('bd_profile_sync', mp.person_id)
    order by mp.updated_at
    limit greatest(coalesce(p_limit, 500), 0)
    for update of mp
  loop
    update member_profiles set directory = true, bd_state = 'waiting', bd_error = '' where person_id = r.person_id and side = r.side;
    update member_profiles set directory = false where person_id = r.person_id and side <> r.side and directory;
    perform dela_job_enqueue('bd_profile_push', jsonb_build_object('person_id', r.person_id, 'side', r.side, 'version', r.version), now(),
      'bdpush:' || r.person_id || ':' || r.side || ':' || r.version, r.person_id);
    perform dela_audit('system', r.person_id, 'directory_backfill', 'profile', r.person_id::text || ':' || r.side, jsonb_build_object('version', r.version));
    n := n + 1; ids := ids || r.bd_member_id;
  end loop;
  return jsonb_build_object('ok', true, 'queued', n, 'website_members', to_jsonb(ids));
end $$;
revoke all on function dela_profile_bd_backfill(text, int) from public, anon, authenticated;
grant execute on function dela_profile_bd_backfill(text, int) to service_role;

-- The two Help Center guides that named the old choice or "your Lawfecta listing". Each sentence is replaced once,
-- only where the guide still has it, with a new version in the guide's history (the pattern of 0241).
do $help115$
declare v_changed boolean;
begin
  v_changed := false;
  update help_articles set body = replace(body, '4. Save. **Save and update my directory listing** also updates your Lawfecta listing.', '4. Click **Save and update my directory listing**. Every save updates your public profile.') where slug = 'services-and-prices' and position('4. Save. **Save and update my directory listing** also updates your Lawfecta listing.' in body) > 0;
  if found then v_changed := true; end if;
  if v_changed then
    update help_articles set version = version + 1, last_checked = current_date, updated_at = now() where slug = 'services-and-prices';
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'services-and-prices' on conflict do nothing;
  end if;
  v_changed := false;
  update help_articles set body = replace(body, 'check your name. If you filled in your Lawfecta listing, DELA has already put your name, company, place and About text here, so you do not type them again. Or use', 'check your name. Details you already gave Lawfecta (your name, company, place and About text) are here already, so you do not type them again. Or use') where slug = 'get-started-freelancer' and position('check your name. If you filled in your Lawfecta listing, DELA has already put your name, company, place and About text here, so you do not type them again. Or use' in body) > 0;
  if found then v_changed := true; end if;
  update help_articles set body = replace(body, '2. A photo on your listing shows here by itself. With no photo yet,', '2. Your profile photo shows here by itself. With no photo yet,') where slug = 'get-started-freelancer' and position('2. A photo on your listing shows here by itself. With no photo yet,' in body) > 0;
  if found then v_changed := true; end if;
  update help_articles set body = replace(body, '- A photo you upload in DELA, a ready-made picture you choose, or the default picture after **Use the default picture**, stays. A new photo on your listing only replaces an earlier listing photo.', '- A photo you upload here, a ready-made picture you choose, or the default picture after **Use the default picture**, stays.
- Each screen you finish is saved to your profile, so nothing is lost if you stop and come back.') where slug = 'get-started-freelancer' and position('- A photo you upload in DELA, a ready-made picture you choose, or the default picture after **Use the default picture**, stays. A new photo on your listing only replaces an earlier listing photo.' in body) > 0;
  if found then v_changed := true; end if;
  if v_changed then
    update help_articles set version = version + 1, last_checked = current_date, updated_at = now() where slug = 'get-started-freelancer';
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'get-started-freelancer' on conflict do nothing;
  end if;
end $help115$;
