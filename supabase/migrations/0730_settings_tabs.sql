-- Step 143 (docs/briefs/step-143-ai-options.md), Stacey 2026-12-21: Settings in three tabs (General, Subscription,
-- AI options), with the own API key and the MCP connector for ChatGPT or Claude set up one question at a time.
-- Additive: one switch, off. With it off the Settings page is exactly as before.
insert into feature_switches (key, label, gate) values
  ('settings_tabs', 'Settings in three tabs, with AI options (own API key and the MCP connector) in plain words', 'Stacey checks it on the site, then opens it to everyone')
on conflict (key) do nothing;
