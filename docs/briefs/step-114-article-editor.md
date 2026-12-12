# Feature brief: write and edit community articles inside DELA

Step: 114   Spec references: step 69 (articles on the profile), step 83 (the Blog page), step 108 (Draft an article with DELA), 0210 (who may write)
Status: built in acceleration mode. Stacey 2026-12-10: "for articles it goes to account but they are never supposed to go to BD backend. It should not go to this link, it should go to an editor WYSIWYG on screen so they can create and edit an article (similar functionality to the profile WYSIWYG editor, to add images, embed videos, add headings, bold, etc)". Claude answered the questions below with its recommendations.

## Who
Freelancers (and agency owners on the freelancer side) whose plan may write community articles: the same rule as today (settings bd.articles_plans and bd.articles_no_bd_plans, function dela_article_links). Everyone else still sees which membership adds articles and the upgrade button.

## What
A member writes, edits, publishes, takes down and deletes their community articles on a DELA screen, with a formatting bar like the profile editor: bold, italic, heading, subheading, bulleted and numbered lists, pictures and videos (YouTube, Vimeo, Loom). They never open the website's member area (/account/...).
Done: the article is published on the Lawfecta website as a Community Article (so it stays on the public article pages and the Blog), shows on their profile under Articles with its headings, pictures and videos, and they can change it later from DELA.

## Where
- Profile page (https://www.lawfecta.co/dela?tab=profile), "Public profile" part, the "Your articles" card: "Write an article" and the list of the member's articles (Edit, Take down, Publish again, Delete).
- The article editor opens on the Profile page (address /dela?tab=profile&article=new, or &article=<id>).
- The Articles tab of the member's own profile page: "Write an article" and "Manage my articles" open the same DELA screens.
- On the website: DELA creates and updates the post through the website's API (POST /api/v2/data_posts/create, PUT /api/v2/data_posts/update), post type bd.articles_data_id (15, Community Article).

## When
Any time. Opening the card the first time reads the member's existing articles from the website and copies them into DELA, so articles written on the website before this release can be edited in DELA too.

## Why
The website's member area is hidden from members (DELA replaced the dashboard); sending members there breaks the experience. Articles help freelancers show attorneys what they know, which leads to hiring.

## How it could go wrong
- The website does not answer when publishing: the article is kept in DELA as a draft with the message "Saved in DELA as a draft. The Lawfecta website did not answer, so it is not published yet. Try Publish again in a few minutes." Nothing is lost.
- Two clicks on Publish: one request id per open editor; the same request is saved once and published once.
- The article was changed in another tab: version check, "This article changed somewhere else. Close it and open it again."
- Contact details in the article: removed before saving, as on the profile, with the same note. Sensitive data: the public text check stops the save.
- Links: not offered (a link is a way to send people off Lawfecta). Videos only from YouTube, Vimeo and Loom, by their real addresses.
- Pictures: PNG or JPG, size from articles.picture_max_kb, count from articles.max_pictures. They are public, because the article is public on the website. They are served by DELA's server at a long random address and only for pictures of an article.
- Plan ends: the editor and Publish refuse (articles_plan_needed); published articles stay on the website as the website decides today.
- HTML or script typed into the article: the server builds the website's HTML itself from DELA's marks and escapes every word, so nothing a member types becomes code on the website.
- Someone else's article id: every route checks the author.
- Delete: the article is taken off the website (post status Draft, so the website keeps it hidden) and removed from DELA's list. DELA does not erase the website's post.

## Help article
"Write a community article in DELA" (freelancer, switch article_editor), and "Draft a community article with DELA" revised: the draft goes straight into the editor with "Use this draft".

## Settings and switches it uses
- Switch article_editor (Access list at release; Stacey opens it to Everyone after her check). Off: the old website buttons stay.
- articles.max_chars (20000), articles.max_pictures (10), articles.max_videos (5), articles.picture_max_kb (5120).
- Existing: bd.articles_data_id, bd.articles_plans, bd.articles_no_bd_plans, site.url, BD_API_KEY.

## Questions to make it better (answered by Claude, acceleration mode)
1. Where is the article kept? **DELA keeps the article and publishes it to the website as a Community Article**, so the website's public article pages, the Blog page and search engines keep working, and DELA can open it again for editing.
2. Which formatting? **Bold, italic, heading, subheading, bulleted list, numbered list, picture, video.** The profile bar plus subheading and video.
3. Links in the text? **No.** A link is a way to take people off Lawfecta and the profile rule removes contact details. Videos are allowed from YouTube, Vimeo and Loom only.
4. Drafts? **Yes.** "Save draft" keeps it in DELA only; "Publish" puts it on the website; a published article is changed with "Publish changes".
5. Delete? **Taken off the website (hidden as a Draft there) and removed from the member's list.** The website's post is not erased, so a mistake can be put back by the Lawfecta Team.
6. Articles written on the website before this release? **Copied into DELA the first time the card opens**, with headings, lists, bold and italic kept. Pictures from the website's own address are kept; other pictures are dropped.
7. Topic? **Yes, a "Topic" list** read from the website's own list for Community Articles, when the website gives one. Optional.
8. A cover picture for the website's list pages? **Not in this release.** The website's API may or may not copy a picture from an address; this needs one real test first (pilot check 114-3).

## Success looks like
- A freelancer whose plan may write sees "Write an article" in "Your articles", writes a title, a heading, a bold word, a list, a picture and a YouTube video, publishes, and sees it on their profile under Articles with the formatting, picture and video.
- The same article opened again from the list, changed and published again, shows the change.
- "Take down" hides it from the profile; "Publish again" brings it back; "Delete" removes it from the list.
- Contact details typed in are removed with a note. Sensitive data stops the save.
- No button in the card or the Articles tab opens the website's /account pages.
- A freelancer on Free sees the plan line and the upgrade button, and the routes refuse.
