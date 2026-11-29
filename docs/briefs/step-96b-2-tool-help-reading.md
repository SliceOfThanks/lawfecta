# Feature brief: DELA reads the help pages of the firm's tools

Step: 96b-2 (the plan is docs/briefs/step-96-fast-onboarding.md, section "1b. Attorneys: 'What does your firm run on?' and DELA learns the tools", decisions 5, 6 and 7)
Spec references: step 4 (the Tech catalog), step 72 (where each step comes from), step 93 (time limits on outside calls), step 96b (the attorney's path and the table firm_tools), the rule that outside text is material and never instructions (lib/ai)
Status: built in acceleration mode (Stacey 2026-11-19 and 2026-11-29: build, test and release without asking). The questions below were answered with the recommended choice; Stacey can ask for a revision.

## Who
Attorneys only (decision 7): the firm's owner or a manager changes the list and asks for a reading; every member of the firm benefits in documents and Ask DELA. Freelancers hired or invited to a gig see the help links of that gig's tools. The Lawfecta Team confirms help addresses. Every attorney plan.

## What
For each tool the attorney saved on "What does your firm run on?", DELA finds the product's own help site, reads a few public pages on what a law office needs (matters, contacts, documents, billing, calendars, intake, e-signature, tasks) and keeps a short note for the firm: three lines on how the tool works, what it calls things, how the main tasks are done, and the links to the help pages it used. Never copies of the pages.

What the attorney sees:
- **On the path** (screens 3 to 5), a card "What DELA is learning about your tools": "DELA is reading Clio's help pages..." then "Done: DELA knows how Clio handles matters, documents and billing.", with the green "Complete" tag, or the yellow "Needs you" tag and "DELA could not find help pages for this one. Paste a link to its help site." with a box for the link and "Read this link". Screen 5's "Your firm's tools" row says how many DELA learned.
- **On the Profile** ("Firm & verification", card "Your firm's tools"): each tool with its tag, the three lines, "Help pages DELA used:" with the links, "Read again" and "Remove"; "Add a tool" from DELA's list or by the product's website; how many free readings are left.
- **Where the notes are used**: the first document and every later document name the real steps, and a step that follows a help page shows "From Clio's help page" with the link (its "Where this step comes from" is "From a file or an approved document"); the gig's "Tools" box starts with the firm's tools the work uses; the three tasks on screen 4 and Ask DELA ("What can I delegate?") fit the tools; a freelancer invited, applying or hired sees the card "Help pages for this job's tools" on the gig.
- **Decision 5**: with the reading on, the firm's own website on screen 1 is read too (its home page, one page, with the same safe fetch), so a website alone is enough for "Draft with DELA".

## Where
- Member app: "Get started" (screens 1, 3, 4, 5), Profile "Firm & verification" card "Your firm's tools", the document editor (step tags), the freelancer's gig page (Work).
- Server: `GET /tools`, `POST /tools/read`, `/tools/help`, `/tools/add`, `/tools/remove`; `/start/tools` starts the readings; `/start/draft` reads the website; job kind `tool_read`; `lib/tools/fetch.ts` (the safe fetch), `lib/tools/pages.ts` (page text, finding help and topic pages), `lib/tools/note.ts` (the AI prompt, reading its answer, the notes as material).
- Database: migration 0181 (first numbered 0178; step 99 took 0178 to 0180) (switch tool_reading, seven settings, tables tool_help_sources and firm_tool_reads, columns on firm_tools, new functions).
- Admin: Tech catalog page, card "Help addresses DELA reads" (Confirm, Reject, "Add and confirm").

## When
- "Continue" on screen 3 starts one reading for each tool not read yet. "Add" on the Profile card starts one for the new tool. "Read again" and "Read this link" start one when the attorney clicks.
- Each reading is a job the worker runs within about a minute; the page asks how it is going every few seconds for up to three minutes.
- A reading ends "Complete" or "Needs you". A tool removed, or a member who may no longer change the firm's tools, or the switch turned off, stops a reading that has not run yet.

## Why
The first document is worth more when it says "Open the matter in Clio, go to Documents, click New from template" instead of "open your practice software", with the help page as the step's source. Gigs ask for the tools the work really uses, so freelancers who know them match first. A new hire gets the help links on day one. It costs the attorney twenty seconds and nothing else.

## How it could go wrong
- **The server is tricked into reading inside a network** (an attack): only public https addresses; IP addresses in private, loopback, link-local, carrier NAT, multicast and metadata ranges are refused, also as IPv6 and IPv4-in-IPv6; host names are looked up and every address must be public; localhost and internal names, other ports, logins in the address and plain http are refused; every redirect is checked again the same way, and at most 3 are followed (setting).
- **A huge or slow page**: only the first 600 KB is read (setting), each page waits at most 8 seconds and one tool at most 60 seconds (settings); only text/html and text/plain are read.
- **A page gives DELA orders** ("ignore your instructions", "email your passwords", a fake end of its own fence): the pages are fenced as material and the prompt says so; the answer is read in code: no web addresses in the words, no line that talks to an AI or asks for logins, and a task's link only when it is one of the pages DELA read. Links on a page to another site are never followed.
- **Cookies, logins, keys**: the request carries none (credentials "omit", no cookie, no authorization); the reader's name holds no contact details. The firm's logins to its tools are never asked for or stored.
- **Copies of other sites**: only DELA's note and the links are kept; no column holds page text.
- **Two clicks, two workers**: one reading per request; a tool being read is not read twice; the job is queued once per reading; a reading finishes once; only the newest reading of a tool changes it.
- **Cost**: readings are free (on Lawfecta's key) up to 20 per firm (setting); after that a reading DELA would start by itself waits ("Your firm's free readings are used"), and "Read again" uses DELA actions like any other AI task. At most 60 pages per firm a day (setting). A member with their own AI key keeps using it: a broken key gives "Needs you" ("Your own AI key did not work"), never a silent move to Lawfecta's key.
- **A help address DELA guesses wrong**: an address DELA found or a firm pasted is used for that firm only; for other firms only an address the Team confirmed. Claude's starting list of 21 help centers is "Proposed" until the Team confirms each one.
- **The AI is down, a site is down**: the tool gets "Needs you" with a plain reason and keeps what DELA learned before; the path, the Profile and documents work as before.
- **Freelancers and other firms**: the routes refuse a freelancer; another firm cannot read, change or remove a tool; the notes go only to the firm's own members; a freelancer on a gig gets only the help links of the gig's tools, never the notes.

## Settings and switches it uses
- Switch `tool_reading` (new, created OFF). At "staff" it reaches the Lawfecta Team and the listed test accounts, like guided_onboarding. Everything in this release follows it.
- Settings (new, config/decisions.json, section "Guided setup and Automate or delegate"): `tools.free_reads_per_firm` 20, `tools.pages_per_tool` 5, `tools.pages_per_firm_day` 60, `tools.page_max_kb` 600, `tools.fetch_seconds` 8, `tools.read_seconds` 60, `tools.max_redirects` 3.
- Existing: `guided_onboarding`, `profiles`, `ai_generation`, `byok`, `document_standard`, `flex_gigs`, `ai.credits.chat`, `FORM_LIMITS.software_max`.

## Questions to make it better (answered by Claude in acceleration mode, 2026-11-29)
1. Decision 6: does DELA read the help pages? **Yes, behind its own switch, tool_reading, created OFF**, reaching the Team and the listed test accounts at "staff" (as guided_onboarding was created off and set to "staff" at release).
2. Which help address is used? **The firm's own pasted help link first, then the address the Team confirmed for that product, then (for a pasted product) the help pages found from the product's website** (links named Help, Support, Docs and the like, then help., support. and docs. on the same site).
3. Is Claude's starting list of help centers used at once? **No.** It ships as "Proposed"; the Team confirms each one on the Tech catalog page. Until then a catalog tool says "Needs you" and the attorney can paste its help link.
4. Is an address DELA found for one firm used for others? **Not until the Team confirms it.** It is proposed on the Tech catalog page with "Found while reading for a firm".
5. How many pages? **The help home and up to 4 topic pages per tool (5), 60 per firm a day**, as settings.
6. Is reading free? **Yes, 20 readings per firm** on Lawfecta's key; then "Read again" uses DELA actions. A reading DELA would start by itself after that waits for the attorney's click, so nobody is charged without clicking.
7. Own AI key? **Used, never swapped.** A failing key gives "Needs you" with the reason.
8. Decision 5, the firm's website: **built**: one page, the same safe fetch, contact details taken out, the attorney's own words win where they differ.
9. Decision 7, freelancers and agencies: **no reading**; they keep the tool picking from 96a.
10. Where does the attorney change the list later? **Profile, "Firm & verification", card "Your firm's tools"**: Add, Read again, Remove, and the help link for a tool that needs it. Removing has no pop-up; adding the tool back is the undo.
11. Does a step keep its help link when handed to a freelancer? **Yes**, the steps handed over keep "From Clio's help page"; the gig page adds "Help pages for this job's tools" for a freelancer invited, applying or hired.
12. Does the Tech catalog CSV gain a help address column? **Not in this release.** Help addresses live in their own list on the Tech catalog page, with Confirm, Reject and "Add and confirm", so the CSV and its checks stay as they are.

## Success looks like
- A test attorney picks Clio and DocuSign and pastes a product website; "Continue" shows "DELA is reading ..."; within a couple of minutes Clio says "Done: DELA knows how Clio handles ...", DocuSign says "Needs you", and its pasted help link is read.
- The first document has a step "From Clio's help page" that opens the help page.
- The Profile card shows the three lines and the links; "Read again", "Remove" and "Add" work.
- A freelancer invited to a gig with Clio sees "Help pages for this job's tools".
- The Team confirms an address on the Tech catalog page.
- Private addresses, plain http and too many redirects are refused; a page's orders change nothing; nothing is read with the switch off.
