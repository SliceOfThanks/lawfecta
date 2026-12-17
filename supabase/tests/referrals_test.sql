-- Step 103 tests: Refer and earn (docs/briefs/step-7b-partnero-referrals.md). Run with tools/dbtest.sh.
-- The switch (off stores nothing), links per side, the invite page, claims and every refusal, the paid plan and the
-- hold, rewards once per side, the yearly cap, review past the daily limit, expiry, blocking, reversal, Partnero
-- for affiliates, credit corrections and who may do what. Everything runs in one transaction and is rolled back.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

create or replace function t_rpass(p_bd bigint, p_plan text, p_jti text, p_email text default null, p_reg timestamptz default now() - interval '2 days')
returns jsonb language sql as $$
  select jsonb_build_object('bd_member_id', p_bd, 'bd_plan_id', p_plan, 'name', 'Person ' || p_bd || ' Test', 'email', coalesce(p_email, p_bd || '@test.invalid'),
    'registered_at', p_reg, 'jti', p_jti, 'exp', extract(epoch from now() + interval '5 minutes')::bigint, 'token_hash', 'rh-' || p_jti, 'ip', '127.0.0.1', 'ua', 'test')
$$;

begin;
do $$
declare
  r jsonb; v jsonb; ann uuid; ben uuid; cat uuid; dan uuid; eve uuid; owner_id uuid; code_att text; code_fl text; rid bigint; i int; n int; bal bigint;
begin
  -- The website's plan numbers, as on the site (Free 3 and 5; paid 7, 8, 9, 12, 13, 14)
  update plans set bd_plan_id = null;
  update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code;
  insert into people (bd_member_id, display_name, email) values (77990, 'Owen Owner', 'owen103@login.invalid') returning id into owner_id;
  insert into staff_roles (person_id, role) values (owner_id, 'owner');

  -- Switch off: nobody gets a refer session, but the plan sighting is still recorded later
  update feature_switches set state = 'off' where key = 'referrals';
  r := dela_ref_start(t_rpass(77001, '3', 'r-1', 'Ann.Smith+x@gmail.com', now() - interval '200 days'));
  perform t_ok(r->>'reason' = 'off', 'switch off: the card stays hidden');
  perform t_ok(not exists (select 1 from people where bd_member_id = 77001), 'switch off: nothing about the member is stored');
  update feature_switches set state = 'staff' where key = 'referrals';
  r := dela_ref_start(t_rpass(77001, '3', 'r-1b', 'Ann.Smith+x@gmail.com', now() - interval '200 days'));
  perform t_ok(r->>'reason' = 'off' and not exists (select 1 from people where bd_member_id = 77001), 'Lawfecta Team only: other members are not stored either');
  update feature_switches set state = 'everyone' where key = 'referrals';

  -- Ann, a member for a long time (not on Dela AI's access list), opens the card
  r := dela_ref_start(t_rpass(77001, '3', 'r-2', 'Ann.Smith+x@gmail.com', now() - interval '200 days'));
  perform t_ok((r->>'ok')::boolean and r->>'route' = 'here', 'any BD member can open Refer and earn without the Dela AI access list');
  select id into ann from people where bd_member_id = 77001;
  perform t_ok(dela_session_resolve('rh-r-2') is null, 'a refer session cannot open the Dela AI app');
  perform t_ok((dela_ref_resolve('rh-r-2')->>'person_id')::uuid = ann, 'a refer session works for refer routes');
  perform t_ok(not (r->'data'->>'can_claim')::boolean, 'an existing member cannot claim an invite');
  r := dela_ref_start(t_rpass(77001, '3', 'r-2'));
  perform t_ok(r->>'reason' = 'pass_used', 'a pass works once');

  -- Ann picks both sides and gets two links
  perform t_ok(dela_ref_set_sides(ann, '[]'::jsonb)->>'reason' = 'pick_a_side', 'must pick a side');
  perform t_ok(dela_ref_set_sides(ann, '["judge"]'::jsonb)->>'reason' = 'bad_side', 'only attorney or freelancer');
  v := dela_ref_set_sides(ann, '["attorney", "freelancer"]'::jsonb);
  perform t_ok(jsonb_array_length(v->'data'->'codes') = 2, 'one link per side');
  perform dela_ref_set_sides(ann, '["attorney"]'::jsonb);
  perform t_ok((select count(*) from referral_codes where person_id = ann) = 2, 'picking again never makes extra codes or removes one');
  select code into code_att from referral_codes where person_id = ann and side = 'attorney';
  select code into code_fl from referral_codes where person_id = ann and side = 'freelancer';
  perform t_ok(code_att like 'ATT-%' and code_fl like 'FL-%', 'codes say their side');
  perform t_ok((v->'data'->'codes'->0->>'link') like '%/invite?ref=%', 'the link opens the invite page');

  -- The invite page shows only a first name
  v := dela_ref_lookup(lower(code_att));
  perform t_ok((v->>'ok')::boolean and v->>'name' = 'Person' and v->>'side' = 'attorney', 'invite page: first name and side only, any letter case');
  perform t_ok(dela_ref_lookup('ATT-ZZZZZZ')->>'reason' = 'unknown_code', 'a made-up code is refused');

  -- Ben joins (new member, free plan first) and claims Ann's attorney code for the freelancer side
  r := dela_ref_start(t_rpass(77002, '3', 'r-3', 'ben@test.invalid', now() - interval '1 day'));
  select id into ben from people where bd_member_id = 77002;
  perform t_ok((r->'data'->>'can_claim')::boolean, 'a new member may claim');
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', ben, 'code', code_att, 'side', 'judge'))->>'reason' = 'pick_a_side', 'claim needs a side');
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', ben, 'code', 'ATT-ZZZZZZ', 'side', 'freelancer'))->>'reason' = 'unknown_code', 'claim with a wrong code is refused');
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', ben))->>'reason' = 'no_code', 'claim needs a code');
  v := dela_ref_claim(jsonb_build_object('person_id', ben, 'code', code_att, 'side', 'freelancer', 'source', 'link'));
  perform t_ok((v->>'ok')::boolean and v->>'status' = 'pending', 'Ben claims Ann''s link');
  perform t_ok(v->'data'->'mine'->>'by' = 'Person' and not (v->'data'->>'can_claim')::boolean, 'Ben sees who invited him and cannot claim again');
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', ben, 'code', code_fl, 'side', 'freelancer'))->>'reason' = 'already_claimed', 'one referral per new member');
  perform t_ok(exists (select 1 from notifications where person_id = ann and kind = 'referral' and channel = 'email'), 'Ann is told by notice and email');
  select id into rid from referrals where referred_person_id = ben;
  perform t_ok((select count(*) from jsonb_array_elements(dela_ref_view(ann)->'made')) = 1, 'Ann sees Ben in her list');

  -- Misuse
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', ann, 'code', code_att, 'side', 'attorney'))->>'reason' in ('own_code', 'too_late'), 'Ann cannot claim her own code');
  update people set registered_at = now() - interval '1 day' where id = ann;
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', ann, 'code', code_att, 'side', 'attorney'))->>'reason' = 'own_code', 'own code refused even inside the window');
  update people set registered_at = now() - interval '200 days' where id = ann;
  perform dela_ref_start(t_rpass(77003, '3', 'r-4', 'annsmith@googlemail.com', now() - interval '1 day'));
  select id into cat from people where bd_member_id = 77003;
  v := dela_ref_claim(jsonb_build_object('person_id', cat, 'code', code_att, 'side', 'attorney'));
  perform t_ok((v->>'ok')::boolean and v->>'status' = 'review', 'a second account with the same mailbox (Gmail dots, +tag) is saved for a Lawfecta Team review, not refused: ' || v::text);
  perform t_ok((select reason from referrals where referred_person_id = cat) = 'same_mailbox', 'the review says why: same mailbox');
  perform t_ok(not exists (select 1 from credit_ledger l join referrals r on r.id = l.referral_id where r.referred_person_id = cat), 'nothing is credited while it waits');
  perform dela_ref_start(t_rpass(77004, '3', 'r-5', 'old@test.invalid', now() - interval '45 days'));
  select id into dan from people where bd_member_id = 77004;
  perform t_ok(dela_ref_claim(jsonb_build_object('person_id', dan, 'code', code_att, 'side', 'attorney'))->>'reason' = 'too_late', 'past the claim window is refused');

  -- Paid plan, then the hold
  perform dela_ref_seen(ben, '7');
  perform t_ok((select first_paid_seen_at is not null and status = 'pending' from referrals where id = rid), 'first paid sighting starts the wait');
  perform dela_ref_seen(ben, '7');
  perform t_ok((select status from referrals where id = rid) = 'pending', 'no reward before the hold ends');
  perform dela_ref_seen(ben, '3');
  perform t_ok((select first_paid_seen_at is null from referrals where id = rid), 'back on a free plan starts the wait again');
  perform dela_ref_seen(ben, '12');
  update referrals set first_paid_seen_at = now() - interval '31 days' where id = rid;
  -- Seen through a real sign in on the card, with the paid plan in the signed pass
  r := dela_ref_start(t_rpass(77002, '12', 'r-6', 'ben@test.invalid', now() - interval '1 day'));
  perform t_ok((select status from referrals where id = rid) = 'qualified', 'paid for 30 days: the referral counts');
  perform t_ok(dela_ref_balance(ann, 'attorney') = 2500 and dela_ref_balance(ann, 'freelancer') = 0, 'Ann gets credit on the side of the link she shared, and only there');
  perform t_ok(dela_ref_balance(ben, 'freelancer') = 2500 and dela_ref_balance(ben, 'attorney') = 0, 'Ben gets welcome credit on the side he picked');
  perform dela_ref_qualify(rid, null);
  perform dela_ref_seen(ben, '12');
  perform t_ok((select count(*) from credit_ledger where referral_id = rid) = 2, 'rewards are given once');
  perform t_ok(exists (select 1 from notifications where person_id = ben and title = 'Your welcome credit is ready'), 'Ben is told');
  perform t_ok(not dela_ref_paid_plan('3') and not dela_ref_paid_plan('5') and dela_ref_paid_plan('7') and dela_ref_paid_plan('14') and dela_ref_paid_plan('10'), 'paid means a website plan above Free, aliases included');
  perform t_ok(not dela_ref_paid_plan('6') and not dela_ref_paid_plan('') and not dela_ref_paid_plan('x1'), 'claim plans, nothing and junk are not paid');
  perform t_ok(not exists (select 1 from jobs where kind = 'partnero_sale'), 'no Partnero message for a member referral without an affiliate');

  -- The ledger cannot be edited
  begin
    update credit_ledger set amount_cents = 999999 where referral_id = rid;
    perform t_ok(false, 'ledger edit must fail');
  exception when others then
    perform t_ok(sqlerrm like 'append_only%', 'the credit ledger is append-only');
  end;

  -- Reverse: owner only, with a reason, new negative entries
  perform t_ok(dela_admin_referral_decide(owner_id, rid, 'reverse', '')->>'reason' = 'reason_needed', 'reversing needs a reason');
  perform t_ok((dela_admin_referral_decide(owner_id, rid, 'reverse', 'Refunded in BD')->>'ok')::boolean, 'owner reverses');
  perform t_ok(dela_ref_balance(ann, 'attorney') = 0 and dela_ref_balance(ben, 'freelancer') = 0, 'reversal brings both balances back to zero');
  perform t_ok((select count(*) from credit_ledger where referral_id = rid) = 4, 'reversal adds entries and keeps the originals');
  perform t_ok(dela_admin_referral_decide(owner_id, rid, 'reverse', 'again')->>'reason' = 'not_qualified', 'cannot reverse twice');

  -- Yearly cap per side
  update settings set value = '3000' where key = 'referrals.cap_cents_per_year';
  for i in 1..2 loop
    perform dela_ref_start(t_rpass(77100 + i, '7', 'r-cap-' || i, 'cap' || i || '@test.invalid', now() - interval '1 day'));
    perform dela_ref_claim(jsonb_build_object('person_id', (select id from people where bd_member_id = 77100 + i), 'code', code_att, 'side', 'attorney'));
    update referrals set first_paid_seen_at = now() - interval '40 days' where referred_person_id = (select id from people where bd_member_id = 77100 + i);
    perform dela_ref_seen((select id from people where bd_member_id = 77100 + i), '7');
  end loop;
  -- Earned this year: 2500 then reversed (net 0), then 2500, then capped at 500
  perform t_ok(dela_ref_balance(ann, 'attorney') = 3000, 'credit past the yearly cap is cut to what is left (' || dela_ref_balance(ann, 'attorney') || ')');
  perform t_ok(exists (select 1 from credit_ledger where person_id = ann and note = 'Cut to the yearly cap'), 'the cut is noted');
  update settings set value = '50000' where key = 'referrals.cap_cents_per_year';

  -- Many claims on one code in a day wait for review
  update settings set value = '3' where key = 'referrals.max_claims_per_code_per_day';
  perform dela_ref_start(t_rpass(77200, '3', 'r-many', 'many@test.invalid', now() - interval '1 day'));
  v := dela_ref_claim(jsonb_build_object('person_id', (select id from people where bd_member_id = 77200), 'code', code_att, 'side', 'attorney'));
  perform t_ok(v->>'status' = 'review', 'past the daily claim limit a claim waits for review');
  select id into rid from referrals where referred_person_id = (select id from people where bd_member_id = 77200);
  perform t_ok(dela_admin_referral_decide(owner_id, rid, 'approve', 'Checked, real person')->>'ok' = 'true', 'the Lawfecta Team approves it');
  perform t_ok((select status from referrals where id = rid) = 'pending', 'approved claims wait for a paid plan like any other');
  perform t_ok((dela_admin_referral_decide(owner_id, rid, 'reject', 'Duplicate account')->>'ok')::boolean, 'or rejects it');
  perform t_ok(dela_admin_referral_decide(owner_id, rid, 'qualify', 'x')->>'reason' = 'not_open', 'a rejected referral cannot be rewarded');
  update settings set value = '10' where key = 'referrals.max_claims_per_code_per_day';

  -- Expiry
  perform dela_ref_start(t_rpass(77300, '3', 'r-exp', 'exp@test.invalid', now() - interval '1 day'));
  eve := (select id from people where bd_member_id = 77300);
  v := dela_ref_claim(jsonb_build_object('person_id', eve, 'code', code_fl, 'side', 'freelancer'));
  perform t_ok((v->>'ok')::boolean, 'claim for expiry test: ' || v::text);
  update referrals set claimed_at = now() - interval '121 days' where referred_person_id = eve;
  perform t_ok(dela_ref_expire() >= 1, 'the worker expires old referrals');
  perform t_ok((select status from referrals where referred_person_id = eve) = 'expired', 'no paid plan in time: the referral expires');

  -- Blocking
  perform t_ok((dela_admin_referral_block(owner_id, 77001, true, 'Spam links')->>'ok')::boolean, 'block Ann');
  perform t_ok(dela_ref_lookup(code_att)->>'reason' = 'code_off', 'a blocked member''s link stops working');
  perform t_ok(dela_ref_set_sides(ann, '["attorney"]'::jsonb)->>'reason' = 'blocked', 'a blocked member cannot make links');
  perform dela_admin_referral_block(owner_id, 77001, false, 'Cleared');
  perform t_ok((dela_ref_lookup(code_att)->>'ok')::boolean, 'unblocked: link works again');

  -- Affiliate visit (Partnero) with sync on
  update settings set value = 'true' where key = 'referrals.partnero_sync';
  perform dela_ref_start(t_rpass(77400, '3', 'r-aff', 'aff@test.invalid', now() - interval '1 day'));
  v := dela_ref_claim(jsonb_build_object('person_id', (select id from people where bd_member_id = 77400), 'affiliate_key', 'blogger7'));
  perform t_ok(v->>'kind' = 'affiliate', 'an affiliate visit is linked');
  perform dela_ref_seen((select id from people where bd_member_id = 77400), '7');
  update referrals set first_paid_seen_at = now() - interval '31 days' where affiliate_key = 'blogger7';
  perform dela_ref_seen((select id from people where bd_member_id = 77400), '7');
  select id into rid from referrals where affiliate_key = 'blogger7';
  perform t_ok((select status from referrals where id = rid) = 'qualified' and not exists (select 1 from credit_ledger where referral_id = rid), 'affiliate referrals earn no member credit');
  perform t_ok(exists (select 1 from jobs where kind = 'partnero_sale' and idempotency_key = 'partnero_sale:' || rid), 'the first payment is queued for Partnero');
  v := dela_ref_partnero_load(rid);
  perform t_ok(v->>'customer_key' = 'bd-77400' and (v->>'amount_cents')::int = (select monthly_cents from plan_versions where plan_code = 'fl_plus' and status = 'approved')
    and (v->>'amount_cents')::int > 0, 'Partnero gets the website member and the plan''s monthly price in cents');
  perform dela_admin_referral_decide(owner_id, rid, 'reverse', 'Refunded');
  perform t_ok(exists (select 1 from jobs where kind = 'partnero_refund'), 'a reversal tells Partnero');
  update settings set value = 'false' where key = 'referrals.partnero_sync';

  -- Owner credit correction
  perform t_ok(dela_admin_credit_adjust(owner_id, 77002, 'freelancer', -100, 'test', 'k1')->>'reason' = 'below_zero', 'credit never goes below zero');
  perform t_ok((dela_admin_credit_adjust(owner_id, 77002, 'freelancer', 1000, 'Goodwill', 'k2')->>'ok')::boolean, 'owner adds credit');
  perform t_ok((dela_admin_credit_adjust(owner_id, 77002, 'freelancer', 1000, 'Goodwill', 'k2')->>'repeat')::boolean, 'the same correction twice is applied once');
  perform t_ok(dela_ref_balance(ben, 'freelancer') = 1000, 'balance after the correction');

  -- Only staff see the admin view; only owners reverse
  begin
    perform dela_admin_referrals(ben);
    perform t_ok(false, 'member must not see the admin view');
  exception when others then
    perform t_ok(sqlerrm like '%forbidden%', 'members cannot open the Referrals admin view');
  end;
  v := dela_admin_referrals(owner_id);
  perform t_ok(jsonb_array_length(v->'referrals') >= 5 and jsonb_array_length(v->'ledger') >= 6, 'the admin view lists referrals and credit entries');
  perform t_ok(exists (select 1 from audit_log where action = 'referral_reverse'), 'decisions are in the audit log');

  -- An app session works on the refer routes; a refer session never opens the app
  insert into sessions (token_hash, person_id, auth_version, expires_at, scope) values ('rh-app-ann', ann, (select auth_version from people where id = ann), now() + interval '1 hour', 'app');
  perform t_ok(dela_ref_resolve('rh-app-ann') is null, 'an app session of someone who may not open Dela AI is refused');
  update settings set value = '"everyone"' where key = 'access.mode';
  perform t_ok((dela_ref_resolve('rh-app-ann')->>'person_id')::uuid = ann, 'a Dela AI app session works on the Refer and earn page');
  update feature_switches set state = 'off' where key = 'referrals';
end $$;
rollback;
select 'referral tests passed' as result;
