-- Step 100: a member marked Verified on the website counts as verified in DELA (docs/briefs/step-100-website-verified-in-talent.md).
-- Freelancers and agencies marked Verified show in Talent, even before they first open DELA, with "Availability not
-- confirmed yet" until they confirm it. Attorneys marked Verified may post gigs; attorneys never show in Talent.
-- Claim listings never show in Talent (Stacey 2026-11-24 and 2026-11-30).
-- The website is read by the job website_verified (hourly, and "Read now" in the admin area).
-- Additive: two new tables, new functions, one switch; four older functions get one expression changed.

create table if not exists bd_verified (
  bd_member_id bigint primary key check (bd_member_id > 0),
  person_id uuid references people(id),
  side text not null check (side in ('attorney', 'freelancer')),
  bd_plan_id int not null default 0,
  verified boolean not null default false,
  active boolean not null default false,
  made_person boolean not null default false,
  first_read_at timestamptz not null default now(),
  read_at timestamptz not null default now(),
  changed_at timestamptz not null default now()
);
alter table bd_verified enable row level security;

create table if not exists bd_verified_state (
  id int primary key default 1 check (id = 1),
  status text not null default 'idle' check (status in ('idle', 'reading', 'done', 'failed')),
  started_at timestamptz, finished_at timestamptz,
  read_count int not null default 0, shown int not null default 0, attorneys int not null default 0, skipped int not null default 0,
  problem text not null default ''
);
alter table bd_verified_state enable row level security;
insert into bd_verified_state (id) values (1) on conflict (id) do nothing;

insert into feature_switches (key, label, gate, state) values
  ('website_verified', 'Members marked Verified on the website count as verified in DELA: freelancers and agencies show in Talent, attorneys may post gigs (step 100)',
   'Stacey asked for it 2026-11-30 ("If in the backend of Brilliant directories we mark them as verified, they need to show in the directory")', 'off')
on conflict (key) do nothing;

-- The rule, in one place. A claim listing never counts, and neither does a member the website does not show as Active.
create or replace function dela_website_verified(p_person uuid, p_side text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from feature_switches s where s.key = 'website_verified' and s.state <> 'off')
     and exists (select 1 from bd_verified v join people pe on pe.bd_member_id = v.bd_member_id
       where pe.id = p_person and v.side = p_side and v.verified and v.active
         and not exists (select 1 from jsonb_each_text(coalesce(dela_setting('claim.plan_ids'), '{}'::jsonb)) c where c.value ~ '^[0-9]+$' and c.value::int = v.bd_plan_id))
$$;
revoke all on function dela_website_verified(uuid, text) from public, anon, authenticated;

-- What the website says about one member, kept to the fields a profile needs. A password, a card or a login token is never sent here.
-- p_rows: [{bd, plan, verified, active, first_name, last_name, company, email, headline, summary, city, state, categories}]
-- p_complete: true when p_rows is every verified member the website has, so anyone missing from it lost the mark.
create or replace function dela_website_verified_put(p_rows jsonb, p_complete boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r jsonb; v_bd bigint; v_plan plans; v_person uuid; v_made boolean; v_body jsonb; v_cats jsonb; v_shown int := 0; v_att int := 0; v_skip int := 0;
  v_seen bigint[] := '{}'; v_claim int[]; v_old bd_verified;
begin
  select coalesce(array_agg(c.value::int), '{}') into v_claim from jsonb_each_text(coalesce(dela_setting('claim.plan_ids'), '{}'::jsonb)) c where c.value ~ '^[0-9]+$' and c.value::int > 0;
  for r in select * from jsonb_array_elements(case when jsonb_typeof(p_rows) = 'array' then p_rows else '[]' end) loop
    v_bd := nullif(r->>'bd', '')::bigint;
    if v_bd is null or v_bd <= 0 then v_skip := v_skip + 1; continue; end if;
    v_seen := v_seen || v_bd;
    v_plan := dela_plan_for_bd(coalesce(nullif(r->>'plan', '')::bigint, 0));
    -- A claim listing, or a plan DELA does not know: nothing is made
    if v_plan.code is null or coalesce(nullif(r->>'plan', '')::int, 0) = any(v_claim) then
      update bd_verified set verified = false, changed_at = now(), read_at = now() where bd_member_id = v_bd and verified;
      v_skip := v_skip + 1; continue;
    end if;
    select * into v_old from bd_verified where bd_member_id = v_bd;
    -- The person: found by the website member number, or made ahead of their first sign-in (as the member move does)
    select id into v_person from people where bd_member_id = v_bd;
    v_made := false;
    if v_person is null and coalesce((r->>'verified')::boolean, false) and coalesce((r->>'active')::boolean, false) then
      insert into people (bd_member_id, display_name, email)
      values (v_bd, left(coalesce(nullif(btrim(concat_ws(' ', r->>'first_name', r->>'last_name')), ''), nullif(btrim(r->>'company'), ''), 'Member ' || v_bd), 200), left(lower(coalesce(r->>'email', '')), 320))
      on conflict (bd_member_id) do nothing returning id into v_person;
      if v_person is null then select id into v_person from people where bd_member_id = v_bd; else v_made := true; end if;
    end if;
    insert into bd_verified (bd_member_id, person_id, side, bd_plan_id, verified, active, made_person)
    values (v_bd, v_person, v_plan.side, coalesce(nullif(r->>'plan', '')::int, 0), coalesce((r->>'verified')::boolean, false), coalesce((r->>'active')::boolean, false), v_made)
    on conflict (bd_member_id) do update set person_id = coalesce(bd_verified.person_id, excluded.person_id), side = excluded.side, bd_plan_id = excluded.bd_plan_id,
      verified = excluded.verified, active = excluded.active, made_person = bd_verified.made_person or excluded.made_person, read_at = now(),
      changed_at = case when (bd_verified.verified, bd_verified.active, bd_verified.side) is distinct from (excluded.verified, excluded.active, excluded.side) then now() else bd_verified.changed_at end;
    if v_person is null then v_skip := v_skip + 1; continue; end if;
    if not exists (select 1 from side_profiles where person_id = v_person and side = v_plan.side) then
      perform dela_ensure_side(v_person, v_plan.side, v_plan.code, 'bd');
    end if;
    -- A freelancer with no DELA profile yet gets one from the website's listing. A profile the member already keeps in DELA is never overwritten.
    if v_plan.side = 'freelancer' and not exists (select 1 from member_profiles where person_id = v_person and side = 'freelancer') then
      select coalesce(jsonb_agg(c.key), '[]') into v_cats from jsonb_array_elements_text(case when jsonb_typeof(r->'categories') = 'array' then r->'categories' else '[]' end) k
        join bd_categories c on c.key = k and c.active;
      v_body := jsonb_strip_nulls(jsonb_build_object('first_name', nullif(btrim(r->>'first_name'), ''), 'last_name', nullif(btrim(r->>'last_name'), ''), 'firm_name', nullif(btrim(r->>'company'), ''),
        'headline', nullif(left(btrim(r->>'headline'), 160), ''), 'summary', nullif(left(btrim(r->>'summary'), 4000), ''), 'city', nullif(btrim(r->>'city'), ''), 'state', nullif(btrim(r->>'state'), ''),
        'country', 'US', 'categories', case when jsonb_array_length(v_cats) > 0 then v_cats end, 'source', 'website'));
      -- directory false: DELA never writes this profile back over the website's listing
      insert into member_profiles (person_id, side, body, missing, availability, directory)
      values (v_person, 'freelancer', v_body,
        array(select k from jsonb_array_elements_text(coalesce(dela_setting('profile.required.freelancer'), '[]'::jsonb)) k where coalesce(v_body->>k, '') in ('', '[]')),
        'available', false)
      on conflict (person_id, side) do nothing;
    end if;
    perform dela_profile_refresh(v_person, v_plan.side);
    if (v_old.bd_member_id is null or v_old.verified is distinct from coalesce((r->>'verified')::boolean, false)) then
      perform dela_audit('system', null, 'website_verified_' || case when coalesce((r->>'verified')::boolean, false) then 'on' else 'off' end, 'person', v_person::text,
        jsonb_build_object('bd_member_id', v_bd, 'side', v_plan.side, 'made_person', v_made));
    end if;
    if dela_website_verified(v_person, v_plan.side) then
      if v_plan.side = 'freelancer' then v_shown := v_shown + 1; else v_att := v_att + 1; end if;
    end if;
  end loop;
  -- Members whose mark was taken away on the website: no longer verified here, and Talent drops them at once
  if p_complete then
    for v_old in update bd_verified set verified = false, changed_at = now(), read_at = now() where verified and not (bd_member_id = any(v_seen)) returning * loop
      if v_old.person_id is not null then
        perform dela_profile_refresh(v_old.person_id, v_old.side);
        perform dela_audit('system', null, 'website_verified_off', 'person', v_old.person_id::text, jsonb_build_object('bd_member_id', v_old.bd_member_id, 'side', v_old.side));
      end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'shown', v_shown, 'attorneys', v_att, 'skipped', v_skip);
end $$;
revoke all on function dela_website_verified_put(jsonb, boolean) from public, anon, authenticated;

-- The job's start and end, for the admin card
create or replace function dela_website_verified_begin() returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  update bd_verified_state set status = 'reading', started_at = now(), problem = '' where id = 1 and (status <> 'reading' or started_at < now() - interval '10 minutes');
  return found;
end $$;
create or replace function dela_website_verified_end(p_ok boolean, p_read int, p_problem text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  update bd_verified_state set status = case when p_ok then 'done' else 'failed' end, finished_at = now(), problem = left(coalesce(p_problem, ''), 300),
    read_count = case when p_ok then coalesce(p_read, 0) else read_count end,
    shown = (select count(*) from bd_verified v where v.side = 'freelancer' and v.person_id is not null and dela_website_verified(v.person_id, 'freelancer')),
    attorneys = (select count(*) from bd_verified v where v.side = 'attorney' and v.person_id is not null and dela_website_verified(v.person_id, 'attorney')),
    skipped = (select count(*) from bd_verified v where v.verified and (v.person_id is null or not dela_website_verified(v.person_id, v.side)))
  where id = 1;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_website_verified_begin() from public, anon, authenticated;
revoke all on function dela_website_verified_end(boolean, int, text) from public, anon, authenticated;

-- The admin card: where the reading stands and who counts
create or replace function dela_website_verified_view(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare st bd_verified_state;
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  select * into st from bd_verified_state where id = 1;
  return jsonb_build_object('ok', true, 'switch', (select state from feature_switches where key = 'website_verified'), 'status', st.status, 'started_at', st.started_at, 'finished_at', st.finished_at,
    'read_count', st.read_count, 'shown', st.shown, 'attorneys', st.attorneys, 'skipped', st.skipped, 'problem', st.problem,
    'members', (select coalesce(jsonb_agg(x order by x->>'name'), '[]') from (
      select jsonb_build_object('bd_member_id', v.bd_member_id, 'name', coalesce(pe.display_name, 'Member ' || v.bd_member_id), 'side', v.side, 'bd_plan_id', v.bd_plan_id,
        'verified', v.verified, 'active', v.active, 'counts', v.person_id is not null and dela_website_verified(v.person_id, v.side),
        'readiness', (select sp.readiness_state from side_profiles sp where sp.person_id = v.person_id and sp.side = v.side),
        'signed_in', exists (select 1 from sessions s where s.person_id = v.person_id), 'read_at', v.read_at) x
      from bd_verified v left join people pe on pe.id = v.person_id where v.verified order by v.read_at desc limit 500) t));
end $$;
revoke all on function dela_website_verified_view(uuid) from public, anon, authenticated;

-- "Read now" on the admin card (any Lawfecta Team member)
create or replace function dela_website_verified_read_now(p_actor uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  if not exists (select 1 from feature_switches s where s.key = 'website_verified' and s.state <> 'off') then return jsonb_build_object('ok', false, 'reason', 'switch_off'); end if;
  perform dela_job_enqueue('website_verified', '{"source":"now"}', now(), 'website_verified:now:' || to_char(now(), 'YYYY-MM-DD HH24:MI'), null);
  perform dela_audit('staff', p_actor, 'website_verified_read_now', 'setting', 'website_verified', '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_website_verified_read_now(uuid) from public, anon, authenticated;

-- ---------- The older functions, one expression each ----------
create or replace function dela_patch(p_sig text, p_pairs text[]) returns void language plpgsql as $$
declare v_src text; v_new text; i int;
begin
  select pg_get_functiondef(p_sig::regprocedure) into v_src;
  v_new := v_src;
  for i in 1 .. array_length(p_pairs, 1) / 2 loop
    if position(p_pairs[i * 2] in v_new) > 0 then continue; end if;
    if position(p_pairs[i * 2 - 1] in v_new) = 0 then raise exception '% changed; update 0188 (looking for: %)', p_sig, left(p_pairs[i * 2 - 1], 80); end if;
    v_new := replace(v_new, p_pairs[i * 2 - 1], p_pairs[i * 2]);
  end loop;
  if v_new <> v_src then execute v_new; end if;
end $$;

do $mig$
begin
  -- Verified on the website counts as the check (both sides). A verified freelancer or agency is match-ready without the
  -- DELA profile or a confirmed availability; a verified attorney may post gigs (Stacey 2026-11-30). "Not taking new
  -- work" and a hold still win. Paying still needs the firm's billing details (dela_attorney_eligibility, can_pay).
  perform dela_patch('dela_profile_state(uuid,text)', array[
    $a$  if p_side = 'attorney' then
    v_ver := case
$a$, $a$  if p_side = 'attorney' then
    v_ver := case
      when dela_website_verified(p_person, 'attorney') then 'verified'
$a$,
    $a$    v_ver := case
      when not coalesce((dela_setting('verify.freelancer_linkedin') #>> '{}')::boolean, true) then 'not_required'$a$,
    $a$    v_ver := case
      when dela_website_verified(p_person, 'freelancer') then 'verified'
      when not coalesce((dela_setting('verify.freelancer_linkedin') #>> '{}')::boolean, true) then 'not_required'$a$,
    $a$    when p_side = 'freelancer' and mp.availability = 'unavailable' then 'unavailable'
$a$, $a$    when p_side = 'freelancer' and mp.availability = 'unavailable' then 'unavailable'
    when dela_website_verified(p_person, p_side) then 'match_ready'
$a$]);
  -- Talent and the pages that follow its rule: a website-verified freelancer shows before confirming availability
  perform dela_patch('dela_talent_search(uuid,jsonb)', array[
    $a$and mp.availability_confirmed_at > now() - make_interval(days => v_days)$a$,
    $a$and (mp.availability_confirmed_at > now() - make_interval(days => v_days) or dela_website_verified(sp.person_id, 'freelancer'))$a$]);
  perform dela_patch('dela_talent_shown(uuid)', array[
    $a$and mp.availability_confirmed_at > now() - make_interval(days => dela_int_setting('profile.availability_days', 14)))$a$,
    $a$and (mp.availability_confirmed_at > now() - make_interval(days => dela_int_setting('profile.availability_days', 14)) or dela_website_verified(sp.person_id, 'freelancer')))$a$]);
  -- No email from DELA to a member made from the website's list until they sign in once, and no Pro trial for them
  perform dela_patch('dela_move_quiet(uuid)', array[
    $a$select exists (select 1 from move_links ml join people pe on pe.bd_member_id = ml.new_id where pe.id = p_person and ml.status = 'done')$a$,
    $a$select (exists (select 1 from move_links ml join people pe on pe.bd_member_id = ml.new_id where pe.id = p_person and ml.status = 'done')
       or exists (select 1 from bd_verified v join people pe on pe.bd_member_id = v.bd_member_id where pe.id = p_person and v.made_person))$a$]);
  perform dela_patch('dela_move_made(bigint)', array[
    $a$select exists (select 1 from move_links ml where ml.new_id = p_bd and ml.how = 'created' and ml.status = 'done')$a$,
    $a$select exists (select 1 from move_links ml where ml.new_id = p_bd and ml.how = 'created' and ml.status = 'done')
     or exists (select 1 from bd_verified v where v.bd_member_id = p_bd and v.made_person)$a$]);
  -- Hourly reading of the website
  perform dela_patch('dela_maybe_queue_daily()', array[
    $a$perform dela_job_enqueue('links_hourly', '{}', now(), 'links_hourly:' || to_char(local, 'YYYY-MM-DD HH24'));$a$,
    $a$perform dela_job_enqueue('links_hourly', '{}', now(), 'links_hourly:' || to_char(local, 'YYYY-MM-DD HH24'));
  if exists (select 1 from feature_switches s where s.key = 'website_verified' and s.state <> 'off') then
    perform dela_job_enqueue('website_verified', '{"source":"hourly"}', now(), 'website_verified:' || to_char(local, 'YYYY-MM-DD HH24'));
  end if;$a$]);
end $mig$;
drop function if exists dela_patch(text, text[]);

-- Every profile already in DELA is checked again against the rule (nothing changes while the switch is off)
do $mig$
declare r record;
begin
  for r in select person_id, side from side_profiles loop perform dela_profile_refresh(r.person_id, r.side); end loop;
end $mig$;
