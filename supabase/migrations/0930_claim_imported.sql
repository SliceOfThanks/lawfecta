-- Step 82e, release 1: claim listings imported in the website's back office are the team's to manage
-- (docs/briefs/step-82e-prepared-process-pack.md; Stacey 2026-12-28 and 2027-01-01).
-- 1. Claim plans are a list for each kind of listing (attorney, freelancer, agency), in one setting Stacey edits.
--    The old settings claim.plan_ids and pipeline.claim_plan_ids stay for older versions and are no longer read.
-- 2. "Read new listings from the website": every active member on a claim plan is kept as a claim listing, checked for
--    duplicates and for people who asked not to be listed, and an attorney listing joins the pipeline as "listing built".
-- 3. The kept copy answers the list of public links and lets a claim link be made without a second read of the website.
-- Additive: new columns, new functions, and the eight functions that read the old settings now read the lists.

insert into settings (key, value, label, section, unit, status, source, note)
select 'claim.plans_by_kind',
  jsonb_build_object(
    'attorney', case when coalesce((o.value->>'attorney'), '') ~ '^[1-9][0-9]{0,8}$' then jsonb_build_array((o.value->>'attorney')::int) else '[]'::jsonb end,
    'freelancer', case when coalesce((o.value->>'freelancer'), '') ~ '^[1-9][0-9]{0,8}$' then jsonb_build_array((o.value->>'freelancer')::int) else '[]'::jsonb end,
    'agency', case when coalesce((o.value->>'agency'), '') ~ '^[1-9][0-9]{0,8}$' then jsonb_build_array((o.value->>'agency')::int) else '[]'::jsonb end),
  'Claim listings: the website plan numbers that are claim plans, for each kind of listing', 'Pipeline', '', 'C',
  'Stacey 2026-12-28 (step 82e): attorneys, freelancers and agencies each have their own claim listing memberships',
  'A list of website plan numbers for attorney, for freelancer and for agency, for example {"attorney": [15], "freelancer": [6], "agency": [16]}. The first number of a kind is the plan Dela AI creates new listings on. A plan number belongs to one kind only.'
from (select coalesce((select value from settings where key = 'claim.plan_ids'), '{}'::jsonb) as value) o
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('claim.import_fresh_hours', '24'::jsonb, 'Claim listings: how long a listing read from the website counts as checked', 'Pipeline', 'hours', 'O', 'Claude 2027-01-01 (step 82e)',
   'Within this time a claim link is made from the kept copy, with no second read of the website. After it, the website is read again for that listing.'),
  ('claim.import_max', '2000'::jsonb, 'Claim listings: most listings read from the website for one claim plan in one go', 'Pipeline', 'listings', 'O', 'Claude 2027-01-01 (step 82e)',
   'The website is read 100 listings at a time. A plan with more listings than this is reported as not read completely.')
on conflict (key) do nothing;

update settings set note = 'No longer read (step 82e). The claim plans are in "Claim listings: the website plan numbers that are claim plans, for each kind of listing".'
  where key in ('claim.plan_ids', 'pipeline.claim_plan_ids');

alter table claim_batches add column if not exists source text not null default 'sheet';
do $c$ begin
  if not exists (select 1 from pg_constraint where conname = 'claim_batches_source_check') then
    alter table claim_batches add constraint claim_batches_source_check check (source in ('sheet', 'import'));
  end if;
end $c$;
-- seen_at: the last time the website showed this listing active on a claim plan. plan_id: the plan it was on then.
alter table claim_listings add column if not exists seen_at timestamptz;
alter table claim_listings add column if not exists plan_id int;
-- AI review 171: a listing of someone who asked not to be listed is marked, and gets no claim link
alter table claim_listings add column if not exists asked_out boolean not null default false;

-- The claim plans for each kind, as lists. A kind missing from the new setting falls back to the old one. A plan named
-- under two kinds counts for the first of attorney, freelancer, agency.
create or replace function dela_claim_plan_lists() returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v jsonb := coalesce(dela_setting('claim.plans_by_kind'), '{}'::jsonb); o jsonb := coalesce(dela_setting('claim.plan_ids'), '{}'::jsonb);
  k text; a jsonb; e jsonb; n int; seen int[] := '{}'; list int[]; r jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object' then v := '{}'::jsonb; end if;
  if jsonb_typeof(o) is distinct from 'object' then o := '{}'::jsonb; end if;
  foreach k in array array['attorney', 'freelancer', 'agency'] loop
    a := case when v ? k then v->k else o->k end;
    if a is null or jsonb_typeof(a) = 'null' then a := '[]'::jsonb; elsif jsonb_typeof(a) <> 'array' then a := jsonb_build_array(a); end if;
    list := '{}';
    for e in select t.value from jsonb_array_elements(a) with ordinality t order by t.ordinality loop
      if jsonb_typeof(e) = 'number' and e::text ~ '^[1-9][0-9]{0,8}$' then
        n := (e::text)::int;
        if not (n = any(seen)) then seen := seen || n; list := list || n; end if;
      end if;
    end loop;
    r := r || jsonb_build_object(k, to_jsonb(list));
  end loop;
  return r;
end $$;
revoke all on function dela_claim_plan_lists() from public, anon, authenticated;

create or replace function dela_claim_plan_all() returns int[] language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(array_agg(x.n order by x.n), '{}') from (select distinct (e.value)::text::int n from jsonb_each(dela_claim_plan_lists()) k, jsonb_array_elements(k.value) e) x
$$;
revoke all on function dela_claim_plan_all() from public, anon, authenticated;

-- The attorney claim plans only: the pipeline is for attorneys (AI review 171)
create or replace function dela_claim_plan_attorney() returns int[] language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(array_agg((e.value)::text::int), '{}') from jsonb_array_elements(dela_claim_plan_lists()->'attorney') e
$$;
revoke all on function dela_claim_plan_attorney() from public, anon, authenticated;

create or replace function dela_claim_plan_kind(p_plan int) returns text language sql stable set search_path = public, extensions, pg_temp as $$
  select k.key from jsonb_each(dela_claim_plan_lists()) k where k.value @> to_jsonb(p_plan) limit 1
$$;
revoke all on function dela_claim_plan_kind(int) from public, anon, authenticated;

-- The shape older code reads: one plan number for each kind (the first of its list, 0 when the kind has none)
create or replace function dela_claim_plan_first() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_object_agg(k.key, coalesce((k.value->>0)::int, 0)), '{}'::jsonb) from jsonb_each(dela_claim_plan_lists()) k
$$;
revoke all on function dela_claim_plan_first() from public, anon, authenticated;

-- The eight functions that read the old settings now read the lists. Each must change, or the migration stops.
do $mig$
declare r record; d text; n text; v_seen int := 0;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and p.proname in ('dela_pipeline_add', 'dela_pipeline_rules', 'dela_claim_next', 'dela_claim_batches', 'dela_claim_open', 'dela_website_verified', 'dela_website_verified_put', 'dela_claim_result') loop
    d := pg_get_functiondef(r.oid); n := d; v_seen := v_seen + 1;
    n := replace(n, $a$jsonb_each_text(coalesce(dela_setting('claim.plan_ids'), '{}'::jsonb)) c$a$, $b$(select q.n::text as value from unnest(dela_claim_plan_all()) q(n)) c$b$);
    n := replace(n, $a$'plans', dela_setting('claim.plan_ids')$a$, $b$'plans', dela_claim_plan_first(), 'plan_lists', dela_claim_plan_lists()$b$);
    n := replace(n, $a$dela_setting('claim.plan_ids')$a$, 'dela_claim_plan_first()');
    n := replace(n, $a$dela_setting('pipeline.claim_plan_ids') @> to_jsonb(v_plan)$a$, 'v_plan = any(dela_claim_plan_attorney())');
    n := replace(n, $a$'claim_plan_ids', dela_setting('pipeline.claim_plan_ids')$a$, $b$'claim_plan_ids', to_jsonb(dela_claim_plan_all()), 'claim_plans_by_kind', dela_claim_plan_lists()$b$);
    if n = d then raise exception 'step 82e: the function % did not change', r.proname; end if;
    if n like '%claim.plan_ids%' or n like '%pipeline.claim_plan_ids%' then raise exception 'step 82e: the function % still reads an old claim plan setting', r.proname; end if;
    execute n;
  end loop;
  if v_seen <> 8 then raise exception 'step 82e: expected 8 functions to change, found %', v_seen; end if;
end $mig$;

-- The listings read from the website. p_rows: bd_member_id, plan_id, listing_type, first_name, last_name, company, city,
-- state, website, description, email, listing_path, listed_at. A listing not kept yet is kept as "created" in a batch of
-- its own (source import); one kept already is refreshed. Flags are words for the team; an email is never returned.
create or replace function dela_claim_import_save(p_actor uuid, p_rows jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x jsonb; v_bd bigint; v_plan int; v_kind text; l claim_listings; v_batch uuid; v_no int := 0; v_host text; v_key text; v_email text; v_name text; v_other bigint;
  v_flags text[]; v_flagged jsonb := '[]'::jsonb; v_new_rows jsonb := '[]'::jsonb; v_read int := 0; v_new int := 0; v_known int := 0; v_claimed int := 0; v_not_claim int := 0; v_pipe int := 0; v_kinds jsonb := '{}'::jsonb;
  v_first text; v_last text; v_company text; v_state text; v_web text; v_listed timestamptz; v_asked boolean; v_was_new boolean;
begin
  perform dela_claim_staff(p_actor);
  if not dela_switch_on('claim_listings', p_actor) then return jsonb_build_object('ok', false, 'reason', 'claims_off'); end if;
  for x in select * from jsonb_array_elements(case when jsonb_typeof(p_rows) = 'array' then p_rows else '[]'::jsonb end) loop
    if coalesce(x->>'bd_member_id', '') !~ '^[1-9][0-9]{0,11}$' then continue; end if;
    v_bd := (x->>'bd_member_id')::bigint; v_read := v_read + 1;
    v_plan := case when coalesce(x->>'plan_id', '') ~ '^[1-9][0-9]{0,8}$' then (x->>'plan_id')::int end;
    v_kind := dela_claim_plan_kind(v_plan);
    if v_kind is null then v_not_claim := v_not_claim + 1; continue; end if;
    if v_kind = 'freelancer' and lower(coalesce(x->>'listing_type', '')) = 'company' then v_kind := 'agency'; end if;
    if dela_claim_taken(v_bd) then v_claimed := v_claimed + 1; continue; end if;
    v_first := left(coalesce(x->>'first_name', ''), 80); v_last := left(coalesce(x->>'last_name', ''), 80); v_company := left(coalesce(x->>'company', ''), 160);
    v_state := left(coalesce(x->>'state', ''), 40); v_web := left(coalesce(x->>'website', ''), 300); v_email := left(lower(btrim(coalesce(x->>'email', ''))), 200);
    v_name := coalesce(nullif(btrim(v_first || ' ' || v_last), ''), v_company);
    v_listed := case when coalesce(x->>'listed_at', '') ~ '^\d{4}-\d{2}-\d{2}' then (left(x->>'listed_at', 10))::date::timestamptz end;
    v_host := dela_claim_host(v_web); v_key := dela_claim_name_key(v_first, v_last, v_company, v_state);
    v_flags := '{}'; v_other := null; v_was_new := false;
    select * into l from claim_listings where bd_member_id = v_bd and status in ('created', 'removed') order by (status = 'created') desc limit 1;
    if l.id is not null and l.status = 'removed' then
      -- Taken down before, and active on the website again: nothing is changed, the team is told
      v_flagged := v_flagged || jsonb_build_object('bd_member_id', v_bd, 'name', v_name, 'kind', v_kind, 'flags', jsonb_build_array('taken_down_before'));
      continue;
    end if;
    v_asked := exists (select 1 from claim_removed r where (v_host <> '' and r.website_host = v_host) or (r.name_key <> '' and r.name_key = v_key) or (v_email <> '' and r.email = v_email));
    if v_asked then v_flags := array_append(v_flags, 'asked_not_to_be_listed'); end if;
    select o.bd_member_id into v_other from claim_listings o where o.status in ('ready', 'created') and o.bd_member_id is distinct from v_bd
      and ((v_email <> '' and lower(o.email) = v_email) or (v_name <> '' and dela_claim_name_key(o.first_name, o.last_name, o.company, o.state) = v_key)) order by o.bd_member_id nulls last limit 1;
    if found then v_flags := array_append(v_flags, 'duplicate'); end if;
    if v_email <> '' and exists (select 1 from people pe where lower(pe.email) = v_email and pe.bd_member_id is distinct from v_bd) then v_flags := array_append(v_flags, 'already_a_member'); end if;
    if l.id is not null then
      update claim_listings set kind = v_kind, first_name = v_first, last_name = v_last, company = v_company, city = left(coalesce(x->>'city', ''), 80), state = v_state, website = v_web,
        email = case when v_email <> '' then v_email else email end, listing_path = case when coalesce(x->>'listing_path', '') <> '' then left(x->>'listing_path', 200) else listing_path end,
        seen_at = now(), plan_id = v_plan, asked_out = v_asked where id = l.id;
      v_known := v_known + 1;
    else
      if v_batch is null then
        insert into claim_batches (status, note, request_id, created_by, approved_by, approved_at, finished_at, source)
        values ('done', 'Read from the website', 'import:' || gen_random_uuid()::text, p_actor, p_actor, now(), now(), 'import') returning id into v_batch;
      end if;
      v_no := v_no + 1;
      insert into claim_listings (batch_id, row_no, kind, first_name, last_name, company, city, state, website, description, email, status, problem, bd_member_id, listing_path, seen_at, plan_id, asked_out)
      values (v_batch, v_no, v_kind, v_first, v_last, v_company, left(coalesce(x->>'city', ''), 80), v_state, v_web, left(coalesce(x->>'description', ''), 600), v_email, 'created',
        case when v_asked then 'This person or firm asked not to be listed.' when 'duplicate' = any(v_flags) then 'The same name and state, or the same email, as website member ' || coalesce(v_other::text, '') || '.'
             when 'already_a_member' = any(v_flags) then 'A Dela AI member already has this email address.' else '' end,
        v_bd, left(coalesce(x->>'listing_path', ''), 200), now(), v_plan, v_asked);
      v_new := v_new + 1; v_was_new := true;
      v_new_rows := v_new_rows || jsonb_build_object('bd_member_id', v_bd, 'kind', v_kind, 'name', v_name, 'company', v_company, 'city', left(coalesce(x->>'city', ''), 80), 'state', v_state);
    end if;
    v_kinds := v_kinds || jsonb_build_object(v_kind, jsonb_build_object('new', coalesce((v_kinds->v_kind->>'new')::int, 0) + (case when v_was_new then 1 else 0 end), 'known', coalesce((v_kinds->v_kind->>'known')::int, 0) + (case when v_was_new then 0 else 1 end)));
    if array_length(v_flags, 1) > 0 and v_was_new then
      v_flagged := v_flagged || jsonb_build_object('bd_member_id', v_bd, 'name', v_name, 'kind', v_kind, 'flags', to_jsonb(v_flags), 'other_bd_member_id', v_other);
    end if;
    -- An attorney listing joins the pipeline as "listing built", once. Someone who asked not to be listed does not.
    if v_kind = 'attorney' and not v_asked then
      insert into pipeline_attorneys (bd_member_id, name, firm, website, city, state, listing_path, plan_id, listed_at, added_by)
      values (v_bd, left(btrim(v_first || ' ' || v_last), 160), v_company, v_web, left(coalesce(x->>'city', ''), 80), v_state, left(coalesce(x->>'listing_path', ''), 200), v_plan, v_listed, p_actor)
      on conflict (bd_member_id) do update set name = case when excluded.name <> '' then excluded.name else pipeline_attorneys.name end, firm = case when excluded.firm <> '' then excluded.firm else pipeline_attorneys.firm end,
        website = case when excluded.website <> '' then excluded.website else pipeline_attorneys.website end, city = case when excluded.city <> '' then excluded.city else pipeline_attorneys.city end,
        state = case when excluded.state <> '' then excluded.state else pipeline_attorneys.state end, listing_path = case when excluded.listing_path <> '' then excluded.listing_path else pipeline_attorneys.listing_path end,
        plan_id = coalesce(excluded.plan_id, pipeline_attorneys.plan_id), listed_at = coalesce(pipeline_attorneys.listed_at, excluded.listed_at), refreshed_at = now();
      if not exists (select 1 from pipeline_events where bd_member_id = v_bd and stage = 'listing_built') then
        insert into pipeline_events (bd_member_id, stage, at, by_person, tool, note) values (v_bd, 'listing_built', coalesce(v_listed, now()), p_actor, 'website', 'Read from the website');
        v_pipe := v_pipe + 1;
      end if;
    end if;
  end loop;
  if v_new > 0 or v_pipe > 0 then
    perform dela_audit('staff', p_actor, 'claim_import_read', 'claim_batch', coalesce(v_batch::text, ''), jsonb_build_object('read', v_read, 'new', v_new, 'known', v_known, 'pipeline_added', v_pipe));
  end if;
  return jsonb_build_object('ok', true, 'read', v_read, 'new', v_new, 'known', v_known, 'claimed', v_claimed, 'not_claim', v_not_claim, 'pipeline_added', v_pipe, 'by_kind', v_kinds, 'flagged', v_flagged, 'new_listings', v_new_rows, 'batch_id', v_batch);
end $$;
revoke all on function dela_claim_import_save(uuid, jsonb) from public, anon, authenticated;

-- The kept copy, for the list of public links. p: kind, q, only_unclaimed (default true), limit, offset.
create or replace function dela_claim_kept(p_actor uuid, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_kind text := coalesce(p->>'kind', ''); v_q text := lower(btrim(coalesce(p->>'q', ''))); v_all boolean := coalesce(p->>'only_unclaimed', '') = 'false';
  v_limit int := least(greatest(case when coalesce(p->>'limit', '') ~ '^[0-9]{1,4}$' then (p->>'limit')::int else 200 end, 1), 500);
  v_offset int := case when coalesce(p->>'offset', '') ~ '^[0-9]{1,6}$' then (p->>'offset')::int else 0 end; v_total int; v_rows jsonb;
begin
  perform dela_require_staff(p_actor, array['growth']);
  select count(*) into v_total from claim_listings l where l.status = 'created' and l.bd_member_id is not null and (v_kind = '' or l.kind = v_kind)
    and (v_all or not dela_claim_taken(l.bd_member_id))
    and (v_q = '' or lower(l.first_name || ' ' || l.last_name || ' ' || l.company || ' ' || l.city || ' ' || l.bd_member_id::text) like '%' || replace(replace(v_q, '%', ''), '_', '') || '%');
  select coalesce(jsonb_agg(to_jsonb(r) order by r.bd_member_id desc), '[]') into v_rows from (
    select l.bd_member_id, l.kind, coalesce(nullif(btrim(l.first_name || ' ' || l.last_name), ''), l.company) as name, l.company, l.city, l.state, l.seen_at, l.problem as flag,
      (select b.source from claim_batches b where b.id = l.batch_id) as source, dela_claim_taken(l.bd_member_id) as claimed,
      exists (select 1 from claim_links k where k.bd_member_id = l.bd_member_id and k.dead_at is null and k.claimed_at is null) as has_claim_link,
      exists (select 1 from pipeline_attorneys a where a.bd_member_id = l.bd_member_id and not a.left_out) as in_pipeline
    from claim_listings l where l.status = 'created' and l.bd_member_id is not null and (v_kind = '' or l.kind = v_kind)
      and (v_all or not dela_claim_taken(l.bd_member_id))
      and (v_q = '' or lower(l.first_name || ' ' || l.last_name || ' ' || l.company || ' ' || l.city || ' ' || l.bd_member_id::text) like '%' || replace(replace(v_q, '%', ''), '_', '') || '%')
    order by l.bd_member_id desc limit v_limit offset v_offset) r;
  return jsonb_build_object('ok', true, 'total', v_total, 'listings', v_rows, 'last_read_at', (select max(seen_at) from claim_listings));
end $$;
revoke all on function dela_claim_kept(uuid, jsonb) from public, anon, authenticated;

-- Which of these listings were seen on the website recently enough to make a claim link with no second read
create or replace function dela_claim_fresh(p_ids bigint[]) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_object_agg(l.bd_member_id::text, coalesce(nullif(btrim(l.first_name || ' ' || l.last_name), ''), l.company)), '{}'::jsonb)
  from claim_listings l where l.bd_member_id = any(p_ids) and l.status = 'created' and not l.asked_out
    and l.seen_at > now() - make_interval(hours => greatest(dela_int_setting('claim.import_fresh_hours', 24), 0))
$$;
revoke all on function dela_claim_fresh(bigint[]) from public, anon, authenticated;

-- AI review 171: the listings of people who asked not to be listed. A claim link is never made for one.
create or replace function dela_claim_asked(p_ids bigint[]) returns bigint[] language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(array_agg(distinct l.bd_member_id), '{}') from claim_listings l where l.bd_member_id = any(p_ids) and l.asked_out
$$;
revoke all on function dela_claim_asked(bigint[]) from public, anon, authenticated;
