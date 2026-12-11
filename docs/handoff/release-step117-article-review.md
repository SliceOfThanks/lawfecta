# Release hand-off: Team review of community articles, version step 117

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in DELA.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the Lawfecta Team reviews community articles before they go live
- Version: step 117
- Where: Live (www.lawfecta.co)
- For: freelancers (and agency owners on the freelancer side) who write community articles in DELA's article editor
- Switch: article_editor (the editor from step 114), on "Everyone" since 2026-12-11. The editor and this article now show to every freelancer whose membership includes community articles. The review itself follows the setting "Lawfecta Team reviews community articles before they go live" (articles.review), on.
- In short: When a freelancer clicks "Publish", DELA sends the article to the Lawfecta Team instead of putting it live. It shows as "Waiting for review" until the Team approves it on the website, then as "Published". Changes to a published article are checked again. The "Topic (optional)" list is the website's own list of topics.
- Page: Profile, card "Your articles" (https://www.lawfecta.co/dela?tab=profile). The editor: https://www.lawfecta.co/dela?tab=profile&write=new

## 2. Summary of changes
- Articles to create: 0
- Articles to revise: 1
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

## 3. Articles to create
None.

## 4. Articles to revise

### Write a community article in DELA
- Category: Freelancer FAQs
- Section: DELA: Profile and matching
- File in this project: docs/help/articles/freelancer/write-a-community-article.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/adoring-sagan-66twih/docs/help/articles/freelancer/write-a-community-article.md)
- Why: articles now go to the Lawfecta Team for review before they go on the website, and show "Waiting for review" in DELA until then.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| Summary line | Write, format and publish community articles on a DELA screen, with headings, pictures and videos. DELA puts them on the Lawfecta website and on your profile under Articles. | Write, format and publish community articles on a DELA screen, with headings, pictures and videos. The Lawfecta Team checks each article before it goes on the Lawfecta website and on your profile under Articles. |
| What it is, last two sentences | When you click **Publish**, DELA puts the article on the Lawfecta website and on your profile under Articles. You never need the website's own member pages. | When you click **Publish**, DELA sends the article to the Lawfecta Team. They check it, and once they approve it, it shows on the Lawfecta website and on your profile under Articles. You never need the website's own member pages. |
| How to use it, step 3 | 3. Type a **Title**. If the list is there, choose a topic under **Topic (optional)**. | 3. Type a **Title**. If the list is there, choose a topic under **Topic (optional)**. The topics are the Lawfecta website's own list of article topics. |
| How to use it, step 8 | 8. Click **Publish** to put it on the Lawfecta website and on your profile, or **Save draft** to keep it in DELA only. | 8. Click **Publish** to send it to the Lawfecta Team, or **Save draft** to keep it in DELA only. The article shows as **Waiting for review** in your list. |
| How to use it, step 9 (new step; the old step 9 becomes step 10) | (none) | 9. Once the Lawfecta Team approves it, it shows as **Published**, and it is on the Lawfecta website and on your profile. Open **Your articles** again to see the new status. |
| How to use it, step 10 (was step 9) | 9. To change an article later, go back to **Your articles**, click **Edit** next to it under "My articles", make the change and click **Publish changes**. | 10. To change an article later, go back to **Your articles**, click **Edit** next to it under "My articles", make the change and click **Publish changes**. The Lawfecta Team checks your changes too, so the article shows as **Waiting for review** again until they approve them. |
| The goal | Your article is published on the Lawfecta website and shows on your profile under Articles, with its headings, pictures and videos. | The Lawfecta Team approves your article, and it is published on the Lawfecta website and shows on your profile under Articles, with its headings, pictures and videos. |
| Rules and common mistakes, last bullet (one new bullet before it) | - If the Lawfecta Team changes your article on the website, DELA takes in their version. If they take it down, it shows as **Held by the Lawfecta Team** and only the Team can put it back up. | - While an article is **Waiting for review**, it is not on the website or your profile. You can still change it, take it down or delete it.<br>- If the Lawfecta Team changes your article on the website, DELA takes in their version. If they take it down or do not approve it, it shows as **Held by the Lawfecta Team** and only the Team can put it back up. |
| If something goes wrong, the bullet about the Team (one new bullet after it) | - **"The Lawfecta Team took this article down or changed it on the website":** only the Team can put it back up. Ask the Lawfecta Team if you have questions. | - **"The Lawfecta Team took this article down or did not approve it on the website":** only the Team can put it back up. Ask the Lawfecta Team if you have questions.<br>- **The article stays on Waiting for review:** the Lawfecta Team has not checked it yet. Look again later. Ask the Lawfecta Team if it waits more than a few days. |

Steps added or removed: step 9 added (full text in the table above). The old step 9 is now step 10, with one sentence added.

## 5. Articles to remove
None.

## 6. Articles to move or rename
None.

## 7. Annotated screenshots
None.

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version of this feature (step 114, 7c774c0). The other changes in that range (the profile articles of steps 115 and 116) belong to their own hand-off documents.
- [x] Every button and box name matches the screen (app/dela-app.js).
- [x] Every number comes from settings and matches config/decisions.json (no number changed).
- [x] Every category and section name matches this project.
- [x] No screenshots.
