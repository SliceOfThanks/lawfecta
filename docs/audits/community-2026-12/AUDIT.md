# Community audit and preservation register (Step 0)

Date: 2026-12-23. Asked for by Stacey ("START AUDIT"). Read-only: nothing was built, no setting, switch, table or page on the site was changed. The plan this audit serves: docs/briefs/community-hub-plan.md.

## How it was done
- Code read at commit 4302cd34 (the commit the site runs, release record 74, api function 269). This branch now contains it.
- The site's database (Supabase, Lawfecta AI project) was read with plain "select" only: switches and counts. No row was written.
- Pictures of today's screens were taken on a local copy of the project (a throwaway database on this machine, with made-up members), never on the site. They are in docs/audits/community-2026-12/before (14 pictures).
- The existing browser test of the Services, Promotions, Events and Blog pages was run on that copy: 48 checks passed.
- Outside facts (the website's webhooks, Heights Platform) come from web searches. Their documentation pages could not be opened from here, so each is marked "found in search, not yet seen working".

## 1. What members have today

Page: https://www.lawfecta.co/dela?tab=community ("Community" in the left menu, for attorneys and freelancers).

| Thing | Who sees it on the site today | State on the site |
|---|---|---|
| "Events" tab | Access list only | Switch master_pages is "list", not everyone |
| "Blog" tab | Access list only | Same switch |
| "Everyone" board | All members | Switch community is "everyone". 5 topics |
| "Freelancer lounge" board | Anyone in a Freelancer workspace. Agency owners and agency team members work in one, so they are in already | 3 topics |
| "Attorney room" board | Attorneys | 3 topics |
| "Help with Lawfecta" board | All members | 4 topics |
| "Services" and "Promotions" under Talent | Attorneys on the access list only | Switch master_pages is "list" |
| Article editor ("Your articles" on the Profile) | Freelancers | Switch article_editor is "everyone" |
| Promotions editor on the Profile | Freelancers | Switch fl_promotions is "everyone" |

Totals on the site: 15 topics, 1 reply, 0 reports, nothing removed.

Finding 1. Events, Blog, Services and Promotions are open only to the access list today. Most members have never seen them. Releases 1 and 2 therefore open them to everyone for the first time, and that needs Stacey's word at release time, like any switch.

## 2. Preservation register

Everything below works today and must still work after each release. "Proof today" says what would catch a break.

### Discussions (step 69, migration 0150)
| # | What works today | Proof today |
|---|---|---|
| D1 | A member sees only the boards their side allows (function dela_community_may) | None of its own |
| D2 | "Start a topic in ..." with "Title" and "Message", button "Post topic" | None of its own |
| D3 | Topic list: title, author as first name and last initial, side, dates, reply count, "Previous" and "Next" | None of its own |
| D4 | Open a topic, write under "Your reply", button "Reply" | None of its own |
| D5 | "Report" then "Send report" on someone else's post; the Team sees the "Reported" tag and the count of waiting reports | None of its own |
| D6 | The Lawfecta Team: "Remove" with a reason (the author is told why), and "Put back" | None of its own |
| D7 | Dela AI takes contact details out of a post before it is saved and says so | None of its own |
| D8 | The page address keeps working: /dela?tab=community | Browser tests (layout) |
| D9 | The 15 topics and 1 reply stay, each in its board, with author and dates | Count on the site (above) |

Finding 2. The discussion boards have almost no tests of their own. They are touched by one other test file only by accident. Before Release 1 changes anything, it first adds tests that lock D1 to D7 as they work today, and those tests must pass on the old code and on the new code.

Finding 3 (corrected the same day). One Help Center article, "Community", covers Events, the Blog and the boards in a few lines. No article covers the Services and Promotions pages attorneys browse. Release 1 rewrites "Community" for the new pages, and Release 2 adds the attorney article.

### Events and Articles (steps 83, 84, 114, 117)
| # | What works today | Proof today |
|---|---|---|
| E1 | Events: cards and list view, an event page, the calendar file, the event's own link | tests/pw/master-test.js (passed) |
| B1 | Blog: list of website articles, the article page, the member's own article marked | tests/pw/master-test.js (passed) |
| B2 | Article editor for freelancers: draft, pictures, videos, send for review | articles_test.ts, article browser tests |
| B3 | Team review of articles (setting articles.review), "Held by the Lawfecta Team", and the fix released today (record 74) | articles_test.ts |
| B4 | The eight article limits in settings (articles.min_chars and the rest) | config/decisions.json |

### Services and Promotions (steps 83, 98 and later)
| # | What works today | Proof today |
|---|---|---|
| S1 | Attorneys: "Services" under Talent with category, price and word filters, order, "View profile" | master-test.js, master_pages_test.ts |
| S2 | Attorneys: "Promotions" under Talent, ended offers leave the list | master-test.js, promotions_test.ts |
| S3 | A freelancer who types the Services address does not get the page | master-test.js |
| S4 | Freelancers create and edit services and promotions on their Profile; the five promotion limits in settings | promotions_test.ts |
| S5 | Addresses /dela?tab=services and /dela?tab=promotions keep working | master-test.js |

### Rules that carry over unchanged
- Names show as a first name and last initial (switch hide_last_names, on for everyone).
- The four test accounts stay hidden from real members.
- The left menu and the top bar are not touched (Stacey 2026-12-23).
- Every existing table keeps its rows. New columns are added beside them; nothing is renamed or removed.

## 3. What does not exist yet (confirmed in the code)
Agency Owners Lounge; Overview page; search across Community; "Needs an answer" and "Solved"; editing your own post; Resources; Member Vault; My Programs, programs and program tools; "My tools"; partners. None of these has a table, a route or a screen today, so they are new work with no old behaviour to protect.

One thing that makes Release 1 simpler: the code already tells an agency owner from an agency team member, so the Agency Owners Lounge needs no new kind of member.

## 4. The open checks

### 4.1 How does Dela AI learn that a member bought a digital product?
- Found in search: the website has a webhook named "One-Time Purchase" (website admin, Developer Hub, "Manage Webhooks"). Its description says it fires when a member acquires a lead, a digital product or a Pay Per Post credit. It can be pointed at any address, so it can call Dela AI directly, without Zapier.
- Not confirmed: which product was bought is in what field. The published sample shows lead fields. One real test purchase will show it.
- A second way already exists in the code: Dela AI reads a member's website invoices today (for the Subscription page). A purchase could be confirmed there if the webhook does not name the product.
- Stacey's Zapier account has no purchase trigger for the website, so Zapier is not the route.
- Result: likely automatic. To settle it, one test purchase of one test digital product is needed. That is for Release 3, not now.

### 4.2 Heights Platform
- Found in search: the enroll action creates the student if the email is new, or updates and enrolls them if it exists, and Heights emails them their login details. The API key is in Heights under Account Settings, "Custom Code".
- Found in search: nothing on signing a student in from another site. So the plan's fallback stands: the member sets a Heights password once from Heights' email, and "Go to course" opens Heights.
- Not confirmed: the exact field for the course or bundle, and whether Heights can announce a completed course to Dela AI. Both are read from Heights' documentation at the start of Release 3.

### 4.3 Showing a website page inside Dela AI
- Checked: the website sends no header that forbids showing its pages in a frame (looked at the home page's answer).
- Dela AI itself runs on www.lawfecta.co, so a framed website page is on the same site and the member's login carries over. The page's "Only Allow Digital Product Buyers" protection should therefore recognise them.
- Dela AI already shows frames today (document previews, videos), so the technique is not new to the code.
- Not confirmed: a member-only page was not opened, because that needs a login. And a website page brings its own header and footer; hiding them inside the frame needs either a page template without them or a small style rule on those pages. To settle at the start of Release 3 with one real protected page.

### 4.4 Baseline.is
Cannot be checked until Stacey sends the two embed codes (before Release 3).

## 5. What this changes in the plan
1. Release 1 starts by adding tests that lock today's discussion behaviour (finding 2), then changes the screens.
2. Releases 1 and 2 open Events, Articles, Services and Promotions to everyone for the first time (finding 1). Each release names that plainly when it asks Stacey to open it.
3. Release 3 starts with three short real-world checks: one test purchase, one protected page shown inside Dela AI, and the Heights documentation.
4. Nothing found blocks Release 1 or Release 2.

## Sources for the outside facts
- Brilliant Directories, Developer Hub, Webhooks: https://support.brilliantdirectories.com/support/solutions/articles/12000083005-developer-hub-webhooks
- Brilliant Directories, List of Variables Per Webhook: https://support.brilliantdirectories.com/support/solutions/articles/12000104764-list-of-variables-per-webhook
- Heights Platform, API and Zapier Integration: https://support.heightsplatform.com/article/30-api-zapier-integration/

## Update, 2026-12-23, after the audit
Stacey: "Events, Blog, Services or Promotions in communityh need to be open to everyone today as is- and then the redesign after we finialize and release". Done the same day: switch master_pages set from "list" to "everyone" on the site (no code release). Finding 1 is closed. The table in section 1 shows the state before this.
