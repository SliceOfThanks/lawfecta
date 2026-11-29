# Feature brief: the guided path for a new attorney

Step: 96b (the second release of step 96; the whole plan is docs/briefs/step-96-fast-onboarding.md, "Attorney: 5 screens")
Spec references: step 3 (profiles and the license check), step 2d (the firm profile for documents), step 13 (the DELA guide's "Draft:" suggestions), step 28 (Flex Gigs), step 95 (test accounts), step 96a (the freelancer's path, which this mirrors)
Status: built in acceleration mode (Stacey 2026-11-19 and 2026-11-29: build, test and release without asking). The questions below were answered with the recommended choice; Stacey can ask for a revision.

## Who
An attorney who has just joined, or one whose firm is not set up in DELA yet: no firm tools, no first document. Firm owners and managers (the tools and the firm profile for documents are the firm's). Every attorney plan.

## What
Five screens, one topic each, built from the Ask DELA page's own parts like 96a:
1. **"Tell DELA about your firm"**: name, firm name, city and state, the firm's website (kept on the profile, not opened), and one box: a few sentences, the firm's About text or the attorney's bio. "Draft with DELA" fills the next screens.
2. **"Your practice"**: practice areas and where the attorney is licensed or practices, as tags; the firm size as four buttons; an optional line and paragraph about the firm.
3. **"What does your firm run on?"**: the Tech catalog as buttons in its groups, a search box, the chosen tools as tags, and "Not listed? Paste the product's website" (a public https address and an optional name). Tools DELA read on screen 1 are chosen already; a tool it read that is not in the catalog is named with a way to add it.
4. **"What would you like off your desk?"**: three tasks for this practice (the guide's own starters, worked out in code), or the attorney's own words. "Write my first document" drafts it with the firm's tools named in the steps.
5. **"Your first document is ready"**: the document, with "Open it", "Find someone to do this" (opens it with the Delegate panel) and "Do this later"; where things stand (profile, tools, license) and what happens next.

Everything after screen 1 is already filled in. Each screen saves as the attorney goes; "Back", "Skip for now" and the step line work as on 96a.

Also in this release:
- **One source for firm facts.** The practice areas and states on the profile are the ones in the firm profile for documents. A profile save writes them there (once that profile exists); a save of the firm profile for documents by the firm's owner writes them back to the profile.
- **The license, asked in place.** "Post the gig", "Send message" and "Book a call" open a small form for the bar license when it is not verified, with the reason in one line. A license that passes at once (a test account) lets the attorney go straight on: the gig is posted, or the conversation opens. A license that waits for the Lawfecta Team keeps the gig **"Ready to go live when your license is verified"**; it goes live by itself when the Team verifies it, and the attorney gets a notice and an email.
- **Counts for the admin area**: the Jobs page has a second card, "Guided path for new attorneys".

## Where
- Member app: "Get started" (`/dela?tab=start`) for attorneys; Home: the "Complete your profile" card (incomplete profile), or "Set up your firm with DELA" (complete profile, path not finished), or "One thing left from Get started" (a skipped screen); the license form over the gig page, Talent profiles and the Inbox; the gig page and the Projects list ("Ready to go live").
- Server: `/start` (both sides), `/start/draft` (attorney branch), `/start/tools/check`, `/start/tools`, `/start/document`, `/gigs/wait`; `/documents/firm` writes back to the profile; `/gigs` and `/gigs/get` say which drafts wait.
- Database: migration 0177 (table `firm_tools`, table `gig_go_live`, columns on `start_progress`, two triggers, new functions; `dela_start_get`, `dela_start_set` and `dela_admin_start_funnel` gain the attorney side).
- Admin: Jobs page, card "Guided path for new attorneys".

## When
- Offered at the first visit to Home while the attorney's profile is incomplete; once started and not finished, the next visit to Home opens the same screen.
- An attorney with a complete profile who has not done the path sees one card on Home, "Set up your firm with DELA", and opens it when they choose.
- It ends when the attorney clicks one of the three buttons on screen 5, or "I will fill in my profile myself".
- A gig waits from "Post the gig" until the license is verified (or the attorney clicks "Do not post it by itself", or deletes the draft).

## Why
Today an attorney meets three forms that overlap (Profile, the firm profile for documents, Firm details), and the license check before they have seen anything useful. The first value is a document written for their own firm with their own tools; this path gets there in about three minutes and asks for the license only when it is needed.

## How it could go wrong
- **DELA reads something untrue** from the description: only practice areas from DELA's list, two-letter states, court systems the text names and one of the four sizes are kept; everything is shown for review; screen 2 says what DELA could not tell.
- **Sensitive data pasted** on screen 1 (an account number, a Social Security number): stopped before the AI, as everywhere.
- **A pasted tool address that points inside a private network** (an attack on the server): only public https addresses are kept; names that resolve to private addresses, IP addresses in private ranges, localhost, other ports and addresses with a login are refused, checked when added and again when the list is saved. Nothing is fetched in this release.
- **Two clicks**: the tool list is saved as a whole (the same list again changes nothing); the first document uses one request id (the same click gives the same document); a second "wait" on a gig changes nothing; a license verified twice posts the gig once.
- **Permission at the moment it runs**: the wait checks that the attorney manages the gig; going live posts through the same "Post the gig" function, which checks the manager, the license, the budget and the open-gig allowance again at that moment. A gig the attorney no longer manages, or deleted, stops waiting.
- **A license that is verified but the gig cannot go live** (the allowance of open gigs is full, the deadline passed): the gig stays a draft, its page says why, and the attorney gets a notice to post it by hand.
- **Another firm's document or gig**: the path only accepts a document from the attorney's own Library; another firm cannot make a gig wait or read its state.
- **A freelancer opens the attorney's path**: the attorney routes refuse a freelancer; a freelancer at `/dela?tab=start` gets their own path. A member with both sides gets each side's own path; nothing mixes.
- **A manager edits the Library's firm profile**: the owner's profile is never changed by a manager; only the owner's own save writes back.
- **The AI is down**: every screen works by hand; screen 4 can be skipped and the document written later.
- **Cost**: the firm draft on screen 1 and the first document are each free once (setting `onboarding.free_drafts`), on Lawfecta's key only; a member with their own key keeps using it.

## Settings and switches it uses
- Switch `guided_onboarding` (step 96a), through `dela_start_on`: at "staff" it reaches the Lawfecta Team and the listed test accounts. Every part of this release, the gig that waits and the one source for firm facts included, follows it. Nothing new to turn on.
- Setting `onboarding.free_drafts` (1): free whole-profile drafts per member and side; for attorneys it also counts the first document separately.
- Existing: `profiles`, `attorney_verification`, `flex_gigs`, `document_standard`, `playbook_library`, `profile.required.attorney`, `gig.min_budget_cents`, `gig.max_budget_cents`, the Tech catalog (`TECH_GROUPS`), `FORM_LIMITS.software_max` (tools per firm).

## Questions to make it better (answered by Claude in acceleration mode, 2026-11-29)
1. Decision 2: may an attorney save a gig before the license check, with the gig going live by itself once verified? **Yes**, on the same reach as the guided path (Team and test accounts now, everyone when the switch is). No separate switch: it only happens from "Post the gig" on that path, and it never posts a gig before the license counts.
2. Decision 4: are the onboarding drafts free of the monthly DELA actions? **Yes, once per side**, reusing `onboarding.free_drafts`: one free firm draft and one free first document. A second document uses DELA actions as usual.
3. Does DELA open the firm's website or the pasted tool sites in this release? **No.** The addresses are kept (the website on the profile, the tools in `firm_tools` with an empty help address and "not read" state) for release 96b-2, which reads help pages behind its own switch. The screen says so.
4. Where does a pasted tool's name come from? **The attorney's own words, or the address** ("www.acme-case.com" gives "Acme Case").
5. One source for firm facts: which way does it flow? **Both ways, owner only**: a profile save updates the firm profile for documents (once that profile exists, so the Library still asks for size and roles the first time), and the owner's save in the Library updates the profile. A manager's save stays in the Library.
6. What does "Find someone to do this" do with a draft document? **It opens the document with the Delegate panel.** A gig needs an approved document, so the attorney reads and approves it there; DELA never approves on their behalf.
7. Is a high-risk task (conflict check, trust account) offered on screen 4? **No.** The three suggestions and the free draft skip high-risk starters, as the guide does.
8. Does the license form ask for the email or a video call? **Both, as the Profile does**, with the video call needing no email.
9. What if the license is already with the Team when the attorney posts? **No second form**: the dialog says it is with the Team and the gig waits.
10. Does "Send message" continue after a license is sent? **Yes when it passes at once** (a test account); otherwise the attorney is told they can write once it is verified. A message is not queued, because a freelancer should only hear from a verified attorney.
11. Is the "Get set up" page retired? **Not in this release.** It stays for attorneys the path does not reach; retiring it waits until the path is on for everyone.
12. What does Home show after the path when a screen was skipped? **One card naming the first skipped screen**, with a button that opens it.

## Success looks like
- A new attorney lands on "Get started", writes three sentences, and on screen 2 sees the practice areas, states and firm size already chosen.
- Taps and a pasted website make the tool list; Continue saves it and the firm profile for documents names the tools.
- Screen 4's first task produces a document in the Library with the firm's tools in it, free of DELA actions.
- Leaving at screen 3 and coming back opens screen 3.
- "Send message" without a license opens the form; a test account's license passes and the conversation opens.
- "Post the gig" with a license waiting keeps the gig "Ready to go live"; verifying the license posts it and tells the attorney.
- A freelancer never sees the attorney's screens; the admin area counts the attorney path without names.
- The accessibility rules pass on every screen and on the license form.
