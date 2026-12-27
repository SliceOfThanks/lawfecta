-- Supabase only (tools/dbtest.sh skips it). Step 141, AI review (issue 129, Data 1): the drafts "Import from LinkedIn"
-- keeps for one day are emptied on a schedule, not only when someone imports. Every hour, at 17 minutes past, the
-- database runs dela_linkedin_import_cleanup() (0713_linkedin_import.sql): drafts older than one day are emptied
-- (the count stays) and held places a crashed request left behind are removed. So a draft is gone at most one day
-- and one hour after it was written.
-- It runs inside the database: no web call, no secret. Safe to run twice: the same job name replaces the job.
-- To pause it: select cron.unschedule('dela-linkedin-import-cleanup');

create extension if not exists pg_cron;

select cron.schedule('dela-linkedin-import-cleanup', '17 * * * *', $$select dela_linkedin_import_cleanup()$$);
