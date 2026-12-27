-- Step 152, fix 1 (AI review 152, "Should fix soon"; docs/briefs/step-152-attorney-profile-redesign.md).
--   1. Two counts of the new freelancer profile were typed in the code: how many work samples the Overview shows
--      before "View portfolio", and how many promotions the right column shows. They are settings now.
--   2. The four counts of the new profile can only be saved inside their range. The api showed one item when a value
--      was outside its range, without saying so; now such a value cannot be saved.
-- Additive: two settings, and checks put in front of what dela_admin_set_setting already does.
insert into settings (key, value, label, section, unit, status, source, note) values
  ('profile.overview_samples', '2'::jsonb, 'Freelancer profile, new design: how many work samples the Overview shows before "View portfolio"', 'Talent profile', 'samples', 'C', 'Stacey 2026-12-25 (step 152, AI review 152; suggested by Claude)', 'A whole number from 1 to 6. The Portfolio tab always shows every sample.'),
  ('profile.side_promotions', '2'::jsonb, 'Freelancer profile, new design: how many promotions the right column shows', 'Talent profile', 'promotions', 'C', 'Stacey 2026-12-25 (step 152, AI review 152; suggested by Claude)', 'A whole number from 1 to 4. The Promotions tab always shows every promotion.')
on conflict (key) do nothing;
update settings set note = 'A whole number from 1 to 6. The Services tab always shows every service.' where key = 'profile.overview_services';
update settings set note = 'A whole number from 1 to 4. The newest come first. The Articles tab always shows every article.' where key = 'profile.overview_articles';

-- The same way migrations 0620 and 0820 added theirs: the function as it stands now is read, the checks are put in
-- before anything is written, and every earlier check stays.
do $mig$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('dela_admin_set_setting'::regproc);
  if position('profile.side_promotions' in v_def) = 0 then
    v_new := replace(v_def, $r$  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$,
      $r$  if p_key in ('profile.overview_services', 'profile.overview_samples') and not coalesce((p_value #>> '{}') ~ '^[1-6]$', false) then
    return jsonb_build_object('ok', false, 'reason', 'bad_value', 'message', 'Enter a whole number from 1 to 6.'); end if;
  if p_key in ('profile.overview_articles', 'profile.side_promotions') and not coalesce((p_value #>> '{}') ~ '^[1-4]$', false) then
    return jsonb_build_object('ok', false, 'reason', 'bad_value', 'message', 'Enter a whole number from 1 to 4.'); end if;

  insert into settings_history (key, old_value, new_value, old_status, new_status, changed_by, reason)$r$);
    if v_new = v_def then raise exception 'dela_admin_set_setting: settings_history line not found'; end if;
    execute v_new;
  end if;
end $mig$;
