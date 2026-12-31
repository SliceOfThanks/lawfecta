-- Step 155 tests (docs/briefs/step-155-community-blog-tab.md): what migration 0910 leaves. The switch community_blog
-- starts off, the two settings hold the blog's post type and its folder, the member articles keep their own post
-- type, and running the migration a second time changes nothing. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
declare who uuid;
begin
  -- The switch
  perform t_ok((select count(*) from feature_switches where key = 'community_blog') = 1, 'the switch community_blog exists, once');
  perform t_ok((select state from feature_switches where key = 'community_blog') = 'off', 'the switch community_blog starts off');
  perform t_ok((select label like 'Community, "Articles"%' and label like '%(step 155)' and btrim(gate) <> '' from feature_switches where key = 'community_blog'), 'it has a label that says where it shows and a line on what opens it');
  insert into people (bd_member_id, display_name, email) values (99551, 'Bea Blog', 'bea1551@login.invalid') returning id into who;
  perform t_ok(not dela_switch_on('community_blog', who), 'off: it is not on for a member');
  update feature_switches set state = 'everyone' where key = 'community_blog';
  perform t_ok(dela_switch_on('community_blog', who), 'set to everyone: it is on for a member');
  update feature_switches set state = 'off' where key = 'community_blog';
  delete from people where id = who;

  -- The two settings
  perform t_ok((select value from settings where key = 'bd.blog_data_id') = '14'::jsonb, 'bd.blog_data_id is 14, the website''s blog post type');
  perform t_ok(dela_int_setting('bd.blog_data_id', 0) = 14, 'and it reads as a whole number');
  perform t_ok((select value from settings where key = 'community.blog_path') = '"blog"'::jsonb, 'community.blog_path is "blog"');
  perform t_ok((select count(*) from settings where key in ('bd.blog_data_id', 'community.blog_path') and section = 'Community' and status = 'C' and btrim(label) <> '' and btrim(source) <> '' and btrim(note) <> '') = 2,
    'both sit in the Community section with a label, a source and a note');
  -- The member articles are another post type and keep it
  perform t_ok((select value from settings where key = 'bd.articles_data_id') = '15'::jsonb and (select value from settings where key = 'bd.articles_data_id') <> (select value from settings where key = 'bd.blog_data_id'),
    'the community articles of members keep their own post type (15), which is not the blog''s');
end $$;

-- Running the migration again changes nothing: not the switch's state, and not a value Stacey has set since
update feature_switches set state = 'everyone' where key = 'community_blog';
update settings set value = '0'::jsonb where key = 'bd.blog_data_id';
update settings set value = '"articles"'::jsonb where key = 'community.blog_path';
create temp table t_blog_before as
  select (select to_jsonb(f) from feature_switches f where key = 'community_blog') sw, (select jsonb_agg(to_jsonb(s) order by s.key) from settings s where key in ('bd.blog_data_id', 'community.blog_path')) st,
    (select count(*) from feature_switches) n_sw, (select count(*) from settings) n_st;
\i supabase/migrations/0910_community_blog.sql
do $$
begin
  perform t_ok((select b.sw = (select to_jsonb(f) from feature_switches f where key = 'community_blog') from t_blog_before b), 'a second run leaves the switch as it was, turned on included');
  perform t_ok((select b.st = (select jsonb_agg(to_jsonb(s) order by s.key) from settings s where key in ('bd.blog_data_id', 'community.blog_path')) from t_blog_before b), 'a second run leaves the two settings as they were, changed values included');
  perform t_ok((select b.n_sw = (select count(*) from feature_switches) and b.n_st = (select count(*) from settings) from t_blog_before b), 'a second run adds no row');
end $$;
drop table t_blog_before;
update feature_switches set state = 'off' where key = 'community_blog';
update settings set value = '14'::jsonb where key = 'bd.blog_data_id';
update settings set value = '"blog"'::jsonb where key = 'community.blog_path';

select 'community blog tests passed';
