-- Fix test (step 140 fix 1, 2026-12-18): the article "The LinkedIn check" on the site was at version 2, so the seed
-- update of 0702 skipped it. Starts from the exact text the site had (md5 5d17cb18d5897134bdf8ea19fca77504), checks that
-- migration 0703 writes the text that points to "Connect LinkedIn" and keeps the history, and that an article the
-- Lawfecta Team edited is left alone. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

-- The article exactly as the site had it on 2026-12-18
update help_articles set body = '## What this guide covers
How to ask for the check, how long it takes, and what happens after.

## What it is
The Lawfecta Team compares your name with your LinkedIn profile and looks for LinkedIn''s verified badge. It is part of being match-ready.

## Why you would use it
Attorneys hire people they can trust. The check shows you are who you say you are, without sharing ID documents.

## How to use it
1. Open **Profile**, then the tab **Matching & verification**.
2. In the card **LinkedIn check**, type your address in **LinkedIn profile address**.
3. Click **Ask for the check**. If you already had a check, the button is **Send for a new check**.
4. Wait for the notice. The check usually takes up to {num:verify.target_business_days} business days.

## The goal
The card shows the check as passed, and you count as verified.

## Use it to full capacity
- Turn on LinkedIn''s own verification first; it makes the Team''s check quick.
- Where it is offered, you can send proposals while the check runs (see [Send proposals while your check runs](help:proposals-while-checking)).

## Rules and common mistakes
- On the last screen of **Get started** the address is marked **Required to finish**. No LinkedIn yet? Click **Finish without the check for now**; attorneys can hire you once the check has passed.
- The name on LinkedIn must match your name on Lawfecta.
- Paste the full address, for example linkedin.com/in/your-name.

## If something goes wrong
- **"Nothing new was sent":** that address is already checked or already with the Team.

## Related
- [Become match-ready](help:become-match-ready)
- [Get started in five short screens](help:get-started-freelancer)
', version = 2 where slug = 'linkedin-check';
do $$
declare n integer; v integer;
begin
  perform t_ok((select md5(body) from help_articles where slug = 'linkedin-check') = '5d17cb18d5897134bdf8ea19fca77504', 'the starting text is the site''s text');
  n := dela_help_fix_linkedin_check();
  perform t_ok(n = 1, 'the fix changes the article that has the site''s text');
  perform t_ok((select body from help_articles where slug = 'linkedin-check') like '%[Pass the LinkedIn check with Connect LinkedIn](help:connect-linkedin)%', 'the article points to Connect LinkedIn');
  select version into v from help_articles where slug = 'linkedin-check';
  perform t_ok(v = 3 and exists (select 1 from help_article_versions where slug = 'linkedin-check' and version = 3 and action = 'saved'), 'the new text is version 3 with a line in the history');
  perform t_ok(dela_help_fix_linkedin_check() = 0, 'a second run changes nothing');
  -- An article the Lawfecta Team edited is left alone
  update help_articles set body = body || 'A line the Team added.' where slug = 'linkedin-check';
  update help_articles set body = replace(body, 'Connect LinkedIn', 'the sign-in') where slug = 'linkedin-check';
  perform t_ok(dela_help_fix_linkedin_check() = 0, 'an edited article is left alone');
end $$;

rollback;
\echo passed supabase/tests/help_linkedin_check_fix_test.sql
