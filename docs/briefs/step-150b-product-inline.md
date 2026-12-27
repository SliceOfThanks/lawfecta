# Feature brief: a course or product opens inside Dela AI

Step: 150b   Spec references: docs/briefs/step-150-community-products.md (Courses & Products),
docs/briefs/step-148-community-programs.md (the frame a program tool opens in)
Status: questions answered (acceleration mode), built, not released (waits for Stacey's OK)

Stacey 2026-12-24, after reading the line 'You buy on the Lawfecta website (www.lawfecta.co). "View on Lawfecta" opens
the product's page there in a new tab.' on Courses & Products: "however i want them to open on th epage not in a new
tab". Shown three options she chose the product page shown inside Dela AI, and wrote on 2026-12-25: "payment : runs via
BD and this is what it looks like on the screen - let me test it when we add it inline on th epage". Her pictures show
the website's product page (the title, the price "$997.00", the buttons "Enroll Now" and "BOOKMARK") and, after
"Enroll Now", pop-ups the website draws on that same page: "Review Order" ("Have a Promo Code?", "Yes, continue with
purchase", "No, cancel") and "Add Credit Card" ("Save credit card & continue", "Cancel").

The idea in one line: a product's own website page shows inside Dela AI, under the Community header, and the member
enrolls or buys on that page without leaving Dela AI.

## Who

- Attorneys, freelancers and agencies (owners and team members), each with the products of their own workspace.
- The Lawfecta Team, who can look at both lists.
- Every plan. Nothing here depends on a plan.

## What

Inside the switch community_products (no new switch):

1. On a product card the button "View on Lawfecta" becomes "View details". It opens the product inside Dela AI: the
   Community heading and the row of links stay, "Learning" stays marked, and under them the page shows "Back to
   Courses & Products" at the top left, "Open on the Lawfecta website" at the top right, the product's name as the
   heading, and the product's website page in a frame across the full width. No new tab, and the member stays in
   Dela AI.
2. The frame is the one a program tool opens in (step 148): the same line while it loads, the same size rule, the same
   message when the page does not show. It has no sandbox, so the website's own pop-ups ("Review Order", "Add Credit
   Card"), forms, scripts and sign-in work as they do on the website, and it carries allow="payment" for the card
   field the payment provider draws.
3. "Open on the Lawfecta website" opens the same page in a new tab. It is the way out when the page does not show in
   the frame, and the only link left that opens a new tab.
4. A product with no page on the website keeps "The page for this one is not ready yet." A product the member has
   keeps "Open in My Programs" as its main button and gets "View details" as a second, quieter link.
5. A direct link, /dela?tab=community&view=products&product=ID, opens that product for a member who may see it. An id
   from the other side's list, an unknown id, an unpublished product or one with no page shows the list with the line
   "That course or product is not available."
6. The browser's Back button returns from the product to the list. "Back to Courses & Products" does the same, and the
   list still has the member's search words and category.
7. A product found with Community's search box opens the same way.
8. The grey note under the list reads: 'You buy from Lawfecta. "View details" opens the product here, and you can
   enroll or buy on that page.'

Buying itself is not built here and nothing about it changes: it runs on the website's page, through Brilliant
Directories, as before. Dela AI still takes no card, has no checkout and touches nothing in Stripe.

## Where

- https://www.lawfecta.co/dela?tab=community&view=products (the list)
- https://www.lawfecta.co/dela?tab=community&view=products&product=ID (one product, open inside Dela AI)
- Community's search results, block "Courses & Products"

## When

- A member clicks "View details" on a card or in the search results, or opens a direct link.
- The member clicks "Back to Courses & Products", uses the browser's Back button, clicks another link in Community's
  row, or switches workspace: the product closes.

## Why

Stacey: members should stay on the page. A member reads the product and enrolls without losing their place in Dela AI,
and the website stays the one place that sells.

## How it could go wrong

| Risk | What stops it |
| --- | --- |
| A member opens a product of the other side by its id | The server looks only in the list of the workspace the member is signed in to, and answers "not found". The page shows the list with "That course or product is not available." Tested in SQL, API and browser. |
| An unknown id, an unpublished product, a product with no page | The same answer and the same line. Tested. |
| A page of another site shown in the frame | The address is built by the server from site.url and the product's stored path, and the page writes the frame only for an https address on that host (the check step 150 already has). Tested. |
| The website's pop-ups or its card field are blocked inside the frame | The frame has no sandbox and carries allow="payment". The browser test proves a click on "Enroll Now" inside the frame opens the page's own pop-up, with its form, inside the frame. Only real use proves the website's real pop-ups and the card field: pilot checks 150b-1 and 150b-2. |
| A pop-up of the website lands off screen in a tall frame | The frame is as tall as the window allows (the rule of the tool frame) and scrolls inside, so a pop-up centred on the website's page stays in view. |
| The page does not load in the frame | After programs.tool_load_seconds a message offers "Open on the Lawfecta website" and "Try again". "Open on the Lawfecta website" is always at the top right. Limit, as in step 148: a browser does not tell a page whether a frame was refused. |
| The website's header, menu and footer show inside the frame | They do: it is the website's whole page. Pilot check 150b-3 asks whether that looks acceptable. A link clicked inside the frame moves the frame only. |
| The member switches workspace while a product is open | The product closes and the list of the new workspace shows. Tested. |
| A stale product stays open when the member goes elsewhere in Community | Clicking any link of the row closes it and takes "product" out of the address. Tested. |
| The switch is off | Nothing new: the direct link shows the Overview, and the route answers "not open". Tested. |
| A narrow phone | Tested at 390 px wide: no sideways scroll, and the frame fits. |
| Tools change by accident | The tool frame gets its words from the same defaults as before; the browser test of step 148 still passes. |

## Help article

docs/help/articles/everyone/community-products.md, revised (help wave 114, seed 0851): steps 4 and 5, the goal, "Rules
and common mistakes" and "If something goes wrong" now describe the product opening inside Dela AI. Pictures 1 and 2
retaken (the button changed), picture 3 added (a product open inside Dela AI).

## Settings and switches it uses

- Switch community_products (existing). No new switch.
- programs.tool_load_seconds (existing, 15): how long the frame may take before the fallback. The same wait as a tool.
- site.url (existing): the only host a product page may be on.
- No new setting. The frame's height follows the rule the tool frame already has in the shared styles.

## Questions to make it better

Acceleration mode: Claude answered each with its recommended choice. Stacey can ask for a change.

1. What does the card's button say, and what does it do?
   Answer: "View details". It opens the product inside Dela AI, under the Community heading and the row of links.
2. One frame or two?
   Answer: One. The product uses the frame of the program tools (step 148), with its own words. Tools are unchanged.
3. What must the frame allow?
   Answer: Everything buying needs: no sandbox, so the website's pop-ups, forms, scripts and the member's sign-in
   work, and allow="payment" for the card field.
4. How tall is the frame?
   Answer: As tall as the window allows, by the tool frame's rule, and it scrolls inside. No new number.
5. How long to wait before the fallback?
   Answer: The existing setting programs.tool_load_seconds. No new setting.
6. Is there still a way to the website itself?
   Answer: Yes, one small link at the top right, "Open on the Lawfecta website", in a new tab.
7. What about a product with no page, and a product the member has?
   Answer: No page: "The page for this one is not ready yet.", as now. Has it: "Open in My Programs" stays the main
   button, with "View details" as a quieter link beside it.
8. Does a direct link work?
   Answer: Yes: /dela?tab=community&view=products&product=ID. A product the member may not see shows the list with
   "That course or product is not available."
9. What does the browser's Back button do?
   Answer: It returns from the product to the list. Opening a product adds one step to the browser's history, as a
   freelancer's profile in Talent does.
10. Do search results open the same way?
    Answer: Yes.
11. A new switch?
    Answer: No. It is part of community_products.
12. Does the server change?
    Answer: One new read, GET /community/products/one, so a direct link can open one product without the list. It
    uses the same rules as the list (own side only, published only, the Team may name a side).

## Success looks like

- "View details" opens the product inside Dela AI. No new tab opens.
- Clicking the website's "Enroll Now" inside the frame opens the website's pop-up inside the frame.
- "Back to Courses & Products" and the browser's Back button show the list with the same search words and category.
- A direct link opens the product; a product of the other side shows "That course or product is not available."
- With the switch off, nothing new shows.
- The check file docs/tests/step-150b-product-inline-chatgpt-prompt.md, grouped by login.
