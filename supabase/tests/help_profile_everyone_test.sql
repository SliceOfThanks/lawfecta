-- Step 130g (AI review 142, tests 1): migration 0740 (help wave 88) must change every one of its 19 guides on the
-- site, never skip one quietly. On 2026-12-21 a read-only select on the site showed that 0740 as first written would
-- have skipped 9 of them: the site never got wave 70 (0545, held back), so those guides held a text 0740 did not name.
-- tools/help_seed.py now names those 9 texts (SITE_BODIES). This checks, from an empty database, that all 19 guides end
-- on the new text; that 0740 itself turns each of the 9 site texts into the new one; that a second run changes nothing;
-- and that a guide the Team changed is left alone. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

-- guide, md5 of the new body (docs/help/articles), md5 of the body the site held on 2026-12-21 where the seeds cannot name it
create temp table w88 (slug text primary key, new_md5 text not null, site_md5 text) on commit drop;
insert into w88 values
  ('add-a-promotion', 'c2c7a6e9ed9c8710baa78448fe40c46e', null),
  ('ask-dela', 'f213385feb5e21a678e7624fac0ab9d5', 'fa32f43be0b591d66f765eb320735d39'),
  ('become-match-ready', '2c92693e733e943eaf80390b353baad7', '7d087cdd24655157920f29a4d5673496'),
  ('choose-your-categories', '6898105d47ef850f26da3f0b5c1792dc', null),
  ('claim-your-listing', '0cea66b2b562b806dd5b05584a68c197', '8cee167589a417bf45073a54663ec188'),
  ('connect-linkedin', '775dc057e630c0b463981fb73099731a', null),
  ('contact-details-rule', '6211df183496ec91573e4af26246f2f6', '8464e24a3911fb1def182ea9061b14df'),
  ('dela-helpers-for-freelancers', '488ce41aa68920154c6f503f2868fead', '7dc32a03a63debbd4cca863265c32a3b'),
  ('draft-an-article-with-dela', '4d61a14cd8d8d0bcd96bf42d6df1eb5c', null),
  ('linkedin-check', 'd48c0b5658bcf7d9d91b9b36f29ba04c', null),
  ('meeting-availability', 'c5302a8fe7bec6ab7a56f649549a6246', null),
  ('meetings-and-calls', 'aae8cfceaedf02a4d972b7b84c4342d3', '2e392600e7c5d4e6e892261ecc46db99'),
  ('past-client-reviews', 'fcb69fb8db175666661f94393e263b3c', null),
  ('profile-and-public-page', 'f9de70c24906f8818376dfe5e076dd80', null),
  ('profile-menu', 'e2bcd081a29695f6f24c59984fb56b58', null),
  ('quick-start-freelancer', 'b5bfba3474ecfbd086f4fa600445f3e1', '308c62c93acb3b1fc3a3814dc3e3450d'),
  ('services-and-prices', '800bdaa5a861f1623eb67386c82eb4a4', '665ec72c5c531519c9e40c6ce2d032d5'),
  ('write-a-community-article', '70483b350e5bc5f1777f3bcd001c19e5', null),
  ('your-live-profile', '9f3fc65df3b9b211e818b33ad0636bea', '715c012fdd96124ca73f52f0d09016d2');

select t_ok((select count(*) from w88) = 19, 'wave 88 revises 19 guides');
-- A later wave may revise a guide again (wave 91 does, for profile-menu: "Import from LinkedIn"). Such a guide passed through
-- the wave 88 text, which is then in its history.
create temp view w88_miss as select w.slug from w88 w join help_articles a on a.slug = w.slug where md5(a.body) <> w.new_md5
  and not exists (select 1 from help_article_versions v where v.slug = w.slug and v.action = 'saved' and md5(v.snapshot->>'body') = w.new_md5);
select t_ok(not exists (select 1 from w88_miss),
  'after every migration, each of the 19 guides has the new text, or had it before a later wave: ' || coalesce((select string_agg(slug, ', ') from w88_miss), 'all'));
select t_ok(not exists (select 1 from w88 w where not exists (select 1 from help_article_versions v join help_articles a on a.slug = v.slug where v.slug = w.slug and v.version <= a.version and v.action = 'saved' and md5(v.snapshot->>'body') = w.new_md5)),
  'and each new text is saved in the history');
select t_ok((select count(*) from w88 where site_md5 is not null) = 9
  and not exists (select 1 from w88 w where w.site_md5 is not null and not exists (select 1 from help_article_versions v where v.slug = w.slug and md5(v.snapshot->>'body') = w.site_md5)),
  'each of the 9 texts read from the site is a text the migrations wrote at some point');

-- 0740 on its own: put the 9 guides back on the site''s text and run the migration again. The history is append-only,
-- so each takes a version number with no history yet (50)
update help_articles a set version = 50, title = v.snapshot->>'title', summary = v.snapshot->>'summary', body = v.snapshot->>'body', updated_by = null
from w88 w join lateral (select snapshot from help_article_versions x where x.slug = w.slug and md5(x.snapshot->>'body') = w.site_md5 order by x.version limit 1) v on true
where w.site_md5 is not null and a.slug = w.slug;
select t_ok((select count(*) from w88 w join help_articles a on a.slug = w.slug where a.version = 50 and md5(a.body) = w.site_md5) = 9, 'the 9 guides are back on the site''s text');
\ir ../migrations/0740_help_profile_everyone.sql
select t_ok((select count(*) from w88 w join help_articles a on a.slug = w.slug where w.site_md5 is not null and a.version = 51 and md5(a.body) = w.new_md5) = 9,
  '0740 changes each of the 9 site texts, never skips one: ' || coalesce((select string_agg(w.slug, ', ') from w88 w join help_articles a on a.slug = w.slug where w.site_md5 is not null and md5(a.body) <> w.new_md5), 'all changed'));
select t_ok((select count(*) from help_article_versions v join w88 w on w.slug = v.slug where w.site_md5 is not null and v.version = 51 and v.action = 'saved') = 9, 'and saves each in the history');
create temp table w88_before on commit drop as select a.slug, a.version, md5(a.body) m, (select count(*) from help_article_versions v where v.slug = a.slug) n from help_articles a join w88 w on w.slug = a.slug;
\ir ../migrations/0740_help_profile_everyone.sql
select t_ok(not exists (select 1 from w88_before b join help_articles a on a.slug = b.slug where a.version <> b.version or md5(a.body) <> b.m or (select count(*) from help_article_versions v where v.slug = a.slug) <> b.n),
  'running 0740 twice changes nothing more, in the guides or their history');

-- A guide the Team changed in the admin Help tab is left alone: by its text, and by its updated_by even on the site''s text
update help_articles a set version = 60, body = (v.snapshot->>'body') || E'\nA line the Team added.\n'
from w88 w join lateral (select snapshot from help_article_versions x where x.slug = w.slug and md5(x.snapshot->>'body') = w.site_md5 order by x.version limit 1) v on true
where w.slug = 'services-and-prices' and a.slug = w.slug;
update help_articles a set version = 60, body = v.snapshot->>'body', title = v.snapshot->>'title', summary = v.snapshot->>'summary', updated_by = (select id from people order by created_at limit 1)
from w88 w join lateral (select snapshot from help_article_versions x where x.slug = w.slug and md5(x.snapshot->>'body') = w.site_md5 order by x.version limit 1) v on true
where w.slug = 'claim-your-listing' and a.slug = w.slug;
\ir ../migrations/0740_help_profile_everyone.sql
select t_ok(version = 60 and body like '%A line the Team added.%', '0740 leaves alone a guide whose text the Team changed') from help_articles where slug = 'services-and-prices';
select t_ok((select count(*) from people) > 0 and (select version from help_articles where slug = 'claim-your-listing') = 60, '0740 leaves alone a guide the Team saved, even with the site''s text');

rollback;
