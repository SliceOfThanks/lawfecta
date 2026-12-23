-- Step 130e (AI review 126): migration 0704 must change the two Profile guides on the site, not skip them quietly as
-- 0702 did. On 2026-12-21 the site had "Find your way around your Profile" at version 1 (body md5
-- 20c50b4a51a9c0e2b7cbbfa3b484057b) and "Your Profile status banner" at version 2 (body md5
-- e63dbee4f5498ae0092dddf48a2fa42b), read with a read-only select. This checks that the migrations, run from an empty
-- database, pass through exactly those two texts and end on the new ones. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

select t_ok((select md5(snapshot->>'body') from help_article_versions where slug = 'profile-menu' and version = 1) = '20c50b4a51a9c0e2b7cbbfa3b484057b',
  'the text 0704 starts from for profile-menu is the text the site has (version 1)');
select t_ok((select md5(snapshot->>'body') from help_article_versions where slug = 'profile-status-banner' and version = 2) = 'e63dbee4f5498ae0092dddf48a2fa42b',
  'the text 0704 starts from for profile-status-banner is the text the site has (version 2)');

-- Step 130f: 0705 revises profile-menu once more (no Website, Booking link or LinkedIn address box), so 0704's text is
-- now version 2 in the history. On 2026-12-21 the site had it as version 2 with body md5 ccfba972725a66c1e7237d0edf36ec8b, read after 0704 was applied.
select t_ok((select snapshot->>'body' from help_article_versions where slug = 'profile-menu' and version = 2) like '%**Edit name**%'
  and (select snapshot->>'body' from help_article_versions where slug = 'profile-menu' and version = 2) like '%**Save changes**%'
  and (select snapshot->>'body' from help_article_versions where slug = 'profile-menu' and version = 2) not like '%Save and update my directory listing%',
  '0704 writes the new text of profile-menu (Edit name, Save changes) as version 2');
select t_ok((select md5(snapshot->>'body') from help_article_versions where slug = 'profile-menu' and version = 2) = 'ccfba972725a66c1e7237d0edf36ec8b',
  'the text 0705 starts from for profile-menu is the text the site has (version 2)');
select t_ok((select snapshot->>'body' from help_article_versions where slug = 'profile-menu' and version = 3) like '%Your profile has no box for a phone number, a website, a booking link or a LinkedIn address.%'
  and (select snapshot->>'body' from help_article_versions where slug = 'profile-menu' and version = 3) like '%**Edit name**%',
  '0705 writes the new text of profile-menu (no link boxes) as version 3');
-- Step 130g: 0740 adds the first picture to profile-menu (version 4). On 2026-12-21 the site had version 3 with body md5 753b0a6380009742d33b9d2a175a5dbf, read after 0705 was applied.
select t_ok((select md5(snapshot->>'body') from help_article_versions where slug = 'profile-menu' and version = 3) = '753b0a6380009742d33b9d2a175a5dbf',
  'the text 0740 starts from for profile-menu is the text the site has (version 3)');
select t_ok((select snapshot->>'body' from help_article_versions where slug = 'profile-menu' and version = 4) like '%(shot:profile-menu/1.png)%',
  '0740 adds the picture to profile-menu as version 4');
-- Step 141 for everyone: 0745 revises profile-menu once more ("Import from LinkedIn" where it said "Fill from listing"), as version 5.
-- On 2026-12-22 the site had version 4 with body md5 e2bcd081a29695f6f24c59984fb56b58, read before 0745 was written.
select t_ok((select md5(snapshot->>'body') from help_article_versions where slug = 'profile-menu' and version = 4) = 'e2bcd081a29695f6f24c59984fb56b58',
  'the text 0745 starts from for profile-menu is the text the site has (version 4)');
select t_ok((select version from help_articles where slug = 'profile-menu') = 5
  and (select body from help_articles where slug = 'profile-menu') like '%(shot:profile-menu/1.png)%'
  and (select body from help_articles where slug = 'profile-menu') like '%**Import from LinkedIn**%',
  '0745 keeps the picture and names the new button, as version 5');
select t_ok((select body from help_articles where slug = 'contact-details-rule') like '%has no box for a phone number, a website, a booking link or a LinkedIn address%'
  and (select body from help_articles where slug = 'services-and-prices') not like '%Save services and update my directory listing%'
  and (select body from help_articles where slug = 'meeting-availability') like '%**Meeting hours**%'
  and (select body from help_articles where slug = 'become-match-ready') not like '%Matching & verification%',
  '0740 brings the older freelancer guides in line with the one Profile menu');
select t_ok((select version from help_articles where slug = 'profile-status-banner') = 3
  and (select body from help_articles where slug = 'profile-status-banner') like '%The checklist lists five milestones%'
  and (select body from help_articles where slug = 'profile-status-banner') like '%"4 of 5 complete"%'
  and (select body from help_articles where slug = 'profile-status-banner') not like '%"Work hours & agreement", "LinkedIn verification"%',
  '0704 writes the new text of profile-status-banner (five milestones) as version 3');
select t_ok((select count(*) from help_article_versions where slug = 'profile-status-banner') = 3 and (select count(*) from help_article_versions where slug = 'profile-menu') = 5,
  'every earlier text of the two guides is kept in the history');

rollback;
