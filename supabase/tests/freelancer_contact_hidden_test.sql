-- Step 130g (Stacey 2026-12-21; AI review 142, tests 3): a freelancer's phone, website, booking link and LinkedIn
-- address stay in the system and reach no attorney and no public page. A freelancer whose profile holds all four is
-- found in Talent, opened by an attorney and opened on the public profile page: none of the four values is in any of
-- those answers. Fails the day a later change adds one of them. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare viewer uuid; fl uuid; t text; f text; pub text; v text;
begin
  update feature_switches set state = 'everyone' where key in ('talent_search', 'website_verified');
  update plans set bd_plan_id = null;
  update plans set bd_plan_id = x.bd from (values ('att_free',5),('att_plus',13),('att_pro',12),('att_business',14),('fl_free',3),('fl_plus',7),('fl_pro',8),('fl_business',9)) x(code, bd) where plans.code = x.code;
  insert into people (bd_member_id, display_name, email) values (99301, 'Vera Viewer', 'vera130g@login.invalid') returning id into viewer;
  perform dela_ensure_side(viewer, 'attorney', 'att_pro', 'staff_grant');
  perform dela_website_verified_put('[{"bd":99302,"plan":8,"verified":true,"active":true,"first_name":"Hidda","last_name":"Contact","email":"hidda130g@example.com","headline":"Paralegal for e-filing","summary":"Litigation support.","state":"TX","categories":[]}]', true);
  select id into fl from people where bd_member_id = 99302;
  update member_profiles set body = body || '{"phone":"555-0142-7788","website":"https://offplatform-site.example","booking_link":"https://book.offplatform-site.example/hidda","linkedin":"https://www.linkedin.com/in/offplatform-hidda"}'::jsonb
  where person_id = fl and side = 'freelancer';
  perform t_ok((select body->>'phone' from member_profiles where person_id = fl and side = 'freelancer') = '555-0142-7788', 'the four values are kept in the system');

  t := dela_talent_search(viewer, '{"limit": 50}')::text;
  f := dela_freelancer_profile(viewer, fl)::text;
  pub := dela_public_profile(99302)::text;
  perform t_ok(t like '%' || fl::text || '%', 'the freelancer is in the attorney''s Talent search');
  perform t_ok(f like '%Paralegal for e-filing%', 'the attorney opens the freelancer''s profile');
  perform t_ok(pub is not null and length(pub) > 2, 'the public profile page gets an answer');
  foreach v in array array['555-0142-7788', 'offplatform-site.example', 'offplatform-hidda'] loop
    perform t_ok(t not like '%' || v || '%', 'Talent search never carries ' || v);
    perform t_ok(f not like '%' || v || '%', 'the profile an attorney opens never carries ' || v);
    perform t_ok(pub not like '%' || v || '%', 'the public profile page never carries ' || v);
  end loop;
end $$;
rollback;
