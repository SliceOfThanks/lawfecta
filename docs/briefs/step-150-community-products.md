# Feature brief: Courses & Products in Community's Learning menu

Step: 150   Spec references: docs/briefs/community-hub-plan.md (decision 8, "Programs, digital products and Heights
Platform"), docs/briefs/step-146-community-market.md (the catalog page), docs/briefs/step-148-community-programs.md
(My Programs)
Status: questions answered (acceleration mode), built, not released

Stacey 2026-12-24, her words: "for My Programs and tools - i need to have the digital products show under the
learning tab for each group atttorneys and freelancers/agencies. these are where they will purchases the courses/etc".
With it she sent a picture of two post types on the website (Brilliant Directories, www.lawfecta.co), both using the
form "Feature - Digital Products": ID 75, "Attorney Resources", /attorney-resources; ID 74, "Paralegal Courses",
/freelancer-resources.

The idea in one line: the website sells the courses and products, and Dela AI shows each member the ones for their
side under Community, Learning, with a button that opens the product's own page on the website.

## Who

- Attorneys: they see the products of the website's post type for attorneys.
- Freelancers and agencies (owners and team members): they see the products of the post type for freelancers.
- The Lawfecta Team: they can look at both lists, and they have the admin page "Products".
- Every plan. Nothing here depends on a plan.

## What

Behind one new switch, community_products, and only where community_hub is on too:

1. "Courses & Products" in Community's "Learning" menu, after "My Programs" and before "Resources". The page has the
   heading "Courses & Products", the line "Courses, templates and tools from Lawfecta.", a search box, a category
   list, "Showing N of M products." and cards two across, as the Resources page has.
2. A card shows the product's picture, its category, its title, a short description as plain text, the price exactly
   as the website gives it, and the button "View on Lawfecta". The button opens the product's own page on
   www.lawfecta.co in a new tab. Buying happens there. Dela AI has no checkout, takes no card and touches nothing in
   Stripe.
3. Two lists that never mix. An attorney workspace gets only the attorney post type. A freelancer or agency workspace
   gets only the freelancer post type. The Lawfecta Team gets two small buttons, "Attorney products" and
   "Freelancer products", as the Member Vault has.
4. The link with My Programs (step 148): when a product's website id equals the "Digital product id" of a published
   program and the member is enrolled in that program, the card carries the green tag "You have this" and its button
   reads "Open in My Programs", which opens that program. Not enrolled: the button stays "View on Lawfecta".
5. My Programs' empty state ("You are not enrolled in a program yet") gets the link "Browse Courses & Products".
6. Community's search box also finds the member's own side's products, in a block "Courses & Products (N)".
7. Overview: one small button "Courses & Products" with the line "Courses and tools from Lawfecta".
8. The admin page "Products" (admin area, menu group "Safety", after "Programs"): the two post type ids, how many
   products were read for each side and when, the button "Read from the website now", a table of products for each
   side (title, price as sent, published or not, link) and the box "Fields the website sent" for one product. The
   Team cannot edit a product here: products are edited on the website.

### How the products are read

- The same copy as Events, Articles and Promotions: table bd_posts, with two new kinds (product_attorney,
  product_freelancer), read by the same job (posts_sync) at most every posts.refresh_minutes, and at once the first
  time a page needs them. The website is asked for each post type by its id
  (/api/v2/data_posts/get?property=data_id&property_value=ID), with the key that lives only in Supabase.
- Only a published post (post_status 1) is shown to members. A post that is unpublished or deleted on the website
  leaves at the next read. If the website does not answer, the last list stays and the page says when it was read.
- The website's field names for a digital product are not proven yet. So the mapping is a setting,
  community.products_fields: for the title, the description, the picture, the price, the link, the category and the
  product id it holds a list of field names, and the first one that has a value is used. Each product also keeps the
  fields the website sent (names, and values cut short), which the admin page shows, so the Team can correct the
  setting and press "Read from the website now" without a release.
- The price is copied as text. It is never computed, rounded, converted or invented. No price field, no price shown.
- The link is kept as a path on the website and the address is built from site.url each time. Anything that is not
  on the website's own host over https is dropped: another site, http, "javascript:", a path with two slashes.
- A description is turned into plain text before it is stored, and the page writes it as text.

## Where

- https://www.lawfecta.co/dela?tab=community, "Learning", "Courses & Products" (members)
- https://www.lawfecta.co/dela?tab=community&view=products (a direct link)
- https://www.lawfecta.co/dela-admin?tab=products (the Lawfecta Team)
- The website's own pages: https://www.lawfecta.co/attorney-resources and https://www.lawfecta.co/freelancer-resources

## When

- A member opens Community, Learning, Courses & Products: the list for their workspace.
- Lawfecta publishes, changes or removes a product on the website: Dela AI follows at the next read (setting
  posts.refresh_minutes), or at once when the Team presses "Read from the website now".
- A member is enrolled in a program whose "Digital product id" is a product's id: that card reads "You have this".

## Why

Stacey: this is where members buy the courses. Members find Lawfecta's courses and products next to the programs and
resources they already use, and the website stays the one place that sells, so no price or checkout lives in two
places.

## How it could go wrong

| Risk | What stops it |
| --- | --- |
| A member asks the API for the other side's products | The list is chosen from the workspace the member is signed in to. Asking for the other side is refused (403) unless the member is on the Lawfecta Team. Tested in SQL, API and browser. |
| A wrong price | Dela AI copies the website's text and never does arithmetic on it. With no price field it shows none. Tested. |
| The field names differ from the guess | The mapping is the setting community.products_fields, and the admin page shows "Fields the website sent". Pilot check 150-1. |
| A link that leads off the website | Only a path on the website's own host is kept; the address is built from site.url; the page writes a link only for an https address on that host. Tested with another site, http, "javascript:" and two slashes. |
| HTML or a script in a title or description | Markup is taken out before storing, and the page writes text, never HTML. Tested with a script tag. |
| A product unpublished or deleted on the website | It leaves at the next read. Tested. |
| The website does not answer | The last list stays, with the time it was read and a line that it may be out of date. Tested. |
| No products at all | "No courses or products yet. New ones show here when Lawfecta publishes them." |
| The fields the website sent hold something private (a download address, a key) | They are kept for the Team only: no member route returns them (tested). A value is cut to 300 letters, and a value whose field name looks like a password, key, token or secret is stored as "(not kept)". |
| A member calls the Team's routes | Each begins with the staff check (403). Tested. |
| "You have this" shown to the wrong member | It uses the one rule of step 148 (dela_program_mine): the program published, for this workspace, the enrollment active, and community_programs on. Tested for a member who is not enrolled and after a removal. |
| The post type id in settings is wrong, or the same as another post type | A row that belongs to another kind (an event, an article) is never overwritten. An id of 0 turns that side off. |
| The switch is off | No "Courses & Products" anywhere, the routes answer "not open", and the job does not ask the website for products. The row of links is unchanged. Tested. |
| community_market or community_programs is off | The entry still shows under "Learning": with community_market off, "Learning" is one link and the page sits beside "My Programs" there, as step 148 does. Tested. |
| A long title or a narrow phone | The page is tested at 390 px wide with no sideways scroll. |

## Help article

docs/help/articles/everyone/community-products.md, "Courses & Products: find and buy Lawfecta's courses and tools",
for members, tied to the switch community_products (help wave 111, seed 0831). Pictures: docs/images/help/community-products.

## Settings and switches it uses

- Switch community_products (new, off). Shows only where community_hub is on too. It does not need community_market
  or community_programs.
- community.products_attorney_post_type (new, 75, confirmed: Stacey 2026-12-24): the website post type for attorneys.
- community.products_freelancer_post_type (new, 74, confirmed: Stacey 2026-12-24): the one for freelancers and agencies.
- community.products_fields (new, open): the field names Dela AI reads for a product.
- community.products_text_chars (new, 220, suggested): how many letters of the description a card shows.
- posts.refresh_minutes (existing): how often the copy is read.
- master.page_size (existing): cards shown before "Show more".
- site.url (existing): the website's address; the only host a product link or picture may be on.
- Secret: BD_API_KEY (existing, in Supabase). No new secret.

## Questions to make it better

Acceleration mode: Claude answered each with its recommended choice. Stacey can ask for a change.

1. Where does it sit?
   Answer: Community, "Learning", a new entry "Courses & Products" after "My Programs" and before "Resources". It
   follows the look of the Resources catalog. The left menu is not changed.
2. Who sees what?
   Answer: An attorney workspace sees the products of post type 75. A freelancer or agency workspace sees those of
   post type 74. The Lawfecta Team sees both with two small buttons. The two never mix. Heading "Courses & Products",
   line "Courses, templates and tools from Lawfecta."
3. Where do the two post type ids live?
   Answer: In settings (community.products_attorney_post_type, community.products_freelancer_post_type), never in
   code.
4. How are the products read, and what does a card show?
   Answer: The existing copy of website posts (same job, same table, same refresh setting, published posts only). A
   card shows the picture, title, short plain description, category and the price as the website gives it. The field
   names are a setting, and the admin page shows what the website sent, because the names are not proven yet.
5. Where does a member buy?
   Answer: On the website. The card's button "View on Lawfecta" opens the product's page there in a new tab. No
   checkout in Dela AI.
6. How does it connect to My Programs?
   Answer: A product whose website id equals a published program's "Digital product id" shows "You have this" and
   "Open in My Programs" to a member enrolled in that program. My Programs' empty state links to "Browse Courses &
   Products".
7. Does Community's search find products?
   Answer: Yes, the member's own side's, in a block "Courses & Products (N)". The line under "Results for" names
   them as "products" ("Discussions in your spaces, articles, resources and products.").
8. Does the Overview show it?
   Answer: One small button "Courses & Products" with the line "Courses and tools from Lawfecta". A freelancer has
   it in the card "Build your professional business", beside their other buttons. An attorney has no such card, so
   the button sits in a small card "Learning" under "Discover member offerings".
9. Which switch?
   Answer: A new one, community_products, off. It works only inside the new Community and does not depend on
   community_programs or community_market.
10. What does the Team get?
    Answer: The admin page "Products" under Safety, after "Programs": read only, with "Read from the website now".
11. Does the Team's read work while the switch is off?
    Answer: Yes. "Read from the website now" is the Team's own action, so the Team can check the fields and the
    prices before the page is opened to anyone. The job itself reads products only once the switch is on for someone.
12. Does the admin table show unpublished products?
    Answer: Yes, marked "Not published", so the Team sees why a product is missing for members. Members never get them.
13. What is "the product's website id" for the link with My Programs?
    Answer: The post's id on the website (post_id), or the field named under "product_id" in the mapping when the
    website sends a separate one. Not proven: pilot check 150-3.

## Success looks like

- With the switch off, Community looks as it did: no "Courses & Products", and the routes answer "not open".
- An attorney sees only attorney products and a freelancer only freelancer products; asking for the other side is refused.
- A card's price is the website's text, and a product with no price shows none.
- "View on Lawfecta" opens an address on the website's own host in a new tab.
- An enrolled member sees "You have this" and "Open in My Programs" on the matching product.
- A product unpublished on the website is gone after the next read; a website that does not answer keeps the last list.
- The admin page shows the counts, the tables and "Fields the website sent", and a member cannot open its routes.
- The check file docs/tests/step-150-community-products-chatgpt-prompt.md, grouped by login.
