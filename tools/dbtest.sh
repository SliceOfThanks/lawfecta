#!/usr/bin/env bash
# Runs every migration on a throwaway local database, then the SQL tests in supabase/tests.
# Needs a local Postgres. PGHOST/PGPORT/PGUSER pick the server (default 127.0.0.1:55432, postgres).
set -euo pipefail
cd "$(dirname "$0")/.."
export PGHOST=${PGHOST:-127.0.0.1} PGPORT=${PGPORT:-55432} PGUSER=${PGUSER:-postgres}
# Fix (AI review of step 125, security 2): the database this script drops and makes again is named only by
# DELA_TEST_DB (default dela_test), never by PGDATABASE, and it must start with dela_test. The Deno tests read
# PGDATABASE (tests/lib/pg_rpc.ts): set both to the same name, for example DELA_TEST_DB=dela_t3 PGDATABASE=dela_t3.
DB=${DELA_TEST_DB:-dela_test}
case "$DB" in dela_test*) ;; *) echo "dbtest.sh: DELA_TEST_DB must start with dela_test (got $DB)" >&2; exit 2 ;; esac
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -d $DB -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
-- Like a new Supabase project: a SECURITY DEFINER event trigger function anyone may call (Security Advisor warning)
create or replace function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $f$ begin end $f$;
grant execute on function public.rls_auto_enable() to anon, authenticated;
SQL
for f in supabase/migrations/[0-9]*.sql; do
  case "$f" in *cron*) echo "skip $f (Supabase only)"; continue;; esac
  psql -q -d $DB -v ON_ERROR_STOP=1 -f "$f" >/dev/null
  echo "applied $f"
done
for t in supabase/tests/*.sql; do
  # A failed check stops the script (and the GitHub run) here
  psql -q -d $DB -v ON_ERROR_STOP=1 -f "$t"
  echo "passed $t"
done
# Step 135 (AI review issue 120): the test database runs as the site runs. Migration 0680 creates the lock
# current_format_lock off, so that a release changes nothing until the switch is turned on; the database tests above
# ran with that state. From here on it is on, so every API test and browser test that follows (they use this database)
# fails if a build saves a document in the older format while the document standard is on. A test that needs such a
# save turns the lock off itself and puts it back.
psql -q -d $DB -v ON_ERROR_STOP=1 -c "update feature_switches set state = 'everyone' where key = 'current_format_lock'"
echo "current_format_lock is on for the API and browser tests"
