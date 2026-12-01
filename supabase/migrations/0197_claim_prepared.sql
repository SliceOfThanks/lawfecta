-- Step 101, final pass (Stacey 2026-12-01): the claim page shows a listing exactly as its Talent profile would look,
-- fed by what the team imported into the website and by content the team prepares from a spreadsheet through the
-- Team connector. Nothing prepared shows until an owner approves it. When the person claims, the approved sections
-- become their own DELA profile, and prepared promotions and articles wait on their Profile page for them to add.
-- Empty sections on the claim page show example content, marked "Example", from the setting claim.examples.
-- Additive: one table, two settings, functions, and dela_claim_finish patched in place.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('claim.prepare_limits', '{"services": 8, "promotions": 3, "articles": 3, "list_items": 25, "rows_per_call": 50}'::jsonb,
    'Prepared listings: most services, promotions, articles and list items for one listing, and listings in one call', 'Pipeline', '', 'O', 'Claude 2026-12-01 (step 101)', ''),
  ('claim.examples', '{
    "freelancer": {
      "headline": "Litigation paralegal helping small firms meet every deadline",
      "summary": "I help attorneys at small firms keep cases moving: drafting discovery, organizing documents and tracking deadlines, so the attorney can focus on strategy and clients.",
      "experience": "Litigation paralegal at a small firm - 5 years\nLegal assistant at a solo practice - 2 years",
      "skills": ["Discovery drafting", "Document review", "Deadline calendaring"],
      "services": [
        {"title": "Discovery responses, first draft", "for_whom": "Small firms with a discovery deadline coming up", "price_from_cents": 4500, "price_to_cents": 6500, "unit": "hour"},
        {"title": "Document review and summary", "for_whom": "Attorneys who need the key points of a large production", "price_from_cents": 40000, "price_to_cents": null, "unit": "project"}],
      "promotions": [{"title": "10% off your first project", "text": "New clients on Lawfecta get 10% off their first project with me.", "code": "WELCOME10", "ends": null}],
      "articles": [{"title": "Five things to send your paralegal before a deadline", "text": "A short checklist that saves a day of back and forth: the case caption, the deadline, the documents, the tone you want, and who signs."}]
    },
    "agency": {
      "headline": "A team of legal professionals for overflow work",
      "summary": "Our team takes on overflow work for law firms: drafting, document review, intake and billing support, with one point of contact for every project.",
      "experience": "Legal support agency - 6 years",
      "skills": ["Overflow drafting", "Intake", "Billing support"],
      "services": [
        {"title": "Overflow drafting", "for_whom": "Firms with more drafting than staff this month", "price_from_cents": 5000, "price_to_cents": 7500, "unit": "hour"},
        {"title": "Client intake handled for you", "for_whom": "Firms that miss calls or leads", "price_from_cents": 150000, "price_to_cents": null, "unit": "project"}],
      "promotions": [{"title": "First week free of setup fees", "text": "Start with us this month and we waive the setup fee.", "code": "", "ends": null}],
      "articles": [{"title": "When to bring in an agency instead of hiring", "text": "Three signs your firm needs flexible help rather than another full-time hire."}]
    }
  }'::jsonb,
    'Claim page: the example content shown in empty sections of an unclaimed listing (marked Example)', 'Pipeline', '', 'O', 'Claude 2026-12-01 (step 101)',
    'Never copied into a member''s profile. Edit freely; prices are in cents.')
on conflict (key) do nothing;

create table if not exists claim_prepared (
  bd_member_id bigint primary key check (bd_member_id > 0),
  body jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  request_id text not null default '',
  made_by uuid references people(id),
  made_at timestamptz not null default now(),
  approved_by uuid references people(id),
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table claim_prepared enable row level security;

-- The Team connector hands over checked sections for one or more listings. A new save makes the listing a draft
-- again, so a change is never shown before an owner looks at it. Owners only.
create or replace function dela_claim_prepare_save(p_actor uuid, p_rows jsonb, p_request_id text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r jsonb; n int := 0;
begin
  perform dela_require_staff(p_actor, '{}');
  if coalesce(p_request_id, '') = '' then return jsonb_build_object('ok', false, 'reason', 'request_id_needed'); end if;
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    insert into claim_prepared (bd_member_id, body, status, request_id, made_by, made_at, updated_at, approved_by, approved_at)
    values ((r->>'bd_member_id')::bigint, coalesce(r->'body', '{}'::jsonb), 'draft', p_request_id, p_actor, now(), now(), null, null)
    on conflict (bd_member_id) do update set
      body = case when claim_prepared.request_id = excluded.request_id then claim_prepared.body else excluded.body end,
      status = case when claim_prepared.request_id = excluded.request_id then claim_prepared.status else 'draft' end,
      request_id = excluded.request_id, made_by = excluded.made_by, updated_at = now(),
      approved_by = case when claim_prepared.request_id = excluded.request_id then claim_prepared.approved_by end,
      approved_at = case when claim_prepared.request_id = excluded.request_id then claim_prepared.approved_at end;
    n := n + 1;
  end loop;
  perform dela_audit('staff', p_actor, 'claim_prepared_saved', 'claim_prepared', p_request_id, jsonb_build_object('listings', n));
  return jsonb_build_object('ok', true, 'saved', n);
end $$;
revoke all on function dela_claim_prepare_save(uuid, jsonb, text) from public, anon, authenticated;

-- The list for the admin card and the connector (growth may read)
create or replace function dela_claim_prepared_list(p_actor uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['growth']);
  return jsonb_build_object('ok', true, 'rows', (select coalesce(jsonb_agg(jsonb_build_object('bd_member_id', c.bd_member_id, 'status', c.status, 'updated_at', c.updated_at, 'approved_at', c.approved_at,
      'claimed', dela_claim_taken(c.bd_member_id),
      'parts', (select coalesce(jsonb_agg(k order by k), '[]') from jsonb_object_keys(c.body) k)) order by c.updated_at desc), '[]') from (select * from claim_prepared order by updated_at desc limit 300) c));
end $$;
revoke all on function dela_claim_prepared_list(uuid) from public, anon, authenticated;

-- One listing's prepared sections. p_any: drafts too (for the team's preview); otherwise approved only.
create or replace function dela_claim_prepared_of(p_bd bigint, p_any boolean) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('status', status, 'body', body) from claim_prepared where bd_member_id = p_bd and (p_any or status = 'approved')
$$;
revoke all on function dela_claim_prepared_of(bigint, boolean) from public, anon, authenticated;

create or replace function dela_claim_prepared_set(p_actor uuid, p_bd bigint, p_approve boolean) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int;
begin
  perform dela_require_staff(p_actor, '{}');
  update claim_prepared set status = case when p_approve then 'approved' else 'draft' end,
    approved_by = case when p_approve then p_actor end, approved_at = case when p_approve then now() end, updated_at = now()
  where bd_member_id = p_bd;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  perform dela_audit('staff', p_actor, case when p_approve then 'claim_prepared_approved' else 'claim_prepared_taken_back' end, 'bd_member', p_bd::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_claim_prepared_set(uuid, bigint, boolean) from public, anon, authenticated;

-- At the claim: the approved sections join the profile made from the listing (a freelancer or agency profile).
-- Examples never come. Prepared promotions and articles stay with the claim (dela_claim_posts_of) until the member
-- says they added them on the website.
create or replace function dela_claim_prepared_profile(p_bd bigint, p_side text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_side <> 'freelancer' then '{}'::jsonb else coalesce((
    select jsonb_strip_nulls(jsonb_build_object(
      'headline', nullif(left(c.body->>'headline', 160), ''), 'summary', nullif(left(c.body->>'summary', 4000), ''),
      'experience', nullif(left(c.body->>'experience', 4000), ''), 'education', nullif(left(c.body->>'education', 2000), ''),
      'skills', case when jsonb_typeof(c.body->'skills') = 'array' then c.body->'skills' end,
      'software', case when jsonb_typeof(c.body->'software') = 'array' then c.body->'software' end,
      'practice_areas', case when jsonb_typeof(c.body->'practice_areas') = 'array' then c.body->'practice_areas' end,
      'services', case when jsonb_typeof(c.body->'services') = 'array' then c.body->'services' end))
    from claim_prepared c where c.bd_member_id = p_bd and c.status = 'approved'), '{}'::jsonb) end
$$;
revoke all on function dela_claim_prepared_profile(bigint, text) from public, anon, authenticated;

do $patch$
declare v text;
begin
  v := pg_get_functiondef('dela_claim_finish(jsonb)'::regprocedure);
  if position('''source'', ''website''));' in v) = 0 then raise exception 'dela_claim_finish: the profile line was not found'; end if;
  v := replace(v, '''source'', ''website''));', '''source'', ''website'')) || dela_claim_prepared_profile(v_bd, v_side);');
  execute v;
end $patch$;

alter table claims add column if not exists posts_done_at timestamptz;

-- The approved promotions and articles prepared for a member who claimed, until they mark them added
create or replace function dela_claim_posts_of(p_person uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('promotions', coalesce(cp.body->'promotions', '[]'::jsonb), 'articles', coalesce(cp.body->'articles', '[]'::jsonb))
  from claims c join claim_prepared cp on cp.bd_member_id = c.bd_member_id and cp.status = 'approved'
  where c.person_id = p_person and c.posts_done_at is null
    and jsonb_array_length(coalesce(cp.body->'promotions', '[]'::jsonb)) + jsonb_array_length(coalesce(cp.body->'articles', '[]'::jsonb)) > 0
  limit 1
$$;
revoke all on function dela_claim_posts_of(uuid) from public, anon, authenticated;

create or replace function dela_claim_posts_done(p_person uuid) returns jsonb language sql set search_path = public, extensions, pg_temp as $$
  with u as (update claims set posts_done_at = now() where person_id = p_person and posts_done_at is null returning 1)
  select jsonb_build_object('ok', true, 'changed', (select count(*) from u))
$$;
revoke all on function dela_claim_posts_done(uuid) from public, anon, authenticated;
