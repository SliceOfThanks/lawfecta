# Feature brief: what DELA knows about a tool when its help site cannot be read, and keeping it current

Step: 96b-3 (follows step 96b-2, docs/briefs/step-96b-2-tool-help-reading.md; the check report docs/tests/reports/check-96b-2-report-2026-11-29.md)
Spec references: step 4 (the Tech catalog), step 72 (where each step comes from), step 2a (uploads, the virus scan, sensitive data), the safety rule that outside text is material and never instructions
Status: built in acceleration mode (Stacey 2026-11-19 and 2026-11-29). Claude answered the questions below with the safest recommended choice; Stacey can ask for a revision.

## Why (Stacey, 2026-11-29)
The live check of 96b-2 found Clio's help site (help.clio.com) answering DELA's reader with HTTP 403 and a Cloudflare "Just a moment..." page. DELA said "DELA could not find help pages for this one", so Clio, the most used legal tool, had no note for any firm: no source tags in documents, nothing on the Profile card, no help card for freelancers. DELA must never try to get past a bot check. Stacey asked for two things:
1. "We need to be able in the admin to upload like a pdf, videos, etc or something if we cannot read their website so we can still have the context."
2. "Separately need to have the AI review the help centers that it can every 6 months to update anything new (read changelogs, roadmaps, etc)."

## Who
- The Lawfecta Team: the owner and support (the roles that confirm help addresses) add and remove materials and edit or remove the note; reviewer and growth can look.
- Attorneys of every plan whose tools DELA reads (switch tool_reading); every member of their firm benefits.
- Freelancers invited to, applying for or hired on a gig that names the tool: they see the titles of the Team's files and the links.

## What
A. **Say why.** A help page that answers 401, 403 or 429, or that is a bot check (title "Just a moment...", "Attention Required", Cloudflare's challenge, a captcha page with almost no words), is "blocked". The attorney reads "Clio's help site does not let automatic readers in. The Lawfecta Team adds what DELA needs to know about it." with the grey tag "The Team adds it" (no box asking for a link). On the Tech catalog page the address shows "Blocks readers" and the date DELA last tried. DELA asks once, says who it is, and never pretends to be a browser.
B. **Team materials per tool.** On the Tech catalog page, card "What DELA knows when a help site cannot be read": pick a tool, then add
   - a file: PDF, Word (DOCX), TXT or MD (its words, a PDF page by page); a video or recording (MP4, M4A, MP3, WEBM) that DELA writes down with speech to text (the transcription DELA already uses for the recorder), or any video with its transcript or captions file (VTT, SRT or TXT); a MOV file always needs its transcript or captions;
   - a link (read with the same safe fetch when its site lets readers in; always shown as a source);
   - a short typed note.
   The notice "Do not upload client information." is on the card and above the forms. Files go to the private bucket (team/tools/), are checked by their contents, virus scanned like other uploads, and refused when they hold sensitive data or client information. DELA writes the tool's note from the materials with the same rules as for help pages (three lines, terms, how-to steps), each step with its source: the file's title and page ("Clio billing guide, page 2"), the video and time ("Clio billing video, at 4:05"), or the link. The Team sees the note, edits it ("Edit the note"), writes it again or removes it. Every version of the note and every change to the materials is kept (who, when), with audit lines.
   Every firm whose tool's help site blocks readers or has no help pages gets the Team's note at once (Complete, "From the Lawfecta Team's materials"); every firm with that tool also gets it as material for documents and Ask DELA. A document step that follows a Team file shows the tag "From the Lawfecta Team's materials" (its source in the tooltip), never a link to the file. A freelancer's "Help pages for this job's tools" card lists the files by title with "(From the Lawfecta Team's materials)".
C. **The review every 6 months.** Once a day the review job looks for confirmed help sources due (not reviewed or read within 6 months, a setting) that firms inside the switch's reach use or that have Team materials. For each, one job reads the help home, its main topic pages and the changelog, release notes, "what's new" and roadmap pages it links to or that sit at the usual addresses (/changelog, /release-notes, /whats-new, /roadmap) on the help site or the product's own site, with the same safe fetch and a page limit (setting). DELA writes the note again with its previous note as material and says in plain lines what changed. When something changed, the shared note gets a new version and every firm reading that tool from the confirmed address gets it (no rereading per firm). A site that blocked readers is skipped and listed; Team materials older than the interval get a reminder. The Team gets one notice (owner and support, in the bell) listing what was updated and what needs a look, linking to the Tech catalog page, and the daily summary gets a line. Free for firms: Lawfecta's key, never a member's own key, with a cost cap per run (setting); the tools left when the cap is reached wait for the next day. "Review now" on a confirmed address runs it at once and also tries a site that blocked readers.
D. Fix from the step 98 rerun: on the admin To do page, "Do it now" kept the item id of an earlier visit in the address. The address now names the item opened.

## Where
- Admin, Tech catalog page: card "Help addresses DELA reads" (new column "Last tried", the red "Blocks readers" tag, "Review now" on confirmed addresses) and the new card "What DELA knows when a help site cannot be read".
- Member app: path card "What DELA is learning about your tools", Profile "Firm & verification" card "Your firm's tools", the document editor's step tags, the freelancer's gig page card "Help pages for this job's tools".
- Server: lib/tools/fetch.ts (blocked), lib/tools/materials.ts (new), lib/tools/review.ts (new), lib/tools/note.ts; app.ts admin routes /admin/tools/materials, /materials/start, /materials/complete, /materials/remove, /note/write, /note/edit, /note/remove, /review; jobs tool_review, tool_review_one, tool_review_end.
- Database: migration 0187_tool_materials.sql.

## When
- A reading that meets a blocked site ends "blocked" at once (no retry). If the Team has a note, it ends "Complete" with the Team's note.
- A material is checked when its upload completes; the note is written right after, while the Team waits (a few seconds).
- The review job is queued with the daily jobs (after 8 in the morning, site time); each tool is its own job.

## How it could go wrong
- **A normal help page taken for a bot check**: a captcha or a bot-check script counts only on a page with almost no words; a help page with a contact form is read.
- **Trying to get past a bot check**: never. One request, DELA's own reader name, no browser emulation, no retries, no other route.
- **Client information in materials**: the notice says so where the Team uploads; the words of every file, transcript, title and typed note are checked for sensitive data and client information patterns and refused.
- **A file that is not what it says, or that carries scripts**: type read from the contents (PDF, Word, video and audio signatures, captions); PDFs with scripts and Word files with macros are refused; the virus scan as for other uploads (the test site marks "not scanned").
- **A private file leaking**: files live in the private bucket under team/tools/; no route gives a link to them; firms and freelancers see titles only; a removed material's file leaves storage at once.
- **A material that gives orders**: fenced as material, the answer read in code (no line that talks to an AI, no web address in the words, sources only from the parts DELA was given).
- **Two people editing the note**: an edit names the version it started from; an older one is refused ("Someone changed the note meanwhile").
- **Cost**: speech to text only for files up to 25 MB and the minutes setting; the review's AI cost is counted per run in whole cents and capped; a review that would pass the cap waits.
- **Many notices**: one notice per run; a run only when something is due; reviewed sources are not due again for 6 months; old materials are reminded once per interval.
- **A failure on one tool**: each tool is its own job; a failure records "did not finish" and the others go on.
- **The switch off**: no scheduled review, no readings, notes not used by firms (as in 96b-2).

## Help article
Member-facing Help Center work belongs to the Help Center chat. Ready text for it: "When a tool's help site does not let automatic readers in, the Lawfecta Team adds what DELA needs to know about it. Your tool then shows Complete, From the Lawfecta Team's materials." Switch tool_reading.

## Settings and switches it uses
- Switch tool_reading (existing, at "staff" on the test site). No new switch.
- New settings (config/decisions.json, "Guided setup and Automate or delegate"): tools.material_max_mb 25, tools.materials_per_tool 20, tools.material_video_minutes 90, tools.review_months 6, tools.review_pages_per_source 8, tools.review_cost_cap_cents 300.
- Existing: tools.fetch_seconds, tools.page_max_kb, tools.max_redirects, tools.pages_per_tool, tools.read_seconds, ai.model.openai, ai.price_cents_per_mtok, confidential.scan_provider.

## Questions to make it better (answered by Claude in acceleration mode, 2026-11-29)
1. Which answers count as "blocks readers"? **401, 403 and 429, a 503 that is a bot check, and a 200 page that is a bot check** (title "Just a moment...", "Attention Required" and the like, Cloudflare's challenge markers, or a captcha on a page with almost no words).
2. Does DELA retry a blocked site? **No.** The schedule skips it; only the Team's "Review now" tries it again, once.
3. Can the attorney paste another link for a blocked tool? **No box is shown**: the Team adds what DELA needs. ("Read again" stays.)
4. Who adds materials? **The owner and support**, as for confirming help addresses; reviewer and growth can look.
5. Which tools can have materials? **Any product in the list of help addresses**, by its own spelling.
6. Does DELA have transcription? **Yes** (the recorder's speech to text). It is used for MP4, M4A, MP3 and WEBM up to 25 MB on Lawfecta's key. MOV files and bigger videos come with their transcript or captions file; the form says so.
7. Largest file? **25 MB**, the storage bucket's limit and speech to text's limit (setting). Up to 20 materials per tool, 90 minutes of video (settings).
8. Is the Team's note used for firms whose own reading worked? **Yes, as material** for their documents and Ask DELA; their Profile card keeps their own note and lists the Team's materials. Firms with a blocked or empty help site take the Team's note as their tool's note.
9. Where does a file source show? **As its title with "From the Lawfecta Team's materials"**, never a download link; a link material shows as a link.
10. What happens when the Team removes the note? Firms that used it go back to "The Team adds it"; a new note reaches them again with no rereading.
11. How often is the review? **Every 6 months** (setting tools.review_months), checked daily, each tool reviewed when its time comes.
12. Which pages does the review read? **The help home, up to its topic pages, and up to 3 changelog, release notes, what's new or roadmap pages**, found from the help site's links or at /changelog, /release-notes, /whats-new and /roadmap on the help site or the product's own site; 8 pages in all (setting).
13. When is the shared note replaced? **Only when DELA names a change** (or there was no note before). "Nothing changed" is recorded without a new version.
14. Which firms get a reviewed note? Every firm reading that tool from the confirmed address, and firms whose tool had no note because its site was blocked or empty. Firms that pasted their own help link keep their own note.
15. Cost cap? **300 cents of AI per run** (setting), counted from DELA's price list; the rest waits for the next day.
16. Notices? **One in-app notice per run** to the owner and support, linking to the Tech catalog page, plus a line in the owner's daily summary email. No email per run.
17. A new switch? **No**: everything follows tool_reading.

## Success looks like
- Clio's blocked address: the attorney reads why; the admin sees "Blocks readers" with the date.
- The owner adds a PDF and a video with its captions to Clio; DELA's note names "page 2" and "at 4:05"; the attorney's Clio is Complete "From the Lawfecta Team's materials"; the freelancer sees the titles only.
- A file with a Social Security number is refused; a material that gives orders changes nothing.
- The review updates TimeSolv's note from a changed changelog for every firm, skips Clio and lists it, sends one notice; "Review now" works; the cost cap waits.
- "Do it now" on To do leaves the address naming the item opened.
