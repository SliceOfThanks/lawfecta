-- Step 128 (Stacey 2026-12-14): the freelancer and agency Profile's "Services & skills" section in order: one main
-- category (the website listing's top category, changeable here), its specialties, then the tasks of each picked
-- specialty, as pill buttons; then practice areas, tech tools and task skills, each in its own box.
-- Browser code reads this switch; off keeps the older picker. The Lawfecta Team sees it first, then everyone.
insert into feature_switches (key, label, gate) values
  ('skills_layout', 'Freelancer Profile: Services & skills in order (main category, specialties, tasks) (step 128)', 'Stacey 2026-12-14: release for admin testing, then everyone after her check')
on conflict (key) do nothing;
