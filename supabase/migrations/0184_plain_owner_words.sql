-- Fix (step 98 check, 2026-11-29): owner alerts written by the database said "Tell Claude" or "tell Claude" without
-- saying who that is. Stacey found it confusing. This rewrites those words inside the two functions that write them
-- (dela_code_end from 0171, dela_health_db from 0174), so new alerts say where to go. Alerts already sent keep their
-- text. Additive: no table, column or function is removed or renamed.
do $mig$
declare
  r record;
  v_def text;
  v_new text;
  v_n int := 0;
begin
  for r in
    select p.oid, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_language l on l.oid = p.prolang
    where n.nspname = 'public' and p.prokind = 'f' and l.lanname in ('plpgsql', 'sql') and p.proname like 'dela_%'
      and p.prosrc ~* 'tell claude'
  loop
    v_def := pg_get_functiondef(r.oid);
    v_new := replace(v_def, ' The site keeps running on the version it has. Tell Claude.',
      ' The site keeps running on the version it has. Open Claude Code (the Claude session that builds DELA for you) and paste this message.');
    v_new := replace(v_new, 'Open the admin area, Plans, and tell Claude.',
      'Open the admin area, Plans, then open Claude Code (the Claude session that builds DELA for you) and paste this message.');
    if v_new ~* 'tell claude' then raise exception '0184: % still says "tell Claude"; add its words here', r.proname; end if;
    if v_new <> v_def then
      execute v_new;
      v_n := v_n + 1;
    end if;
  end loop;
  if v_n = 0 then raise exception '0184: no function text was changed'; end if;
  raise notice '0184: wording updated in % functions', v_n;
end
$mig$;

