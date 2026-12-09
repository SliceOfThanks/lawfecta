-- Stacey 2026-12: the picture in the guide "DELA actions and your usage" showed the old line at the bottom of the page.
-- The picture file is new (docs/images/help/dela-actions-and-usage/1.png, served with the code). This changes the words
-- under it, once, with a new version in the guide's history.
do $help110b$
begin
  update help_articles set body = replace(body, '![Usage shows actions left and the reset date](shot:dela-actions-and-usage/1.png)', '![The DELA actions box in the left menu, with Usage & Limits open behind it](shot:dela-actions-and-usage/1.png)'),
    version = version + 1, last_checked = current_date
  where slug = 'dela-actions-and-usage' and position('![Usage shows actions left and the reset date](shot:dela-actions-and-usage/1.png)' in body) > 0;
  if found then
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'dela-actions-and-usage' on conflict do nothing;
  end if;
end $help110b$;
