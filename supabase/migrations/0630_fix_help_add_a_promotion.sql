-- Fix (Stacey's step 112b check, 2026-12-14, step 15 failed): the Help Center article "Add a promotion to your profile"
-- still told members to add promotions on the Lawfecta website. On the site the article got a second version the moment
-- it was created (the site ran an earlier text of migration 0291), so the later updates (0396, 0525), which only
-- replace an article that still has its first text, left it alone.
-- This writes the wave 65 text of 0525 (the "Profile sections" steps members see while profile_tabs is not on for them)
-- wherever the article still has the website steps and the Lawfecta Team has not edited it. Step 129's held tab text
-- (0545, wave 70) recognises the wave 65 text, so it still applies when profile_tabs opens. It stops with an error
-- rather than skip silently if the website steps are still there afterwards.
create or replace function dela_help_fix_add_a_promotion() returns integer language plpgsql security definer set search_path = public as $fn$
declare n integer;
begin
  update help_articles a set title = 'Add a promotion to your profile', summary = 'Add, change and remove offers for attorneys in Dela AI, such as a discount on a first project. They show on your profile under Promotions until their end date.', body = '## What this guide covers
How to add, change and remove a promotion in Dela AI, where attorneys see it, and who can add one.

## What it is
A promotion is an offer you post for attorneys, with a title, a short text, an optional code and an end date. You write it in Dela AI, in the **Your promotions** card on your Profile page, and Dela AI puts it on the Lawfecta website for you. Your current promotions show on your profile in the **Promotions** tab, on the Overview under "Current promotion", and on the Promotions page under Talent.

## Why you would use it
- An offer gives an attorney a reason to invite you now.
- Attorneys also find promotions on the Promotions page under Talent.
- A promotion ends by itself on its end date, so you never leave an old offer up.

## How to use it
1. Open **Profile**. On the **Public profile** tab, click **Promotions** in **Profile sections** on the left. The page moves down to the **Your promotions** card, at the bottom of the page.
2. Click **Add a promotion**. A form opens at the side of the page.
3. Fill in **Title**, **What attorneys get**, **Code (optional)** and **End date**.
4. Click **Save promotion**. It shows at once in the card under "My promotions" and on your profile under **Promotions**.
5. To change a promotion, click **Edit** next to it, make the change and click **Save changes**.
6. To take a promotion down, click **Remove** next to it, then **Yes, remove**.
7. Click **See my promotions on my profile** to open your profile on its **Promotions** tab. You can also add, edit and remove promotions there. Click **Preview as attorney** at the top to see the page as an attorney does.

## The goal
A current offer that attorneys see on your profile and on the Promotions page, ending on the date you chose.

## Use it to full capacity
- Make the title say the offer: "10% off your first discovery project" reads better than "Special offer".
- Pick an end date that gives attorneys a reason to act soon. The promotion leaves your profile after that day.
- Keep it to one or two promotions at a time. The Overview shows the first two.
- Say who it is for, such as new clients or a type of matter.

## Rules and common mistakes
- Adding promotions comes with the Pro membership or higher on the Lawfecta website. On Free or Plus, the card says which membership adds them and has an **Upgrade on the Lawfecta website** button.
- Every promotion needs an end date, up to 365 days from today. You can have up to 5 current promotions at a time.
- The code uses letters, numbers and dashes only. Dela AI writes it in capitals.
- Do not include contact details: no phone numbers, email addresses or links. Dela AI takes them out when you save. Attorneys reach you through Lawfecta.
- No client names or confidential client information, and never sensitive data.
- A promotion is an offer, not an agreement. The price and scope of a job are still agreed in the proposal and the agreement.
- Attorneys do not see the **Promotions** tab until you have a current promotion. You always see it while editing your profile, so you can add one.

## If something goes wrong
- **"The Lawfecta website did not answer, so nothing was saved":** try again in a few minutes. Nothing was posted, and clicking again never makes a second copy.
- **"You already have the most current promotions allowed":** remove one, or wait for one to end.
- **The card shows an upgrade note:** your membership on the Lawfecta website does not include promotions.
- **A promotion is missing from your list:** the Lawfecta Team may have taken it down. Ask the Lawfecta Team in Help.

## Related
- [Your profile and how attorneys see it](help:your-live-profile)
- [Services and prices](help:services-and-prices)
', version = a.version + 1, last_checked = current_date, updated_at = now()
  where a.slug = 'add-a-promotion' and a.updated_by is null
    and (a.body like '%Add a promotion on the Lawfecta website**%' or a.body like '%Manage my promotions%' or a.body like '%about once an hour%');
  get diagnostics n = row_count;
  if n > 0 then
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'add-a-promotion'
    on conflict do nothing;
    if not exists (select 1 from help_articles a join help_article_versions v on v.slug = a.slug and v.version = a.version
                   where a.slug = 'add-a-promotion' and v.snapshot->>'body' = a.body) then
      raise exception 'help article add-a-promotion: the version history does not hold the new text';
    end if;
  end if;
  if exists (select 1 from help_articles a where a.slug = 'add-a-promotion' and a.updated_by is null and (a.body like '%Add a promotion on the Lawfecta website**%' or a.body like '%Manage my promotions%' or a.body like '%about once an hour%')) then
    raise exception 'help article add-a-promotion still has the website steps';
  end if;
  return n;
end $fn$;
revoke all on function dela_help_fix_add_a_promotion() from public, anon, authenticated;

select dela_help_fix_add_a_promotion();
