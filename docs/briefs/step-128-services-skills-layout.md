# Feature brief: the freelancer "Services & skills" section in order (main category, specialties, tasks)

Step: 128   Spec references: step 70 (website categories), step 103 talent categories (profile.categories_max), step 115 (one profile, the directory listing), step 129 (Profile page tabs, the Services tab)
Status: questions answered (Claude, acceleration mode, 2026-12-14); built behind the switch skills_layout

## Who
Freelancers and agency owners, on every freelancer plan (fl_free, fl_plus, fl_pro, fl_business), on their own Profile page. Agency members who have a freelancer profile see the same section. Attorneys are not affected: the attorney Profile page and its "Your practice" section stay as they are.

## What
Stacey 2026-12-14: "The services and skills section for freelancers and agencies is disorganized and not good UX and UI. It's a bit overwhelming. I don't know how they select their top-level category. When they sign up, they'll select their top-level category, but they should be able on this screen to adjust their top-level category. When they select their top-level category, it should show the sub-level categories, and then, based on what they select there, it should show the sub-sub-level categories. Pill buttons are fine, but it needs to be much more organized and structured. Add a service also should not be on this page because it's getting its own tab."

A freelancer wants to say clearly what they do, in the website's own categories, without facing one long wall of pills. Done looks like: the section reads top to bottom in steps. On the Profile page (www.lawfecta.co/dela?tab=profile), tab "Public profile", left menu "Profile sections", item "Services & skills" (badge "Required for matching"; the line reads "Skills & tools" when the step 129 Profile tabs are on):

- A line: "Attorneys find you by what you pick here. Start with your main category, then its specialties, then the tasks in each. Then add the practice areas, tools and skills you work with."
- Heading "What you do":
  - "1. Your main category": one pill per website top category; one can be chosen; the chosen one is filled and starts with "✓ ". With none chosen: "Pick your main category to see its specialties."
  - "2. Specialties in <main category>" with "<n> picked": the specialties of the main category as pills; one with tasks shows " ›" until picked. A search box "Find a specialty or task" (inside the main category only). Over 20 specialties: a box "Show specialties that have..." narrows the pills.
  - "3. Tasks" with "<n> picked": a group for each picked specialty that has tasks, headed with its name and "<x> of <y> picked". With none: "Pick a specialty above to see its tasks here."
  - "Your picks" with "<n> of <limit>": every pick as a chip with "×".
- Heading "What you work with": "Practice areas" (with "Find a practice area"), "Tech tools you use" (groups that open, "Other tools, separated by commas", "I do not use specific legal tech tools"), and "Task skills (optional)" ("Anything your picks above do not cover. Separate them with commas.").
- The usual Save button at the bottom of the form: "Save and update my directory listing" (or "Save" when the listing is updated from the other workspace).

The services list ("Add a service") leaves this section: services are added on the Profile page's "Services" tab (step 129, another chat).

## Where
- DELA screen: Profile (www.lawfecta.co/dela?tab=profile), freelancer side, "Public profile" tab, the "Services & skills" section.
- The directory listing on www.lawfecta.co: the main category becomes the listing's top category, and picks under it are listed first.
- Help Center: new article "Choose your main category, specialties and tasks" (help wave 56).
- Admin area: the switch skills_layout under Switches.

## When
Any time a freelancer opens their Profile. No deadlines or reminders. The main category is set at sign-up and can be changed here at any time. Changes take effect on Save.

Release: the switch skills_layout is turned on for the Lawfecta Team first (admins and staff), so Stacey checks it with the owner account; then for everyone after her check. With the switch off, members keep the older picker.

## Why
For the member: one clear path (category, then specialty, then task) instead of a long mixed list. They see where they are, how many picks they have used, and they can fix their main category themselves. For Lawfecta: freelancers listed in the right top category and with precise tasks are found in Talent and matched to the right gigs, which means more invitations, more engagements and more reasons to keep a paid plan.

## How it could go wrong
- A member clicks another main category by mistake and loses their picks. Answer: when there are picks under the old category, the page asks first ("Switch your main category to <new>? Your <n> picks under <old> will be removed. Nothing changes on your listing until you save.") with "Switch to <new>" and "Keep <old>". It is an on-page question, not a browser pop-up. Nothing is saved until Save; reloading the page without saving brings back the saved picks.
- A member clicks the main category that is already chosen: nothing happens.
- Older picks outside the main category (made before this step, across several categories): they are kept, shown in "Your picks" with their full path, and a note explains that the listing shows only the main category, so the member can remove them or switch.
- No main category saved yet: the page takes it from the first pick; with no pick, from the website listing's top category; otherwise none is chosen and the page asks the member to pick one.
- A task picked by search without its specialty: the specialty shows as picked and its task group appears. Removing the specialty removes its tasks too, and the page says "Removed <specialty> and its <n> tasks."
- The limit: specialties and tasks together count toward profile.categories_max. Past it, the page says "You can pick up to <limit> specialties and tasks. Remove one first." and adds nothing.
- Very long lists (some categories have over 40 specialties): the filter box "Show specialties that have..." appears when there are more than 20.
- Search finding things in other categories would undo the structure: the search looks only inside the main category.
- A website category renamed or removed: picks are matched by key, so a rename shows the new name; a pick whose category no longer exists is not shown in the section.
- Two tabs open, saving in both: the last save wins, as for the rest of the profile.
- The attorney Profile page must not change.
- Screen readers and keyboard: the main category pills are a radio group, each pill is a button with its pressed state, the check mark and the " ›" arrow are hidden from screen readers, and each box is a labelled group.
- Help pictures (tools/help_shots.mjs) need taking again from the test site once the switch is on.

## Help article
New: "Choose your main category, specialties and tasks" (docs/help/articles/freelancer/choose-your-categories.md), audience freelancer, all plans, switch skills_layout, help wave 56 (supabase/migrations/0481_help_services_skills.sql). It shows only while the switch is on for the reader.
No existing article is revised: an article has one switch, so text that depends on skills_layout cannot go into an article tied to another switch. "Services and prices that win work" and "Your profile form and your public page always match" stay as they are; neither describes the old picker.

## Settings and switches it uses
- Switch skills_layout ("Freelancer Profile: Services & skills in order (main category, specialties, tasks) (step 128)", migration 0480_services_skills_layout.sql): Lawfecta Team first, then everyone after Stacey's check.
- profile.categories_max: the most specialties and tasks one freelancer can pick (25 today), read from settings.
- profile.practice_areas_max and software_max: unchanged limits for practice areas and tools.
- No price, fee or plan limit changes.

## Questions to make it better
1. One main category, or several?
   Answer (Claude, acceleration mode): one. The website listing has one top category, so the main category is that one. The pills work like radio buttons.
2. What happens to picks under the old category when the member switches?
   Answer (Claude, acceleration mode): they are removed, after an on-page question that says how many picks will go, with "Switch to <new>" and "Keep <old>". Nothing changes on the listing until Save. With no picks under the old category, the switch happens at once.
3. What about older picks outside the main category (made before this step)?
   Answer (Claude, acceleration mode): kept, shown in "Your picks" with their full path, with a note that the listing shows only the main category, so the member can remove them or switch.
4. What is the main category for someone who has never chosen one?
   Answer (Claude, acceleration mode): taken from the first pick; with no pick, from the website listing's top category; otherwise empty, and the page says "Pick your main category to see its specialties."
5. Can a member pick a task without picking its specialty?
   Answer (Claude, acceleration mode): a task picked by search marks its specialty as picked and shows its task group. Removing the specialty removes its tasks, with a message naming how many.
6. How do we keep long lists usable?
   Answer (Claude, acceleration mode): when a main category has more than 20 specialties, a filter box "Show specialties that have..." narrows the pills; the search box finds specialties and tasks by name inside the main category.
7. Do practice areas, tools and task skills stay?
   Answer (Claude, acceleration mode): yes, under the heading "What you work with", each in its own box with its count, after the categories.
8. Where do services go?
   Answer (Claude, acceleration mode): to the Profile page's own "Services" tab, built in step 129 (another chat). This section no longer shows "Add a service" when that tab is on.
9. Who sees it first?
   Answer (Claude, acceleration mode): the Lawfecta Team (switch skills_layout on for admins and staff), so Stacey checks it with the owner account; then everyone after her check. Stacey at release (2026-12-15): "Yes just for the test accounts", so the switch went to "list", the access list, which holds only the Lawfecta Team's test accounts.

## Success looks like
One ChatGPT check (docs/tests/step-128-services-skills-chatgpt-prompt.md; for the release with step 130 it is replaced by docs/tests/step-128-130-profile-chatgpt-prompt.md), the owner account in its Freelancer workspace:
- The boxes read in order: the line, "What you do", "1. Your main category", "2. Specialties in ...", "3. Tasks", "Your picks", "What you work with", "Practice areas", "Tech tools you use", "Task skills".
- One main category is filled with "✓ "; clicking it again does nothing.
- Picking a specialty shows its task group under "3. Tasks"; picking tasks updates the counts and "Your picks".
- The search finds specialties and tasks only inside the main category.
- Removing a specialty removes its tasks and says so.
- Switching the main category asks first; "Keep ..." changes nothing; "Switch to ..." removes the old picks and shows the new specialties.
- A long category shows "Show specialties that have...".
- Reloading without saving brings back the saved profile; saving and reloading shows the same picks, practice areas, tools and task skills.
- The owner's profile is put back the way it was at the end.
