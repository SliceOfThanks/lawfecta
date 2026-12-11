-- Step 112 tests (docs/briefs/step-112-promotions-on-profile.md): who may add a promotion on the website from the
-- Profile. Pro and Business may; Free and Plus see "Pro"; a website plan on bd.promotions_no_bd_plans (Free 3, Plus 7)
-- refuses whatever the Dela AI plan; an empty website address gives no link. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare pro uuid; bus uuid; plus uuid; fr uuid; att uuid; r jsonb;
begin
  insert into people (bd_member_id, display_name, email) values (99121, 'Pro Pia', 'pia112@login.invalid') returning id into pro;
  insert into people (bd_member_id, display_name, email) values (99122, 'Bus Ben', 'ben112@login.invalid') returning id into bus;
  insert into people (bd_member_id, display_name, email) values (99123, 'Plus Pat', 'pat112@login.invalid') returning id into plus;
  insert into people (bd_member_id, display_name, email) values (99124, 'Free Fay', 'fay112@login.invalid') returning id into fr;
  insert into people (bd_member_id, display_name, email) values (99125, 'Att Ann', 'ann112@login.invalid') returning id into att;
  perform dela_ensure_side(pro, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(bus, 'freelancer', 'fl_business', 'staff_grant');
  perform dela_ensure_side(plus, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(fr, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'staff_grant');

  perform t_ok((select state from feature_switches where key = 'fl_promotions') = 'off', 'the switch fl_promotions starts off');
  perform t_ok((select value from settings where key = 'bd.promotions_plans') = '["fl_pro", "fl_business"]'::jsonb, 'Pro and Business may add promotions');

  -- The website connector's addresses (2026-12-11)
  r := dela_promotion_links(pro);
  perform t_ok((r->>'can_write')::boolean and r->>'write' = '/account/promotions/add' and r->>'manage' = '/account/promotions/view' and r->>'min_plan' = '', 'Pro gets both links: ' || r::text);
  -- An empty address gives no link (its button is hidden)
  update settings set value = '""' where key = 'bd.promotions_manage_path';
  r := dela_promotion_links(pro);
  perform t_ok(r->>'write' = '/account/promotions/add' and r->>'manage' = '', 'an empty address gives no link: ' || r::text);
  update settings set value = '"/account/promotions/view"' where key = 'bd.promotions_manage_path';
  r := dela_promotion_links(bus);
  perform t_ok((r->>'can_write')::boolean and r->>'write' = '/account/promotions/add', 'Business gets the links');
  r := dela_promotion_links(plus);
  perform t_ok(not (r->>'can_write')::boolean and r->>'write' = '' and r->>'min_plan' = 'Pro' and r->>'upgrade' <> '', 'Plus: no link, "Pro" and an upgrade address: ' || r::text);
  r := dela_promotion_links(fr);
  perform t_ok(not (r->>'can_write')::boolean and r->>'min_plan' = 'Pro', 'Free: no link, "Pro"');
  r := dela_promotion_links(att);
  perform t_ok(not (r->>'can_write')::boolean and r->>'write' = '', 'an attorney with no freelancer side gets no link');

  -- Dela AI Pro given by the Team, but the website plan is Plus (7): the website would refuse, so no link
  insert into audit_log (actor_type, actor_id, action, detail) values ('member', pro, 'sign_in', '{"bd_plan_id": "7"}'::jsonb);
  r := dela_promotion_links(pro);
  perform t_ok(not (r->>'can_write')::boolean and r->>'write' = '' and r->>'min_plan' = 'Pro', 'website Plus refuses: ' || r::text);
  insert into audit_log (actor_type, actor_id, action, detail) values ('member', pro, 'sign_in', '{"bd_plan_id": "18"}'::jsonb);
  r := dela_promotion_links(pro);
  perform t_ok((r->>'can_write')::boolean, 'the hidden test account plan (18) may add');
  insert into audit_log (actor_type, actor_id, action, detail) values ('member', pro, 'sign_in', '{"bd_plan_id": "6"}'::jsonb);
  r := dela_promotion_links(pro);
  perform t_ok(not (r->>'can_write')::boolean, 'Claim Listing (6) may not');
  insert into audit_log (actor_type, actor_id, action, detail) values ('member', pro, 'sign_in', '{"bd_plan_id": "8"}'::jsonb);
  r := dela_promotion_links(pro);
  perform t_ok((r->>'can_write')::boolean, 'website Pro (8) may add again');
end $$;

rollback;
select 'promotion links tests passed';
