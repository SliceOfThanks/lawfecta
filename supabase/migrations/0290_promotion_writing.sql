-- Step 112 (docs/briefs/step-112-promotions-on-profile.md), Stacey 2026-12-10: freelancers and agencies add their
-- promotions from the Profile, the same way as community articles (step 0210). A promotion is a post of the website's
-- Promotion post type (bd.promotions_data_id, 7); DELA does not post it, it links to the website's own pages.
-- Who may add one: Stacey 2026-11-10 (Decision Sheet, trial.allowances): Promotions need Pro; Plus (7) and Free (3)
-- cannot, nor the attorney plans (5, 12, 13, 14). In DELA plans: fl_pro and fl_business.
-- The website connector reported on 2026-12-11 (read only): post type 7 "Promotion", data_filename promotions; a member
-- adds one at /account/promotions/add and sees, edits and deletes their own at /account/promotions/view. Plans that may
-- publish it: 8 Pro, 9 Agency Business, 10 Pro Founding Member, 11 Agency Business Lifetime, 18 and 19 (hidden test
-- plans). Plans that may not: 3, 4, 5, 6, 7, 12, 13, 14, 15, 16, 17 (Plus 7 has a stored limit but no permission).
-- Additive: one switch (off), four settings and one function; nothing removed or renamed. Safe to run twice.

insert into feature_switches (key, label, gate) values
  ('fl_promotions', '"Your promotions" on the Profile and the Promotions tab on the profile page (freelancers and agencies)', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('bd.promotions_write_path', '"/account/promotions/add"'::jsonb, 'Where "Add a promotion on the Lawfecta website" sends a freelancer', 'Community', '', 'C', 'Website connector 2026-12-11: data_filename promotions, the member dashboard''s add link', 'The website page where a member adds a Promotion post. Starts with a slash. Empty hides the button.'),
  ('bd.promotions_manage_path', '"/account/promotions/view"'::jsonb, 'Where "Manage my promotions" sends a freelancer on the website', 'Community', '', 'C', 'Website connector 2026-12-11: the member''s own Promotions list with edit and delete', 'The website page that lists a member''s own promotions with edit and delete. Starts with a slash. Empty hides the button.'),
  ('bd.promotions_plans', '["fl_pro", "fl_business"]'::jsonb, 'Freelancer plans that may add a promotion on the website', 'Community', 'plans', 'C', 'Stacey 2026-11-10 (BD plan settings) and the website connector 2026-12-11: Promotions on Pro (8), Agency Business (9), Pro Founding Member (10), Agency Business Lifetime (11); not on Free (3) or Plus (7)', 'Keep this the same as the website''s plan permissions for the Promotion post type. An empty list shows the button to every freelancer.'),
  ('bd.promotions_no_bd_plans', '[3, 4, 5, 6, 7, 12, 13, 14, 15, 16, 17]'::jsonb, 'Website plans that may NOT add a promotion', 'Community', 'website plan ids', 'C', 'Website connector 2026-12-11: the 11 plans without Promotion (post type 7) in their publish permissions', 'A freelancer whose website plan is on this list sees "comes with Pro or higher" and an upgrade button, whatever their DELA plan. Website plan ids, as numbers.')
on conflict (key) do nothing;

-- What the member may do with promotions: the two website links when their plan may add one, otherwise the lowest plan
-- that may (for "comes with Pro or higher"). The same rule as dela_article_links.
create or replace function dela_promotion_links(p_person uuid) returns jsonb language plpgsql stable as $$
declare
  v_plan text; v_allowed jsonb; v_blocked jsonb; v_web text; v_ok boolean; v_web_ok boolean; v_min text;
begin
  select plan_code into v_plan from side_profiles where person_id = p_person and side = 'freelancer';
  v_allowed := coalesce((select value from settings where key = 'bd.promotions_plans'), '[]'::jsonb);
  if jsonb_typeof(v_allowed) <> 'array' then v_allowed := '[]'::jsonb; end if;
  v_blocked := coalesce((select value from settings where key = 'bd.promotions_no_bd_plans'), '[]'::jsonb);
  if jsonb_typeof(v_blocked) <> 'array' then v_blocked := '[]'::jsonb; end if;
  -- The website plan the member last signed in with (every page load signs in afresh, so it is current)
  select a.detail->>'bd_plan_id' into v_web from audit_log a
  where a.actor_id = p_person and a.action = 'sign_in' and coalesce(a.detail->>'bd_plan_id', '') <> ''
  order by a.at desc, a.id desc limit 1;
  v_web_ok := v_web is null or not exists (select 1 from jsonb_array_elements_text(v_blocked) b where b = v_web);
  v_ok := v_plan is not null and (jsonb_array_length(v_allowed) = 0 or v_allowed ? v_plan) and v_web_ok;
  select name into v_min from plans where side = 'freelancer' and v_allowed ? code order by sort limit 1;
  return jsonb_build_object(
    'can_write', v_ok,
    'write', case when v_ok then dela_setting_text('bd.promotions_write_path', '') else '' end,
    'manage', case when v_ok then dela_setting_text('bd.promotions_manage_path', '') else '' end,
    'min_plan', case when v_ok then '' else coalesce(replace(v_min, 'Freelancer ', ''), '') end,
    'upgrade', case when v_ok then '' else dela_setting_text('usage.upgrade_url', '/account/upgrade') end);
end $$;
revoke all on function dela_promotion_links(uuid) from public, anon, authenticated;
grant execute on function dela_promotion_links(uuid) to service_role;
alter function dela_promotion_links(uuid) set search_path = public, extensions, pg_temp;
