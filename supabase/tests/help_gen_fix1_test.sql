-- Step 143 fix 1: migration 0767 (help wave 98) must change the guide "While Dela AI writes your SOP" from the text of
-- release 2 (wave 96, migration 0760) to the text of fix 1: the card has no last line until the server has answered,
-- the email has no title, a writing that did not finish in time is not written twice, "We lost touch with Dela AI",
-- and one pop-up for each SOP. The guide stays behind the switch gen_progress, the earlier texts stay in the history,
-- and a guide the Lawfecta Team changed is left alone. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

select t_ok(a.version = 3 and a.switch_key = 'gen_progress' and a.screen = 'delegate' and a.audience = 'attorney'
  and a.body like '%After a few seconds a last line appears in the card. It starts "You can leave this page or close Lawfecta."%'
  and a.body like '%It does not show the SOP''s title. The notification inside Dela AI does.%'
  and a.body like '%For the first few seconds after the click the card has no last line yet.%'
  and a.body like '%Dela AI does not write it twice. If the first try is still running, the card comes back and waits for it. If your SOP was written after all, it opens.%'
  and a.body like '%A pop-up says "We lost touch with Dela AI"%'
  and a.body like '%Each SOP has its own pop-up.%'
  and a.body like '%Archive or delete a document you no longer need, or open Settings, then Subscription, to see what your plan includes.%'
  and a.body not like '%the card says "Keep this browser tab open."%'
  and a.body not like '%did not finish in time: nothing was saved.%',
  '0767 writes the text of fix 1 as version 3, still behind the switch gen_progress')
from help_articles a where a.slug = 'while-dela-ai-writes-your-document';

select t_ok((select count(*) from help_article_versions where slug = 'while-dela-ai-writes-your-document') = 3
  and exists (select 1 from help_article_versions where slug = 'while-dela-ai-writes-your-document' and version = 3 and action = 'saved'
    and snapshot->>'body' like '%We lost touch with Dela AI%')
  and exists (select 1 from help_article_versions where slug = 'while-dela-ai-writes-your-document' and version = 2
    and snapshot->>'body' like '%the card says "Keep this browser tab open."%'),
  'the texts of release 1 and release 2 stay in the history and the new one is saved as version 3');

-- Run again: nothing changes
\ir ../migrations/0767_help_gen_fix1.sql
select t_ok(version = 3 and (select count(*) from help_article_versions where slug = 'while-dela-ai-writes-your-document') = 3, '0767 run again changes nothing')
from help_articles where slug = 'while-dela-ai-writes-your-document';

-- A guide the Lawfecta Team changed is left alone. The history is append-only, so the guide takes a version number
-- with no history yet (9).
update help_articles set version = 9, body = body || E'\n\nA line the Lawfecta Team added.' where slug = 'while-dela-ai-writes-your-document';
\ir ../migrations/0767_help_gen_fix1.sql
select t_ok(version = 9 and body like '%A line the Lawfecta Team added.', '0767 run again leaves a guide the Lawfecta Team changed as it is')
from help_articles where slug = 'while-dela-ai-writes-your-document';

rollback;
