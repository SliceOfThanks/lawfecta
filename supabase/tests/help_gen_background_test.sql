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

-- Since step 143 fix 1 the guide is at version 3 (wave 98, migration 0767; supabase/tests/help_gen_fix1_test.sql checks
-- that text). What 0760 wrote is read from the history, version 2.
select t_ok(v.snapshot->>'switch_key' = 'gen_progress' and v.action = 'saved'
  and v.snapshot->>'body' like '%Dela AI writes in the background, so you do not have to keep the page open.%'
  and v.snapshot->>'body' like '%6. If you closed the tab, open Dela AI again when you are ready.%'
  and v.snapshot->>'body' like '%The email is sent only when you have left Lawfecta.%'
  and v.snapshot->>'body' like '%It starts at about a minute and a half, then follows%'
  and v.snapshot->>'body' not like '%- Keep the browser tab open while Dela AI writes.%'
  and v.snapshot->>'body' not like '%the browser asks first. Choose to stay.%'
  and v.snapshot->>'summary' like '%You can leave the page or close Lawfecta.%in Notifications, and by email if you have left.',
  '0760 wrote the text for writing in the background as version 2, behind the switch gen_progress, with the new summary')
from help_article_versions v where v.slug = 'while-dela-ai-writes-your-document' and v.version = 2;

select t_ok((select count(*) from help_article_versions where slug = 'while-dela-ai-writes-your-document' and version <= 2) = 2,
  'the released text stays in the history and the text of 0760 is saved as version 2');

-- A guide the Lawfecta Team changed is left alone. The history is append-only, so the guide takes a version number
-- with no history yet (7).
update help_articles set version = 7, body = body || E'\n\nA line the Lawfecta Team added.' where slug = 'while-dela-ai-writes-your-document';
\ir ../migrations/0760_help_gen_background.sql
select t_ok(version = 7 and body like '%A line the Lawfecta Team added.', '0760 run again leaves a guide the Lawfecta Team changed as it is')
from help_articles where slug = 'while-dela-ai-writes-your-document';

rollback;
