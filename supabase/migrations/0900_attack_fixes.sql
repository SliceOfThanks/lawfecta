-- Step 155: fixes from the attack test of 2026-12-31 (docs/briefs/step-155-attack-test.md). Each one has a test in
-- supabase/functions/api/attack_fixes_test.ts that fails without this migration.
-- What changes:
--   1. A payment counts only for the milestone as it stands now. A payment that was closed, was started for another
--      amount (a change order since) or arrives for a milestone that can no longer be paid funds nothing and is
--      refunded in full (dela_payment_result). Before: a small payment started before a change order paid for the
--      larger milestone after it. The next payment is made fresh at the current amount (dela_payment_next).
--   2. An agreement above about $2,900 with two or more milestones can be signed: the fee shares are worked out in
--      numeric, not in a whole number that overflowed (dela_agreement_sign).
--   3. An engagement is not canceled while a milestone waits on requested changes: its money would stay held with
--      no refund, payout or dispute (dela_engagement_cancel). The answer is the one for work under review.
--   4. Claim page: wrong codes count across every code sent for the listing, and a listing gets at most
--      claim.codes_per_day codes a day (dela_claim_code_check, dela_claim_code_new).
--   5. Connector: an address the member is sent back to may not hold "@", a space or a control character, so
--      "https://chatgpt.com@another.site" is refused (dela_mcp_register, dela_mcp_auth_start).
--   6. A person removed from a firm's team no longer opens or acts on work assigned to them there
--      (dela_team_role, dela_team_list).
--   7. A draft job starts only in a Library the person belongs to (dela_draft_job_start).
--   8. One counter for limits by time (rate_hits, dela_rate_hit) and the settings the api reads for it.
--   9. The three functions of migration 0395 are closed to the anon and authenticated roles like every other one.
-- Additive: one table, one new function, six settings, eleven functions replaced with the same arguments.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('claim.codes_per_day', '5'::jsonb, 'Claim page: codes sent for one listing in a day', 'Pipeline', 'codes', 'O', 'Claude 2026-12-31 (step 155)', 'A stop against someone emailing a listing''s owner again and again.'),
  ('ai.lawfecta.calls_per_member_per_day', '600'::jsonb, 'Calls on Lawfecta''s AI key by one member in a day, of every kind', 'Security and sensitive data', 'calls', 'O', 'Claude 2026-12-31 (step 155)', 'A ceiling on top of Dela AI actions. It also counts the checks that use no action (review check, conduct check, file check). Past it, the checks run on their rules alone and other AI answers wait until the next day.'),
  ('ai.lawfecta.calls_per_visitor_per_day', '30'::jsonb, 'Calls on Lawfecta''s AI key from one address with no login in a day', 'Security and sensitive data', 'calls', 'O', 'Claude 2026-12-31 (step 155)', 'The past client review page is the only page that uses the AI without a login.'),
  ('connector.registrations_per_hour', '120'::jsonb, 'Connector: new app registrations and sign-in starts from one address in an hour', 'Security and sensitive data', 'requests', 'O', 'Claude 2026-12-31 (step 155)', ''),
  ('library.invite_emails_per_day', '30'::jsonb, 'Library: invitation emails one member can send in a day', 'Library', 'emails', 'O', 'Claude 2026-12-31 (step 155)', 'Counts every invitation email, also a second one to the same address and one that was canceled.'),
  ('library.invite_emails_per_address_per_day', '3'::jsonb, 'Library: invitation emails one member can send to the same address in a day', 'Library', 'emails', 'O', 'Claude 2026-12-31 (step 155)', '')
on conflict (key) do nothing;

-- One counter for "at most N in this many seconds", for the limits the api checks before it spends money or sends mail.
create table if not exists rate_hits (
  id bigint generated always as identity primary key,
  key text not null,
  at timestamptz not null default now()
);
alter table rate_hits enable row level security;
revoke all on table rate_hits from public, anon, authenticated;
create index if not exists rate_hits_key on rate_hits (key, at);

-- true: counted, go on. false: the limit is reached, nothing is counted. Two callers at the same moment take turns.
create or replace function dela_rate_hit(p_key text, p_limit int, p_seconds int) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  if coalesce(p_key, '') = '' or p_limit is null or p_limit <= 0 or p_seconds is null or p_seconds <= 0 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('rate:' || p_key, 0));
  if random() < 0.02 then delete from rate_hits where at < now() - interval '2 days'; end if;
  select count(*) into n from rate_hits where key = p_key and at > now() - make_interval(secs => p_seconds);
  if n >= p_limit then return false; end if;
  insert into rate_hits (key) values (left(p_key, 200));
  return true;
end $$;
revoke all on function dela_rate_hit(text, int, int) from public, anon, authenticated;

-- Migration 0395 closed these to "public" only
revoke all on function dela_promotion_claim(uuid, text) from anon, authenticated;
revoke all on function dela_promotion_done(uuid, text, text) from anon, authenticated;
revoke all on function dela_promotion_release(uuid, text) from anon, authenticated;

create or replace function dela_payment_result(p_payment uuid, p_status text, p_ref text, p_customer text, p_method text, p_failure text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare p payments; a agreements; m milestones;
begin
  select * into p from payments where id = p_payment for update;
  if p.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p.status = 'succeeded' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  if p.kind = 'period' then return dela_period_payment_result(p_payment, p_status, p_ref, p_customer, p_method, p_failure); end if;
  select * into a from agreements where id = p.agreement_id for update;
  select * into m from milestones where id = p.milestone_id for update;
  if p_status = 'succeeded' and m.id is not null and m.status not in ('pending', 'awaiting_funding')
     and exists (select 1 from payments x where x.milestone_id = m.id and x.id <> p.id and x.status = 'succeeded') then
    update payments set status = 'succeeded', provider_ref = coalesce(nullif(p_ref, ''), provider_ref), failure = '', updated_at = now() where id = p.id;
    perform dela_ledger(a.id, m.id, 'charge', p.amount_cents, p_ref, 'Charged a second time for a milestone already paid');
    insert into refunds (payment_id, agreement_id, milestone_id, amount_cents, reason, idem_key)
    values (p.id, a.id, m.id, p.amount_cents, 'Charged twice: the second payment is refunded', 'refund:' || p.id::text || ':double') on conflict (idem_key) do nothing;
    perform dela_alert('payments', 'A milestone was charged twice', 'A second payment went through for a milestone that was already paid. Dela AI is refunding the second payment in full. Check it in the admin Payments page.', 'double:' || p.id::text);
    perform dela_engagement_notify(a.id, 'attorney', 'A second charge is being refunded', 'Your payment method was charged twice for milestone ' || m.seq || '. The second charge of ' || dela_gig_money(p.amount_cents) || ' is being refunded in full. We are sorry for the trouble.', 'double' || p.id::text);
    return jsonb_build_object('ok', true, 'double', true);
  end if;
  -- Step 155: a payment counts only for the milestone as it stands now. A payment that was closed, or was started for
  -- another amount (a change order since), or arrives for a milestone that can no longer be paid, funds nothing:
  -- the charge is recorded and refunded in full.
  if p_status = 'succeeded' and m.id is not null and (p.status = 'canceled' or p.amount_cents - p.fee_cents <> m.amount_cents
      or m.status not in ('pending', 'awaiting_funding') or a.status not in ('signed', 'active')) then
    update payments set status = 'succeeded', provider_ref = coalesce(nullif(p_ref, ''), provider_ref), failure = '', updated_at = now() where id = p.id;
    perform dela_ledger(a.id, m.id, 'charge', p.amount_cents, p_ref, 'Charged on a payment that no longer matches its milestone');
    insert into refunds (payment_id, agreement_id, milestone_id, amount_cents, fee_cents, reason, idem_key)
    values (p.id, a.id, m.id, p.amount_cents, p.fee_cents, 'Out of date payment: refunded in full', 'refund:' || p.id::text || ':stale') on conflict (idem_key) do nothing;
    perform dela_alert('payments', 'An out of date payment was refunded', 'A payment went through that was started before the milestone changed, or after it could no longer be paid. Dela AI did not count it and is refunding it in full. Check it in the admin Payments page.', 'stale:' || p.id::text);
    perform dela_engagement_notify(a.id, 'attorney', 'A payment is being refunded', 'A payment of ' || dela_gig_money(p.amount_cents) || ' for milestone ' || m.seq || ' was started before the milestone changed, so it no longer matches. It is being refunded in full. Open the agreement to pay the current amount.', 'stale' || p.id::text);
    return jsonb_build_object('ok', true, 'stale', true);
  end if;
  if p_status = 'succeeded' then
    update payments set status = 'succeeded', provider_ref = coalesce(nullif(p_ref, ''), provider_ref), failure = '', updated_at = now() where id = p.id;
    perform dela_ledger(a.id, m.id, 'charge', p.amount_cents, p_ref, 'Paid by the attorney');
    if p.fee_cents > 0 then perform dela_ledger(a.id, null, 'attorney_fee', p.fee_cents, p_ref, 'Attorney platform fee'); end if;
    perform dela_ledger(a.id, m.id, 'held', m.amount_cents, p_ref, 'Held until the milestone is accepted');
    update milestones set status = 'funded', funded_at = now(), updated_at = now() where id = m.id and status in ('pending', 'awaiting_funding');
    update agreements set status = 'active', started_at = coalesce(started_at, now()), provider_customer = coalesce(nullif(p_customer, ''), provider_customer),
      provider_payment_method = coalesce(nullif(p_method, ''), provider_payment_method), off_session_consent_at = coalesce(off_session_consent_at, case when nullif(p_method, '') is not null then now() end), updated_at = now() where id = a.id;
    perform dela_engagement_notify(a.id, 'both', 'Milestone ' || m.seq || ' is paid', 'Milestone ' || m.seq || ' ("' || m.title || '") is paid and held by Lawfecta. The freelancer can start work on it now.', 'funded' || m.id::text);
    if a.attorney_fee_timing = 'with_each_milestone' then
      perform dela_engagement_notify(a.id, 'attorney', 'Payment receipt: milestone ' || m.seq, 'Milestone ' || dela_gig_money(m.amount_cents) || '. Lawfecta fee ' || dela_gig_money(p.fee_cents) || '. Total ' || dela_gig_money(p.amount_cents) || '.', 'receipt' || p.id::text);
    end if;
  elsif p_status = 'processing' then
    update payments set status = 'processing', provider_ref = coalesce(nullif(p_ref, ''), provider_ref), updated_at = now() where id = p.id and status not in ('succeeded', 'failed', 'canceled');
  else
    update payments set status = 'failed', failure = left(coalesce(p_failure, ''), 300), updated_at = now() where id = p.id;
    update milestones set status = 'awaiting_funding', updated_at = now() where id = m.id and status = 'pending';
    perform dela_engagement_notify(a.id, 'attorney', 'Payment did not go through', 'The payment for milestone ' || m.seq || ' did not go through' || case when coalesce(p_failure, '') <> '' then ' (' || left(p_failure, 120) || ')' else '' end || '. Open the agreement to pay again. Work on it waits until it is paid.', 'failed' || p.id::text);
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_payment_result(uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function dela_payment_next(p_person uuid, p_side text, p_agreement uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare a agreements; m milestones; p payments; v_kind text; v_amount int; v_fee int := 0; v_key text;
begin
  if dela_test_member(p_person) then return jsonb_build_object('ok', false, 'reason', 'test_account'); end if;
  if dela_agreement_role(p_person, p_side, p_agreement) <> 'attorney' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not dela_switch_on('milestone_funding', p_person) then return jsonb_build_object('ok', false, 'reason', 'funding_off'); end if;
  if dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  select * into a from agreements where id = p_agreement for update;
  if a.status not in ('signed', 'active') then return jsonb_build_object('ok', false, 'reason', 'not_signed'); end if;
  if exists (select 1 from disputes d where d.agreement_id = a.id and d.status in ('notice', 'team_review')) then return jsonb_build_object('ok', false, 'reason', 'in_dispute'); end if;
  select * into m from milestones where agreement_id = a.id and status in ('pending', 'awaiting_funding') and period_id is null order by seq limit 1;
  if m.id is null then return jsonb_build_object('ok', false, 'reason', 'nothing_to_pay'); end if;
  if exists (select 1 from milestones x where x.agreement_id = a.id and x.seq < m.seq and x.status in ('funded', 'in_progress', 'submitted', 'changes_requested', 'disputed')) then
    return jsonb_build_object('ok', false, 'reason', 'previous_not_accepted');
  end if;
  v_kind := case when a.started_at is null and not exists (select 1 from payments x where x.agreement_id = a.id and x.kind = 'start' and x.status = 'succeeded') then 'start' else 'milestone' end;
  if a.attorney_fee_timing = 'with_each_milestone' then v_fee := m.attorney_fee_cents; elsif v_kind = 'start' then v_fee := a.attorney_fee_cents; end if;
  v_amount := m.amount_cents + v_fee;
  v_key := 'pay:' || m.id::text || ':' || (select count(*) from payments x where x.milestone_id = m.id and (x.status in ('failed', 'canceled') or exists (select 1 from refunds r where r.payment_id = x.id and r.idem_key = 'refund:' || x.id::text || ':stale')));
  select * into p from payments where idem_key = v_key;
  -- Step 155: a payment started for another amount (a change order since) is closed and a new one is made
  if p.id is not null and p.status in ('requires_payment', 'failed') and (p.amount_cents <> v_amount or p.fee_cents <> v_fee) then
    update payments set status = 'canceled', updated_at = now() where id = p.id;
    v_key := 'pay:' || m.id::text || ':' || (select count(*) from payments x where x.milestone_id = m.id and (x.status in ('failed', 'canceled') or exists (select 1 from refunds r where r.payment_id = x.id and r.idem_key = 'refund:' || x.id::text || ':stale')));
    select * into p from payments where idem_key = v_key;
  end if;
  if p.id is null then
    insert into payments (agreement_id, milestone_id, kind, amount_cents, fee_cents, idem_key) values (a.id, m.id, v_kind, v_amount, v_fee, v_key) returning * into p;
  end if;
  return jsonb_build_object('ok', true, 'payment_id', p.id, 'status', p.status, 'amount_cents', p.amount_cents, 'fee_cents', p.fee_cents, 'kind', p.kind, 'idem_key', p.idem_key, 'fee_timing', a.attorney_fee_timing,
    'milestone', jsonb_build_object('id', m.id, 'seq', m.seq, 'title', m.title, 'amount_cents', m.amount_cents), 'checkout_url', p.checkout_url,
    'customer', a.provider_customer, 'payment_method', a.provider_payment_method, 'gig_title', (select title from gigs where id = a.gig_id), 'gig_id', a.gig_id, 'agreement_id', a.id, 'attorney_person', a.attorney_person, 'payer_side', case when dela_is_agency(a.attorney_org) then 'freelancer' else 'attorney' end);
end $$;
revoke all on function dela_payment_next(uuid, text, uuid) from public, anon, authenticated;

create or replace function dela_agreement_sign(p_person uuid, p_side text, p_agreement uuid, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare a agreements; av agreement_versions; v_role text := dela_agreement_role(p_person, p_side, p_agreement); v_both boolean; m jsonb; v_fee int; v_flfee int; v_left int; v_count int; v_i int := 0; v_total int; v_alloc int; v_timing text; v_charged int; v_rem int; v_utot int; v_ucount int; mm milestones;
begin
  if not dela_agency_may_bind(p_person, p_side, p_agreement) then return jsonb_build_object('ok', false, 'reason', 'agency_managers_only'); end if;
  if v_role = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  -- Step 68: free until hired. A freelancer below the plan in fl.hire_min_tier subscribes before signing.
  if v_role = 'freelancer' and coalesce((dela_hire_gate(p_agreement)->>'needed')::boolean, false) then
    return jsonb_build_object('ok', false, 'reason', 'plan_needed', 'gate', dela_hire_gate(p_agreement));
  end if;
  select * into a from agreements where id = p_agreement for update;
  -- Step 153: the fee is fixed at the freelancer's signature, from the plan they hold then
  if v_role = 'freelancer' and coalesce((dela_agreement_fee_update(p_agreement)->>'must')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'fee_out_of_date'); end if;
  if a.status in ('completed', 'canceled') then return jsonb_build_object('ok', false, 'reason', 'agreement_closed'); end if;
  if (p->>'version')::int is distinct from a.version then return jsonb_build_object('ok', false, 'reason', 'not_current_version', 'version', a.version); end if;
  if a.status in ('signing', 'draft') and a.sign_by < now() then return jsonb_build_object('ok', false, 'reason', 'sign_time_over'); end if;
  if length(trim(coalesce(p->>'typed_name', ''))) < 2 or coalesce((p->>'consent')::boolean, false) is not true then return jsonb_build_object('ok', false, 'reason', 'sign_needs_name_and_consent'); end if;
  if v_role = 'attorney' and not coalesce((dela_client_eligibility(p_person, a.attorney_org)->>'can_pay')::boolean, false) then return jsonb_build_object('ok', false, 'reason', case when dela_is_agency(a.attorney_org) then 'agency_details_missing' else 'firm_details_missing' end, 'eligibility', dela_client_eligibility(p_person, a.attorney_org)); end if;
  if a.kind = 'monthly' then
    if dela_monthly_tasks_ok((select tasks from monthly_terms where agreement_id = a.id)) is not null then return jsonb_build_object('ok', false, 'reason', 'monthly_tasks_needed'); end if;
    if v_role = 'attorney' and coalesce((p->>'recurring_consent')::boolean, false) is not true then return jsonb_build_object('ok', false, 'reason', 'recurring_consent_needed'); end if;
    if v_role = 'attorney' then update monthly_terms set consent_at = now(), consent_by = p_person, updated_at = now() where agreement_id = a.id; end if;
  end if;
  select * into av from agreement_versions where agreement_id = a.id and version = a.version;
  insert into agreement_signatures (agreement_id, version, role, person_id, typed_name, body_hash, ip, user_agent)
  values (a.id, a.version, v_role, p_person, left(trim(p->>'typed_name'), 200), av.body_hash, left(coalesce(p->>'ip', ''), 80), left(coalesce(p->>'user_agent', ''), 300))
  on conflict (agreement_id, version, role) do nothing;
  v_both := (select count(distinct role) from agreement_signatures where agreement_id = a.id and version = a.version) = 2;
  if not v_both then
    perform dela_engagement_notify(a.id, case when v_role = 'attorney' then 'freelancer' else 'attorney' end, 'Your signature is needed', 'The other person signed version ' || a.version || ' of the agreement. Review it and sign.', 's' || a.version);
    return jsonb_build_object('ok', true, 'both_signed', false);
  end if;
  -- Both signed this version: fees fixed and milestones set (only milestones not yet paid change in a change order)
  select coalesce(sum((x->>'amount_cents')::int), 0), count(*) into v_total, v_count from jsonb_array_elements(av.body->'milestones') x;
  -- The fee timing is fixed at the first signing, from the signed text; a change order never changes it
  v_timing := case when a.signed_at is not null then a.attorney_fee_timing
    when a.kind is distinct from 'monthly' and av.body->'fees'->>'attorney_fee_timing' = 'with_each_milestone' then 'with_each_milestone' else 'at_start' end;
  v_fee := greatest(round(v_total * (av.body->'fees'->>'attorney_bps')::int / 10000.0)::int, (av.body->'fees'->>'floor_cents')::int);
  v_flfee := case when coalesce((av.body->'fees'->>'bench_waiver')::boolean, false) then 0 else least(greatest(round(v_total * (av.body->'fees'->>'freelancer_bps')::int / 10000.0)::int, (av.body->'fees'->>'floor_cents')::int), v_total) end;
  v_left := v_flfee;
  for m in select x from jsonb_array_elements(av.body->'milestones') x order by (x->>'seq')::int loop
    v_i := v_i + 1;
    v_alloc := case when v_i = v_count then v_left else floor(v_flfee::numeric * (m->>'amount_cents')::int / v_total)::int end;
    v_left := v_left - v_alloc;
    insert into milestones (agreement_id, seq, title, amount_cents, freelancer_fee_cents, due_date, deliverables, from_version)
    values (a.id, (m->>'seq')::int, left(m->>'title', 200), (m->>'amount_cents')::int, v_alloc, nullif(m->>'due_date', '')::date, left(coalesce(m->>'deliverables', ''), 2000), a.version)
    on conflict (agreement_id, seq) do update set title = excluded.title, amount_cents = case when milestones.status in ('pending', 'awaiting_funding') then excluded.amount_cents else milestones.amount_cents end,
      freelancer_fee_cents = case when milestones.status in ('pending', 'awaiting_funding') then excluded.freelancer_fee_cents else milestones.freelancer_fee_cents end,
      due_date = excluded.due_date, deliverables = excluded.deliverables, from_version = excluded.from_version, updated_at = now();
  end loop;
  -- Milestones a change order removed (never paid ones only) are canceled
  update milestones set status = 'canceled', updated_at = now() where agreement_id = a.id and status in ('pending', 'awaiting_funding')
    and seq not in (select (x->>'seq')::int from jsonb_array_elements(av.body->'milestones') x);
  update agreements set status = case when status in ('signing', 'draft', 'sent') then 'signed' else status end, signed_at = coalesce(signed_at, now()), total_cents = v_total,
    attorney_fee_cents = case when attorney_fee_cents is null then v_fee else attorney_fee_cents end, freelancer_fee_cents = v_flfee, milestones = av.body->'milestones', updated_at = now()
  where id = a.id returning * into a;
  if v_timing = 'with_each_milestone' then
    -- Fees already charged on paid milestones stay. What is left of the total fee is spread over the unpaid milestones
    -- by amount, rounded down, with the leftover cents on the last unpaid one.
    select coalesce(sum(attorney_fee_cents), 0) into v_charged from milestones where agreement_id = a.id and period_id is null and status not in ('pending', 'awaiting_funding', 'canceled');
    v_rem := greatest(v_fee - v_charged, 0);
    select coalesce(sum(amount_cents), 0), count(*) into v_utot, v_ucount from milestones where agreement_id = a.id and period_id is null and status in ('pending', 'awaiting_funding');
    v_i := 0; v_left := v_rem;
    for mm in select * from milestones where agreement_id = a.id and period_id is null and status in ('pending', 'awaiting_funding') order by seq loop
      v_i := v_i + 1;
      v_alloc := case when v_i = v_ucount then v_left when v_utot > 0 then floor(v_rem::numeric * mm.amount_cents / v_utot)::int else 0 end;
      v_left := v_left - v_alloc;
      update milestones set attorney_fee_cents = v_alloc, updated_at = now() where id = mm.id;
    end loop;
    -- A payment that was started but not paid, and no longer matches its milestone, is closed; the next one is made fresh
    update payments p set status = 'canceled', updated_at = now() from milestones x
    where p.agreement_id = a.id and p.status = 'requires_payment' and x.id = p.milestone_id and x.status in ('pending', 'awaiting_funding') and p.amount_cents <> x.amount_cents + x.attorney_fee_cents;
    update agreements set attorney_fee_timing = v_timing, attorney_fee_cents = v_charged + case when v_ucount > 0 then v_rem else 0 end, updated_at = now() where id = a.id returning * into a;
  end if;
  perform dela_engagement_notify(a.id, 'both', case when a.version > 1 and a.started_at is not null then 'Change order signed' else 'Agreement signed' end,
    'You both signed version ' || a.version || '. ' || case when a.started_at is null then '' || dela_client_noun(a.attorney_org) || ' pays the first milestone and the platform fee; work starts when the payment is confirmed.' else 'The new version applies now.' end, 'signed' || a.version);
  return jsonb_build_object('ok', true, 'both_signed', true, 'attorney_fee_cents', a.attorney_fee_cents, 'freelancer_fee_cents', a.freelancer_fee_cents);
end $$;
revoke all on function dela_agreement_sign(uuid, text, uuid, jsonb) from public, anon, authenticated;

create or replace function dela_engagement_cancel(p_person uuid, p_side text, p_agreement uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare a agreements; v_role text := dela_agreement_role(p_person, p_side, p_agreement); v_started boolean; p payments; m milestones; v_n int := 0;
begin
  if not dela_agency_may_bind(p_person, p_side, p_agreement) then return jsonb_build_object('ok', false, 'reason', 'agency_managers_only'); end if;
  if v_role = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into a from agreements where id = p_agreement for update;
  if a.status = 'canceled' then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  if a.status = 'completed' then return jsonb_build_object('ok', false, 'reason', 'agreement_closed'); end if;
  if coalesce(trim(p_reason), '') = '' then return jsonb_build_object('ok', false, 'reason', 'say_why'); end if;
  if exists (select 1 from milestones x where x.agreement_id = a.id and x.status in ('submitted', 'changes_requested')) then return jsonb_build_object('ok', false, 'reason', 'under_review_open_dispute'); end if;
  if exists (select 1 from disputes d where d.agreement_id = a.id and d.status in ('notice', 'team_review')) then return jsonb_build_object('ok', false, 'reason', 'in_dispute'); end if;
  -- Work started: the freelancer started a milestone, or any milestone was submitted or accepted
  v_started := exists (select 1 from milestones x where x.agreement_id = a.id and (x.started_at is not null or x.status in ('accepted', 'changes_requested')));
  for p in select * from payments where agreement_id = a.id and status = 'succeeded' loop
    select * into m from milestones where id = p.milestone_id;
    if m.status in ('funded', 'in_progress') then
      insert into refunds (payment_id, agreement_id, milestone_id, amount_cents, fee_cents, reason, idem_key)
      values (p.id, a.id, m.id, m.amount_cents + case when a.attorney_fee_timing = 'with_each_milestone' or not v_started then p.fee_cents else 0 end,
        case when a.attorney_fee_timing = 'with_each_milestone' or not v_started then p.fee_cents else 0 end, 'Canceled: ' || left(p_reason, 200), 'refund:' || p.id::text)
      on conflict (idem_key) do nothing;
      update milestones set status = 'refunded', updated_at = now() where id = m.id;
      v_n := v_n + 1;
    end if;
  end loop;
  update milestones set status = 'canceled', updated_at = now() where agreement_id = a.id and status in ('pending', 'awaiting_funding');
  update payments set status = 'canceled', updated_at = now() where agreement_id = a.id and status in ('requires_payment', 'failed');
  update agreements set status = 'canceled', canceled_at = now(), cancel_reason = left(p_reason, 500), updated_at = now() where id = a.id;
  perform dela_engagement_notify(a.id, case when v_role = 'attorney' then 'freelancer' else 'attorney' end, 'Engagement canceled', 'The engagement was canceled: ' || left(p_reason, 300) || '. Accepted milestones stay paid; paid milestones not yet submitted are refunded to the attorney.', 'cancel' || a.id::text);
  return jsonb_build_object('ok', true, 'refunds', v_n, 'fee_refunded', (not v_started or a.attorney_fee_timing = 'with_each_milestone'));
end $$;
revoke all on function dela_engagement_cancel(uuid, text, uuid, text) from public, anon, authenticated;

create or replace function dela_claim_code_new(p_bd bigint, p_purpose text, p_email text, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare v_last timestamptz;
begin
  if p_purpose not in ('claim', 'remove') or coalesce(p_hash, '') = '' or coalesce(p_email, '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if exists (select 1 from claim_locks where bd_member_id = p_bd and until > now()) then return jsonb_build_object('ok', false, 'reason', 'too_many_tries'); end if;
  select max(sent_at) into v_last from claim_codes where bd_member_id = p_bd;
  if v_last is not null and v_last > now() - make_interval(secs => dela_int_setting('claim.resend_seconds', 60)) then return jsonb_build_object('ok', false, 'reason', 'too_soon'); end if;
  -- Step 155: at most claim.codes_per_day codes for one listing in a day, so nobody can keep emailing its owner
  if (select count(*) from claim_codes where bd_member_id = p_bd and sent_at > now() - interval '1 day') >= dela_int_setting('claim.codes_per_day', 5) then return jsonb_build_object('ok', false, 'reason', 'too_many_tries'); end if;
  -- A new code replaces the older ones
  update claim_codes set expires_at = least(expires_at, now()) where bd_member_id = p_bd and used_at is null;
  insert into claim_codes (bd_member_id, purpose, code_hash, email, expires_at)
  values (p_bd, p_purpose, p_hash, lower(p_email), now() + make_interval(mins => dela_int_setting('claim.code_minutes', 15)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_claim_code_new(bigint, text, text, text) from public, anon, authenticated;

create or replace function dela_claim_code_check(p_bd bigint, p_purpose text, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare c claim_codes; v_tries int;
begin
  if exists (select 1 from claim_locks where bd_member_id = p_bd and until > now()) then return jsonb_build_object('ok', false, 'reason', 'too_many_tries'); end if;
  select * into c from claim_codes where bd_member_id = p_bd and purpose = p_purpose and used_at is null order by sent_at desc limit 1;
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'no_code'); end if;
  if c.code_hash <> coalesce(p_hash, '') then
    update claim_codes set tries = tries + 1 where id = c.id returning * into c;
    -- Step 155: wrong tries count across every code sent for this listing in the wait time, so asking for a new code does not start the count again
    select coalesce(sum(tries), 0) into v_tries from claim_codes where bd_member_id = p_bd and sent_at > now() - make_interval(mins => dela_int_setting('claim.lock_minutes', 30));
    if v_tries >= dela_int_setting('claim.code_tries', 5) then
      insert into claim_locks (bd_member_id, until) values (p_bd, now() + make_interval(mins => dela_int_setting('claim.lock_minutes', 30)))
      on conflict (bd_member_id) do update set until = excluded.until;
      update claim_codes set expires_at = least(expires_at, now()) where bd_member_id = p_bd and used_at is null;
      perform dela_audit('system', null, 'claim_code_locked', 'bd_member', p_bd::text, jsonb_build_object('purpose', p_purpose));
      return jsonb_build_object('ok', false, 'reason', 'too_many_tries');
    end if;
    return jsonb_build_object('ok', false, 'reason', 'code_wrong');
  end if;
  if c.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'code_expired'); end if;
  return jsonb_build_object('ok', true, 'email', c.email);
end $$;
revoke all on function dela_claim_code_check(bigint, text, text) from public, anon, authenticated;

create or replace function dela_mcp_register(p_id text, p_name text, p_redirects jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare u text; v_list text[];
begin
  if jsonb_typeof(p_redirects) is distinct from 'array' or jsonb_array_length(p_redirects) = 0 or jsonb_array_length(p_redirects) > 10 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_redirect_uri');
  end if;
  for u in select jsonb_array_elements_text(p_redirects) loop
    if length(u) > 500 or not (u like 'https://%' or u like 'http://localhost:%' or u like 'http://127.0.0.1:%' or u like 'http://localhost/%' or u like 'http://127.0.0.1/%') or position('#' in u) > 0 or u ~ '[@\\[:space:][:cntrl:]]' then
      return jsonb_build_object('ok', false, 'reason', 'invalid_redirect_uri');
    end if;
    v_list := v_list || u;
  end loop;
  insert into mcp_clients (id, name, redirect_uris) values (p_id, left(coalesce(nullif(btrim(p_name), ''), 'An AI app'), 80), v_list);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_mcp_register(text, text, jsonb) from public, anon, authenticated;

create or replace function dela_mcp_auth_start(p_id text, p_client text, p_redirect text, p_challenge text, p_state text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare c mcp_clients;
begin
  select * into c from mcp_clients where id = p_client;
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'invalid_client'); end if;
  if not (p_redirect = any(c.redirect_uris)) or p_redirect ~ '[@\\[:space:][:cntrl:]]' then return jsonb_build_object('ok', false, 'reason', 'invalid_redirect_uri'); end if;
  if coalesce(length(p_challenge), 0) < 43 or length(p_challenge) > 128 then return jsonb_build_object('ok', false, 'reason', 'invalid_request'); end if;
  delete from mcp_auth_requests where expires_at < now() - interval '1 day';
  insert into mcp_auth_requests (id, client_id, redirect_uri, code_challenge, state, expires_at)
  values (p_id, p_client, p_redirect, p_challenge, left(coalesce(p_state, ''), 500), now() + interval '15 minutes');
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_mcp_auth_start(text, text, text, text, text) from public, anon, authenticated;

create or replace function dela_team_role(p_person uuid, p_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
  select coalesce((select case when a.assignee = p_person and dela_pb_role(p_person, a.org_id) is not null then 'assignee'
      when a.assigned_by = p_person and dela_pb_role(p_person, a.org_id) is not null then 'assigner'
      when dela_pb_rank(dela_pb_role(p_person, a.org_id)) >= 4 then 'assigner' else '' end
    from team_assignments a where a.id = p_id), '')
$$;
revoke all on function dela_team_role(uuid, uuid) from public, anon, authenticated;

create or replace function dela_team_list(p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
begin
  if not dela_switch_on('team_assignments', p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  return jsonb_build_object('ok', true, 'on', true,
    'mine', (select coalesce(jsonb_agg(dela_team_row(a, p_person) order by (a.status in ('done', 'declined', 'canceled')), a.due_date nulls last, a.created_at desc), '[]')
      from (select * from team_assignments t where t.assignee = p_person and dela_pb_role(p_person, t.org_id) is not null order by created_at desc limit 100) a),
    'given', (select coalesce(jsonb_agg(dela_team_row(a, p_person) order by (a.status <> 'submitted'), (a.status in ('done', 'declined', 'canceled')), a.due_date nulls last, a.created_at desc), '[]')
      from (select * from team_assignments t where t.assignee <> p_person and (t.assigned_by = p_person or dela_pb_rank(dela_pb_role(p_person, t.org_id)) >= 4) order by created_at desc limit 200) a));
end $$;
revoke all on function dela_team_list(uuid) from public, anon, authenticated;

create or replace function dela_draft_job_start(p_person uuid, p_side text, p_org uuid, p_request text, p_chat uuid, p_type text, p_title text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
declare j doc_draft_jobs; v_new boolean := false; v_secs int := dela_int_setting('documents.draft_job.timeout_seconds', 360); v_pb uuid;
begin
  if p_person is null or p_org is null or coalesce(p_request, '') = '' or p_side not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  -- Step 155: only in a workspace the person belongs to (their own, or one where they are an active member)
  if dela_pb_role(p_person, p_org) is null and not exists (select 1 from organizations o where o.id = p_org and o.owner_person_id = p_person)
    and not exists (select 1 from org_members om where om.org_id = p_org and om.person_id = p_person and om.status = 'active') then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into doc_draft_jobs (person_id, side, org_id, request_id, chat_id, doc_type, title, last_poll_at)
  values (p_person, p_side, p_org, left(p_request, 80), p_chat, left(coalesce(p_type, ''), 40), left(coalesce(p_title, ''), 200), now())
  on conflict (person_id, request_id) do nothing returning * into j;
  v_new := j.id is not null;
  if not v_new then
    select * into j from doc_draft_jobs where person_id = p_person and request_id = left(p_request, 80) for update;
    update doc_draft_jobs set last_poll_at = now() where id = j.id and status = 'working';
    perform dela_draft_job_expire(j.id);
    select * into j from doc_draft_jobs where id = j.id;
    if j.status = 'failed' and j.reason = 'timed_out' then
      -- The document of this request, written by this member in the job's own Library
      select id into v_pb from playbooks where org_id = j.org_id and request_id = j.request_id and created_by = j.person_id;
      if v_pb is not null then
        perform dela_draft_job_close(j.id, true, '', jsonb_build_object('ok', true, 'id', v_pb, 'duplicate', true, 'written_as', j.doc_type), true);
        select * into j from doc_draft_jobs where id = j.id;
      elsif j.late_until is not null and now() < j.late_until then
        update doc_draft_jobs set status = 'working', reason = '', finished_at = null, seen_at = null, last_poll_at = now() where id = j.id returning * into j;
        perform dela_job_enqueue('draft_job_check', jsonb_build_object('job_id', j.id), j.late_until + interval '5 seconds', 'draftjob:' || j.id::text || ':' || j.attempt || ':late', p_person);
      end if;
    end if;
    if j.status = 'failed' then
      update doc_draft_jobs set status = 'working', reason = '', result = null, playbook_id = null, attempt = attempt + 1, started_at = now(), finished_at = null,
        last_poll_at = now(), seen_at = null, notified_at = null, late_until = null, side = p_side, org_id = p_org, chat_id = p_chat,
        doc_type = left(coalesce(p_type, ''), 40), title = left(coalesce(p_title, ''), 200)
      where id = j.id returning * into j;
      v_new := true;
    end if;
  end if;
  if v_new then
    perform dela_job_enqueue('draft_job_check', jsonb_build_object('job_id', j.id), now() + make_interval(secs => v_secs + 5), 'draftjob:' || j.id::text || ':' || j.attempt, p_person);
  end if;
  return jsonb_build_object('ok', true, 'created', v_new, 'attempt', j.attempt,
    'job', dela_draft_job_json(j, true) || jsonb_build_object('estimate_seconds', dela_draft_job_estimate()));
end $$;
revoke all on function dela_draft_job_start(uuid, text, uuid, text, uuid, text, text) from public, anon, authenticated;
