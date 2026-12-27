-- Step 142 fix 1: Stacey decided the three numbers of step 142 on 2026-12-23 (keep 30 a day, keep 0 and 0).
-- The values do not change. Only the record of who decided: the settings were written as open by 0720 and 0721.
-- With a member's own AI key the call runs on that key, counts no Dela AI action and has no daily number.
update settings set status = 'C',
  source = 'Stacey 2026-12-23 (keep ' || (value #>> '{}') || '; with a member''s own AI key the call runs on that key, counts no action and has no daily number)'
where key in ('ai.credits.quick_answers', 'ai.credits.finish_plan', 'documents.chat.free_checks_per_day') and status in ('O', 'R');
