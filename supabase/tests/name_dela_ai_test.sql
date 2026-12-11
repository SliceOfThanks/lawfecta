-- step 120: the name people read is "Dela AI". The stored wording was changed by 0300, and nothing brings the old word back.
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
-- A second run changes nothing, and the records of what happened are left alone (AI review, issue 55)
do $$
declare v_p uuid;
begin
  insert into people (bd_member_id, display_name) values (9120001, 'Nora Namecheck') returning id into v_p;
  insert into notifications (person_id, kind, channel, dedupe_key, title, body) values
    (v_p, 'message', 'in_app', 'name-test-1', 'New message', 'She wrote: I like ' || 'DELA' || ' a lot'),  -- name-ok: the test feeds the old word in
    (v_p, 'document', 'in_app', 'name-test-2', 'DELA' || ' checked your document', 'DELA' || ' found two gaps.');  -- name-ok: the test feeds the old word in
end $$;
create temp table t_name_before on commit drop as
  select (select count(*) from audit_log) as audits, (select count(*) from help_article_versions) as lines,
         (select count(*) from settings_history) as history, (select sum(version) from help_articles) as versions,
         (select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.oid)) from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
            join pg_language l on l.oid = p.prolang where ns.nspname = 'public' and p.prokind = 'f' and l.lanname in ('sql', 'plpgsql')) as fns;
\i supabase/migrations/0300_name_dela_ai.sql
do $$
declare b record; n int; v text;
begin
  select * into b from t_name_before;
  select body into v from notifications where kind = 'message' and title = 'New message' and person_id = (select id from people where bd_member_id = 9120001);
  if v <> 'She wrote: I like ' || 'DELA' || ' a lot' then raise exception 'name: a message notice, which quotes a member, was changed: %', v; end if;  -- name-ok: the test feeds the old word in
  select title || ' | ' || body into v from notifications where kind = 'document' and person_id = (select id from people where bd_member_id = 9120001);
  if v <> 'Dela AI checked your document | Dela AI found two gaps.' then raise exception 'name: a notice in a member''s list was not renamed: %', v; end if;
  set constraints all immediate;
  if (select count(*) from audit_log) <> b.audits then raise exception 'name: a second run wrote to the audit log'; end if;
  if (select count(*) from settings_history) <> b.history then raise exception 'name: a second run wrote settings history'; end if;
  if (select count(*) from help_article_versions) <> b.lines or (select sum(version) from help_articles) <> b.versions then raise exception 'name: a second run gave a help article a new version'; end if;
  select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.oid)) into v from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    join pg_language l on l.oid = p.prolang where ns.nspname = 'public' and p.prokind = 'f' and l.lanname in ('sql', 'plpgsql');
  if v <> b.fns then raise exception 'name: a second run changed a database function'; end if;
end $$;
select 'name on screen tests passed' as result;
rollback;
