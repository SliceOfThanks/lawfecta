-- Step 126 (docs/briefs/step-126-swimlane-editor.md, Stacey 2026-12-14): the swimlane chart editor reaches the listed
-- test accounts too while its switch, swimlane_editor, is at "staff", as the tool picker does (step 122d, 0380), so
-- Stacey can check the chart as the test attorney. At "list" and "everyone" nothing changes; at "off" nobody gets it.
-- The Help Center article for the chart (0391, switch swimlane_editor) follows the same rule, so a test account that
-- sees the editor also sees its guide.
-- Additive: two new functions, and the Help Center's two checks (0178) unchanged but for the switch. Safe to run twice.

-- Who the swimlane editor reaches: the switch, and at "staff" the listed test accounts as well
create or replace function dela_swimlane_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('swimlane_editor', p_person)
    or ((select state from feature_switches where key = 'swimlane_editor') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_swimlane_on(uuid) from public, anon, authenticated;

-- Whether an article's feature reaches this person: its switch, and for the swimlane article whoever the editor reaches
create or replace function dela_help_switch_on(p_key text, p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_key = 'swimlane_editor' then dela_swimlane_on(p_person) else dela_switch_on(p_key, p_person) end
$$;
revoke all on function dela_help_switch_on(text, uuid) from public, anon, authenticated;

-- An article shows to a member when it is published, its audience fits, and its feature reaches them (as in 0178,
-- with dela_help_switch_on for the switch)
create or replace function dela_help_visible(p_person uuid, p_side text, a help_articles) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select a.status = 'published' and dela_help_audience_ok(p_person, p_side, a.audience)
    and (a.switch_key is null or dela_help_switch_on(a.switch_key, p_person))
$$;

-- One article, as in 0178; its feature check is dela_help_switch_on
create or replace function dela_help_get(p_person uuid, p_side text, p_slug text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare a help_articles;
begin
  if not dela_switch_on('help_center', p_person) then return jsonb_build_object('ok', false, 'reason', 'help_off'); end if;
  select * into a from help_articles where slug = lower(left(coalesce(p_slug, ''), 80));
  if a.slug is null or a.status <> 'published' or (a.switch_key is not null and not dela_help_switch_on(a.switch_key, p_person)) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if not dela_help_audience_ok(p_person, p_side, a.audience) then
    return jsonb_build_object('ok', false, 'reason', 'other_side', 'audience', a.audience, 'for', dela_help_audience_label(a.audience),
      'other_side', case when a.audience = 'attorney' then 'attorney' when a.audience in ('freelancer', 'agency_owner', 'agency_member') then 'freelancer' else '' end);
  end if;
  return jsonb_build_object('ok', true, 'article', dela_help_card(a, p_person, p_side) || jsonb_build_object(
    'body', dela_help_fill(a.body), 'version', a.version, 'last_checked', a.last_checked,
    'answered', exists (select 1 from help_feedback f where f.slug = a.slug and f.version = a.version and f.person_id = p_person),
    -- The articles this one links to that the member may open; a link to any other shows as plain words
    'links', coalesce((select jsonb_agg(r.slug) from help_articles r
      where position('(help:' || r.slug || ')' in a.body) > 0 and dela_help_visible(p_person, p_side, r)), '[]'::jsonb),
    'related', coalesce((select jsonb_agg(dela_help_card(r, p_person, p_side) order by r.sort, r.title)
      from help_articles r where r.slug <> a.slug and dela_help_visible(p_person, p_side, r)
        and (r.screen = a.screen and a.screen <> '' or position('(help:' || r.slug || ')' in a.body) > 0)), '[]'::jsonb)));
end $$;
