-- Step 150b fix 1 (Stacey 2026-12-25: "shows a my account link / header bar needs to be removed"): a product's page
-- shown inside Dela AI is the website's whole page, so the website's own header bar ("My Account") and footer showed
-- inside Dela AI, under Dela AI's own menu. The page inside Dela AI now shows the product only. Which parts of the
-- website's page are left out is this setting, so it can follow the website's design without a release.
-- Additive: one setting. Nothing is removed or renamed.
insert into settings (key, value, label, section, unit, status, source, note) values
  ('community.products_frame_hide', '".header, .mobile-main-menu, .footer, .footer-clear-element"'::jsonb,
    'Parts of the website''s page left out when a course or product opens inside Dela AI', 'Community', '', 'C', 'Stacey 2026-12-25 (step 150b fix 1)',
    'A list of CSS selectors, with commas between them. These parts of the website''s product page (its header bar with "My Account", its menu and its footer) are not shown inside Dela AI. Empty shows the whole page. "Open on the Lawfecta website" always shows the whole page.')
on conflict (key) do nothing;
