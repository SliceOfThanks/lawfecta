-- Step 112b (docs/briefs/step-112b-promotion-editor.md), Stacey 2026-12-11: "all on platform post types need to be built
-- into /dela". A freelancer adds, changes and removes a promotion on a DELA screen; DELA saves it to the website as a
-- post of the Promotion post type (bd.promotions_data_id, 7) through the website's API. The website's member pages
-- (/account/promotions/...) are never used. The website stays the one record of the promotion: DELA keeps no copy,
-- only the request ids that stop one click from making two promotions.
-- Additive: one table, five settings, three functions; nothing removed or renamed. Safe to run twice.

create table if not exists promotion_requests (
  person_id uuid not null references people (id) on delete cascade,
  request_id text not null check (length(request_id) between 8 and 80),
  post_id text,
  created_at timestamptz not null default now(),
  primary key (person_id, request_id)
);
alter table promotion_requests enable row level security;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('promotions.title_max', '100'::jsonb, 'Longest promotion title, in characters', 'Promotions', 'characters', 'C', 'Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief)', ''),
  ('promotions.text_max', '600'::jsonb, 'Longest promotion text, in characters', 'Promotions', 'characters', 'C', 'Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief)', 'About 100 words.'),
  ('promotions.code_max', '30'::jsonb, 'Longest promotion code, in characters', 'Promotions', 'characters', 'C', 'Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief)', 'Letters, numbers and dashes.'),
  ('promotions.max_days', '365'::jsonb, 'Latest end date of a promotion, in days from today', 'Promotions', 'days', 'C', 'Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief)', 'Every promotion has an end date, so none stays up forever.'),
  ('promotions.max_current', '5'::jsonb, 'Current promotions one freelancer can have at a time', 'Promotions', 'promotions', 'C', 'Stacey 2026-12-13 (approved; suggested by Claude in the step 112b brief)', 'Ended and removed promotions do not count.')
on conflict (key) do nothing;
insert into decision_log (decision_id, status, version, value, note)
select s.key, s.status, 'step-112b', s.value, 'Starting value (step 112b, the promotion form in DELA)' from settings s
where s.key like 'promotions.%' and not exists (select 1 from decision_log d where d.decision_id = s.key);

-- Takes a request id for one save. new: go ahead. done: this request already saved post_id. busy: the same request is
-- running now. other: another save of this member is running now (two tabs), so the count of current promotions is
-- always read by one save at a time. A request that never finished (no post id after two minutes) may be taken again.
create or replace function dela_promotion_claim(p_person uuid, p_request text) returns jsonb language plpgsql as $$
declare v promotion_requests;
begin
  if p_person is null or p_request is null or length(p_request) not between 8 and 80 then return jsonb_build_object('state', 'bad'); end if;
  -- One member's saves run one after another
  perform pg_advisory_xact_lock(hashtextextended('promotion:' || p_person::text, 0));
  if exists (select 1 from promotion_requests where person_id = p_person and request_id <> p_request and post_id is null and created_at > now() - interval '2 minutes') then
    return jsonb_build_object('state', 'other');
  end if;
  insert into promotion_requests (person_id, request_id) values (p_person, p_request) on conflict do nothing;
  if found then return jsonb_build_object('state', 'new'); end if;
  select * into v from promotion_requests where person_id = p_person and request_id = p_request for update;
  if v.post_id is not null then return jsonb_build_object('state', 'done', 'post_id', v.post_id); end if;
  if v.created_at < now() - interval '2 minutes' then
    update promotion_requests set created_at = now() where person_id = p_person and request_id = p_request;
    return jsonb_build_object('state', 'new');
  end if;
  return jsonb_build_object('state', 'busy');
end $$;

create or replace function dela_promotion_done(p_person uuid, p_request text, p_post text) returns void language sql as $$
  update promotion_requests set post_id = p_post where person_id = p_person and request_id = p_request;
$$;

-- A save that failed before the website made anything: the same request may be tried again at once
create or replace function dela_promotion_release(p_person uuid, p_request text) returns void language sql as $$
  delete from promotion_requests where person_id = p_person and request_id = p_request and post_id is null;
$$;

revoke all on function dela_promotion_claim(uuid, text) from public;
revoke all on function dela_promotion_done(uuid, text, text) from public;
revoke all on function dela_promotion_release(uuid, text) from public;
grant execute on function dela_promotion_claim(uuid, text) to service_role;
grant execute on function dela_promotion_done(uuid, text, text) to service_role;
grant execute on function dela_promotion_release(uuid, text) to service_role;
alter function dela_promotion_claim(uuid, text) set search_path = public;
alter function dela_promotion_done(uuid, text, text) set search_path = public;
alter function dela_promotion_release(uuid, text) set search_path = public;
