# Feature brief: Import from LinkedIn (fill the profile from the member's LinkedIn PDF, freelancers and attorneys)

Step: 141   Spec references: 1A section 7 (profiles), step 96a (guided path), step 67 (no contact details in profiles), step 140 (Connect LinkedIn)
Status: BUILT 2026-12-21. Questions answered by Claude (acceleration mode). Stacey 2026-12-21: "plan it out first, once planned mock up the workflow. Do not build until I confirm."; later "Remove it for attorneys too and give them the LinkedIn import."; then, after Claude wrote "Your go also approves the proposed numbers: first import free, then 2 Dela AI actions each, 5 imports a day, PDF up to 5 MB and 15 pages", she answered "go". The five numbers are approved by that word (config/decisions.json). Still for her to decide: the draft kept for one day (see "As built").

Mockup (clickable, eight screens): docs/mockups/step-141-import-from-linkedin.html

## Who
Freelancers and agency people filling their own profile, on every freelancer plan (Free, Plus, Pro, Business). Attorneys filling their profile, on every attorney plan (Free, Plus, Pro, Business). The two sides stay separate: a person with both workspaces imports into the one they are in, and the other is not touched.

## What
A member fills their Dela AI profile from their LinkedIn profile in a few minutes. They download the PDF LinkedIn makes of their own profile ("More", then "Save to PDF"), upload it, and Dela AI sorts it into the profile sections and rewrites it for the reader on the other side: for a freelancer's profile, an attorney who is deciding whom to hire; for an attorney's profile, a freelancer who is deciding whether to work with that firm. The member reviews every section before anything goes on the profile. Done means: the sections for their side are filled (the lists are under "What Dela AI fills"), the member has read them, and clicked the save button.

Why a PDF and not a connection: LinkedIn gives an app like ours the member's name and photo only (this is what "Connect LinkedIn" in step 140 uses). Work history, education and skills are closed to apps outside LinkedIn's hiring partner programs, and reading a profile page automatically is against LinkedIn's rules. The PDF is the member's own data, handed over by the member.

## Where
- Profile page (www.lawfecta.co/dela?tab=profile), "Basics" section, top right: the button "Import from LinkedIn" takes the place of "Fill from listing" (freelancers) and "Fill from my Lawfecta listing" (attorneys). "Fill from listing" is removed on both sides.
- "Get started", screen 1 "Tell Dela AI about your work": the button "Import from LinkedIn" above the notes box. The PDF's words go into the same draft that screen already makes.
- The import panel (opens over the page): step 1 "Get your LinkedIn PDF", step 2 "Upload it", step 3 "Review".
- Help Center: a new article, and edits to the articles that name "Fill from listing".
- Admin area, Switches: linkedin_import.

## When
It starts when the member clicks "Import from LinkedIn". It ends when they click "Add to my profile" (the boxes are filled, not saved) or close the panel (nothing changes). The profile is saved only by "Save changes", as today. No reminder and no deadline.

## Why
An empty profile is the main reason a new freelancer is not match-ready. Most already have a LinkedIn profile, so this removes the writing. Attorneys read profiles written for them: what the person does for a law firm, with which tools, for how long. More complete profiles mean more matches, proposals and hires.

## What Dela AI fills, and what it leaves alone
Freelancers. Fills (each one a section on the review screen):
- Headline (under 12 words).
- Summary (60 to 150 words, first person).
- Experience (newest first, employer, role and years as LinkedIn has them, one or two lines on the work).
- Education (degrees, certificates and courses with school and year).
- Skills (from LinkedIn's skills and the experience text).
- Tech tools (software named in the profile).
- Services (up to 4, each with a title and "For whom"; never a price).
- Main category and specialties: suggested only from the categories the website already has. Dela AI never makes a category.

Leaves alone: the name (it must match the LinkedIn check), the photo, prices, time zone, hours, availability, the agreement, contact details, and the LinkedIn check itself.

Attorneys. Fills:
- Headline.
- Summary (the firm's work and how the attorney likes to work with outside help).
- Experience and Education.
- Practice areas: only from Lawfecta's existing list of practice areas, up to the form's limit.
- Tech tools.
- Firm name and "Your role at the firm", only when those boxes are empty, from the current position on LinkedIn.

Leaves alone for attorneys: the name, the photo, the license, the bar number and the states they are licensed in (the Lawfecta Team verifies those against the state bar, so a file never fills them), contact details, and the firm's Dela AI instructions, tools setup and Library.

How it writes, freelancers: for an attorney deciding whom to hire. It leads with the kind of law firm work the person does, then proof (years, roles, tools). How it writes, attorneys: for a freelancer deciding whether to send a proposal. It leads with the practice, the size of the firm and the kind of work it hands off. Facts only: it never adds a qualification, license, employer, school, date, number or result that is not in the file. No hype words. No client names or case details.

## How it could go wrong
- The file is not LinkedIn's PDF (a resume, a scan, a contract): the panel says "This does not look like LinkedIn's PDF." A resume with readable text can still be used with "Use this file anyway". A scan with no words is refused with the reason.
- The file is someone else's profile: the name at the top of the PDF is compared with the profile name. When they differ, the panel shows both names and the member must tick "This is my own LinkedIn profile" to go on. It is never refused by Dela AI alone, like the name rule in step 140. The import has no effect on the LinkedIn check.
- Contact details: LinkedIn's PDF has a "Contact" column (email, phone, links). Those lines are removed in code before the text reaches the AI, and the profile's own rule (step 67) still checks at "Save changes".
- Sensitive data or client information in the file: the existing checks run on the text. A finding stops the import and names what was found.
- Client names inside job descriptions: the AI is told to leave them out, and the notice on the review screen asks the member to check.
- The AI invents something: the instruction forbids it, the member reviews every section, and each section shows "From your LinkedIn" so they can compare.
- It would overwrite text the member wrote: a box that already has text is shown as "Now" beside "From LinkedIn" and is NOT ticked. Empty boxes are ticked. Nothing is replaced without the member's tick.
- Too big, too long, locked with a password, wrong type: refused with a plain reason (size and page limits are settings).
- A virus: the file goes through the same check as every upload.
- Two clicks, or the page sends twice: the second request gets the first answer (same file and member), one use is counted.
- The AI is down or the answer is unusable: "Dela AI could not read it this time. Nothing was changed. Try again." No use is counted.
- Out of Dela AI actions: the panel says so before the upload and links to the plan page. The first import is free.
- Many imports in a day: stopped at the limit, which counts the last 24 hours.
- On a phone: LinkedIn offers "Save to PDF" on a computer. The panel has "Paste the text instead" for phones.
- The member closes the panel or leaves the page: nothing was changed.
- The switch is turned off while the panel is open: the upload is refused when it arrives (permission is checked at that moment).
- Privacy: the PDF is read in memory and not kept. Only the draft goes back to the browser. The usage log keeps the count, not the text.
- LinkedIn changes the PDF's layout: the reader takes the words, not the layout, and the AI sorts them, so a new layout still works. Pilot check 141-1 watches for it.
- The member has no LinkedIn: "Write with Dela AI" and the notes box stay as they are.

## Help article
New: "Fill your profile from LinkedIn", one for freelancers and one for attorneys (all plans, switch linkedin_import). Hidden until the switch is on.
Revised when the switch goes to Everyone: every attorney and freelancer article that names "Fill from listing" or "Fill from my Lawfecta listing" (found by search at build time; today: get-started-freelancer, quick-start-freelancer, become-match-ready, and the two Profile guides from step 130e).

## Settings and switches it uses
New, all proposed until Stacey approves the numbers:
- Switch linkedin_import (off). On: freelancers and attorneys see "Import from LinkedIn" and no longer see "Fill from listing". Off: the page is as today.
- profile.import_free: 1. Imports that cost nothing, per member.
- ai.credits.profile_import: 2. Dela AI actions for each later import (a profile draft today costs ai.credits.chat, 1; this reads a whole file and writes seven sections).
- profile.import_per_day: 5.
- profile.import_max_mb: 5.
- profile.import_max_pages: 15.
Existing: the main AI and secondary (step 133), the sensitive data and client information checks, the contact details rule (step 67), the form limits (headline 160, summary 3000, experience 3000, education 1500, skills 30, services_max).

## Questions to make it better (answered by Claude; Stacey can change any of them)
1. Does "Fill from listing" go away? Answer: yes, on both sides, when the switch is on (Stacey 2026-12-21: "we are moving away from this" and "Remove it for attorneys too"; it replaces her 2026-12-11 "add back until I reinstruct"). The server route /profile/from-directory stays for older copies of the page until a later clean-up. The profile and the listing already stay in step both ways (step 116), so nothing is lost.
2. PDF only, or pasted text too? Answer: both. The PDF is the main way; "Paste the text instead" is for phones and for people who cannot find the button on LinkedIn.
3. Does a plain resume work? Answer: yes, behind "Use this file anyway". The button stays named for LinkedIn.
4. Does Dela AI replace text the member already wrote? Answer: only where the member ticks it. Filled boxes start unticked.
5. Does it fill the name or the photo? Answer: no. The name must match the LinkedIn check, and the PDF has no usable photo.
6. Does it choose categories? Answer: it suggests a main category and specialties from the website's existing list, ticked like any other section. It never makes a category.
7. Does it set prices? Answer: never. Services come with a title and "For whom"; the member adds prices.
8. "Conversion-focused" against the rule "no hype": which wins? Answer: both hold. It sells with facts: the firm work first, then years, roles and tools. No superlatives and nothing that is not in the file.
9. What does it cost the member? Answer: the first import is free, later ones 2 Dela AI actions, 5 in 24 hours at most. All three are settings.
10. Is the PDF kept? Answer: no. Read, used, dropped.
11. Does a name that differs stop the import? Answer: no. The member confirms it is their own profile. The LinkedIn check is the proof of identity, not this.
12. Does the import pass or start the LinkedIn check? Answer: no. They stay separate so a file can never verify a person.
13. Is the agency's own profile included? Answer: not in this step. Each person's own profile is.
14. Does it also go in "Get started"? Answer: for freelancers yes, on screen 1, because that is where a new freelancer first meets an empty profile. For attorneys no: their screen 1 is about the firm and its first document, and their LinkedIn profile is about the person. Attorneys import on the Profile page.
15. Who gets it first? Answer: the switch ships off, then "Access list" for the check, then "Everyone" on Stacey's word.
17. One switch or two? Answer: one, linkedin_import, for both sides, so "Fill from listing" leaves both sides on the same day.
18. Does an attorney's import fill the license or the states? Answer: never. Those are verified by the Lawfecta Team.
19. Does the attorney import cost the same? Answer: yes, the same settings. Each side has its own free first import and its own count, because the sides never mix.
16. What is the order with the waiting step 130e (the Profile page mock-up, built, not released)? Answer: 130e changes the same "Basics" section, so this step is built on top of it, after it is released or merged.

## As built (2026-12-21), where it differs from the plan above
- Both sides: Profile page, "Basics" section, button "Import from LinkedIn" in place of "Fill from listing" when the switch linkedin_import is on. Attorneys import on the Profile page only; freelancers also on "Get started", screen 1.
- "Get started" has no review step in the panel: the file drafts screens 2 and 3 (headline, summary, experience, tools, services), which are the review. Education, skills and the category are filled only from the Profile page.
- The review leaves out a section that would not change. "Looks like LinkedIn's PDF" is said on the review, after the file is read.
- Client information: when the text looks like client information, the member confirms "It has no client information" inside the panel (no browser pop-up).
- The cost and the day limit are said on the upload step. When the member has no Dela AI actions left, they learn it after "Read my profile", with links to their AI settings and plans.
- Kept for a day: the draft Dela AI wrote (not the file, not its text), so the same file sent twice within a day returns the same answer and is not charged twice. This departs from "a count only" in the plan. Stacey can ask for the draft to be dropped.
- Virus scan: the file goes through the same scan as other uploads; where no scanner is set, the upload is still read (the file is never stored).
- Pasted text is never refused as "not a LinkedIn file"; under 200 characters it answers "tell us more".
- The name tick is skipped when the file shows no clear name.
- An attorney's firm name and role are suggested only when those boxes are empty.
- Help: two new articles (freelancer "Import your profile from LinkedIn", attorney the same for firms), shown only with the switch. The older article freelancer/profile-menu.md still says "Fill from listing" until the switch goes to Everyone; its revision is prepared for that day.
- Sample files for tests: tests/fixtures/linkedin (made by tools/make_linkedin_fixtures.mjs). No real LinkedIn PDF has been read yet: PILOT_CHECKS 141-1.

## Success looks like
Owner account, one login, the Freelancer workspace and then the Attorney workspace (the check file gives two sample LinkedIn PDFs made for the test):
- Switch off: "Basics" shows "Fill from listing". Switch on: it shows "Import from LinkedIn".
- The panel opens with the three steps; "Open my LinkedIn profile" opens LinkedIn in a new tab.
- The sample PDF gives a review screen with all eight sections; no email, phone or link is in any of them.
- An empty box is ticked; a filled box shows "Now" and "From LinkedIn" and is not ticked.
- "Add to my profile" fills only the ticked boxes; nothing is saved until "Save changes".
- A PDF that is not a profile gives "This does not look like LinkedIn's PDF"; a picture file is refused with the reason.
- A PDF in another name asks for the tick "This is my own LinkedIn profile".
- "Paste the text instead" gives the same review screen.
- The first import costs nothing; the second lowers the Dela AI actions count by the setting.
- Closing the panel changes nothing.
- "Get started", screen 1, has the same button and drafts the next screens from the file.
- Attorney workspace: "Basics" shows "Import from LinkedIn" and no "Fill from my Lawfecta listing". The review screen has Headline, Summary, Experience, Education, Practice areas, Tech tools and Firm. No license, bar number or state is filled. Practice areas are all on Lawfecta's list.
- An import in one workspace changes nothing in the other.

## Fix of 2026-12-25: the import seemed to change nothing (Stacey, on the second test freelancer)
What happened: her profile already had a headline, a summary and experience. The review left those three unticked and did not say why. "Add to my profile" put Education, Skills, Tech tools and Services in the form, but the page stayed on "Basics", which looked the same; a message that fades was the only sign; and nothing was saved, because she never reached "Save changes". The import itself had worked.

What changed (browser code only):
- "Review what Dela AI wrote": above the sections, a note names the sections that already have text ("Headline, Summary and Experience already have text on your profile, so they are not ticked. Tick a section to replace what is there with what Dela AI wrote.") with the button "Tick all sections".
- After "Add to my profile": the page opens on the part of the form that holds the first added section. Above the form a note stays until the profile is saved: "From LinkedIn, not saved yet: ..." with the page's own save button, and "Not changed: ..." for the sections that were not ticked.
- Leaving or reloading the page while imported sections are not saved asks first.

Questions (answered by Claude; Stacey can change any of them):
1. Should "Add to my profile" save at once? Answer: no, for now. The approved rule is that nothing is saved until the save button, the help articles say so, and a save also updates the public listing. The note now has its own save button, so it is one more click in plain view. If Stacey wants one click, it is a small change plus a help text update.
2. Should sections that already have text start ticked? Answer: no. The approved rule is that Dela AI never replaces what the member wrote without their tick. "Tick all sections" makes it one click.
3. Should every unsaved profile change ask before leaving the page? Answer: only imported sections, in this fix. The wider question touches every profile test and is left for its own step.
