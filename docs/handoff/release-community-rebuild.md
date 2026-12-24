# Release hand-off: the Community rebuild, version Community rebuild (open to everyone)

Written 2026-12-24. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: the Community rebuild, in three parts. Part 1: the new Community with managed discussions (steps 144 and 145). Part 2: Resources and the Marketplace (step 146). Part 3: the Member Vault (step 147).
- Version: Community rebuild (open to everyone). Release records 75 (step 144), 76 (steps 145 to 148) and 78 (community fix 1, commit ebde56503ddc9a7b4b9fac86a7fdd28abe7719a6).
- Where: Live, on Lawfecta (www.lawfecta.co), for every member.
- For: attorneys, freelancers and agencies. The Marketplace is for attorneys only. Each member sees the Member Vault of their own workspace.
- Switch: community_hub, community_market and community_vault. All three were set to everyone on 2026-12-24, after two agent checks passed (53 of 53 steps, and 62 steps with no failure).
- In short: Community has a new page with a search box and a row of links: "Overview", "Discussions", "Articles", "Learning", "Marketplace" (attorneys only) and "Member Vault". Members ask and answer in spaces that say who reads them, with labels, replies to one reply, images, "Mark as the answer" and "Report". "Learning" holds "Resources" (the page "Resources & templates", published by Lawfecta) and "Events". Attorneys browse "Member Services" and "Member Promotions" under "Marketplace". The "Member Vault" shows member benefits inside Dela AI: one vault for attorneys, one for freelancers and agencies.
- Page: Community, https://www.lawfecta.co/dela?tab=community
- Not included: "My Programs" and its tools (step 148, the article "community-programs", switch community_programs) stay with the Lawfecta Team. "Courses & Products" (step 150) is not released. Make no change for either in the outside knowledge base yet. The Profile audit was released separately and has its own hand-off document.

## 2. Summary of changes
- Articles to create: 3
- Articles to revise: 0
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 9 to add. 2 of them should be retaken when convenient (section 7).

## 3. Articles to create

### The new Community: ask, answer and find discussions
- Category: Platform Overview. In the Help Center inside Dela AI the article is in the group "For every member" (audience: everyone).
- Section: Getting started with Dela AI, the section that holds the article "Community". This project's section list for the outside knowledge base does not name this new article yet, so it is placed with "Community", the article about the same page.
- Place in the order: sort 21, right after "Community" (sort 20) and before "Resources and the Marketplace in Community"
- For: attorneys, freelancers and agencies
- File in this project: docs/help/articles/everyone/community-hub.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/help/articles/everyone/community-hub.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=community-hub
- Summary line: Community has an Overview, discussions grouped into spaces, articles and events. Search, filter by label, "Needs an answer" or "Solved", reply to one reply, add an image, edit your own posts and mark the reply that answered your question.
- Shown in Dela AI when: the switch community_hub is on for the member (on for everyone since 2026-12-24)
- Pictures: each line in the text that starts with an exclamation mark and names a file (for example "shot:community-hub/1.png") marks where a screenshot from section 7 goes. Put the picture there and leave the line itself out.

## What this guide covers
How to find a discussion, ask a question in the right space with a label, reply to the discussion or to one reply, add an image, fix your own post and mark the reply that answered you.

## What it is
**Community** opens from the menu. At the top is a search box and a row of links: **Overview**, **Discussions**, **Articles** and **Events**. Discussions are grouped into spaces. Each space says who reads it:

- "Everyone": all Lawfecta members.
- "Attorney Room": attorneys only.
- "Freelancer Lounge": freelancers and agencies, the whole agency team included.
- "Agency Owners Lounge": agency owners only.
- "Help with Lawfecta": product questions and peer support.

You see only the spaces that are open to you. A discussion can carry one label, such as "Delegation" or "Tools and software", so you can filter a space by topic. The Lawfecta Team can pin a discussion to the top of its space (it shows "Pinned") and can close one (it shows "Closed"). An attorney's name shows as a first name and last initial. A freelancer's name shows as it does on their profile.

## Why you would use it
You get answers from people who do the same work, you can tell open questions from answered ones, and your own answers show other members what you know.

## How to use it
1. Open **Community** in the menu. The **Overview** shows recent discussions, the newest articles, your spaces on the right and the next event.
![The Overview of Community](shot:community-hub/1.png)
2. To ask, click **Ask the Community**. Under **Choose a space**, pick the space and read the line below it: it says who reads your post. Under **Label (optional)**, pick the topic if one fits. Write the title and the details, then click **Post discussion**.
![The "Ask the Community" pop-up](shot:community-hub/2.png)
3. To browse, click **Discussions**. Pick a space in the row of buttons. Use **Search this space**, the label list next to it (it starts on "All labels"), or the buttons **Latest**, **Needs an answer** and **Solved**. **New discussion** starts one in the open space.
![Discussions, with the spaces and the filters](shot:community-hub/3.png)
4. Click a title to open the discussion. To answer the whole discussion, write under "Your reply" at the bottom and click **Post reply**.
5. To answer one reply, click **Reply** under it. A box opens right there: write and click **Post reply**. Your answer sits under that reply, set in from the left. When a reply has several answers, they are folded: click the line under it, for example "Show 3 replies", to open them.
6. To show an example, click **Add image** under the box you are writing in. Tick "This image shows no client or sensitive data" first, then choose a JPG or PNG. Blur or crop anything that names a client before you choose it. "Remove" under the small picture takes it out before you post.
7. When a reply answers your question, click **Mark as the answer** under it. The discussion then shows "Solved", and the member who wrote the reply is told.
![A discussion with a reply and answers under it](shot:community-hub/4.png)
8. To fix your own post or reply, click **Edit** under it, change the words and click **Save changes**. It then shows "Edited". On your own discussion you can change the label there too.

## The goal
Your question sits in the right space, gets a reply, and shows "Solved" once you have marked the answer.

## Use it to full capacity
- Open "Needs an answer" now and then: a discussion there has no reply yet, and a good first answer is noticed.
- The search box at the top searches discussions (titles, text and replies) in your spaces, and articles.
- "Edit" keeps your post current. Use it for a typo or to add what you learned, not to change the question after people answered.
- "Not the answer" under a marked reply takes the mark back, so you can choose a better one.
- Pick a label when you post. Members who filter a space by that label find your question faster.
- A pinned discussion sits first in its space. The Lawfecta Team pins what most members should read.

## Rules and common mistakes
- Do not include confidential client information or case identifiers. Sensitive data never goes in Dela AI.
- Email addresses, phone numbers and links are taken out before a post or an edit is saved.
- Only the member who started a discussion, and the Lawfecta Team, can mark the answer.
- You can edit your own posts only. The Lawfecta Team keeps the earlier wording of an edited post.
- The Agency Owners Lounge is for the owner of an active agency. Managers and team members use the Freelancer Lounge.
- An image is a JPG or PNG. Each post takes a limited number of images of a limited size; the line under "Add image" shows both. No documents: those stay in your firm's own storage.
- An image must not show a client's name, a case number or any sensitive data. The Lawfecta Team can remove an image and tells you why.
- A closed discussion can be read and takes no new replies or edits. Its reason shows at the top. To continue, start a new discussion.
- There is a daily number of new discussions, replies, edits and images for each member.
- A member the Lawfecta Team has put on hold cannot post, reply, edit or mark an answer.

## If something goes wrong
- **"That is not there any more, or this space is not open to you."** The discussion was removed, or it is in a space for another kind of member.
- **"Write a title of 3 to 160 letters."** Add a title before you click "Post discussion".
- **"That looks like sensitive data."** Take out the number, password or other sensitive data and post again.
- **"The Lawfecta Team closed this discussion."** Read the reason on the same line. Start a new discussion to continue.
- **"Tick the box first: the image must show no client or sensitive data."** Tick "This image shows no client or sensitive data" under "Add image", then choose the image again.
- **"Choose a JPG or PNG image."** The file is another kind, such as a PDF, WebP or HEIC. Save it as a JPG or PNG, or take a screenshot of the part you want to show.
- **You do not see "Mark as the answer":** you did not start that discussion, or it has no reply yet.
- **Something looks wrong in a post:** click "Report" under it, write the reason and click "Send report". The Lawfecta Team reads every report.

## Related
- [Keeping work on Lawfecta](help:off-platform-rule)
- [Sensitive data](help:sensitive-data)

### Resources and the Marketplace in Community
- Category: Platform Overview. In the Help Center inside Dela AI the article is in the group "For every member" (audience: everyone).
- Section: Getting started with Dela AI, the section that holds the article "Community". This project's section list for the outside knowledge base does not name this new article yet, so it is placed with "Community", the article about the same page.
- Place in the order: sort 22, right after "The new Community: ask, answer and find discussions" and before "Member Vault: your member benefits in Community"
- For: attorneys, freelancers and agencies for Resources; attorneys only for the Marketplace
- File in this project: docs/help/articles/everyone/community-market.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/help/articles/everyone/community-market.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=community-market
- Summary line: Community has "Resources & templates", a catalog of guides, checklists and templates published by Lawfecta, with search and a category filter. Attorneys also get "Marketplace", with the services and promotions of Lawfecta freelancers and agencies.
- Shown in Dela AI when: the switch community_market is on for the member (on for everyone since 2026-12-24)
- Pictures: each line in the text that starts with an exclamation mark and names a file (for example "shot:community-market/1.png") marks where a screenshot from section 7 goes. Put the picture there and leave the line itself out.

## What this guide covers
How to find and open a resource in Community, and, for attorneys, how to browse member services and promotions in the Marketplace.

## What it is
The row of links at the top of **Community** has two groups that open a short menu.

- "Learning" holds "Resources" and "Events". The Resources page is called "Resources & templates". Everything on it is curated and published by Lawfecta. A resource is a link that opens in a new tab or a file you download. You see the resources meant for your side: attorneys, freelancers and agencies, or everyone.
- "Marketplace" is for attorneys. It holds "Member Services" and "Member Promotions": the services and the active offers that Lawfecta freelancers and agencies published on their profiles. These are the same listings as the Services and Promotions pages under Talent, shown inside Community.

Freelancers and agencies do not have the Marketplace. Their services and promotions come from their own profile.

## Why you would use it
Resources give you a checklist or a template to start from. The Marketplace shows attorneys what freelancers offer and what it costs before a conversation starts, without leaving Community.

## How to use it
1. Open **Community** in the menu. In the row of links, click **Learning**, then **Resources**. Attorneys also see **Marketplace** in the same row. On the Overview, the card **Recommended resources** shows the first resources, and **View all** opens the full page.
![The row of links with "Learning" open](shot:community-market/1.png)
2. On "Resources & templates", type in the search box at the top or pick a category in the list next to it (it starts on **All categories**). Each card shows the category, the format (for example "Checklist" or "Guide") and whether it is a link or a file.
![Resources & templates, with the search box and the category list](shot:community-market/2.png)
3. Click **View resource** on a card. In the pop-up, click **Download resource** for a file or **Open resource** for a link. A file starts to download. A link opens in a new tab.
![The pop-up of one resource](shot:community-market/3.png)
4. Attorneys: click **Marketplace**, then **Member Services**. Search, pick a category or change the order. Click **View service** on a card to read who the service is for and its price, then **View profile** to open the freelancer's profile.
5. Attorneys: click **Marketplace**, then **Member Promotions**. Each card shows the offer, its code if it has one, and the day it ends. Click **View promotion**, then **View profile** to reach the freelancer.

## The goal
You opened or downloaded the resource you needed. As an attorney, you found a service or an offer and opened the profile of the freelancer behind it.

## Use it to full capacity
- The search box at the top of Community finds resources too, next to discussions and articles.
- On the Overview, attorneys can click "Member Services" or "Member Promotions" under "Discover member offerings" to go straight into the Marketplace.
- "More filters on the Services page" and "More filters on the Promotions page" open the pages under Talent, which have more filters, such as a top price.
- A download link works for a few minutes. If it has run out, click "Download resource" again to get a new one.
- To use a promotion, name the offer when you invite the freelancer.

## Rules and common mistakes
- Only the Lawfecta Team publishes resources. To suggest one, write in the "Help with Lawfecta" space.
- A resource is a general guide or template. It is not legal advice, and it holds no client information.
- A resource that shows "Locked" is kept for a membership or a product you do not have yet. It cannot be opened.
- Prices in Member Services are the freelancer's own. What you pay is agreed in the engagement, on Lawfecta.
- Keep every inquiry and engagement on Lawfecta. Contact details are taken out of services and promotions.
- A promotion that has ended leaves the page by itself.
- Sensitive data never goes in Dela AI.

## If something goes wrong
- **"That resource is not there any more."** The Lawfecta Team hid or replaced it. Go back to "Resources & templates" and look for the newer one.
- **"This resource is not part of your membership yet."** The resource is locked for your membership.
- **"No resource matches your search."** Clear the search box and set the category list back to "All categories".
- **"This page is not open for your account yet."** The page is being released in steps. Try again later.
- **The download did not start:** your browser may have stopped it. Click "Download it again" in the pop-up.
- **You do not see "Marketplace":** it is for attorneys. If you have both workspaces, switch to your Attorney workspace.

## Related
- [The new Community: ask, answer and find discussions](help:community-hub)
- [Keeping work on Lawfecta](help:off-platform-rule)
- [Sensitive data](help:sensitive-data)

### Member Vault: your member benefits in Community
- Category: Platform Overview. In the Help Center inside Dela AI the article is in the group "For every member" (audience: everyone).
- Section: Getting started with Dela AI, the section that holds the article "Community". This project's section list for the outside knowledge base does not name this new article yet, so it is placed with "Community", the article about the same page.
- Place in the order: sort 22, right after "Resources and the Marketplace in Community". The two articles have the same sort number; keep them in the order of the row of links in Community: Resources and the Marketplace first, the Member Vault second.
- For: attorneys, freelancers and agencies
- File in this project: docs/help/articles/everyone/community-vault.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/help/articles/everyone/community-vault.md)
- Link in Dela AI: https://www.lawfecta.co/dela?tab=help&article=community-vault
- Summary line: The Member Vault holds member benefits, tools and curated content. Attorneys have one vault, freelancers and agencies have another, and you see the vault of the workspace you are in. Open it from the row of links in Community.
- Shown in Dela AI when: the switch community_vault is on for the member (on for everyone since 2026-12-24)
- Pictures: each line in the text that starts with an exclamation mark and names a file (for example "shot:community-vault/1.png") marks where a screenshot from section 7 goes. Put the picture there and leave the line itself out.

## What this guide covers
How to open your Member Vault in Community, what you see while a vault is being set up, and what to do when it does not load.

## What it is
The **Member Vault** is a page in Community with member benefits, tools and curated content chosen by the Lawfecta Team. There are two vaults, and they never mix:

- "Attorney Member Vault": member benefits curated for attorneys. You see it in your Attorney workspace.
- "Freelancer Member Vault": member benefits for freelancers and agencies. You see it in your Freelancer workspace. Agency owners and agency team members see this one too.

You see only the vault of the workspace you are in. The content of a vault shows inside the Dela AI page, in a frame. Until the Lawfecta Team has set up your vault, the page says "Coming soon".

## Why you would use it
The benefits that come with your membership are in one place, chosen for the work you do, and you reach them without leaving Community.

## How to use it
1. Open **Community** in the menu. In the row of links under the search box, click **Member Vault**. It is the last link, after "Events". On the Overview you can also click **Open vault** in the "Member Vault" card, on the right under "Upcoming event".
![The "Member Vault" link and the "Member Vault" card in Community](shot:community-vault/1.png)
2. The page opens with the name of your vault at the top, for example "Attorney Member Vault". The bar under it says who the vault is for. While the vault is being set up, the page says "Coming soon" and shows what the vault will hold.
![The Member Vault page while it says "Coming soon"](shot:community-vault/2.png)
3. When your vault is ready, its content loads in the frame under the bar. Scroll inside the frame to read it. Use the links and buttons inside the frame as you would on any page.
4. To see the vault on a full page, click **Open in a new tab** at the right end of the bar. The vault opens in a new browser tab, and Community stays open in the first one.
5. If the frame stays empty, click **Reload the vault** in the line under the frame. If the page says the vault is taking longer than usual, click **Try again**.

## The goal
You opened "Member Vault" in Community and you see your vault's content in the frame, or "Coming soon" while it is being set up.

## Use it to full capacity
- Look in now and then. The Lawfecta Team adds benefits over time.
- If you have an Attorney workspace and a Freelancer workspace, each one has its own vault. Switch workspace at the top of the left menu, then open "Member Vault" again.
- On a phone, the frame is about as tall as the screen. Scroll inside it, or use "Open in a new tab" for the full page.
- A benefit in the vault can lead to another company's website. Read that company's terms before you sign up there.

## Rules and common mistakes
- The attorney vault is for attorneys. The freelancer vault is for freelancers and agencies. You cannot open the other vault from your workspace.
- The vault is for Lawfecta members. Do not share its content or its links outside Lawfecta.
- Sensitive data never goes in Dela AI. If a page inside the vault asks you to type something, check which website it belongs to first.
- "Coming soon" means the Lawfecta Team has not turned your vault on yet. You do not need to report it.

## If something goes wrong
- **"Coming soon. The Lawfecta Team is setting up this vault. Your member benefits will show here when it is ready."** Your vault is not turned on yet. There is nothing for you to do.
- **"The vault is taking longer than usual to load."** Click "Try again", or click "Open in a new tab" next to it.
- **"The Member Vault could not load just now."** Dela AI did not get an answer. Click "Try again". If it keeps happening, check your internet connection.
- **"The Member Vault is not open for your account yet."** Your workspace cannot open a vault right now. Write to the Lawfecta Team from the Help page.
- **The frame is empty and there is no message:** click "Reload the vault" under the frame, or "Open in a new tab" in the bar. Some browser add-ons that block content also block frames; try again with them paused for this page.

## Related
- [The new Community: ask, answer and find discussions](help:community-hub)
- [Sensitive data](help:sensitive-data)

## 4. Articles to revise
None. Between the last released version (commit 906ffb8f38ae76110bf00e152a1178d760ffeea8) and this one (commit ebde56503ddc9a7b4b9fac86a7fdd28abe7719a6), no existing help article changed. Section 9 lists what to look at in the older article "Community".

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
All nine pictures are new. Each was taken from an attorney's account and shows the "Test site" badge next to the page name at the top. The annotations are numbered red boxes.

| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Add | docs/images/help/community-hub/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-hub/1.png) | "The new Community: ask, answer and find discussions", "How to use it", step 1 | Five numbered boxes on the Overview, seen by an attorney: 1 the search box "Search discussions and articles"; 2 the row of links (Overview, Discussions, Articles, Events); 3 the button "Ask the Community"; 4 the card "Recent discussions" with the buttons "Latest", "Needs an answer" and "Solved"; 5 the card "Your spaces" on the right (Everyone, Attorney Room, Help with Lawfecta). | The Overview of Community |
| Add | docs/images/help/community-hub/2.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-hub/2.png) | "The new Community: ask, answer and find discussions", "How to use it", step 2 | Seven numbered boxes in the pop-up "Ask the Community": 1 "Choose a space"; 2 the line "Who reads it: All Lawfecta members"; 3 the list under "Label (optional)", on "No label"; 4 "Question or discussion title"; 5 "Details"; 6 the button "Add image", next to the line "JPG or PNG, up to 3 images, 5 MB each."; 7 the button "Post discussion". | The "Ask the Community" pop-up |
| Add | docs/images/help/community-hub/3.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-hub/3.png) | "The new Community: ask, answer and find discussions", "How to use it", step 3 | Five numbered boxes on the Discussions page: 1 the row of space buttons (Everyone, Attorney Room, Help with Lawfecta); 2 the box "Search this space"; 3 the label list, on "All labels"; 4 the buttons "Latest", "Needs an answer" and "Solved"; 5 the button "New discussion" at the top right. | Discussions, with the spaces and the filters |
| Add | docs/images/help/community-hub/4.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-hub/4.png) | "The new Community: ask, answer and find discussions", "How to use it", step 7 | Four numbered boxes in an open discussion: 1 "Mark as the answer" under a reply; 2 "Reply" under the first post; 3 the answers that sit under one reply, set in from the left; 4 the box under "Your reply" at the bottom. "Add image" and its tick box show under that box. | A discussion with a reply and answers under it |
| Add | docs/images/help/community-market/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-market/1.png) | "Resources and the Marketplace in Community", "How to use it", step 1 | Four numbered boxes on the Overview, seen by an attorney: 1 "Learning" in the row of links; 2 its open menu with "Resources" and "Events"; 3 "Marketplace" in the same row; 4 the card "Recommended resources" with "View all", lower on the page. | The row of links with "Learning" open |
| Add | docs/images/help/community-market/2.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-market/2.png) | "Resources and the Marketplace in Community", "How to use it", step 2 | Three numbered boxes on "Resources & templates": 1 the box "Search resources & templates"; 2 the category list, on "All categories"; 3 the button "View resource" on the first card. | Resources & templates, with the search box and the category list |
| Add | docs/images/help/community-market/3.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-market/3.png) | "Resources and the Marketplace in Community", "How to use it", step 3 | Two numbered boxes in the pop-up of one resource: 1 the line that says who published it, its format and its file type and size; 2 the button "Download resource". | The pop-up of one resource |
| Add | docs/images/help/community-vault/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-vault/1.png) | "Member Vault: your member benefits in Community", "How to use it", step 1 | Two numbered boxes on the Overview, seen by an attorney: 1 the link "Member Vault" at the end of the row of links; 2 the card "Member Vault" on the right, under "Upcoming event", with "Attorney Member Vault" and the link "Open vault". | The "Member Vault" link and the "Member Vault" card in Community |
| Add | docs/images/help/community-vault/2.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/images/help/community-vault/2.png) | "Member Vault: your member benefits in Community", "How to use it", step 2 | Two numbered boxes on the Member Vault page: 1 the heading "Attorney Member Vault"; 2 the bar that reads "For attorneys" on the left and "Coming soon" on the right. Under the bar are the headline "Your practice benefits" and four tiles. | The Member Vault page while it says "Coming soon" |

Pictures that differ from the site today:
- docs/images/help/community-vault/2.png shows the Member Vault page with "Coming soon" in the bar. On the site the Member Vault now shows the real vault in the frame. The picture still fits step 2 of the article, which describes the page while a vault is being set up. Retake it when convenient, so that a second picture can show the vault with its content, and place the new one at step 3.
- docs/images/help/community-vault/1.png and 2.png, and the four pictures in docs/images/help/community-hub, were taken before Resources and the Marketplace were on. Their row of links reads "Overview", "Discussions", "Articles", "Events" (and "Member Vault" in the vault pictures). On the site today the row reads "Overview", "Discussions", "Articles", "Learning", "Marketplace" (attorneys only), "Member Vault", and "Events" is inside "Learning". The search box in those pictures reads "Search discussions and articles"; on the site today it reads "Search discussions, articles and resources". Retake docs/images/help/community-vault/1.png when convenient, because its annotation points at the row of links.
- docs/images/help/community-market/1.png was taken before the Member Vault was on, so its row of links has no "Member Vault".

## 8. Consistency check
- [x] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version (git diff 906ffb8f to ebde5650): three new articles and nine new pictures for this release. The same difference also holds community-programs.md with three pictures (not released to everyone) and profile-audit.md with four pictures (another release, with its own hand-off document); both are left out on purpose.
- [x] Every button and box name matches the screen (checked against app/dela-app.js and the nine pictures). Section 9 lists the wording in the articles that no longer matches the site.
- [x] Every number comes from settings. The image limits shown in the picture of the pop-up ("up to 3 images, 5 MB each") are the settings community.images_per_post (3) and community.image_max_kb (5120), added by migration 0772_community_manage. The articles themselves name no limit: they send the member to the line under "Add image".
- [x] Every category and section name matches this project.
- [ ] Every screenshot shows the released version: not all of them. See the list under the table in section 7.

## 9. To look at
Nothing in this section changed in the repository. Each point is a difference between a help article and the site as it is today, for the Lawfecta Team to decide on.

- "Community" (docs/help/articles/everyone/community.md, https://github.com/SliceOfThanks/lawfecta/blob/claude/youthful-shannon-azursm/docs/help/articles/everyone/community.md; category Platform Overview, section Getting started with Dela AI, sort 20). This older article was not changed or removed in this release. It still says Community "has three parts: Events (with "Add to my calendar"), the Blog, and discussion boards", and its step 2 says "Pick Events, Blog or a board." On the site today the page has the row of links named in section 1, "Blog" is called "Articles", and the boards are called spaces. The article "The new Community: ask, answer and find discussions" covers the same page. Decide whether to remove "Community" in the outside knowledge base or to rewrite it. Until then it is out of date.
- "The new Community: ask, answer and find discussions", under "What it is": the article says the row of links is "Overview, Discussions, Articles and Events". On the site today "Events" is inside "Learning", and the row also has "Marketplace" (attorneys only) and "Member Vault". Its "Use it to full capacity" line about the search box names discussions and articles; the search box now finds resources too.
- "Member Vault: your member benefits in Community", step 1: the article says "Member Vault" is "the last link, after "Events"". On the site today it is still the last link, and the link before it is "Marketplace" for attorneys and "Learning" for freelancers and agencies.
- "Member Vault: your member benefits in Community", steps 4 and 5 and "If something goes wrong": the article tells the member to click "Open in a new tab". The page shows that link only for a vault that can open on a page of its own. Check on the site, in each workspace, whether the bar above the vault shows "Open in a new tab". If it does not, take that link out of the outside copy of the article.
- The two agent checks named in section 1 are recorded with the release. Their reports were not read again for this document.
