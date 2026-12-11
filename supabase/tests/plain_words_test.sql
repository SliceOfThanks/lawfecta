-- Owner alerts say who to ask in plain words, never only "tell Claude" (step 98 check, 2026-11-29; migration 0184).
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

do $$
begin
  perform t_ok(not exists (select 1 from pg_proc where proname like 'dela_%' and prosrc ~* 'tell claude'), 'no Dela AI function writes "tell Claude"');
  perform t_ok((select prosrc from pg_proc where proname = 'dela_code_end') like '%Open Claude Code (the Claude session that builds Dela AI for you)%', 'the code copy alert names Claude Code');
  perform t_ok((select prosrc from pg_proc where proname = 'dela_health_db') like '%Plans, then open Claude Code (the Claude session that builds Dela AI for you)%', 'the plan fee alert names Claude Code');
end $$;
select 'plain words tests passed' as result;
