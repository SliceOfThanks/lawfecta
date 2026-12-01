-- QA review 2026-11-30, finding S1 (docs/reviews/qa-review-2026-11-30.md): a gig kept "Ready to go live when your
-- license is verified" (or "when your agency's checks are done") waited forever when the check did not pass, and the
-- gig page and the Projects list kept saying it goes live by itself.
--   - The wait is kept. dela_gig_go_live_blocked(gig) says which check now needs the member first: 'license' (the
--     attorney's latest license is "Not verified" or "More needed"), 'business' (the Team asked the agency for a change
--     of its business details, and nothing new was saved since), 'linkedin' (the agency owner's latest LinkedIn check
--     is "Not verified" or "More needed"), or '' (still with the Team, or done).
--   - dela_gig_go_live_get adds it as 'blocked', so the gig page changes its banner; dela_gig_waiting_blocked_ids gives
--     the waiting gigs that need the member, so the Projects list changes its badge.
--   - One notice when the check is decided that way: "Your gig is waiting for your license" (or "for your agency's
--     checks"), linking to where to fix it (Home's next step for the license or LinkedIn check, the Agency page for the
--     business details). A new check sent by the member clears the state by itself (it is read at the moment).
-- Additive: new functions and triggers; dela_gig_go_live_get is replaced with the same signature and one more key.

create or replace function dela_gig_go_live_blocked(p_gig uuid) returns text language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare w gig_go_live; o organizations; v_st text;
begin
  select * into w from gig_go_live where gig_id = p_gig and state = 'waiting';
  if w.gig_id is null then return ''; end if;
  select o2.* into o from gigs g join organizations o2 on o2.id = g.org_id where g.id = p_gig;
  if o.id is null then return ''; end if;
  if o.kind = 'agency' then
    if (select a.action from audit_log a where a.object_type = 'organization' and a.object_id = o.id::text
          and a.action in ('agency_business_rejected', 'agency_business_saved', 'agency_business_checked') order by a.id desc limit 1) = 'agency_business_rejected'
       and o.business_checked_at is null then return 'business'; end if;
    -- A check sent again (pending) is with the Team again, whatever the order of the rows
    select l.status into v_st from linkedin_checks l where l.person_id = o.owner_person_id and l.status <> 'withdrawn' order by l.created_at desc limit 1;
    if v_st in ('not_verified', 'needs_more') and not exists (select 1 from linkedin_checks l where l.person_id = o.owner_person_id and l.status in ('pending', 'verified')) then return 'linkedin'; end if;
    return '';
  end if;
  select l.status into v_st from licenses l where l.person_id = w.person_id and l.status not in ('withdrawn', 'expired') order by l.created_at desc limit 1;
  if v_st in ('not_verified', 'needs_more') and not exists (select 1 from licenses l where l.person_id = w.person_id and l.status in ('pending', 'verified')) then return 'license'; end if;
  return '';
end $$;
revoke all on function dela_gig_go_live_blocked(uuid) from public, anon, authenticated;

create or replace function dela_gig_go_live_get(p_person uuid, p_gig uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when not dela_gig_manager(p_person, p_gig) then null else
    (select jsonb_build_object('state', w.state, 'asked_at', w.asked_at, 'live_at', w.live_at, 'last_reason', w.last_reason,
       'blocked', case when w.state = 'waiting' then dela_gig_go_live_blocked(w.gig_id) else '' end) from gig_go_live w where w.gig_id = p_gig) end
$$;
revoke all on function dela_gig_go_live_get(uuid, uuid) from public, anon, authenticated;

create or replace function dela_gig_waiting_blocked_ids(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(w.gig_id), '[]') from gig_go_live w join gigs g on g.id = w.gig_id
  where w.state = 'waiting' and g.status = 'draft' and dela_gig_manager(p_person, w.gig_id) and dela_gig_go_live_blocked(w.gig_id) <> ''
$$;
revoke all on function dela_gig_waiting_blocked_ids(uuid) from public, anon, authenticated;

-- One notice for the member whose waiting gig now needs them. p_kind: license, linkedin or business; p_key makes it
-- one notice per decision. A failure here never stops the decision itself.
create or replace function dela_gig_wait_needs_member(p_person uuid, p_kind text, p_key text) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_ag boolean := p_kind in ('linkedin', 'business'); v_title text; v_n int;
begin
  select min(g.title), count(*) into v_title, v_n from gig_go_live w join gigs g on g.id = w.gig_id join organizations o on o.id = g.org_id
  where w.state = 'waiting' and g.status = 'draft' and (o.kind = 'agency') = v_ag
    and case when v_ag then o.owner_person_id = p_person else w.person_id = p_person end;
  if coalesce(v_n, 0) = 0 then return; end if;
  perform dela_notify(jsonb_build_object('person_id', p_person, 'side', case when v_ag then 'freelancer' else 'attorney' end, 'kind', 'gig_live', 'email', true,
    'title', case when v_ag then 'Your gig is waiting for your agency''s checks' else 'Your gig is waiting for your license' end,
    'body', '"' || v_title || '"' || case when v_n > 1 then ' and ' || (v_n - 1) || case when v_n = 2 then ' other gig are' else ' other gigs are' end else ' is' end
      || ' ready, but ' || case p_kind when 'license' then 'the Lawfecta Team could not verify your bar license yet'
        when 'linkedin' then 'the Lawfecta Team could not pass your own LinkedIn check yet'
        else 'the Lawfecta Team asked for a change to your agency''s business details' end
      || '. ' || case when v_n > 1 then 'They go' else 'It goes' end || ' live by itself once that is fixed and the check passes. Open the link to see what the Team needs.',
    'link', case p_kind when 'license' then '/dela?tab=home&next=license&side=attorney' when 'linkedin' then '/dela?tab=home&next=linkedin&side=freelancer' else '/dela?tab=agency' end,
    'dedupe_key', 'golive-needs:' || p_kind || ':' || p_key));
exception when others then
  raise warning 'gig wait notice for % failed: %', p_person, sqlerrm;
end $$;
revoke all on function dela_gig_wait_needs_member(uuid, text, text) from public, anon, authenticated;

create or replace function dela_gig_wait_on_license_decided() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.status in ('not_verified', 'needs_more') and new.status is distinct from old.status then perform dela_gig_wait_needs_member(new.person_id, 'license', new.id::text || ':' || new.status); end if;
  return null;
end $$;
revoke all on function dela_gig_wait_on_license_decided() from public, anon, authenticated;
drop trigger if exists licenses_gig_wait_needs_member on licenses;
create trigger licenses_gig_wait_needs_member after update of status on licenses for each row execute function dela_gig_wait_on_license_decided();

create or replace function dela_gig_wait_on_linkedin_decided() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.status in ('not_verified', 'needs_more') and new.status is distinct from old.status then perform dela_gig_wait_needs_member(new.person_id, 'linkedin', new.id::text || ':' || new.status); end if;
  return null;
end $$;
revoke all on function dela_gig_wait_on_linkedin_decided() from public, anon, authenticated;
drop trigger if exists linkedin_checks_gig_wait_needs_member on linkedin_checks;
create trigger linkedin_checks_gig_wait_needs_member after update of status on linkedin_checks for each row execute function dela_gig_wait_on_linkedin_decided();

-- "Ask for a change" on the Agencies page (dela_admin_agency_check with p_ok false) writes the note and leaves the
-- business check empty
create or replace function dela_gig_wait_on_business_decided() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.kind = 'agency' and new.business_checked_at is null and coalesce(new.business_check_note, '') <> '' then
    perform dela_gig_wait_needs_member(new.owner_person_id, 'business', new.id::text || ':' || (select count(*) from audit_log where object_id = new.id::text and action = 'agency_business_rejected'));
  end if;
  return null;
end $$;
revoke all on function dela_gig_wait_on_business_decided() from public, anon, authenticated;
drop trigger if exists organizations_gig_wait_needs_member on organizations;
create trigger organizations_gig_wait_needs_member after update of business_check_note on organizations for each row execute function dela_gig_wait_on_business_decided();
