-- Step 117 (docs/briefs/step-117-article-review.md): the Lawfecta Team reviews community articles before they go live.
-- Stacey 2026-12-11: "yes, build step 117 with the DELA setting". The website's Post Approval rule for Community Article
-- is not in its API, so the setting articles.review mirrors it. With review on, DELA sends an article to the website as a
-- draft and keeps it as 'waiting' until the Team approves it there (the post goes live), then 'published'.
-- Additive: one more status, one setting, and two functions that also count 'waiting'.

alter table member_articles drop constraint if exists member_articles_status_check;
alter table member_articles add constraint member_articles_status_check
  check (status in ('draft', 'waiting', 'published', 'taken_down', 'held', 'deleted'));

-- The same label, section and note as config/decisions.json (the Decision Sheet)
insert into settings (key, value, label, section, unit, status, source, note) values
  ('articles.review', 'true'::jsonb, 'Lawfecta Team reviews community articles before they go live', 'Community articles', '', 'C', 'Stacey 2026-12-11 (step 117)',
   'Match the website''s Post Approval rule for Community Article (My Content > Edit Post Settings), which DELA cannot read. On: an article from DELA goes to the website as a draft and shows "Waiting for review" until the Team approves it in Manage Posts.')
on conflict (key) do nothing;
insert into decision_log (decision_id, status, version, value, note)
select s.key, s.status, 'step-117', s.value, 'Starting value (step 117, Team review of community articles)' from settings s
where s.key = 'articles.review' and not exists (select 1 from decision_log d where d.decision_id = s.key);

-- A profile page shows DELA's copy of a live article; an article the Team approved is live before the member next opens
-- DELA (when it turns 'published'), so a waiting one counts too. The page lists only posts that are live on the website.
create or replace function dela_article_bodies(p_bd_posts bigint[]) returns jsonb language sql stable as $$
  select coalesce(jsonb_object_agg(a.bd_post_id::text, case when a.status = 'deleted' then jsonb_build_object('deleted', true)
    else jsonb_build_object('body', a.body, 'person', a.person_id, 'sent_text', a.sent_text) end), '{}'::jsonb)
  from member_articles a where a.bd_post_id = any(coalesce(p_bd_posts, '{}'))
    and (a.status = 'deleted' or (a.status in ('published', 'waiting') and a.website_error = ''))
$$;

-- Pictures of an article waiting for review are shown too: the Team sees them while reviewing, and they show at once when
-- the Team approves. The file names are random, and the post itself is not public until it is approved.
create or replace function dela_article_picture_ok(p_person uuid, p_file text, p_hours int, p_own boolean default false) returns boolean language sql stable as $$
  select exists (select 1 from member_article_images i where i.person_id = p_person and i.file = p_file and i.removed_at is null
    and (exists (select 1 from member_articles a where a.person_id = p_person and strpos(a.body, 'art:' || p_file) > 0
          and (a.status in ('published', 'waiting') or (p_own and a.status <> 'deleted')))
      or (i.created_at > now() - make_interval(hours => greatest(p_hours, 0))
          and not exists (select 1 from member_articles a where a.person_id = p_person and strpos(a.body, 'art:' || p_file) > 0))))
$$;

do $g$
declare f text;
begin
  foreach f in array array['dela_article_bodies(bigint[])', 'dela_article_picture_ok(uuid, text, int, boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
    execute format('alter function %s set search_path = public, extensions, pg_temp', f);
  end loop;
end $g$;
