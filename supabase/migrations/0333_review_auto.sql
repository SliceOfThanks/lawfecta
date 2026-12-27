-- Step 119g (Stacey 2026-12-12): the independent review runs by itself each time a document is saved, and each run
-- counts as a review does today. A person can turn the automatic review off under "Review" and run it with a button.
-- Additive: one small table for the person's choice and two functions. Nothing older changes.
create table if not exists person_review_auto (
  person_id uuid primary key references people(id) on delete cascade,
  auto boolean not null,
  updated_at timestamptz not null default now()
);
alter table person_review_auto enable row level security;
revoke all on person_review_auto from public, anon, authenticated;

-- On until the person turns it off
create or replace function dela_review_auto(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select auto from person_review_auto where person_id = p_person), true)
$$;

create or replace function dela_review_auto_set(p_person uuid, p_on boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if p_person is null or p_on is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if not dela_switch_on('independent_review', p_person) then return jsonb_build_object('ok', false, 'reason', 'feature_off'); end if;
  insert into person_review_auto (person_id, auto) values (p_person, p_on)
    on conflict (person_id) do update set auto = excluded.auto, updated_at = now();
  return jsonb_build_object('ok', true, 'auto', p_on);
end $$;
revoke all on function dela_review_auto(uuid) from public, anon, authenticated;
revoke all on function dela_review_auto_set(uuid, boolean) from public, anon, authenticated;
