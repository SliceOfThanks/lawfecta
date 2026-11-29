-- Step 96d: nudges that finish the rest, and faster approval (docs/briefs/step-96d-nudges.md; plan
-- docs/briefs/step-96-fast-onboarding.md, "What the member sees if they stop part way", What to build 5 and 6, decision 1).
--   1. One next thing per member and side (dela_next_thing): Home's "Complete your profile" card shows only that, with
--      what it gains and one button, and the day 2 and day 7 reminder emails name it and link straight to it.
--   2. Freelancers may send proposals while their LinkedIn check is with the Lawfecta Team; the attorney sees
--      "LinkedIn check in progress" and chooses the proposal once the check has passed (decision 1).
--   3. The expected time of a check is read from the setting verify.target_business_days wherever it is shown.
-- Reach: two new switches, created off. At "staff" each reaches the Lawfecta Team and the listed test accounts (step 95),
-- like guided_onboarding. Everyone else keeps Home, the reminder emails and the proposal rules exactly as they were.
-- Additive: two switches, one column, new functions; dela_guide_daily, dela_proposal_send, dela_proposal_send_as,
-- dela_proposal_select, dela_gig_proposals and dela_proposal_notify keep their signatures and their old behaviour
-- outside the reach. No new setting.

insert into feature_switches (key, label, gate) values
  ('onboarding_nudges', 'Home shows the one next thing, and the day 2 and day 7 reminder emails name it and open it (step 96d)', 'Stacey looks at the Home card and the email first'),
  ('proposals_while_checking', 'Freelancers send proposals while their LinkedIn check is with the Lawfecta Team; the attorney sees "check in progress" (step 96d, decision 1)', 'Stacey decides (onboarding plan, decision 1)')
on conflict (key) do nothing;

-- Who each one reaches. At "staff" the listed test accounts are reached too, so a test can be run by an account that is
-- not on the Team (docs/briefs/step-95-test-members.md).
create or replace function dela_nudges_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('onboarding_nudges', p_person)
    or ((select state from feature_switches where key = 'onboarding_nudges') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_nudges_on(uuid) from public, anon, authenticated;

create or replace function dela_checking_send_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('proposals_while_checking', p_person)
    or ((select state from feature_switches where key = 'proposals_while_checking') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_checking_send_on(uuid) from public, anon, authenticated;

-- ---------- 1. The one next thing ----------
-- A profile detail's name and what it gains, in a few words
create or replace function dela_nudge_field(p_key text, p_side text) returns jsonb language sql immutable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('title', case p_key
      when 'first_name' then 'Add your first name' when 'last_name' then 'Add your last name' when 'firm_name' then 'Add your firm''s name'
      when 'practice_areas' then 'Add your practice areas' when 'jurisdictions' then 'Add where you are licensed or practice'
      when 'city' then 'Add your city' when 'state' then 'Add your state' when 'headline' then 'Add a headline' when 'summary' then 'Add a short summary'
      when 'services' then 'Add one service with its price' when 'experience' then 'Add your experience'
      when 'software' then 'Add the tech tools you use' when 'timezone' then 'Choose your time zone' when 'capacity' then 'Say how many hours a week you can take on'
      when 'linkedin' then 'Add your LinkedIn profile address' when 'acknowledged' then 'Accept the marketplace and confidentiality agreement'
      when 'phone' then 'Add a phone number' when 'website' then 'Add your website' when 'education' then 'Add your education'
      else 'Add one more profile detail' end,
    'gain', case p_key
      when 'first_name' then 'Attorneys see who they would work with.' when 'last_name' then 'Attorneys see who they would work with.'
      when 'firm_name' then 'Freelancers see who they would work for.'
      when 'practice_areas' then case when p_side = 'attorney' then 'Freelancers and DELA''s documents use them.' else 'DELA matches you to gigs by practice area.' end
      when 'jurisdictions' then 'Freelancers and DELA''s documents use them.'
      when 'city' then 'Freelancers see where your firm is.' when 'state' then 'Freelancers see where your firm is.'
      when 'headline' then 'Attorneys read it first in search.' when 'summary' then 'Attorneys read it before they invite you.'
      when 'services' then 'Attorneys compare people by what they do and what it costs.' when 'experience' then 'Attorneys check it before they hire.'
      when 'software' then 'Gigs ask for the tools you know.' when 'timezone' then 'DELA matches you to work in hours that suit you.'
      when 'capacity' then 'DELA matches you to work that fits your week.'
      when 'linkedin' then 'The Lawfecta Team checks it once, so attorneys can trust your profile.'
      when 'acknowledged' then 'Needed before attorneys can invite you.'
      else 'Needed before your profile is complete.' end)
$$;

-- The one thing that would help this member most on this side now, or null when nothing is left (or the switch does
-- not reach them). Home shows it and the reminder emails name it, so both always say the same thing.
-- kind: start (the guided path), field (a profile detail), linkedin (send the check), license, availability,
-- skipped (a screen skipped on the path), agency (the agency's profile), waiting (a check with the Team), photo.
-- email: whether a reminder email may name it (never a wait, never the optional photo).
create or replace function dela_next_thing(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare sp side_profiles; s jsonb; st jsonb; v_path text := p_side; v_names text[]; v_whys text[]; v_n int; v_steps int; v_miss text[]; k text; f jsonb;
  v_days int := dela_int_setting('verify.target_business_days', 2); v_li linkedin_checks; mp member_profiles; v_org uuid; v_sk int; v_wait text;
  v_out jsonb;
begin
  if p_side not in ('attorney', 'freelancer') or not dela_nudges_on(p_person) or not dela_switch_on('profiles', p_person) then return null; end if;
  select * into sp from side_profiles where person_id = p_person and side = p_side;
  if sp.id is null then return null; end if;
  s := dela_profile_state(p_person, p_side);
  if not coalesce((s->>'ok')::boolean, false) or s->>'readiness' = 'restricted' then return null; end if;
  if p_side = 'freelancer' then v_org := dela_start_agency_org(p_person); if v_org is not null then v_path := 'agency'; end if; end if;
  st := dela_start_get(p_person, v_path);
  v_names := case v_path
    when 'attorney' then array['Tell DELA about your firm', 'Your practice', 'What does your firm run on?', 'What would you like off your desk?', 'Your first document is ready']
    when 'agency' then array['Tell DELA about your agency', 'What your agency does', 'Your agency''s services', 'You, the owner', 'Your team', 'Your agency is set up']
    else array['Tell DELA about your work', 'What you do', 'Your services and prices', 'When you can work', 'Get verified, and you are ready'] end;
  v_whys := case v_path
    when 'attorney' then array['', 'Freelancers and DELA''s documents use your practice areas and states.', 'With your tools, DELA names them in the steps it writes.', 'One task, and DELA writes the document for it.', '']
    when 'agency' then array['', 'Attorneys read it first on your agency''s proposals.', 'Attorneys compare agencies by what the team does and what it costs.', 'Your own short profile, so nothing is typed twice.', 'Invite the people who work with you.', '']
    else array['', '', '', '', ''] end;
  v_steps := coalesce((st->>'steps')::int, 5);

  -- 1. The guided path, while it is not finished and not put away
  if coalesce((st->>'on')::boolean, false) and not coalesce((st->>'done')::boolean, false) and not coalesce((st->>'dismissed')::boolean, false)
     and (v_path <> 'freelancer' or coalesce((st->>'started')::boolean, false) or s->>'readiness' = 'incomplete') then
    v_n := least(greatest(coalesce((st->>'step')::int, 1), 1), v_steps);
    v_out := jsonb_build_object('key', 'start', 'kind', 'start', 'step', v_n, 'steps', v_steps, 'email', true,
      'title', case when coalesce((st->>'started')::boolean, false) then 'Finish Get started: step ' || v_n || ' of ' || v_steps || ', "' || v_names[v_n] || '"'
        when v_path = 'attorney' then 'Let DELA set up your firm' when v_path = 'agency' then 'Let DELA set up your agency' else 'Let DELA fill in your profile' end,
      'gain', case when coalesce((st->>'started')::boolean, false) and v_n > 1 then 'DELA has filled in the next screens. You check them and continue.'
        when v_path = 'attorney' then 'Two or three sentences, and DELA sets up your firm and writes your first document.'
        when v_path = 'agency' then 'A few lines, and DELA writes your agency''s profile and your own.'
        else 'A few lines from you, and DELA writes your profile.' end,
      'button', case when coalesce((st->>'started')::boolean, false) then 'Continue: step ' || v_n || ' of ' || v_steps
        when v_path = 'attorney' then 'Let DELA set up my firm' when v_path = 'agency' then 'Let DELA set up my agency' else 'Let DELA fill in my profile' end);
  end if;

  -- 2. A profile detail that is still missing (the first one, in the order of the required list)
  if v_out is null and s->>'readiness' = 'incomplete' then
    v_miss := array(select jsonb_array_elements_text(coalesce(s->'missing', '[]')));
    if v_miss = array['everything'] then v_miss := array(select jsonb_array_elements_text(coalesce(dela_setting('profile.required.' || p_side), '[]'))); end if;
    if cardinality(v_miss) > 0 then
      k := v_miss[1];
      f := dela_nudge_field(k, p_side);
      v_out := jsonb_build_object('key', 'field-' || k, 'kind', 'field', 'field', k, 'left', cardinality(v_miss), 'email', true,
        'title', f->>'title', 'gain', f->>'gain', 'button', 'Add it now');
    end if;
  end if;

  -- 3. The check: send it (or send it again). A check with the Team is a wait, shown at the end.
  if v_out is null and p_side = 'freelancer' and s->>'verification' in ('not_started', 'rejected') then
    select * into mp from member_profiles where person_id = p_person and side = 'freelancer';
    select * into v_li from linkedin_checks where person_id = p_person and status <> 'withdrawn' order by created_at desc limit 1;
    v_out := jsonb_build_object('key', 'linkedin', 'kind', 'linkedin', 'email', true, 'url', coalesce(mp.body->>'linkedin', ''),
      'title', case when s->>'verification' = 'rejected' then 'Send your LinkedIn check again' else 'Send your LinkedIn profile for the check' end,
      'gain', 'Attorneys can find and invite you once it passes. The Lawfecta Team usually answers within ' || v_days || ' business ' || case when v_days = 1 then 'day.' else 'days.' end,
      'reason', case when s->>'verification' = 'rejected' then coalesce(v_li.reason, '') else '' end, 'button', 'Send for the check');
  end if;
  if v_out is null and p_side = 'freelancer' and s->>'verification' = 'pending'
     and exists (select 1 from linkedin_checks l where l.person_id = p_person and l.status = 'needs_more' and l.created_at = (select max(created_at) from linkedin_checks where person_id = p_person and status <> 'withdrawn')) then
    select * into v_li from linkedin_checks where person_id = p_person and status = 'needs_more' order by created_at desc limit 1;
    v_out := jsonb_build_object('key', 'linkedin', 'kind', 'linkedin', 'email', true, 'url', v_li.url, 'title', 'Your LinkedIn check needs one more thing',
      'gain', 'The Lawfecta Team asked for something before it can pass your check.', 'reason', coalesce(v_li.reason, ''), 'button', 'Send for the check');
  end if;
  if v_out is null and p_side = 'attorney' and s->>'verification' in ('not_started', 'rejected', 'expired') then
    v_out := jsonb_build_object('key', 'license', 'kind', 'license', 'email', true,
      'title', case when s->>'verification' = 'rejected' then 'Send your bar license again' when s->>'verification' = 'expired' then 'Check your bar license again' else 'Verify your bar license' end,
      'gain', 'Freelancers only see gigs from verified attorneys. The Lawfecta Team usually answers within ' || v_days || ' business ' || case when v_days = 1 then 'day.' else 'days.' end,
      'button', 'Add my license');
  end if;
  if v_out is null and p_side = 'attorney' and s->>'verification' = 'pending' and exists (select 1 from licenses l where l.person_id = p_person and l.status = 'needs_more') then
    v_out := jsonb_build_object('key', 'license', 'kind', 'license', 'email', true, 'title', 'Your license check needs one more thing',
      'gain', 'The Lawfecta Team asked for something before it can pass your license.', 'section', 'sec-verify', 'button', 'Open the check');
  end if;

  -- 4. Availability (freelancers): confirmed every few days, and not "Not taking new work"
  if v_out is null and p_side = 'freelancer' and coalesce(s->>'availability', 'available') <> 'unavailable'
     and (s->>'availability_due_at' is null or (s->>'availability_due_at')::timestamptz < now()) then
    v_out := jsonb_build_object('key', 'availability', 'kind', 'availability', 'email', true,
      'title', case when s->>'availability_confirmed_at' is null then 'Confirm that you are available for new work' else 'Your availability is out of date' end,
      'gain', 'Attorneys invite people who are available. You confirm it every ' || coalesce(s->>'availability_days', '14') || ' days.', 'button', 'I am available for new work');
  end if;

  -- 5. A screen skipped on the attorney's or the agency's path
  if v_out is null and v_path in ('attorney', 'agency') and coalesce((st->>'on')::boolean, false) and coalesce((st->>'done')::boolean, false) then
    select min((x #>> '{}')::int) into v_sk from jsonb_array_elements(coalesce(st->'skipped', '[]')) x
      where (x #>> '{}') ~ '^[0-9]$' and (x #>> '{}')::int between 2 and case when v_path = 'agency' then 5 else 4 end;
    if v_sk is not null then
      v_out := jsonb_build_object('key', 'skipped-' || v_sk, 'kind', 'skipped', 'step', v_sk, 'email', true, 'title', 'Open "' || v_names[v_sk] || '"',
        'gain', 'You skipped it in Get started. ' || v_whys[v_sk], 'button', 'Open "' || v_names[v_sk] || '"');
    end if;
  end if;

  -- 6. The agency's own profile, for its owner
  if v_out is null and v_org is not null and coalesce((select cardinality(ap.missing) from agency_profiles ap where ap.org_id = v_org), 1) > 0 then
    v_out := jsonb_build_object('key', 'agency', 'kind', 'agency', 'email', true, 'title', 'Finish your agency''s profile',
      'gain', 'Attorneys read it on every proposal your agency sends.', 'button', 'Open the Agency page');
  end if;

  -- 7. A check with the Lawfecta Team: nothing to do, and how long it usually takes
  if v_out is null and s->>'verification' = 'pending' then
    v_wait := 'It usually takes up to ' || v_days || ' business ' || case when v_days = 1 then 'day' else 'days' end || '. You get a notice when it is done.';
    v_out := jsonb_build_object('key', 'waiting', 'kind', 'waiting', 'email', false, 'days', v_days,
      'title', case when p_side = 'attorney' then 'Your bar license is with the Lawfecta Team' else 'Your LinkedIn check is with the Lawfecta Team' end,
      'gain', v_wait || case when p_side = 'freelancer' and dela_checking_send_on(p_person) and dela_switch_on('flex_gigs', p_person) then ' You can send proposals now.' else '' end,
      'button', case when p_side = 'freelancer' and dela_switch_on('flex_gigs', p_person) then 'See open gigs' end);
  end if;

  -- 8. Optional, after everything needed: a photo (freelancers)
  if v_out is null and p_side = 'freelancer' and s->>'readiness' = 'match_ready' then
    select * into mp from member_profiles where person_id = p_person and side = 'freelancer';
    if coalesce(mp.body->>'photo_file', '') = '' and coalesce(mp.body->>'photo_url', '') = '' and coalesce(mp.body->>'avatar', '') = '' then
      v_out := jsonb_build_object('key', 'photo', 'kind', 'photo', 'email', false, 'title', 'Add a photo',
        'gain', 'Attorneys see who they would work with on every proposal.', 'section', 'pf-sec-basics', 'button', 'Add a photo');
    end if;
  end if;

  if v_out is null then return null; end if;
  return v_out || jsonb_build_object('ok', true, 'side', p_side, 'path', v_path, 'days', v_days,
    'link', '/dela?tab=home&next=' || (v_out->>'key') || '&side=' || p_side);
end $$;
revoke all on function dela_nudge_field(text, text) from public, anon, authenticated;
revoke all on function dela_next_thing(uuid, text) from public, anon, authenticated;

-- The day 2 and day 7 reminder (onboarding.reminder_days). Within the reach it names the one next thing and links
-- straight to it; nothing actionable left means no email. The dedupe key is the same as before, so a member never gets
-- more than one reminder for each of those days, whichever version sent it. Outside the reach it is unchanged.
create or replace function dela_guide_daily() returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record; d int; st jsonb; v_n int := 0; nx jsonb; v_both boolean;
begin
  for d in select (x #>> '{}')::int from jsonb_array_elements(coalesce(dela_setting('onboarding.reminder_days'), '[]')) x loop
    for r in select sp.person_id, sp.side from side_profiles sp
        where sp.status = 'active' and sp.created_at >= now() - make_interval(days => d + 1) and sp.created_at < now() - make_interval(days => d) loop
      if not coalesce((dela_guide_prefs(r.person_id, r.side)->>'alerts_email')::boolean, true) then continue; end if;
      -- Step 96d: the one next thing
      if dela_nudges_on(r.person_id) then
        nx := dela_next_thing(r.person_id, r.side);
        if nx is null or not coalesce((nx->>'email')::boolean, false) then continue; end if;
        v_both := (select count(*) from side_profiles x where x.person_id = r.person_id and x.status = 'active') > 1;
        perform dela_notify(jsonb_build_object('person_id', r.person_id, 'side', r.side, 'kind', 'guide_reminder', 'email', true,
          'title', 'One thing left' || case when v_both then ' in your ' || r.side || ' workspace' else '' end || ': ' || (nx->>'title'),
          'body', (nx->>'gain') || ' The button opens it in DELA, ready to do.',
          'link', nx->>'link', 'dedupe_key', 'guiderem:' || r.person_id::text || ':' || r.side || ':' || d));
        v_n := v_n + 1;
        continue;
      end if;
      if not dela_switch_on('onboarding_widget', r.person_id) then continue; end if;
      st := dela_guide_state(r.person_id, r.side);
      if not coalesce((st->>'on')::boolean, false) or st->>'step' not in ('firm', 'agency_profile', 'pick_task', 'approve_playbook', 'delegate', 'continue_delegation', 'post_gig', 'verify', 'profile', 'verify_linkedin', 'availability') then continue; end if;
      perform dela_notify(jsonb_build_object('person_id', r.person_id, 'side', r.side, 'kind', 'guide_reminder', 'email', true,
        'title', case when r.side = 'attorney' then 'Your first gig is a few minutes away' else 'A few minutes to get you into matches' end,
        'body', case when r.side = 'attorney' then 'Your Home page in DELA picks up where you left off: a playbook for one task, then a gig a freelancer can take on.'
          else 'Your Home page in DELA shows what is missing from your profile so attorneys can find and invite you.' end,
        'link', '/dela?tab=home', 'dedupe_key', 'guiderem:' || r.person_id::text || ':' || r.side || ':' || d));
      v_n := v_n + 1;
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'sent', v_n);
end $$;

-- ---------- 2. Proposals while the LinkedIn check is with the Team (decision 1) ----------
alter table proposals add column if not exists sent_while_checking boolean not null default false;

-- The freelancer's newest LinkedIn check is waiting for the Team (not "needs more", not decided)
create or replace function dela_li_checking(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select l.status = 'pending' from linkedin_checks l where l.person_id = p_person and l.status <> 'withdrawn' order by l.created_at desc limit 1), false)
$$;
revoke all on function dela_li_checking(uuid) from public, anon, authenticated;

-- A freelancer whose only missing piece is the LinkedIn check the Team has not answered yet (profile complete,
-- availability confirmed and current), within the switch's reach: they see the public open gigs and may send proposals
create or replace function dela_fl_checking_ready(p_person uuid) returns boolean language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare s jsonb;
begin
  if not dela_checking_send_on(p_person) or not dela_li_checking(p_person) then return false; end if;
  s := dela_profile_state(p_person, 'freelancer');
  return coalesce((s->>'ok')::boolean, false) and s->>'readiness' = 'verification_pending'
    and s->>'availability_due_at' is not null and (s->>'availability_due_at')::timestamptz >= now();
end $$;
revoke all on function dela_fl_checking_ready(uuid) from public, anon, authenticated;

-- Who may send a proposal: everyone dela_freelancer_eligible lets through, and a freelancer for whom
-- dela_fl_checking_ready is true. The other rules (a state the freelancer excludes, their own or their agency's gig)
-- apply the same way. Choosing a proposal keeps the strict rule (dela_freelancer_eligible): only after the check.
create or replace function dela_freelancer_eligible_send(p_person uuid, p_gig uuid) returns text language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v text := dela_freelancer_eligible(p_person, p_gig); g gigs; mp member_profiles;
begin
  if v <> 'not_match_ready' or not dela_fl_checking_ready(p_person) then return v; end if;
  select * into g from gigs where id = p_gig;
  select * into mp from member_profiles where person_id = p_person and side = 'freelancer';
  if coalesce(g.public->>'state', '') <> '' and exists (select 1 from jsonb_array_elements_text(coalesce(mp.body->'states_excluded', '[]')) x where upper(x) = upper(g.public->>'state')) then return 'excludes_state'; end if;
  if p_person = g.created_by then return 'own_gig'; end if;
  if exists (select 1 from organizations o where o.id = g.org_id and o.kind = 'agency' and (o.owner_person_id = p_person
      or exists (select 1 from org_members m where m.org_id = o.id and m.person_id = p_person and m.status = 'active'))) then return 'own_gig'; end if;
  return '';
end $$;
revoke all on function dela_freelancer_eligible_send(uuid, uuid) from public, anon, authenticated;

-- dela_gig_access and dela_work: such a freelancer opens a public open gig and sees the open gigs on Work
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_gig_access(uuid,uuid)'::regprocedure) into v_src;
  if position('dela_fl_checking_ready' in v_src) = 0 then
    v_new := replace(v_src, 'sp.readiness_state = ''match_ready'') then ''public''', '(sp.readiness_state = ''match_ready'' or dela_fl_checking_ready(p_person))) then ''public''');
    if v_new = v_src then raise exception 'dela_gig_access: the text to change was not found'; end if;
    execute v_new;
  end if;
  select pg_get_functiondef('dela_work(uuid)'::regprocedure) into v_src;
  if position('dela_fl_checking_ready' in v_src) = 0 then
    v_new := replace(v_src, 'sp.side = ''freelancer'' and sp.readiness_state = ''match_ready'')', 'sp.side = ''freelancer'' and (sp.readiness_state = ''match_ready'' or dela_fl_checking_ready(p_person)))');
    v_new := replace(v_new, 'and dela_freelancer_eligible(p_person, g.id) = ''''', 'and dela_freelancer_eligible_send(p_person, g.id) = ''''');
    v_new := replace(v_new, '''ok'', true, ''on'', dela_switch_on(''flex_gigs'', p_person),', '''ok'', true, ''on'', dela_switch_on(''flex_gigs'', p_person), ''checking'', dela_fl_checking_ready(p_person),');
    if (length(v_new) - length(replace(v_new, 'dela_fl_checking_ready', ''))) / length('dela_fl_checking_ready') <> 2 or position('dela_freelancer_eligible_send' in v_new) = 0 then
      raise exception 'dela_work: the text to change was not found';
    end if;
    execute v_new;
  end if;
end $$;

-- The attorney's word for the freelancer's check on a proposal: in_progress while the Team has it, not_passed when a
-- proposal sent during the check could not pass it, else null
create or replace function dela_proposal_check(p_person uuid, p_sent_while_checking boolean) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select case (dela_profile_state(p_person, 'freelancer')->>'verification')
    when 'pending' then 'in_progress'
    when 'rejected' then case when p_sent_while_checking then 'not_passed' end
    when 'not_started' then case when p_sent_while_checking then 'not_passed' end end
$$;
revoke all on function dela_proposal_check(uuid, boolean) from public, anon, authenticated;

-- dela_proposal_send and dela_proposal_send_as: the eligibility above, and the proposal remembers it went out during the check
do $$
declare f text; v_src text; v_new text;
begin
  foreach f in array array['dela_proposal_send(uuid,uuid,jsonb,boolean)', 'dela_proposal_send_as(uuid,uuid,uuid,jsonb,boolean)'] loop
    select pg_get_functiondef(f::regprocedure) into v_src;
    if position('dela_freelancer_eligible_send' in v_src) > 0 then continue; end if;
    v_new := replace(v_src, 'v_why := dela_freelancer_eligible(p_person, p_gig);', 'v_why := dela_freelancer_eligible_send(p_person, p_gig);');
    v_new := replace(v_new, 'scope_version = g.scope_version, needs_reconfirm = false, sent_at = now(),',
      'scope_version = g.scope_version, needs_reconfirm = false, sent_while_checking = (dela_profile_state(p_person, ''freelancer'')->>''readiness'' = ''verification_pending''), sent_at = now(),');
    v_new := replace(v_new, 'return jsonb_build_object(''ok'', true, ''id'', pr.id, ''status'', pr.status, ''counted'', v_count,',
      'return jsonb_build_object(''ok'', true, ''id'', pr.id, ''status'', pr.status, ''checking'', pr.sent_while_checking, ''counted'', v_count,');
    if v_new = v_src or position('dela_freelancer_eligible_send' in v_new) = 0 or position('sent_while_checking = ' in v_new) = 0 or position('''checking''' in v_new) = 0 then
      raise exception '%: the text to change was not found', f;
    end if;
    execute v_new;
  end loop;
end $$;

-- dela_proposal_select: a proposal whose freelancer's check is still with the Team says so, and waits for it
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_proposal_select(uuid,uuid)'::regprocedure) into v_src;
  if position('check_in_progress' in v_src) > 0 then return; end if;
  v_new := replace(v_src, 'if v_why = ''not_match_ready'' then return jsonb_build_object(''ok'', false, ''reason'', ''freelancer_not_available''); end if;',
    'if v_why = ''not_match_ready'' and dela_profile_state(pr.freelancer_id, ''freelancer'')->>''verification'' = ''pending'' then return jsonb_build_object(''ok'', false, ''reason'', ''check_in_progress''); end if;
  if v_why = ''not_match_ready'' then return jsonb_build_object(''ok'', false, ''reason'', ''freelancer_not_available''); end if;');
  if v_new = v_src then raise exception 'dela_proposal_select: the text to change was not found'; end if;
  execute v_new;
end $$;

-- dela_gig_proposals: each proposal says where the freelancer's check stands (field "check")
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_gig_proposals(uuid,uuid)'::regprocedure) into v_src;
  if position('dela_proposal_check' in v_src) > 0 then return; end if;
  v_new := replace(v_src, '''sent_at'', p.sent_at,', '''sent_at'', p.sent_at, ''check'', dela_proposal_check(p.freelancer_id, p.sent_while_checking),');
  if v_new = v_src then raise exception 'dela_gig_proposals: the text to change was not found'; end if;
  execute v_new;
end $$;

-- The attorney's email about a new proposal says when the freelancer's check is still in progress
create or replace function dela_proposal_notify(p_prop uuid) returns void language plpgsql set search_path = public, extensions, pg_temp as $$
declare pr proposals; g gigs;
begin
  select * into pr from proposals where id = p_prop;
  select * into g from gigs where id = pr.gig_id;
  perform dela_notify(jsonb_build_object('person_id', g.created_by, 'side', 'attorney', 'kind', 'gig_proposal', 'email', true,
    'title', 'New proposal for your gig', 'body', 'A freelancer sent a proposal for "' || g.title || '" (' || dela_gig_money(pr.price_cents) || ').'
      || case when pr.sent_while_checking then ' Their LinkedIn check is in progress: you can read it now and choose it once the check has passed.' else '' end || ' Compare proposals in Projects.',
    'link', '/dela?tab=projects&gig=' || g.id::text, 'dedupe_key', 'gigprop:' || pr.id::text));
end $$;

-- When the check is decided, the attorney of each proposal sent during it is told (a notice; once per proposal and answer)
create or replace function dela_proposal_check_done() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record;
begin
  if new.status not in ('verified', 'not_verified') or old.status is not distinct from new.status then return null; end if;
  for r in select pr.id, g.id gig_id, g.title, g.created_by, coalesce(o.kind, '') org_kind,
      coalesce(nullif(btrim(mp.body->>'first_name'), ''), 'The freelancer') fname
    from proposals pr join gigs g on g.id = pr.gig_id left join organizations o on o.id = g.org_id
      left join member_profiles mp on mp.person_id = pr.freelancer_id and mp.side = 'freelancer'
    where pr.freelancer_id = new.person_id and pr.sent_while_checking and pr.status = 'sent' loop
    perform dela_notify(jsonb_build_object('person_id', r.created_by, 'side', case when r.org_kind = 'agency' then 'freelancer' else 'attorney' end, 'kind', 'gig_proposal',
      'title', case when new.status = 'verified' then r.fname || '''s LinkedIn check passed' else r.fname || '''s LinkedIn check did not pass' end,
      'body', case when new.status = 'verified' then 'You can choose their proposal for "' || r.title || '" now.'
        else 'Their proposal for "' || r.title || '" cannot be chosen unless a new check passes.' end,
      'link', '/dela?tab=projects&gig=' || r.gig_id::text, 'dedupe_key', 'propchk:' || r.id::text || ':' || new.status));
  end loop;
  return null;
end $$;
revoke all on function dela_proposal_check_done() from public, anon, authenticated;
drop trigger if exists linkedin_checks_proposal_check on linkedin_checks;
create trigger linkedin_checks_proposal_check after update of status on linkedin_checks for each row execute function dela_proposal_check_done();
