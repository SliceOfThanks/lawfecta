-- Step 96a: the guided path for a new freelancer (docs/briefs/step-96a-freelancer-path.md).
-- Five screens in place of an empty profile. DELA drafts the profile from a few lines; the member checks each screen
-- and continues. This file keeps where a member is on the path, what DELA drafted, and the counts for the admin area.
-- The profile itself is saved the way it always was (dela_profile_save). Additive: one switch, one setting, one table,
-- new functions.

insert into feature_switches (key, label, gate) values
  ('guided_onboarding', 'The guided path for a new freelancer: five screens that DELA fills in (step 96a)', 'Stacey looks at the pictures of the screens first')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('onboarding.free_drafts', '1'::jsonb, 'Whole-profile drafts on the guided path that do not use the member''s monthly DELA actions', 'Onboarding', 'drafts', 'O', 'Claude 2026-11-28',
    'The first draft is what shows a new member what DELA is for. Further drafts use DELA actions like any other draft.')
on conflict (key) do nothing;

create table if not exists start_progress (
  person_id uuid not null references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  step int not null default 1 check (step between 1 and 9),
  -- The furthest screen reached: the member may go back, and the counts use this
  max_step int not null default 1 check (max_step between 1 and 9),
  draft jsonb,
  drafts int not null default 0,
  started_at timestamptz not null default now(),
  done_at timestamptz,
  dismissed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (person_id, side)
);
alter table start_progress enable row level security;

-- Who is offered the path. With the switch at "staff" (the Lawfecta Team) the listed test accounts get it too, so a test
-- of the first visit can be run by an account that is not on the Team (docs/briefs/step-95-test-members.md).
create or replace function dela_start_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('guided_onboarding', p_person)
    or ((select state from feature_switches where key = 'guided_onboarding') = 'staff' and dela_test_member(p_person))
$$;
revoke all on function dela_start_on(uuid) from public, anon, authenticated;

create or replace function dela_start_get(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r start_progress; v_on boolean := p_side = 'freelancer' and dela_start_on(p_person) and dela_switch_on('profiles', p_person);
begin
  select * into r from start_progress where person_id = p_person and side = p_side;
  return jsonb_build_object('ok', true, 'on', v_on, 'steps', 5, 'step', coalesce(r.step, 1), 'max_step', coalesce(r.max_step, 1),
    'started', r.person_id is not null, 'done', r.done_at is not null, 'dismissed', r.dismissed_at is not null, 'draft', r.draft,
    'free_drafts_left', greatest(dela_int_setting('onboarding.free_drafts', 1) - coalesce(r.drafts, 0), 0));
end $$;
revoke all on function dela_start_get(uuid, text) from public, anon, authenticated;

-- One call for every change on the path: a screen reached, a draft kept, finished, put away, taken up again
create or replace function dela_start_set(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_step int := case when (p->>'step') ~ '^[0-9]+$' then least(greatest((p->>'step')::int, 1), 5) end;
begin
  if p_side <> 'freelancer' or not dela_start_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'start_off'); end if;
  insert into start_progress (person_id, side) values (p_person, p_side) on conflict (person_id, side) do nothing;
  update start_progress set
    step = coalesce(v_step, step),
    max_step = greatest(max_step, coalesce(v_step, 1)),
    draft = case when p ? 'draft' then p->'draft' else draft end,
    drafts = drafts + case when coalesce((p->>'count_draft')::boolean, false) then 1 else 0 end,
    done_at = case when coalesce((p->>'done')::boolean, false) then coalesce(done_at, now()) else done_at end,
    dismissed_at = case when coalesce((p->>'reopen')::boolean, false) then null when coalesce((p->>'dismissed')::boolean, false) then coalesce(dismissed_at, now()) else dismissed_at end,
    updated_at = now()
  where person_id = p_person and side = p_side;
  return dela_start_get(p_person, p_side);
end $$;
revoke all on function dela_start_set(uuid, text, jsonb) from public, anon, authenticated;

-- For the Lawfecta Team: how many members reached each screen. Counts only, no names.
create or replace function dela_admin_start_funnel(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer', 'finance', 'growth']);
  return jsonb_build_object('ok', true, 'on', (select state from feature_switches where key = 'guided_onboarding'),
    'sides', (select coalesce(jsonb_object_agg(x.side, x.j), '{}') from (
      select s.side, jsonb_build_object(
        'started', count(*),
        'reached', jsonb_build_array(count(*) filter (where s.max_step >= 2), count(*) filter (where s.max_step >= 3), count(*) filter (where s.max_step >= 4), count(*) filter (where s.max_step >= 5)),
        'drafted', count(*) filter (where s.drafts > 0),
        'finished', count(*) filter (where s.done_at is not null),
        'put_away', count(*) filter (where s.dismissed_at is not null and s.done_at is null)) j
      from start_progress s group by s.side) x));
end $$;
revoke all on function dela_admin_start_funnel(uuid) from public, anon, authenticated;
