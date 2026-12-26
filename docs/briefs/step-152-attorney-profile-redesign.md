# Feature brief: the profile as an attorney sees it, redesigned

Step: 152   Spec references: docs/briefs/step-152-sources/ (Stacey's developer prompt, the 16-page developer handoff and the final interactive mockup, all dated 2026-12-24); the profile page of steps 101, 112, 114, 115, 116 and 129; the profile audit of step 149 (not changed)
Status: questions answered by Claude (acceleration mode), waiting on Stacey's word to build. Nothing is built.

## Stacey's decisions, in her words (2026-12-24)
- "we have another chat ongoing that is Creating a profile audit to help users better set up their profile. We don't want to change that, but we want this to be an accompanying piece to it."
- "The main focus needs to be a UX/UI redesign, not really adding new functionality."
- "ensure when you build you use a unique number and do not collide or mess up their code, we will need to merge, etc when we build. you cannot releas eunless i tell you to because other chats releasing."
- "merge branch claude/youthful-shannon-azursm, and read the site's version again right before it releases."
- "Write the brief" (after the scope below was shown to her in the chat).

## How this sits next to the profile audit (step 149)
- The profile audit works on the freelancer's own Profile form: the "Profile audit" button and card, the suggestions under the boxes, and "Write with Dela AI".
- This step works on the page an attorney opens from Talent ("View profile"), and on the owner's "Preview as attorney" of that same page.
- The audit helps a member fill the profile in. This step shows what they filled in so an attorney can decide faster.
- Not touched by this step: every function named pa..., the edit form (drawProfile), writeWithDela, editPart, and the styles that start with "pa-".

## Who
- Attorneys on every plan, and agencies that hire: they read the page.
- Freelancers and agency owners on every plan: they see the same page in "Preview as attorney".
- The Lawfecta Team: the switch.
- Not in this step: the public profile page (/profile?m=...), the claim page and the Team's claim preview. They use the same drawing code today and stay on the current design.

## What
An attorney decides whether a person or a team can help the firm, what to hand over, what it may cost, when they are available, what backs it up, and what to do next. The page is a hiring page, so the actions stay in view and the facts are grouped for that decision.

Every item below uses data the profile already has. No box is added to the freelancer's form.

**The top card**
- One white card: photo (or the first initial, as today), the line above the name ("Freelancer" or "Agency", and the agency or company name when there is one), name, headline.
- One row of facts: "LinkedIn check completed" (or the two other states, worded as today), time zone, "N hours/week", and "Not taking new work right now" when that is set.
- A second row of links: "N reviews" or "No reviews yet" (opens Reviews), and "N current promotion(s)" (opens Promotions) when there is one.
- "Bookmark" at the top right, with its saved state and "Tags and note", as today.
- The blue band behind the header goes. The pink chips become neutral chips with a thin border.
- "The last name shows once you have hired this freelancer." stays.

**The tabs**
- Order: Overview, Services, Promotions, Experience, Portfolio, Articles, Reviews.
- Overview and Reviews always show.
- Services shows with one service or more. Experience shows when experience, education, skills, software, practice areas or categories hold anything. Today both always show.
- Promotions, Portfolio and Articles keep today's rules. "Work samples" is renamed "Portfolio" on this page only.
- Counts sit in a small badge beside Promotions, Portfolio and Articles.
- The open tab is written into the address (&ptab=services), so reload, Back and a shared link open the same tab. An unknown or hidden tab opens Overview.

**The right column, the same on every tab**
- "Connect with [first name]" (an agency: "Connect with this agency"): "Book a call", "Send message", "Invite to gig". They move here from the header. Same buttons, same rules, same refusals as today. The line under them: "Connect and arrange engagements through Lawfecta."
- "Availability & working details": hours a week with "Reported capacity" under it, usual hours, time zone, agency or company, "Based in [state]". Only the rows that hold something.
- "Trust & reviews": the LinkedIn check state, the fold "What the check covers" with today's text, the review count, "Read reviews".
- The current promotion card (see Promotions), first two, with "View promotion" or "View promotions".
- On a phone the right column moves under the top card and above the tabs' content, so the three buttons are reached without scrolling past everything.

**Overview, top to bottom, only what holds something**
1. "How I can help your firm" (an agency: "How we can help your firm"): the About text exactly as the member wrote it, with its own headings and lists.
2. "Services": the first three, each with who it is for and the price line as today, and "All services".
3. "Experience at a glance": the opening of the experience text (the first paragraph, cut at a sentence), "Member-reported experience.", and "Full experience".
4. "Expertise & capabilities": "Specializes in" (today "Practice area", plus the website categories), "Professional skills" (today "Skills"), "Software & tools" (today "Software").
5. "Portfolio": the shared files with "Preview", and "View portfolio".
6. "Professional insights": the two newest articles as a title, date and "Read article", and "All articles".
7. "Reviews": the count and "Read reviews".

**Services tab**
- As today, in the new cards: title, who it is for, the price line, "Indicative range" or "No price given", and "Indicative pricing. Final scope and price are agreed in the proposal."

**Promotions tab and card**
- A burgundy header with the small label "Current promotion" and the member's title in white. A white body.
- "Promotion code" with the code in a box and a "Copy" button. After a copy that worked: "Copied". When the browser refuses: the code is selected so it can be copied by hand. No code: no row.
- "Offer ends" with the date. A promotion with no end date (the site allows it) has no such row.
- "What attorneys get" with the member's text, then the line about the proposal and agreement as today.
- The mockup's yellow note about Lauren's 20 and 30 minutes is not built. A member's text is shown as written.

**Experience tab**
- "Experience & qualifications": the experience text as today (the timeline for plain lines, the member's formatting otherwise), then "Education and credentials", then "Experience and qualifications are provided by the member."
- "Expertise & capabilities": the same three groups as on Overview.

**Portfolio tab**
- Each file: a file type mark, the file name, type and size, and "Preview".
- "Preview" opens a window inside Dela AI: the file name, type and size, the file itself, "Download original" and "Close". PDF, PNG and JPG are shown. A Word file shows "A preview is not available for Word files." with "Download original".
- Nothing downloads until "Download original" is clicked.
- The window takes the keyboard focus, closes on Escape and "Close", and gives the focus back to the "Preview" button. On a phone it fills the screen.
- The server check, the 5-minute link and the audit line profile_sample_opened stay as they are. "Download original" asks the server for a fresh link, so a file made private in the meantime is refused.

**Articles tab and the reading screen**
- A list: title, date, a short excerpt, and "Read article". No picture unless the article has one.
- "Read article" opens a reading screen inside the profile page: "Back to [first name]'s articles", title, date, the author's name as the profile shows it, and the article as today's renderer draws it. Back returns to the list at the same place.
- The Community Blog and its reader are not changed.

**Reviews tab**
- At the top, one line: "N reviews" for both kinds together, or one neutral block "No reviews yet".
- Then the two kinds as today, each under its heading with its own explanation: reviews from completed Lawfecta engagements (with the average, "Rating details" and "Would hire again" as today), and "From past clients (outside Lawfecta)" with "Lawfecta confirmed the reviewer is an attorney, not the work itself."
- The star average is shown only in the Lawfecta block. No average across the two kinds is ever worked out.

**Preview as attorney**
- The owner sees the new page with the right column's three buttons shown but inactive, with "Attorneys use these to reach you." under them.
- The Articles tab follows the attorney's rule in preview (hidden with no article). "Write an article" and "Manage my articles" stay in "Editing your profile".
- The owner's bar, "Edit profile", "Preview as attorney", "← Back to the profile form" and edit-in-place keep working as today.

**The one server change**
- GET /freelancers/profile gains one number: how many past-client reviews an attorney may see, counted by the same rule the Reviews tab uses, and 0 when the switch past_client_reviews is off for the viewer. The header shows the Lawfecta count plus this number.

**Left out on purpose (new functionality, or no data behind it)**
- A title and a description for a document.
- A preview of Word files.
- "How I work", "Team & delivery approach", languages, jurisdiction experience. The profile has no such fields.
- One reader shared with the Community Blog.
- "Discuss this service" and "Ask about this promotion".
- New categories for non-legal roles. "Specializes in" is a new label on the same list.
- A structured work history.
- The profile selector, the sample people and the simulated windows of the mockup.

## Where
- Attorney: Talent, "View profile" (https://www.lawfecta.co/dela?tab=talent, then /dela?tab=talent&person=...). Also every other way in that exists today: Home, a conversation, Community, and the Services, Promotions, Blog and Events pages.
- Freelancer and agency: Profile, "Preview profile", "Preview as attorney" (https://www.lawfecta.co/dela?tab=profile).
- Admin: Settings, Switches, the switch of this step.
- Code: a second drawing function beside D.profilePage in shared/dela-core.js, chosen in talentProfilePage (app/dela-app.js) when the switch is on for the viewer. D.profilePage itself is not edited, so the public page, the claim page and the Team's preview cannot change. New styles use the prefix "tp2-".

## When
- It starts when the switch is on for the person looking. Off: the page is today's page, byte for byte.
- States, in order, each on Stacey's word: off, the Lawfecta Team, the access list (the four test logins), everyone.
- Nothing ends: turning the switch off brings today's page back. No data is changed either way.

## Why
- Attorneys: the three actions are always in view, services and price sit near the top, and reviews read as one number with the detail one click away.
- Freelancers who are not paralegals: "Specializes in" fits a consultant, a fractional HR or finance person and an agency.
- Lawfecta: more messages, calls and invitations from profile views. It also pays back the profile audit: a member who improves the profile sees it shown well.

## How it could go wrong
- Another chat releases first. Before the release: read code_version again, merge that commit, run the tests again. Release only on Stacey's word in this chat.
- The audit chat and this step both edit app/dela-app.js and shared/dela-core.js. This step adds new blocks and one branch in talentProfilePage; it edits no audit block. A merge conflict is resolved by keeping both.
- A tab that hides while it is open (a promotion ends, a file is made private): the page opens Overview. A link to a hidden tab opens Overview and shows nothing of what was there.
- Two fast clicks on "Send message", "Book a call" or "Invite to gig": the handlers are today's, which already guard this. Tested again in the new place.
- "Copy" where the browser blocks the clipboard: no false "Copied"; the code is selected.
- A file made private while the window is open: "Download original" is refused with "This file is no longer shared." The preview already on screen cannot be taken back, as today.
- A PDF the browser cannot draw, or a broken image: "The preview could not be shown." with "Download original".
- A long name, headline, code, file name or service title: wraps, never pushes the page sideways. Checked at 320 pixels wide.
- The count: a Lawfecta review and a past-client review are two kinds in two tables, so the count is a sum of two counts and an id that happens to match is never merged.
- Past-client reviews switched off for the viewer: they are left out of the count as well as the tab.
- Contact details: the page reads the same server answer as today, which never holds a phone, email, website or LinkedIn address.
- Screen readers and keyboard: the tabs keep arrows, Home and End; the window traps focus; "Copied" and bookmark changes are announced. axe runs in the browser test as it does today.
- Dark mode: the new styles get dark values, as the current ones have.

## Help article
- Two new articles, tied to the switch talent_profile_v2 so they show only when the new page is on (wave 113, migration 0841): "Read a freelancer's profile" (attorneys, docs/help/articles/attorney/read-a-freelancer-profile.md) and "How attorneys see your profile" (freelancers, docs/help/articles/freelancer/how-attorneys-see-your-profile.md).
- The existing articles are not changed in this step, so members on today's page keep reading text that matches it. When the switch goes to Everyone, "Find the right freelancer" and "Your profile and how attorneys see it" get the new names ("Portfolio", the right column) as a revision.
- No HelpCrunch work (Stacey 2026-12-22).

## Settings and switches it uses
- New switch: talent_profile_v2, off. States off, staff, list, everyone.
- New setting: profile.overview_services (3), how many services Overview shows. profile.overview_articles (2), how many articles.
- Read, not changed: fl_promotions, community, meetings, reviews, past_client_reviews, bd.bookmarks, reviews.min_to_show_average, profile.doc_max_mb, profile.docs_max.
- Numbers for this step: migrations from 0840. The next free help wave is read at build time.
- No price, fee or limit is involved.

## Questions to make it better (answered by Claude, acceleration mode; Stacey can ask for a change)

1. Does the header keep the star average?
   Answer: No. The header and the right column show the count of both kinds. The average stays in the Lawfecta block on Reviews, where it is true.
2. What does "Jurisdiction experience: California" in the mockup become?
   Answer: "Based in California". The profile holds the member's state, not where they have worked.
3. A promotion without an end date?
   Answer: Shown without "Offer ends". The site allows it today and hiding it would remove a member's offer.
4. Does the redesign reach the public profile and claim pages?
   Answer: Not in this step. They have no signed-in viewer for the switch. A later step moves them once this one is open to everyone.
5. What does the owner see where the buttons are?
   Answer: The three buttons, inactive, with one line under them, so the preview is the real page.
6. Is the Blog reader shared?
   Answer: No. The profile gets its reading screen; the Blog belongs to the Community rebuild and is left alone.
7. Word files?
   Answer: "Download original" only. A preview needs a conversion service, which is new functionality.
8. Is the tab kept in the address?
   Answer: Yes (&ptab=). It also fixes today's fault where a Community link meant for a member's Articles opens Overview.
9. Where does "What we're known for" come from?
   Answer: From the member's own About text. It is a heading Lauren wrote, not a field. Nothing is added.
10. Does the plan's separate audit packet (register, matrices, ledger) get written?
    Answer: No. This brief, the switch, the tests and the check file cover it. What must not change is listed under "Success looks like".

## Success looks like
Before release, on this branch: tools/dbtest.sh, the API tests, the existing browser suites that touch the page with the switch off (categories, profiles, promotions-card, article-buttons, claim-page, master, gigs, agency, profile-menu, reviews, profile-audit) unchanged and passing, and a new suite talent-profile-v2 with the switch on. GitHub Tests on the release commit. One AI review.

The check file, grouped by login (logins read from the sessions table before it is sent):

**Freelancer (stacey+test-freelancer@lawfecta.com)**
- "Preview as attorney" shows the new page; the three buttons are inactive; "Edit profile" and edit-in-place still save; the Profile audit card on the form is unchanged.

**Attorney (stacey+test-attorney@lawfecta.com)**
- A full profile: seven tabs, counts, the right column on every tab.
- "Book a call", "Send message", "Invite to gig" and "Bookmark" each do what they did before.
- "Copy" on a promotion code; a promotion with no end date; a tab link that reloads to the same tab.
- "Preview" of a PDF and of an image; "Download original"; a Word file.
- "Read article" and back to the list.
- Reviews: the one count at the top, the two kinds below.
- A sparse profile (stacey+test-freelancer2@lawfecta.com as seen by the attorney): Overview and Reviews only, no empty cards.
- "← Back to Talent search" returns to the same search and place.

**Owner (stacey@lawfecta.com)**
- The switch off: today's page. The public profile page and a claim page: unchanged in both states.

**Check the results**
- The freelancer's inbox holds the message and the invitation sent by the attorney above.

## Records
- 2026-12-24: brief written. Base: the code the site ran (ebde5650, record 78), with claude/youthful-shannon-azursm merged. Step 151 belongs to the profile audit chat (profile growth from completed gigs). Steps 150 and migrations 0830 and 0831 are each used by two other chats.
- No release from this chat without Stacey's word here. Before it: read code_version, merge what the site runs.
- The stored copies of the prompt and the mockup in docs/briefs/step-152-sources have their 11 em dashes replaced by hyphens, so the project's writing rule passes. Nothing else in them is changed. The PDF is as Stacey sent it.
- 2026-12-24, built (not released). What the build settled, beyond the ten answers:
  - A PDF is shown in the window only when the browser says it has its own PDF viewer. Otherwise the window says "This browser cannot show a PDF inside the page. Choose \"Download original\" to open it." A browser with no viewer would save the file the moment it is put in the page, which the plan forbids.
  - "Preview profile" on the Profile page opens the new page straight away for the owner (it is the attorney's view). "Edit profile" in the bar is today's editing page.
  - The help wording is two new articles tied to the switch, in place of revising the two existing ones, so the old page and its articles keep matching.
  - The Overview shows the first 3 services and the newest 2 articles (settings profile.overview_services and profile.overview_articles).
  - The link that opened Overview for an article was on Home's "Recent activity" card, and is fixed in its own commit.
  - Migrations 0840 (switch and settings) and 0841 (help wave 113). Tests: tests/pw/talent-profile-v2-test.js and supabase/functions/api/talent_profile_v2_test.ts.
  - Fix 1 after AI review 152 (issue 152, "Should fix soon", 2026-12-25; built, not released): the Overview's work samples and the right column's promotions are counted by settings too (profile.overview_samples and profile.side_promotions, both 2); the four counts can only be saved inside their range in the admin Settings page (services and samples 1 to 6, articles and promotions 1 to 4); migration 0842. Tests added for a profile with nothing but a headline, two fast clicks on each of the three buttons, the browser's Back and Forward buttons, an attorney without a verified license, the switch at the Lawfecta Team only, a failed preview, a preview closed while it loads, a promotion with no end date, a reader who may not see samples, a second run on the same test database, a missing setting, and Home's "View profile" beside a promotion and with the new page on.
  - Fix 2 after Stacey's agent check of 2026-12-24 (16 of 18 steps passed; built, not released): when "Send message" or "Book a call" cannot open a conversation, the reason stays in the "Connect with" card and no longer shows only in the short notice at the bottom. With no review, "No reviews yet" is not in the top card. "What the check covers" speaks of the LinkedIn check only. A name listed as a specialty and as a tool or skill shows once.
