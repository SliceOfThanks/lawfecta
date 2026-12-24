-- Step 149 fix 1 (after the live check of 2026-12-24): migration 0823 (help wave 111) must change the guide "Get a
-- profile audit from Dela AI" from the text of migration 0821 (wave 110) to the text of fix 1: "Part missing" on a row,
-- the waiting line under "Reviewing your profile...", one "High priority" mark in a row, proposals shown as the profile
-- shows them, the Education line after the next run, and what "Write it" uses. The guide stays behind the switch
-- profile_audit, the first text stays in the history, and a guide the Lawfecta Team changed is left alone.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

select t_ok(a.version = 2 and a.switch_key = 'profile_audit' and a.screen = 'profile' and a.audience = 'freelancer' and a.status = 'published'
  and a.body like '%When one line of a part is Missing and its other lines are not, the row reads "Part missing". A row reads "Missing" only when the part is empty or every line in it is Missing.%'
  and a.body like '%the card says "Reviewing your profile..." and under it "This can take up to a minute."%'
  and a.body like '%The help under it is then marked "Recommended", so a row has one "High priority" mark.%'
  and a.body like '%Both texts look the way your profile shows them: headings, lists and bold words, without the marks that make them.%'
  and a.body like '%the green note adds "The marks in the box show as headings, lists and bold words on your profile."%'
  and a.body like '%After that run the row shows "Not applicable" and says "Education is left out of your audit."%'
  and a.body like '%the row says "Education is left out of your audit from the next run." Click **Rerun audit**.%'
  and a.body like '%The grey line beside **Write it** says what it uses.%'
  and a.body not like '%—%',
  '0823 writes the text of fix 1 as version 2, still behind the switch profile_audit')
from help_articles a where a.slug = 'profile-audit';

select t_ok((select count(*) from help_article_versions where slug = 'profile-audit') = 2
  and exists (select 1 from help_article_versions where slug = 'profile-audit' and version = 2 and action = 'saved'
    and snapshot->>'body' like '%Part missing%')
  and exists (select 1 from help_article_versions where slug = 'profile-audit' and version = 1 and action = 'created'
    and snapshot->>'body' not like '%Part missing%'),
  'the text of the first release stays in the history and the new one is saved as version 2');

-- Run again: nothing changes
\ir ../migrations/0823_help_profile_audit_fix1.sql
select t_ok(version = 2 and (select count(*) from help_article_versions where slug = 'profile-audit') = 2, '0823 run again changes nothing')
from help_articles where slug = 'profile-audit';

-- A guide the Lawfecta Team changed is left alone. The history is append-only, so the guide takes a version number
-- with no history yet (9).
update help_articles set version = 9, body = body || E'\n\nA line the Lawfecta Team added.' where slug = 'profile-audit';
\ir ../migrations/0823_help_profile_audit_fix1.sql
select t_ok(version = 9 and body like '%A line the Lawfecta Team added.', '0823 run again leaves a guide the Lawfecta Team changed as it is')
from help_articles where slug = 'profile-audit';

rollback;
