-- Step 117 (Stacey 2026-12-11): "Everywhere it says DELA on the website should say Dela AI so they know what it is."
-- The page code and the server say "Dela AI" from this release. This migration changes the wording that is stored in
-- the database: settings (labels, notes, units, text values), switches (labels, gates), help articles (with a version
-- line each), notices already in members' lists, and the words inside database functions.
-- Not touched: anything a member wrote (documents, messages, profiles, posts), agreements and signatures, the audit and
-- history tables, and names in code (dela_ functions, DELA-App style widget names, addresses, keys).
-- Safe to run twice: text that already says "Dela AI" does not match.

-- The same rules as tools/name_on_screen.py: the word on its own, never part of a name in code; "DELA Staging",
-- "DELA Live" and "DELA health report" keep the old word; "DELA's AI" and "DELA AI" become the name alone.
create or replace function dela_name_on_screen(t text) returns text language sql immutable set search_path = public, pg_temp as $f$
  select replace(replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(t, '(?<![A-Za-z0-9/._#-])DELA (Staging|Live|health report)\M', 'D' || chr(1) || 'ELA \1', 'g'),
        '(?<![A-Za-z0-9/._#-])DELA(''''s|''s|’s)?( own)? AI\M', 'Dela AI', 'g'),
      '(?<![A-Za-z0-9/._#-])DELA(?![A-Za-z0-9_])(?!-[A-Z])', 'Dela AI', 'g'),
    'D' || chr(1) || 'ELA', 'DELA'),
    -- One card title that would read badly
    'Which AI Dela AI uses', 'Which AI model Dela AI uses')
$f$;
revoke all on function dela_name_on_screen(text) from public, anon, authenticated;

do $name117$
declare r record; v_new text; n int := 0;
begin
  -- Settings and switches
  update settings set label = dela_name_on_screen(label) where label is distinct from dela_name_on_screen(label);
  update settings set note = dela_name_on_screen(note) where note is distinct from dela_name_on_screen(note);
  update settings set unit = dela_name_on_screen(unit) where unit is distinct from dela_name_on_screen(unit);
  update settings set value = dela_name_on_screen(value::text)::jsonb
  where jsonb_typeof(value) = 'string' and value::text is distinct from dela_name_on_screen(value::text);
  update feature_switches set label = dela_name_on_screen(label) where label is distinct from dela_name_on_screen(label);
  update feature_switches set gate = dela_name_on_screen(gate) where gate is distinct from dela_name_on_screen(gate);

  -- Help articles: the new words and one line in the article's history
  if to_regclass('public.help_articles') is not null then
    for r in select slug from help_articles
             where title is distinct from dela_name_on_screen(title) or summary is distinct from dela_name_on_screen(summary)
                or body is distinct from dela_name_on_screen(body) loop
      update help_articles set title = dela_name_on_screen(title), summary = dela_name_on_screen(summary),
        body = dela_name_on_screen(body), version = version + 1 where slug = r.slug;
      insert into help_article_versions (slug, version, snapshot, action)
      select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = r.slug on conflict do nothing;
    end loop;
  end if;

  -- Notices in members' lists. A message notice quotes what a member wrote, so it keeps its words.
  update notifications set title = dela_name_on_screen(title), body = dela_name_on_screen(body)
  where kind <> 'message' and (title is distinct from dela_name_on_screen(title) or body is distinct from dela_name_on_screen(body));

  -- The words inside database functions (messages, notice texts, labels they write)
  for r in select p.oid, pg_get_functiondef(p.oid) as def from pg_proc p
           join pg_namespace ns on ns.oid = p.pronamespace join pg_language l on l.oid = p.prolang
           where ns.nspname = 'public' and p.prokind = 'f' and l.lanname in ('sql', 'plpgsql') and p.proname <> 'dela_name_on_screen' loop
    v_new := dela_name_on_screen(r.def);
    if v_new is distinct from r.def then execute v_new; n := n + 1; end if;
  end loop;
  raise notice 'name on screen: % function(s) reworded', n;
end $name117$;
