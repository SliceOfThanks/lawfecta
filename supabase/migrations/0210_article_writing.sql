-- "Write an article on the Lawfecta website" works again (Stacey 2026-12-01). The website's member dashboard
-- (/account/home) now sends members to /dela (DELA-No-Website-Dashboard), so the button that pointed there opened DELA.
-- The website connector found the real pages: a new Community Article (post type 15) starts at /account/articles/add,
-- the member's own articles are listed at /account/articles/view. Only some website plans may add one:
-- Freelancer Plus (7), Pro (8) and Business (9) yes; Freelancer Free (3) and the attorney plans no.
-- The button now shows only to a freelancer whose DELA plan is on that list AND whose website plan (read at each sign-in,
-- audit_log sign_in detail bd_plan_id) is not one the website refuses: 9 freelancers hold a plan given by the Lawfecta
-- Team in DELA while their website plan is Free (3). Anyone else sees which plan adds articles and a way to upgrade.
-- Additive: one setting value changed, two settings and one function added; nothing removed or renamed.

update settings set value = '"/account/articles/add"'::jsonb, status = 'C',
  source = 'Website connector 2026-12-01: the member dashboard''s own link to add a Community Article',
  updated_at = now(), version = version + 1
where key = 'bd.articles_write_path' and value = '"/account/home"'::jsonb;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('bd.articles_manage_path', '"/account/articles/view"'::jsonb, 'Where "Manage my articles" sends a freelancer on the website', 'Community', '', 'C', 'Website connector 2026-12-01', 'The website page that lists a member''s own articles with edit and delete. Starts with a slash. Empty hides the button.'),
  ('bd.articles_plans', '["fl_plus", "fl_pro", "fl_business"]'::jsonb, 'Freelancer plans that may write a community article on the website', 'Community', 'plans', 'C', 'Website connector 2026-12-01: Community Article can be added on Plus (7), Pro (8) and Business (9), not on Free (3)', 'Keep this the same as the website''s plan permissions for the Community Article post type. An empty list shows the button to every freelancer.')
,
  ('bd.articles_no_bd_plans', '[3, 5, 12, 13, 14]'::jsonb, 'Website plans that may NOT add a community article', 'Community', 'website plan ids', 'C', 'Website connector 2026-12-01: Free (3) and the attorney plans (5, 13, 12, 14) cannot add a Community Article', 'A freelancer whose website plan is on this list sees "comes with Plus or higher" and an upgrade button, whatever their DELA plan. Website plan ids, as numbers.')
on conflict (key) do nothing;

-- What the author of a profile may do with articles: the two website links when their plan may write, otherwise the
-- lowest plan that may (for "comes with Plus or higher").
create or replace function dela_article_links(p_person uuid) returns jsonb language plpgsql stable as $$
declare
  v_plan text; v_allowed jsonb; v_blocked jsonb; v_web text; v_ok boolean; v_web_ok boolean; v_min text;
begin
  select plan_code into v_plan from side_profiles where person_id = p_person and side = 'freelancer';
  v_allowed := coalesce((select value from settings where key = 'bd.articles_plans'), '[]'::jsonb);
  if jsonb_typeof(v_allowed) <> 'array' then v_allowed := '[]'::jsonb; end if;
  v_blocked := coalesce((select value from settings where key = 'bd.articles_no_bd_plans'), '[]'::jsonb);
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
    'write', case when v_ok then dela_setting_text('bd.articles_write_path', '') else '' end,
    'manage', case when v_ok then dela_setting_text('bd.articles_manage_path', '') else '' end,
    'min_plan', case when v_ok then '' else coalesce(replace(v_min, 'Freelancer ', ''), '') end,
    'upgrade', case when v_ok then '' else dela_setting_text('usage.upgrade_url', '/account/upgrade') end);
end $$;
revoke all on function dela_article_links(uuid) from public, anon, authenticated;
grant execute on function dela_article_links(uuid) to service_role;
alter function dela_article_links(uuid) set search_path = public, extensions, pg_temp;
