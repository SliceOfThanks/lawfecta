-- Step 109e: the Library invite step (0297, 0298) reached the site just after the name step (0300), so its stored words
-- still carried the old name. This puts the name people read, "Dela AI", into them. On a new database it changes nothing.
-- Additive: no table, column or function changes. Safe to run again.
do $$
declare r record;
begin
  update settings set note = dela_name_on_screen(note)
  where key in ('playbooks.suggest_missing_max', 'library.invite_days', 'library.invites_waiting_max')
    and note is distinct from dela_name_on_screen(note);
  for r in select slug from help_articles
           where slug in ('invite-someone-to-your-library', 'library-roles')
             and (title is distinct from dela_name_on_screen(title) or summary is distinct from dela_name_on_screen(summary)
                  or body is distinct from dela_name_on_screen(body)) loop
    update help_articles set title = dela_name_on_screen(title), summary = dela_name_on_screen(summary),
      body = dela_name_on_screen(body), version = version + 1 where slug = r.slug;
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = r.slug on conflict do nothing;
  end loop;
end $$;
