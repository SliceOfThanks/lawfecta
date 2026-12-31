# Feature brief: Community's "Articles" tab shows the Lawfecta blog

Step: 155   Spec references: step 83 (the master pages, the Blog list), step 144 (the new Community)
Status: questions answered (acceleration mode), built 2026-12-31

Stacey 2026-12-31: "determine how we can move articles to the word blog and have it be the Lawfecta blog articles, not member articles", then "for this specific section, can we just replace these articles", then "I want to just be able to have these blog articles load for brilliant directories directly on this page", and for the audience buttons of the website's blog page: "Are we able to have this toggle available?". "We are only touching this tab."

## Who
Attorneys and freelancers (agency owners and members with them) on every plan that can open Community's "Articles" tab today. The rule for who may open it does not change (dela_master_may, page "blog").

## What
The "Articles" tab of Community lists the articles of the Lawfecta blog (www.lawfecta.co/blog), newest first, in place of the community articles written by freelancers. A member picks an audience ("All articles", "Attorneys", "Freelancers", "Agencies") and a topic, and opens an article on the website in a new tab.

Community articles are not touched. They stay on each freelancer's profile ("Articles"), the article editor is unchanged, and their copy in Dela AI (bd_posts, kind "article") keeps running for a later page that shows all of them.

## Where
Dela AI, Community, the tab "Articles" in the row of links (the tab is called "Blog" in the older Community, where the switch community_hub is off). Nothing else: the Overview panel "Professional articles", the Community search, Events, Discussions, Learning and Member Vault are as they were.

## When
Each time a member opens the tab, the server asks the website for the published posts of the blog's post type (setting bd.blog_data_id, 14 = "Website Blog Article") and sends them to the page. Nothing is stored, so a new article, an edit or an unpublished article shows the next time the tab opens.

## Why
The blog is Lawfecta's own writing for members, sorted by audience. Members read it without leaving Dela AI's menu, and Lawfecta gets its articles in front of members who never open the public website.

## How it could go wrong
- The website does not answer: the tab says so and links to the blog. No saved copy is shown (Stacey asked for a live read).
- No article, or none for the chosen audience and topic: a plain line says so.
- An article with no audience keyword shows under "All articles" only, as on the website.
- A draft, an unpublished article or one dated in the future is never listed.
- An article whose address the website does not give in a usable form opens the blog's first page. A link is only ever built on the site's own address (setting site.url), never taken from the post.
- A member article can never show in this list: only rows of the blog's post type are kept, and the test proves it.
- The website's key stays on the server. The page never calls the website's API.
- Many members opening the tab in the same minute: each opening is one request to the website. Fine at today's traffic; a short hold on the server is the answer if the website starts refusing requests.
- The Overview panel "Professional articles" still lists member articles and its "Browse all" link opens the tab, which now lists the blog. Left as it is on Stacey's word ("only touching this tab"). A member article opened from that panel still opens inside Dela AI.
- Switch off: the tab is exactly what it was.

## Help article
"Articles from the Lawfecta blog in Community" (docs/help/articles/everyone/community-blog.md), audience everyone, switch community_blog. The guide "Community" (community-hub) keeps its text for members who have the switch off; it is brought in line when the switch goes to Everyone.

## Settings and switches it uses
- Switch community_blog (new, off).
- bd.blog_data_id (new, 14): the website post type of the blog. 0 closes the list.
- community.blog_path (new, "blog"): the folder of the blog in an article's address.
- site.url and the rule dela_master_may, as before. bd.articles_data_id (15, community articles) is not changed.

## Questions to make it better
Answered by Claude in acceleration mode; Stacey can ask for a revision.
1. Read an article inside Dela AI or on the website? On the website, in a new tab. Blog articles run to about 24,000 characters with headings and a video; Dela AI's reader shows plain text.
2. Which audience opens first? "All articles" for everyone, as on the website's blog page.
3. The Overview panel and the Community search? Not touched (Stacey: "We are only touching this tab").
4. Keep a saved copy to show when the website is down? No. Stacey asked for a live read, not the hourly copy.
5. Filter on the server or on the page? On the page. The blog has 12 articles, so the page gets them all once and the buttons answer at once.
6. Are contact details taken out of the text, as for member articles? No. These are Lawfecta's own articles, and only a short opening is shown.

## Success looks like
One login, the owner (Attorney and Freelancer workspaces): docs/tests/step-155-community-blog-check.md.
- "Articles" lists the blog's articles with the line "Articles from the Lawfecta blog, newest first."
- The four audience buttons and the "Topic" box filter, alone and together, and the count follows.
- "Read the article" opens the article on www.lawfecta.co/blog in a new tab.
- Both workspaces show the same list.
- The freelancer's own "Articles" on the Profile page and the Overview panel "Professional articles" are unchanged.
