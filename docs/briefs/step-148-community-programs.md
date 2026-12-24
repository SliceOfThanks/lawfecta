# Step 148: My Programs and program tools (Community rebuild, release 3b)

Plan: docs/briefs/community-hub-plan.md, sections "Programs, digital products and Heights Platform" and "Program
tools". Mockup, approved by Stacey: docs/mockups/community/programs-and-tools-mockup.html (four screens). Audit:
docs/audits/community-2026-12/AUDIT.md, parts 4.1 (the website's "One-Time Purchase" webhook), 4.2 (Heights Platform)
and 4.3 (a website page shown in a frame).

The idea in one line: the website (Brilliant Directories) sells a program as a digital product, Heights Platform
holds the course, and Dela AI shows the member their programs and the tools that come with them.

## Who

- Members enrolled in a Lawfecta program: freelancers and agencies first (the Paratechnologist program), attorneys
  when a program is made for them.
- Freelancers at work, who want a program tool open beside a gig.
- The Lawfecta Team, who create programs, list their tools and enroll members.

## What

Behind one new switch, community_programs, and only where community_hub is on too:

1. "Learning" in Community's row of links, with "My Programs": a card for each program the member is enrolled in.
   A member with none sees a calm empty state.
2. A program page: its name and summary, "Course" with the button "Go to course" (the program's course link, in a new
   tab), and "Tools": each tool under a heading the Team set, with a title, one line and "Open tool".
3. A tool open inside Dela AI. A tool is a page on the Lawfecta website (www.lawfecta.co) that Stacey builds in
   Brilliant Directories and protects there with the digital product. It fills the main area in a frame. The left menu
   stays. "Back to the program" is at the top left, "Open in a new tab" at the top right. If the page has not shown
   after programs.tool_load_seconds, a clear message offers "Open in a new tab" and "Try again".
4. "My tools" on the freelancer's Work screens (the Work page and a gig's page): a button at the top right opens a side
   panel with the tools of every program the member is enrolled in. "Open" shows the tool in the panel, beside the
   work. The page underneath is not redrawn, so the member keeps their place.
5. The admin page "Programs" (admin area, menu group "Safety", below "Discussions"): create and edit a program (name,
   summary, who it is for, the website digital product id, the Heights course or bundle id, the course link, the
   refund rule, published), its headings and tools (title, line, page, order, hidden), and its enrollments: add or
   remove a member by hand with a note, see how each enrollment came about and when, and the whole history.
6. Enrollment from a purchase, built and off: the route POST /programs/webhook for the website's "One-Time Purchase"
   webhook. Setting programs.purchase_webhook.
7. Heights Platform, built and off: an adapter with "enroll student" and "unenroll student", a job that retries, and a
   state on each enrollment ("Heights: not sent", "Heights: sent", "Heights: problem" with the reason). Setting
   programs.heights_sync.

Enrolling by hand works with both settings off.

### Two locks on every tool

- First lock, Dela AI: a tool is listed only for a member enrolled in its program, in the workspace the program is
  for. The lists a member receives carry no tool address. The address is given one tool at a time, by its own route,
  after the same check. A member who is not enrolled gets "not found" for a real program and a made-up one alike.
- Second lock, the website: the tool page keeps its own protection in Brilliant Directories (the digital product). A
  member who is removed in Dela AI but still owns the product on the website can still open the page there by its
  address; a member who has the address but not the product is stopped by the website. Dela AI never weakens or
  replaces the website's protection.

### Where a tool page may live

Only on the website's own host, over https. The host is read from the setting site.url (never written in code). The
Team pastes a path ("/tools/intake-builder") or the full https address on that host; Dela AI keeps the path only and
builds the address from site.url each time. Refused: another site, http, "javascript:", "data:", a path starting with
two slashes or a backslash, a name before "@", a look-alike host, spaces and quotes. The table itself refuses anything
that is not a path, and the address is checked again when it is built.

### The purchase webhook (off)

- The sender proves itself with a shared secret, PROGRAMS_WEBHOOK_SECRET, which Stacey enters in Supabase (Lawfecta AI
  project, Edge Functions, Secrets). It arrives as the header x-dela-webhook-secret only, never in the address, because addresses are written to request logs (AI review, issue 147). No
  secret set, or a wrong one: refused, and nothing is read.
- While programs.purchase_webhook is off, a report with the right secret is answered "off" and nothing is stored.
- The same purchase twice changes nothing (one row for each purchase id and kind of event).
- The product id maps to a program, the buyer to a member by website member number.
- An unknown product or an unknown member goes on the Team's list "Purchases to look at" on the admin page. Nothing is
  dropped. "Try again" places it after the Team adds the program or the member signs in. "Mark handled" closes it with
  a note. A buyer who was not a member yet is also enrolled by itself on their first visit to My Programs.
- A refund follows the program's rule: "Keep access" records the refund and changes nothing; "Remove access" takes
  the member out with a new record in the history.
- What is kept of a report: short plain fields only. Any field whose name looks like a card, a password, a secret, a
  token, an SSN or an account number is dropped before storing. No purchase amount is stored or used: of a report, the field names are kept, and a value only where the field identifies the purchase (an id, a product, a member, an event, a status). Every other value is stored as "(not kept)".
- Which fields hold the purchase id, the product id, the member number and the kind of event is the setting
  programs.webhook_fields, because the website's field names are not proven until one test purchase.

### Heights Platform (off)

- supabase/functions/api/lib/heights/heights.ts holds the interface (enroll, unenroll) and a stand-in that answers
  "heights_not_connected". The real connection is NOT written: its address, its fields and how the key is sent are
  not proven. Tests use a fake.
- When programs.heights_sync is on and a program has a Heights course or bundle id, each enrollment or removal queues
  the job heights_sync. It tries up to programs.heights_tries times and shows the state on the enrollment. The Team
  can press "Send to Heights again".
- The audit found no single sign-on: the member sets a Heights password once. The help article says so.

## Where

- https://www.lawfecta.co/dela?tab=community, then "Learning" (members)
- https://www.lawfecta.co/dela?tab=community&program=ID (the link in the enrollment notice)
- https://www.lawfecta.co/dela?tab=work, button "My tools" (freelancers)
- https://www.lawfecta.co/dela-admin?tab=programs (the Lawfecta Team)

## When

- A member is enrolled by the Team (or, later, by a purchase): they get a notice in Dela AI with a link to the program.
- A member opens Community, Learning: their programs.
- A freelancer is on the Work page or a gig's page and needs a tool: "My tools".
- A refund is reported (later, with the webhook on): the program's refund rule decides.

## Why

Stacey's plan: the program's course, its tools and its community sit in one place, and a tool is at hand while the
member works. The Team must be able to give access by hand from day one, without waiting for either integration.

## How it could go wrong

| Risk | What stops it |
| --- | --- |
| A member who is not enrolled asks for a program, a tool or a tool's address | Every route checks enrollment, workspace and both switches in the database. The answer is "not found" with nothing of the program in it. Tested in SQL, API and browser. |
| An attorney on a project sees the freelancer's tools | "My tools" exists only on the freelancer's Work screens and lists only the signed-in member's own programs. A program for freelancers does not show in an attorney workspace even with an enrollment row. |
| A member calls the Team's routes | Each begins with the staff check (403). Tested for every route. |
| A tool points at another site or a script link | Refused on saving, refused by the table, and checked again when the address is built. The app shows a frame only for an https address. |
| The frame does not load | After programs.tool_load_seconds a message offers "Open in a new tab" and "Try again". "Open in a new tab" is always at the top right. Limit: a browser does not tell a page whether a framed page was refused, so a refused frame can look blank instead of showing the message. The grey line under the frame says what to do. |
| The framed website page asks for a second sign-in, or shows the website's own header | Audit 4.3 left this open. Pilot checks 148-1 and 148-2. "Open in a new tab" is the way out. |
| A forged purchase report | The shared secret, compared in constant time. An empty secret refuses everyone. The route is off by a setting. |
| The same purchase arrives twice | One row for each purchase id and event; the second changes nothing. |
| A purchase for a product or member Dela AI does not know | Kept on "Purchases to look at", never dropped. |
| Card or other sensitive data inside a purchase report | Fields with such names are dropped before storing; only short plain values are kept. |
| A refund removes access the Team meant to keep | The rule is set for each program and starts at "Keep access". |
| Enrollment history is changed | A database trigger refuses any update or delete on the history table. A removal is a new record. |
| Heights is down or refuses | The job retries, then stops and shows "Heights: problem" with the reason. Dela AI access does not depend on Heights. |
| An enrollment and a removal cross on the way to Heights | The state records what is wanted; a late answer to the older call does not count, and the newer one is sent. |
| The switch is off | No "Learning", no "My tools", every route answers "not open", no notice is sent. Tested. |
| A long name or a narrow phone | Every new screen is tested at 390 px wide with no sideways scroll. |

## Help article

docs/help/articles/everyone/community-programs.md, "My Programs: your course and your program tools", for members,
tied to the switch community_programs (help wave 103, seed 0809). Pictures: docs/images/help/community-programs.

## Settings and switches it uses

- Switch community_programs (new, off). Shows only where community_hub is on too.
- programs.purchase_webhook (new, false, suggested): enroll from a website purchase.
- programs.heights_sync (new, false, suggested): send enrollments and removals to Heights Platform.
- programs.webhook_fields (new, open): the field names in the website's purchase report.
- programs.tool_load_seconds (new, 15, suggested): how long the frame may take before the fallback.
- programs.heights_tries (new, 5, suggested): tries before the Heights job stops.
- site.url (existing): the website's address; the only host a tool may be on.
- Secrets Stacey enters in Supabase when the integrations are turned on: PROGRAMS_WEBHOOK_SECRET, and the Heights key
  (the name HEIGHTS_API_KEY is reserved; nothing reads its value yet).

## Questions to make it better

Acceleration mode: Claude answered each with its recommended choice. Stacey can ask for a change.

1. The mockup's program page has four parts: Course, Tools, Discussions, Resources. Which ship now?
   Answer: Course and Tools. A private discussion space for each program and program resources are their own releases
   in the plan; a tab that leads nowhere would confuse.
2. The mockup's first screen also shows an "Available" card that offers a program to buy. Ship it?
   Answer: Not now. Selling is the website's job, and no price belongs in Dela AI's code. My Programs shows enrolled
   programs only.
3. Does a member with no program see "Learning" at all?
   Answer: Yes, with the calm empty state, so members learn where programs live. ("My tools" on the Work page is
   different: it shows only for a member with at least one program, so the Work page is unchanged for everyone else.)
4. Where does "My tools" sit, and what does "Open" do?
   Answer: Top right of the freelancer's Work page and gig page. "Open" shows the tool in the same panel, which
   widens. The work page under it is not redrawn.
5. Can the Team see a program as a member without enrolling?
   Answer: No. The Team enrolls its own account by hand to look. One rule for everyone is easier to trust.
6. Who can a program be for?
   Answer: "Freelancers and agencies", "Attorneys" or "Both". It shows only in that workspace.
7. Is a note required when enrolling or removing by hand?
   Answer: Yes, at least 5 letters. It is the only record of why.
8. What happens to a member's access after a refund?
   Answer: Each program has its own rule. It starts at "Keep access" (Stacey's default in the plan); "Remove access"
   is the other choice.
9. What if the buyer is not a Dela AI member yet?
   Answer: The report waits on "Purchases to look at" and the member is enrolled on their first visit to My Programs,
   or when the Team presses "Try again".
10. How does the website prove a purchase report is real?
    Answer: A shared secret that Stacey enters in Supabase. The website's webhook screen must be able to send it, as
    a header or in the address. To confirm with the test purchase.
11. Is the purchase amount stored?
    Answer: No. Dela AI needs to know who bought what, not for how much.
12. Is the real Heights connection written now?
    Answer: No. The interface, the job, the states and the tests are; the live call waits for one real test, because
    guessing the fields would ship a guess.
13. Does a hidden tool or an unpublished program reach members?
    Answer: No. A hidden tool is listed for nobody. An unpublished program shows to nobody, enrolled or not, so the
    Team can prepare it first.

## To confirm with one real test purchase and one real Heights call

Before programs.purchase_webhook is turned on:
- The website's "One-Time Purchase" webhook fires for a digital product, and what it sends: the names of the fields
  for the purchase id, the digital product id and the buyer's website member number (then set programs.webhook_fields).
- Whether it can send the header x-dela-webhook-secret. If it cannot, Stacey decides another way (for example a signature on the body); the secret never goes in the address.
- Whether it sends JSON or a form (both are read).
- Whether a refund sends anything, and how it is marked (the field and its value).
- Whether it retries after a failure, and whether a second purchase of the same product has a new purchase id.

Before programs.heights_sync is turned on:
- The Heights API address, how the key is sent, and the fields of "enroll student" and "unenroll student" (by email;
  course or bundle id).
- Whether Heights makes the student account when the email is new, and whether it emails the student their sign-in.
- What Heights answers for a student who is already enrolled, and for one who is not found on removal.
- Then the live connection is written in lib/heights and passed in as deps.heights, with its own test.

## Success looks like

- A freelancer enrolled by hand finds the program under Community, Learning, opens the course in a new tab, opens a
  tool inside Dela AI, and opens the same tool from "My tools" on the Work page without losing their place.
- A member who is not enrolled, and an attorney, see none of it, by menu or by link.
- The Team creates a program, adds tools and enrolls a member in a few minutes, and every change is in the audit log
  and the enrollment history.
- With the switch off the site looks exactly as it did.
