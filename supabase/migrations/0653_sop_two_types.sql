-- Step 134 release 2 (docs/briefs/step-134-sop-one-document.md, Parts B, E and F; Stacey 2026-12-17 and 2026-12-18).
-- A firm writes work down as an SOP or a Policy (and a Checklist). "Workflow" and the older "Playbook" type are no
-- longer offered: "New document", the type list and Dela AI stop making them. Documents of those types that exist
-- stay as they are and open as before (Stacey 2026-12-18: no automatic conversion). An older judgment document gets
-- "Change to an SOP". Created off; at 'staff' it also reaches the listed test accounts, as sop_one_document does.
insert into feature_switches (key, label, gate) values
  ('sop_two_types', 'SOP and Policy only: the two older document types are no longer offered, judgment guidance is an SOP, and Dela AI says the type before it writes', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

create or replace function dela_sop_two_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('sop_two_types', p_person)
    or ((select state from feature_switches where key = 'sop_two_types') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_sop_two_on(uuid) from public, anon, authenticated;

create or replace function dela_help_switch_on(p_key text, p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_key = 'swimlane_editor' then dela_swimlane_on(p_person)
              when p_key = 'sop_one_document' then dela_sop_one_on(p_person)
              when p_key = 'sop_two_types' then dela_sop_two_on(p_person)
              else dela_switch_on(p_key, p_person) end
$$;
revoke all on function dela_help_switch_on(text, uuid) from public, anon, authenticated;
