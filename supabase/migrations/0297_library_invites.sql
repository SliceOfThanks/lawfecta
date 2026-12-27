-- Step 109e: four Library fixes (docs/briefs/step-109e-library-fixes.md, Stacey 2026-12-11, acceleration mode).
-- 1. "What am I missing?" suggests at most playbooks.suggest_missing_max documents (5). Read by the api (pbMissing).
-- 2. "Start a draft" on each suggestion opens DELA's drafting screen in the browser. Nothing here.
-- 3. A Library administrator invites someone by email address or by a link, in place of the "BD member ID" box.
--    Table library_invites (one row per invitation; only a hash of the link's token is kept). The link works once, for
--    library.invite_days days, for the first logged-in member who accepts it (not locked to the typed address: Stacey's
--    choice, recorded in the brief). Waiting invitations hold a seat (editors, administrators) or a guest place
--    (commenters, viewers), so the Library never ends up with more people than its plan allows. At most
--    library.invites_waiting_max invitations wait at once in one Library.
-- 4. One section open at a time at the bottom of the Library. Browser only.
-- Additive and safe to run twice. The older team functions (dela_pb_team, dela_pb_team_set) stay as they are: older
-- browser code still calls them. The api answers the new routes only with the switch library_areas on for the
-- administrator; opening and answering an invitation works for the invited person whatever their own switches are.
-- Going back: nothing to undo. Waiting invitations stay in the table and simply expire.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('playbooks.suggest_missing_max', '5', 'Suggestions in one "What am I missing?" answer', 'Library', 'suggestions', 'C', 'Stacey 2026-12-11',
   'DELA is asked for this many and the list is cut to it. Kept between 1 and 8.'),
  ('library.invite_days', '14', 'Days a Library invitation link works', 'Library', 'days', 'C', 'Stacey 2026-12-11',
   'After this the invitation shows as expired and the administrator sends a new one. The link works once.'),
  ('library.invites_waiting_max', '10', 'Most Library invitations waiting at once in one Library', 'Library', 'invitations', 'C', 'Stacey 2026-12-11',
   'An administrator cancels one before sending another. Waiting invitations also hold a seat or a guest place.')
on conflict (key) do nothing;

-- ---------- Table ----------

create table if not exists library_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  email text not null,
  role text not null check (role in ('administrator', 'editor', 'commenter', 'viewer')),
  guest boolean not null default false,
  token_hash text not null unique,
  invited_by uuid not null references people(id),
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'canceled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  decided_at timestamptz,
  accepted_person uuid references people(id),
  notification_id uuid
);
create index if not exists library_invites_org on library_invites (org_id, status);
alter table library_invites enable row level security;
revoke all on library_invites from anon, authenticated;
revoke all on library_invites from public;
grant all on library_invites to service_role;

-- ---------- Helpers ----------

create or replace function dela_lib_role_words(p_role text) returns text language sql immutable as $$
  select case p_role when 'administrator' then 'an administrator' when 'editor' then 'an editor' when 'commenter' then 'a commenter' else 'a viewer' end
$$;

create or replace function dela_lib_firm_name(p_org uuid) returns text language sql stable as $$
  select coalesce(nullif(btrim(o.name), ''), nullif(dela_person_name(o.owner_person_id, 'attorney'), ''), 'A law firm') from organizations o where o.id = p_org
$$;

create or replace function dela_lib_who(p_person uuid) returns text language sql stable as $$
  select coalesce(nullif(btrim(display_name), ''), 'A Lawfecta member') from people where id = p_person
$$;

-- Invitations past their date become expired (called before every count and read)
create or replace function dela_lib_invites_expire(p_org uuid) returns void language sql as $$
  update library_invites set status = 'expired' where org_id = p_org and status = 'sent' and expires_at <= now()
$$;

-- Is there room for one more person in this role? Counts the people on the team and the invitations waiting.
-- p_person: a person to leave out of the count (the one being added); p_invite: an invitation to leave out.
create or replace function dela_lib_room(p_org uuid, p_guest boolean, p_person uuid, p_invite uuid) returns jsonb language plpgsql stable as $$
declare o organizations; v_seats int; v_used int; v_guests int; v_wait_seat int; v_wait_guest int; v_guest_max int := dela_int_setting('playbooks.guests', 3);
begin
  select * into o from organizations where id = p_org;
  select pf.quota_limit into v_seats from plan_features pf where pf.feature_key = 'att.team_seats' and pf.plan_version_id = dela_effective_version(o.owner_person_id, 'attorney');
  -- The owner uses one seat
  select 1 + count(*) filter (where not guest), count(*) filter (where guest) into v_used, v_guests
  from library_roles where org_id = p_org and removed_at is null and person_id is distinct from p_person;
  select count(*) filter (where not guest), count(*) filter (where guest) into v_wait_seat, v_wait_guest
  from library_invites where org_id = p_org and status = 'sent' and expires_at > now() and id is distinct from p_invite;
  if not p_guest and v_seats is not null and v_used + v_wait_seat >= v_seats then return jsonb_build_object('ok', false, 'reason', 'no_seat', 'seats', v_seats); end if;
  if p_guest and v_guests + v_wait_guest >= v_guest_max then return jsonb_build_object('ok', false, 'reason', 'no_guest_place', 'guests', v_guest_max); end if;
  return jsonb_build_object('ok', true);
end $$;

-- The invitation email (sent to the address the administrator typed). Nothing sensitive: names, the role and the link.
create or replace function dela_lib_invite_mail(p_invite uuid, p_token text) returns uuid language plpgsql as $$
declare i library_invites; v_n uuid; v_firm text; v_me text;
begin
  select * into i from library_invites where id = p_invite;
  v_firm := dela_lib_firm_name(i.org_id);
  v_me := dela_lib_who(i.invited_by);
  insert into notifications (person_id, side, kind, channel, essential, title, body, link, dedupe_key, to_email)
  values (i.invited_by, 'attorney', 'playbook', 'email', true, left(v_firm || ' invited you to its Library on Lawfecta', 200),
    'Hello. ' || v_me || ' invited you to the Library of ' || v_firm || ' on Lawfecta, as ' || dela_lib_role_words(i.role) || '. '
      || 'The Library is where the firm keeps its playbooks and processes. '
      || 'To accept, log in to Lawfecta, or create a free account first. Then open the link in this email and click "Accept". '
      || 'The link works once and for ' || dela_int_setting('library.invite_days', 14) || ' days. '
      || 'If you do not know ' || v_firm || ', you can ignore this email.',
    '/dela?tab=library&lib_invite=' || p_token, 'libinv:' || i.id::text || ':' || left(i.token_hash, 16), i.email)
  on conflict (dedupe_key) do nothing
  returning id into v_n;
  if v_n is not null then
    update library_invites set notification_id = v_n where id = i.id;
    perform dela_job_enqueue('send_email', jsonb_build_object('notification_id', v_n), now(), 'email:' || v_n::text, i.invited_by);
  end if;
  return v_n;
end $$;

-- ---------- Send an invitation ----------
-- p: {org_id, email, role, token, token_hash}. Administrators only. A second invitation to the same address while one
-- is waiting replaces that one's link and sends the email again (resent true), so the link shown always works.
create or replace function dela_lib_invite(p_person uuid, p jsonb) returns jsonb language plpgsql as $$
declare v_org uuid; o organizations; v_email text := lower(btrim(coalesce(p->>'email', ''))); v_role text := coalesce(p->>'role', '');
  v_guest boolean; v_dup library_invites; v_room jsonb; v_wait int; v_max int := dela_int_setting('library.invites_waiting_max', 10); v_id uuid; v_exp timestamptz;
begin
  begin v_org := (p->>'org_id')::uuid; exception when others then v_org := null; end;
  if v_org is null or dela_pb_rank(dela_pb_role(p_person, v_org)) < 4 then return jsonb_build_object('ok', false, 'reason', 'administrator_only'); end if;
  if coalesce(p->>'token', '') = '' or coalesce(p->>'token_hash', '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if v_role not in ('administrator', 'editor', 'commenter', 'viewer') then return jsonb_build_object('ok', false, 'reason', 'bad_role'); end if;
  if length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return jsonb_build_object('ok', false, 'reason', 'bad_email'); end if;
  v_guest := v_role in ('commenter', 'viewer');
  select * into o from organizations where id = v_org;
  perform pg_advisory_xact_lock(hashtextextended('libteam:' || v_org::text, 0));
  -- The owner, or someone already on the team
  if exists (select 1 from people pe where pe.id = o.owner_person_id and lower(btrim(pe.email)) = v_email)
     or exists (select 1 from library_roles r join people pe on pe.id = r.person_id
                join org_members m on m.org_id = r.org_id and m.person_id = r.person_id and m.status = 'active'
                where r.org_id = v_org and r.removed_at is null and lower(btrim(pe.email)) = v_email) then
    return jsonb_build_object('ok', false, 'reason', 'already_on_team');
  end if;
  perform dela_lib_invites_expire(v_org);
  select * into v_dup from library_invites where org_id = v_org and email = v_email and status = 'sent' order by created_at desc limit 1 for update;
  if v_dup.id is null then
    select count(*) into v_wait from library_invites where org_id = v_org and status = 'sent';
    if v_wait >= v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_invites', 'waiting', v_wait, 'max', v_max); end if;
  end if;
  v_room := dela_lib_room(v_org, v_guest, null, v_dup.id);
  if not (v_room->>'ok')::boolean then return v_room; end if;
  v_exp := now() + make_interval(days => dela_int_setting('library.invite_days', 14));
  if v_dup.id is not null then
    update library_invites set role = v_role, guest = v_guest, token_hash = p->>'token_hash', expires_at = v_exp, invited_by = p_person where id = v_dup.id;
    v_id := v_dup.id;
  else
    insert into library_invites (org_id, email, role, guest, token_hash, invited_by, expires_at)
    values (v_org, v_email, v_role, v_guest, p->>'token_hash', p_person, v_exp) returning id into v_id;
  end if;
  perform dela_lib_invite_mail(v_id, p->>'token');
  perform dela_audit('member', p_person, case when v_dup.id is null then 'library_invite_sent' else 'library_invite_resent' end, 'organization', v_org::text,
    jsonb_build_object('invite_id', v_id, 'role', v_role));
  return jsonb_build_object('ok', true, 'id', v_id, 'expires_at', v_exp, 'resent', v_dup.id is not null);
end $$;

-- A new link for an invitation that is waiting ("Copy invite link"). The earlier link stops working. No email.
create or replace function dela_lib_invite_link(p_person uuid, p_org uuid, p_invite uuid, p_token_hash text) returns jsonb language plpgsql as $$
declare i library_invites;
begin
  if dela_pb_rank(dela_pb_role(p_person, p_org)) < 4 then return jsonb_build_object('ok', false, 'reason', 'administrator_only'); end if;
  if coalesce(p_token_hash, '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  perform dela_lib_invites_expire(p_org);
  select * into i from library_invites where id = p_invite and org_id = p_org for update;
  if i.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if i.status <> 'sent' then
    return jsonb_build_object('ok', false, 'reason', case i.status when 'expired' then 'invite_expired' when 'canceled' then 'invite_canceled' else 'invite_used' end);
  end if;
  update library_invites set token_hash = p_token_hash where id = i.id;
  perform dela_audit('member', p_person, 'library_invite_link_made', 'organization', p_org::text, jsonb_build_object('invite_id', i.id));
  return jsonb_build_object('ok', true, 'id', i.id, 'expires_at', i.expires_at);
end $$;

-- Cancel a waiting invitation. Administrators of that Library only. Canceling twice is fine.
create or replace function dela_lib_invite_cancel(p_person uuid, p_invite uuid) returns jsonb language plpgsql as $$
declare i library_invites;
begin
  select * into i from library_invites where id = p_invite;
  if i.id is null or dela_pb_rank(dela_pb_role(p_person, i.org_id)) < 4 then return jsonb_build_object('ok', false, 'reason', 'administrator_only'); end if;
  perform pg_advisory_xact_lock(hashtextextended('libteam:' || i.org_id::text, 0));
  select * into i from library_invites where id = p_invite for update;
  if i.status = 'canceled' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  if i.status <> 'sent' then return jsonb_build_object('ok', false, 'reason', 'not_waiting'); end if;
  update library_invites set status = 'canceled', decided_at = now() where id = i.id;
  perform dela_audit('member', p_person, 'library_invite_canceled', 'organization', i.org_id::text, jsonb_build_object('invite_id', i.id));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- The team, with invitations ----------
-- What dela_pb_team returns, each member with person_id, and for administrators the invitations waiting.
create or replace function dela_lib_team(p_person uuid, p_org uuid) returns jsonb language plpgsql as $$
declare v_base jsonb; v_admin boolean;
begin
  v_base := dela_pb_team(p_person, p_org);
  if not coalesce((v_base->>'ok')::boolean, false) then return v_base; end if;
  v_admin := dela_pb_rank(dela_pb_role(p_person, p_org)) >= 4;
  if v_admin then perform dela_lib_invites_expire(p_org); end if;
  return v_base || jsonb_build_object(
    'is_admin', v_admin,
    'invite_days', dela_int_setting('library.invite_days', 14),
    'invites_waiting_max', dela_int_setting('library.invites_waiting_max', 10),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('person_id', pe.id, 'bd_member_id', pe.bd_member_id, 'name', pe.display_name, 'role', r.role, 'guest', r.guest, 'added_at', r.added_at) order by r.added_at), '[]')
      from library_roles r join people pe on pe.id = r.person_id where r.org_id = p_org and r.removed_at is null),
    'invites', case when v_admin then (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'role', i.role, 'guest', i.guest, 'created_at', i.created_at, 'expires_at', i.expires_at) order by i.created_at), '[]')
      from library_invites i where i.org_id = p_org and i.status = 'sent') else '[]'::jsonb end);
end $$;

-- ---------- The invited person ----------
-- What the link shows to the logged-in person who opens it. Never the address it was sent to.
create or replace function dela_lib_invite_get(p_person uuid, p_token_hash text) returns jsonb language plpgsql as $$
declare i library_invites; v_state text;
begin
  select * into i from library_invites where token_hash = p_token_hash;
  if i.id is null or coalesce(p_token_hash, '') = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if i.status = 'sent' and i.expires_at <= now() then
    update library_invites set status = 'expired' where id = i.id;
    i.status := 'expired';
  end if;
  v_state := case
    when i.status = 'canceled' then 'canceled'
    when i.status = 'accepted' and i.accepted_person = p_person then 'already_member'
    when i.status in ('accepted', 'declined') then 'used'
    when i.status = 'expired' then 'expired'
    when (select owner_person_id from organizations where id = i.org_id) = p_person then 'own_library'
    when dela_pb_role(p_person, i.org_id) is not null then 'already_member'
    else 'open' end;
  return jsonb_build_object('ok', true, 'id', i.id, 'org_id', i.org_id, 'firm', dela_lib_firm_name(i.org_id), 'role', i.role,
    'inviter', dela_lib_who(i.invited_by), 'expires_at', i.expires_at, 'state', v_state);
end $$;

-- Accept or decline. One use: the first logged-in member who accepts gets the access (whatever address they use).
-- Seats and guest places are checked again at this moment; a full Library leaves the invitation waiting.
create or replace function dela_lib_invite_answer(p_person uuid, p_token_hash text, p_accept boolean) returns jsonb language plpgsql as $$
declare i library_invites; o organizations; v_room jsonb; v_name text; v_firm text;
begin
  select * into i from library_invites where token_hash = p_token_hash and coalesce(p_token_hash, '') <> '';
  if i.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  perform pg_advisory_xact_lock(hashtextextended('libteam:' || i.org_id::text, 0));
  select * into i from library_invites where id = i.id for update;
  select * into o from organizations where id = i.org_id;
  if i.status = 'accepted' and i.accepted_person = p_person and p_accept then return jsonb_build_object('ok', true, 'duplicate', true, 'org_id', i.org_id, 'role', i.role); end if;
  if i.status = 'canceled' then return jsonb_build_object('ok', false, 'reason', 'invite_canceled'); end if;
  if i.status in ('accepted', 'declined') then return jsonb_build_object('ok', false, 'reason', 'invite_used'); end if;
  if i.status = 'expired' or i.expires_at <= now() then
    update library_invites set status = 'expired' where id = i.id and status = 'sent';
    return jsonb_build_object('ok', false, 'reason', 'invite_expired');
  end if;
  if o.owner_person_id = p_person then return jsonb_build_object('ok', false, 'reason', 'own_library'); end if;
  if o.id is null or o.status <> 'active' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not exists (select 1 from people where id = p_person and status <> 'closed') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  v_name := dela_lib_who(p_person);
  v_firm := dela_lib_firm_name(i.org_id);
  if not p_accept then
    update library_invites set status = 'declined', decided_at = now() where id = i.id;
    perform dela_notify(jsonb_build_object('person_id', i.invited_by, 'side', 'attorney', 'kind', 'playbook',
      'title', coalesce(nullif(btrim((select display_name from people where id = p_person)), ''), 'The person you invited') || ' declined your Library invitation',
      'body', 'Your invitation to ' || v_firm || '''s Library was declined. You can send a new one in Library settings.',
      'link', '/dela?tab=library', 'dedupe_key', 'libinvdec:' || i.id::text));
    perform dela_audit('member', p_person, 'library_invite_declined', 'organization', i.org_id::text, jsonb_build_object('invite_id', i.id));
    return jsonb_build_object('ok', true, 'declined', true);
  end if;
  if dela_pb_role(p_person, i.org_id) is not null then return jsonb_build_object('ok', false, 'reason', 'already_member'); end if;
  v_room := dela_lib_room(i.org_id, i.guest, p_person, i.id);
  if not (v_room->>'ok')::boolean then return v_room; end if;
  insert into library_roles (org_id, person_id, role, guest, added_by) values (i.org_id, p_person, i.role, i.guest, i.invited_by)
  on conflict (org_id, person_id) do update set role = excluded.role, guest = excluded.guest, removed_at = null, added_by = excluded.added_by, added_at = now();
  insert into org_members (org_id, person_id, member_role) values (i.org_id, p_person, 'member')
  on conflict (org_id, person_id) do update set status = 'active', effective_to = null where org_members.member_role <> 'owner';
  update library_invites set status = 'accepted', accepted_person = p_person, decided_at = now() where id = i.id;
  perform dela_notify(jsonb_build_object('person_id', i.invited_by, 'side', 'attorney', 'kind', 'playbook', 'email', true,
    'title', 'Your Library invitation was accepted',
    'body', v_name || ' now has access to ' || v_firm || '''s Library as ' || dela_lib_role_words(i.role) || '. You can remove them any time in Library settings.',
    'link', '/dela?tab=library', 'dedupe_key', 'libinvacc:' || i.id::text));
  perform dela_audit('member', p_person, 'library_invite_accepted', 'organization', i.org_id::text, jsonb_build_object('invite_id', i.id, 'person_id', p_person, 'role', i.role));
  return jsonb_build_object('ok', true, 'org_id', i.org_id, 'role', i.role, 'firm', v_firm);
end $$;

-- ---------- Remove someone (by person, not by website member number) ----------
create or replace function dela_lib_member_remove(p_person uuid, p_org uuid, p_target uuid) returns jsonb language plpgsql as $$
declare o organizations;
begin
  if dela_pb_rank(dela_pb_role(p_person, p_org)) < 4 then return jsonb_build_object('ok', false, 'reason', 'administrator_only'); end if;
  select * into o from organizations where id = p_org;
  if p_target is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if p_target = o.owner_person_id then return jsonb_build_object('ok', false, 'reason', 'is_owner'); end if;
  perform pg_advisory_xact_lock(hashtextextended('libteam:' || p_org::text, 0));
  update library_roles set removed_at = now() where org_id = p_org and person_id = p_target and removed_at is null;
  update org_members set status = 'removed', effective_to = now() where org_id = p_org and person_id = p_target and member_role <> 'owner';
  perform dela_audit('member', p_person, 'library_member_removed', 'organization', p_org::text, jsonb_build_object('person_id', p_target));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- Grants ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('dela_lib_role_words', 'dela_lib_firm_name', 'dela_lib_who', 'dela_lib_invites_expire', 'dela_lib_room',
             'dela_lib_invite_mail', 'dela_lib_invite', 'dela_lib_invite_link', 'dela_lib_invite_cancel', 'dela_lib_team', 'dela_lib_invite_get',
             'dela_lib_invite_answer', 'dela_lib_member_remove') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
