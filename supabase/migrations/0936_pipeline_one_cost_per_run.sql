-- Step 82e after Stacey's connector test and AI review 175 (docs/briefs/step-82e-connector-test-fixes.md). Additive.
-- 1. One cost record for one draft, held by the database too: a second record for the same master and run is refused.
--    Both functions that write one lock the master first, so this never fires today; it is the guard if that changes.
--    Records written by code older than the run number carry no run and are not held to it.
do $$ begin
  if not exists (select 1 from pipeline_spend where draft_run is not null group by master_id, draft_run having count(*) > 1) then
    create unique index if not exists pipeline_spend_one_per_run on pipeline_spend (master_id, draft_run) where draft_run is not null;
  end if;
end $$;
-- 2. The inner flag read has no person asking. Only the server's own role may run it (it was closed before; said again here
--    so the test that proves it has one place to point at).
revoke all on function dela_claim_flags(bigint[]) from public, anon, authenticated;
