-- Step 122d (docs/briefs/step-122d-tool-picker.md, Stacey 2026-12-13): a tool picker on the tools card of Ask Dela AI.
-- The attorney picks from the firm's own tools, the tool list by category and the help centers the Lawfecta Team
-- confirmed, searches them, or adds a tool that is not listed.
-- Behind its own switch, tool_picker, which starts OFF. It also needs tool_reading (the card it sits on).
-- Additive: one switch and two new functions. Safe to run twice.

insert into feature_switches (key, label, gate) values
  ('tool_picker', 'Ask Dela AI: pick the tools for a playbook from the firm''s tools and the tool list, search, "Add tool" (step 122d)', 'Stacey says who gets it (step 122d)')
on conflict (key) do nothing;

-- Who the picker reaches: the tool reading must reach them too. At "staff" the listed test accounts get it as well.
create or replace function dela_tool_picker_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_tool_reading_on(p_person)
    and (dela_switch_on('tool_picker', p_person)
      or ((select state from feature_switches where key = 'tool_picker') = 'staff' and dela_test_member(p_person)))
$$;
revoke all on function dela_tool_picker_on(uuid) from public, anon, authenticated;

-- What the picker lists for one attorney: the firm's own tools, the help centers the Team confirmed, and the active
-- tech catalog while that switch reaches them. Names, categories and public addresses only.
create or replace function dela_tool_pick_list(p_person uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_org uuid := dela_side_org(p_person, 'attorney');
begin
  if v_org is null then return jsonb_build_object('ok', false, 'reason', 'attorneys_only'); end if;
  if not dela_tool_picker_on(p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  return jsonb_build_object('ok', true, 'on', true, 'can_edit', dela_firm_role(p_person, v_org) in ('owner', 'manager'),
    'firm', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'read_state', t.read_state) order by lower(t.name)), '[]') from firm_tools t where t.org_id = v_org and t.status = 'active'),
    'ready', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'help_url', s.help_url) order by lower(s.name)), '[]') from tool_help_sources s where s.state = 'confirmed'),
    'catalog', case when dela_switch_on('tech_catalog', p_person)
      then (select coalesce(jsonb_agg(jsonb_build_object('name', c->>'name', 'category', c->>'category', 'website', c->>'website')), '[]') from jsonb_array_elements(dela_catalog_active()) c)
      else '[]'::jsonb end);
end $$;
revoke all on function dela_tool_pick_list(uuid) from public, anon, authenticated;
