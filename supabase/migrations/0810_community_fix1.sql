-- Step 145 fix 1, after the check of release 76 (track A, 2026-12-24).
-- 1. The label list counted removed discussions: "Working together" still showed 1 after its only discussion was removed.
create or replace function dela_hub_labels(p_all boolean) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'sort', l.sort, 'hidden', l.hidden,
      'used', (select count(*) from community_topics t where t.label_id = l.id and t.status = 'open')) order by l.sort, lower(l.name)), '[]')
  from community_labels l where p_all or not l.hidden
$$;
revoke all on function dela_hub_labels(boolean) from public, anon, authenticated;
grant execute on function dela_hub_labels(boolean) to service_role;

-- 2. Stacey 2026-12-24: the Lawfecta Team may erase the kept earlier wording of an edited Community post ("Yes").
-- The setting was turned on by hand on the site that day; this makes every database start the same way.
update settings set value = 'true'::jsonb, status = 'C', source = 'Stacey 2026-12-24: the Lawfecta Team may erase earlier wording for good'
where key = 'community.edits_clear' and value = 'false'::jsonb;

-- 3. Stacey 2026-12-24: the Member Vaults are on beacon.by, not on Baseline. A database that still has the first
-- host list gets Beacon's; a list the Team changed is left alone. (On the site the setting was changed that day.)
update settings set value = '["beacon.by", "*.beacon.by"]'::jsonb, source = 'Stacey 2026-12-24: the Member Vaults are on beacon.by'
where key = 'community.vault_hosts' and value = '["baseline.is", "*.baseline.is"]'::jsonb;
update settings set label = replace(label, 'Baseline', 'Beacon'), note = replace(note, 'Baseline', 'Beacon')
where key in ('community.vault_hosts', 'community.vault_site_page', 'community.vault_height_px', 'community.vault_wait_seconds') and (label like '%Baseline%' or note like '%Baseline%');
