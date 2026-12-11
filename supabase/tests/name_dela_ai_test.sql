-- Step 117: the name people read is "Dela AI". The stored wording was changed by 0268, and nothing brings the old word back.
begin;
do $$
declare n int; v text;
begin
  -- The rules of the helper, the same as tools/name_on_screen.py
  if dela_name_on_screen('Ask ' || 'DELA' || ' a question') <> 'Ask Dela AI a question' then raise exception 'name: the word alone is not renamed'; end if;  -- name-ok: the test feeds the old word in
  if dela_name_on_screen('DELA' || '''s AI is paused') <> 'Dela AI is paused' then raise exception 'name: a double AI is left'; end if;  -- name-ok: the test feeds the old word in
  if dela_name_on_screen('DELA' || ' AI credits') <> 'Dela AI credits' then raise exception 'name: a double AI is left (2)'; end if;  -- name-ok: the test feeds the old word in
  if dela_name_on_screen('DELA' || '''s check') <> 'Dela AI''s check' then raise exception 'name: the possessive is wrong'; end if;  -- name-ok: the test feeds the old word in
  v := 'the ' || 'DELA' || '-Claim widget, dela_admin_x, /dela?tab=ask, ' || 'DELA' || ' Staging, ' || 'DELA' || '_KEY';  -- name-ok: the test feeds the old word in
  if dela_name_on_screen(v) <> v then raise exception 'name: a name in code was changed: %', dela_name_on_screen(v); end if;
  if dela_name_on_screen('Dela AI is here') <> 'Dela AI is here' then raise exception 'name: running twice changes the text'; end if;

  -- Nothing stored for people to read holds the old word
  select count(*) into n from settings where coalesce(label, '') || ' ' || coalesce(note, '') || ' ' || coalesce(unit, '')
    is distinct from dela_name_on_screen(coalesce(label, '') || ' ' || coalesce(note, '') || ' ' || coalesce(unit, ''));
  if n > 0 then raise exception 'name: % setting label(s), note(s) or unit(s) still say the old name. Write Dela AI in the migration that adds them.', n; end if;
  select count(*) into n from settings where jsonb_typeof(value) = 'string' and value::text is distinct from dela_name_on_screen(value::text);
  if n > 0 then raise exception 'name: % setting text(s) still say the old name', n; end if;
  select count(*) into n from feature_switches where label || ' ' || coalesce(gate, '') is distinct from dela_name_on_screen(label || ' ' || coalesce(gate, ''));
  if n > 0 then raise exception 'name: % switch label(s) still say the old name. Write Dela AI in the migration that adds them.', n; end if;
  select count(*) into n from help_articles where title || summary || body is distinct from dela_name_on_screen(title || summary || body);
  if n > 0 then raise exception 'name: % help article(s) still say the old name', n; end if;
  select string_agg(p.proname, ', '), count(*) into v, n from pg_proc p
    join pg_namespace ns on ns.oid = p.pronamespace join pg_language l on l.oid = p.prolang
    where ns.nspname = 'public' and p.prokind = 'f' and l.lanname in ('sql', 'plpgsql') and p.proname <> 'dela_name_on_screen'
      and pg_get_functiondef(p.oid) is distinct from dela_name_on_screen(pg_get_functiondef(p.oid));
  if n > 0 then raise exception 'name: % database function(s) still say the old name (%). Write Dela AI in the migration that adds them.', n, v; end if;
end $$;
select 'name on screen tests passed' as result;
rollback;
