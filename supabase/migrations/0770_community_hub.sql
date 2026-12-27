-- Step 144 (docs/briefs/step-144-community-hub.md, Stacey 2026-12-23: "Start Release 1"): the new Community, release 1.
-- The page of her mockups: an Overview, the spaces in a row, "Latest", "Needs an answer" and "Solved", search, a
-- member's own post edited, one reply marked as the answer, and a new space, the Agency Owners Lounge.
-- Behind the switch community_hub, off. With it off the page and every function of step 69 work as before
-- (supabase/tests/community_boards_test.sql holds them to it).
-- Additive: one switch, one setting, five columns, one table, one wider check, and functions. Nothing is removed or
-- renamed. dela_community_may is replaced by the same rule plus the new space, which is open only with the new switch.

insert into feature_switches (key, label, gate) values ('community_hub', 'The new Community: Overview, spaces, search, Solved and Needs an answer, edit your own post, Agency Owners Lounge (step 144)', 'Stacey''s agent check of step 144, then her word')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('community.edits_per_day', '30'::jsonb, 'Edits one member may make to their own Community posts in a day', 'Community', 'edits', 'C', 'Claude 2026-12-23 (step 144)', 'Between 1 and 500. The Lawfecta Team is not held to it.')
on conflict (key) do nothing;

-- The new space. The check on the board is widened; every old value stays allowed.
alter table community_topics drop constraint if exists community_topics_board_check;
alter table community_topics add constraint community_topics_board_check check (board in ('freelancers', 'attorneys', 'everyone', 'help', 'agency_owners'));

alter table community_topics add column if not exists solved_reply uuid references community_replies(id);
alter table community_topics add column if not exists solved_by uuid references people(id);
alter table community_topics add column if not exists solved_at timestamptz;
alter table community_topics add column if not exists edited_at timestamptz;
alter table community_replies add column if not exists edited_at timestamptz;

-- What a post said before each edit. Append-only: the Lawfecta Team can always read the earlier words.
create table if not exists community_edits (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references community_topics(id),
  reply_id uuid references community_replies(id),
  editor uuid not null references people(id),
  old_title text not null default '',
  old_body text not null,
  created_at timestamptz not null default now(),
  check ((topic_id is null) <> (reply_id is null))
);
alter table community_edits enable row level security;
create index if not exists community_edits_editor on community_edits (editor, created_at desc);
create or replace function dela_community_edits_append_only() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin raise exception 'community_edits is append-only'; end $$;
revoke all on function dela_community_edits_append_only() from public, anon, authenticated;
drop trigger if exists community_edits_append_only on community_edits;
create trigger community_edits_append_only before update or delete on community_edits for each row execute function dela_community_edits_append_only();
create index if not exists community_edits_topic on community_edits (topic_id) where topic_id is not null;
create index if not exists community_edits_reply on community_edits (reply_id) where reply_id is not null;

-- The owner of an agency that is active (on Freelancer Business, the agency switch on)
create or replace function dela_hub_agency_owner(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from organizations o where o.owner_person_id = p_person and o.kind = 'agency' and dela_agency_active(o.id))
$$;

-- The same rule as step 69 for the four boards, plus the Agency Owners Lounge: the new switch on, and the member is
-- the owner of an active agency in their Freelancer workspace. The Lawfecta Team reads every space.
create or replace function dela_community_may(p_person uuid, p_side text, p_board text) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('community', p_person) and p_board in ('freelancers', 'attorneys', 'everyone', 'help', 'agency_owners')
    and case when p_board = 'agency_owners' then dela_switch_on('community_hub', p_person) and (dela_is_staff(p_person) or (p_side = 'freelancer' and dela_hub_agency_owner(p_person)))
        else dela_is_staff(p_person) or p_board in ('everyone', 'help') or (p_board = 'freelancers' and p_side = 'freelancer') or (p_board = 'attorneys' and p_side = 'attorney') end
    and exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed')
$$;

-- The spaces as the new page names them. kind: "member" (every member) or "private" (one kind of member).
create or replace function dela_hub_space_defs() returns table (key text, name text, about text, kind text, n int) language sql immutable set search_path = public, extensions, pg_temp as $$
  select * from (values ('everyone', 'Everyone', 'All Lawfecta members', 'member', 1),
                        ('freelancers', 'Freelancer Lounge', 'Freelancers and agencies', 'private', 2),
                        ('agency_owners', 'Agency Owners Lounge', 'Agency owners only', 'private', 3),
                        ('attorneys', 'Attorney Room', 'Attorneys only', 'private', 4),
                        ('help', 'Help with Lawfecta', 'Product questions and peer support', 'member', 5)) v(key, name, about, kind, n)
$$;

create or replace function dela_hub_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('community', p_person) and dela_switch_on('community_hub', p_person)
$$;

-- How the new page names the author: the name of step 69, and what they are
create or replace function dela_hub_author(p_author uuid, p_side text) returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_community_author(p_author, p_side) || jsonb_build_object('role',
    case when dela_is_staff(p_author) then 'Lawfecta Team' when p_side = 'attorney' then 'Attorney' when dela_hub_agency_owner(p_author) then 'Agency owner' else 'Freelancer' end)
$$;

-- The page's frame: is it open, who is asking, and their spaces
create or replace function dela_hub_home(p_person uuid, p_side text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  return jsonb_build_object('ok', true, 'on', true, 'team', dela_is_staff(p_person), 'side', p_side,
    'agency_owner', p_side = 'freelancer' and dela_hub_agency_owner(p_person),
    'spaces', (select coalesce(jsonb_agg(jsonb_build_object('key', d.key, 'name', d.name, 'about', d.about, 'kind', d.kind,
        'topics', (select count(*) from community_topics t where t.board = d.key and t.status = 'open')) order by d.n), '[]')
      from dela_hub_space_defs() d where dela_community_may(p_person, p_side, d.key)),
    'open_reports', case when dela_is_staff(p_person) then (select count(*) from community_reports where status = 'open') end);
end $$;

-- Discussions the member may read. p: board ('' = every space of theirs), filter (latest, unanswered, solved),
-- q (words in the title, the text or a reply; plain text, never a pattern), offset, limit.
create or replace function dela_hub_topics(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_board text := coalesce(p->>'board', ''); v_filter text := coalesce(nullif(p->>'filter', ''), 'latest');
  v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_pat text;
  v_off int := greatest(coalesce((p->>'offset')::int, 0), 0); v_limit int := least(greatest(coalesce(nullif(p->>'limit', '')::int, dela_int_setting('master.page_size', 12)), 1), 50);
  v_team boolean := dela_is_staff(p_person); r jsonb;
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if v_board <> '' and not dela_community_may(p_person, p_side, v_board) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_filter not in ('latest', 'unanswered', 'solved') then v_filter := 'latest'; end if;
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  with allowed as (
    select d.key, d.name from dela_hub_space_defs() d where (v_board = '' or d.key = v_board) and dela_community_may(p_person, p_side, d.key)
  ), base as (
    select t.id, t.board, a.name board_name, t.title, t.author, t.author_side, t.created_at, t.last_at, t.edited_at,
      (select count(*) from community_replies r where r.topic_id = t.id and r.status = 'open') replies,
      exists (select 1 from community_replies r where r.id = t.solved_reply and r.topic_id = t.id and r.status = 'open') solved
    from community_topics t join allowed a on a.key = t.board
    where t.status = 'open'
      and (v_q = '' or t.title ilike v_pat or t.body ilike v_pat
        or exists (select 1 from community_replies r where r.topic_id = t.id and r.status = 'open' and r.body ilike v_pat))
  ), f as (
    select * from base b where v_filter = 'latest' or (v_filter = 'unanswered' and b.replies = 0) or (v_filter = 'solved' and b.solved)
  )
  select jsonb_build_object('total', (select count(*) from f),
    'topics', (select coalesce(jsonb_agg(x.j order by x.last_at desc, x.id), '[]') from (
      select f.last_at, f.id, jsonb_build_object('id', f.id, 'board', f.board, 'board_name', f.board_name, 'title', f.title, 'created_at', f.created_at, 'last_at', f.last_at,
        'mine', f.author = p_person, 'author', dela_hub_author(f.author, f.author_side), 'replies', f.replies, 'solved', f.solved,
        'needs_answer', f.replies = 0, 'edited', f.edited_at is not null,
        'reported', case when v_team then exists (select 1 from community_reports c where c.status = 'open' and (c.topic_id = f.id or c.reply_id in (select id from community_replies where topic_id = f.id))) end) j
      from f order by f.last_at desc, f.id limit v_limit offset v_off) x)) into r;
  return jsonb_build_object('ok', true, 'board', v_board, 'filter', v_filter, 'q', v_q, 'offset', v_off, 'limit', v_limit) || r;
end $$;

-- One discussion with its replies, and what this member may do to each post
create or replace function dela_hub_topic(p_person uuid, p_side text, p_topic uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare t community_topics; v_team boolean := dela_is_staff(p_person); v_answer uuid; d record;
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  select * into t from community_topics where id = p_topic;
  if t.id is null or not dela_community_may(p_person, p_side, t.board) or (t.status <> 'open' and not v_team) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into d from dela_hub_space_defs() x where x.key = t.board;
  select r.id into v_answer from community_replies r where r.id = t.solved_reply and r.topic_id = t.id and r.status = 'open';
  return jsonb_build_object('ok', true, 'team', v_team,
    'topic', jsonb_build_object('id', t.id, 'board', t.board, 'board_name', d.name, 'board_about', d.about, 'title', t.title, 'body', case when t.status = 'open' or v_team then t.body else '' end,
      'created_at', t.created_at, 'mine', t.author = p_person, 'status', t.status, 'edited_at', t.edited_at,
      'removed_reason', case when v_team then t.removed_reason end, 'author', dela_hub_author(t.author, t.author_side),
      'solved', v_answer is not null, 'answer', v_answer,
      'can_edit', t.author = p_person and t.status = 'open', 'can_solve', t.status = 'open' and (t.author = p_person or v_team),
      'reported', case when v_team then (select count(*) from community_reports c where c.topic_id = t.id and c.status = 'open') end),
    'replies', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'body', case when r.status = 'open' then r.body else '' end, 'created_at', r.created_at, 'mine', r.author = p_person, 'status', r.status,
        'edited_at', r.edited_at, 'is_answer', r.id = v_answer, 'can_edit', r.author = p_person and r.status = 'open' and t.status = 'open',
        'removed_reason', case when v_team then r.removed_reason end, 'author', dela_hub_author(r.author, r.author_side),
        'reported', case when v_team then (select count(*) from community_reports c where c.reply_id = r.id and c.status = 'open') end) order by r.created_at, r.id), '[]')
      from community_replies r where r.topic_id = t.id and (r.status = 'open' or v_team)));
end $$;

-- A member changes their own discussion or reply. p: topic_id or reply_id, title (a discussion only), body. The api has
-- already cleaned the text. The words as they were are kept in community_edits.
create or replace function dela_community_edit(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_topic uuid := nullif(p->>'topic_id', '')::uuid; v_reply uuid := nullif(p->>'reply_id', '')::uuid;
  v_title text := btrim(coalesce(p->>'title', '')); v_body text := btrim(coalesce(p->>'body', ''));
  t community_topics; rp community_replies; n int; v_max int := least(greatest(dela_int_setting('community.edits_per_day', 30), 1), 500);
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if (v_topic is null) = (v_reply is null) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_reply is not null then
    select * into rp from community_replies where id = v_reply for update;
    select * into t from community_topics where id = rp.topic_id;
  else
    select * into t from community_topics where id = v_topic for update;
  end if;
  if t.id is null or t.status <> 'open' or not dela_community_may(p_person, p_side, t.board) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_reply is not null and (rp.status <> 'open' or rp.author <> p_person) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if v_reply is null and t.author <> p_person then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  if v_reply is null and (length(v_title) < 3 or length(v_title) > 160) then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(v_body) < 1 or length(v_body) > 6000 then return jsonb_build_object('ok', false, 'reason', 'text_needed'); end if;
  if v_reply is not null and rp.body = v_body then return jsonb_build_object('ok', true, 'unchanged', true); end if;
  if v_reply is null and t.title = v_title and t.body = v_body then return jsonb_build_object('ok', true, 'unchanged', true); end if;
  -- One member's edits wait for each other, so several at the same moment cannot pass the daily number
  perform pg_advisory_xact_lock(hashtext('community_edit:' || p_person::text));
  select count(*) into n from community_edits where editor = p_person and created_at > now() - interval '1 day';
  if not dela_is_staff(p_person) and n >= v_max then return jsonb_build_object('ok', false, 'reason', 'too_many_edits', 'limit', v_max); end if;
  if v_reply is not null then
    insert into community_edits (reply_id, editor, old_body) values (rp.id, p_person, rp.body);
    update community_replies set body = v_body, edited_at = now() where id = rp.id;
  else
    insert into community_edits (topic_id, editor, old_title, old_body) values (t.id, p_person, t.title, t.body);
    update community_topics set title = v_title, body = v_body, edited_at = now() where id = t.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- The member who started a discussion (or the Lawfecta Team) marks one reply as the answer, or takes the mark back
-- (p_reply null). The marked reply must be a visible reply of that discussion.
create or replace function dela_community_solve(p_person uuid, p_side text, p_topic uuid, p_reply uuid) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare t community_topics; rp community_replies; v_team boolean := dela_is_staff(p_person);
begin
  if not dela_hub_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  select * into t from community_topics where id = p_topic for update;
  if t.id is null or t.status <> 'open' or not dela_community_may(p_person, p_side, t.board) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.author <> p_person and not v_team then return jsonb_build_object('ok', false, 'reason', 'not_yours'); end if;
  if not v_team and dela_has_hold(p_person) then return jsonb_build_object('ok', false, 'reason', 'on_hold'); end if;
  if p_reply is null then
    update community_topics set solved_reply = null, solved_by = null, solved_at = null where id = t.id;
    return jsonb_build_object('ok', true, 'solved', false);
  end if;
  select * into rp from community_replies where id = p_reply;
  if rp.id is null or rp.topic_id <> t.id or rp.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if t.solved_reply is not distinct from rp.id then return jsonb_build_object('ok', true, 'solved', true, 'unchanged', true); end if;
  update community_topics set solved_reply = rp.id, solved_by = p_person, solved_at = now() where id = t.id;
  if rp.author <> p_person then
    perform dela_notify(jsonb_build_object('person_id', rp.author, 'side', rp.author_side, 'kind', 'message', 'title', 'Your reply was marked as the answer',
      'body', 'Your reply in "' || left(t.title, 100) || '" was marked as the answer.', 'link', '/dela?tab=community&topic=' || t.id, 'dedupe_key', 'comsolved:' || t.id || ':' || rp.id));
  end if;
  return jsonb_build_object('ok', true, 'solved', true);
end $$;

-- Articles for the new page's search and its Overview: the same articles, by the same rule, as the Blog list of step 83
-- (dela_blog_list), with words to look for in the title or the text. Plain text, never a pattern.
create or replace function dela_hub_articles(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_pat text;
  v_limit int := least(greatest(coalesce(nullif(p->>'limit', '')::int, dela_int_setting('master.page_size', 12)), 1), 50);
  v_topics jsonb;
begin
  if not dela_hub_on(p_person) or not dela_master_may(p_person, p_side, 'blog') then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  v_topics := dela_blog_topics();
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return (with f as (
    select b.*, pe.id person_id, case when exists (select 1 from jsonb_array_elements_text(v_topics) t where lower(t) = lower(b.category)) then b.category else '' end topic
    from bd_posts b join people pe on pe.bd_member_id = b.bd_member_id
    where b.kind = 'article' and exists (select 1 from member_profiles mp where mp.person_id = pe.id and mp.side = 'freelancer') and (dela_talent_shown(pe.id) or pe.id = p_person)
      and (v_q = '' or b.title ilike v_pat or b.body ilike v_pat)
  ) select jsonb_build_object('ok', true, 'total', (select count(*) from f), 'limit', v_limit, 'q', v_q,
      'articles', (select coalesce(jsonb_agg(t.x order by t.n), '[]') from (
        select dela_master_person(f.person_id) || jsonb_build_object('post_id', f.post_id, 'title', f.title, 'text', f.body, 'topic', f.topic, 'image', f.image, 'posted', f.posted_on, 'mine', f.person_id = p_person) x,
          row_number() over (order by f.posted_on desc nulls last, f.post_id desc) n
        from f order by n limit v_limit) t)));
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_hub_agency_owner(uuid)', 'dela_community_may(uuid, text, text)', 'dela_hub_space_defs()', 'dela_hub_on(uuid)', 'dela_hub_author(uuid, text)',
    'dela_hub_home(uuid, text)', 'dela_hub_topics(uuid, text, jsonb)', 'dela_hub_topic(uuid, text, uuid)', 'dela_community_edit(uuid, text, jsonb)', 'dela_community_solve(uuid, text, uuid, uuid)', 'dela_hub_articles(uuid, text, jsonb)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
