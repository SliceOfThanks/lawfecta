-- Steps 109 and 110, Stacey 2026-12-09: "should be on for all members ... add helpcenter guide info". The guide
-- "DELA actions and your usage" now says where the count is: the box in the left menu, above "Settings", and under
-- "More" on a phone. Wording only. Each change is made once (only where the old words are still there), with a new
-- version in the guide's history, so the admin Help tab can show and restore it.
do $help110$
declare r record; v_changed boolean := false;
begin
  for r in select * from (values
    ($a$1. Open **Settings**, then **Subscription**, then **Usage & Limits**. Or open the **Usage** page.
$a$, $b$1. Look at the **DELA actions** box in the left menu, just above **Settings**. It shows the percentage you have used and the count for this month, for example "12 of 50 this month". On a phone, tap **More**: the box is at the top of the menu.
2. Click the box for the full picture. It opens **Settings**, then **Subscription**, then **Usage & Limits**. Attorneys can also open the **Usage** page.
$b$),
    ($a$2. Read the number of actions left and the date they reset.
3. Before you use$a$, $b$3. Read the number of actions left and the date they reset.
4. Before you use$b$),
    ($a$- Add your own OpenAI or Claude key: your requests then use your key and no DELA actions.
$a$, $b$- Watch the color of the box in the left menu: it turns yellow when you are close to your limit and red when this month's actions are used. It updates a moment after each use, with no need to reload the page.
- Attorney and freelancer workspaces each have their own count. The box shows the count of the workspace you are in.
- Add your own OpenAI or Claude key: your requests then use your key and no DELA actions.
$b$)
  ) as t(was, now_text) loop
    update help_articles set body = replace(body, r.was, r.now_text)
    where slug = 'dela-actions-and-usage' and position(r.was in body) > 0 and position(r.now_text in body) = 0;
    if found then v_changed := true; end if;
  end loop;
  if v_changed then
    update help_articles set version = version + 1, last_checked = current_date where slug = 'dela-actions-and-usage';
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'dela-actions-and-usage' on conflict do nothing;
  end if;
end $help110$;
