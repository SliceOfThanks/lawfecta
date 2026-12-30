-- The public list of help articles for the website's Help button (migration 0900, docs/briefs/help-index-for-help-hub.md).
-- Only published articles whose feature is on for everyone are listed; a draft, a feature that is off or open only to
-- the Team or the access list, and the whole list while the Help Center is not on for everyone, are left out.
-- Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare r jsonb; one jsonb; n int;
begin
  update feature_switches set state = 'everyone' where key = 'help_center';
  insert into feature_switches (key, label, gate, state) values
    ('t_idx_everyone', 'Index test: on for everyone', 'test', 'everyone'), ('t_idx_list', 'Index test: access list', 'test', 'list'),
    ('t_idx_staff', 'Index test: the Team', 'test', 'staff'), ('t_idx_off', 'Index test: off', 'test', 'off');
  insert into help_articles (slug, audience, kind, switch_key, screen, title, summary, body, status, sort) values
    ('t-idx-open', 'freelancer', 'article', null, 'earnings', 'Index test payouts', 'Connect a bank at {pct:fee.client_bps} with <b>Stripe</b>.', 'Body with a secret word: zebracrossing.', 'published', 1),
    ('t-idx-switch-on', 'attorney', 'article', 't_idx_everyone', '', 'Index test on for everyone', 'Shown.', 'x', 'published', 2),
    ('t-idx-quick', 'attorney', 'quick_start', null, '', 'Index test quick start', 'Shown first.', 'x', 'published', 3),
    ('t-idx-faq', 'freelancer', 'faq', null, '', 'Index test questions', 'Shown last.', 'x', 'published', 4),
    ('t-idx-agency', 'agency_owner', 'journey', null, '', 'Index test agency', 'Shown.', 'x', 'published', 5),
    ('t-idx-draft', 'everyone', 'article', null, '', 'Index test draft', 'Hidden.', 'x', 'draft', 6),
    ('t-idx-list', 'everyone', 'article', 't_idx_list', '', 'Index test access list', 'Hidden.', 'x', 'published', 7),
    ('t-idx-staff', 'everyone', 'article', 't_idx_staff', '', 'Index test team only', 'Hidden.', 'x', 'published', 8),
    ('t-idx-off', 'everyone', 'article', 't_idx_off', '', 'Index test off', 'Hidden.', 'x', 'published', 9);

  r := dela_help_public_index();
  perform t_ok(jsonb_typeof(r) = 'array', 'the list is a JSON array');
  select count(*) into n from jsonb_array_elements(r) x where x->>'slug' like 't-idx-%';
  perform t_ok(n = 5, 'five of the nine test articles are listed, got ' || n);
  perform t_ok(not exists (select 1 from jsonb_array_elements(r) x where x->>'slug' in ('t-idx-draft', 't-idx-list', 't-idx-staff', 't-idx-off')),
    'a draft and an article whose feature is off, for the Team or for the access list are left out');
  select x into one from jsonb_array_elements(r) x where x->>'slug' = 't-idx-open';
  perform t_ok(one->>'title' = 'Index test payouts' and one->>'group' = 'For freelancers' and one->>'screen' = 'earnings', 'an article carries its title, its heading and its page: ' || one::text);
  perform t_ok(one->>'summary' like 'Connect a bank at 5%%', 'numbers in the summary are filled from settings: ' || (one->>'summary'));
  perform t_ok(position('zebracrossing' in r::text) = 0 and not (one ? 'body'), 'the body of an article is never in the list');
  perform t_ok((select x->>'group' from jsonb_array_elements(r) x where x->>'slug' = 't-idx-quick') = 'Start here', 'a quick start sits under Start here');
  perform t_ok((select x->>'group' from jsonb_array_elements(r) x where x->>'slug' = 't-idx-faq') = 'Questions and answers', 'questions sit under Questions and answers');
  perform t_ok((select x->>'group' from jsonb_array_elements(r) x where x->>'slug' = 't-idx-agency') = 'For agency owners', 'an agency owner guide sits under For agency owners');
  perform t_ok((select x->>'group' from jsonb_array_elements(r) x where x->>'slug' = 't-idx-switch-on') = 'For attorneys', 'an attorney guide sits under For attorneys');
  -- The order of the Help Center page: Start here first, Questions and answers last
  perform t_ok((select array_agg(x->>'slug' order by o) from jsonb_array_elements(r) with ordinality t(x, o) where x->>'slug' like 't-idx-%')
    = array['t-idx-quick', 't-idx-switch-on', 't-idx-open', 't-idx-agency', 't-idx-faq'], 'the list follows the order of the Help Center page');
  perform t_ok(not exists (select 1 from jsonb_array_elements(r) x where coalesce(x->>'group', '') = '' or coalesce(x->>'title', '') = ''), 'every item has a title and a heading');
  perform t_ok(dela_help_group_label('everyone', 'glossary') = 'For every member' and dela_help_group_label('agency_member', 'article') = 'For agency teams' and dela_help_group_label('nobody', 'article') = '', 'the headings by audience');

  -- A change shows at once: unpublished, renamed, feature turned off
  update help_articles set status = 'draft' where slug = 't-idx-open';
  update help_articles set title = 'Index test renamed' where slug = 't-idx-agency';
  update feature_switches set state = 'list' where key = 't_idx_everyone';
  r := dela_help_public_index();
  perform t_ok(not exists (select 1 from jsonb_array_elements(r) x where x->>'slug' in ('t-idx-open', 't-idx-switch-on')), 'an unpublished article and one whose feature left Everyone drop out at once');
  perform t_ok(exists (select 1 from jsonb_array_elements(r) x where x->>'title' = 'Index test renamed'), 'a renamed article shows its new title at once');

  -- While the Help Center is not on for everyone, nothing is listed
  update feature_switches set state = 'list' where key = 'help_center';
  perform t_ok(dela_help_public_index() = '[]'::jsonb, 'the list is empty while the Help Center is on only for the access list');
  update feature_switches set state = 'off' where key = 'help_center';
  perform t_ok(dela_help_public_index() = '[]'::jsonb, 'the list is empty while the Help Center is off');

  -- Only the server may call it
  perform t_ok(not has_function_privilege('anon', 'dela_help_public_index()', 'execute') and not has_function_privilege('authenticated', 'dela_help_public_index()', 'execute')
    and has_function_privilege('service_role', 'dela_help_public_index()', 'execute'), 'only the server role may run the function');
end $$;
rollback;
\echo help public index tests passed
