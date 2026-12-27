-- Fix (step 140 fix 1, 2026-12-18): migration 0702 did not change the Help Center article "The LinkedIn check" on the
-- site. A seed update only replaces an article that still has its first text, and on the site this article is at
-- version 2 (its text was brought in line on 2026-12-04), so 0702 left it alone and said nothing.
-- This writes the wave 79 text (the pointer to "Connect LinkedIn") wherever the article has exactly the text the site
-- had (md5 5d17cb18d5897134bdf8ea19fca77504). An article the Lawfecta Team edited has another text and is left alone.
create or replace function dela_help_fix_linkedin_check() returns integer language plpgsql security definer set search_path = public as $fn$
declare n integer;
begin
  update help_articles a set body = '## What this guide covers
How to ask for the check, how long it takes, and what happens after.

## What it is
The Lawfecta Team compares your name with your LinkedIn profile and looks for LinkedIn''s verified badge. It is part of being match-ready.

There is also a faster way in the same card: **Connect LinkedIn**. You sign in to LinkedIn and the check passes at once when the names match (see [Pass the LinkedIn check with Connect LinkedIn](help:connect-linkedin)). This guide covers the check the Lawfecta Team does by hand.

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
- Want it done the same day? Use **Connect LinkedIn** in the same card (see [Pass the LinkedIn check with Connect LinkedIn](help:connect-linkedin)).
- Turn on LinkedIn''s own verification first; it makes the Team''s check quick.
- Where it is offered, you can send proposals while the check runs (see [Send proposals while your check runs](help:proposals-while-checking)).

## Rules and common mistakes
- On the last screen of **Get started** the address is marked **Required to finish**. No LinkedIn yet? Click **Finish without the check for now**; attorneys can hire you once the check has passed.
- The name on LinkedIn must match your name on Lawfecta.
- Paste the full address, for example linkedin.com/in/your-name.

## If something goes wrong
- **"Nothing new was sent":** that address is already checked or already with the Team.

## Related
- [Pass the LinkedIn check with Connect LinkedIn](help:connect-linkedin)
- [Become match-ready](help:become-match-ready)
- [Get started in five short screens](help:get-started-freelancer)
', version = a.version + 1, last_checked = current_date, updated_at = now()
  where a.slug = 'linkedin-check' and md5(a.body) = '5d17cb18d5897134bdf8ea19fca77504';
  get diagnostics n = row_count;
  insert into help_article_versions (slug, version, snapshot, action)
  select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a
  where n > 0 and a.slug = 'linkedin-check'
    and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;
  return n;
end $fn$;
revoke all on function dela_help_fix_linkedin_check() from public, anon, authenticated;
select dela_help_fix_linkedin_check();
