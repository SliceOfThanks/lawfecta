-- Step 101 fix 3 (ChatGPT check 101, 2026-11-30): a member who claimed a listing could not see their trial. The
-- Subscription page said "Set by the Lawfecta Team" and "No renewal date on record". This gives the member app the
-- open claim trial (its plan's name and end), so the pages can say so. Additive: one function.
create or replace function dela_claim_trial_of(p_person uuid, p_side text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('plan', c.trial_plan,
      'plan_name', coalesce(dela_setting('claim.after_claim')->c.kind->>'trial_name', (select name from plans where code = c.trial_plan)),
      'ends_at', c.trial_ends_at, 'days', dela_int_setting('trial.days', 7),
      'free_name', (select name from plans where code = c.free_plan))
  from claims c join side_profiles s on s.person_id = c.person_id and s.side = c.side
  where c.person_id = p_person and c.side = p_side and c.trial_ended_at is null and c.trial_ends_at > now()
    and s.plan_source = 'staff_grant' and s.plan_code = c.trial_plan
  limit 1
$$;
revoke all on function dela_claim_trial_of(uuid, text) from public, anon, authenticated;
