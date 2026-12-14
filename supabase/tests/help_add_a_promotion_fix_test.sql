-- Fix test (Stacey's step 112b check, 2026-12-14, step 15): an "Add a promotion" article that still has the old
-- website wording is replaced with the Dela AI steps; an article the Lawfecta Team edited is left alone.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare n integer; b text; v integer; team uuid;
begin
  insert into people (bd_member_id, display_name, email) values (99630, 'Team Tia', 'tia630@login.invalid') returning id into team;
  update help_articles set body = 'Old text. 2. Click **Add a promotion on the Lawfecta website**. The website opens in a new tab.', updated_by = null
  where slug = 'add-a-promotion';
  select version into v from help_articles where slug = 'add-a-promotion';
  n := dela_help_fix_add_a_promotion();
  perform t_ok(n = 1, 'the old website wording is replaced');
  select body into b from help_articles where slug = 'add-a-promotion';
  perform t_ok(b not like '%Add a promotion on the Lawfecta website**%', 'no website button left in the article');
  perform t_ok(b like '%click **Promotions** in **Profile sections**%', 'the article has the Dela AI steps');
  perform t_ok((select version from help_articles where slug = 'add-a-promotion') = v + 1, 'a new version is recorded');
  perform t_ok(exists (select 1 from help_article_versions where slug = 'add-a-promotion' and version = v + 1), 'the version history has the new text');
  perform t_ok(dela_help_fix_add_a_promotion() = 0, 'running it again changes nothing');

  update help_articles set body = 'Team text with **Add a promotion on the Lawfecta website**.', updated_by = team
  where slug = 'add-a-promotion';
  perform t_ok(dela_help_fix_add_a_promotion() = 0, 'an article the Team edited is left alone');
end $$;

rollback;
