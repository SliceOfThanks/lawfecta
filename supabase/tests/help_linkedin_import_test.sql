-- Step 141 tests (docs/briefs/step-141-import-from-linkedin.md): the two Help Center guides "Fill your profile from
-- LinkedIn" that migration 0714 adds, one for freelancers and one for attorneys. They are tied to the switch
-- linkedin_import: a member sees a guide only on their own side and only while the switch is on for them, a link to it
-- from another guide is plain words until then, every number in them is read from settings, and 0714 is safe to run
-- twice and never overwrites a guide the Lawfecta Team has changed. Everything is rolled back. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

-- 1. What 0714 wrote
select t_ok((select count(*) from help_articles where slug in ('import-from-linkedin', 'import-from-linkedin-attorney')
    and switch_key = 'linkedin_import' and status = 'published' and kind = 'article' and screen = 'profile' and version = 1
    and title = 'Fill your profile from LinkedIn') = 2,
  'both guides are on the site, published, tied to the switch linkedin_import, at version 1');
select t_ok((select audience from help_articles where slug = 'import-from-linkedin') = 'freelancer'
  and (select audience from help_articles where slug = 'import-from-linkedin-attorney') = 'attorney',
  'one guide is for freelancers and one for attorneys');
select t_ok((select count(*) from help_article_versions where slug in ('import-from-linkedin', 'import-from-linkedin-attorney') and action = 'created' and version = 1) = 2
  and (select count(*) from help_article_versions where slug in ('import-from-linkedin', 'import-from-linkedin-attorney')) = 2,
  'each guide has exactly one line in its history, the text it was created with');
select t_ok(exists (select 1 from feature_switches where key = 'linkedin_import'), 'the switch the guides wait on exists (migration 0713)');

-- 2. The words that must be right on each side
select t_ok((select body from help_articles where slug = 'import-from-linkedin') like '%**Import from LinkedIn**%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%An import does not start it and does not pass it.%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%**This is my own LinkedIn profile**%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%**Use this file anyway**%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%Paste the text instead%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%Nothing is saved until you click **Save changes**%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%**It has no client information**%'
  and (select body from help_articles where slug = 'import-from-linkedin') like '%The file is read and not kept.%',
  'the freelancer guide names the button, the name tick, the resume button, the phone way, the save rule and that the import is apart from the LinkedIn check');
select t_ok((select body from help_articles where slug = 'import-from-linkedin-attorney') like '%Your license, your bar number and the states you are licensed in.%'
  and (select body from help_articles where slug = 'import-from-linkedin-attorney') like '%Nothing is saved until you click the Save button on your profile.%'
  and (select body from help_articles where slug = 'import-from-linkedin-attorney') like '%The file is read and not kept.%'
  and (select body from help_articles where slug = 'import-from-linkedin-attorney') not like '%Services%'
  and (select body from help_articles where slug = 'import-from-linkedin-attorney') not like '%Get started%',
  'the attorney guide says the license, bar number and states are never filled, and has nothing from the freelancer side');
select t_ok((select count(*) from help_articles where slug in ('import-from-linkedin', 'import-from-linkedin-attorney')
    and body like '%{num:profile.import_free}%' and body like '%{num:ai.credits.profile_import}%' and body like '%{num:profile.import_per_day}%'
    and body like '%{num:profile.import_max_mb} MB%' and body like '%{num:profile.import_max_pages} pages%') = 2,
  'the free imports, the cost, the day limit and the file limits are read from settings in both guides');
select t_ok((select count(*) from help_articles where slug in ('import-from-linkedin', 'import-from-linkedin-attorney')
    and body ~ '[0-9]+ (MB|pages|Dela AI actions|times in 24 hours|imports in 24 hours)') = 0,
  'no limit or cost is typed in by hand');

-- 3. Who sees them: the member's side, and only while the switch is on
do $$
declare att uuid; fl uuid; r jsonb; a jsonb; keys text[] := array['profile.import_free', 'ai.credits.profile_import', 'profile.import_per_day', 'profile.import_max_mb', 'profile.import_max_pages']; k text;
begin
  insert into people (bd_member_id, display_name, email) values (99141001, 'Ana Attorney', 'ana141@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99141002, 'Finn Freelancer', 'finn141@login.invalid') returning id into fl;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  update feature_switches set state = 'everyone' where key in ('help_center', 'profiles', 'profile_menu', 'attorney_verification');

  update feature_switches set state = 'off' where key = 'linkedin_import';
  perform t_ok(dela_help_get(fl, 'freelancer', 'import-from-linkedin')->>'reason' = 'not_found', 'switch off: a freelancer cannot open the guide');
  perform t_ok(dela_help_get(att, 'attorney', 'import-from-linkedin-attorney')->>'reason' = 'not_found', 'switch off: an attorney cannot open the guide');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' like 'import-from-linkedin%')
    and not exists (select 1 from jsonb_array_elements(dela_help_list(att, 'attorney', '')->'articles') x where x->>'slug' like 'import-from-linkedin%'),
    'switch off: neither guide is in the Help Center list');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', 'LinkedIn PDF')->'articles') x where x->>'slug' like 'import-from-linkedin%'),
    'switch off: a search does not find it');
  r := dela_help_get(fl, 'freelancer', 'profile-menu');
  perform t_ok((r->>'ok')::boolean and not exists (select 1 from jsonb_array_elements(r->'article'->'related') x where x->>'slug' = 'import-from-linkedin'),
    'switch off: "Find your way around your Profile" does not offer the guide under Related');
  perform t_ok(dela_help_for_screen(fl, 'freelancer', 'profile')->'screens'->>'profile' <> 'import-from-linkedin', 'switch off: the Profile page''s guide is not this one');

  update feature_switches set state = 'everyone' where key = 'linkedin_import';
  r := dela_help_get(fl, 'freelancer', 'import-from-linkedin');
  perform t_ok((r->>'ok')::boolean and r->'article'->>'title' = 'Fill your profile from LinkedIn', 'switch on: a freelancer opens the guide: ' || left(r::text, 200));
  perform t_ok(r->'article'->>'body' not like '%{num:%' and r->'article'->>'body' not like '%(see Settings)%',
    'every number in the freelancer guide is filled from a setting that exists');
  foreach k in array keys loop
    perform t_ok(dela_setting_text(k, '') ~ '^[0-9]+$', 'the setting ' || k || ' exists and is a number (migration 0713)');
  end loop;
  perform t_ok(r->'article'->>'body' like '%up to ' || dela_setting_text('profile.import_per_day', '') || ' times in 24 hours%'
    and r->'article'->>'body' like '%a PDF of up to ' || dela_setting_text('profile.import_max_mb', '') || ' MB and ' || dela_setting_text('profile.import_max_pages', '') || ' pages%'
    and r->'article'->>'body' like '%each import uses ' || dela_setting_text('ai.credits.profile_import', '') || ' Dela AI actions%'
    and r->'article'->>'body' like '%Free imports for each workspace: ' || dela_setting_text('profile.import_free', '') || '.%',
    'the guide shows the numbers the settings hold');
  a := dela_help_get(att, 'attorney', 'import-from-linkedin-attorney');
  perform t_ok((a->>'ok')::boolean and a->'article'->>'body' not like '%{num:%' and a->'article'->>'body' not like '%(see Settings)%', 'switch on: an attorney opens their guide, numbers filled');
  -- The sides never mix
  perform t_ok(dela_help_get(att, 'attorney', 'import-from-linkedin')->>'reason' = 'other_side', 'an attorney is told the freelancer guide is for the other side');
  perform t_ok(dela_help_get(fl, 'freelancer', 'import-from-linkedin-attorney')->>'reason' = 'other_side', 'a freelancer is told the attorney guide is for the other side');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' = 'import-from-linkedin-attorney')
    and exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' = 'import-from-linkedin')
    and not exists (select 1 from jsonb_array_elements(dela_help_list(att, 'attorney', '')->'articles') x where x->>'slug' = 'import-from-linkedin')
    and exists (select 1 from jsonb_array_elements(dela_help_list(att, 'attorney', '')->'articles') x where x->>'slug' = 'import-from-linkedin-attorney'),
    'switch on: each side lists its own guide and not the other side''s');
  -- The guides of the Profile page offer it under Related without a change to their text
  r := dela_help_get(fl, 'freelancer', 'profile-menu');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'article'->'related') x where x->>'slug' = 'import-from-linkedin'),
    'switch on: "Find your way around your Profile" offers the guide under Related');
  a := dela_help_get(att, 'attorney', 'verify-your-license');
  perform t_ok(exists (select 1 from jsonb_array_elements(a->'article'->'related') x where x->>'slug' = 'import-from-linkedin-attorney'),
    'switch on: "Verify your bar license" offers the attorney guide under Related');
  -- It never takes the place of the Profile page's own guide ("Help" and "Learn more" on that page)
  perform t_ok(dela_help_for_screen(fl, 'freelancer', 'profile')->'screens'->>'profile' not like 'import-from-linkedin%'
    and dela_help_for_screen(att, 'attorney', 'profile')->'screens'->>'profile' not like 'import-from-linkedin%',
    'switch on: the Profile page still opens its own guide first');
end $$;

-- 4. Running 0714 again changes nothing, and it never overwrites a guide the Lawfecta Team changed
update help_articles set body = body || E'\nA line the Lawfecta Team added.', version = version + 1 where slug = 'import-from-linkedin-attorney';
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'import-from-linkedin-attorney';
create temp table t_141_before on commit drop as
  select slug, version, md5(title || summary || body) as text_md5, (select count(*) from help_article_versions v where v.slug = a.slug) as lines
  from help_articles a where slug in ('import-from-linkedin', 'import-from-linkedin-attorney');
\i supabase/migrations/0714_help_linkedin_import.sql
select t_ok((select count(*) from help_articles a join t_141_before b on b.slug = a.slug
    where a.version = b.version and md5(a.title || a.summary || a.body) = b.text_md5
      and (select count(*) from help_article_versions v where v.slug = a.slug) = b.lines) = 2,
  '0714 run a second time leaves both guides, their versions and their history as they were');
select t_ok((select body from help_articles where slug = 'import-from-linkedin-attorney') like '%A line the Lawfecta Team added.',
  'a guide the Lawfecta Team changed keeps the Team''s text');

-- Wave 91 (0745): the freelancer's Profile guide names the new button and no longer names the old one
select t_ok((select body like '%**Import from LinkedIn**, at the top right.%' and body not like '%Fill from listing%' from help_articles where slug = 'profile-menu'),
  'the Profile guide names "Import from LinkedIn" and not "Fill from listing"');

rollback;
