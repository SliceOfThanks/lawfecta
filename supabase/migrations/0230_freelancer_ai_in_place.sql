-- Step 107 (docs/briefs/step-107-freelancer-ai-in-place.md), Stacey 2026-12-04: freelancers have no Ask DELA page;
-- DELA's help sits where they work. Additive: two switches, one setting value, wording in five help articles.

-- "Ask DELA page for freelancers": off, so the menu entry is gone for a freelancer and for an agency that does not hire.
-- Turning it on brings the page back. "Writing help for freelancers": the proposal draft and the article draft.
insert into feature_switches (key, label, gate) values
  ('fl_ask_page', 'Ask DELA page for freelancers', 'Stacey removed the page on 2026-12-04; turn on only to bring it back'),
  ('fl_writing_help', 'Writing help for freelancers (proposal and article drafts)', 'Stacey 2026-12-04: build all the helpers')
on conflict (key) do nothing;

-- The old test address is gone (Stacey 2026-12-04). A database built from these migrations must not point at it.
-- On the site this changes nothing: site.url has been https://www.lawfecta.co since 2026-11-11.
update settings set value = '"https://www.lawfecta.co"'::jsonb, source = 'Stacey 2026-12-04', note = 'DELA runs on www.lawfecta.co.', updated_at = now()
where key = 'site.url' and position('lawfecta' in value #>> '{}') = 0 and position('.test' in value #>> '{}') = 0 and value #>> '{}' <> '';

-- The guides no longer send a freelancer to an Ask DELA page (the seed files carry the same wording for a new database;
-- an article the Team already changed keeps its own words wherever the old sentence is gone).
do $help107$
declare r record;
begin
  if to_regclass('public.help_articles') is null then return; end if;
  for r in select * from (values
    ('faq-freelancer', '- Ask DELA "How do I ..." for anything not listed here; it answers from these guides.', '- For anything not listed here, type your question under "Ask DELA how something works" at the top of the Help Center; it answers from these guides.'),
    ('journey-freelancer', '- Use Ask DELA to plan and check your work.', '- Let DELA draft where you write: your profile, a proposal and a community article.'),
    ('what-is-dela', 'Freelancers see Home, Work, Ask DELA and Earnings first.', 'Freelancers see Home, Work and Earnings first.'),
    ('ask-dela', 'Freelancers use it to plan work, draft checklists and tidy a process.', 'Freelancers have no Ask DELA page: DELA helps them on the Profile, on a proposal, under "Your articles" and at the top of the Help Center. An agency that hires has the page.'),
    ('write-a-proposal', '2. Fill in every part. Use **✦ Let DELA help with qualifications** to draft that part.', '2. Click **✦ Draft my proposal with DELA** for a first draft of every part except the price and the days, or fill in each part yourself. **✦ Let DELA help with qualifications** drafts that one part.')
  ) as t(slug, was, now_text) loop
    update help_articles set body = replace(body, r.was, r.now_text), version = version + 1
    where slug = r.slug and position(r.was in body) > 0;
    if found then
      insert into help_article_versions (slug, version, snapshot, action)
      select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = r.slug on conflict do nothing;
    end if;
  end loop;
end $help107$;
