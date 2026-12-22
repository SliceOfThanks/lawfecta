-- Step 126f (AI review 132, tests 2): migration 0710 must change the swimlane chart guide on the site, never skip it
-- quietly. On 2026-12-21 the site had "Draw and change a swimlane chart" at version 3, never changed by the Team, with
-- the wave 76 text (body md5 3802c66b3d9dc4374f2472d6a1081be2; its length, title, summary and letter counts were read
-- with a read-only select and match that text). This checks that the migrations, run from an empty database, pass
-- through exactly that text and end on the new one, that 0710 itself turns that text into the new one, and that it
-- leaves alone a guide the Team changed. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

select t_ok((select md5(snapshot->>'body') from help_article_versions where slug = 'swimlane-chart' and version = 3) = '3802c66b3d9dc4374f2472d6a1081be2'
  and (select snapshot->>'summary' from help_article_versions where slug = 'swimlane-chart' and version = 3) = 'On a Workflow or an SOP, Dela AI draws the swimlane chart for you. Change it by chat, or by hand: drag boxes, add lanes and stages, connect steps. It saves with the document and shows in its exports.',
  'the text 0710 starts from is the text the site has (version 3)');

select t_ok((select version from help_articles where slug = 'swimlane-chart') = 4
  and (select body from help_articles where slug = 'swimlane-chart') like '%![The buttons above the swimlane chart on an SOP](shot:swimlane-chart/1.png)%'
  and (select body from help_articles where slug = 'swimlane-chart') like '%A grey button is waiting for something%'
  and (select body from help_articles where slug = 'swimlane-chart') like '%health information, biometric data, or logins and passwords%'
  and (select body from help_articles where slug = 'swimlane-chart') not like '%How to draw the swimlane chart of %',
  '0710 writes the new text (Stacey''s picture, the grey buttons, biometric data) as version 4');
select t_ok((select summary from help_articles where slug = 'swimlane-chart') like 'On an SOP or a Workflow, Dela AI draws the swimlane chart for you, or you draw it free from your own steps.%',
  'and the new summary');
select t_ok((select count(*) from help_article_versions where slug = 'swimlane-chart') = 4
  and exists (select 1 from help_article_versions where slug = 'swimlane-chart' and version = 4 and action = 'saved'
    and snapshot->>'body' like '%A grey button is waiting for something%'),
  'every earlier text is kept in the history, and the new one is saved as version 4');

-- 0710 on its own: put back the site's text and run the migration again; it must write the new text once. The history is
-- append-only, so the guide takes a version number with no history yet (7) instead of its own
update help_articles set version = 7, title = v.snapshot->>'title', summary = v.snapshot->>'summary', body = v.snapshot->>'body'
from help_article_versions v where v.slug = 'swimlane-chart' and v.version = 3 and help_articles.slug = 'swimlane-chart';
select t_ok(md5(body) = '3802c66b3d9dc4374f2472d6a1081be2' and version = 7, 'the guide is back on the site''s text') from help_articles where slug = 'swimlane-chart';
\ir ../migrations/0710_help_swimlane_buttons.sql
select t_ok(version = 8 and body like '%A grey button is waiting for something%', '0710 changes the site''s text, never skips it') from help_articles where slug = 'swimlane-chart';
select t_ok(exists (select 1 from help_article_versions where slug = 'swimlane-chart' and version = 8 and action = 'saved'), 'and saves it in the history');
\ir ../migrations/0710_help_swimlane_buttons.sql
select t_ok(version = 8, 'running 0710 twice changes nothing more') from help_articles where slug = 'swimlane-chart';
select t_ok((select count(*) from help_article_versions where slug = 'swimlane-chart') = 5, 'and adds no second history row');

-- A guide the Team changed in the admin Help tab is left alone
update help_articles set version = 9, title = v.snapshot->>'title', summary = v.snapshot->>'summary', body = (v.snapshot->>'body') || E'\nA line the Team added.\n'
from help_article_versions v where v.slug = 'swimlane-chart' and v.version = 3 and help_articles.slug = 'swimlane-chart';
\ir ../migrations/0710_help_swimlane_buttons.sql
select t_ok(version = 9 and body like '%A line the Team added.%' and body not like '%A grey button is waiting for something%',
  '0710 leaves alone a guide the Team changed') from help_articles where slug = 'swimlane-chart';
select t_ok((select count(*) from help_article_versions where slug = 'swimlane-chart') = 5, 'and writes nothing in its history');

rollback;
