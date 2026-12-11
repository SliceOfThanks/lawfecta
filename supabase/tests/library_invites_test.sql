-- Step 109e tests: Library invitations by email or link (send, send again, checks, seats and guest places counting the
-- invitations waiting, the most waiting, cancel, expiry, accept, decline, one use) and removing someone by person.
-- Run with tools/dbtest.sh. Leaves every setting as it found it.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

-- An invitation with a made-up token (the api makes a random one and keeps only its hash)
create or replace function t_inv(p_person uuid, p_org uuid, p_email text, p_role text, p_tok text) returns jsonb language sql as $$
  select dela_lib_invite(p_person, jsonb_build_object('org_id', p_org, 'email', p_email, 'role', p_role, 'token', p_tok, 'token_hash', 'h:' || p_tok))
$$;

do $$
declare
  own uuid; ed uuid; a uuid; b uuid; c uuid; fl uuid; other uuid; org uuid; org2 uuid;
  r jsonb; i1 uuid; i2 uuid; n int; g int; v_max jsonb; k int; v_seats int;
begin
  perform t_ok((select (value #>> '{}')::int from settings where key = 'playbooks.suggest_missing_max') = 5
    and (select (value #>> '{}')::int from settings where key = 'library.invite_days') = 14
    and (select (value #>> '{}')::int from settings where key = 'library.invites_waiting_max') = 10, 'the three settings exist with their values');

  insert into people (bd_member_id, display_name, email) values (1095101, 'Ivy Owner', 'Ivy.Owner@example.test') returning id into own;
  insert into people (bd_member_id, display_name, email) values (1095102, 'Ed Editor', 'ed@example.test') returning id into ed;
  insert into people (bd_member_id, display_name, email) values (1095103, 'Ann Asked', 'ann@example.test') returning id into a;
  insert into people (bd_member_id, display_name, email) values (1095104, 'Ben Other', 'ben@example.test') returning id into b;
  insert into people (bd_member_id, display_name, email) values (1095105, 'Cat Third', 'cat@example.test') returning id into c;
  insert into people (bd_member_id, display_name, email) values (1095106, 'Fern Freelancer', 'fern@example.test') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (1095107, 'Otto Firm', 'otto@example.test') returning id into other;
  perform dela_ensure_side(own, 'attorney', 'att_business', 'staff_grant');
  perform dela_ensure_side(ed, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(a, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(b, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(c, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(other, 'attorney', 'att_pro', 'staff_grant');
  org := dela_side_org(own, 'attorney');
  org2 := dela_side_org(other, 'attorney');
  update organizations set name = 'Ivy Law' where id = org;
  insert into org_members (org_id, person_id, member_role) values (org, ed, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, ed, 'editor', own);
  select pf.quota_limit into v_seats from plan_features pf where pf.feature_key = 'att.team_seats' and pf.plan_version_id = dela_effective_version(own, 'attorney');
  perform t_ok(v_seats = 3, 'Business has three seats (owner included): ' || coalesce(v_seats::text, 'null'));
  g := dela_int_setting('playbooks.guests', 3);

  -- Who may send, and what
  perform t_ok(t_inv(ed, org, 'x@example.test', 'viewer', 'tk-ed')->>'reason' = 'administrator_only', 'an editor cannot invite');
  perform t_ok(t_inv(other, org, 'x@example.test', 'viewer', 'tk-ot')->>'reason' = 'administrator_only', 'another firm cannot invite');
  perform t_ok(t_inv(own, org, 'not an email', 'viewer', 'tk-bad')->>'reason' = 'bad_email', 'a bad address is refused');
  perform t_ok(t_inv(own, org, 'x@example', 'viewer', 'tk-bad2')->>'reason' = 'bad_email', 'an address without a dot after the @ is refused');
  perform t_ok(t_inv(own, org, 'x@example.test', 'owner', 'tk-role')->>'reason' = 'bad_role', 'an unknown role is refused');
  perform t_ok(t_inv(own, org, ' ivy.owner@EXAMPLE.test ', 'viewer', 'tk-own')->>'reason' = 'already_on_team', 'the owner''s own address is refused');
  perform t_ok(t_inv(own, org, 'ED@example.test', 'viewer', 'tk-ed2')->>'reason' = 'already_on_team', 'someone on the team is refused (any letter case)');
  perform t_ok(not exists (select 1 from library_invites where org_id = org), 'nothing was saved by the refusals');

  -- Send
  r := t_inv(own, org, '  Ann@Example.test ', 'editor', 'tk-a1');
  perform t_ok((r->>'ok')::boolean and r->>'expires_at' is not null, 'an invitation is sent: ' || r::text);
  i1 := (r->>'id')::uuid;
  perform t_ok((select email = 'ann@example.test' and token_hash = 'h:tk-a1' and status = 'sent' and not guest and invited_by = own
    and expires_at between now() + interval '13 days 23 hours' and now() + interval '14 days 1 hour' from library_invites where id = i1), 'saved lowercased, with the hash only and 14 days');
  perform t_ok(not exists (select 1 from library_invites where token_hash like '%tk-a1' and token_hash <> 'h:tk-a1'), 'the token itself is not kept in the table');
  perform t_ok((select count(*) from notifications where dedupe_key like 'libinv:' || i1 || ':%' and channel = 'email' and to_email = 'ann@example.test'
    and person_id = own and essential and title = 'Ivy Law invited you to its Library on Lawfecta' and link = '/dela?tab=library&lib_invite=tk-a1'
    and body like '%log in to Lawfecta, or create a free account first%' and body like '%"Accept"%' and body like '%14 days%' and body like '%ignore this email%') = 1, 'the email is queued to the typed address');
  perform t_ok(exists (select 1 from jobs where kind = 'send_email' and payload->>'notification_id' = (select notification_id::text from library_invites where id = i1)), 'and its sending job');
  perform t_ok(exists (select 1 from audit_log where action = 'library_invite_sent' and object_id = org::text and detail->>'invite_id' = i1::text and not (detail::text like '%ann@%')), 'audited without the address');

  -- The same address again: the same invitation, a new link, the email again
  r := t_inv(own, org, 'ann@example.test', 'editor', 'tk-a2');
  perform t_ok((r->>'ok')::boolean and (r->>'resent')::boolean and (r->>'id')::uuid = i1, 'sending again to the same address resends the same invitation');
  perform t_ok((select token_hash from library_invites where id = i1) = 'h:tk-a2' and (select count(*) from library_invites where org_id = org) = 1, 'with the new link only');
  perform t_ok((select count(*) from notifications where dedupe_key like 'libinv:' || i1 || ':%') = 2, 'and a second email');
  perform t_ok((dela_lib_invite_get(a, 'h:tk-a1')->>'reason') = 'not_found', 'the first link no longer works');

  -- Seats: owner + editor + the waiting editor invitation = 3 of 3
  perform t_ok(t_inv(own, org, 'ben@example.test', 'editor', 'tk-b1')->>'reason' = 'no_seat', 'a waiting editor invitation holds the last seat');
  perform t_ok(t_inv(own, org, 'ben@example.test', 'administrator', 'tk-b1')->>'reason' = 'no_seat', 'administrators use seats too');
  -- Guest places
  for k in 1..g loop
    perform t_ok((t_inv(own, org, 'guest' || k || '@example.test', 'viewer', 'tk-g' || k)->>'ok')::boolean, 'guest invitation ' || k);
  end loop;
  perform t_ok(t_inv(own, org, 'one-more@example.test', 'commenter', 'tk-gx')->>'reason' = 'no_guest_place', 'waiting guest invitations hold the guest places');
  -- The most waiting at once
  select value into v_max from settings where key = 'library.invites_waiting_max';
  select count(*) into n from library_invites where org_id = org and status = 'sent';
  update settings set value = to_jsonb(n) where key = 'library.invites_waiting_max';
  r := t_inv(own, org, 'late@example.test', 'viewer', 'tk-late');
  perform t_ok(r->>'reason' = 'too_many_invites' and (r->>'waiting')::int = n, 'no more than the most waiting: ' || r::text);
  perform t_ok((t_inv(own, org, 'guest1@example.test', 'viewer', 'tk-g1b')->>'ok')::boolean, 'but sending again to a waiting address still works');
  update settings set value = v_max where key = 'library.invites_waiting_max';

  -- The team read: administrators see invitations, others do not
  r := dela_lib_team(own, org);
  perform t_ok((r->>'ok')::boolean and (r->>'is_admin')::boolean and jsonb_array_length(r->'invites') = 1 + g and (r->>'invite_days')::int = 14
    and (r->'members'->0->>'person_id')::uuid = ed and r ? 'seats' and r ? 'guests', 'the administrator sees the team and the invitations: ' || r::text);
  r := dela_lib_team(ed, org);
  perform t_ok((r->>'ok')::boolean and not (r->>'is_admin')::boolean and jsonb_array_length(r->'invites') = 0, 'an editor does not see invitations');
  perform t_ok(dela_lib_team(other, org)->>'reason' = 'not_found', 'another firm cannot read the team');
  perform t_ok((dela_pb_team(own, org)->>'ok')::boolean and not (dela_pb_team(own, org)->'members'->0 ? 'person_id'), 'the older team read is unchanged');

  -- Cancel
  i2 := (select id from library_invites where org_id = org and email = 'guest1@example.test');
  perform t_ok(dela_lib_invite_cancel(ed, i2)->>'reason' = 'administrator_only', 'an editor cannot cancel');
  perform t_ok((dela_lib_invite_cancel(own, i2)->>'ok')::boolean, 'the administrator cancels');
  perform t_ok((select status from library_invites where id = i2) = 'canceled', 'and it is canceled');
  perform t_ok((dela_lib_invite_cancel(own, i2)->>'duplicate')::boolean, 'canceling twice is fine');
  perform t_ok(dela_lib_invite_get(c, 'h:tk-g1b')->>'state' = 'canceled', 'the canceled link says so');
  perform t_ok(dela_lib_invite_answer(c, 'h:tk-g1b', true)->>'reason' = 'invite_canceled', 'and cannot be accepted');
  perform t_ok((t_inv(own, org, 'one-more@example.test', 'commenter', 'tk-gy')->>'ok')::boolean, 'a canceled invitation frees its guest place');

  -- A new link for a waiting invitation
  perform t_ok(dela_lib_invite_link(ed, org, i1, 'h:tk-a3')->>'reason' = 'administrator_only', 'an editor cannot make a new link');
  perform t_ok((dela_lib_invite_link(own, org, i1, 'h:tk-a3')->>'ok')::boolean, 'a new link');
  perform t_ok((select token_hash from library_invites where id = i1) = 'h:tk-a3', 'replaces the old one');
  perform t_ok(dela_lib_invite_get(a, 'h:tk-a2')->>'reason' = 'not_found', 'the earlier link stops working');
  perform t_ok(dela_lib_invite_link(own, org, i2, 'h:tk-zz')->>'reason' = 'invite_canceled', 'no new link for a canceled invitation');

  -- What the invited person sees
  r := dela_lib_invite_get(b, 'h:tk-a3');
  perform t_ok((r->>'ok')::boolean and r->>'state' = 'open' and r->>'firm' = 'Ivy Law' and r->>'role' = 'editor' and r->>'inviter' = 'Ivy Owner' and (r->>'org_id')::uuid = org
    and not (r::text like '%ann@%'), 'the link shows the firm, role and inviter, never the address: ' || r::text);
  perform t_ok(dela_lib_invite_get(own, 'h:tk-a3')->>'state' = 'own_library', 'the owner sees it is their own Library');
  perform t_ok(dela_lib_invite_get(ed, 'h:tk-a3')->>'state' = 'already_member', 'a member sees they already have access');
  perform t_ok(dela_lib_invite_get(b, 'h:nothing')->>'reason' = 'not_found', 'an unknown link is not found');
  perform t_ok(dela_lib_invite_answer(own, 'h:tk-a3', true)->>'reason' = 'own_library', 'the owner cannot accept');
  perform t_ok(dela_lib_invite_answer(ed, 'h:tk-a3', true)->>'reason' = 'already_member', 'a member cannot accept again');

  -- Accept: when the Library filled up meanwhile, the invitation stays waiting
  insert into org_members (org_id, person_id, member_role) values (org, c, 'member') on conflict do nothing;
  insert into library_roles (org_id, person_id, role, added_by) values (org, c, 'editor', own);
  r := dela_lib_invite_answer(b, 'h:tk-a3', true);
  perform t_ok(r->>'reason' = 'no_seat' and (select status from library_invites where id = i1) = 'sent', 'a full Library refuses at accept and the invitation stays waiting: ' || r::text);
  perform t_ok((dela_lib_member_remove(own, org, c)->>'ok')::boolean, 'remove by person frees the seat');
  perform t_ok(dela_pb_role(c, org) is null and (select removed_at is not null from library_roles where org_id = org and person_id = c)
    and (select status from org_members where org_id = org and person_id = c) = 'removed', 'the removed person has no access');
  perform t_ok(dela_lib_member_remove(ed, org, a)->>'reason' = 'administrator_only', 'an editor cannot remove');
  perform t_ok(dela_lib_member_remove(own, org, own)->>'reason' = 'is_owner', 'the owner cannot be removed');
  -- Accepted by a different address than the one typed (the link is not locked to it)
  r := dela_lib_invite_answer(b, 'h:tk-a3', true);
  perform t_ok((r->>'ok')::boolean and (r->>'org_id')::uuid = org and r->>'role' = 'editor', 'accept: ' || r::text);
  perform t_ok(dela_pb_role(b, org) = 'editor' and (select added_by from library_roles where org_id = org and person_id = b) = own
    and (select status from org_members where org_id = org and person_id = b) = 'active', 'the library role and membership are made');
  perform t_ok((select status = 'accepted' and accepted_person = b and decided_at is not null from library_invites where id = i1), 'the invitation is used');
  perform t_ok(exists (select 1 from notifications where person_id = own and channel = 'in_app' and title = 'Your Library invitation was accepted'
    and body = 'Ben Other now has access to Ivy Law''s Library as an editor. You can remove them any time in Library settings.')
    and exists (select 1 from notifications where person_id = own and channel = 'email' and dedupe_key = 'libinvacc:' || i1 || ':email'), 'the inviter is told in Dela AI and by email');
  perform t_ok(exists (select 1 from audit_log where action = 'library_invite_accepted' and detail->>'invite_id' = i1::text and detail->>'person_id' = b::text), 'audited');
  perform t_ok((dela_lib_invite_answer(b, 'h:tk-a3', true)->>'duplicate')::boolean, 'the same person accepting twice is fine');
  perform t_ok(dela_lib_invite_answer(a, 'h:tk-a3', true)->>'reason' = 'invite_used', 'a second person cannot use the link');
  perform t_ok(dela_lib_invite_get(a, 'h:tk-a3')->>'state' = 'used' and dela_lib_invite_get(b, 'h:tk-a3')->>'state' = 'already_member', 'the link shows used, or already a member');

  -- A freelancer can accept a viewer invitation
  i2 := (select id from library_invites where org_id = org and email = 'guest2@example.test');
  update library_invites set token_hash = 'h:tk-fl' where id = i2;
  r := dela_lib_invite_answer(fl, 'h:tk-fl', true);
  perform t_ok((r->>'ok')::boolean and dela_pb_role(fl, org) = 'viewer', 'a freelancer accepts as a viewer: ' || r::text);

  -- Decline
  i2 := (select id from library_invites where org_id = org and email = 'guest3@example.test');
  if i2 is null then i2 := (select id from library_invites where org_id = org and status = 'sent' and email like 'guest%' limit 1); end if;
  update library_invites set token_hash = 'h:tk-dec' where id = i2;
  r := dela_lib_invite_answer(a, 'h:tk-dec', false);
  perform t_ok((r->>'ok')::boolean and (select status from library_invites where id = i2) = 'declined' and dela_pb_role(a, org) is null, 'decline: ' || r::text);
  perform t_ok(exists (select 1 from notifications where person_id = own and channel = 'in_app' and title = 'Ann Asked declined your Library invitation'), 'the inviter is told');
  perform t_ok(not exists (select 1 from notifications where dedupe_key = 'libinvdec:' || i2 || ':email'), 'without an email');
  perform t_ok(dela_lib_invite_answer(c, 'h:tk-dec', true)->>'reason' = 'invite_used', 'a declined link cannot be accepted');

  -- Expired
  r := t_inv(own, org, 'late2@example.test', 'commenter', 'tk-exp');
  perform t_ok((r->>'ok')::boolean, 'one more guest invitation: ' || r::text);
  update library_invites set expires_at = now() - interval '1 minute' where id = (r->>'id')::uuid;
  perform t_ok(dela_lib_invite_get(c, 'h:tk-exp')->>'state' = 'expired', 'an old link shows expired');
  perform t_ok(dela_lib_invite_answer(c, 'h:tk-exp', true)->>'reason' = 'invite_expired' and dela_pb_role(c, org) is null, 'and cannot be accepted');
  perform t_ok((select status from library_invites where id = (r->>'id')::uuid) = 'expired', 'it is marked expired');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_lib_team(own, org)->'invites') x where x->>'id' = r->>'id'), 'and is no longer listed as waiting');

  -- The new tables and functions are closed to the public roles
  perform t_ok(not has_table_privilege('anon', 'library_invites', 'select') and not has_table_privilege('authenticated', 'library_invites', 'select')
    and not has_table_privilege('authenticated', 'library_invites', 'insert'), 'anon and authenticated cannot touch library_invites');
  perform t_ok((select relrowsecurity from pg_class where relname = 'library_invites') and not exists (select 1 from pg_policies where tablename = 'library_invites'), 'RLS on, no policies');
  perform t_ok(not has_function_privilege('anon', 'dela_lib_invite(uuid, jsonb)', 'execute') and not has_function_privilege('authenticated', 'dela_lib_invite_answer(uuid, text, boolean)', 'execute')
    and has_function_privilege('service_role', 'dela_lib_team(uuid, uuid)', 'execute'), 'the functions are for the api only');
end $$;
drop function t_inv(uuid, uuid, text, text, text);
select 'library invites tests passed' as result;
