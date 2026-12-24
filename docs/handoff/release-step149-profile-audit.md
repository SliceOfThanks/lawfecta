# Release hand-off: Profile audit by Dela AI, version step 149

Written 2026-12-24, the day the feature opened to every freelancer. This document lists every help article change of this release, so the outside knowledge base can be brought in line with the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature. Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: Profile audit by Dela AI, on the freelancer Profile page
- Version: step 149 profile audit, with fix 1 and the trial tool (release record RECORD_NUMBER_HERE)
- Where: Live, on Lawfecta (www.lawfecta.co), open to every freelancer on every freelancer plan since 2026-12-24
- For: freelancers, on every freelancer plan (an agency owner gets it for their own freelancer profile; attorneys never see it)
- Switch: profile_audit ("Profile audit by Dela AI: a freelancer's profile reviewed part by part, with rewrites and questions"), set to "Everyone" on 2026-12-24. The profile quality score has its own switch, profile_audit_score ("Profile audit: the number, the points and the bands"). The score is not open to members yet: it stays with the Lawfecta Team until a trial of the score is done, and it is not part of this hand-off. The article below says the score "is being introduced" and reads true while members do not see a score, and after they do.
- In short: a freelancer clicks "✦ Profile audit" at the top right of their Profile page and then "Run profile audit". Dela AI reads the saved profile in six parts (Headline, Summary, Experience, Services & skills, Education, Whole profile), gives each line a level (Strong, Useful, Vague or Missing) with a short reason, and offers one piece of help for a part: a rewrite, or a few questions and then a draft, or advice. The freelancer compares the new text with their own, clicks "Use this ..." or not, and saves the profile with "Save changes". The audit never saves anything, and attorneys never see it.
- Page: Profile, Freelancer workspace, https://www.lawfecta.co/dela?tab=profile

## 2. Summary of changes
- Articles to create: 1 ("Get a profile audit from Dela AI")
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 4 to add

## 3. Articles to create

### Get a profile audit from Dela AI
- Category: Freelancer FAQs
- Section: Dela AI: Profile and matching
- Place in the order: right after "Fill your profile from LinkedIn". In Dela AI's Help Center it is the fourth guide of the Profile page (sort 4), after "Your Profile status banner", "Find your way around your Profile", "Become match-ready" and "Fill your profile from LinkedIn".
- For: freelancers
- File in this project: docs/help/articles/freelancer/profile-audit.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/awesome-mayer-1dr0by/docs/help/articles/freelancer/profile-audit.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=profile-audit
- Shown only while the switch profile_audit is on for the member.
- Summary line: Dela AI reads your saved profile part by part, says how clearly each part tells an attorney what they can hand to you, and writes a better version for you to compare and use. You save your profile yourself.
- Numbers in the text, read from settings (config/decisions.json): one audit uses 1 Dela AI action (ai.credits.profile_audit); each rewrite, each draft from answers and each "Try again" uses 1 (ai.credits.profile_audit_rewrite); Dela AI asks up to 5 questions for a part (profile_audit.questions_max).
- How to read the text below: a line that starts with "![" is a picture, listed in section 7 with its file. A link written as (help:name) goes to the guide with that title in the outside knowledge base.

## What this guide covers
How to open the profile audit on your Profile page, run it, read each part, get a rewrite or a draft from Dela AI, put it in your profile, undo it, save, and run the audit again. It also covers what uses a Dela AI action, what the audit leaves out, and who can see the result.

## What it is
**✦ Profile audit** is a button at the top right of your Profile page, beside **Preview profile**. It opens and closes the audit card. On a large screen the card sits at the right of your profile form, and the page grows wider while the card is open. On a smaller screen the card is a folded line above **Profile sections**, with **Show** at its right, and it opens in place.

When you run an audit, Dela AI reads your saved profile and goes through it in six parts, in the order of the page:
- **Headline**: your role, and your service or specialty.
- **Summary**: who you help, the problem you solve, and what you offer.
- **Experience**: specific work and deliverables, when to engage you, how you do the work, how you work with the attorney, and the proof behind your services. This is the largest part.
- **Services & skills**: whether your categories match your profile, and your tools with what you do in them.
- **Education**: your training and credentials.
- **Whole profile**: whether everything agrees, whether it is easy to read, and whether your role and who reviews your work are clear.

Each of those things gets one of four levels, with a short reason that quotes or names your own words:
- **Strong**: an attorney can tell exactly what you do and when to bring you in.
- **Useful**: the answer is there, and one more detail would make it clear.
- **Vague**: the words are there, but they could describe almost anyone.
- **Missing**: your profile does not say it.

Three lines read "Needs fixing" in place of "Missing" at the lowest level, because something conflicts there: "Everything agrees", "Categories match your profile" and "Role and review". A line that is left out of your audit reads "Not applicable".

A closed row shows the lowest level of its lines. When one line of a part is Missing and its other lines are not, the row reads "Part missing". A row reads "Missing" only when the part is empty or every line in it is Missing.

A short answer can be Strong. Length is never rewarded.

Where a part can be clearer, the audit gives one piece of help for it:
- **A rewrite**, when your profile already holds the facts. Dela AI writes the part again from those facts only.
- **Questions, then a draft**, when facts are missing. Dela AI asks a few short questions and writes the part from your profile and your answers.
- **Advice**, for **Services & skills** and **Whole profile**, with "Go to section". Dela AI never changes your categories and never suggests or touches a price.

A part where everything is Strong says "Looks good. Nothing to change." and gets no help. An empty part says "Nothing here yet." and gets questions.

The audit changes nothing on your profile. You read every proposal next to your own text, you choose whether to use it, and only your own **Save changes** writes your profile.

## Why you would use it
- You see your whole profile the way an attorney reads it: what they can hand to you, when, and how you work with them.
- Dela AI does the writing, from your own facts, so you are not starting from an empty box.
- A clear profile is easier to hire from.

## How to use it
1. Open **Profile** (https://www.lawfecta.co/dela?tab=profile). If you also have an Attorney workspace, click **Freelancer** at the top right of the page first.
2. If the line beside **Save changes** says "Unsaved changes", click **Save changes** first. The audit reads your saved profile, and its buttons stay off until you save.
3. At the top right of the page, beside **Preview profile**, click **✦ Profile audit**. The audit card opens.
4. In the card, click **Run profile audit**. The grey line next to the button says what it uses. While Dela AI reads your profile, the card says "Reviewing your profile..." and under it "This can take up to a minute." Then it says "Your audit is ready."
![The "✦ Profile audit" button at the top right of the Profile page (1), and in the audit card "Run profile audit" (2) with what it uses (3)](shot:profile-audit/1.png)
5. Under **Section by section**, each part is one closed row with its lowest level. Click **Show** on a row to open it and **Hide** to close it. One row is open at a time.
![The heading "Section by section" (1), the six parts with their levels (2), and "Show" on a row (3)](shot:profile-audit/2.png)
6. Read the open row. Each line has its name, a short reason and its level. Under the lines is one piece of help, marked "High priority" or "Recommended", with a title and a reason. Something Dela AI wants you to review first shows at the top of the row, marked "High priority". The help under it is then marked "Recommended", so a row has one "High priority" mark.
7. For a rewrite: click the button in the help, for example "✦ Rewrite my headline". The grey line next to it says what it uses. The help then shows the heading "Dela AI rewrite", in capital letters, with the new text, and under it "Your text now" with what the box holds today. Both texts look the way your profile shows them: headings, lists and bold words, without the marks that make them. A line that starts "Left out:" names anything Dela AI did not keep, and why.
![A rewrite from Dela AI (1) above "Your text now" (2), with "Use this headline" (3), "Edit first" (4) and "Try again" (5)](shot:profile-audit/3.png)
8. For questions: read the notice above the question boxes, type your answers, and click the button under them, for example "Draft my summary". "Leave any answer empty to skip it." Dela AI writes the part from your profile and your answers and shows it the same way. Your answers stay in their boxes above the draft, so you can change one and click **Try again**.
9. Read the new text word for word. Then choose:
   - "Use this headline" (the button names the part) puts the text in that box of your profile form.
   - **Edit first** puts the text in the box and places the cursor there, so you can change it.
   - **Try again** asks Dela AI for another version.
   - **Go to section** takes you to the box.
   - **Dismiss** hides this help.
10. After "Use this ...", a green note says "Suggestion applied to your draft. Not published yet. Save when ready." It shows in the card and under the box, and the row in the card is marked "In your draft". Click **Undo** in the note to put back the text the box had. If you type in the box yourself, the note and **Undo** go away, so **Undo** never removes your own typing. In the box, a heading is a line that starts with ##, a list line starts with a dash, and bold words sit between two stars on each side. When the new text has any of these, the green note adds "The marks in the box show as headings, lists and bold words on your profile."
![The green note under the Headline box (1) with "Undo" (2), and "Save changes" at the bottom right of the form (3)](shot:profile-audit/4.png)
11. When the text is right, click **Save changes** at the bottom right of the form. Your profile is saved only now. A small message at the bottom of the screen says "Profile saved", and the help for that part then says "You used this suggestion."
12. After you save a change, the card says "Your profile changed since this audit. Rerun the audit to update it." Click **Rerun audit** near the bottom of the card to see the new levels.

Other things on the card and the form:
- "Dismissed (1)", the last line of the card, lists the help you hid. Click it, then click **Restore** to bring a piece of help back.
- Under **Headline**, **Summary**, **Experience** and **Education** on the form, a closed row **✦ Dela AI suggestion** opens the same help as the card. Use it in either place. Experience and Education are under **Experience** in **Profile sections**.
- If your Education box is empty and you have no formal training to list, open the Education row and click **Nothing to add**. The button then reads "Nothing to add: on" and the row says "Education is left out of your audit from the next run." Click **Rerun audit**. After that run the row shows "Not applicable" and says "Education is left out of your audit." Click the button again to bring Education back.
- **✦ Write with Dela AI**, next to those four boxes, now shows its text as a proposal above "Your text now", with a "Use this ..." button. It no longer writes straight into the box. The grey line beside **Write it** says what it uses.

## The goal
Each part of your profile tells an attorney what you do, when to bring you in and how you work. You have read every word Dela AI proposed, a small message at the bottom of the screen said "Profile saved", and a new audit shows the parts you worked on at Useful or Strong.

## Use it to full capacity
- Start with what is marked "High priority", then **Experience**. It carries the most weight with an attorney, because it shows what you deliver.
- Answer the questions with real details: the kinds of documents you prepare, when a firm calls you, how you report progress. Dela AI can only write what you tell it.
- Turn a trait into something you do. "Organized" tells an attorney little. "I keep a document index for every matter" tells them what they get. Dela AI makes that change only from your own words.
- Keep the Tools box a list. Say what you do in a tool in your **Summary** or **Experience**. When a rewrite of your Experience names tools, "Use this experience" also puts them under "Tools you use". Check both before you save.
- A strong profile gets few suggestions or none. You do not need to change a part that says "Looks good. Nothing to change."
- Your earlier audit stays on the card until you run the next one, and reading it uses no Dela AI actions.
- To fill an empty profile fast, see [Fill your profile from LinkedIn](help:import-from-linkedin), then run the audit.

### What uses a Dela AI action
- Dela AI actions used by one audit: 1.
- Dela AI actions used by each rewrite, each draft from your answers and each **Try again**: 1.
- These use none: reading your audit, opening rows, comparing, "Use this ...", **Edit first**, **Undo**, editing, **Dismiss**, **Restore**, **Nothing to add** and saving.
- **Write it** of **✦ Write with Dela AI** uses what the grey line beside it says.
- Every button that uses an action says so next to it. If you use your own AI key, the line reads "Uses your own AI key." and none of your Dela AI actions are used.
- An audit or a rewrite that fails is not counted.
- Your plan includes Dela AI actions each month. See [Dela AI actions and your usage](help:dela-actions-and-usage) for how many you have left.

### Your profile quality score is being introduced
Lawfecta is introducing a profile quality score with the audit. You may not see one yet. Until it shows on your card, the audit gives you the levels and the help described here.

When the score is shown, it is worked out from the levels, and after your second audit the card also shows "Previous score:" with the number from the audit before. It rates how clearly your profile reads. It does not rate your skills. Only you and the Lawfecta Team can see it. Attorneys never see it, and it does not change who can find you in Talent, in search or in recommendations.

### Who sees your audit
Only you, and the Lawfecta Team when they help you with your account. Attorneys never see your audit, its levels or the help Dela AI gave you. They see your profile as you saved it.

## Rules and common mistakes
- Nothing is saved until you click **Save changes**. If you leave the page before you save, your profile stays as it was.
- Check every word before you save. Dela AI uses only the facts in your profile and in your answers. It never invents a qualification, license, employer, school, date, number, tool skill, client or result, and it leaves out a fact it does not have. You are still the one who knows whether each sentence is true.
- The audit reads your saved profile. Changes you have typed and not saved are not read, and **Run profile audit** and **Rerun audit** are off while the form says "Unsaved changes".
- The audit does not look at your photo, prices, availability, meeting hours, LinkedIn check, documents or reviews. It also gives no credit for years alone, for the name of a school or for polished writing alone.
- Dela AI asks up to 5 questions for a part. You may leave any of them empty.
- **Rerun audit** is off, with "Nothing has changed since your last audit.", while your saved profile is the same as at your last audit.
- An empty profile cannot be audited. The card then has no run button. Fill your headline, summary or experience first, or use **Import from LinkedIn**.
- A headline is one line. If a proposed headline is longer than the Headline box holds, it is cut at a word and the green note adds "Shortened to fit the headline box."
- Do not type sensitive data in an answer: Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Dela AI checks your answers and every box of your saved profile before it writes. When something looks like sensitive data it stops, and nothing is written.
- Your profile is public. You may name a law firm or a company you worked for. Leave out client names, the parties in a case, case facts and contact details. Dela AI checks for them and is told to leave them out, and you should still check.
- If you are not an attorney, Dela AI writes nothing that reads as a license or as independent legal advice. If you are a licensed attorney, saying so is fine.
- The audit is for your own freelancer profile. An agency page has no audit yet.
- The audit reads and writes English only for now.

## If something goes wrong
- **"Save your changes first. The audit reads your saved profile."** You have changes that are not saved. Click **Save changes** at the bottom right of the form, then run the audit.
- **"There is nothing to review yet."** Your headline, summary and experience are all empty, so the card shows no run button. Click **Go to section**, fill in one of them, save, and open the card again.
- **"Answer at least one question first, so Dela AI has your facts to write from."** Every answer was empty. Answer one question and click the button again.
- **"Nothing has changed since your last audit."** Your saved profile is the same, so a new audit would say the same. Change a box, save, and **Rerun audit** turns on.
- **"Your profile changed since this audit. Rerun the audit to update it."** You saved a change to a part the audit read. The levels on the card are from before the change.
- **"Your text changed since this audit."** You changed that box after the audit. The help still works and shows your text as it is now next to the new text, so you can compare before you use it.
- **"Clear up 1 item to see your score."** This shows only once the score is on for you. Something marked "High priority" at the top of a row needs your review first, for example two parts of your profile that disagree. While it shows, the card has no number and the rows show levels only.
- **A message that starts "This looks like it contains"**: an answer, or a box of your saved profile, holds something that looks like sensitive data. Take it out, save, and try again. Nothing was written and no action was used.
- **A pop-up that starts "This may include client"**: Other members and website visitors read your profile. If the text names a client, a party or a case, click Cancel, take it out and try again. If it does not, click OK.
- **"You have used this month's included Dela AI actions. Add your own AI key in AI settings, or upgrade your plan."** You can still read the audit you have. A new audit or rewrite waits until your actions reset, you add your own key or you change your plan.
- **"Dela AI is still working on your last request. Give it a moment, then try again."** You asked twice for the same audit or rewrite, for example from two browser tabs. Wait a moment and look again. Only one action is used.
- **A message that starts "Dela AI could not finish":** the AI did not answer or its answer could not be used. Nothing was counted. Try again.
- **You do not see "✦ Profile audit":** the audit is not open for your account yet, or you are in your Attorney workspace. The audit is for freelancer profiles.

## Related
- [Find your way around your Profile](help:profile-menu)
- [Fill your profile from LinkedIn](help:import-from-linkedin)
- [Become match-ready](help:become-match-ready)
- [Services and prices that win work](help:services-and-prices)
- [Dela AI actions and your usage](help:dela-actions-and-usage)

## 4. Articles to revise
None.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
All four pictures were taken with tools/help_shots.mjs from a made-up sample profile and show the "Test site" label in the top bar.

| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Add | docs/images/help/profile-audit/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/awesome-mayer-1dr0by/docs/images/help/profile-audit/1.png) | "Get a profile audit from Dela AI", under "How to use it", right after step 4 | (1) the button "✦ Profile audit" at the top right of the Profile page, beside "Preview profile"; (2) the button "Run profile audit" in the audit card; (3) the grey line next to it that says what the audit uses | The "✦ Profile audit" button at the top right of the Profile page (1), and in the audit card "Run profile audit" (2) with what it uses (3) |
| Add | docs/images/help/profile-audit/2.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/awesome-mayer-1dr0by/docs/images/help/profile-audit/2.png) | "Get a profile audit from Dela AI", under "How to use it", right after step 5 | (1) the heading "Section by section" in the audit card; (2) the six rows "Headline", "Summary", "Experience", "Services & skills", "Education" and "Whole profile" with their levels; (3) the word "Show" at the right of the "Headline" row | The heading "Section by section" (1), the six parts with their levels (2), and "Show" on a row (3) |
| Add | docs/images/help/profile-audit/3.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/awesome-mayer-1dr0by/docs/images/help/profile-audit/3.png) | "Get a profile audit from Dela AI", under "How to use it", right after step 7 | (1) the new text under the heading "DELA AI REWRITE" in the open "Headline" row; (2) the text under "Your text now"; (3) the button "Use this headline"; (4) the button "Edit first"; (5) the button "Try again" | A rewrite from Dela AI (1) above "Your text now" (2), with "Use this headline" (3), "Edit first" (4) and "Try again" (5) |
| Add | docs/images/help/profile-audit/4.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/awesome-mayer-1dr0by/docs/images/help/profile-audit/4.png) | "Get a profile audit from Dela AI", under "How to use it", right after step 10 | (1) the green note under the Headline box of the form; (2) the button "Undo" in that note; (3) the button "Save changes" at the bottom right of the form | The green note under the Headline box (1) with "Undo" (2), and "Save changes" at the bottom right of the form (3) |

## 8. Consistency check
Checked on 2026-12-24, the day the switch went to "Everyone", at commit 39e39f99 of this branch.
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help between the last released version before the feature (commit f3514ca0846494e7f3e47702f51610864d86c145, release record 76) and commit 39e39f99: one new article, docs/help/articles/freelancer/profile-audit.md, and four new pictures, docs/images/help/profile-audit/1.png to 4.png. The same difference also holds docs/help/articles/everyone/community-products.md and docs/images/help/community-products/1.png and 2.png. They belong to step 150 (commit 41ac6abe) and are in its own hand-off, docs/handoff/release-step150-courses-products.md, so they are left out here. The article text in section 3 is the file as it stands at wave 112, compared line by line, with the three numbers filled in.
- [x] Every button, box name and message matches the screen. Each quoted and each bold name in the article was looked up in app/dela-app.js, admin/dela-admin.js, shared/dela-core.js and supabase/functions/api/lib/profiles/audit.ts. All were found. Eight are put together by the code from a fixed part and a part name or a count, and the fixed part was found: "✦ Rewrite my headline" ("✦ Rewrite my " and the part), "Draft my summary", "Use this headline", "Use this experience", "Shortened to fit the headline box.", "Dismissed (1)", "Clear up 1 item to see your score." and the message that starts "Dela AI could not finish". "There is nothing to review yet." is the start of a longer line on the card. The message that starts "This looks like it contains" is written by the server's sensitive data check (supabase/functions/api/app.ts and supabase/functions/api/lib/confidential/rules.ts), outside those four files.
- [x] Every number comes from settings and matches config/decisions.json (ai.credits.profile_audit 1, ai.credits.profile_audit_rewrite 1, profile_audit.questions_max 5).
- [x] Every category and section name matches this project ("Freelancer FAQs", "Dela AI: Profile and matching", as the other Profile guides).
- [x] Every screenshot shows the released version. On 2026-12-24 the four pictures were taken again with tools/help_shots.mjs from the code of commit 39e39f99, after fix 1 and fix 2, on the local test server. Each new file is the same as the stored one, byte for byte, so all four are kept and none is replaced. What they show is how the screen is now: the levels on the closed rows (Education reads "Missing" because its box is empty), the "High priority" mark, "DELA AI REWRITE" above "Your text now", the "Left out:" line, the grey lines that say what a button uses, the green note with "Undo", and "Save changes".
- [x] Section 1 is complete: the version, where it was released and the state of the switch are filled in.
