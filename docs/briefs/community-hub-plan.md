# Plan: the Community rebuild

Status: PLAN ONLY. Nothing built, nothing released. Stacey 2026-12-23: "PLAN AND CONFIRM DO NOT BUILD YET". No build starts before her word. Each release below gets its own feature brief (docs/briefs/TEMPLATE.md) and its own step number, taken from the newest branch on the day it starts.

## The source files (saved in this project)
- docs/mockups/community/community-interactive-mockups.html: the interactive mockups. THE UX AND UI TO FOLLOW (Stacey 2026-12-23).
- docs/mockups/community/community-developer-handoff.pdf: wireframes, the access table, the contracts.
- docs/mockups/community/community-refined-product-requirements.md
- docs/mockups/community/community-developer-implementation-prompt.md

## What the site has today (read from the code the site ran on 2026-12-23, commit 906ffb8f)
- Community page (/dela?tab=community, switch community, step 69): tabs "Events", "Blog", then four boards: "Everyone", "Freelancer lounge", "Attorney room", "Help with Lawfecta". "Start a topic" (an open form on each board), "Reply", "Report", the Lawfecta Team's "Remove" and "Put back". Tables community_topics, community_replies, community_reports. Access in dela_community_may.
- Not there: search, edit your own post, solved or needs an answer, tags, notices.
- Blog (step 83) reads the website's Community Article posts. Article editor in Dela AI (step 114, switch article_editor) with Lawfecta Team review (step 117, setting articles.review).
- Events (step 84) reads the website's Event posts: cards or list, a calendar file, the event's link. No RSVP kept in Dela AI.
- Services and Promotions master pages for attorneys under Talent (step 83, switch master_pages): GET /master/services, /master/promotions.
- An agency owner is already told apart from an agency team member (dela_is_agency, "agency_owner_only").
- Nothing exists for: Agency Owners Lounge, the Overview page, Resources, Member Vault, My Programs, partners, Saved, preferences, the digest.

## Stacey's decisions (2026-12-23)
1. Follow the UX and UI of the mockups for the Community pages only. The left menu of Dela AI stays exactly as it is today: its items, their order, names and look are not changed to match the mockup's menu (Stacey 2026-12-23: "only follow ux/ui for the community pages do not redesign the left hand menu bar we already have"). The same goes for the top bar of the app.
2. Member Vault: Baseline.is embeds now, one for attorneys and one for freelancers and agencies. Later Lawfecta's own Brilliant Directories plugin takes Baseline's place and is added by shortcode. Plan for both.
3. Partners: later, partners and affiliates post promotions, blogs, lead magnets and the like for attorneys, and separately the same for freelancers. The name: Colab Partners. Build so this is easy to launch.
4. Preferences, Saved and the weekly digest: 2027 roadmap (docs/ROADMAP.md), with a hand-off for the public roadmap (docs/handoff/roadmap-2027-community-preferences-saved-digest.md).
5. No hand-off document for HelpCrunch.
6. A change log entry only when a release is set to Everyone.
7. Every agency team member, the owner included, sees the Freelancer Lounge. The Agency Owners Lounge is for owners only.
8. Programs and paid resources follow the website's digital products: a member who bought a certain digital product sees certain resources. Brilliant Directories already protects a web page this way ("Protect Page", "Only Allow Digital Product Buyers", "Restrict by Digital Product").

## Claude's decisions, for Stacey to change
- "Attorney room" stays (it exists today; the documents do not list it). It shows under "Your spaces" for attorneys.
- Services and Promotions show under Community, "Marketplace", and stay reachable from Talent. One page, two ways in.
- Article review by the Lawfecta Team stays as it works today. Which plans may write stays as the website has it.
- Nothing is premium at launch. Every resource has an access rule that starts at "Everyone".
- Until 2027 the pages leave out what the mockups show for item 4: the "Preferences" button, "Saved" in the menu, "Save" on cards, the "Your weekly digest" card.

## How it is built so the later plans are easy

### One access rule for every item
Each space, resource and vault has one rule, checked on the server every time:
- Everyone in the Community
- A member type: attorneys; freelancers and agencies; agency owners
- A plan (for premium items, later)
- Buyers of a named website digital product (decision 8)
My Programs lists the spaces whose rule is "buyers of a digital product" and that the member bought. A member who bought nothing sees a plain page that points to the programs on offer, never the names of private spaces.

To check before the build: whether the website's API tells Dela AI who bought which digital product. If it does, Dela AI checks the purchase itself. If it does not, the program's pages stay Brilliant Directories web pages protected by the product, shown inside Community, and the website does the locking.

### Programs, digital products and Heights Platform (Stacey 2026-12-23: the courses are on Heights Platform; a purchase must connect to it automatically)
- Three places, each with one job: the website sells (the digital product), Heights Platform holds the course, Dela AI connects the two and shows the program in Community.
- Admin: a "Programs" page in the admin area. "Add program" asks for the name, the website digital product, the Heights course or bundle, the audience, and what it unlocks in Community (a private space, resources). Set up once for each program.
- On a purchase Dela AI enrolls the member in the Heights course with their Lawfecta email and unlocks the program in "My Programs". "Open program space" shows the program's page with a button to the course on Heights.
- Dela AI talks to Heights directly (Heights has an enroll and an unenroll call and sends events such as "course completed"). The Heights key is a secret Stacey enters in Supabase herself.
- A refund or a cancelled purchase: the rule (unenroll and lock, or keep) is a setting for Stacey to decide.
- TO CHECK IN THE AUDIT, not proven: (1) how Dela AI learns of a digital product purchase on the website (a webhook, or reading orders through the website's API); (2) whether Heights can sign a member in from Lawfecta without a second password.
- If (1) is not possible: the Lawfecta Team adds the buyer on the "Programs" page with one click, or the program is sold through Heights' own checkout, whose "new order" event Dela AI can receive.

### Program tools: website pages shown inside Dela AI (Stacey 2026-12-23, third message)
Her words, in short: Heights is the course. Beside it she builds custom web pages in Brilliant Directories, with material embedded in them, that show only to buyers of the digital product. The member opens them from the program they bought, the page shows inside Dela AI, and it must feel like one product. A freelancer who is hired must reach these tools quickly while working.
- On the admin "Programs" page each program has a list "Tools and pages". "Add page" asks for a title, one line about it, the website page (only an address on www.lawfecta.co is accepted), a group heading and the order. No release to add, change or remove one.
- The program space has "Course" (the button to Heights), "Tools" (these pages), "Discussions" and "Resources".
- A click on a tool opens the page inside Dela AI: the left menu stays, the tool fills the page area, with "Back to the program" above it. The member does not leave Dela AI.
- Two locks. Dela AI lists a tool only for a member who bought the product. The website page keeps its own "Protect Page", "Only Allow Digital Product Buyers" setting, so the address refuses anyone else even when it is copied.
- Quick access while working: a button "My tools" on the freelancer's work screens (the project page and the work page) opens a side panel with the tools of every program the member bought; a click opens the tool beside the work. The left menu is not changed. Claude's reading of "if an attorney hires a freelancer, they're able to quickly access these tools": "they" is the hired freelancer. To confirm with Stacey.
- The same list serves attorneys when a program is for attorneys.
- MOCKUP APPROVED by Stacey 2026-12-23 ("Mockup approved"): docs/mockups/community/programs-and-tools-mockup.html, four screens (My Programs, the program space, a tool open, "My tools" on a work screen). Screen 4 says only the freelancer sees their own tools, so that reading stands. The plan as a whole still waits for her word.
- TO CHECK IN THE AUDIT: that a website page can show without the website's header and footer inside the Dela AI page; that material embedded in such a page still works one frame deeper; that the page's own protection knows the member is signed in when shown this way.

### One vault page, two possible sources
The "Member Vault" page is a Lawfecta frame (heading, one line, loading, "Try again") around a source. The source is a setting for each audience (attorneys; freelancers and agencies), changed in the admin area with no release:
- "Baseline embed" (now): the address taken from the embed code, allowed only for Baseline's own host.
- "Lawfecta page" (later): a page on the Lawfecta website that holds the plugin's shortcode.
The server sends a member only their own audience's source.
The later source is safer: the page is on the Lawfecta website, so the website's own login and page protection lock it, which a Baseline address may not. To check when the plugin is planned: how the plugin's page shows inside the Community page without the website's header and footer.

### Every post knows who published it and who it is for
Resources, articles and promotions each carry:
- the publisher type: Lawfecta, member, partner
- the audience: attorneys, freelancers and agencies, or both
At launch only "Lawfecta" (resources) and "member" (articles, promotions) are used. Colab Partners is then a switch that starts off, a partner account type, and a posting form that reuses the same cards, pages, filters and review queue. Two separate partner areas come from the audience field: partners for attorneys, partners for freelancers. A resource's "format" list includes "Lead magnet" from the start.

## The order

**Step 0, the audit (reads only).** Every Community screen as attorney, freelancer, agency owner, agency team member and the Lawfecta Team, with screenshots, and the preservation register the developer prompt asks for: each existing feature, where it goes, the test that proves it still works. Also the two checks named above (digital product purchases through the website's API; Baseline's embed and whether it can be limited to one website). Stacey approves it before any build.

**Release 1, the new layout and discussions.** The mockup's page: search, the menu row (Overview, Discussions, Articles, Learning, Member Vault, Marketplace for attorneys), the headline by member type, "Your spaces", "Upcoming event". "Ask the Community" and "New discussion" open the composer. Agency Owners Lounge. "Latest", "Needs an answer", "Solved", an accepted answer, editing your own post, search. "Blog" becomes "Articles", with "Write an article" for freelancers and agencies. The access rule above.

**Release 2, Marketplace and Resources.** Member Services and Member Promotions under Community for attorneys. "Resources & templates": published by the Lawfecta Team in the admin area, protected downloads, the publisher and audience fields.

**Release 3, Member Vault and My Programs.** The vault page with the Baseline source. My Programs on digital products.

**Later, each on Stacey's word:** Colab Partners; the vault moved to the Lawfecta plugin; 2027: preferences, Saved, the weekly digest.

### Partners (Stacey 2026-12-23, second message)
- ON THE 2027 ROADMAP (Stacey 2026-12-23, third message on partners): the partner sections are not part of this build. This build keeps the groundwork below ready. docs/ROADMAP.md, "2027: Partners and Collab Partners in Community"; public hand-off docs/handoff/roadmap-2027-community-partners.md.
- Partner promotions, services, blogs, lead magnets and the like sit in their own tabs in Community. They are never mixed into "Member Services", "Member Promotions" or "Articles", which stay for freelancers' and agencies' own posts.
- Two partner areas that never mix: one that attorneys see, one that freelancers and agencies see.
- The name of the area is a setting for each audience, changed in the admin area with no release. For attorneys: "Partners". For freelancers and agencies: "Collab Partners" or "Partners", Stacey decides at launch.
- Which audience a partner posts to comes from the partner's website membership plan. One admin page lists the partner plans, and each plan is ticked for attorneys, for freelancers and agencies, or for both. Adding a plan or moving it is a setting change, never a release. No plan number is typed into the code.
- Which tabs show (for example "Partner services", "Partner promotions", "Partner articles", "Partner resources") is also a setting for each audience, so an area can open with two tabs and grow.
- The first release already keeps "who published it" and "who it is for" on every post, so the partner tabs are a filter on what is there, a switch that starts off, and the posting form for partners.

## For every release
- A switch that starts off, then the access list, then Everyone.
- Its brief, its Help Center article, its tests, one check file.
- The change log entry on the day the switch goes to Everyone, not before (decision 6).
- No HelpCrunch work and no hand-off document for it (decision 5).

## Step 0 done: the audit (2026-12-23)
Stacey 2026-12-23: "KEEP" (Attorney room), "START AUDIT". The audit and the preservation register are in docs/audits/community-2026-12/AUDIT.md, with 14 pictures of today's screens in docs/audits/community-2026-12/before. Nothing was built.
- Finding 1: Events, Blog, Services and Promotions are open to the access list only (switch master_pages is "list"). Releases 1 and 2 open them to everyone for the first time.
- Finding 2: the discussion boards have almost no tests of their own. Release 1 first adds tests that lock today's behaviour.
- Finding 3: no Help Center article covers the discussion boards.
- Checks: the website has a "One-Time Purchase" webhook that covers digital products (found in search; one test purchase settles the fields); Heights enrolls by email and sends the login email, no sign-in from another site found; the website sends no header that forbids showing its pages in a frame. Three short real-world checks open Release 3.
- Base for the build: commit 4302cd34 (the site, record 74). Take the newest released commit again on the day Release 1 starts.
Release 1 waits for Stacey's word. Its brief (docs/briefs/TEMPLATE.md) is written first.

## 2026-12-23: Events, Blog, Services and Promotions opened to everyone as they are
Stacey: "Events, Blog, Services or Promotions in communityh need to be open to everyone today as is- and then the redesign after we finialize and release". Switch master_pages set to "everyone" on the site. No code changed. Change log entry in docs/CHANGELOG.md; hand-off docs/handoff/release-master-pages-open-to-everyone.md. So Releases 1 and 2 redesign pages every member already has, and open nothing new by themselves.
