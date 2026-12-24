-- Step 145 (docs/briefs/step-145-community-manage.md, Stacey 2026-12-24): Community discussions, managed.
-- Labels, pinning, closing, replies to a reply (two levels), images on posts, and the admin page "Discussions".
-- Everything sits behind the switch community_hub of step 144; with it off, the page and the functions of step 69
-- work as before (supabase/tests/community_boards_test.sql holds them to it).
-- Additive: settings, two tables, columns and functions. Nothing is removed or renamed. The trigger that keeps
-- community_edits append-only now lets one change through: the Lawfecta Team clearing the earlier words.

insert into settings (key, value, label, section, unit, status, source, note) values
  ('community.pins_per_space', '3'::jsonb, 'Discussions the Lawfecta Team may pin to the top of one Community space', 'Community', 'discussions', 'C', 'Claude 2026-12-24 (step 145)', 'Between 1 and 20.'),
  ('community.images_per_post', '3'::jsonb, 'Images on one Community discussion or reply', 'Community', 'images', 'C', 'Claude 2026-12-24 (step 145)', 'Between 0 and 10. 0 turns images off.'),
  ('community.image_max_kb', '5120'::jsonb, 'Largest image a member may add to a Community post', 'Community', 'KB', 'C', 'Claude 2026-12-24 (step 145)', 'Between 100 and 10240.'),
  ('community.images_per_day', '20'::jsonb, 'Images one member may add to Community posts in a day', 'Community', 'images', 'C', 'Claude 2026-12-24 (step 145)', 'Between 1 and 500. The Lawfecta Team is not held to it.'),
  ('community.image_link_minutes', '10'::jsonb, 'Minutes a link to an image in a Community post works', 'Community', 'minutes', 'C', 'Claude 2026-12-24 (step 145)', 'Between 1 and 60. A new link is made each time a member opens the discussion.'),
  ('community.image_pending_hours', '24'::jsonb, 'Hours an image is kept when the member added it and never posted it', 'Community', 'hours', 'C', 'Claude 2026-12-24 (step 145)', 'Between 1 and 168. After that the image is deleted.'),
  ('community.edits_clear', 'false'::jsonb, 'The Lawfecta Team may erase the kept earlier wording of an edited Community post', 'Community', 'on or off', 'O', 'Open, for Stacey to decide (step 145)', 'Off: earlier wording can never be changed or deleted. On: the Team can blank it for good; the audit log keeps who and when.')
on conflict (key) do nothing;

-- The labels: one list for all spaces, kept by the Lawfecta Team
create table if not exists community_labels (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 40),
  sort int not null default 0,
  hidden boolean not null default false,
  created_by uuid references people(id),
  created_at timestamptz not null default now()
);
alter table community_labels enable row level security;
create unique index if not exists community_labels_name on community_labels (lower(btrim(name)));
insert into community_labels (name, sort)
select v.name, v.sort from (values ('Delegation', 10), ('Working together', 20), ('SOPs and processes', 30), ('Hiring and gigs', 40),
  ('Tools and software', 50), ('Pricing and billing', 60), ('Growing your business', 70), ('Using Lawfecta', 80)) v(name, sort)
where not exists (select 1 from community_labels);

alter table community_topics add column if not exists label_id uuid references community_labels(id);
alter table community_topics add column if not exists pinned_at timestamptz;
alter table community_topics add column if not exists pinned_by uuid references people(id);
alter table community_topics add column if not exists closed_at timestamptz;
alter table community_topics add column if not exists closed_by uuid references people(id);
alter table community_topics add column if not exists closed_reason text not null default '';
create index if not exists community_topics_pinned on community_topics (board) where pinned_at is not null;
create index if not exists community_topics_label on community_topics (label_id) where label_id is not null;

-- A reply to a reply. parent_id is always a first-level reply of the same discussion; reply_to is the reply answered.
alter table community_replies add column if not exists parent_id uuid references community_replies(id);
alter table community_replies add column if not exists reply_to uuid references community_replies(id);
create index if not exists community_replies_parent on community_replies (parent_id) where parent_id is not null;

-- Images on posts. The file sits in private storage under community/<owner>/<file>. pending: sent, not yet on a
-- post. open: on a post. removed: taken out by its owner or the Lawfecta Team, and the file is deleted.
create table if not exists community_images (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references people(id),
  topic_id uuid references community_topics(id),
  reply_id uuid references community_replies(id),
  file text not null check (file ~ '^[0-9a-f-]{36}[.](png|jpg)$'),
  bytes int not null check (bytes > 0),
  status text not null default 'pending' check (status in ('pending', 'open', 'removed')),
  removed_by uuid references people(id),
  removed_reason text not null default '',
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table community_images enable row level security;
create index if not exists community_images_topic on community_images (topic_id) where status = 'open';
create index if not exists community_images_owner on community_images (owner, created_at desc);

-- Earlier words can be cleared by the Lawfecta Team (a member edited out something that must not be kept), but only
-- while the setting community.edits_clear is on. It starts off: erasing kept words is Stacey's decision. With it on,
-- that one change passes; every other update and every delete is still refused.
create or replace function dela_community_edits_clear_on() returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce((select value = 'true'::jsonb from settings where key = 'community.edits_clear'), false)
$$;
revoke all on function dela_community_edits_clear_on() from public, anon, authenticated;
alter table community_edits add column if not exists cleared_at timestamptz;
alter table community_edits add column if not exists cleared_by uuid references people(id);
create or replace function dela_community_edits_append_only() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if tg_op = 'UPDATE' and dela_community_edits_clear_on() and old.cleared_at is null and new.cleared_at is not null and new.cleared_by is not null and new.old_title = '' and new.old_body = ''
    and new.id = old.id and new.topic_id is not distinct from old.topic_id and new.reply_id is not distinct from old.reply_id and new.editor = old.editor and new.created_at = old.created_at then
    return new;
  end if;
  raise exception 'community_edits is append-only';
end $$;
revoke all on function dela_community_edits_append_only() from public, anon, authenticated;

-- The numbers the api and the page need
create or replace function dela_hub_limits() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('image_link_minutes', least(greatest(dela_int_setting('community.image_link_minutes', 10), 1), 60), 'images_per_post', least(greatest(dela_int_setting('community.images_per_post', 3), 0), 10),
    'image_max_kb', least(greatest(dela_int_setting('community.image_max_kb', 5120), 100), 10240))
$$;

create or replace function dela_hub_labels(p_all boolean) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'sort', l.sort, 'hidden', l.hidden,
      'used', (select count(*) from community_topics t where t.label_id = l.id)) order by l.sort, lower(l.name)), '[]')
  from community_labels l where p_all or not l.hidden
$$;

-- The page's start: as step 144, plus the labels a member may pick and the image limits
-- A report waits for the Team while the post it names still shows. Once the Team removed that post, or the whole
-- discussion, there is nothing left to decide (the step 144 check: the notice stayed after both were removed).
create or replace function dela_hub_reports_waiting(p_topic uuid) returns bigint language sql stable set search_path = public, extensions, pg_temp as $$
  select count(*) from community_reports c
    left join community_replies r on r.id = c.reply_id
    join community_topics t on t.id = coalesce(c.topic_id, r.topic_id)
   where c.status = 'open' and t.status = 'open' and (c.reply_id is null or r.status = 'open') and (p_topic is null or t.id = p_topic)
$$;

create or replace function dela_hub_home(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  return jsonb_build_object('ok', true, 'on', true, 'team', dela_is_staff(p_person), 'side', p_side,
    'agency_owner', p_side = 'freelancer' and dela_hub_agency_owner(p_person),
    'spaces', (select coalesce(jsonb_agg(jsonb_build_object('key', d.key, 'name', d.name, 'about', d.about, 'kind', d.kind,
        'topics', (select count(*) from community_topics t where t.board = d.key and t.status = 'open')) order by d.n), '[]')
      from dela_hub_space_defs() d where dela_community_may(p_person, p_side, d.key)),
    'labels', dela_hub_labels(false), 'limits', dela_hub_limits(),
    'open_reports', case when dela_is_staff(p_person) then dela_hub_reports_waiting(null) end);
end $$;

-- Images sent but not yet on a post go onto it. Only the sender's own, only up to the number for one post.
create or replace function dela_hub_images_attach(p_person uuid, p_topic uuid, p_reply uuid, p_ids jsonb) returns int language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_max int := (dela_hub_limits()->>'images_per_post')::int; v_have int; n int := 0; r record;
begin
  if p_ids is null or jsonb_typeof(p_ids) <> 'array' or jsonb_array_length(p_ids) = 0 then return 0; end if;
  -- One post at a time: two saves for the same post that arrive together cannot both count before either attaches
  perform pg_advisory_xact_lock(hashtext('community_post_images:' || coalesce(p_reply, p_topic)::text));
  select count(*) into v_have from community_images where status = 'open' and topic_id = p_topic and reply_id is not distinct from p_reply;
  for r in select i.id from community_images i where i.owner = p_person and i.status = 'pending'
      and i.id::text in (select value from jsonb_array_elements_text(p_ids)) order by i.created_at, i.id for update loop
    exit when v_have + n >= v_max;
    update community_images set topic_id = p_topic, reply_id = p_reply, status = 'open' where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- A member sends an image. The api has already cleaned the file and checked its size. Images of this member that
-- were sent more than a day ago and never put on a post are given back first, for the api to delete.
create or replace function dela_community_image_add(p_person uuid, p_side text, p_file text, p_bytes int) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare n int; v_max int := least(greatest(dela_int_setting('community.images_per_day', 20), 1), 500); v uuid; v_stale jsonb;
begin
  if not dela_hub_on(p_person) or not exists (select 1 from dela_hub_space_defs() d where dela_community_may(p_person, p_side, d.key)) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  if (dela_hub_limits()->>'images_per_post')::int = 0 then return jsonb_build_object('ok', false, 'reason', 'images_off'); end if;
  perform pg_advisory_xact_lock(hashtext('community_image:' || p_person::text));
  with gone as (update community_images set status = 'removed', removed_at = now(), removed_reason = 'never posted'
    where owner = p_person and status = 'pending' and created_at < now() - make_interval(hours => least(greatest(dela_int_setting('community.image_pending_hours', 24), 1), 168)) returning file)
  select coalesce(jsonb_agg('community/' || p_person || '/' || file), '[]') into v_stale from gone;
  select count(*) into n from community_images where owner = p_person and created_at > now() - interval '1 day';
  if not dela_is_staff(p_person) and n >= v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_images', 'limit', v_max, 'stale', v_stale); end if;
  insert into community_images (owner, file, bytes) values (p_person, p_file, p_bytes) returning id into v;
  return jsonb_build_object('ok', true, 'id', v, 'path', 'community/' || p_person || '/' || p_file, 'stale', v_stale);
end $$;

-- A member takes their own image out: one not yet posted, or one on their post while the discussion is open
create or replace function dela_community_image_drop(p_person uuid, p_side text, p_id uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare im community_images; t community_topics;
begin
  select * into im from community_images where id = p_id for update;
  if im.id is null or im.owner <> p_person or im.status = 'removed' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if im.status = 'open' then
    select * into t from community_topics where id = im.topic_id;
    if t.id is null or t.status <> 'open' or not dela_community_may(p_person, p_side, t.board) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if t.closed_at is not null then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
    if dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  end if;
  update community_images set status = 'removed', removed_at = now(), removed_by = p_person where id = im.id;
  return jsonb_build_object('ok', true, 'path', 'community/' || im.owner || '/' || im.file);
end $$;

-- A new discussion, as step 69, with its label and its images. p adds: label_id, images (ids).
create or replace function dela_hub_post(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_label uuid := nullif(p->>'label_id', '')::uuid; r jsonb; v uuid; v_hub boolean := dela_hub_on(p_person);
begin
  if v_label is not null and (not v_hub or not exists (select 1 from community_labels where id = v_label and not hidden)) then return jsonb_build_object('ok', false, 'reason', 'label_not_found'); end if;
  r := dela_community_post(p_person, p_side, p);
  if coalesce((r->>'ok')::boolean, false) and r->>'duplicate' is null and v_hub then
    v := (r->>'id')::uuid;
    if v_label is not null then update community_topics set label_id = v_label where id = v; end if;
    r := r || jsonb_build_object('images', dela_hub_images_attach(p_person, v, null, p->'images'));
  end if;
  return r;
end $$;

-- A reply, as step 69, refused on a closed discussion. p: topic_id, body, request_id, reply_to (the reply answered),
-- images. A reply to a reply sits under the first-level reply of that branch.
create or replace function dela_hub_reply(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_topic uuid := nullif(p->>'topic_id', '')::uuid; v_to uuid := nullif(p->>'reply_to', '')::uuid; t community_topics; tr community_replies; r jsonb; v uuid; v_hub boolean := dela_hub_on(p_person);
begin
  select * into t from community_topics where id = v_topic;
  if t.id is not null and t.status = 'open' and t.closed_at is not null and dela_community_may(p_person, p_side, t.board) then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
  if v_to is not null then
    select * into tr from community_replies where id = v_to;
    if not v_hub or tr.id is null or tr.topic_id is distinct from v_topic or tr.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  end if;
  r := dela_community_reply(p_person, p_side, v_topic, p->>'body', p->>'request_id');
  if coalesce((r->>'ok')::boolean, false) and r->>'duplicate' is null and v_hub then
    v := (r->>'id')::uuid;
    if v_to is not null then
      update community_replies set parent_id = coalesce(tr.parent_id, tr.id), reply_to = tr.id where id = v;
      if tr.author <> p_person and tr.author <> t.author then
        perform dela_notify(jsonb_build_object('person_id', tr.author, 'side', tr.author_side, 'kind', 'message', 'title', 'New reply to your reply',
          'body', 'Someone answered your reply in "' || left(t.title, 100) || '".', 'link', '/dela?tab=community&topic=' || t.id, 'dedupe_key', 'comreplyto:' || tr.id || ':' || to_char(now(), 'YYYYMMDDHH24')));
      end if;
    end if;
    r := r || jsonb_build_object('images', dela_hub_images_attach(p_person, t.id, v, p->'images'));
  end if;
  return r;
end $$;

-- A member changes their own post, as step 144, refused on a closed discussion. p adds: label_id (a discussion, when
-- the key is there; empty takes the label off) and images (ids to add).
create or replace function dela_hub_edit(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_topic uuid := nullif(p->>'topic_id', '')::uuid; v_reply uuid := nullif(p->>'reply_id', '')::uuid; v_label uuid := nullif(p->>'label_id', '')::uuid;
  t community_topics; r jsonb; n int := 0; v_changed boolean := false;
begin
  if v_reply is not null then select tt.* into t from community_topics tt join community_replies rr on rr.topic_id = tt.id where rr.id = v_reply;
  else select * into t from community_topics where id = v_topic; end if;
  if t.id is not null and t.status = 'open' and t.closed_at is not null and dela_community_may(p_person, p_side, t.board) then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
  if v_reply is null and p ? 'label_id' and v_label is not null and v_label is distinct from t.label_id
    and not exists (select 1 from community_labels where id = v_label and not hidden) then return jsonb_build_object('ok', false, 'reason', 'label_not_found'); end if;
  r := dela_community_edit(p_person, p_side, p);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if v_reply is null and p ? 'label_id' and v_label is distinct from t.label_id then
    update community_topics set label_id = v_label where id = t.id; v_changed := true;
  end if;
  n := dela_hub_images_attach(p_person, t.id, v_reply, p->'images');
  if n > 0 or v_changed then r := (r - 'unchanged') || jsonb_build_object('images', n); end if;
  return r;
end $$;

-- Discussions the member may read. p: board ('' = every space of theirs), filter (latest, unanswered, solved), label,
-- q (plain text, never a pattern), offset, limit. In one space under "Latest", pinned discussions come first.
create or replace function dela_hub_topics(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_board text := coalesce(p->>'board', ''); v_filter text := coalesce(nullif(p->>'filter', ''), 'latest');
  v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_pat text; v_label uuid := nullif(p->>'label', '')::uuid;
  v_off int := greatest(coalesce((p->>'offset')::int, 0), 0); v_limit int := least(greatest(coalesce(nullif(p->>'limit', '')::int, dela_int_setting('master.page_size', 12)), 1), 50);
  v_team boolean := dela_is_staff(p_person); v_pin boolean; r jsonb;
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if v_board <> '' and not dela_community_may(p_person, p_side, v_board) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_filter not in ('latest', 'unanswered', 'solved') then v_filter := 'latest'; end if;
  v_pin := v_board <> '' and v_filter = 'latest' and v_q = '' and v_label is null;
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  with allowed as (
    select d.key, d.name from dela_hub_space_defs() d where (v_board = '' or d.key = v_board) and dela_community_may(p_person, p_side, d.key)
  ), base as (
    select t.id, t.board, a.name board_name, t.title, t.author, t.author_side, t.created_at, t.last_at, t.edited_at, t.pinned_at, t.closed_at, t.label_id,
      (select l.name from community_labels l where l.id = t.label_id) label,
      (select count(*) from community_replies r where r.topic_id = t.id and r.status = 'open') replies,
      exists (select 1 from community_replies r where r.id = t.solved_reply and r.topic_id = t.id and r.status = 'open') solved
    from community_topics t join allowed a on a.key = t.board
    where t.status = 'open' and (v_label is null or t.label_id = v_label)
      and (v_q = '' or t.title ilike v_pat or t.body ilike v_pat
        or exists (select 1 from community_replies r where r.topic_id = t.id and r.status = 'open' and r.body ilike v_pat))
  ), f as (
    select * from base b where v_filter = 'latest' or (v_filter = 'unanswered' and b.replies = 0) or (v_filter = 'solved' and b.solved)
  ), o as (
    select f.*, row_number() over (order by (v_pin and f.pinned_at is not null) desc, f.last_at desc, f.id) n from f
  )
  select jsonb_build_object('total', (select count(*) from f),
    'topics', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'board', o.board, 'board_name', o.board_name, 'title', o.title, 'created_at', o.created_at, 'last_at', o.last_at,
        'mine', o.author = p_person, 'author', dela_hub_author(o.author, o.author_side), 'replies', o.replies, 'solved', o.solved,
        'needs_answer', o.replies = 0, 'edited', o.edited_at is not null, 'label', o.label, 'label_id', o.label_id, 'pinned', o.pinned_at is not null, 'closed', o.closed_at is not null,
        'reported', case when v_team then dela_hub_reports_waiting(o.id) > 0 end) order by o.n), '[]')
      from o where o.n > v_off and o.n <= v_off + v_limit)) into r;
  return jsonb_build_object('ok', true, 'board', v_board, 'filter', v_filter, 'q', v_q, 'label', v_label, 'offset', v_off, 'limit', v_limit) || r;
end $$;

-- One discussion with its replies, and what this member may do to each post. Each post carries its images as
-- storage paths; the api turns them into links that last a few minutes and never sends the path on.
create or replace function dela_hub_topic(p_person uuid, p_side text, p_topic uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare t community_topics; v_team boolean := dela_is_staff(p_person); v_answer uuid; d record; v_live boolean;
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  select * into t from community_topics where id = p_topic;
  if t.id is null or not dela_community_may(p_person, p_side, t.board) or (t.status <> 'open' and not v_team) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into d from dela_hub_space_defs() x where x.key = t.board;
  select r.id into v_answer from community_replies r where r.id = t.solved_reply and r.topic_id = t.id and r.status = 'open';
  v_live := t.status = 'open' and t.closed_at is null;
  return jsonb_build_object('ok', true, 'team', v_team, 'limits', dela_hub_limits(),
    'topic', jsonb_build_object('id', t.id, 'board', t.board, 'board_name', d.name, 'board_about', d.about, 'title', t.title, 'body', case when t.status = 'open' or v_team then t.body else '' end,
      'created_at', t.created_at, 'mine', t.author = p_person, 'status', t.status, 'edited_at', t.edited_at,
      'removed_reason', case when v_team then t.removed_reason end, 'author', dela_hub_author(t.author, t.author_side),
      'solved', v_answer is not null, 'answer', v_answer,
      'label_id', t.label_id, 'label', (select l.name from community_labels l where l.id = t.label_id),
      'pinned', t.pinned_at is not null, 'closed', t.closed_at is not null, 'closed_reason', t.closed_reason, 'closed_at', t.closed_at, 'can_reply', v_live,
      'images', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'mine', i.owner = p_person) order by i.created_at, i.id), '[]')
        from community_images i where i.topic_id = t.id and i.reply_id is null and i.status = 'open' and t.status = 'open'),
      'can_edit', t.author = p_person and v_live, 'can_solve', t.status = 'open' and (t.author = p_person or v_team),
      'reported', case when v_team then (select count(*) from community_reports c where c.topic_id = t.id and c.status = 'open') end),
    'replies', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'body', case when r.status = 'open' then r.body else '' end, 'created_at', r.created_at, 'mine', r.author = p_person, 'status', r.status,
        'edited_at', r.edited_at, 'is_answer', r.id = v_answer, 'can_edit', r.author = p_person and r.status = 'open' and v_live,
        'parent_id', r.parent_id,
        'to', case when r.reply_to is not null and r.reply_to is distinct from r.parent_id then r.reply_to end,
        'images', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'mine', i.owner = p_person) order by i.created_at, i.id), '[]')
          from community_images i where i.reply_id = r.id and i.status = 'open' and r.status = 'open'),
        'removed_reason', case when v_team then r.removed_reason end, 'author', dela_hub_author(r.author, r.author_side),
        'reported', case when v_team then (select count(*) from community_reports c where c.reply_id = r.id and c.status = 'open') end) order by r.created_at, r.id), '[]')
      from community_replies r where r.topic_id = t.id and (r.status = 'open' or v_team)));
end $$;

-- Where the images of one discussion are kept, for the api alone: it turns each place into a short link after
-- dela_hub_topic agreed that the member may read the discussion. dela_hub_topic itself returns ids only, so that an
-- older api, which sends that answer on as it is, never sends a place.
create or replace function dela_hub_topic_image_paths(p_topic uuid) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select coalesce(jsonb_object_agg(i.id::text, 'community/' || i.owner || '/' || i.file), '{}'::jsonb) from community_images i where i.topic_id = p_topic and i.status = 'open'
$$;
revoke all on function dela_hub_topic_image_paths(uuid) from public, anon, authenticated;

-- A closed discussion takes no reply, whichever function writes it (the older reply function of step 69 included)
create or replace function dela_community_reply_closed_guard() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if exists (select 1 from community_topics t where t.id = new.topic_id and t.closed_at is not null) then raise exception 'this discussion is closed'; end if;
  return new;
end $$;
revoke all on function dela_community_reply_closed_guard() from public, anon, authenticated;
drop trigger if exists community_replies_closed_guard on community_replies;
create trigger community_replies_closed_guard before insert on community_replies for each row execute function dela_community_reply_closed_guard();

-- The Lawfecta Team manages a discussion. p: action (pin, unpin, close, reopen, label, move, clear_edits,
-- image_remove), topic_id, reply_id (clear_edits of one reply), reason, label_id, board, image_id.
create or replace function dela_community_manage(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_action text := coalesce(p->>'action', ''); v_topic uuid := nullif(p->>'topic_id', '')::uuid; v_reply uuid := nullif(p->>'reply_id', '')::uuid;
  v_reason text := left(btrim(coalesce(p->>'reason', '')), 500); v_label uuid := nullif(p->>'label_id', '')::uuid; v_board text := coalesce(p->>'board', '');
  t community_topics; im community_images; n int; v_max int := least(greatest(dela_int_setting('community.pins_per_space', 3), 1), 20); v_name text; v_side text;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_action = 'image_remove' then
    select * into im from community_images where id = nullif(p->>'image_id', '')::uuid for update;
    if im.id is null or im.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if length(v_reason) < 5 then return jsonb_build_object('ok', false, 'reason', 'reason_needed'); end if;
    update community_images set status = 'removed', removed_by = p_actor, removed_reason = v_reason, removed_at = now() where id = im.id;
    select * into t from community_topics where id = im.topic_id;
    select coalesce((select author_side from community_replies where id = im.reply_id), t.author_side) into v_side;
    perform dela_audit('staff', p_actor, 'community_image_removed', 'community_image', im.id::text, jsonb_build_object('reason', v_reason, 'topic', im.topic_id));
    perform dela_notify(jsonb_build_object('person_id', im.owner, 'side', v_side, 'kind', 'conduct', 'essential', true, 'title', 'An image of yours was removed',
      'body', 'The Lawfecta Team removed an image from your post in "' || left(coalesce(t.title, 'a discussion'), 100) || '". Reason: ' || v_reason, 'link', '/dela?tab=community&topic=' || im.topic_id, 'dedupe_key', 'comimg:' || im.id));
    return jsonb_build_object('ok', true, 'path', 'community/' || im.owner || '/' || im.file);
  end if;
  if v_action = 'clear_edits' then
    if not dela_community_edits_clear_on() then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
    if v_topic is null and v_reply is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    update community_edits set old_title = '', old_body = '', cleared_at = now(), cleared_by = p_actor
      where cleared_at is null and ((v_reply is not null and reply_id = v_reply) or (v_reply is null and topic_id = v_topic));
    get diagnostics n = row_count;
    perform dela_audit('staff', p_actor, 'community_edits_cleared', case when v_reply is not null then 'community_reply' else 'community_topic' end, coalesce(v_reply, v_topic)::text, jsonb_build_object('entries', n));
    return jsonb_build_object('ok', true, 'cleared', n);
  end if;
  select * into t from community_topics where id = v_topic for update;
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_action = 'pin' then
    if t.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if t.pinned_at is not null then return jsonb_build_object('ok', true, 'unchanged', true); end if;
    perform pg_advisory_xact_lock(hashtext('community_pin:' || t.board));
    select count(*) into n from community_topics where board = t.board and status = 'open' and pinned_at is not null;
    if n >= v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_pins', 'limit', v_max); end if;
    update community_topics set pinned_at = now(), pinned_by = p_actor where id = t.id;
  elsif v_action = 'unpin' then
    if t.pinned_at is null then return jsonb_build_object('ok', true, 'unchanged', true); end if;
    update community_topics set pinned_at = null, pinned_by = null where id = t.id;
  elsif v_action = 'close' then
    if t.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if t.closed_at is not null then return jsonb_build_object('ok', true, 'unchanged', true); end if;
    if length(v_reason) < 5 then return jsonb_build_object('ok', false, 'reason', 'reason_needed'); end if;
    update community_topics set closed_at = now(), closed_by = p_actor, closed_reason = v_reason where id = t.id;
    if t.author <> p_actor then
      perform dela_notify(jsonb_build_object('person_id', t.author, 'side', t.author_side, 'kind', 'message', 'title', 'Your discussion was closed',
        'body', 'The Lawfecta Team closed "' || left(t.title, 100) || '". Reason: ' || v_reason || ' It stays readable. To continue, start a new discussion.', 'link', '/dela?tab=community&topic=' || t.id, 'dedupe_key', 'comclose:' || t.id || ':' || to_char(now(), 'YYYYMMDDHH24MI')));
    end if;
  elsif v_action = 'reopen' then
    if t.closed_at is null then return jsonb_build_object('ok', true, 'unchanged', true); end if;
    update community_topics set closed_at = null, closed_by = null, closed_reason = '' where id = t.id;
  elsif v_action = 'label' then
    if v_label is not null and not exists (select 1 from community_labels where id = v_label) then return jsonb_build_object('ok', false, 'reason', 'label_not_found'); end if;
    if v_label is not distinct from t.label_id then return jsonb_build_object('ok', true, 'unchanged', true); end if;
    update community_topics set label_id = v_label where id = t.id;
  elsif v_action = 'move' then
    select d.name into v_name from dela_hub_space_defs() d where d.key = v_board;
    if v_name is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if v_board = t.board then return jsonb_build_object('ok', true, 'unchanged', true); end if;
    if not dela_community_may(t.author, t.author_side, v_board) then return jsonb_build_object('ok', false, 'reason', 'author_cannot_read'); end if;
    -- Replies written for a private space stay there: other members wrote them for that audience only
    if (select d.kind from dela_hub_space_defs() d where d.key = t.board) = 'private'
      and exists (select 1 from community_replies r where r.topic_id = t.id and r.status = 'open' and r.author <> t.author) then
      return jsonb_build_object('ok', false, 'reason', 'has_replies');
    end if;
    update community_topics set board = v_board, pinned_at = null, pinned_by = null where id = t.id;
    if t.author <> p_actor then
      perform dela_notify(jsonb_build_object('person_id', t.author, 'side', t.author_side, 'kind', 'message', 'title', 'Your discussion was moved',
        'body', 'The Lawfecta Team moved "' || left(t.title, 100) || '" to the space "' || v_name || '".', 'link', '/dela?tab=community&topic=' || t.id, 'dedupe_key', 'commove:' || t.id || ':' || to_char(now(), 'YYYYMMDDHH24MI')));
    end if;
  else
    return jsonb_build_object('ok', false, 'reason', 'bad_request');
  end if;
  perform dela_audit('staff', p_actor, 'community_topic_' || v_action, 'community_topic', t.id::text,
    jsonb_strip_nulls(jsonb_build_object('reason', nullif(v_reason, ''), 'label', v_label, 'board', nullif(v_board, ''), 'from', case when v_action = 'move' then t.board end)));
  return jsonb_build_object('ok', true);
end $$;

-- The admin page "Discussions": numbers, the spaces, the labels and every discussion, reported ones first.
-- p: board, label, state ('', needs_answer, solved, reported, pinned, closed, removed, images), q, offset, limit.
create or replace function dela_admin_discussions(p_actor uuid, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_board text := coalesce(p->>'board', ''); v_state text := coalesce(p->>'state', ''); v_label uuid := nullif(p->>'label', '')::uuid;
  v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_pat text;
  v_off int := greatest(coalesce(nullif(p->>'offset', '')::int, 0), 0); v_limit int := least(greatest(coalesce(nullif(p->>'limit', '')::int, 25), 1), 100); r jsonb;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  with base as (
    select t.*, d.name board_name, (select l.name from community_labels l where l.id = t.label_id) label,
      (select count(*) from community_replies r where r.topic_id = t.id and r.status = 'open') replies,
      exists (select 1 from community_replies r where r.id = t.solved_reply and r.topic_id = t.id and r.status = 'open') solved,
      dela_hub_reports_waiting(t.id) reports,
      (select count(*) from community_images i where i.topic_id = t.id and i.status = 'open') images,
      (select count(*) from community_edits e where e.cleared_at is null and (e.topic_id = t.id or e.reply_id in (select id from community_replies where topic_id = t.id))) edits
    from community_topics t join dela_hub_space_defs() d on d.key = t.board
    where (v_board = '' or t.board = v_board) and (v_label is null or t.label_id = v_label)
      and (v_q = '' or t.title ilike v_pat or t.body ilike v_pat or exists (select 1 from community_replies r where r.topic_id = t.id and r.body ilike v_pat))
  ), f as (
    select * from base b where case v_state when 'needs_answer' then b.status = 'open' and b.replies = 0 when 'solved' then b.status = 'open' and b.solved
      when 'reported' then b.reports > 0 when 'pinned' then b.pinned_at is not null when 'closed' then b.closed_at is not null
      when 'removed' then b.status = 'removed' when 'images' then b.images > 0 else true end
  ), o as (
    select f.*, row_number() over (order by (f.reports > 0) desc, f.last_at desc, f.id) n from f
  )
  select jsonb_build_object('total', (select count(*) from f),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'board', o.board, 'board_name', o.board_name, 'title', o.title, 'label', o.label, 'label_id', o.label_id,
        'author', dela_hub_author(o.author, o.author_side), 'replies', o.replies, 'created_at', o.created_at, 'last_at', o.last_at, 'status', o.status, 'removed_reason', o.removed_reason,
        'solved', o.solved, 'pinned', o.pinned_at is not null, 'closed', o.closed_at is not null, 'closed_reason', o.closed_reason, 'reports', o.reports, 'images', o.images, 'edits', o.edits) order by o.n), '[]')
      from o where o.n > v_off and o.n <= v_off + v_limit)) into r;
  return jsonb_build_object('ok', true, 'offset', v_off, 'limit', v_limit, 'labels', dela_hub_labels(true),
    'pins_per_space', least(greatest(dela_int_setting('community.pins_per_space', 3), 1), 20),
    'spaces', (select jsonb_agg(jsonb_build_object('key', d.key, 'name', d.name, 'open', (select count(*) from community_topics t where t.board = d.key and t.status = 'open')) order by d.n) from dela_hub_space_defs() d),
    'stats', jsonb_build_object(
      'needs_answer', (select count(*) from community_topics t where t.status = 'open' and not exists (select 1 from community_replies r where r.topic_id = t.id and r.status = 'open')),
      'reported', dela_hub_reports_waiting(null),
      'week_topics', (select count(*) from community_topics where created_at > now() - interval '7 days'),
      'week_replies', (select count(*) from community_replies where created_at > now() - interval '7 days'))) || r;
end $$;

-- What a discussion and its replies said before each edit, newest first
create or replace function dela_admin_discussion_edits(p_actor uuid, p_topic uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  return jsonb_build_object('ok', true, 'can_clear', dela_community_edits_clear_on(), 'edits', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'topic_id', e.topic_id, 'reply_id', e.reply_id, 'what', case when e.reply_id is null then 'discussion' else 'reply' end,
      'editor', (select dela_community_author(e.editor, coalesce((select author_side from community_replies where id = e.reply_id), (select author_side from community_topics where id = e.topic_id)))->>'name'),
      'old_title', e.old_title, 'old_body', e.old_body, 'created_at', e.created_at, 'cleared_at', e.cleared_at) order by e.created_at desc, e.id), '[]')
    from community_edits e where e.topic_id = p_topic or e.reply_id in (select id from community_replies where topic_id = p_topic)));
end $$;

-- The Lawfecta Team adds a label or changes one. p: id (empty = a new label), name, sort, hidden.
create or replace function dela_admin_label_save(p_actor uuid, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_name text := btrim(regexp_replace(coalesce(p->>'name', ''), '\s+', ' ', 'g')); l community_labels;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if v_id is not null then
    select * into l from community_labels where id = v_id for update;
    if l.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if not p ? 'name' then v_name := l.name; end if;
  end if;
  if length(v_name) < 2 or length(v_name) > 40 then return jsonb_build_object('ok', false, 'reason', 'name_needed'); end if;
  if exists (select 1 from community_labels where lower(btrim(name)) = lower(v_name) and id is distinct from v_id) then return jsonb_build_object('ok', false, 'reason', 'name_taken'); end if;
  if v_id is null then
    insert into community_labels (name, sort, created_by) values (v_name, coalesce(nullif(p->>'sort', '')::int, (select coalesce(max(sort), 0) + 10 from community_labels)), p_actor) returning id into v_id;
  else
    update community_labels set name = v_name, sort = coalesce(nullif(p->>'sort', '')::int, sort), hidden = coalesce((p->>'hidden')::boolean, hidden) where id = v_id;
  end if;
  perform dela_audit('staff', p_actor, 'community_label_saved', 'community_label', v_id::text, jsonb_build_object('name', v_name, 'hidden', p->'hidden'));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_hub_limits()', 'dela_hub_labels(boolean)', 'dela_hub_home(uuid, text)', 'dela_hub_images_attach(uuid, uuid, uuid, jsonb)', 'dela_community_image_add(uuid, text, text, int)',
    'dela_community_image_drop(uuid, text, uuid)', 'dela_hub_post(uuid, text, jsonb)', 'dela_hub_reply(uuid, text, jsonb)', 'dela_hub_edit(uuid, text, jsonb)', 'dela_hub_topics(uuid, text, jsonb)',
    'dela_hub_topic(uuid, text, uuid)', 'dela_community_manage(uuid, jsonb)', 'dela_admin_discussions(uuid, jsonb)', 'dela_admin_discussion_edits(uuid, uuid)', 'dela_admin_label_save(uuid, jsonb)', 'dela_hub_reports_waiting(uuid)', 'dela_hub_topic_image_paths(uuid)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
