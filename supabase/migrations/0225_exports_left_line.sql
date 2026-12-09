-- Step 105b: the "exports left" line under the export buttons (docs/briefs/step-105b-exports-left-line.md).
-- Each allowance in a member's entitlements says whether exports are counted right now (setting
-- exports.own_library_counts), so the page shows the line only while they are. Additive: one new key in the
-- entitlements answer, nothing removed; the server function is unchanged. Safe to run twice.
-- The wording change uses the 0099 pattern: pg_get_functiondef, replace, raise if nothing changed, execute
-- (pg_get_functiondef keeps the pinned search path).

do $mig$
declare v_src text; v_new text;
begin
  v_src := pg_get_functiondef('dela_entitlements(uuid,text)'::regprocedure);
  if position('''counted''' in v_src) > 0 then return; end if; -- already applied
  v_new := replace(v_src, '''shared'', w.who <> p_person,',
    '''shared'', w.who <> p_person, ''counted'', case when f.key in (''exports'', ''att.exports'') then coalesce((dela_setting(''exports.own_library_counts'') #>> ''{}'')::boolean, false) end,');
  if v_new = v_src then raise exception 'dela_entitlements changed; update 0225'; end if;
  execute v_new;
end $mig$;
