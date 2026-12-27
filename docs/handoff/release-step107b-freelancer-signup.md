# Release hand-off: a smoother sign-up for new freelancers, version step 107b

Written 2026-12-12. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: a smoother sign-up for new freelancers (step 107b)
- Version: step 107b (code 2428a68 on 2026-12-10, the tools fix on 2026-12-12, the website script DELA-No-Website-Dashboard 1.2.0 on 2026-12-12)
- Where: Live (www.lawfecta.co)
- For: freelancers
- Switch: none. It is on for every freelancer.
- In short: the welcome email link opens Dela AI instead of the website's account page. "Draft my profile" always fills "Experience", and tools always go in "Tools you use". "Preview profile" opens as attorneys see it, the LinkedIn check reads "LinkedIn check in progress" while the Team checks it, and "Not taking new work right now" shows only when the member chose it.
- Page: https://www.lawfecta.co/dela?tab=start (Get started) and https://www.lawfecta.co/dela?tab=profile (Profile)

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

No help article text changed in this release (checked with git diff of docs/help/articles and docs/images/help). The two articles that describe these screens already match how they now work:
- "Get started in five short screens" (freelancer articles, docs/help/articles/freelancer/get-started-freelancer.md): "Your tools go in Tools you use, not in your experience. Dela AI moves a line that only lists tools to Tools you use for you." This is still true; Dela AI now also moves a tools sentence at the end of a line.
- "Your profile and how attorneys see it" (freelancer articles, docs/help/articles/freelancer/your-live-profile.md), step 3: "Click Preview profile to see it exactly as attorneys do." The button now does exactly that in one click.

## 3. Articles to create
None

## 4. Articles to revise
None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version.
- [x] Every button and box name matches the screen.
- [x] Every number comes from settings and matches config/decisions.json.
- [x] Every category and section name matches this project.
- [x] Every screenshot shows the released version.
