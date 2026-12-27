-- Step 134 (docs/briefs/step-134-sop-one-document.md, Stacey 2026-12-17): one process document, the SOP. Release 1:
-- the SOP page keeps seven sections on the page, the other parts become boxes under "Details" in "Ask Dela AI", the
-- swimlane chart is on SOPs, and "AI review" and "Checklist" become one "Review" tab.
-- Additive: one switch, off; one setting; one function. While the switch is at "staff" the listed test accounts get it
-- too, as with the swimlane chart (0392), so Stacey can check it as the test attorney. Safe to run twice.
insert into feature_switches (key, label, gate) values
  ('sop_one_document', 'One process document, the SOP: seven sections on the page, boxes under "Details", the swimlane chart on SOPs and one "Review" tab', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;

-- The same row, word for word, as config/decisions.json writes it into 0003
insert into settings (key, value, label, section, unit, status, source, note) values ('documents.sop_long_steps', '15'::jsonb, 'Steps in one SOP before Dela AI suggests splitting it', 'Library', 'steps', 'C', 'Stacey 2026-12-17 (step 134 brief, question 4: use your recommendations)', 'An SOP with more steps than this gets a suggestion in the Review tab to split it into SOPs in one Playbook. Advice only: it never blocks approval. With the setting missing the suggestion is not made.') on conflict (key) do nothing;

-- Who the new SOP page reaches: the switch, and at "staff" the listed test accounts as well
create or replace function dela_sop_one_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('sop_one_document', p_person)
    or ((select state from feature_switches where key = 'sop_one_document') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_sop_one_on(uuid) from public, anon, authenticated;

-- Whether an article's feature reaches this person (0392), now also for the article about the new SOP page
create or replace function dela_help_switch_on(p_key text, p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_key = 'swimlane_editor' then dela_swimlane_on(p_person)
              when p_key = 'sop_one_document' then dela_sop_one_on(p_person)
              else dela_switch_on(p_key, p_person) end
$$;
revoke all on function dela_help_switch_on(text, uuid) from public, anon, authenticated;
