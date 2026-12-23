-- Step 143 release 2 (switch gen_background): migration 0760 (help wave 96) must change the guide "While Dela AI
-- writes your SOP" from its released text (wave 92, migration 0708) to the text for writing in the background, keep
-- the released text in the history, keep the guide behind the switch gen_progress, and leave alone a guide the
-- Lawfecta Team changed. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

select t_ok((select snapshot->>'body' from help_article_versions where slug = 'while-dela-ai-writes-your-document' and action = 'created' order by version limit 1) like '%- Keep the browser tab open while Dela AI writes. You can open other pages in Dela AI or work in other browser tabs.%'
  and (select snapshot->>'body' from help_article_versions where slug = 'while-dela-ai-writes-your-document' and action = 'created' order by version limit 1) like '%It starts at about a minute, then follows%',
  'the text 0760 starts from is the released one (wave 92): keep the tab open, about a minute');

select t_ok(a.version = 2 and a.switch_key = 'gen_progress' and a.screen = 'delegate' and a.audience = 'attorney'
  and a.body like '%Dela AI writes in the background, so you do not have to keep the page open.%'
  and a.body like '%6. If you closed the tab, open Dela AI again when you are ready.%'
  and a.body like '%The email is sent only when you have left Lawfecta.%'
  and a.body like '%It starts at about a minute and a half, then follows%'
  and a.body not like '%- Keep the browser tab open while Dela AI writes.%'
  and a.body not like '%the browser asks first. Choose to stay.%',
  '0760 writes the text for writing in the background as version 2, still behind the switch gen_progress')
from help_articles a where a.slug = 'while-dela-ai-writes-your-document';

select t_ok((select summary from help_articles where slug = 'while-dela-ai-writes-your-document') like '%You can leave the page or close Lawfecta.%in Notifications, and by email if you have left.',
  'and the new summary');

select t_ok((select count(*) from help_article_versions where slug = 'while-dela-ai-writes-your-document') = 2
  and exists (select 1 from help_article_versions where slug = 'while-dela-ai-writes-your-document' and version = 2 and action = 'saved'
    and snapshot->>'body' like '%Dela AI writes in the background%'),
  'the released text stays in the history and the new one is saved as version 2');

-- A guide the Lawfecta Team changed is left alone. The history is append-only, so the guide takes a version number
-- with no history yet (7).
update help_articles set version = 7, body = body || E'\n\nA line the Lawfecta Team added.' where slug = 'while-dela-ai-writes-your-document';
\ir ../migrations/0760_help_gen_background.sql
select t_ok(version = 7 and body like '%A line the Lawfecta Team added.', '0760 run again leaves a guide the Lawfecta Team changed as it is')
from help_articles where slug = 'while-dela-ai-writes-your-document';

rollback;
