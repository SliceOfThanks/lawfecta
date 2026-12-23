-- Supabase only (tools/dbtest.sh skips it). Step 143 fix 1, AI review 144 (data 3): the records of finished background
-- writings are removed on a schedule. Every day at 04:23 UTC the database runs dela_draft_jobs_cleanup()
-- (0765_draft_jobs_fix1.sql): a finished writing older than documents.draft_job.keep_days (30) is removed. The
-- documents themselves stay in the Library.
-- It runs inside the database: no web call, no secret. Safe to run twice: the same job name replaces the job.
-- To pause it: select cron.unschedule('dela-draft-jobs-cleanup');

create extension if not exists pg_cron;

select cron.schedule('dela-draft-jobs-cleanup', '23 4 * * *', $$select dela_draft_jobs_cleanup()$$);
