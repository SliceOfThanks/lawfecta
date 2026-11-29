-- Step 99: the Help Center (docs/briefs/step-99-help-center.md, review docs/help/EVALUATION.md).
-- Help articles members read inside DELA, filtered by side and agency role, each tied to the switch of the feature it
-- explains so an article shows only while its feature is on. The Lawfecta Team edits articles in the admin area with
-- no code release; every save is kept as a version. Members can say whether an article helped.
-- Additive only: one switch, two settings, three tables, new functions.

insert into feature_switches (key, label, gate) values
  ('help_center', 'The Help Center: help articles inside DELA, Learn more links, Ask DELA answering from the articles (step 99)', 'Stacey reads the first articles on the site')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('help.review_months', '6'::jsonb, 'Months after which a help article is listed for a fresh check', 'Help Center', 'months', 'O', 'Claude 2026-11-29',
    'The Help tab lists articles not checked for this long, so wording keeps up with the screens.'),
  ('help.ai_articles_max', '3'::jsonb, 'Help articles Ask DELA reads for one question about how DELA works', 'Help Center', 'articles', 'O', 'Claude 2026-11-29',
    'Only articles the member may see are given to the AI.')
on conflict (key) do nothing;

-- ---------- The articles ----------
create table if not exists help_articles (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  -- Who reads it: everyone, one side, or an agency owner or member (both on the freelancer side)
  audience text not null check (audience in ('everyone', 'attorney', 'freelancer', 'agency_owner', 'agency_member')),
  kind text not null default 'article' check (kind in ('article', 'quick_start', 'journey', 'faq', 'glossary')),
  -- The plans that can use the feature ('{}' means every plan). The article still shows on other plans, marked.
  plans text[] not null default '{}',
  -- The switch of the feature it explains; null for a feature that is always on
  switch_key text,
  -- The DELA page whose "Learn more" opens this article ('' for none)
  screen text not null default '',
  title text not null check (length(title) between 3 and 120),
  summary text not null default '' check (length(summary) <= 300),
  body text not null default '' check (length(body) <= 60000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  sort int not null default 100,
  version int not null default 1,
  last_checked date not null default current_date,
  updated_by uuid references people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table help_articles enable row level security;
create index if not exists help_articles_screen on help_articles (screen) where status = 'published';

-- Every saved version of every article. Append-only, so any version can be restored.
create table if not exists help_article_versions (
  id bigserial primary key,
  slug text not null references help_articles(slug),
  version int not null,
  snapshot jsonb not null,
  action text not null check (action in ('created', 'saved', 'published', 'unpublished', 'restored', 'checked')),
  saved_by uuid references people(id),
  saved_at timestamptz not null default now(),
  unique (slug, version, action)
);
alter table help_article_versions enable row level security;
create or replace function dela_help_versions_append_only() returns trigger language plpgsql as $$
begin raise exception 'help_article_versions is append-only'; end $$;
drop trigger if exists help_article_versions_append_only on help_article_versions;
create trigger help_article_versions_append_only before update or delete on help_article_versions for each row execute function dela_help_versions_append_only();

-- "Was this helpful?" One answer per person per version of an article. Append-only.
create table if not exists help_feedback (
  id bigserial primary key,
  slug text not null references help_articles(slug),
  version int not null,
  person_id uuid not null references people(id),
  side text not null default '',
  helpful boolean not null,
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (slug, version, person_id)
);
alter table help_feedback enable row level security;
create or replace function dela_help_feedback_append_only() returns trigger language plpgsql as $$
begin raise exception 'help_feedback is append-only'; end $$;
drop trigger if exists help_feedback_append_only on help_feedback;
create trigger help_feedback_append_only before update or delete on help_feedback for each row execute function dela_help_feedback_append_only();

-- ---------- Who sees what ----------
-- Is this person in an active agency (as its owner or a team member)?
create or replace function dela_help_in_agency(p_person uuid) returns boolean language sql stable as $$
  select dela_agency_owned(p_person) is not null or exists (
    select 1 from org_members m join organizations o on o.id = m.org_id
    where m.person_id = p_person and m.status = 'active' and o.kind = 'agency' and dela_agency_active(o.id))
$$;

-- Does the article's audience fit this person on this side?
create or replace function dela_help_audience_ok(p_person uuid, p_side text, p_audience text) returns boolean language sql stable as $$
  select case p_audience
    when 'everyone' then p_side in ('attorney', 'freelancer')
    when 'attorney' then p_side = 'attorney'
    when 'freelancer' then p_side = 'freelancer'
    when 'agency_owner' then p_side = 'freelancer' and dela_agency_owned(p_person) is not null
    when 'agency_member' then p_side = 'freelancer' and dela_help_in_agency(p_person)
    else false end
$$;

-- An article shows to a member when it is published, its audience fits, and its feature's switch is on for them
create or replace function dela_help_visible(p_person uuid, p_side text, a help_articles) returns boolean language sql stable as $$
  select a.status = 'published' and dela_help_audience_ok(p_person, p_side, a.audience)
    and (a.switch_key is null or dela_switch_on(a.switch_key, p_person))
$$;

-- Words for the audience, for "This article is for ..."
create or replace function dela_help_audience_label(p_audience text) returns text language sql immutable as $$
  select case p_audience when 'everyone' then 'every member' when 'attorney' then 'attorneys' when 'freelancer' then 'freelancers'
    when 'agency_owner' then 'agency owners' when 'agency_member' then 'agency teams' else 'other members' end
$$;

-- Numbers in an article are placeholders filled from settings when it is read, so they never go stale:
-- {money:key} cents as dollars, {pct:key} basis points as a percent, {num:key} the plain value.
create or replace function dela_help_fill(p_body text) returns text language plpgsql stable as $$
declare m text[]; v text; n numeric; out text := coalesce(p_body, '');
begin
  for m in select regexp_matches(out, '\{(money|pct|num):([a-z0-9_.]+)\}', 'g') loop
    v := dela_setting_text(m[2], '');
    if v ~ '^-?[0-9]+(\.[0-9]+)?$' then
      n := v::numeric;
      v := case m[1]
        when 'money' then '$' || case when n % 100 = 0 then to_char(n / 100, 'FM999,999,990') else to_char(n / 100, 'FM999,999,990.00') end
        when 'pct' then trim(trailing '.' from trim(trailing '0' from to_char(n / 100, 'FM990.00'))) || '%'
        else v end;
    elsif v = '' then
      v := '(see Settings)';
    end if;
    out := replace(out, '{' || m[1] || ':' || m[2] || '}', v);
  end loop;
  return out;
end $$;

-- The short form of an article for lists
create or replace function dela_help_card(a help_articles, p_person uuid, p_side text) returns jsonb language sql stable as $$
  select jsonb_build_object('slug', a.slug, 'title', a.title, 'summary', dela_help_fill(a.summary), 'kind', a.kind, 'audience', a.audience,
    'screen', a.screen, 'plans', to_jsonb(a.plans),
    'on_plan', cardinality(a.plans) = 0 or dela_side_tier(p_person, p_side) = any(a.plans))
$$;

-- ---------- For members ----------
-- The Help Center: every article this member may see, or the ones that match a search, best first
create or replace function dela_help_list(p_person uuid, p_side text, p_q text default '') returns jsonb language plpgsql stable as $$
declare v_q text := left(trim(coalesce(p_q, '')), 120); v_ts tsquery;
begin
  if not dela_switch_on('help_center', p_person) then return jsonb_build_object('ok', true, 'on', false, 'articles', '[]'::jsonb); end if;
  if v_q <> '' then v_ts := websearch_to_tsquery('english', v_q); end if;
  return jsonb_build_object('ok', true, 'on', true, 'q', v_q, 'side', p_side,
    'agency', p_side = 'freelancer' and dela_help_in_agency(p_person),
    'articles', coalesce((select jsonb_agg(dela_help_card(a, p_person, p_side) order by
        case when v_q = '' then 0 else -(ts_rank(to_tsvector('english', a.title || ' ' || a.summary || ' ' || a.body), v_ts)
          + case when a.title ilike '%' || v_q || '%' then 1 else 0 end) end, a.sort, a.title)
      from help_articles a
      where dela_help_visible(p_person, p_side, a)
        and (v_q = '' or to_tsvector('english', a.title || ' ' || a.summary || ' ' || a.body) @@ v_ts
             or a.title ilike '%' || v_q || '%' or a.summary ilike '%' || v_q || '%')), '[]'::jsonb));
end $$;

-- One article, with its numbers filled in. A member who opens an article for the other side is told who it is for;
-- an article that is a draft or whose feature is off reads as not found.
create or replace function dela_help_get(p_person uuid, p_side text, p_slug text) returns jsonb language plpgsql stable as $$
declare a help_articles;
begin
  if not dela_switch_on('help_center', p_person) then return jsonb_build_object('ok', false, 'reason', 'help_off'); end if;
  select * into a from help_articles where slug = lower(left(coalesce(p_slug, ''), 80));
  if a.slug is null or a.status <> 'published' or (a.switch_key is not null and not dela_switch_on(a.switch_key, p_person)) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if not dela_help_audience_ok(p_person, p_side, a.audience) then
    return jsonb_build_object('ok', false, 'reason', 'other_side', 'audience', a.audience, 'for', dela_help_audience_label(a.audience),
      'other_side', case when a.audience = 'attorney' then 'attorney' when a.audience in ('freelancer', 'agency_owner', 'agency_member') then 'freelancer' else '' end);
  end if;
  return jsonb_build_object('ok', true, 'article', dela_help_card(a, p_person, p_side) || jsonb_build_object(
    'body', dela_help_fill(a.body), 'version', a.version, 'last_checked', a.last_checked,
    'answered', exists (select 1 from help_feedback f where f.slug = a.slug and f.version = a.version and f.person_id = p_person),
    -- The articles this one links to that the member may open; a link to any other shows as plain words
    'links', coalesce((select jsonb_agg(r.slug) from help_articles r
      where position('(help:' || r.slug || ')' in a.body) > 0 and dela_help_visible(p_person, p_side, r)), '[]'::jsonb),
    'related', coalesce((select jsonb_agg(dela_help_card(r, p_person, p_side) order by r.sort, r.title)
      from help_articles r where r.slug <> a.slug and dela_help_visible(p_person, p_side, r)
        and (r.screen = a.screen and a.screen <> '' or position('(help:' || r.slug || ')' in a.body) > 0)), '[]'::jsonb)));
end $$;

-- The article a page's "Learn more" opens: the first visible one for that page
create or replace function dela_help_for_screen(p_person uuid, p_side text, p_screen text) returns jsonb language sql stable as $$
  select case when not dela_switch_on('help_center', p_person) then jsonb_build_object('ok', true, 'on', false)
    else jsonb_build_object('ok', true, 'on', true, 'screens', coalesce((
      select jsonb_object_agg(screen, slug) from (
        select distinct on (a.screen) a.screen, a.slug from help_articles a
        where a.screen <> '' and dela_help_visible(p_person, p_side, a) and (coalesce(p_screen, '') = '' or a.screen = p_screen)
        order by a.screen, case a.kind when 'article' then 0 else 1 end, a.sort, a.title) t), '{}'::jsonb)) end
$$;

-- The articles Ask DELA reads for a question: the best matches the member may see, at most help.ai_articles_max
create or replace function dela_help_for_ai(p_person uuid, p_side text, p_q text) returns jsonb language plpgsql stable as $$
declare v_ts tsquery; v_q text := left(trim(coalesce(p_q, '')), 400);
begin
  if v_q = '' or not dela_switch_on('help_center', p_person) then return '[]'::jsonb; end if;
  -- Any of the question's words may match (the question is a sentence, not a search)
  v_ts := (select string_agg(w, ' | ')::tsquery from (
    select distinct lexeme w from unnest(to_tsvector('english', v_q)) where length(lexeme) > 2) t);
  if v_ts is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object('slug', a.slug, 'title', a.title, 'body', left(dela_help_fill(a.body), 6000)) x
    from help_articles a, lateral (select ts_rank(to_tsvector('english', a.title || ' ' || a.title || ' ' || a.summary || ' ' || a.body), v_ts) r) k
    where dela_help_visible(p_person, p_side, a) and k.r > 0.01
    order by k.r desc limit greatest(least(dela_int_setting('help.ai_articles_max', 3), 6), 1)) t), '[]'::jsonb);
end $$;

-- "Was this helpful?": once per version of an article
create or replace function dela_help_feedback(p_person uuid, p_side text, p_slug text, p_helpful boolean, p_note text) returns jsonb language plpgsql as $$
declare a help_articles; v_id bigint;
begin
  select * into a from help_articles where slug = p_slug;
  if a.slug is null or not dela_switch_on('help_center', p_person) or not dela_help_visible(p_person, p_side, a) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if p_helpful is null then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  insert into help_feedback (slug, version, person_id, side, helpful, note)
  values (a.slug, a.version, p_person, p_side, p_helpful, left(trim(coalesce(p_note, '')), 500))
  on conflict (slug, version, person_id) do nothing returning id into v_id;
  return jsonb_build_object('ok', true, 'already', v_id is null);
end $$;

-- ---------- For the Lawfecta Team ----------
-- The state of an article in words
create or replace function dela_help_state(a help_articles) returns jsonb language sql stable as $$
  select case
    when a.status = 'draft' then jsonb_build_object('code', 'draft', 'text', 'Draft')
    when a.switch_key is not null and not exists (select 1 from feature_switches s where s.key = a.switch_key)
      then jsonb_build_object('code', 'bad_switch', 'text', 'Hidden: its switch "' || a.switch_key || '" does not exist')
    when a.switch_key is not null and (select state from feature_switches s where s.key = a.switch_key) = 'off'
      then jsonb_build_object('code', 'waiting', 'text', 'Hidden: waiting on switch ' || (select label from feature_switches s where s.key = a.switch_key), 'switch', a.switch_key)
    when a.switch_key is not null and (select state from feature_switches s where s.key = a.switch_key) = 'staff'
      then jsonb_build_object('code', 'staff', 'text', 'Showing to the Lawfecta Team only (its switch is on for the Team)', 'switch', a.switch_key)
    when a.switch_key is not null and (select state from feature_switches s where s.key = a.switch_key) = 'list'
      then jsonb_build_object('code', 'list', 'text', 'Showing to the access list (its switch is on for the access list)', 'switch', a.switch_key)
    else jsonb_build_object('code', 'showing', 'text', 'Showing') end
$$;

create or replace function dela_help_row(a help_articles) returns jsonb language sql stable as $$
  select jsonb_build_object('slug', a.slug, 'audience', a.audience, 'kind', a.kind, 'plans', to_jsonb(a.plans), 'switch_key', a.switch_key,
    'screen', a.screen, 'title', a.title, 'summary', a.summary, 'body', a.body, 'status', a.status, 'sort', a.sort, 'version', a.version,
    'last_checked', a.last_checked, 'updated_at', a.updated_at)
$$;

-- Every article with its state, the feedback counts and what needs a look
create or replace function dela_admin_help_list(p_actor uuid) returns jsonb language plpgsql stable as $$
declare v_months int := dela_int_setting('help.review_months', 6);
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  return jsonb_build_object('ok', true,
    'switch', (select jsonb_build_object('state', state, 'label', label) from feature_switches where key = 'help_center'),
    'review_months', v_months,
    'articles', coalesce((select jsonb_agg(dela_help_row(a) - 'body' || jsonb_build_object('state', dela_help_state(a),
        'helpful', (select count(*) from help_feedback f where f.slug = a.slug and f.version = a.version and f.helpful),
        'not_helpful', (select count(*) from help_feedback f where f.slug = a.slug and f.version = a.version and not f.helpful),
        'stale', a.last_checked < current_date - make_interval(months => v_months))
      order by a.audience, a.sort, a.title) from help_articles a), '[]'::jsonb),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('slug', f.slug, 'helpful', f.helpful, 'note', f.note, 'at', f.created_at) order by f.id desc)
      from (select * from help_feedback where note <> '' order by id desc limit 30) f), '[]'::jsonb),
    'attention', coalesce((select jsonb_agg(jsonb_build_object('slug', a.slug, 'title', a.title, 'why', w) order by a.title) from help_articles a,
      lateral (select case
        when a.status = 'published' and a.switch_key is not null and not exists (select 1 from feature_switches s where s.key = a.switch_key)
          then 'Its switch "' || a.switch_key || '" does not exist, so it never shows'
        when a.status = 'published' and a.last_checked < current_date - make_interval(months => v_months)
          then 'Not checked for ' || v_months || ' months'
        when (select count(*) from help_feedback f where f.slug = a.slug and f.version = a.version and not f.helpful) >= 3
          and (select count(*) from help_feedback f where f.slug = a.slug and f.version = a.version and not f.helpful)
            > (select count(*) from help_feedback f where f.slug = a.slug and f.version = a.version and f.helpful)
          then 'More members said it did not help than said it did' end w) t
      where w is not null), '[]'::jsonb));
end $$;

create or replace function dela_admin_help_get(p_actor uuid, p_slug text) returns jsonb language plpgsql stable as $$
declare a help_articles;
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support', 'finance']);
  select * into a from help_articles where slug = p_slug;
  if a.slug is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'article', dela_help_row(a) || jsonb_build_object('state', dela_help_state(a), 'filled', dela_help_fill(a.body)),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('version', v.version, 'action', v.action, 'at', v.saved_at,
        'by', coalesce((select display_name from people p where p.id = v.saved_by), ''), 'title', v.snapshot->>'title') order by v.id desc)
      from help_article_versions v where v.slug = a.slug), '[]'::jsonb),
    'switches', (select jsonb_agg(jsonb_build_object('key', key, 'label', label, 'state', state) order by label) from feature_switches));
end $$;

-- Write or change an article. A save from an older version is refused (someone else saved first).
-- Owners and support edit; every save is a new version.
create or replace function dela_admin_help_save(p_actor uuid, p_slug text, p jsonb, p_version int) returns jsonb language plpgsql as $$
declare a help_articles; v_slug text := lower(trim(coalesce(p_slug, ''))); v_plans text[];
begin
  perform dela_require_staff(p_actor, array['support']);
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,79}$' then return jsonb_build_object('ok', false, 'reason', 'bad_slug'); end if;
  if coalesce(p->>'audience', '') not in ('everyone', 'attorney', 'freelancer', 'agency_owner', 'agency_member') then return jsonb_build_object('ok', false, 'reason', 'bad_audience'); end if;
  if coalesce(p->>'kind', 'article') not in ('article', 'quick_start', 'journey', 'faq', 'glossary') then return jsonb_build_object('ok', false, 'reason', 'bad_kind'); end if;
  if length(trim(coalesce(p->>'title', ''))) < 3 then return jsonb_build_object('ok', false, 'reason', 'title_needed'); end if;
  if length(coalesce(p->>'body', '')) > 60000 then return jsonb_build_object('ok', false, 'reason', 'too_long'); end if;
  if nullif(p->>'switch_key', '') is not null and not exists (select 1 from feature_switches where key = p->>'switch_key') then
    return jsonb_build_object('ok', false, 'reason', 'unknown_switch');
  end if;
  select coalesce(array_agg(x), '{}') into v_plans from jsonb_array_elements_text(coalesce(p->'plans', '[]'::jsonb)) x where x in ('free', 'plus', 'pro', 'business');
  select * into a from help_articles where slug = v_slug for update;
  if a.slug is null then
    insert into help_articles (slug, audience, kind, plans, switch_key, screen, title, summary, body, status, sort, updated_by)
    values (v_slug, p->>'audience', coalesce(p->>'kind', 'article'), v_plans, nullif(p->>'switch_key', ''), left(coalesce(p->>'screen', ''), 40),
      left(trim(p->>'title'), 120), left(coalesce(p->>'summary', ''), 300), coalesce(p->>'body', ''), 'draft',
      coalesce(nullif(p->>'sort', '')::int, 100), p_actor)
    returning * into a;
    insert into help_article_versions (slug, version, snapshot, action, saved_by) values (a.slug, a.version, dela_help_row(a), 'created', p_actor);
  else
    if p_version is distinct from a.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', a.version); end if;
    update help_articles set audience = p->>'audience', kind = coalesce(p->>'kind', 'article'), plans = v_plans,
      switch_key = nullif(p->>'switch_key', ''), screen = left(coalesce(p->>'screen', ''), 40), title = left(trim(p->>'title'), 120),
      summary = left(coalesce(p->>'summary', ''), 300), body = coalesce(p->>'body', ''), sort = coalesce(nullif(p->>'sort', '')::int, sort),
      version = version + 1, last_checked = current_date, updated_by = p_actor, updated_at = now()
    where slug = v_slug returning * into a;
    insert into help_article_versions (slug, version, snapshot, action, saved_by) values (a.slug, a.version, dela_help_row(a), 'saved', p_actor);
  end if;
  perform dela_audit('staff', p_actor, 'help_article_saved', 'help_article', a.slug, jsonb_build_object('version', a.version));
  return jsonb_build_object('ok', true, 'slug', a.slug, 'version', a.version, 'state', dela_help_state(a));
end $$;

-- Publish, take down, or mark checked (the wording still matches the screens). Each is a new version.
create or replace function dela_admin_help_status(p_actor uuid, p_slug text, p_action text, p_version int) returns jsonb language plpgsql as $$
declare a help_articles;
begin
  perform dela_require_staff(p_actor, array['support']);
  if p_action not in ('publish', 'unpublish', 'checked') then return jsonb_build_object('ok', false, 'reason', 'bad_action'); end if;
  select * into a from help_articles where slug = p_slug for update;
  if a.slug is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_version is distinct from a.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', a.version); end if;
  if p_action = 'publish' and (length(a.body) < 40 or length(a.summary) < 10) then return jsonb_build_object('ok', false, 'reason', 'too_short'); end if;
  update help_articles set status = case p_action when 'publish' then 'published' when 'unpublish' then 'draft' else status end,
    last_checked = current_date, version = version + 1, updated_by = p_actor, updated_at = now()
  where slug = a.slug returning * into a;
  insert into help_article_versions (slug, version, snapshot, action, saved_by)
  values (a.slug, a.version, dela_help_row(a), case p_action when 'publish' then 'published' when 'unpublish' then 'unpublished' else 'checked' end, p_actor);
  perform dela_audit('staff', p_actor, 'help_article_' || p_action, 'help_article', a.slug, jsonb_build_object('version', a.version));
  return jsonb_build_object('ok', true, 'version', a.version, 'state', dela_help_state(a));
end $$;

-- Put back an earlier version's words (title, summary, body and settings). The result is a new version; the status stays.
create or replace function dela_admin_help_restore(p_actor uuid, p_slug text, p_from int, p_version int) returns jsonb language plpgsql as $$
declare a help_articles; v jsonb;
begin
  perform dela_require_staff(p_actor, array['support']);
  select * into a from help_articles where slug = p_slug for update;
  if a.slug is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_version is distinct from a.version then return jsonb_build_object('ok', false, 'reason', 'changed', 'version', a.version); end if;
  select snapshot into v from help_article_versions where slug = a.slug and version = p_from order by id desc limit 1;
  if v is null then return jsonb_build_object('ok', false, 'reason', 'no_such_version'); end if;
  update help_articles set audience = v->>'audience', kind = v->>'kind',
    plans = coalesce((select array_agg(x) from jsonb_array_elements_text(v->'plans') x), '{}'),
    switch_key = nullif(v->>'switch_key', ''), screen = coalesce(v->>'screen', ''), title = v->>'title', summary = coalesce(v->>'summary', ''),
    body = coalesce(v->>'body', ''), version = version + 1, updated_by = p_actor, updated_at = now()
  where slug = a.slug returning * into a;
  insert into help_article_versions (slug, version, snapshot, action, saved_by) values (a.slug, a.version, dela_help_row(a), 'restored', p_actor);
  perform dela_audit('staff', p_actor, 'help_article_restored', 'help_article', a.slug, jsonb_build_object('from', p_from, 'version', a.version));
  return jsonb_build_object('ok', true, 'version', a.version);
end $$;

-- What a member would see: the same filter, for a test account or any member (by Lawfecta member ID), without signing in as them
create or replace function dela_admin_help_preview(p_actor uuid, p_bd bigint, p_side text) returns jsonb language plpgsql stable as $$
declare v_person uuid;
begin
  perform dela_require_staff(p_actor, array['reviewer', 'support']);
  select id into v_person from people where bd_member_id = p_bd;
  if v_person is null then return jsonb_build_object('ok', false, 'reason', 'no_such_member'); end if;
  if not exists (select 1 from side_profiles where person_id = v_person and side = p_side and status <> 'closed') then
    return jsonb_build_object('ok', false, 'reason', 'no_such_side');
  end if;
  return dela_help_list(v_person, p_side, '') || jsonb_build_object('name', (select display_name from people where id = v_person));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'dela_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if not exists (select 1 from unnest(coalesce(f.proconfig, '{}')) c where c like 'search_path=%') then
      execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
    end if;
  end loop;
end $$;
