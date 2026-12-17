-- Step 109b review tests: the help update in 0237 changes the article "Find your way around the Library" only when
-- the Team has not edited it by hand in the admin Help tab, and an untouched article gets the new text with exactly
-- one new version line. Step 113: the article is revised a second time in 0246 (twelve areas); that update applies to
-- the created text and to the 0237 text, and never to a hand edit. Each case runs inside a transaction that is rolled
-- back. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

-- 1. Untouched: the article is put back to the text it was created with, then 0237 runs again.
begin;
create temp table t_help_before on commit drop as
  select a.version, (select count(*) from help_article_versions v where v.slug = a.slug) as lines, a.body as new_body
  from help_articles a where a.slug = 'find-your-way-around-the-library';
do $$
begin
  if (select count(*) from t_help_before) <> 1 then raise exception 'help seed: the article find-your-way-around-the-library is missing'; end if;
  update help_articles a set title = v.snapshot->>'title', summary = v.snapshot->>'summary', body = v.snapshot->>'body'
  from (select snapshot from help_article_versions where slug = 'find-your-way-around-the-library' and action = 'created'
        order by version limit 1) v
  where a.slug = 'find-your-way-around-the-library';
  if (select body from help_articles where slug = 'find-your-way-around-the-library') = (select new_body from t_help_before) then
    raise exception 'help seed: the created text should differ from the 0237 text';
  end if;
end $$;
\i supabase/migrations/0237_help_library_sources.sql
do $$
declare b record; a record; n int;
begin
  select * into b from t_help_before;
  select * into a from help_articles where slug = 'find-your-way-around-the-library';
  select count(*) into n from help_article_versions where slug = 'find-your-way-around-the-library';
  if a.body = b.new_body or a.body not like '%A firm starts with four areas%' then raise exception 'help seed: 0237 should write its own text, not the newest'; end if;
  if a.version <> b.version + 1 then raise exception 'help seed: version should go up by one, got % after %', a.version, b.version; end if;
  if n <> b.lines + 1 then raise exception 'help seed: expected exactly one new version line, got % after %', n, b.lines; end if;
  if not exists (select 1 from help_article_versions where slug = a.slug and version = a.version and action = 'saved'
                 and snapshot->>'body' = a.body) then
    raise exception 'help seed: the new version line should hold the new text';
  end if;
end $$;
-- Step 113: the second update (0246) finds the 0237 text and writes the twelve areas, with one more version line
\i supabase/migrations/0246_help_library_twelve_areas.sql
do $$
declare b record; a record; n int;
begin
  select * into b from t_help_before;
  select * into a from help_articles where slug = 'find-your-way-around-the-library';
  select count(*) into n from help_article_versions where slug = 'find-your-way-around-the-library';
  if a.body <> b.new_body or a.body not like '%A firm starts with twelve areas%' then raise exception 'help seed: an article with the 0237 text should get the twelve areas text'; end if;
  if a.version <> b.version + 2 or n <> b.lines + 2 then raise exception 'help seed: the second update should add exactly one version, got % after % (% lines after %)', a.version, b.version, n, b.lines; end if;
end $$;
\i supabase/migrations/0246_help_library_twelve_areas.sql
do $$
begin
  if (select version from help_articles where slug = 'find-your-way-around-the-library') <> (select version + 2 from t_help_before) then raise exception 'help seed: running 0246 twice should change nothing'; end if;
end $$;
rollback;

-- 1b. Step 113: still on the created text (0237 never applied its update): 0246 alone writes the twelve areas.
begin;
update help_articles a set title = v.snapshot->>'title', summary = v.snapshot->>'summary', body = v.snapshot->>'body'
from (select snapshot from help_article_versions where slug in ('find-your-way-around-the-library', 'choose-your-library-areas') and action = 'created') v
where a.slug = v.snapshot->>'slug';
\i supabase/migrations/0246_help_library_twelve_areas.sql
do $$
begin
  if (select body from help_articles where slug = 'find-your-way-around-the-library') not like '%A firm starts with twelve areas%' then raise exception 'help seed: the created text should get the twelve areas text'; end if;
  if (select body from help_articles where slug = 'choose-your-library-areas') not like '%Every firm starts with twelve areas, all turned on%' then raise exception 'help seed: choose-your-library-areas should get the twelve areas text'; end if;
end $$;
rollback;

-- 2. Edited by hand in the admin Help tab: the Team's text stays and no version line is added.
begin;
do $$
declare v_ver int; r jsonb; own uuid;
begin
  insert into people (bd_member_id, display_name, email) values (9109271, 'Hal Helpowner', 'hal@login.invalid') returning id into own;
  insert into staff_roles (person_id, role) values (own, 'owner');
  -- Back to the created text first, so only the hand edit can stop the update.
  update help_articles a set title = v.snapshot->>'title', summary = v.snapshot->>'summary', body = v.snapshot->>'body'
  from (select snapshot from help_article_versions where slug = 'find-your-way-around-the-library' and action = 'created'
        order by version limit 1) v
  where a.slug = 'find-your-way-around-the-library';
  select version into v_ver from help_articles where slug = 'find-your-way-around-the-library';
  r := dela_admin_help_save(own, 'find-your-way-around-the-library',
    (select to_jsonb(a) from help_articles a where a.slug = 'find-your-way-around-the-library')
      || jsonb_build_object('body', 'Our own words for the Library, written by the Team.'), v_ver);
  if not coalesce((r->>'ok')::boolean, false) then raise exception 'help seed: the hand edit was refused: %', r; end if;
end $$;
create temp table t_help_hand on commit drop as
  select a.version, a.title, a.summary, a.body, (select count(*) from help_article_versions v where v.slug = a.slug) as lines
  from help_articles a where a.slug = 'find-your-way-around-the-library';
\i supabase/migrations/0237_help_library_sources.sql
\i supabase/migrations/0246_help_library_twelve_areas.sql
do $$
declare b record; a record; n int;
begin
  select * into b from t_help_hand;
  if b.body <> 'Our own words for the Library, written by the Team.' then raise exception 'help seed: the hand edit did not save'; end if;
  select * into a from help_articles where slug = 'find-your-way-around-the-library';
  select count(*) into n from help_article_versions where slug = 'find-your-way-around-the-library';
  if a.body <> b.body or a.title <> b.title or a.summary <> b.summary then raise exception 'help seed: a hand-edited article was overwritten'; end if;
  if a.version <> b.version then raise exception 'help seed: a hand-edited article changed version'; end if;
  if n <> b.lines then raise exception 'help seed: a hand-edited article got a new version line'; end if;
end $$;
rollback;
