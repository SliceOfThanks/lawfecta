# Feature brief: add, change and remove promotions inside DELA

Step: 112b   Spec references: step 112 (promotions on the Profile and the Promotions tab), step 114 (the article editor, the same way of saving a post to the website)
Status: built in acceleration mode. Stacey 2026-12-11, after step 112 sent members to the website's own pages: "its supposed to be on the main site not in /account - we have a hard rule that all on platform post types needs to be built into /dela." Then: "yes build, debug, and approve as much as needed without my approval and release and deploy". Claude answered the questions below with its recommended choice.

## Who
Freelancers and agency owners (the freelancer side) whose plan may add promotions: Pro and Business in DELA (bd.promotions_plans), and a website plan that is not on bd.promotions_no_bd_plans (dela_promotion_links, step 112). Everyone else sees which membership adds promotions and the upgrade button. Attorneys only see promotions.

## What
A freelancer adds a promotion (title, what attorneys get, an optional code, an end date) in a DELA form, changes it and removes it, without ever opening the website's member area (/account/...). DELA saves it to the Lawfecta website as a Promotion post (post type 7), so the website's public pages and DELA's Promotions tab, Overview and Promotions page all show the same promotion.

## Where
- Profile page (https://www.lawfecta.co/dela?tab=profile), "Public profile" part, the "Your promotions" card at the bottom: "Add a promotion", the list "My promotions" with "Edit" and "Remove", and "See my promotions on my profile".
- The form opens as a panel on the right of the page ("Add a promotion" or "Change promotion").
- The Promotions tab of the member's own profile page (while editing): "Add a promotion", and "Edit" and "Remove" under each promotion.
- On the website: POST /api/v2/data_posts/create and PUT /api/v2/data_posts/update, post type bd.promotions_data_id (7).

## When
Any time. A saved promotion shows at once: DELA reads the member's promotions from the website on every page load.

## Why
The website's member area is hidden from members; sending them there breaks the experience and Stacey's rule. Promotions give attorneys a reason to invite a freelancer now.

## How it could go wrong
- Two clicks on Save: one request id per open form (table promotion_requests); the second click waits, and the same request later answers "done" without a second post.
- The website does not answer: nothing is saved, the request is let go, and the member is told to try again. A create whose answer was lost still counts as done, so a second click never makes a copy.
- Someone else's promotion id: every change and removal checks that the post belongs to the member and is a Promotion.
- The Team took a promotion down on the website: it leaves the member's list and cannot be put back up from DELA.
- Contact details in the title or text: removed before saving, with a note. Sensitive data: the save stops. Client details: the member must confirm there are none, as on the profile.
- HTML typed in: every word is escaped; the website gets plain paragraphs.
- Dates: an end date is required, from today up to promotions.max_days ahead. A day that does not exist is refused.
- Too many: promotions.max_current current promotions at a time.
- Plan ends: adding and changing refuse (promotions_plan_needed); removing still works on any plan.

## Help article
"Add a promotion to your profile" (freelancer, switch fl_promotions), revised for the form (wave 30, migration 0321).

## Settings and switches it uses
- Switch fl_promotions (Access list; Stacey opens it to Everyone after her check).
- New: promotions.title_max (100), promotions.text_max (600), promotions.code_max (30), promotions.max_days (365), promotions.max_current (5).
- Existing: bd.promotions_data_id, bd.promotions_plans, bd.promotions_no_bd_plans, site.url, BD_API_KEY. The settings bd.promotions_write_path and bd.promotions_manage_path from step 112 are no longer used by any screen.

## Questions to make it better (answered by Claude, acceleration mode)
1. Where is the promotion kept? **On the website only.** DELA keeps no copy, only the request ids that stop double posts. A promotion has four short fields and no pictures, so a DELA copy (as articles have) would only add a second record that can drift.
2. Which boxes? **Title, What attorneys get, Code (optional), End date.** The same four the website's Promotion post shows today.
3. Is the end date required? **Yes,** up to 365 days ahead, so no offer stays up forever.
4. How many at a time? **Up to 5 current promotions.** Ended and removed ones do not count.
5. What does Remove do? **Hides the promotion on the website (status 0),** so the Lawfecta Team can put back a mistake. DELA never erases the website's post. The member confirms on the page, not in a browser pop-up.
6. Can an ended promotion be edited? **No, only removed.** The member adds a new one instead, so attorneys see a fresh date.
7. Formatting in the text? **No.** Plain paragraphs; a promotion is two or three lines.
8. Should Team review apply, as for articles? **No.** Promotions go live at once, as they did on the website. The Team can take one down on the website, and DELA respects that.

## Success looks like
- A Pro freelancer clicks "Add a promotion", fills the four boxes, saves, and sees it at once in "My promotions" and on the Promotions tab; an attorney sees it on the profile.
- "Edit" changes the same post; "Remove" takes it off the profile and the website.
- No button anywhere opens /account/promotions.
- A Free or Plus freelancer sees the plan line and the upgrade button, and the routes refuse.

## AI review (issue 57, e289969..6d9d0b1) and what was done
- Edit could bring back an ended promotion past the limit of 5: the server now refuses a change to an ended promotion (promotion_ended). Tested.
- The title went to the website without its angle brackets removed: they are removed now. Tested with a script tag.
- A lost answer from the website could lead to a second copy: after a failed create, DELA reads the member's posts and counts a new post with the same title as done; the browser keeps the same request id after a lost connection. Tested with a website that makes the post and then times out.
- Two tabs could pass the limit together: one save per member at a time (dela_promotion_claim takes a lock and answers "other" while another save runs). Tested.
- In a US evening the server's UTC day refused today's date: the browser sends the member's own day, believed when it is within one day of the server's. Tested.
- Limit numbers typed into the browser as a fallback: removed; the form reads the limits from the server before it opens.
- One "no client information" answer covered later saves: it now covers one save, and any change to a box clears it. The client details question is tested on the server.
- Attorneys received the website's post number of each promotion: only the member on their own page gets it now. Tested.
- The check file used a fixed end date: it now picks tomorrow's date (the test offer leaves the attorneys' Promotions page the day after).
- The double click test waited a fixed time: it now waits until the first click reached the website.
- Remove when the website is down, with the switch off, and on a non-promotion post: tested.
- The live server deploys in step 112 (versions 219 to 221): this release deploys the api from a commit that contains the site's e289969, so every chat's server code that was released is in it.
- The five promotions.* numbers are Claude's suggestions (acceleration mode); Stacey confirms or changes them in the Decision Sheet (section Promotions). They are settings: no code change is needed.
