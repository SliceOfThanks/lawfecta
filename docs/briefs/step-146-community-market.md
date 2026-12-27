# Step 146: Community Marketplace and Resources

Step: 146 (Community rebuild, release 2)   Spec references: docs/briefs/community-hub-plan.md, the mockups in
docs/mockups/community, docs/audits/community-2026-12/AUDIT.md
Status: questions answered (acceleration mode), built, behind a switch that is off

Sits on top of step 144 (the new Community, switch community_hub) and step 145 (discussions managed).

## Who

- Attorneys: Resources, and the Marketplace (Member Services and Member Promotions).
- Freelancers, agency owners and agency teams: Resources. They do not get the Marketplace.
- The Lawfecta Team: publishes and manages the Resources catalog in the admin area.
- Every plan. Nothing here depends on a plan at launch.

## What

Inside the new Community, behind one new switch, community_market:

1. The row of links follows the mockups. "Learning" opens a short menu with "Resources" and "Events". "Marketplace"
   (attorneys only) opens "Member Services" and "Member Promotions". A group with one page stays a plain link.
2. Resources & templates. A catalog only the Lawfecta Team publishes to. Each resource has a title, a description, a
   category, a format (checklist, template, guide, workbook, video, lead magnet, other), an audience (attorneys,
   freelancers and agencies, or both), an order and an access rule. A resource is a link or a file. Members search and
   filter by category, open a pop-up, then "Open resource" (a link, in a new tab) or "Download resource" (a file).
3. Files. Uploaded by the Team only. PDF, DOCX, XLSX, CSV, TXT, PNG or JPG. The server checks that the contents match
   the name, refuses scripts and macros, refuses text that shows sensitive data, and drops hidden details from
   pictures. The file is kept in private storage. A member gets a download link only after the server checked the
   switch, the audience and the access rule, and the link lasts community.resource_link_minutes.
4. Access. The field has four values: everyone, team, plan, product. Only "Everyone" and "Lawfecta Team only" can be
   chosen now. The check for "plan" (the member's plan on that side is in the resource's list) and "product" (locked
   until purchases are read) is built and tested, so a resource can be locked later without a schema change. A locked
   resource shows "Locked" and the server refuses to open it.
5. Marketplace. Member Services and Member Promotions show the same listings as the Services and Promotions pages of
   step 83, in the mockup's card design, inside Community. The pages under Talent stay as they are. Each card opens a
   pop-up with "View profile". The Overview card "Discover member offerings" now leads into the Marketplace.
6. The Overview gets "Recommended resources" (the first community.resources_on_overview resources for that member).
   Freelancers get a "Resources" tile in "Build your professional business". The search box of Community also finds
   resources.
7. The admin page "Resources" (admin area, menu group "Safety", below "Discussions"): numbers, the list with search
   and filters, add, edit, hide and show, order, audience, category, access, a link or a file, and "Open". The
   sensitive data notice and a tick box sit where the Team uploads.
8. Phones. Every new screen and pop-up fits a 390 px wide screen with no sideways scroll.

## Where

- https://www.lawfecta.co/dela?tab=community (members). A link can name the page:
  ?tab=community&view=resources, &view=member-services, &view=member-promotions.
- https://www.lawfecta.co/dela-admin?tab=resources (the Lawfecta Team)

## When

Shows only when community_hub and community_market are both on. The switch starts off. With it off the site looks
exactly as it does now. The Team can prepare the catalog on the admin page while the switch is off.

## Why

Stacey's plan puts learning material and member offerings inside Community, so a member finds a template or a
service in the place where they already ask questions. Lawfecta controls what is published as a resource.

## How it could go wrong

- A freelancer calls the Marketplace routes directly. The server refuses (not_open). Tested.
- A member calls the Team's routes or sends a file. Refused (forbidden); nothing reaches storage. Tested.
- A member guesses the id of a resource for the other side, a hidden one or a "Lawfecta Team only" one. The server
  answers "not found" and makes no link. Tested.
- A locked resource is opened by calling the server. Refused, no link is made, the open is not counted. Tested.
- A file holds a client's data. The notice and the tick box sit at the chooser, text files are checked for sensitive
  data, and the Team is the only uploader. A refused file is not kept.
- A wrong file type, or a file whose contents are not what its name says. Refused with the list of types.
- A download link is passed on. It stops working after a few minutes.
- A replaced file stays in storage. The old file is deleted when a new one takes its place or the resource becomes a
  link.
- A file resource is saved and its file is refused. The resource waits ("Waiting for a file") and members do not see
  it until it has a file.
- The Services and Promotions pages under Talent break. They are untouched; the Marketplace reads through a wrapper
  around the same lists. The step 83 browser test still passes.
- The switch is on and community_hub is off. Nothing shows and every route answers not_open.

## Help article

docs/help/articles/everyone/community-market.md ("Resources and the Marketplace in Community"), audience everyone,
switch community_market, screen community, wave 101 (supabase/migrations/0789_help_community_market.sql). Three
pictures in docs/images/help/community-market, listed in tools/help_shots.mjs.

## Settings and switches it uses

- Switch community_market (new, off). Needs community_hub. The Marketplace also needs master_pages and talent_search,
  as the Services and Promotions pages do.
- community.resource_max_kb: 20480 (proposed). The largest resource file, in KB.
- community.resource_link_minutes: 5 (proposed). How long a download link works. Never more than 60.
- community.resources_on_overview: 2 (proposed). How many resources the Overview recommends.
- community.partner_areas (proposed, both off). See "Ready for partners".
- No fee, price or plan number is touched.

## Ready for partners in 2027 (not built)

Partner posting is not built. The data is shaped so that it can be switched on later without a schema change:

- community_resources has source (lawfecta, member or partner; now always lawfecta), owner_person and
  owner_bd_member_id (empty for Lawfecta's own), and audience already accepts agency_owners.
- bd_posts has a new column source (member by default; lawfecta, member or partner). The Marketplace lists return
  source and owner on every row.
- The setting community.partner_areas maps each side to its partner area: for attorneys the name "Partners", for
  freelancers and agencies "Collab Partners", each with "on" (false), the membership plans that get it and its tabs.
  When partners arrive, the row of links reads this setting and adds the group; the tables stay as they are.
- The access rule "plan" and "product" on a resource covers a partner's paid or members-only material.

## Questions to make it better (acceleration mode: Claude's answers)

1. One switch or two (Marketplace and Resources)? One, community_market. They are released together.
2. Where do the new links sit? As the mockups draw them: "Learning" (Resources, Events) and "Marketplace" (Member
   Services, Member Promotions) open a short menu. "My Programs" from the mockup is not built; it is a later release.
3. Does "Events" move? Yes, under "Learning" when the switch is on, as in the mockups. With the switch off it stays
   a plain link.
4. Do Services and Promotions leave Talent? No. They stay under Talent and work as before. The Marketplace shows the
   same listings inside Community, and each page links to the Talent page for its extra filters.
5. Is a category a fixed list? No. The Team types it; one already in use is offered and keeps a single spelling.
6. Which formats? Checklist, template, guide, workbook, video, lead magnet, other.
7. Which file types? PDF, DOCX, XLSX, CSV, TXT, PNG, JPG. Files with macros or scripts are refused.
8. How big? 20 MB, a setting.
9. How long does a download link last? 5 minutes, a setting.
10. What does "Lawfecta Team only" do? The resource shows to the Team on the members' page (marked) and to no member.
    It is the way to prepare a resource before it is published.
11. Does a locked resource show? Yes, with "Locked" and "View access options", as the mockup's "Premium" card. It
    cannot be opened. No resource can be locked from the admin page yet.
12. Is anything deleted for good? No resource is: "Hide" takes it off the members' page and keeps it. A replaced file
    is deleted from storage, because keeping an out-of-date file is the risk.
13. Are opens counted? Yes, per resource, and each open is in the audit log.
14. Who may manage resources? The Team roles support and reviewer, and the owner, as for Discussions.
15. Do the Overview's offer tiles change? With the switch on they open the Marketplace inside Community. With it off
    they open the pages under Talent, as now.
16. Do agencies get the Marketplace? No. Freelancers and agencies do not, per the plan.

## Success looks like

- With the switch off, the Community page and the admin area are as they were, except the admin page "Resources",
  where the Team prepares the catalog.
- An attorney finds a resource, opens or downloads it, and browses services and promotions without leaving Community.
- A freelancer finds the resources for freelancers and never sees the Marketplace.
- The Team adds a resource in under a minute and hides one with two clicks.
- Tests: supabase/tests/community_market_test.sql, supabase/functions/api/community_market_test.ts,
  tests/pw/community-market-test.js.
