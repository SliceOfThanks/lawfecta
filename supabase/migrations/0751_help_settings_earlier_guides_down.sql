-- Step 143 opened to everyone (Stacey 2026-12-23): the three guides to the earlier Settings page describe a layout
-- no member sees any more. They go back to draft, which hides them from members and keeps their text and history,
-- so the Team can publish one again in the admin Help tab. Their replacements were seeded by 0731 (wave 86), and
-- 0750 (wave 93) moved every link to them. Runs once more without harm: a guide already in draft is left alone.
update help_articles set status = 'draft', version = version + 1, updated_at = now()
where slug in ('own-ai-key', 'dela-in-chatgpt-claude', 'settings-and-account') and status = 'published';
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'unpublished' from help_articles a
where a.slug in ('own-ai-key', 'dela-in-chatgpt-claude', 'settings-and-account') and a.status = 'draft'
and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version and v.action = 'unpublished')
on conflict do nothing;
