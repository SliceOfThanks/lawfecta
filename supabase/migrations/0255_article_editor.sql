-- Step 114 (docs/briefs/step-114-article-editor.md), Stacey 2026-12-10: members write and edit community articles in
-- DELA, never in the website's member area. DELA keeps each article in its own marks and publishes it to the website as
-- a Community Article through the website's API. Additive: two tables, one switch, seven settings, twelve functions.

create table if not exists member_articles (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id),
  title text not null default '' check (length(title) <= 200),
  body text not null default '',
  topic text not null default '' check (length(topic) <= 80),
  -- draft: kept in DELA only; published: on the website; taken_down: hidden on the website (post status Draft there);
  -- held: hidden or changed on the website by the Lawfecta Team (or waiting for its review), so the member cannot put it
  -- back up from DELA; deleted: taken off the website and gone from the member's list (the row stays, so the Team can
  -- restore a mistake)
  status text not null default 'draft' check (status in ('draft', 'published', 'taken_down', 'held', 'deleted')),
  bd_post_id bigint unique,
  website_error text not null default '',
  version int not null default 1,
  request_id text,
  imported boolean not null default false,
  -- The words DELA last sent to the website (title and text), to see when the Team changed the post there
  sent_text text not null default '',
  -- Set while DELA talks to the website, so two clicks or two tabs never make two posts
  publishing_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (person_id, request_id)
);
create index if not exists member_articles_person on member_articles (person_id, updated_at desc);
alter table member_articles enable row level security;

-- Pictures uploaded for articles: a daily allowance, and a picture is served only while an article holds it (or for a
-- short time after upload, before the article is saved)
create table if not exists member_article_images (
  person_id uuid not null references people(id),
  file text not null check (file ~ '^[0-9a-f-]{36}[.](png|jpg)$'),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (person_id, file)
);
create index if not exists member_article_images_day on member_article_images (person_id, created_at desc);
alter table member_article_images enable row level security;

insert into feature_switches (key, label, gate) values
  ('article_editor', 'Article editor in DELA (write, edit and publish community articles without the website''s member area)', 'Stacey 2026-12-10: articles are written on a DELA screen, never in the website''s back end')
on conflict (key) do nothing;

-- The same labels, section and notes as config/decisions.json (the Decision Sheet); a decision log row for each
insert into settings (key, value, label, section, unit, status, source, note) values
  ('articles.max_chars', '20000'::jsonb, 'Longest community article, in characters (with its marks)', 'Community articles', 'characters', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', 'About 3,000 words.'),
  ('articles.min_chars', '40'::jsonb, 'Shortest community article that can be published, in characters', 'Community articles', 'characters', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', 'A draft can be shorter. Counted without the marks.'),
  ('articles.max_pictures', '10'::jsonb, 'Pictures in one community article', 'Community articles', 'pictures', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', ''),
  ('articles.max_videos', '5'::jsonb, 'Videos in one community article', 'Community articles', 'videos', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', 'YouTube, Vimeo and Loom only.'),
  ('articles.picture_max_kb', '5120'::jsonb, 'Largest picture in a community article', 'Community articles', 'KB', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', 'PNG or JPG.'),
  ('articles.uploads_daily', '30'::jsonb, 'Article pictures one member can upload in a day', 'Community articles', 'pictures', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', 'Counted per member per day (UTC). Stops DELA being used as free picture hosting.'),
  ('articles.unsaved_picture_hours', '24'::jsonb, 'Hours an uploaded picture shows before it is saved in an article', 'Community articles', 'hours', 'R', 'Claude 2026-12-10 (step 114 brief, acceleration mode)', 'After that a picture shows to others only while a published article holds it. The author still sees pictures of their own drafts. Pictures of a deleted article are removed.')
on conflict (key) do nothing;
insert into decision_log (decision_id, status, version, value, note)
select s.key, s.status, 'step-114', s.value, 'Starting value (step 114, the article editor)' from settings s
where s.key like 'articles.%' and not exists (select 1 from decision_log d where d.decision_id = s.key);

create or replace function dela_article_row(a member_articles) returns jsonb language sql stable as $$
  select jsonb_build_object('id', a.id, 'title', a.title, 'body', a.body, 'topic', a.topic, 'status', a.status, 'on_website', a.bd_post_id is not null,
    'bd_post_id', a.bd_post_id, 'website_error', a.website_error, 'version', a.version, 'imported', a.imported, 'sent_text', a.sent_text,
    'created_at', a.created_at, 'updated_at', a.updated_at, 'published_at', a.published_at)
$$;

-- The member's articles, newest change first (deleted ones are left out)
create or replace function dela_article_list(p_person uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('ok', true, 'articles', coalesce((select jsonb_agg(dela_article_row(a) order by a.updated_at desc)
    from member_articles a where a.person_id = p_person and a.status <> 'deleted'), '[]'::jsonb),
    'known', coalesce((select jsonb_agg(a.bd_post_id) from member_articles a where a.person_id = p_person and a.bd_post_id is not null), '[]'::jsonb),
    'deleted_posts', coalesce((select jsonb_agg(a.bd_post_id) from member_articles a where a.person_id = p_person and a.bd_post_id is not null and a.status = 'deleted'), '[]'::jsonb))
$$;

create or replace function dela_article_get(p_person uuid, p_id uuid) returns jsonb language sql stable as $$
  select coalesce((select jsonb_build_object('ok', true, 'article', dela_article_row(a)) from member_articles a where a.id = p_id and a.person_id = p_person and a.status <> 'deleted'),
    jsonb_build_object('ok', false, 'reason', 'not_found'))
$$;

-- Save the words. A new article is made once per request id (two clicks make one article); a change needs the version
-- the member opened, so a change made in another tab is not overwritten.
create or replace function dela_article_save(p_person uuid, p jsonb) returns jsonb language plpgsql as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; a member_articles; v_req text := nullif(left(coalesce(p->>'request_id', ''), 80), '');
begin
  if v_id is null then
    if v_req is not null then
      select * into a from member_articles where person_id = p_person and request_id = v_req;
      if found then return jsonb_build_object('ok', true, 'duplicate', true, 'article', dela_article_row(a)); end if;
    end if;
    insert into member_articles (person_id, title, body, topic, request_id)
    values (p_person, left(coalesce(p->>'title', ''), 200), coalesce(p->>'body', ''), left(coalesce(p->>'topic', ''), 80), v_req)
    on conflict (person_id, request_id) do nothing
    returning * into a;
    if not found then
      -- The same click arrived twice at the same moment: the first one made the article
      select * into a from member_articles where person_id = p_person and request_id = v_req;
      return jsonb_build_object('ok', true, 'duplicate', true, 'article', dela_article_row(a));
    end if;
    return jsonb_build_object('ok', true, 'article', dela_article_row(a));
  end if;
  select * into a from member_articles where id = v_id and person_id = p_person and status <> 'deleted' for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if a.status = 'held' then return jsonb_build_object('ok', false, 'reason', 'held_by_team', 'article', dela_article_row(a)); end if;
  if coalesce((p->>'version')::int, -1) <> a.version then return jsonb_build_object('ok', false, 'reason', 'version_conflict'); end if;
  update member_articles set title = left(coalesce(p->>'title', ''), 200), body = coalesce(p->>'body', ''), topic = left(coalesce(p->>'topic', ''), 80),
    version = version + 1, updated_at = now()
  where id = v_id returning * into a;
  return jsonb_build_object('ok', true, 'article', dela_article_row(a));
end $$;

-- What the website answered: the post id, the new state, or the error kept for the member's list
create or replace function dela_article_mark(p_person uuid, p_id uuid, p jsonb) returns jsonb language plpgsql as $$
declare a member_articles;
begin
  select * into a from member_articles where id = p_id and person_id = p_person for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  update member_articles set
    bd_post_id = coalesce(nullif(p->>'bd_post_id', '')::bigint, bd_post_id),
    status = coalesce(nullif(p->>'status', ''), status),
    website_error = coalesce(p->>'website_error', website_error),
    sent_text = coalesce(p->>'sent_text', sent_text),
    title = coalesce(left(p->>'title', 200), title),
    body = coalesce(p->>'body', body),
    version = version + case when p ? 'body' then 1 else 0 end,
    publishing_at = null,
    published_at = case when p->>'status' = 'published' then now() else published_at end,
    updated_at = now()
  where id = p_id returning * into a;
  return jsonb_build_object('ok', true, 'article', dela_article_row(a));
end $$;

-- Only one talk with the website at a time for one article (a claim older than two minutes is a lost one)
create or replace function dela_article_claim(p_person uuid, p_id uuid) returns boolean language plpgsql as $$
begin
  update member_articles set publishing_at = now()
  where id = p_id and person_id = p_person and status <> 'deleted' and (publishing_at is null or publishing_at < now() - interval '2 minutes');
  return found;
end $$;

-- Articles written on the website before step 114, copied in once (a post DELA already holds is left alone)
create or replace function dela_article_import(p_person uuid, p_items jsonb) returns int language plpgsql as $$
declare x jsonb; n int := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into member_articles (person_id, title, body, topic, status, bd_post_id, imported, sent_text, published_at, created_at, updated_at)
    values (p_person, left(coalesce(x->>'title', ''), 200), coalesce(x->>'body', ''), left(coalesce(x->>'topic', ''), 80),
      case when x->>'live' = 'true' then 'published' else 'held' end, (x->>'bd_post_id')::bigint, true, coalesce(x->>'sent_text', ''),
      coalesce(nullif(x->>'at', '')::timestamptz, now()), coalesce(nullif(x->>'at', '')::timestamptz, now()), coalesce(nullif(x->>'at', '')::timestamptz, now()))
    on conflict (bd_post_id) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- For a profile page: the DELA copy of each of a member's website articles, so the page shows its headings, pictures
-- and videos (only published ones)
create or replace function dela_article_bodies(p_bd_posts bigint[]) returns jsonb language sql stable as $$
  select coalesce(jsonb_object_agg(a.bd_post_id::text, case when a.status = 'deleted' then jsonb_build_object('deleted', true)
    else jsonb_build_object('body', a.body, 'person', a.person_id, 'sent_text', a.sent_text) end), '{}'::jsonb)
  from member_articles a where a.bd_post_id = any(coalesce(p_bd_posts, '{}')) and (a.status = 'deleted' or (a.status = 'published' and a.website_error = ''))
$$;

-- A picture upload, counted against the daily allowance
create or replace function dela_article_image_add(p_person uuid, p_file text, p_max int) returns jsonb language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('article_images:' || p_person::text));
  if (select count(*) from member_article_images where person_id = p_person and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc') >= greatest(p_max, 0) then
    return jsonb_build_object('ok', false, 'reason', 'too_many_uploads', 'max', p_max);
  end if;
  insert into member_article_images (person_id, file) values (p_person, p_file) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- Whether a picture may be shown to anyone: held by one of the member's published articles, or uploaded in the last few
-- hours and not yet held by any article (the editor's window before the article is saved). Once an article holds it,
-- only that article's state counts, so Take down hides it at once. With the author's signed address (p_own): any of
-- their articles but a deleted one.
create or replace function dela_article_picture_ok(p_person uuid, p_file text, p_hours int, p_own boolean default false) returns boolean language sql stable as $$
  select exists (select 1 from member_article_images i where i.person_id = p_person and i.file = p_file and i.removed_at is null
    and (exists (select 1 from member_articles a where a.person_id = p_person and strpos(a.body, 'art:' || p_file) > 0
          and (a.status = 'published' or (p_own and a.status <> 'deleted')))
      or (i.created_at > now() - make_interval(hours => greatest(p_hours, 0))
          and not exists (select 1 from member_articles a where a.person_id = p_person and strpos(a.body, 'art:' || p_file) > 0))))
$$;

-- An upload that could not be stored gives its place in the day's allowance back
create or replace function dela_article_image_drop(p_person uuid, p_file text) returns void language sql as $$
  delete from member_article_images where person_id = p_person and file = p_file
$$;

-- After a delete: the pictures no other article of the member holds, marked removed (the server deletes the files)
create or replace function dela_article_pictures_free(p_person uuid, p_files text[]) returns text[] language plpgsql as $$
declare v text[];
begin
  update member_article_images i set removed_at = now()
  where i.person_id = p_person and i.file = any(coalesce(p_files, '{}')) and i.removed_at is null
    and not exists (select 1 from member_articles a where a.person_id = p_person and a.status <> 'deleted' and strpos(a.body, 'art:' || i.file) > 0);
  select coalesce(array_agg(file), '{}') into v from member_article_images where person_id = p_person and file = any(coalesce(p_files, '{}')) and removed_at is not null;
  return v;
end $$;

do $g$
declare f text;
begin
  foreach f in array array['dela_article_row(member_articles)', 'dela_article_list(uuid)', 'dela_article_get(uuid, uuid)', 'dela_article_save(uuid, jsonb)',
    'dela_article_mark(uuid, uuid, jsonb)', 'dela_article_import(uuid, jsonb)', 'dela_article_bodies(bigint[])', 'dela_article_claim(uuid, uuid)',
    'dela_article_image_add(uuid, text, int)', 'dela_article_picture_ok(uuid, text, int, boolean)', 'dela_article_image_drop(uuid, text)', 'dela_article_pictures_free(uuid, text[])'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
    execute format('alter function %s set search_path = public, extensions, pg_temp', f);
  end loop;
end $g$;
