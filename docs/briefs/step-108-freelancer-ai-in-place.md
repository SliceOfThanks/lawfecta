# Feature brief: AI where freelancers work, and no Ask DELA page for them

Step: 108   Spec references: step 45 and 77 (Ask DELA), step 8a part B (the helpers), step 4 (proposals), step 69 and "Write an article" (community articles), step 99 (Help Center), step 13 (the guide's free answers)
Status: approved to build. Stacey 2026-12-04, after Claude's review of the freelancer Ask DELA page: "yes, remove it and build all the helpers." Built in acceleration mode: Claude answered its own questions (below).

## What the review found (2026-12-04)
- The freelancer Ask DELA page is the attorney page with parts removed. Its example and its one starting card ("Improve a process") speak to a law firm. A freelancer has no Library to work on. It spends their monthly DELA actions on a general chat.
- Its one use that belongs to Lawfecta is "How do I ..." answers from the Help Center guides. Home already answers those for free in its "Ask DELA" card (the guide, a daily number of free answers).
- Writing help already exists in place: "Get started" drafts the profile; "✦ Write with DELA" sits under the headline, summary, experience and education on the Profile page and on the live profile; "✦ Let DELA help with qualifications" and "✦ Check my proposal" on a proposal; "✦ Check this for me" on an agreement; "✦ Help me write a review"; "✦ Summarize" and "✦ Draft a reply" in messages.
- Missing: a whole proposal drafted from the gig, and help writing a community article. Correction to the review Claude gave Stacey in chat: help with each profile section is already built ("✦ Write with DELA"), so nothing new is needed there.

## Who
Freelancers on every freelancer plan, agency owners and agency team members. An agency that hires (it has its own Library, Projects and Talent) keeps Ask DELA, as an attorney does. Attorneys are not changed, except that the Help Center gets the question box too.

## What
1. **No "Ask DELA" page for freelancers.** The menu entry is gone for a freelancer and for an agency that does not hire. A link to the old page (/dela?tab=ask) opens the Help Center. Home's "Ask DELA" card stays: it is the free question box and DELA's next step for the member; its "Open Ask DELA" link is gone for them. A switch ("Ask DELA page for freelancers", off) brings the page back if Stacey changes her mind.
2. **"Ask DELA how something works" on the Help Center.** A question box at the top of the Help Center, for both sides. It gives the same free answers as Home's card (from the guides, the same daily number), so "How do I ..." has an obvious place.
3. **"✦ Draft my proposal with DELA"** on the proposal form of a gig. From the gig and the freelancer's own profile (and a few notes, if they type any) DELA drafts "What your price includes", "What it leaves out", "Schedule", "Your relevant qualifications" and "Note to the attorney". It never sets the price or the days. It fills only boxes that are empty; a box the freelancer already wrote in is left alone. Nothing is saved or sent.
4. **"✦ Draft an article with DELA"** in the "Your articles" card on the Profile page, for freelancers whose plan may write community articles. The freelancer gives a topic and a few points; DELA drafts a title and the article from those points and their profile. The draft shows in two boxes they can edit, with "Copy title" and "Copy article", and the existing button "Write an article on the Lawfecta website" opens the website's form to paste into. DELA does not publish anything.

Done looks like: a freelancer never meets a blank chat page that is not for them, and meets DELA at the three places where writing is hard: the profile, the proposal and the article.

## Where
- Menu of the freelancer workspace; https://www.lawfecta.co/dela?tab=ask (now opens Help).
- https://www.lawfecta.co/dela?tab=help, top of the page, card "Ask DELA how something works".
- A gig page of the freelancer (Work, open a gig), card "Your proposal", first thing in the form.
- https://www.lawfecta.co/dela?tab=profile, card "Your articles".
- Code: tabsFor, askBox, helpCenterView, proposalCard, articlesEditCard in app/dela-app.js; proposalHelp and articleDraft in supabase/functions/api/app.ts; prompts in lib/gigs/model.ts; migration 0230.

## When
The member clicks the button. Nothing runs by itself. A draft ends when the member edits, sends or leaves; drafts of articles are not kept by DELA.

## Why
Freelancers win work with a clear profile, a complete proposal and visible knowledge. Better proposals are easier for attorneys to compare and choose, which means more engagements. A page with no purpose costs trust and DELA actions.

## How it could go wrong
- **DELA invents a qualification, a tool or a result.** Both prompts use only the profile, the gig and the member's notes, as the qualifications helper does today. The form says "Check every word". The proposal still passes "✦ Check my proposal" and every check of sending.
- **DELA sets or hints a price.** The draft never touches "Total price" or "Days to deliver", and the prompt forbids amounts; an answer that names a dollar amount in a box loses that sentence.
- **A blank to fill in, such as [date].** A box whose draft holds a placeholder is left empty and the member is told what DELA could not write.
- **It overwrites what the freelancer wrote.** Only empty boxes are filled. The message says which boxes were kept.
- **Contact details or a plan to work outside Lawfecta in a draft.** Contact details are removed from every drafted text (the profile rule). The proposal's own conduct check still runs when it is sent.
- **Client information or sensitive data in the notes.** The same stop as everywhere the AI reads typed text: sensitive data is refused, likely client information asks first.
- **An article that reads as legal advice.** The prompt writes about how the work is done (operations, tools, process), never what the law is, and adds no statistics, case names or quotes the member did not give. The card says the article is theirs to check.
- **A freelancer whose plan may not write articles.** The draft button does not show; the card keeps its upgrade line. The server refuses the draft as well.
- **Someone on the attorney side calls the article or proposal route.** Refused: freelancers only.
- **Two clicks.** The button is disabled while DELA writes; the same request does not use DELA actions twice (the request key is the member, the gig or topic, and the notes).
- **No DELA actions left, or the AI is down.** The usual message; every box still works by hand.
- **An old bookmark or email link to the Ask DELA page.** It opens the Help Center with one line saying where DELA's help is now.
- **A member with a chat history on the old page.** The chats are kept in the database and show again if the switch is turned on. Nothing is deleted.
- **A hiring agency loses Ask DELA by mistake.** It keeps the page: the rule reads the same flag that gives it Library, Projects and Talent.
- **The free question box is used up.** It says so and points to the guides; the daily number is the existing setting.

## Help article
- New: "Draft a proposal with DELA" (freelancer, switch fl_writing_help, screen work).
- New: "Draft a community article with DELA" (freelancer, switch fl_writing_help, screen profile).
- Changed: "Ask DELA, start to finish", "What DELA is", the freelancer journey and the freelancer FAQ no longer send a freelancer to an Ask DELA page; they name the Help Center box and the writing buttons.

## Settings and switches it uses
- New switch fl_ask_page, "Ask DELA page for freelancers": off. On brings the page back.
- New switch fl_writing_help, "Writing help for freelancers (proposal and article drafts)": created off, set to everyone at release on Stacey's word ("build all the helpers").
- Existing: ai_generation, ai.credits.chat (one draft costs what one Ask DELA message costs, as "Write with DELA" and the qualifications helper do; no new number), guide.ai_replies_per_day (the free answers), bd.articles_plans and the article links (who may write), community.
- site.url in a database built from the migrations now reads https://www.lawfecta.co (the old test address is gone, Stacey 2026-12-04). The site's own value was already that.

## Questions to make it better (answered by Claude in acceleration mode)
1. Remove the page for good, or behind a switch? **Behind a switch that is off.** The result for members is the same, and going back needs no release.
2. Do agencies that hire keep Ask DELA? **Yes.** They plan and delegate work as a firm does.
3. Does Home's "Ask DELA" card stay for freelancers? **Yes.** It is free, it is short, and it carries DELA's next step. Only its link to the page goes.
4. Where do "How do I ..." answers go? **The top of the Help Center, plus Home as today.** One daily number for both.
5. Does the proposal draft set a price? **Never.** Price is the freelancer's decision and a wrong number costs them money or the job.
6. Fill boxes that already have text? **No, only empty ones.** No pop-up, nothing lost.
7. What does a draft cost? **The same as one Ask DELA message (ai.credits.chat), nothing on the member's own key.** No new number to approve.
8. Does DELA publish the article? **No.** Articles are written on the website's own form (Stacey's earlier choice); DELA drafts and the member pastes.
9. Who sees the article button? **Freelancers whose plan may write articles.** Others keep the upgrade line; a draft they cannot publish would waste their DELA actions.
10. A helper for profile sections? **Already built** ("✦ Write with DELA"). Nothing added.
11. A helper for Community discussions ("Start a topic")? **Not now.** Discussion posts are short; revisit if members ask.
12. Keep "Use Ask DELA to plan your work" in the freelancer guides? **No.** The guides name the Help Center box and the writing buttons.

## Success looks like
Freelancer login:
- The menu has no "Ask DELA". /dela?tab=ask opens the Help Center.
- Home's "Ask DELA" card answers a question for free and has no "Open Ask DELA" link.
- The Help Center has "Ask DELA how something works" at the top and answers "How do I send a proposal?".
- On an open gig, "✦ Draft my proposal with DELA" fills the empty boxes, leaves the price and days empty, and leaves a box the freelancer typed in as it was. "Send proposal" still works.
- On Profile, "Your articles" has "✦ Draft an article with DELA"; a topic and two points give a title and an article; "Copy article" copies it. A freelancer on a plan that may not write sees no draft button.
- Notes with a Social Security number are refused.
Attorney login:
- "Ask DELA" is in the menu and works as before. The Help Center has the question box.
Agency that hires: "Ask DELA" is in the menu.
Owner: Switches shows the two new switches; turning "Ask DELA page for freelancers" on brings the page back for a freelancer.

## Step 108b, 2026-12-09: fixes after the check on the site
Stacey's ChatGPT check passed ten items and was blocked on two. Both came from the login used: the whole check ran on the owner account's Freelancer workspace, whose profile is not finished or verified. Stacey 2026-12-09: no more tests from her; Claude debugs, tests and releases end to end.
- Claude ran the blocked steps on the site itself with the two test accounts (a short test session made in the database, ended afterwards): the proposal draft with the real AI filled all five parts with no price, no days and no contact details; a Social Security number in the notes was refused; the Help question box answered and counted one free answer; the article draft was refused for a plan that may not write and for an attorney.
- Fixed: a proposal draft no longer tells the attorney what the freelancer lacks (seen in the real draft); gaps go to DELA's questions for the freelancer.
- Fixed: a freelancer whose profile is not ready, opening a gig link, reads "You cannot open gigs yet ..." with "Finish my profile", in place of "This gig is not available to you."
- Fixed: a member with two workspaces sees the Attorney / Freelancer switch in the top bar from 600px wide (it showed only from 900px; on a phone it stays under More).
- Fixed: when the guide's answer in the Help Center says "use the button below", the button is there.
- Still not seen with the real AI: the article draft, because no test account has a website plan that may write articles (PILOT_CHECKS 108-2).


## Step 108c, 2026-12-09: one Help Center guide to every freelancer helper

Stacey 2026-12-09: "We do need to create a section for the help center on these freelancer helpers so they know: what they are, what they do, when to use them, how to use them."

- Who: freelancers, and agency leads working on the freelancer side.
- What: one guide, "DELA's AI helpers for freelancers" (docs/help/articles/freelancer/dela-helpers-for-freelancers.md), listing every helper a freelancer has: "✦ Write with DELA" on the profile, the three proposal helpers, "✦ AI tools" in a conversation, "✦ Check this for me" on an agreement, "✦ Help me write a review", "✦ Draft an article with DELA" and the question box on the Help page. For each: what it is, what it does, when to use it, how to use it, the rules and what the messages mean.
- Where: Help, under "For freelancers", before the two detailed guides (proposal draft, article draft), which it links to.
- When: shown while the switch fl_writing_help is on for the member, as the two detailed guides are.
- Why: the helpers sit on seven different screens, and a freelancer who lost the Ask DELA page needs one place that says where everything is.
- How it could go wrong: a button is renamed and the guide goes stale (the seed check refuses a bold name in the steps that the app does not have); a helper is off for a member while the guide still lists it (the guide says a button may be missing and why).
- Questions, answered by Claude in acceleration mode:
  1. One guide or one per helper? **One guide**, with the two detailed guides kept and linked. A list in one place is what was asked for.
  2. A new group heading in the Help Center? **No.** The guide sits in "For freelancers"; a new heading is a screen change that is not needed for this.
  3. Change the two existing guides to link back? **Not now.** They already sit next to it in the list.
- No code change, no new number, no new switch. Migration 0242_help_freelancer_helpers (help wave 10) adds the one article.
