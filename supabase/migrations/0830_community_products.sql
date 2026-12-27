-- Step 150 (docs/briefs/step-150-community-products.md): "Courses & Products" in Community's Learning menu.
-- Stacey 2026-12-24: "i need to have the digital products show under the learning tab for each group atttorneys and
-- freelancers/agencies. these are where they will purchases the courses/etc".
-- The website (Brilliant Directories) sells the digital products as posts of two post types, one for attorneys and one
-- for freelancers and agencies. Dela AI copies them with the other website posts (bd_posts, the job posts_sync) and
-- shows each member the list for their own workspace. Buying stays on the website: a card links to the product's page.
-- Everything sits behind the new switch community_products AND the switch community_hub of step 144. With either one
-- off, nothing here is reachable and the site looks as it did.
-- Additive: one switch, four settings, three columns and two kinds on bd_posts, one table and six functions.
-- Nothing is removed or renamed.

insert into feature_switches (key, label, gate) values ('community_products', 'Courses & Products: the website''s digital products in Community, under "Learning", one list for attorneys and one for freelancers and agencies, and the admin page Products (step 150)',
  'Stacey''s agent check of step 150, then her word. Shows only where community_hub is on too.')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('community.products_attorney_post_type', '75'::jsonb, 'The website post type whose digital products attorneys see under Community, Learning, "Courses & Products"', 'Community', 'post type id', 'C', 'Stacey 2026-12-24 (step 150)',
    'The ID of the post type on the website (Brilliant Directories, Post Types). 75 is "Attorney Resources". 0 turns the attorney list off.'),
  ('community.products_freelancer_post_type', '74'::jsonb, 'The website post type whose digital products freelancers and agencies see under Community, Learning, "Courses & Products"', 'Community', 'post type id', 'C', 'Stacey 2026-12-24 (step 150)',
    'The ID of the post type on the website (Brilliant Directories, Post Types). 74 is "Paralegal Courses". 0 turns the freelancer list off.'),
  ('community.products_fields', '{"title": ["post_title"], "description": ["post_caption", "post_content"], "image": ["post_image"], "price": ["post_price", "price"], "link": ["post_filename"], "category": ["post_category"], "product_id": ["post_id"]}'::jsonb,
    'The website field names Dela AI reads for a digital product', 'Community', '', 'O', 'Claude 2026-12-24 (step 150)',
    'Not proven. The admin page Products shows "Fields the website sent" for one product: correct this list from it, then choose "Read from the website now". For each part the first field that has a value is used. The price is copied as the website sends it.'),
  ('community.products_text_chars', '220'::jsonb, 'Letters of a product''s description shown on its card in "Courses & Products"', 'Community', 'letters', 'R', 'Claude 2026-12-24 (step 150)', 'Between 60 and 600.')
on conflict (key) do nothing;

-- The copy of the website's posts takes two more kinds. A product keeps what the website sent (raw: field names, and
-- values cut short by the api), whether it is published there, and the id a program can name (product_ref).
alter table bd_posts drop constraint if exists bd_posts_kind_check;
alter table bd_posts add constraint bd_posts_kind_check check (kind in ('promotion', 'article', 'event', 'product_attorney', 'product_freelancer'));
alter table bd_posts add column if not exists published boolean not null default true;
alter table bd_posts add column if not exists product_ref text not null default '';
alter table bd_posts add column if not exists raw jsonb not null default '{}';
create index if not exists bd_posts_products on bd_posts (kind, posted_on desc) where kind in ('product_attorney', 'product_freelancer');

-- When each side's products were last tried and last read
create table if not exists bd_products_state (
  side text primary key check (side in ('attorney', 'freelancer')),
  post_type int not null default 0,
  ok boolean not null default false,
  error text not null default '',
  tried_at timestamptz,
  fetched_at timestamptz
);
alter table bd_products_state enable row level security;

-- Open to this member: both switches. It needs neither community_market nor community_programs.
create or replace function dela_products_on(p_person uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_hub_on(p_person) and dela_switch_on('community_products', p_person)
$$;

-- The post type id of a side, from settings. 0 when it is not a whole number above 0.
create or replace function dela_products_post_type(p_side text) returns int language sql stable set search_path = public, extensions, pg_temp as $$
  select case when p_side in ('attorney', 'freelancer') then greatest(dela_int_setting('community.products_' || p_side || '_post_type', 0), 0) else 0 end
$$;

-- Is there anything to read, and is the copy due? live: the switch is on for someone, so the job reads products.
-- empty: a side with a post type was never tried. Staleness counts from the last try, as for the other posts.
create or replace function dela_products_state() returns jsonb language sql stable set search_path = public, extensions, pg_temp as $$
  with s as (
    select x.side, dela_products_post_type(x.side) post_type, st.tried_at, st.fetched_at, coalesce(st.ok, false) ok, coalesce(st.post_type, 0) was
    from (values ('attorney'), ('freelancer')) x(side) left join bd_products_state st on st.side = x.side
  )
  select jsonb_build_object(
    'live', coalesce((select state <> 'off' from feature_switches where key = 'community_products'), false) and coalesce((select state <> 'off' from feature_switches where key = 'community_hub'), false),
    'empty', exists (select 1 from s where post_type > 0 and (tried_at is null or was <> post_type)),
    'stale', exists (select 1 from s where post_type > 0 and (tried_at is null or was <> post_type or tried_at < now() - make_interval(mins => least(greatest(dela_int_setting('posts.refresh_minutes', 60), 5), 1440)))),
    'tried_at', (select max(tried_at) from s))
$$;

-- The api hands over what it read. p.sides: for each side { ok, post_type, error }. p.products: the posts.
-- A side the website answered for is replaced whole (a product taken down there leaves here too); a side it did not
-- answer for keeps its last good copy. A row of another kind (an event, an article) is never touched, whatever the
-- post type id in settings says. A link or a picture is kept only as a path on the website's own host.
create or replace function dela_products_sync(p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_side text; v_kind text; s jsonb; v_all boolean := true; v_n int := 0;
  v_posts jsonb := case when jsonb_typeof(p->'products') = 'array' then p->'products' else '[]'::jsonb end;
  v_day text := '^[0-9]{4}-[0-9]{2}-[0-9]{2}$';
begin
  foreach v_side in array array['attorney', 'freelancer'] loop
    s := p->'sides'->v_side;
    if s is null or jsonb_typeof(s) <> 'object' then continue; end if;
    v_kind := 'product_' || v_side;
    if coalesce((s->>'ok')::boolean, false) then
      delete from bd_posts where kind = v_kind and post_id not in (
        select (x->>'post_id')::bigint from jsonb_array_elements(v_posts) x where x->>'side' = v_side and (x->>'post_id') ~ '^[0-9]{1,15}$');
      insert into bd_posts (post_id, kind, bd_member_id, title, body, code, category, posted_on, link, price, image, published, product_ref, raw, synced_at)
      select distinct on ((x->>'post_id')::bigint) (x->>'post_id')::bigint, v_kind, 0, left(btrim(x->>'title'), 200), left(coalesce(x->>'body', ''), 2000), '', left(btrim(coalesce(x->>'category', '')), 80),
        case when (x->>'posted') ~ v_day then (x->>'posted')::date end,
        coalesce(dela_program_path(x->>'link'), ''), left(btrim(coalesce(x->>'price', '')), 60), coalesce(dela_program_path(x->>'image'), ''),
        coalesce((x->>'published')::boolean, false), case when (x->>'product_ref') ~ '^[A-Za-z0-9_-]{1,40}$' then x->>'product_ref' else '' end,
        case when jsonb_typeof(x->'raw') = 'object' and pg_column_size(x->'raw') <= 60000 then x->'raw' else '{}'::jsonb end, now()
      from jsonb_array_elements(v_posts) x
      where x->>'side' = v_side and (x->>'post_id') ~ '^[0-9]{1,15}$' and btrim(coalesce(x->>'title', '')) <> ''
      on conflict (post_id) do update set kind = excluded.kind, bd_member_id = 0, title = excluded.title, body = excluded.body, code = '', category = excluded.category, posted_on = excluded.posted_on,
        link = excluded.link, price = excluded.price, image = excluded.image, published = excluded.published, product_ref = excluded.product_ref, raw = excluded.raw, synced_at = now()
      where bd_posts.kind in ('product_attorney', 'product_freelancer');
    else
      v_all := false;
    end if;
    insert into bd_products_state (side, post_type, ok, error, tried_at, fetched_at)
    values (v_side, greatest(coalesce(nullif(s->>'post_type', '')::int, 0), 0), coalesce((s->>'ok')::boolean, false), left(coalesce(s->>'error', ''), 200), now(), case when coalesce((s->>'ok')::boolean, false) then now() end)
    on conflict (side) do update set post_type = excluded.post_type, ok = excluded.ok, error = excluded.error, tried_at = now(), fetched_at = coalesce(excluded.fetched_at, bd_products_state.fetched_at);
  end loop;
  select count(*) into v_n from bd_posts where kind in ('product_attorney', 'product_freelancer');
  return jsonb_build_object('ok', v_all, 'products', v_n);
end $$;

-- "Courses & Products": the published products of the member's own side. p.side asks for one side by name: only the
-- Lawfecta Team may ask for the side they are not signed in to; anyone else is answered 'other_side' and gets nothing.
-- What the website sent (raw) is never in this answer. "have": the product is a program this member is enrolled in
-- (the one rule of step 148), so the card can say "You have this" and open the program.
create or replace function dela_products_list(p_person uuid, p_side text, p jsonb) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_q text := left(btrim(coalesce(p->>'q', '')), 80); v_cat text := left(btrim(coalesce(p->>'category', '')), 80); v_pat text; v_want text := coalesce(p->>'side', '');
  v_off int := greatest(coalesce(nullif(p->>'offset', '')::int, 0), 0); v_limit int := least(greatest(coalesce(nullif(p->>'limit', '')::int, dela_int_setting('master.page_size', 12)), 1), 50);
  v_chars int := least(greatest(dela_int_setting('community.products_text_chars', 220), 60), 600);
  v_team boolean; v_aud text := p_side; v_kind text; v_host text := dela_program_site_host(); st bd_products_state; r jsonb;
begin
  if not dela_products_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if p_side not in ('attorney', 'freelancer') or not exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed') then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  v_team := dela_is_staff(p_person);
  if v_want <> '' and v_want <> p_side then
    if not v_team or v_want not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'other_side'); end if;
    v_aud := v_want;
  end if;
  v_kind := 'product_' || v_aud;
  v_pat := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  select * into st from bd_products_state where side = v_aud;
  with seen as (
    select b.* from bd_posts b where b.kind = v_kind and b.published and dela_products_post_type(v_aud) > 0
  ), f as (
    select * from seen s where (v_cat = '' or lower(s.category) = lower(v_cat)) and (v_q = '' or s.title ilike v_pat or s.body ilike v_pat or s.category ilike v_pat)
  ), o as (
    select f.*, row_number() over (order by f.posted_on desc nulls last, lower(f.title), f.post_id) n from f
  )
  select jsonb_build_object('total', (select count(*) from f),
    'categories', (select coalesce(jsonb_agg(x.c order by lower(x.c)), '[]') from (select min(category) c from seen where category <> '' group by lower(category)) x),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('id', o.post_id::text, 'title', o.title,
        'text', case when length(o.body) > v_chars then rtrim(left(o.body, v_chars)) || '...' else o.body end, 'category', o.category, 'price', o.price,
        'url', case when v_host <> '' and o.link <> '' then 'https://' || v_host || o.link end,
        'image_url', case when v_host <> '' and o.image <> '' then 'https://' || v_host || o.image end,
        'program_id', (select g.id from programs g where g.bd_product_id <> '' and g.bd_product_id in (o.post_id::text, nullif(o.product_ref, '')) and dela_program_mine(p_person, p_side, g.id) order by g.id limit 1)) order by o.n), '[]')
      from o where o.n > v_off and o.n <= v_off + v_limit)) into r;
  return jsonb_build_object('ok', true, 'on', true, 'audience', v_aud, 'team', v_team, 'q', v_q, 'category', v_cat, 'offset', v_off, 'limit', v_limit, 'site_host', v_host,
    'fetched_at', st.fetched_at, 'website_ok', case when st.side is null then null else st.ok end) || r;
end $$;

-- The admin page "Products": the two post types, what was read for each side and when, every product read (published
-- or not), and what the website sent for one of them (p_post). Read only: products are edited on the website.
create or replace function dela_admin_products(p_actor uuid, p_post bigint) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_host text := dela_program_site_host(); b bd_posts;
begin
  perform dela_require_staff(p_actor, array['support', 'reviewer']);
  if p_post is not null then select * into b from bd_posts where post_id = p_post and kind in ('product_attorney', 'product_freelancer'); end if;
  return jsonb_build_object('ok', true, 'site_host', v_host,
    'switch', (select state from feature_switches where key = 'community_products'), 'hub_switch', (select state from feature_switches where key = 'community_hub'),
    'fields', dela_setting('community.products_fields'), 'refresh_minutes', least(greatest(dela_int_setting('posts.refresh_minutes', 60), 5), 1440),
    'sides', (select jsonb_agg(jsonb_build_object('side', x.side, 'post_type', dela_products_post_type(x.side), 'read_post_type', st.post_type, 'ok', st.ok, 'error', coalesce(st.error, ''), 'tried_at', st.tried_at, 'fetched_at', st.fetched_at,
        'total', (select count(*) from bd_posts q where q.kind = 'product_' || x.side), 'published', (select count(*) from bd_posts q where q.kind = 'product_' || x.side and q.published),
        'products', (select coalesce(jsonb_agg(jsonb_build_object('id', q.post_id::text, 'title', q.title, 'price', q.price, 'category', q.category, 'published', q.published, 'has_image', q.image <> '',
            'url', case when v_host <> '' and q.link <> '' then 'https://' || v_host || q.link end,
            'program', (select g.name from programs g where g.bd_product_id <> '' and g.bd_product_id in (q.post_id::text, nullif(q.product_ref, '')) order by g.id limit 1)) order by q.published desc, lower(q.title), q.post_id), '[]')
          from (select * from bd_posts z where z.kind = 'product_' || x.side order by z.published desc, lower(z.title), z.post_id limit 300) q)) order by x.n)
      from (values ('attorney', 1), ('freelancer', 2)) x(side, n) left join bd_products_state st on st.side = x.side),
    'one', case when b.post_id is not null then jsonb_build_object('id', b.post_id::text, 'title', b.title, 'side', replace(b.kind, 'product_', ''), 'read', jsonb_build_object('title', b.title, 'description', b.body, 'category', b.category,
      'price', b.price, 'link', b.link, 'image', b.image, 'product_id', b.product_ref), 'fields', b.raw) end);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_products_on(uuid)', 'dela_products_post_type(text)', 'dela_products_state()', 'dela_products_sync(jsonb)', 'dela_products_list(uuid, text, jsonb)', 'dela_admin_products(uuid, bigint)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;
