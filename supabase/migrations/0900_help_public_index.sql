-- The public list of help articles for the website's Help button (docs/briefs/help-index-for-help-hub.md, Stacey 2026-12-30).
-- The website widget "Lawfecta-Help-Hub" searches this list in the visitor's browser. It is read from help_articles,
-- the same table the Help Center reads, each time the list is asked for, so a new, renamed or unpublished article
-- shows in the list with no rebuild step. Anyone may read it, so it holds only what every member may read:
-- published articles whose feature is on for everyone. No body text, no member data, nothing from the admin area.
-- Additive only: two functions.

-- The heading an article sits under on the Help Center page (the same words as HC_GROUPS in app/dela-app.js;
-- tests/pw/help-test.js checks the two stay equal)
create or replace function dela_help_group_label(p_audience text, p_kind text) returns text language sql immutable set search_path = public, pg_temp as $$
  select case
    when p_kind = 'quick_start' then 'Start here'
    when p_kind = 'faq' then 'Questions and answers'
    else case p_audience when 'everyone' then 'For every member' when 'attorney' then 'For attorneys' when 'freelancer' then 'For freelancers'
      when 'agency_owner' then 'For agency owners' when 'agency_member' then 'For agency teams' else '' end end
$$;
revoke all on function dela_help_group_label(text, text) from public, anon, authenticated;
grant execute on function dela_help_group_label(text, text) to service_role;

-- Every article a member with no special access may read, in the order of the Help Center page. An article in draft,
-- or tied to a feature that is off or open only to the Lawfecta Team or the access list, is left out. While the Help
-- Center itself is not on for everyone the list is empty.
create or replace function dela_help_public_index() returns jsonb language sql stable set search_path = public, pg_temp as $$
  select case when (select s.state from feature_switches s where s.key = 'help_center') is distinct from 'everyone' then '[]'::jsonb
    else coalesce((
      select jsonb_agg(jsonb_build_object('slug', a.slug, 'title', a.title, 'summary', dela_help_fill(a.summary),
          'group', dela_help_group_label(a.audience, a.kind), 'screen', a.screen)
        order by case when a.kind = 'quick_start' then 0 when a.kind = 'faq' then 6
          else case a.audience when 'everyone' then 1 when 'attorney' then 2 when 'freelancer' then 3 when 'agency_owner' then 4 else 5 end end, a.sort, a.title)
      from help_articles a
      where a.status = 'published'
        and dela_help_group_label(a.audience, a.kind) <> ''
        and (a.switch_key is null or exists (select 1 from feature_switches s where s.key = a.switch_key and s.state = 'everyone'))), '[]'::jsonb) end
$$;
revoke all on function dela_help_public_index() from public, anon, authenticated;
grant execute on function dela_help_public_index() to service_role;
