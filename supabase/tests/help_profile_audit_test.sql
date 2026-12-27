-- Step 149 tests (docs/briefs/step-149-profile-audit.md): the Help Center guide "Get a profile audit from Dela AI"
-- that migration 0821 adds for freelancers. It is tied to the switch profile_audit: a freelancer sees it only while
-- the switch is on for them, an attorney never does, every Dela AI action count in it is read from settings, it is
-- true with the switch profile_audit_score off (it promises no number), and 0821 is safe to run twice and never
-- overwrites a guide the Lawfecta Team has changed. Everything is rolled back. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

-- 1. What 0821 wrote, and 0832 revised (fix 1: the guide is at version 2, see help_profile_audit_fix1_test.sql)
select t_ok((select count(*) from help_articles where slug = 'profile-audit' and audience = 'freelancer'
    and switch_key = 'profile_audit' and status = 'published' and kind = 'article' and screen = 'profile' and version = 2
    and plans = '{}'::text[] and title = 'Get a profile audit from Dela AI') = 1,
  'the guide is on the site for freelancers on every plan, published, tied to the switch profile_audit, at version 2');
select t_ok((select count(*) from help_article_versions where slug = 'profile-audit' and action = 'created' and version = 1) = 1
  and (select count(*) from help_article_versions where slug = 'profile-audit') = 2,
  'the guide has two lines in its history: the text it was created with and the text of fix 1');
select t_ok(exists (select 1 from feature_switches where key = 'profile_audit'), 'the switch the guide waits on exists (migration 0820)');

-- 2. The words that must be right
select t_ok((select body like '%**✦ Profile audit** is a button at the top right of your Profile page, beside **Preview profile**%'
    and body like '%**Run profile audit**%' and body like '%**Section by section**%' and body like '%**Rerun audit**%'
    and body like '%- **Strong**:%' and body like '%- **Useful**:%' and body like '%- **Vague**:%' and body like '%- **Missing**:%'
    and body like '%- **Headline**:%' and body like '%- **Summary**:%' and body like '%- **Experience**:%'
    and body like '%- **Services & skills**:%' and body like '%- **Education**:%' and body like '%- **Whole profile**:%'
  from help_articles where slug = 'profile-audit'),
  'the guide names the button and where it is, the six parts and the four levels');
select t_ok((select body like '%Suggestion applied to your draft. Not published yet. Save when ready.%'
    and body like '%Click **Undo** in the note%'
    and body like '%Nothing is saved until you click **Save changes**%'
    and body like '%Your profile is saved only now.%'
    and body like '%Nothing has changed since your last audit.%'
    and body like '%Your profile changed since this audit. Rerun the audit to update it.%'
  from help_articles where slug = 'profile-audit'),
  'the guide says a used suggestion is only in the draft, how to undo it, that only "Save changes" saves, and when "Rerun audit" is on');
select t_ok((select body like '%It never invents a qualification, license, employer, school, date, number, tool skill, client or result%'
    and body like '%Check every word before you save.%'
    and body like '%The audit does not look at your photo, prices, availability, meeting hours, LinkedIn check, documents or reviews.%'
    and body like '%Dela AI never changes your categories and never suggests or touches a price.%'
    and body like '%Do not type sensitive data in an answer: Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords.%'
  from help_articles where slug = 'profile-audit'),
  'the guide says Dela AI never invents a fact, tells the member to check every word, lists what the audit leaves out, and gives the sensitive data rule');
select t_ok((select body like '%Attorneys never see your audit, its levels or the help Dela AI gave you.%'
    and body like '%Only you, and the Lawfecta Team when they help you with your account.%'
  from help_articles where slug = 'profile-audit'),
  'the guide says who sees the audit');

-- 3. True with the score switch off: the score is "being introduced", and no number, points or band is promised
select t_ok((select body like '%### Your profile quality score is being introduced%'
    and body like '%You may not see one yet.%'
    and body like '%Only you and the Lawfecta Team can see it. Attorneys never see it, and it does not change who can find you in Talent%'
    and body not like '%of 100%' and body not like '%Getting started%' and body not like '%Taking shape%'
    and body not like '%Profile audit: %' and body not like '%Last audit: %' and body not like '%points%'
  from help_articles where slug = 'profile-audit'),
  'the score has its own heading that is true while profile_audit_score is off, and the guide shows no score, points or band');

-- 4. The cost of each action and the plan allowance are never typed in by hand
select t_ok((select body like '%Dela AI actions used by one audit: {num:ai.credits.profile_audit}.%'
    and body like '%each **Try again**: {num:ai.credits.profile_audit_rewrite}.%'
    and body like '%up to {num:profile_audit.questions_max} questions%'
  from help_articles where slug = 'profile-audit'),
  'the cost of an audit, the cost of a rewrite and the number of questions are read from settings');
select t_ok((select body !~ '[0-9]+ (Dela AI actions?|actions?|questions)( |\.|,)' and body !~ '[0-9]+ ?(/|a|per|each) ?month'
    and body !~* 'uses [0-9]' from help_articles where slug = 'profile-audit'),
  'no cost, allowance or limit is typed as a number');

-- 5. Who sees it: freelancers, and only while the switch is on
do $$
declare att uuid; fl uuid; r jsonb; keys text[] := array['ai.credits.profile_audit', 'ai.credits.profile_audit_rewrite', 'profile_audit.questions_max']; k text;
begin
  insert into people (bd_member_id, display_name, email) values (99149801, 'Ana Attorney', 'ana149h@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99149802, 'Finn Freelancer', 'finn149h@login.invalid') returning id into fl;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  update feature_switches set state = 'everyone' where key in ('help_center', 'profiles', 'profile_menu', 'linkedin_import');

  update feature_switches set state = 'off' where key in ('profile_audit', 'profile_audit_score');
  perform t_ok(dela_help_get(fl, 'freelancer', 'profile-audit')->>'reason' = 'not_found', 'switch off: a freelancer cannot open the guide');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' = 'profile-audit'),
    'switch off: the guide is not in the Help Center list');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', 'profile audit')->'articles') x where x->>'slug' = 'profile-audit'),
    'switch off: a search does not find it');
  perform t_ok(dela_help_for_screen(fl, 'freelancer', 'profile')->'screens'->>'profile' <> 'profile-audit', 'switch off: the Profile page''s guide is not this one');

  -- On for the audit, with the score still off: this is the state at release
  update feature_switches set state = 'everyone' where key = 'profile_audit';
  r := dela_help_get(fl, 'freelancer', 'profile-audit');
  perform t_ok((r->>'ok')::boolean and r->'article'->>'title' = 'Get a profile audit from Dela AI', 'switch on, score off: a freelancer on the Free plan opens the guide: ' || left(r::text, 200));
  perform t_ok(r->'article'->>'body' not like '%{num:%' and r->'article'->>'body' not like '%(see Settings)%',
    'every number in the guide is filled from a setting that exists');
  foreach k in array keys loop
    perform t_ok(dela_setting_text(k, '') ~ '^[0-9]+$', 'the setting ' || k || ' exists and is a number (migration 0820)');
  end loop;
  perform t_ok(r->'article'->>'body' like '%Dela AI actions used by one audit: ' || dela_setting_text('ai.credits.profile_audit', '') || '.%'
    and r->'article'->>'body' like '%each **Try again**: ' || dela_setting_text('ai.credits.profile_audit_rewrite', '') || '.%'
    and r->'article'->>'body' like '%up to ' || dela_setting_text('profile_audit.questions_max', '') || ' questions%',
    'the guide shows the numbers the settings hold');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' = 'profile-audit'),
    'switch on: the guide is in the freelancer''s Help Center list');
  -- The sides never mix
  perform t_ok(dela_help_get(att, 'attorney', 'profile-audit')->>'reason' = 'other_side', 'an attorney is told the guide is for the other side');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(att, 'attorney', '')->'articles') x where x->>'slug' = 'profile-audit'),
    'switch on: the guide is not in an attorney''s Help Center list');
  -- Its links open, and it never takes the place of the Profile page's own guide
  perform t_ok((select count(*) from jsonb_array_elements(r->'article'->'related') x where x->>'slug' in ('profile-menu', 'import-from-linkedin')) = 2,
    'switch on: the guide offers the Profile guide and the LinkedIn import guide under Related');
  perform t_ok(dela_help_for_screen(fl, 'freelancer', 'profile')->'screens'->>'profile' <> 'profile-audit',
    'switch on: the Profile page still opens its own guide first');
end $$;

-- 6. Running 0821 again changes nothing, and it never overwrites a guide the Lawfecta Team changed
create temp table t_149h_before on commit drop as
  select slug, version, md5(title || summary || body) as text_md5, (select count(*) from help_article_versions v where v.slug = a.slug) as lines
  from help_articles a where slug = 'profile-audit';
\i supabase/migrations/0821_help_profile_audit.sql
select t_ok((select count(*) from help_articles a join t_149h_before b on b.slug = a.slug
    where a.version = b.version and md5(a.title || a.summary || a.body) = b.text_md5
      and (select count(*) from help_article_versions v where v.slug = a.slug) = b.lines) = 1,
  '0821 run a second time leaves the guide, its version and its history as they were');
update help_articles set body = body || E'\nA line the Lawfecta Team added.', version = version + 1 where slug = 'profile-audit';
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'profile-audit';
\i supabase/migrations/0821_help_profile_audit.sql
select t_ok((select body from help_articles where slug = 'profile-audit') like '%A line the Lawfecta Team added.'
  and (select count(*) from help_article_versions where slug = 'profile-audit') = 3,
  'a guide the Lawfecta Team changed keeps the Team''s text');

rollback;
