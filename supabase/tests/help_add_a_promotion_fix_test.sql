-- Fix test (Stacey's step 112b check, 2026-12-14, step 15): the "Add a promotion" help article on the site still had the
-- website steps. Starts from the exact text the site had (version 2, md5 5f45a95557858104f3234afea8925732), checks that migration 0630
-- replaces it with the wave 65 text, keeps its history, states the limits in settings, and that step 129's held tab
-- text (0545) still applies on top. An article the Lawfecta Team edited is left alone. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
begin
  perform t_ok(not exists (select 1 from help_articles a where a.slug = 'add-a-promotion' and (a.body like '%Add a promotion on the Lawfecta website**%' or a.body like '%Manage my promotions%' or a.body like '%about once an hour%')),
    'after all migrations the article has no website steps');
end $$;

-- The article exactly as the site had it on 2026-12-14, never edited by the Team.
update help_articles set title = 'Add a promotion to your profile', summary = 'Post an offer for attorneys, such as a discount on a first project. It shows on your profile under Promotions until its end date.', body = '## What this guide covers
How to add a promotion on the Lawfecta website from your Profile page, where attorneys see it, and who can add one.

## What it is
A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You add it on the Lawfecta website. Dela AI shows your current promotions on your profile, in the **Promotions** tab, and on the Overview under "Current promotion".

The **Your promotions** card on your Profile page has the buttons that open the website''s promotion pages.

## Why you would use it
- An offer gives an attorney a reason to invite you now.
- Attorneys also find promotions on the Promotions page under Talent.
- A promotion ends by itself on its end date, so you never leave an old offer up.

## How to use it
1. Open **Profile**. Stay on the **Public profile** tab and scroll to the bottom of the page, past **Profile documents**, to the **Your promotions** card.
2. Click **Add a promotion on the Lawfecta website**. The website opens in a new tab.
3. Fill in the website''s form: the title, the text, a code if you have one, and the end date. Save it there.
4. Come back to Dela AI with "Back to Dela AI" at the top of the website, or by closing the tab.
5. Click **See my promotions on my profile** to open your profile on its **Promotions** tab. A new promotion shows there, usually within the hour.
6. To change or remove a promotion, click **Manage my promotions** in the same card.
7. Click **Preview as attorney** at the top of your profile to see the page as an attorney does.

## The goal
A current offer that attorneys see on your profile and on the Promotions page, ending on the date you chose.

## Use it to full capacity
- Make the title say the offer: "10% off your first discovery project" reads better than "Special offer".
- Give an end date. An offer with a date gets attention sooner, and the promotion leaves your profile on that day.
- Keep it to one or two promotions at a time. The Overview shows the first two.
- Say who it is for, such as new clients or a type of matter.

## Rules and common mistakes
- Adding promotions comes with the Pro membership or higher on the Lawfecta website. On Free or Plus, the card says which membership adds them and has an **Upgrade on the Lawfecta website** button.
- Do not include contact details: no phone numbers, email addresses or links. Attorneys reach you through Lawfecta.
- No client names or confidential client information.
- A promotion is an offer, not an agreement. The price and scope of a job are still agreed in the proposal and the agreement.
- Attorneys do not see the **Promotions** tab until you have a current promotion. You always see it while editing your profile, so you can add one.

## If something goes wrong
- **The new promotion is not on your profile:** Dela AI reads the website about once an hour. Check again later, and check that the end date has not passed.
- **The card shows an upgrade note:** your membership on the Lawfecta website does not include promotions.

## Related
- [Your profile and how attorneys see it](help:your-live-profile)
- [Services and prices](help:services-and-prices)
', updated_by = null
where slug = 'add-a-promotion';

do $$
declare n integer; v integer; a record; days text; most text;
begin
  perform t_ok((select md5(body) from help_articles where slug = 'add-a-promotion') = '5f45a95557858104f3234afea8925732', 'the test starts from the text the site had');
  select version into v from help_articles where slug = 'add-a-promotion';
  n := dela_help_fix_add_a_promotion();
  perform t_ok(n = 1, 'the website steps are replaced');
  select * into a from help_articles where slug = 'add-a-promotion';
  perform t_ok(not ((a.body like '%Add a promotion on the Lawfecta website**%' or a.body like '%Manage my promotions%' or a.body like '%about once an hour%')), 'no website steps left');
  perform t_ok(a.body like '%click **Promotions** in **Profile sections**%', 'the article has the Dela AI steps members see');
  perform t_ok(a.version = v + 1, 'a new version is recorded');
  perform t_ok(exists (select 1 from help_article_versions h where h.slug = a.slug and h.version = a.version and h.action = 'saved'
    and h.snapshot->>'body' = a.body), 'the version history holds the new text');
  select value #>> '{}' into days from settings where key = 'promotions.max_days';
  select value #>> '{}' into most from settings where key = 'promotions.max_current';
  perform t_ok(a.body like '%up to ' || days || ' days from today%', 'the end date limit is the one in settings');
  perform t_ok(a.body like '%up to ' || most || ' current promotions%', 'the current promotions limit is the one in settings');
  perform t_ok(a.title = 'Add a promotion to your profile' and a.summary = 'Add, change and remove offers for attorneys in Dela AI, such as a discount on a first project. They show on your profile under Promotions until their end date.' and md5(a.body) = 'e95da6b3337e3b2813ed522cbccee4ad',
    'the text is the wave 65 text that 0545 looks for');
  perform t_ok(dela_help_fix_add_a_promotion() = 0, 'running it again changes nothing');
end $$;

-- Step 129's held tab text, replayed on top of the fix: the article must move to the tab steps.
\ir ../migrations/0545_help_profile_tabs.sql

do $$
declare a record;
begin
  select * into a from help_articles where slug = 'add-a-promotion';
  perform t_ok(a.body like '%click the **Promotions** tab%', '0545 still applies on top of the fix');
  perform t_ok(exists (select 1 from help_article_versions h where h.slug = a.slug and h.version = a.version and h.snapshot->>'body' = a.body),
    'the version history holds the tab text');
  perform t_ok(dela_help_fix_add_a_promotion() = 0, 'the fix leaves the tab text alone');
end $$;

do $$
declare team uuid;
begin
  insert into people (bd_member_id, display_name, email) values (99630, 'Team Tia', 'tia630@login.invalid') returning id into team;
  update help_articles set body = 'Team text: click **Add a promotion on the Lawfecta website**.', updated_by = team where slug = 'add-a-promotion';
  perform t_ok(dela_help_fix_add_a_promotion() = 0, 'an article the Team edited is left alone');
  perform t_ok((select body from help_articles where slug = 'add-a-promotion') like 'Team text:%', 'the Team text stays');
end $$;

rollback;
