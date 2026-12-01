-- Step 103 fix (ChatGPT check 103, 2026-12-01): an invite between two accounts whose email addresses are the same
-- mailbox written two ways (a +tag, Gmail dots) was refused with "You cannot use your own invite code", although the
-- accounts are different. Such an invite is now saved and waits for a Lawfecta Team review ("same mailbox"), like
-- many claims on one code in a day; nothing is credited until the Team approves it. Same arguments, same answer shape.

create or replace function dela_ref_claim(p jsonb) returns jsonb language plpgsql as $$
declare
  v_person uuid := (p->>'person_id')::uuid; pr people; c referral_codes; ref people;
  v_code text := upper(trim(coalesce(p->>'code', ''))); v_aff text := left(trim(coalesce(p->>'affiliate_key', '')), 100);
  v_side text := coalesce(p->>'side', ''); v_source text := coalesce(p->>'source', 'link');
  v_window int := dela_ref_int('referrals.claim_window_days', 30); v_status text := 'pending'; v_reason text := ''; v_id bigint;
begin
  select * into pr from people where id = v_person for update;
  if pr.id is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if exists (select 1 from referrals where referred_person_id = v_person) then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;
  if exists (select 1 from referral_blocks where person_id = v_person) then return jsonb_build_object('ok', false, 'reason', 'blocked'); end if;
  if pr.registered_at is null or pr.registered_at < now() - make_interval(days => v_window) then
    return jsonb_build_object('ok', false, 'reason', 'too_late');
  end if;

  if v_code = '' then
    -- Affiliate visit remembered by Partnero's script on the invite page
    if v_aff = '' then return jsonb_build_object('ok', false, 'reason', 'no_code'); end if;
    insert into referrals (kind, affiliate_key, referred_person_id, source)
    values ('affiliate', v_aff, v_person, 'affiliate_link') on conflict (referred_person_id) do nothing returning id into v_id;
    if v_id is null then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;
    perform dela_audit('member', v_person, 'referral_claimed', 'referral', v_id::text, jsonb_build_object('kind', 'affiliate'), coalesce(p->>'ip', ''));
    return jsonb_build_object('ok', true, 'status', 'pending', 'kind', 'affiliate', 'data', dela_ref_view(v_person));
  end if;

  if v_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'pick_a_side'); end if;
  if v_source not in ('link', 'typed') then v_source := 'typed'; end if;
  select * into c from referral_codes where code = v_code;
  if c.code is null then return jsonb_build_object('ok', false, 'reason', 'unknown_code'); end if;
  select * into ref from people where id = c.person_id;
  if ref.id = v_person then return jsonb_build_object('ok', false, 'reason', 'own_code'); end if;
  if ref.status <> 'active' or not dela_ref_on(ref.id) then return jsonb_build_object('ok', false, 'reason', 'code_off'); end if;
  -- The same mailbox written another way (a +tag, Gmail dots) may be a second account of the same person, or may not:
  -- the invite is saved and waits for the Lawfecta Team instead of being refused
  if position('@' in ref.email) > 0 and dela_email_norm(ref.email) = dela_email_norm(pr.email) then
    v_status := 'review'; v_reason := 'same_mailbox';
  end if;
  -- The new member joined before the person who invited them: they were not invited by this link
  if ref.registered_at is not null and pr.registered_at < ref.registered_at then return jsonb_build_object('ok', false, 'reason', 'too_late'); end if;

  -- Many claims on one code in a day wait for a person to look
  if v_status = 'pending' and (select count(*) from referrals where code = c.code and claimed_at > now() - interval '1 day') >= dela_ref_int('referrals.max_claims_per_code_per_day', 10) then
    v_status := 'review'; v_reason := 'many_claims_in_a_day';
  end if;

  insert into referrals (kind, code, referrer_person_id, referrer_side, affiliate_key, referred_person_id, referred_side, source, status, reason)
  values ('member', c.code, c.person_id, c.side, v_aff, v_person, v_side, v_source, v_status, v_reason)
  on conflict (referred_person_id) do nothing returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;

  perform dela_audit('member', v_person, 'referral_claimed', 'referral', v_id::text,
    jsonb_build_object('kind', 'member', 'code', c.code, 'side', v_side, 'source', v_source, 'status', v_status), coalesce(p->>'ip', ''));
  perform dela_emit('referral.claimed', 'member', v_person, 'referral', v_id::text, jsonb_build_object('status', v_status));
  perform dela_notify(jsonb_build_object('person_id', c.person_id, 'side', c.side, 'kind', 'referral', 'email', true, 'link', '/refer',
    'title', dela_first_name(pr.display_name) || ' joined Lawfecta with your link',
    'body', 'You both get credit once they have been on a paid plan for ' || dela_ref_int('referrals.hold_days', 30) || ' days. You can follow it on your Refer and earn page.',
    'dedupe_key', 'ref_joined:' || v_id));
  return jsonb_build_object('ok', true, 'status', v_status, 'kind', 'member', 'data', dela_ref_view(v_person));
end $$;

revoke all on function dela_ref_claim(jsonb) from public, anon, authenticated;
grant execute on function dela_ref_claim(jsonb) to service_role;
alter function dela_ref_claim(jsonb) set search_path = public, extensions, pg_temp;
