-- Step 152 (docs/briefs/step-152-attorney-profile-redesign.md), Stacey 2026-12-24: the page an attorney opens from
-- Talent ("View profile"), and the owner's "Preview as attorney" of that page, in a new design: one white top card, the
-- actions and working details in a right column on every tab, an Overview built for a hiring decision, promotion cards
-- with the code and end date, an article list with a reading screen, samples that open inside Dela AI, and one review
-- count. Browser code, plus one number in GET /freelancers/profile read only while this switch is on for the viewer.
-- Off keeps today's page byte for byte. The public profile page, the claim page and the Team's claim preview are not changed.
-- Additive: one switch, off.
insert into feature_switches (key, label, gate) values
  ('talent_profile_v2', 'Talent: the freelancer profile as an attorney sees it, new design (step 152)', 'Stacey 2026-12-24: UX/UI redesign; release only on her word, then the Lawfecta Team, the access list, everyone')
on conflict (key) do nothing;

-- How much the new Overview shows before its "All services" and "All articles" links. Numbers, so they are settings.
insert into settings (key, value, label, section, unit, status, source, note) values
  ('profile.overview_services', '3'::jsonb, 'Freelancer profile, new design: how many services the Overview shows before "All services"', 'Talent profile', 'services', 'C', 'Stacey 2026-12-24 (step 152 brief; suggested by Claude)', 'Between 1 and 6. The Services tab always shows every service.'),
  ('profile.overview_articles', '2'::jsonb, 'Freelancer profile, new design: how many articles the Overview shows before "All articles"', 'Talent profile', 'articles', 'C', 'Stacey 2026-12-24 (step 152 brief; suggested by Claude)', 'Between 1 and 4. The newest come first. The Articles tab always shows every article.')
on conflict (key) do nothing;
