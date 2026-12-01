-- QA review 2026-11-30, finding S5 (docs/reviews/qa-review-2026-11-30.md): "NAME's LinkedIn check passed. You can
-- choose their proposal now." went out on "verified" without checking that the proposal can be chosen. If the
-- freelancer's availability ran out during the check (or they marked themselves not taking new work), Choose answered
-- freelancer_not_available.
--   - "You can choose ... now" is sent only when dela_freelancer_eligible gives '' for that gig (the rule Choose uses).
--   - When availability is the reason, the attorney reads that the freelancer must confirm they are available first,
--     and the freelancer (or the agency owner, for an agency proposal) gets a notice linking to "I am available for
--     new work" on Home. Any other reason: the proposal "cannot be chosen yet".
--   - Agency proposals as fixed in 0196_agency_checking_fixes (first numbered 0195): the same rule once every person the proposal names has passed.
-- Additive: dela_proposal_check_done (the trigger function of 0183 and 0196_agency_checking_fixes) is replaced with the same signature.

create or replace function dela_proposal_check_done() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record; v_left text; v_elig text; v_avail boolean; v_ok text; v_body text;
begin
  if new.status not in ('verified', 'not_verified') or old.status is not distinct from new.status then return null; end if;
  for r in select pr.id, pr.agency_org, pr.freelancer_id, g.id gig_id, g.title, g.created_by, coalesce(o.kind, '') org_kind,
      coalesce(nullif(btrim(mp.body->>'first_name'), ''), case when pr.agency_org is not null then 'A person on the agency''s team' else 'The freelancer' end) fname
    from proposals pr join gigs g on g.id = pr.gig_id left join organizations o on o.id = g.org_id
      left join member_profiles mp on mp.person_id = new.person_id and mp.side = 'freelancer'
    where pr.sent_while_checking and pr.status = 'sent'
      and (pr.freelancer_id = new.person_id or (pr.agency_org is not null and exists (select 1 from proposal_team t where t.proposal_id = pr.id and t.person_id = new.person_id))) loop
    v_left := case when r.agency_org is null then null else dela_proposal_check_for(r.id) end;
    -- Can the client choose it now? The same rule as Choose (dela_proposal_select): dela_freelancer_eligible
    v_elig := dela_freelancer_eligible(r.freelancer_id, r.gig_id);
    v_avail := v_elig = 'not_match_ready' and dela_profile_state(r.freelancer_id, 'freelancer')->>'readiness' in ('availability_stale', 'unavailable');
    v_ok := case when v_elig = '' then 'yes' when v_avail then 'availability' else 'no' end;
    if r.agency_org is null then
      v_body := case when new.status <> 'verified' then 'Their proposal for "' || r.title || '" cannot be chosen unless a new check passes.'
        when v_ok = 'yes' then 'You can choose their proposal for "' || r.title || '" now.'
        when v_ok = 'availability' then 'They must confirm they are available for new work before you can choose their proposal for "' || r.title || '". DELA asked them to.'
        else 'Their proposal for "' || r.title || '" cannot be chosen yet.' end;
      perform dela_notify(jsonb_build_object('person_id', r.created_by, 'side', case when r.org_kind = 'agency' then 'freelancer' else 'attorney' end, 'kind', 'gig_proposal',
        'title', case when new.status = 'verified' then r.fname || '''s LinkedIn check passed' else r.fname || '''s LinkedIn check did not pass' end,
        'body', v_body, 'link', '/dela?tab=projects&gig=' || r.gig_id::text, 'dedupe_key', 'propchk:' || r.id::text || ':' || new.status));
    else
      v_body := case when new.status <> 'verified' or v_left = 'not_passed' then 'The agency''s proposal for "' || r.title || '" cannot be chosen unless a new check passes.'
        when v_left = 'in_progress' then 'The agency''s proposal for "' || r.title || '" still waits for another LinkedIn check. DELA tells you when it is done.'
        when v_ok = 'yes' then 'You can choose the agency''s proposal for "' || r.title || '" now.'
        when v_ok = 'availability' then 'The agency''s owner must confirm they are available for new work before you can choose the agency''s proposal for "' || r.title || '". DELA asked them to.'
        else 'The agency''s proposal for "' || r.title || '" cannot be chosen yet.' end;
      perform dela_notify(jsonb_build_object('person_id', r.created_by, 'side', case when r.org_kind = 'agency' then 'freelancer' else 'attorney' end, 'kind', 'gig_proposal',
        'title', case when new.status = 'verified' then r.fname || '''s LinkedIn check passed' else r.fname || '''s LinkedIn check did not pass' end,
        'body', v_body, 'link', '/dela?tab=projects&gig=' || r.gig_id::text, 'dedupe_key', 'propchk:' || r.id::text || ':' || new.person_id::text || ':' || new.status));
    end if;
    -- The freelancer (or the agency's owner) is told what the client waits for
    if new.status = 'verified' and v_ok = 'availability' and (r.agency_org is null or coalesce(v_left, '') = '') then
      perform dela_notify(jsonb_build_object('person_id', r.freelancer_id, 'side', 'freelancer', 'kind', 'gig_proposal', 'email', true,
        'title', 'Confirm that you are available for new work',
        'body', case when r.agency_org is null then 'Your LinkedIn check passed. ' else 'The LinkedIn checks on your agency''s proposal passed. ' end
          || 'The attorney can choose ' || case when r.agency_org is null then 'your' else 'your agency''s' end || ' proposal for "' || r.title || '" once you confirm that you are available for new work.',
        'link', '/dela?tab=home&next=availability&side=freelancer', 'dedupe_key', 'propavail:' || r.id::text));
    end if;
  end loop;
  return null;
end $$;
revoke all on function dela_proposal_check_done() from public, anon, authenticated;
