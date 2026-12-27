-- Step 130 (docs/briefs/step-130-profile-header.md), Stacey 2026-12-14: on the freelancer and agency Profile page, a new
-- top header: "Edit profile", "Preview profile" and "Help", and one status banner that says whether attorneys can find
-- the member in Talent, how far they are, a checklist of the readiness steps and one button for the next step.
-- Browser code only; this switch lets the Lawfecta Team see the new header before members do. Off keeps the old header.
-- Additive: one switch, off.
insert into feature_switches (key, label, gate) values
  ('profile_header', 'Freelancer Profile: new header with the status banner and checklist (step 130)', 'Stacey 2026-12-14: release for admin testing, then everyone after her check')
on conflict (key) do nothing;
