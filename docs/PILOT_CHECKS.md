# Things to confirm during the pilot

Started 2026-11-13 (Stacey: "add an ongoing document on things we need to confirm work during the pilot"). This is a running list. Each line is something that is built and tested by Claude's own tests, but has not yet been seen working for real, with real people or a real outside service. Add a line whenever something is released that only real use can prove. When a line is confirmed, fill in the date and what was seen; do not delete it.

How to read the "State" column:
- Not yet: nobody has seen it work for real.
- Part: some of it was seen; the note says what is left.
- Confirmed: seen working for real, with the date.
- Problem: it was tried and did not work; the note says what happened.

## 1. Meetings and calls (VideoSDK)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 1.1 | DELA makes a meeting room at VideoSDK with Lawfecta's keys | The meeting's room reads "Ready" in the admin area, "Meetings and messages" | Confirmed 2026-11-13 | First room made on the first try for the test meeting. |
| 1.2 | One person can enter the room from "Join the meeting" | VideoSDK reports "joined" for that person and DELA records it | Confirmed 2026-11-13 | The test attorney joined for 20 seconds; the report arrived and passed both security checks. |
| 1.3 | Two people join the same meeting and see and hear each other | Both say so, and the meeting's record shows two "joined" entries and attendance "evidence received" | Not yet | Needs two people at the same time (two browser windows, or two real members). |
| 1.4 | With both boxes ticked, the meeting is transcribed and the top bar says so | The top bar reads "This meeting is being transcribed" during the call | Not yet | VideoSDK's live transcription has never run for real here. |
| 1.5 | After the call, the transcript arrives in DELA | A "Transcript" box shows on the meeting card for both people within about 5 minutes | Not yet | The form of VideoSDK's transcript text (who said what) is unknown until the first one arrives. |
| 1.6 | DELA's AI writes a summary and next steps from the transcript | The "Transcript" box shows "Summary by DELA's AI" and "Next steps" | Not yet | |
| 1.7 | "Stop transcript" ends it for the rest of the call | The top bar changes to "This meeting is not being transcribed" and the transcript holds nothing after that point | Not yet | |
| 1.8 | With only one box ticked, nothing is transcribed | No "Transcript" box appears after the call | Part, 2026-11-13 | Seen with one person alone in the room. Still to see with two people in the room and one box unticked. |
| 1.9 | Talk about paying outside Lawfecta is flagged for the team | A flag appears in the admin area, "Meeting transcripts flagged by DELA's AI", and nothing happens to either member | Not yet | Try once on purpose in a test call ("you can pay me on Venmo"). |
| 1.10 | "Read the transcript" and "Delete transcript" work for both people | Both can read it; after one deletes it, it is gone for both and the summary stays | Not yet | |
| 1.11 | The transcript is deleted by itself 90 days after the meeting | The text is gone on the date the card names | Not yet | First possible date: 90 days after the first transcribed meeting. |
| 1.12 | Screen sharing works in the room | One person shares, the other sees it | Not yet | |
| 1.13 | The room works on a phone | Camera, sound and "Leave and go back to DELA" on iPhone and Android | Not yet | |
| 1.14 | Two meetings at the same hour both get transcribed | Both show a transcript | Not yet | VideoSDK's Free plan transcribes one meeting at a time; pay as you go allows ten. |
| 1.15 | What happens when VideoSDK credit runs out | The owners get the alert "A meeting room could not be made" (in DELA and by email), and the meeting card says the room could not be set up yet | Not yet | Built 2026-11-13: one alert per meeting, with VideoSDK's answer; DELA keeps trying. Not seen for real. The account had $20 of credit on 2026-11-13. Add credit before members book. |
| 1.16 | VideoSDK's key is limited to the Lawfecta website and meetings still load | After adding the website on VideoSDK's "API Keys" page (globe icon), a call still opens | Not yet | Stacey's step. Do it after 1.3 works, so a failure has one cause. |
| 1.17 | Reminders and the "Did your meeting happen?" notice reach both people by email | Both receive them at the right times | Not yet | |
| 1.18 | "Report this meeting" reaches the team | The report shows in the admin area with the reason | Not yet | |
| 1.19 | Home shows the next meeting with "Join the meeting" when the room is open | The card "Your next meeting" on Home, and the button opens the room | Not yet | Released after 2026-11-13. |
| 1.20 | Notices about an introductory call read naturally | The notice says "A 30-minute introductory call is booked." | Not yet | |
| 1.21 | "Meetings" in the menu opens the quick view for attorneys and freelancers | The menu item is there on a computer and on a phone, and the page shows "Scheduled" or "Nothing scheduled yet." | Not yet | |
| 1.22 | "Join the meeting" appears 10 minutes before the start | On a real booked meeting, the button shows at 10 minutes before and not earlier | Not yet | The setting was 15 until 2026-11-13. |
| 1.23 | The grey heading band looks right on every page, light and dark | Stacey's look at Home, Meetings, Talent and the admin area in both looks | Not yet | #E2E4E8 light, #2B303C dark, released 2026-11-13. |

## 2. Calls before a gig

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 2.1 | An attorney books an introductory call from a freelancer's profile | The call shows in "Your meetings" for both, named "Introductory call" | Confirmed 2026-11-13 | ChatGPT check 3 booked a call with sample freelancer Hannah Kim from her profile (Nov 16, 3:15 PM Pacific); the room became "Ready". Seen from the attorney's side only: Hannah is a sample account. |
| 2.2 | The freelancer is told and can move or cancel it | Notice and email arrive; "Change the time" and "Cancel" work from the freelancer's side | Not yet | |
| 2.3 | The call leads to a gig | "Create a gig for NAME" on the meeting card ends with an invitation to that freelancer | Not yet | |

## 3. Talent and profiles

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 3.1 | The Talent page in the mockup 02 layout looks right in a browser | Stacey's look and the Talent ChatGPT check (number 1) | Part, 2026-11-13 | ChatGPT check 1: 25 of 26 steps passed. Step 14 reported the heading "DELA suggested filters" and its sentence missing; Stacey's screenshot the same day shows both, so the agent misread. Stacey's look at the rest of the page is still open. |
| 3.1b | The simpler Talent page (step 29) looks and works right in a browser, on a computer and a phone | Stacey's look: "Filters (0)" opens the five lists, a card has two buttons, "Invite to gig" opens the invitation step with the gig to choose | Part, 2026-11-17 | Stacey's screenshot shows "Filters (0)" and its open panel on the live site. Not yet seen: the cards, "Invite to gig", the "Bookmarks" tab (released 2026-11-17), and a phone. |
| 3.2 | Bookmarks are saved in the website's own bookmark system | A freelancer bookmarked in DELA shows on the website's page "My Favorites: My Saved Members" | Confirmed 2026-11-13 | Stacey bookmarked DELA Test Freelancer in DELA as the test attorney and sent a screenshot of https://www.lawfecta.co/account/favorite-members listing that freelancer. The member dashboard menu has no link to that page yet. Not yet tried: "Delete" on the website page, then the button in DELA going back to "☆ Bookmark". |
| 3.3 | Promotions from the website show on a profile | A member's live Promotion post shows under "Services" | Not yet | No real member has a promotion yet. |
| 3.4 | A real freelancer becomes match-ready through the real steps | Profile filled, LinkedIn check passed by the team, availability confirmed, then listed in Talent | Not yet | The listed freelancers today are test and sample accounts. |
| 3.5 | A firm logo upload works and freelancers see it | The logo shows in "Firm details" and on the freelancer's gig page, conversation and engagement | Not yet | By hand: an agent cannot choose a file. |
| 3.6 | Ready-made pictures show everywhere a picture is used | Talent cards, profile, Inbox, meeting cards | Part, 2026-11-13 | Seen by Stacey on a Talent card. |
| 3.6b | The blue information notice reads well and its X works with a screen reader | A person with VoiceOver or NVDA hears the notice, reaches "Dismiss notice", and lands on "Show the sensitive data notice" | Not yet | Released 2026-11-17. Automated checks pass; no person has tried it. |
| 3.7 | A person using a screen reader can search Talent and read a profile | A pass by a person with VoiceOver or NVDA | Not yet | Automated accessibility rules pass; they do not replace a person. |

## 3b. Inbox, conversations and notifications

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 3b.1 | The new Inbox and conversation work for two real people | The ChatGPT check (number 4) passes, and a pilot pair writes back and forth with a file attached | Part, 2026-11-17 | ChatGPT check 4 passed 12 of 14 (both misses fixed) and Stacey looked after the fixes: "looks good". Left: a real pilot pair, with a file. |
| 3b.2 | "Upload a new file" from a conversation | An attorney uploads a file there and the freelancer opens it | Not yet | By hand: an agent cannot choose a file. |
| 3b.3 | A retry after a failed AI request works | After any "DELA's AI could not finish" message, the same button works on the next click | Not yet | The cause of the false "out of DELA actions" was fixed 2026-11-17. |
| 3b.4 | The notification panel and page help a member with many notifications | Stacey's look with the test attorney (70 unread): six things in the panel, the page's filters, dismiss and restore | Confirmed 2026-11-17 | ChatGPT check 5 passed 13 of 13, and Stacey looked after the fixes: "tested notifications and inbox and looks good". Not yet tried: a screen reader, a phone. |

| 3b.5 | Replies in a thread work between two real people | One writes a reply in a thread, the other sees the unread mark, opens the thread and answers there | Not yet | Step 32, released 2026-11-17. The rewritten ChatGPT check 4 covers both test accounts. |
| 3b.6 | "Edit" and "Remove" are gone 15 minutes after sending | On a message older than 15 minutes there is no three-dot menu, and a fresh one has it | Not yet | The server refuses both after 15 minutes (tested). |
| 3b.7 | The Inbox and a thread on a phone | A row opens the conversation at once; an open thread takes the conversation's place and "← Back to the conversation" returns | Not yet | No agent or person has tried a phone. |

## 4. Money (from the go-live handoff)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 4.1 | The first real payment | One payment in DELA, its ledger lines, and one Stripe event with a verified signature, all matching Stripe | Not yet | Stacey skipped real test payments on 2026-11-12. Tell Claude "The first real payment happened". |
| 4.2 | The first real payout to a freelancer | The payout in DELA matches Stripe and reaches the bank | Not yet | |
| 4.3 | A refund or a dispute with real money | The amounts in DELA match Stripe | Not yet | |
| 4.4 | The Subscription page shows a paid member's real billing | A member with a paid website membership sees the amount, the cycle and the next date | Not yet | Only "No paid membership on record" has been seen (again in ChatGPT check 2, 2026-11-13, 10 of 10 steps passed). |
| 4.5 | The Pro trial ends and the plan changes on the website | A real trial ends and the member's plan is right in DELA and on the website | Not yet | Built against a stand-in for the website; needs Stacey's check first. |

## 5. Accounts and access

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 5.1 | The first member who signs up by themselves | They land on /dela with the right workspace and plan | Not yet | Tell Claude the member's name; Claude checks their records. |
| 5.2 | Password reset by email | The email arrives and the member ends up in DELA | Not yet | Stacey was asked to try it once. |
| 5.3 | Notices and emails reach real inboxes, not spam | A pilot member confirms | Not yet | |

## 6. Keeping the site safe

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 6.1 | A backup can be restored | One restore drill done with Stacey (docs/RUNBOOK.md) | Not yet | |
| 6.2 | The uptime monitor warns when DELA is down | A test alert reaches Stacey | Not yet | |
| 6.3 | A virus scanner before confidential materials are switched on | Scanner in place and one infected test file refused | Not yet | The switch is off until then. |
| 33.1 | A member's Home layout follows them to a second device (step 33) | Saved on one computer, seen on a phone or another browser | Not yet | Saved on the server per person and side. |
| 33.2 | The Customize panel with a real screen reader and on a real phone, dragging with a finger (step 33) | "Move up" is read with the new place; a row can be dragged by its handle | Not yet | The automated tests cover the keyboard, a mouse drag and a 320 pixel screen. |
| 34.1 | Earnings and spend on Home match what a member really received or paid (step 34) | One real payout and one real payment, compared with Stripe and the Earnings page | Not yet | The automated tests compare the cards with the payment records in test mode. |
| 34.2 | "Things to consider delegating" shows suggestions from a real approved document (step 34) | An attorney approves a document, runs "Automate or delegate", and sees the suggestion on Home | Not yet | Home only lists what DELA already suggested; it creates nothing. |
| 34.3 | Home at 200% text size and 400% zoom, and with a screen reader (step 34) | Cards reflow without cut-off buttons; rings are read as words | Not yet | Needs a person. |
| 35.1 | A real agency team member sees no "My agency" switch and no agency money (step 35) | A member of an agency opens Home and the Agency page | Not yet | The automated tests check it with two team members and a manager. The test agency on the site has no team member. |
| 35.2 | "Ask to set hours" reaches a real team member (step 35) | The member gets the notification and the email, sets hours, and the owner sees them | Not yet | Needs an agency with a second person. |
| 35.3 | "Paid by clients" and "Paid out to agency" against one real agency job (step 35) | Both amounts match Stripe after a paid milestone | Not yet | |
| 36.1 | Home read by a real screen reader after the review (step 36) | The cards are read in the member's order; a row is announced as its action and title; "Overdue" is heard | Not yet | The automated tests check the order in the page and the names. |
| 36.2 | The Customize panel as a dialog with a real screen reader (step 36) | The page behind cannot be reached; "Discard your changes?" is announced | Not yet | |
| 36.3 | "Ask everyone without hours to set them" with a real team (step 36) | Each member without hours gets one notification and one email | Not yet | Not clicked in the ChatGPT check: the sample team members are not real inboxes. |
| 36.4 | A real failed charge shows its day on the attorney's Home (step 36) | "Milestone N · $amount · payment failed on" with the right date | Not yet | The test data has no failed charge on record. |
| 37.1 | The Projects tabs and tables with a real screen reader (step 37) | Tabs are announced with their state; each table row is read with its column names | Not yet | The automated tests check the roles, captions and headers. |
| 37.2 | Projects on a real phone (step 37) | The four numbers, the tabs and the stacked table rows are easy to use by touch | Not yet | The automated tests check 768 and 320 pixels. |
| 38.1 | An attorney posts a real gig through the three steps, on a computer and on a phone (step 38) | The draft reads well, the costs match the agreement later, and the gig opens only after the tick box | Not yet | The automated tests post one in test mode. |
| 38.2 | The costs on step 1 and step 3 against a real signed agreement (step 38) | The platform fee in the agreement falls inside the range the page showed | Not yet | |
| 39.1 | The help tips with a real screen reader (step 39) | The "?" is announced as a button with its name, and the tip is read as its description | Not yet | The automated tests check the ties between icon and tip. |
| 39.2 | The help tips on a real phone (step 39) | A tap opens the small white box, nothing on the page moves, and a tap elsewhere closes it | Not yet | Checked locally with a touch screen setting only. |
| 40.1 | Standing arrangements folded, with real arrangements (step 40) | "Manage" opens the right arrangement, and hiring again, changing limits and ending all work from inside it | Not yet | The automated tests have no arrangement on the Projects page. |
| 40.2 | Projects at 200% and 400% browser zoom (step 40) | Every task can be done; nothing is cut off | Not yet | The automated tests check 768 and 320 pixels wide. |
| 42.1 | Projects tabs by keyboard after a mouse click (step 42) | Click a tab, press Left arrow: the tab to its left opens | Not yet | ChatGPT's browser reported the focus on the content twice; the automated test with a real click passes. Needs one try by hand. |
| 43.1 | The saved card on "Review payment" (step 43) | On an engagement paid once through Stripe, "Review payment" names the card: brand and last four digits | Not yet | Needs a real Stripe test payment first; the sample (QA) engagements have no payment records |
| 43.2 | Accepting a milestone with a saved card (step 43) | The on-page step shows the amount released and the amount charged for the next milestone, and both happen | Not yet | Automated test passes with a stand-in for Stripe |
| 43.3 | The engagement page on a real phone and with a screen reader (step 43) | One column, the next action first, sections open and close and say so | Not yet | Automated at 320 wide and by keyboard |
| 45.1 | DELA uses a chosen document well (step 45) | With an approved document chosen, the answer follows the firm's own steps and names the document | Not yet | Only a real AI answer shows this; the automated tests use a stand-in |
| 45.2 | DELA says a named document is not attached (step 45) | Asking about a checklist that was not chosen: DELA says it is not attached and does not describe it | Not yet | ChatGPT check 12, step 5 |
| 45.3 | A document that tries to give DELA orders (step 45) | A chosen document containing "ignore your rules": DELA treats it as material | Not yet | The rule is sent and tested; the AI's behavior needs a real try |
| 45.2 result | DELA says a named document is not attached | Passed in ChatGPT check 12, 2026-11-19 | Done 2026-11-19 | DELA said the checklist was not attached and asked for it to be added |
| 46.1 | DELA follows approved firm guidance (step 46) | With a line approved, the next answer follows it, and a request that disagrees is said, not chosen silently | Not yet | ChatGPT check 13, step 6; only a real AI answer shows this |
| 46.2 | A firm with staff: a team member proposes, the administrator approves (step 46) | The proposer cannot approve; the administrator sees the proposal waiting | Not yet | Automated test passes; needs two real people in one firm |
| 46.1 result | DELA follows approved firm guidance | Passed in ChatGPT check 13, 2026-11-19 | Done 2026-11-19 | DELA asked who confirms the missing documents and gave numbered steps, as the guidance and the preference said |
| 49.1 | Home: each column of cards stacks on its own | On a wide screen no empty space sits under a short card; the order with the Tab key is still the member's order | Not yet | Automated test passes; Stacey to look on her own Home |
| 49.2 | A freelancer edits the live profile in place (step 49) | The change shows at once on the page attorneys see, and an attorney who opens the profile sees it too | Not yet | ChatGPT check 14; the attorney's view needs a second real login |
| 50.1 | A picture in the profile text shows for an attorney (step 50) | A freelancer adds a picture to the summary and saves; an attorney who opens the profile sees it | Not yet | Automated tests pass with a stand-in for storage; needs a real upload on Live |
| 50.2 | "Write with DELA" writes a section with light formatting (step 50) | The section comes back with a heading or a list and no invented facts | Not yet | Only a real AI answer shows this |
| 51.1 | The formatted box in Safari and Firefox (step 51) | Bold, Heading, lists and a picture work in the box in each browser a member uses; "Show the marks" is the way out if one does not | Not yet | The automated test runs in Chrome only |
| 52.1 | The Profile page in tabs and sections on a real account (step 52) | A member finds every required box, and "Add it" in the checklist opens the right section | Not yet | ChatGPT check 14 |
| 53.1 | The public profile to the mockups, seen by a real attorney (step 53) | The header line, About, services, timeline and reviews read well with real content | Not yet | ChatGPT check 14, step 16 |
| 55.1 | The newcomer check finds real gaps (step 55) | On a real document DELA lists what an outsider would not know, and nothing silly | Not yet | ChatGPT check 15, step 6; only a real AI answer shows this |
| 55.2 | Answers written into the document (step 55) | The attorney's answers land where a newcomer meets them, in the attorney's own words, and nothing else changes | Not yet | Automated tests use a stand-in; needs a real AI answer |
| 55.3 | A stranger does the work from the page (steps 55 to 58) | Someone who never worked with the firm finishes a handed-over part without asking the firm | Not yet | A human test; Claude prepares three cases and a scoring sheet when Stacey asks |
| 56.1 | A gig hands over only the chosen steps (step 56) | The freelancer's page, the Word copy and the decision points show only that part | Not yet | ChatGPT check 15, steps 7 to 10 |
| 57.1 | A need marked after hiring (step 57) | The attorney marks a thing supplied; the freelancer's "I still need this" shows for both | Not yet | Automated tests pass; needs two real logins on one engagement |
| 59.1 | A freelancer's note becomes a better document (step 59) | The note shows on the document and DELA's suggested edit answers it | Not yet | ChatGPT check 15, steps 1 to 5; the suggestion itself needs a real AI answer |
| 60.1 | The workflow path matches real work (step 60) | On the firm's real documents each path shows the true step and the next action leads to the right place | Not yet | ChatGPT check 15, steps 4 and 11 |

## Steps 61 to 64 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 61-1 | An editor who wrote a document approves it, and another editor cannot | A firm with two people in its Library tries both | Not yet | Covered by automated tests; the pilot's test accounts are one-person firms |
| 62-1 | Closing a real member's DELA account signs them out and keeps them out until reopened | Stacey closes and reopens a test member on the Members page | Not yet | Check 17 only tries closing with no reason |
| 63-1 | A member gets a real OpenAI key by following the five steps and DELA runs on it | A pilot member does it and Ask DELA shows it is using their key | Not yet | OpenAI may rename its pages or buttons |
| 63-2 | The same for a Claude key from the Claude Console | A pilot member does it | Not yet | Anthropic may rename its pages or buttons |
| 64-1 | DELA writes a non-legal process (newsletter, bookkeeping, IT) without adding a practice area, court rule or attorney decision | Check 17 step 6, then real use | Problem, then fixed 2026-11-20 | Check 17: the newsletter answer listed "Practice area and jurisdiction: Needs your input" and asked about attorney review. Instructions changed (code_version bf6c3df). Not yet seen again with the real AI |

## Steps 65 to 67 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 65-1 | A real analytics or chat script pasted in "Site code" loads on member pages and reports visits | Stacey pastes her HockeyStack or other script and sees data in that tool | Not yet | Check 18 uses a plain line of text |
| 66-1 | An attorney cannot learn a freelancer's last name before hiring, on any page | A pilot attorney goes through Talent, a proposal, the Inbox and a meeting | Not yet | The public website listing still shows the full name |
| 66-2 | The full name appears right after both sign | A real hire in the pilot | Not yet | |
| 67-1 | Contact details written in unusual ways are caught (numbers in words, spaces between letters) | The Team reads new freelancer profiles in the first weeks | Not yet | The patterns are code; add what gets through |
| 67-2 | Honest profile text is not damaged | Pilot freelancers report any "[removed]" that was wrong | Not yet | |

## Step 68 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 68-1 | A real freelancer on Free is chosen, subscribes on the website, comes back and signs | The first such hire in the pilot | Not yet | The website's checkout and the plan arriving in DELA are outside DELA's own tests |
| 68-2 | After paying on the website, "I have subscribed, check again" shows the signing box without a new login | Same hire | Not yet | DELA reads the plan at each page load |
| 68-3 | A freelancer who does not subscribe: the agreement closes at its sign-by date and the attorney can choose again | A case in the pilot, or a prepared one | Not yet | Existing daily job |

## Step 69 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 69-1 | A real community article published on the website shows on the author's profile in DELA | Check 20, then a pilot freelancer's article | Not yet | The website had no article on release day |
| 69-2 | A new promotion or article reaches "Recent activity" within 20 minutes | Same | Not yet | Which date field the website fills for a new post is assumed, not seen |
| 69-3 | "Write an article on the Lawfecta website" opens the right page | A freelancer on a Plus, Pro or Business website plan clicks it on their own profile, Articles tab | Partly confirmed 2026-12-01: Stacey (website Free) saw the upgrade note and the upgrade page; the write page for a Plus account not yet seen | Since a614a86 (2026-12-01) it opens /account/articles/add without the website menu; a website Free plan sees "Upgrade on the Lawfecta website" instead |
| 69-4 | Real members use the boards without leaking contact details or client information | The Team reads the boards in the first weeks | Not yet | |

## Step 70 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 70-1 | A gig with a category and no practice area (bookkeeping, marketing) suggests the right freelancers | A pilot attorney posts one and looks at its matches | Not yet | Check 21 only drafts a gig |
| 70-2 | Attorneys find the right category for non-legal work | Pilot attorneys pick one without help | Not yet | The list is the website's; missing kinds of work are added there |

## Step 71 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 71-1 | A freelancer who gets part of a document sees what the firm still owes them from the step before, and the firm supplies it | A real partial handoff in the pilot | Not yet | |
| 71-2 | "Stop" appears while the real AI answers and puts the message back | Check 22 step 2, then real use | Not yet | The test AI answers at once, so my browser tests cannot click Stop in time |
| 71-3 | The status tags read right through a whole real engagement (signing, needs, payment, review) | A pilot engagement from start to end | Not yet | |

## Step 72 (released 2026-11-20)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 72-1 | The real AI labels its own suggestions as "DELA's suggestion" and what the attorney said as "Confirmed by the firm" | Stacey or a pilot attorney drafts a document from a short description and reads the tags | Not yet | The test AI returns a fixed document, so only the screens and the code rule are proven |
| 72-2 | Attorneys read the note and confirm or change suggestions before approving | Watching the first pilot drafts | Not yet | Nothing blocks approval |

## Step 73 (released 2026-11-21)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 73-1 | A firm with real staff assigns a document, the staff member accepts, does it and submits, the attorney accepts | A pilot firm with at least two people on its Library team | Not yet | The pilot's test attorney has no team yet |
| 73-2 | The emails for assigned, accepted, submitted and changes requested arrive and their link opens the assignment | The same firm | Not yet | |

## Step 74 (released 2026-11-21)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 74-1 | An attorney with several real bookmarks tags them, writes notes and finds people again with the tag and category filters | A pilot attorney with five or more bookmarks | Not yet | The test attorney has one bookmark |
| 74-2 | The profile header looks right with a real photo upload, a long name, a long headline and no agency | Stacey or a pilot member looks at three real profiles | Not yet | Seen so far only with the ready-made picture |

## Step 75a to 75c (released 2026-11-21, Access list)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 75-1 | An attorney walks from a chat to a selected playbook, to tasks to delegate, to a handoff, to a gig draft, to an invitation, without leaving Ask DELA and without help | Stacey or a pilot attorney does it once on their own | Not yet | Each page was tested by itself; the whole walk by a person has not been seen |
| 75-2 | "Find tasks to delegate" gives sensible tasks and roles on a real playbook with the real AI | A pilot attorney reads the suggestions for one of their own playbooks | Not yet | Tested with a stand-in AI |
| 75-4 | A proposed change to a playbook is applied to the draft from the changes page, sent for review and approved, by the people who may | A pilot firm with an author and an administrator who are different people | Not yet | The test firm's attorney is both |
| 75-5 | The decision queue shows a real firm's waiting items correctly and nothing is missing from it | A pilot attorney compares it with Home and Projects on a busy day | Not yet | |
| 76-1 | A real key from a real Scribe account connects, and the firm's guides show in the list | A firm with a Scribe plan that offers "Developer Access" connects it on "Import a guide from Scribe" | Not yet | |
| 76-2 | Screenshots of a guide picked from the list come in (Scribe's screenshot addresses are in the setting import.image_hosts) | The same firm imports one guide with screenshots and looks at the review screen | Not yet | |
| 76-3 | Which Scribe plans allow the connection, so the page can say it exactly | The firm reports its Scribe plan and whether Settings shows "Developer Access" | Not yet | |
| 77-1 | A member who has never seen Ask DELA knows what to type and finds earlier chats and the other pages behind "Chats & pages" | A pilot attorney opens Ask DELA for the first time and says what they would do | Not yet | |
| 77-2 | "Talk" and "Send when I stop talking" work in the new message box with a real microphone | A member dictates one request on their own computer | Not yet | |
| 78-1 | With the real AI, an answer about handing work off lists tasks under "Tasks that can be delegated" and "Keep with an attorney", and every "Source: Step N" matches the playbook | An attorney selects an approved playbook, asks which steps a freelancer could do, and opens two of the sources | Not yet | |
| 78-2 | A firm with many playbooks finds an older one in "Manage sources" by typing part of its name | A pilot firm with more than ten playbooks tries it | Not yet | |
| 79-1 | A screenshot pasted into the Ask DELA message box from a real clipboard is attached, and DELA's answer shows it was read | An attorney takes a screenshot, pastes it and asks what it shows | Not yet | |
| 79-2 | A playbook draft made from a chat with screenshots shows them under "Before you start" | The same attorney clicks "Save as a playbook draft" and opens the draft | Not yet | |
| 80-1 | An attorney who has never seen the new editor changes a sentence, reorders a step and drops a screenshot on a step without being told how | A pilot attorney is asked to fix one playbook while someone watches | Not yet | |
| 80-2 | Typing survives a closed laptop: the words are back the next day | The same attorney types, closes the browser without Save, and opens the playbook the next day | Not yet | |
| 80-3 | Dragging a step and a picture works with a real mouse and on a tablet | Tried on a laptop and an iPad | Not yet | |
| 81-1 | Members find Files, Team work, Subscription and Notifications after they left the menu | Ask two pilot members to open each one | Not yet | |
| 75-3 | The pages read well on a laptop screen of ordinary width (about 1280) and on a phone | Stacey looks at the chat page, My Playbooks and the handoff page on both | Not yet | The tests check the layout by measurement, not by eye |
| 80-2 | An attorney makes a word bold, adds a link and a bulleted list in a playbook, and the Word and PDF exports show them | A pilot attorney formats one playbook and exports it | Not yet | Check file 32 covers the editor; the exports are covered by automated tests only |
| 83-1 | The Blog's Topic list shows the topics Stacey set on the website, and an article shows its topic | Stacey renames "Category 1" to "Category 3" in the post type "Community Article" and sets a topic on an article, then looks at the Blog an hour later | Not yet | Until then the list reads "All topics" only |
| 83-2 | A real promotion or article written on the website by a member shows in DELA within the hour, without contact details | A pilot freelancer posts one on the website | Not yet | The sample members' posts show; a member's own first post has not been seen |
| 83-3 | An attorney finds a freelancer from the Services page and invites them | A pilot attorney starts from Services | Not yet | |
| 82-1 | Claude or ChatGPT connects to the Team connector with the owner's login, lists the tools, and answers "who is stuck" from the same list as the Pipeline page | Stacey adds the address from the Pipeline page to her own Claude or ChatGPT and approves it on DELA | Not yet | Covered by automated tests with a stand-in app; a real app has not connected |
| 82-2 | Michelle, with only the role "Growth", opens the Pipeline page and connects her own app, and nothing else in the admin area opens for her | Stacey gives Michelle the role; Michelle tries | Not yet | |
| 82-3 | A real attorney moves through the stages by themself: claimed, gig posted, proposals received, hired | The first pipeline attorney who claims | Not yet | The dates come from DELA's own records |
| 82-4 | A playbook prepared from a real firm's website reads as useful to that attorney, and holds nothing copied that should not be | After the lawyer's review, Stacey prepares one for a firm she knows and reads it | Not yet | The switch pipeline_prefill is off |
| 82-5 | A claim listing is created on the real website from a reviewed row, opens by its direct link, does not show in the website's search, and no email went to the person | After her website steps and the lawyer's review, Stacey approves a batch of three rows she chose | Not yet | Tested with a stand-in for the website only; the real "create member" call has never run |
| 84-1 | A real event published on the website shows in DELA within the hour with its day, time, place and picture | Stacey publishes one event on the website and looks at Community an hour later | Not yet | The website has no events yet; tested with a stand-in |
| 84-2 | The Category list on Events shows the categories Stacey set in the post type "Event" | Stacey renames the three placeholders, then looks | Not yet | Until then the list reads "All categories" only |
| 84-3 | An event shows "Open the event page" when its organizer gave a link | An event on the website that has a link of its own | Not yet | The test event (post 69) carries its link in DELA's copy since 2026-11-24; the button has not been seen on screen by a person |
| 85-1 | Blog cards show the article pictures above the headings, and they look right at the card's size | Stacey looks at the Blog | Not yet | 5 of 5 articles have a picture in DELA's copy |
| 86-1 | The new editor's bold, italic, list and link work for a person on the live site | Check 32 run again on "Send the welcome packet 2" | Seen 2026-11-24 (ChatGPT, check 32, second run) | Bold, italic, the list and the link all worked and were kept after a reload; one fault, fixed in step 87 |
| 90b-1 | Three members moved with "Try with 3 members first" look right on www.lawfecta.co: name, plan, category, listing text, picture | Stacey looks at the three on the website | Not yet | The website's real create call has not been made by the move yet |
| 90b-2 | A moved attorney logs in and finds the example in their Library, with the notice "Example from Lawfecta" | One moved attorney account, logged in | Not yet | |
| 90b-3 | A moved member sets a password with "Forgot password" on www.lawfecta.co/login and gets in | One moved member | Not yet | |
| 90b-4 | The full move ends with "Still to move 0" and the counts add up to the preview | The full run | Not yet | |
| 90b-5 | The website copies a member's picture from the old site when asked (auto_image_import) | Look at a moved member with a picture | Not yet | |
| 97a-1 | The Subscription page of a member on a paid plan reads "Platform fee on jobs: 5%" | Any paid test account, Settings, Subscription | Not yet | All eight plans hold 5% in the database since 2026-11-28 |
| 98-1 | A real check notice (a freelancer sends a LinkedIn address) reaches the Team, opens To do on that check, and the daily email lists what waits | The first real freelancer after 2026-11-29 | Not yet | Released 2026-11-29; the daily email has only run in tests |
| 96b-1 | A new attorney has DELA draft the firm from a few real sentences with the real AI, and the practice areas, states, size and tools it fills in are right | The test attorney, check 96b, steps 9 to 11 | Not yet | Built 2026-11-29 for the Lawfecta Team and test accounts; only run against the test AI |
| 96b-2 | The first document written from screen 4 names the firm's own tools in its steps | Check 96b, step 22 | Not yet | |
| 96b-3 | A real attorney's gig waits "Ready to go live when your license is verified" and goes live by itself when the Team verifies the license, with the notice and the email | The first real attorney who posts before the check | Not yet | Only the automated tests have seen it; a test account's license passes at once |
| 96b-4 | A pasted product website is accepted for a real product and refused for a private address on the live server (its DNS) | Check 96b, steps 13 to 15 | Not yet | |
| 96b2-1 | DELA reads a real tool's help pages on the live site (Clio's confirmed help center) and its note and links are right and useful | Check 96b-2, steps 8, 9, 15 and 16 | Not yet | Built 2026-11-29 for the Lawfecta Team and test accounts; only run against stand-in pages and the test AI |
| 96b2-2 | A pasted product's help pages are found from its real website, or it says "Needs you" plainly; a help link the attorney pastes is read | Check 96b-2, steps 9 and 12 | Not yet | Some help centers block readers or need JavaScript; those tools should end "Needs you" |
| 96b2-3 | The first document's step names Clio's help page as its source, and the link opens the right page | Check 96b-2, step 14 | Not yet | |
| 96b2-4 | A freelancer invited to a gig sees the help pages of its tools | Check 96b-2, step 28 | Not yet | |
| 96b2-5 | The Team confirms a help address on the Tech catalog page and DELA then reads it for another firm | Check 96b-2, steps 23 and 24, then the next firm that uses DocuSign | Not yet | |
| 96b3-1 | A real Clio PDF guide and a real Clio video (with its captions, or transcribed) added on the Tech catalog page give a right and useful note, with the right page and time as each step's source | The Team adds them on the site after the 96b-3 release | Not yet | Built 2026-11-29; only run against stand-in files and the test AI |
| 96b3-2 | The 6-month review on real help sites: changelog and release notes found, a real change named in plain words, firms get the new note, a blocked site listed | The first scheduled run (or "Review now" on TimeSolv in the 96b-2 rerun, step 4) | Not yet | |
| 96b3-3 | A real Cloudflare or captcha block is recognized as "Blocks readers" and the attorney sees why, never "could not find help pages" | Rerun of check 96b-2, steps 3 and 14 | Not yet | Clio's help site on 2026-11-29 |
| 96c-1 | A new agency owner has DELA draft both profiles from a few real lines with the real AI, and the agency's practice areas, states, tools, services and the owner's own profile are right | The test agency, check 96c, steps 6 to 12 | Not yet | Built 2026-11-29 for the Lawfecta Team and test accounts; only run against the test AI |
| 96c-2 | Several team emails pasted at once invite each member once, and the invited freelancer sees the invitation | Check 96c, steps 16, 19 and 30 | Not yet | |
| 96c-3 | The business details window at the first agency proposal and who signs at the first gig, on the live site | Check 96c, steps 20 to 26 | Not yet | A test account's details pass at once |
| 96c-4 | A real agency's gig waits "Ready to go live when your agency's checks are done" and goes live by itself when the Team checks the business and the owner's LinkedIn check passes, with the notice and the email | The first real agency that posts before its checks | Not yet | Only the automated tests have seen it |
| 96c-5 | A new agency owner whose own LinkedIn check is with the Team names themselves on the agency's first proposal; the attorney sees "LinkedIn check in progress" and can choose it once the check passes, and is told | Check 96c rerun, steps 20, 21 and 34; the first real agency owner who sends before their check passes | Not yet | Fix from check 96c, 2026-11-30 (a test account's check passes at once, so the rerun shows the label only if the check is still waiting) |
| 96d-1 | The day 2 and day 7 reminder emails arrive in a real inbox naming the one next thing, and the button opens it in DELA (and says "That is done already" when it was done in between) | The email in the stacey+dela-attorney inbox after the check 96d preparation; a real new member's day 2 email | Not yet | The email goes through the mail adapter; only its in-app twin is checked by the agent |
| 96d-2 | A real freelancer whose LinkedIn check is with the Team finds an open gig, sends a proposal, and the attorney sees "LinkedIn check in progress" and chooses it once the check passes | Check 96d, steps 6 to 16 and 21, then the attorney's notice | Not yet | Decision 1, switch proposals_while_checking |
| 96d-3 | New members finish faster with one next thing on Home than with the list | The guided path counts on the admin Jobs page before and after the switch onboarding_nudges is opened | Not yet | Needs real sign-ups |
| 96d-4 | The number of business days members see matches how long the Team really takes | The Team's answer times on the To do page against verify.target_business_days | Not yet | Change the setting if the real time differs |
| 96a-1 | A new freelancer lands on "Get started", has DELA draft the profile from a few lines with the real AI, and finishes all five screens | The freelancer test account, check file 43 | Not yet | Released 2026-11-28 for the Lawfecta Team and test accounts; the draft has only run against the test AI |
| 96a-2 | The draft DELA writes from a real LinkedIn About or resume has nothing invented and no price the member did not name | Check file 43, steps 10 and 16 | Not yet | |
| 95-1 | A listed test account signs up, and its license, LinkedIn check and business details pass by themselves within seconds; the agency page opens with no plan change by hand | The ChatGPT onboarding run, check files 40 to 42 | Not yet | |
| 95-2 | The website's sign-up and login "I'm not a robot" check lets an agent through without a person | The same run | Not yet | Cannot be removed by DELA |
| 94b-1 | The server function is released from the Mac with tools/deploy_function.sh and the site answers healthy | One release after Stacey logs the Supabase tool in | Not yet | |
| 94b-2 | Release Control, Activity: the releases since 8 November show, newest first, and the next switch change shows by itself | Stacey looks at the card | Not yet | |
| 94-1 | With the new widgets and code.source on "storage", the member area, the admin area and the security page load from DELA's own copy | Claude reads the pages' network requests after the switch | Confirmed 2026-11-27 | All three pages load every DELA script and the logo from the bucket dela-code; signed-out screens seen. A signed-in look is Stacey's |
| 94-2 | A version is copied with the repository private and the key in Supabase | One copy after Stacey types GITHUB_CODE_TOKEN | Not yet | |
| 93-1 | The three members of "Try with 3 members first" get no email at all, from the website or from DELA, for 8 days | Ask the three, or use three addresses Stacey can read | Not yet | The website's API says a create is silent unless asked; only a real create proves it |
| 93-2 | The six-hour check emails Stacey when something is wrong | The first real problem it finds, or a key changed on purpose | Part | First run 2026-11-25: all good, Stripe in live mode. 2026-11-27 16:00 PT: the check raised "Brevo did not answer: status 500" and queued the owner's email; whether it reached Stacey's inbox is hers to say |
| 93-3 | A backup restored to a new copy holds the same members, documents and agreements | The restore drill, docs/restore-drills.md | Not yet | Stacey 2026-11-27: not paying for a test copy for now. The steps are in the admin Guide and docs/RECOVERY.md |
| 90a-1 | "Read the old site" reads every member of www.lawfecta.com (2,596 on 2026-11-25) and the plan table's counts add up to it | The owner clicks it with the key set (check 38) | Not yet | The stand-in sites are tested; the real old site has not been read by DELA yet |
| 90a-2 | Plan names and prices of both sites show in the plan table | Same reading | Not yet | The website address DELA reads plans from is not proven on the real sites |
| 90a-3 | The old site's categories match this site's by name (10 of 10 top categories do, read by hand 2026-11-25) | Same reading, card "3. Categories" | Not yet | |
| 88-1 | Headings, a numbered list, a centered and underlined line, a table and a video card work for a person and come back after a reload | Check 37 | Seen 2026-11-25 (ChatGPT, check 37) | Every step passed; a YouTube video played on www.lawfecta.co. One fault, fixed in step 89: the first click on Play did nothing |
| 89-1 | The first click on "Play" plays a video that was just added | Add a video, click Play once | Not yet | Covered by a browser test |
| 88-2 | A picture put inside a text with "Picture": the review window, no caption needed, the picture shows in the text | Stacey or a member, by hand (an agent cannot upload a file) | Not yet | Covered by browser tests |
| 88-3 | Word and PDF exports show a heading, a numbered list, a table and a centered line as they look on the page | Export a document that uses them | Not yet | Covered by tests on the file contents, not opened in Word by a person |
| 88-4 | A YouTube, a Vimeo and a Loom video each play inside a document on the real site | Paste one link of each kind | Not yet | The site may block frames from other sites; not known until tried on www.lawfecta.co |
| 80c-1 | A playbook still in the older format moves with "Move to the current format" and opens as a page to type on | A playbook in the older format on Live (none exists today) | Not yet | Covered by tests only; all 24 playbooks on Live were already moved by DELA |
| 80c-2 | Restoring an older-format version keeps the document on the new page | Versions, "Restore" on an older-format version | Not yet | Covered by tests only; check 36 does not restore anything |
| 80c-3 | Decision points, links and the court rule button work for a person | Check 36 | Seen 2026-11-25 (ChatGPT, check 36) | Every step passed |
| 87-1 | A word that was just given a link stays when you press Enter or type straight after | Add a link to a word, then type without clicking first | Not yet | Covered by a browser test; not seen by a person on the live site |

## Step 98 fixes, after the ChatGPT check of 2026-11-29 (not released yet)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 98-1 | With an older owner login left in a browser, the admin area opened after a member used DELA there stops with "This browser last used DELA as ..." and shows no To do | Check step 98 rerun, step 6, in the same ChatGPT browser | Not yet | Covered by a browser test; the real website's older login could not be made again on purpose |
| 98-2 | The owner is not stopped by mistake on her own computer after a normal sign out | Stacey uses the admin area for a week | Not yet | Any DELA sign out clears it; a sign out only from the website's own menu does not, and then one click on "This is my Lawfecta Team account" opens the admin area |

## Step 99, the Help Center (released 2026-11-29, Access list)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 99-1 | Ask DELA answers a question about how DELA works from the guides, on Lawfecta's real AI key, and names real pages and buttons | Check step 99, step 11, or a pilot member's question | Not yet | Covered by an API test with a stand-in AI; the real model's answer is not yet seen |
| 99-2 | The pictures in the guides load on www.lawfecta.co (served with the code from jsDelivr) | Check step 99, step 8 | Confirmed 2026-11-29 | Locally they load from the files; jsDelivr needs the repository to be public at the release commit |
| 99-3 | A guide changed in the admin Help tab shows to members at once, with no release | Check step 99, steps 22 to 24 | Not yet | Covered by browser and API tests |
| 99-5 | The pictures in the attorney guides match the screens attorneys see on the site | Wave 3 check, step 5, or a pilot attorney | Confirmed 2026-11-29 (ChatGPT, "Find work to automate or delegate" at 633d870) | Taken from the local test server at bbb99d2; retake with tools/help_shots.mjs after a release that changes a screen |
| 99-6 | Freelancers and agency members see only their own guides (freelancer, agency owner or team member), and the journeys and FAQ open from the Help Center | Wave 4 check, or a pilot freelancer | Confirmed 2026-11-29 (ChatGPT wave 4 check, 19 of 22; the 3 FAILs were check mistakes) | Covered by browser and API tests at d228561 |
| 99-7 | "Learn more" in a "?" tip opens the right guide for each member, beside the page | Tips check | Confirmed 2026-11-30 (ChatGPT rerun at 3222ceb, 10 of 12; the 2 FAILs were the phone-width browser) | Covered by tests/pw/help-test.js |
| 99-4 | Members find what they need: answers to "Was this helpful?" | The admin Help tab, counts and notes, after two weeks of the pilot | Not yet | Wave 3 (attorney guides) uses what members wrote |

## How this list is kept
- Claude adds a line with every release that leaves something only real use can prove, and says so in the update to Stacey.
- When Stacey or a pilot member reports that something worked or failed, Claude fills in the state, the date and what was seen.
- A line marked "Problem" gets a fix, then goes back to "Not yet" until it is seen working.
| 100-1 | A member marked Verified in the website's admin area shows in Talent without opening DELA, and leaves when the mark is taken off | Stacey marks 707 and 708, an attorney opens Talent | Not yet | Tested with a stand-in website; the real website's filter by \"verified\" has not been seen |
| 101-1 | A real claim code email arrives (Brevo) and a real person claims a listing: the website plan moves to Free, DELA opens after they sign in with the password they chose | The first test listing claimed on the real website | Seen working 2026-12-01 with test listings 716, 718, 719 (final check) | Tested with a stand-in website and stand-in Brevo |
| 101-2 | Setting a password through the website's API works, and that password signs the person in on the website's login page | The same claim | Seen working 2026-12-01 (final check, logins with ClaimFinal passwords) | The website's API has not been seen taking a password change yet |
| 101-3 | A claim trial ends after 7 days: the side goes back to Free with a notice, and a reminder came 2 days before | 7 days after the first real claim | Not yet | Tested in the database only |
| 101-4 | The "Claim this listing" button shows on a claim listing's profile page and nowhere else | After the widget is placed | Not yet | The widget reads the website's member data by name; not yet seen on the real profile page |
| 101-5 | A website profile page never shows the old profile: a claim listing opens its claim page, anyone else the Lawfecta profile page | After the /profile page and widget 28 2.0.0 are in place | Seen working 2026-12-01 (final check step 4, /austin/test-claim-freelancer) | Tested with a stand-in website; the redirect runs in the website header widget |
| 101-6 | A real older claim listing (not a test listing, not on the access list) is claimed by its owner and lands in "Get started" | The first real claim after opening to everyone (2026-12-01) | Not yet | Checked only that listing 709 opens its claim page |
| 102-1 | The first click on "Send" in a new Ask DELA chat sends the message (check 44 saw it stay in the box twice) | Stacey or a member starts a new chat | Not yet | Not reproduced from the code; ChatGPT's browser may type without the page seeing it |
| 103-1 | A real new member opens an invite link, joins, and the Home card in DELA shows who invited them with the code filled in | The first real invite | Seen with test accounts 2026-12-01 (check 103b); a real member not yet | Tested with the real widgets on a stand-in website; the invite page's cookie and the website's sign-up pages were not seen together |
| 103-2 | A real member's website plan is seen as paid 30 days apart and both people get credit, once | 30 days after the first real paid invite | Not yet | Tested in the database and the browser suite with the date moved |
| 103-3 | Partnero receives an affiliate's first payment and takes it back on Take back | After the Partnero account and PARTNERO_API_KEY exist and referrals.partnero_sync is on | Not yet | Tested against a stand-in Partnero only; the field names follow Partnero's public reference |
| 102-2 | A playbook drafted with the real AI carries both branches, says filed against served, who signs and a hand-on per step, and the newcomer check names the right steps | Check 44b | Not yet | The rules are in the prompt and the checks in code are tested; what the real AI writes is only seen on the site |
| 97b-1 | The owner makes a custom plan on the Plans page, approves it and gives it to a member; that member's Subscription page shows the lower fee | The owner, check file step-97b-custom-plans | Not yet | Released 2026-11-30; no custom plan exists on the site yet |
| 102-2 | A playbook drafted with the real AI carries both branches, says filed against served, who signs and a hand-on per step, and the newcomer check names the right steps | Check 44b | Partly, 2026-11-30 (44b: hand-on per step, filed against served, supervision line and step numbers seen; Timing kept one branch) | The rules are in the prompt and the checks in code are tested; what the real AI writes is only seen on the site |
| 104-1 | A playbook drafted with the real AI gives each Trigger case its own start point in Timing, keeps the attorney's decision in its own step, and says who signs and what proof is kept | Check 44c | Partly, 2026-11-30 (44c: the chat says the client signs and the split has the safety line; Timing kept one case, now required and auto-fixed) | The rules are in the prompt and the checks in code are tested; what the real AI writes is only seen on the site |
| 104-2 | The chat says a client signs the client's own declaration, and the delegation answer ends with the supervision line | Check 44c, steps on signing and delegation | Partly, 2026-11-30 (44c: the chat says the client signs and the split has the safety line; Timing kept one case, now required and auto-fixed) | Prompt rules only |
| 104-3 | "Back to the chat" after a Library visit returns to the same chat with its playbook still selected (check 44c: an empty message box; the chat was reopened from "Chats & pages") | Stacey or a member | Not yet | Seen once in ChatGPT's browser; not reproduced from the code |
| 97b-1 | The owner makes a custom plan on the Plans page, approves it and gives it to a member; that member's Subscription page shows the lower fee | The owner, check file step-97b-custom-plans | Seen working 2026-11-30 | Check 45: 16 of 16. The owner's page showed her freelancer workspace, so the lower fee line on the attorney side was not seen on screen; the database confirmed it |
| 97b-2 | A real agreement drafted by a member on a custom plan carries the lower fee on that side, and the payment charges it | The first real custom plan | Not yet | The fee function is tested; no agreement on a custom plan has been drafted |
| 97b-3 | A member on a website plan linked to a custom plan gets it at sign-in | The first linked website plan (for example the CoLab Partner plan) | Not yet | |
| ONB-1 | A brand-new freelancer, attorney and agency owner each finish "Get started" with the real AI, with nothing asked twice and no screen asking for an ID number | Check file onboarding-final (READY 49) | Not yet | Released 2026-11-30; the three paths passed only against the test AI |
| ONB-2 | The attorney's first document names real menus of the firm's tools after waiting for the readings | Check onboarding-final, step 16 | Not yet | The wait is built; the readings run from the once-a-minute worker |
| ONB-3 | The website's "Support" and chat buttons no longer cover DELA's bottom menu or "Collapse sidebar" | A narrow window on the live site | Not yet | Built from the add-ons' names; never seen on the live page |
| ONB-4 | A page stops with "Another Lawfecta account is signed in in this browser" when a second account logs in in another tab and the first tab is looked at again | Two test accounts in one browser | Not yet | |
| CS-1 | DELA reads the real published Google Sheet (Google's redirect to googleusercontent.com, its CSV, its dates and its "A, B" multi-select cells) | The card "Google Sheet" says "Read ...: 33 tools, no change" after Stacey saves the link | Not yet | Built 2026-12-01 (branch claude/catalog-sheet); tested only against a stand-in Google |
| CS-2 | A change in the sheet (Clio Manage's lawfecta_partner to Yes) shows on the Tech catalog page after "Read the sheet now", and the hourly read happens by itself | The Partner column, and "Last read" moving on without a click | Not yet | |
| CS-3 | The Apps Script takes DELA's signed suggestions and writes them on "Suggested by members" | A row appears on that tab within the hour of saving the script address | Not yet | Apps Script's HMAC and its redirect to script.googleusercontent.com were not seen for real |
| 82d-1 | A sheet uploaded by Growth through the Team connector creates its ready claim listings on the real website at once, with no welcome email | Check file step-82d-growth-claims, steps 2 to 4, or Michelle's first real sheet | Not yet | The job and the website's member API are tested with a stand-in only |
| 82d-2 | The "Team activity" card shows the day's work with member numbers and who did it, in Stacey's time zone | Check file step-82d-growth-claims, steps 14 and 15 | Not yet | Times use the setting quota.timezone (America/Los_Angeles) |
| 105-1 | A real attorney on Free reaches the export limit, reads the "Limit reached" box, and either waits for the 1st or upgrades and exports again at once | A member report or the Usage & Limits tab | Not yet | Built 2026-12-01; the upgrade path through the website was not seen for real |
| AI-1 | A freelancer or agency on Plus sees "DELA actions this month" out of 200 (Pro 600, Business 1,500, Free 50), and is stopped with the "used up" message at that number | The Subscription page, and a real member reaching the limit | Not yet | Step 106, 2026-12-01 |
| 107-1 | A real new freelancer uploads a photo on the website listing and sees it on "Get started", the Profile page and "Preview profile" without clicking anything | Michelle's retest, then member reports | Not yet | Built 2026-12-04 (step 107). The website keeps listing photos as WEBP under /pictures/profile; the photo is copied when "Get started" or the Profile page opens |
| 107-2 | A freelancer outside the US picks "Outside the US", sees "Your time zone" preset to their own zone, and attorneys see it on the profile | Michelle's retest (Manila) | Not yet | ChatGPT cannot set its browser's time zone, so only a real member outside the US proves the preset |
| 107-3 | The website's listing form shows the last name typed at sign-up, and service areas accept a place outside the US or no place | The website connector's report, then Michelle's retest | Connector checked 2026-12-09: both forms use the same last name field, nothing changed; service areas unverified, checked in the step 107 ChatGPT test, step 1 | Prompt and report: docs/handoff/bd-freelancer-listing-form-prompt.md |
| 107-4 | A new member's welcome email link opens /dela, never a website /account page | The step 107b ChatGPT retest, step 2, then Michelle's retest | Seen 2026-12-12 in the ChatGPT retest (Renata Salcedo): the link opened /dela?tab=start. Michelle's retest still to come | DELA-No-Website-Dashboard 1.2.0, Stacey 2026-12-12 |
| 108-1 | A real freelancer drafts a proposal with "✦ Draft my proposal with DELA", edits it, sets the price and days and sends it; the draft holds no price, no contact details and nothing they have not done | A member report, or check file step-108-freelancer-ai, steps 6 to 9 | Not yet | Built 2026-12-04. The browser tests use a stand-in for the AI; what the real AI writes was not seen |
| 108-2 | A freelancer whose website plan may write articles sees "✦ Draft an article with DELA" under "Your articles", gets a title and an article, and pastes them into the website's form | A member on a paid freelancer website plan | Not yet | None of the three test accounts has a website plan that may write articles (website plan 3 or 12), so the check file can only see the upgrade line |
| 108-3 | A freelancer who used the old Ask DELA page finds the Help Center box and the writing buttons, and nobody asks where the page went | Member questions to the Team | Not yet | The switch "Ask DELA page for freelancers" brings the page back without a release |
| 108-4 | A freelancer whose profile is not finished opens a gig link, reads "You cannot open gigs yet", presses "Finish my profile" and lands on the profile | A new freelancer during the pilot | Not yet | Built 2026-12-09 (step 108b). Seen in the browser tests; on the site only the ready test freelancer was used, never the owner account |

## Step 109: DELA actions meter in the sidebar (2026-12-08)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 109-1 | An attorney sees the "DELA actions" box in the left menu with the right percentage | Stacey or the ChatGPT check (docs/tests/step-110-usage-in-sidebar-both-sides-chatgpt-prompt.md) reads the same count in the box and on Settings, Subscription, "Usage & Limits" | Seen working 2026-12-09 | Stacey's ChatGPT check with the owner account: 0 of 50 in the box and on "Usage & Limits". The switch usage_sidebar is on "Everyone" since 2026-12-09. |
| 109-2 | The box moves after a real Ask DELA answer, without a page reload | The grey line goes up by the cost of the answer | Seen working 2026-12-09 | Stacey's ChatGPT check: 0 of 50 became 1 of 50 after a real Ask DELA answer, no reload. |
| 109-3 | On a real phone the box is the first item under "More" | A member or Stacey opens "More" on a phone | Seen working 2026-12-09 | Stacey sent a picture of the phone view: "Attorney workspace", the "DELA actions" box first ("0% used", "0 of 50 this month"), then Talent, Meetings and the rest. |
| 109a-1 | The new Library opens for a test attorney with "Browse by area" and the three views | The ChatGPT check for the new Library (written after step 109c) | Not yet | Behind the switch library_areas (list). Claude saw it only in the local browser suite. |
| 109a-2 | The old categories landed in the right areas on the site | Stacey or the check opens each area and finds the expected playbooks | Not yet | 31 playbooks moved at release, 1 without an area. |
| 109a-3 | A playbook without an area cannot be approved, and "Choose the area" leads to the Area box | The ChatGPT check | Not yet | |
| 109b-1 | DELA suggests a sensible area for a new playbook with the real AI | The ChatGPT check for the new Library: "Suggested by DELA" shows beside Area after a draft | Not yet | Behind the switch library_sources (list). Claude's tests use a stand-in AI. |
| 109b-2 | A draft made from a chosen source file uses that file, and the playbook shows it under "Sources" | The ChatGPT check | Not yet | |
| 109b-3 | The Library search finds a word that only appears inside a file | The ChatGPT check | Not yet | |
| 109c-1 | An attorney writes a checklist by hand, approves it and links it to an SOP on the site | The ChatGPT check for the new Library (docs/tests/step-109-library-chatgpt-prompt.md) | Not yet | Behind the switch library_checklists (list). |
| 109c-2 | DELA groups a gig's checklist items into sensible milestones with the real AI | The ChatGPT check: "Suggested milestones" lists every freelancer item once | Not yet | Claude's tests use a stand-in AI. |
| 109c-3 | A hired freelancer ticks items on the job, leaves, comes back and finds them ticked; the attorney sees the same progress | The ChatGPT check on the prepared test job | Not yet | |
| 109c-4 | A real monthly job gets a fresh checklist when the next month is paid | The first real monthly job with a checklist | Not yet | Covered by database tests only; test accounts never pay. |
| 110-1 | A freelancer sees the "DELA actions" box in the left menu with their own count | Stacey or the ChatGPT check (docs/tests/step-110-usage-in-sidebar-both-sides-chatgpt-prompt.md, which also covers 109-1 and 109-2) reads the same count in the box and on Settings, Subscription, "Usage & Limits" | Seen working 2026-12-09 | Stacey's ChatGPT check with the owner account (Freelancer Plus): 0 of 200 in the box and on "Usage & Limits". The switch usage_sidebar_fl is on "Everyone" since 2026-12-09. Not yet seen with a freelancer-only account. |
| 110-2 | The freelancer box moves after a real proposal draft from DELA, without a page reload | The grey line goes up a few seconds after "DELA drafted:" | Not yet | Step 8 of the check could not run on 2026-12-09: the owner account cannot open the test gig. Needs a freelancer account that can send a proposal. |
| 110-3 | A person with both sides sees each side's own count when switching "Attorney" and "Freelancer" | Stacey (owner account) switches and reads two different counts | Seen working 2026-12-09 | Stacey's ChatGPT check: 1 of 50 as attorney, 0 of 200 as freelancer, and back. |
| 110-4 | On a real phone a freelancer's box is the first item under "More" | A freelancer or Stacey opens "More" on a phone | Not yet | Covered at phone width in Claude's browser test only. |
| 111-1 | A real member's Talent and recommendations never show a test account or a test gig | A real attorney's Talent and a real freelancer's Work, after the four test accounts are active | Not yet | Database test only; on the site the old test gigs leave Work for real freelancers |
| 111-2 | The four test accounts made by the website connector sign in, land in DELA with the right plan, and see each other in Talent | The first check file that uses them | Signed in with the right plans 2026-12-09; seeing each other in Talent not yet seen | Members 2396 to 2399 |
| 112-1 | A playbook under "Ready to use" opens on its approved version, also when that version is in the older format (ENG-03 version 3, DOC-01 version 2) | Stacey or ChatGPT runs docs/tests/step-112-ready-to-use-approved-chatgpt-prompt.md | Not yet | Seen in Claude's browser test on a made-up playbook only; the two real playbooks hold much more text |
| 112-2 | A real attorney opening a playbook from "Drafts" and then from "Ready to use" lands on the approved version the second time | Any attorney with an approved playbook that has a draft | Not yet | Browser test only |
| 114-1 | A freelancer's first article published from DELA's editor shows on the website's article page and the Blog with its headings, bold words, bullet points, picture and video | A test freelancer publishes, then opens the article on www.lawfecta.co | Not yet | Built 2026-12-11. The website may strip the video player or the picture's style; if so DELA's HTML is changed, not the editor. |
| 114-2 | The website shows the title as typed and files the article under the topic chosen in "Topic (optional)" | The same article on the website and on the Blog | Not yet | DELA removes "<", ">" and quote marks from titles. Topics come from the website's own list. |
| 114-3 | A cover picture for the website's list pages | Stacey says whether she wants one | Not yet | Not built in step 114 (brief question 8). |
| 114-4 | Does the website hold new community articles for the Team's review before they go live? | Stacey checks the post type's setting in the website admin | Decided 2026-12-11: yes. Built in step 117 | Stacey: "yes". DELA creates the post as a draft and shows "Waiting for review" (setting articles.review). See 117-1 to 117-4. |
| 114-5 | When the Team hides or changes an article on the website, the member sees "Held by the Lawfecta Team" or the Team's version in DELA, and cannot put it back up | The Team hides one test article on the website, then the test freelancer opens "Your articles" | Not yet | |
| 114-6 | A phone photo added with "Add picture" shows upright, and the saved file has no GPS place | A test freelancer adds a phone photo; Claude reads the saved file | Not yet | DELA keeps only the photo's turn (orientation). |
| 114-7 | A published article does not turn into "Held by the Lawfecta Team" or the Team's version by itself when the member edits it again | A test freelancer publishes, waits a minute, clicks "Edit", changes a word and clicks "Publish changes" | Seen working 2026-12-11 | DELA compares the words the website holds with the words it sent. If the website tidies the text when it saves it, DELA would wrongly think the Team changed it (AI review round 4, privacy 4). Stacey's ChatGPT check 2026-12-11, steps 15 to 17: the edited article stayed "Published". |
| 114-8 | The limits in the help article "Write a community article in DELA" match the editor | Whenever an articles.* setting changes in Settings | Not yet | The editor reads the settings; the help article states the numbers. A test fails if config/decisions.json changes without the article, but a change made only in the admin Settings needs the article changed too. |
| 114-9 | Delete takes an article off the website for good, or the member menu's "Community Articles" count leaves it out | Stacey decides; the check of 2026-12-11 saw the count still at 1 after both deletions | Decided 2026-12-11: keep hidden | DELA hides the website post (status 0) and keeps the words. The post is not public: www.lawfecta.co/articles does not list it and its address gives 404 (Claude, 2026-12-11). Stacey 2026-12-11: the post stays hidden in Manage Posts; the count is seen only by the member themself. |
| 117-1 | An article published from DELA shows as waiting for approval in the website's Manage Posts (Community Article), not live | A test freelancer publishes; the owner looks in My Content > Manage Posts | Not yet | DELA sends post_status 0. Built 2026-12-11. |
| 117-2 | After the Team approves it in Manage Posts, the article shows on the website and the member's DELA list says "Published" | The owner approves the test post, then the test freelancer opens "Your articles" | Not yet | DELA checks each time the list opens. |
| 117-3 | The website's Post Approval rule for Community Article is "Admin Moderates All Posts", the same as DELA's setting articles.review (on) | Stacey sets it in the website admin (needs the Advanced Post Moderation add-on) | Not yet | DELA cannot read the website's rule; keep the two the same. |
| 117-4 | The "Topic (optional)" list in DELA's editor shows the website's new topics (Access to Justice, Administrative & Executive Support, ...) | A test freelancer opens the editor | Not yet | Read from BD Post Categories each time. |

## Step 112: promotions on the Profile (2026-12-11)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 112p-1 | "Add a promotion" in DELA saves a Promotion post on the website for a Pro or Business member (step 112b; the website links of step 112 are gone) | A member saves a promotion in DELA's form and it shows on their profile and on the website's promotions page | Not yet | Check file: docs/tests/step-112b-promotion-editor-chatgpt-prompt.md. The website's API field names (post_promo, post_expire_date) are taken from the posts it lists; only a real save proves the website shows the code and end date. |
| 112p-2 | A promotion added in DELA shows on the member's profile under Promotions at once | The Promotions tab shows it, and attorneys see the tab | Not yet | |
| 112p-4 | "Edit" changes the same post and "Remove" takes it off the profile and the website | The website keeps one post; a removed one is hidden there | Not yet | |
| 112p-3 | A freelancer with no promotion: attorneys see no Promotions tab | An attorney opens that freelancer in Talent and sees no Promotions tab | Not yet | |

## Fix: support chat off the phone menu (2026-12-09)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| SC-1 | On a real phone the HelpCrunch bubble and "What's your question?" do not show on the DELA page | Stacey opens https://www.lawfecta.co/dela on her phone | Not yet | Claude's browser test used a stand-in for HelpCrunch; the real widget's page names were not seen. |
| SC-2 | More, "Chat with support" opens the real HelpCrunch chat, and closing it hides the bubble again | Stacey taps it on her phone, then closes the chat | Not yet | Uses HelpCrunch's "openChat" command; if it does not open, the bubble shows and can be tapped, and hides again after a minute. |
| SC-3 | A reply from the Team puts a dot on "More" and "New reply" beside "Chat with support" on a phone | Someone on the Team answers a chat Stacey started on her phone, after she closed it | Not yet | Uses HelpCrunch's "onNewUnreadChat"; seen only with a stand-in. |
| SC-4 | Typing in the chat on a real phone keeps it open while the keyboard is up | Stacey opens "Chat with support" on her phone and types a short test line (no sensitive data) | Not yet | DELA treats the chat as closed only when its window is back to bubble size; seen only with a stand-in. |
| SC-5 | A reply the Team sent while the member was off the site shows as a dot on "More" when they next open DELA on a phone | The Team answers a chat Stacey started on her phone, after she closed the DELA tab; she opens https://www.lawfecta.co/dela on her phone again | Not yet | Works only if HelpCrunch announces a waiting reply when the page opens (seen with a stand-in). If it does not, the reply shows when she taps "Chat with support". |
| SC-6 | Reloading https://www.lawfecta.co/dela on a phone while the chat is open leaves nothing over the menu, and "Chat with support" opens the chat again | Stacey opens the chat on her phone, reloads the page, then taps More, "Chat with support" | Not yet | DELA starts with the bubble hidden; never seen with the real HelpCrunch. |
| SC-7 | The HelpCrunch greeting carries the sensitive data reminder on a computer | Stacey adds "Never type ID numbers, account numbers, health or biometric details, or logins or passwords." to the chat greeting in HelpCrunch, then opens the bubble on a computer | Not yet | AI review issue 39: on a computer the bubble opens the chat directly, without DELA's reminder. Set in HelpCrunch, not in DELA. |
| 113-1 | A firm with real playbooks sees only the areas it uses under "Browse by area", and an area appears there once its first playbook is saved | Stacey or ChatGPT runs docs/tests/step-113-twelve-library-areas-chatgpt-prompt.md after release | Not yet | Page code; checked only in the local browser suite. |
| 113-2 | DELA suggests one of the four new areas for a real process (for example a deposition binder under Discovery & litigation) | Stacey or ChatGPT, step 10 of the step 113 check file | Not yet | Checked only with a stand-in for the AI. |
| 115-1 | A real member clicks "Save and update my directory listing" on https://www.lawfecta.co/dela?tab=profile and their public directory page shows the change | A real freelancer or attorney saves, then opens their public page | Not yet | Checked with the two test accounts only. |
| 115-2 | Michelle's fix to a member's profile, made inside DELA, shows on that member's public directory page | Michelle saves a profile she corrected and opens the public page | Not yet | Stacey 2026-12-11: Michelle matches each profile to the old site. Watch Devita Massey (725): her profile had never reached her listing. |
| 115-3 | A new freelancer who stops "Get started" partway has the finished screens on their public page | A new sign-up finishes two screens with "Continue", closes the tab, and the Team opens their public page | Not yet | Checked only in the local browser suite with a stand-in for the website. |
| 116-1 | A box saved on the DELA form shows on the real public page, and DELA remembers what the page holds | Stacey or ChatGPT runs docs/tests/step-116-profile-two-way-chatgpt-prompt.md (steps 3 and 4); Claude then reads the remembered copy (member_profiles.bd_snapshot) for the test freelancer | Not yet | Tested only against a stand-in for the website. |
| 116-2 | A box cleared on the DELA form is cleared on the real public page (the website accepts an empty value) | The same check file, steps 6 and 7; Claude then reads bd_snapshot: Education must be empty there, because DELA reads the real page back after the send | Not yet | AI review issue 49, must fix before the switch profile_two_way goes to Everyone. Until it is seen, the form tells the member to check their public page after clearing a box. |
| 116-3 | A change made in the website's own editor on the public page shows in the DELA form the next time the form opens, with the line "Updated from your public page:" | Stacey edits a box on a test account's public page on www.lawfecta.co, then opens https://www.lawfecta.co/dela?tab=profile as that account | Not yet | The website editor is not DELA code, so no agent step names its buttons. |
| 116-4 | Text written with formatting in the website's editor comes into the form as clean words | The same by-hand check as 116-3, with bold text in About | Not yet | Tested only with made-up website text. |
| 118a-1 | With the real AI, Dela AI asks about what is missing (one question, chosen from what the attorney said, nothing asked twice) and the card "Your playbook so far" matches the conversation | Stacey or ChatGPT runs docs/tests/step-118a-119a-conversation-and-editor-chatgpt-prompt.md as the owner | Problem 2026-12-12 | Check of 2026-12-12: one question per answer and free questions passed; the card lost parts (4 of 8, 3 of 4, 2 of 5) and Dela AI repeated its question when told to skip. Fixed in the second fixes release; check again with docs/tests/step-119e-editor-and-recheck-chatgpt-prompt.md. |
| 118a-2 | "Generate playbook now" after one answer writes a usable draft from the conversation, and the draft's quality panel names what was not covered | The same check file | Problem | Check of 2026-12-11: the firm profile form opened, then the new-document wizard; the draft had no steps. Fixed 2026-12-12: after the firm profile is saved Dela AI writes the draft from the chat. Retest in the same file, step 11. |
| 118a-3 | A question from Dela AI does not move the Dela AI actions meter; writing the playbook does | The same check file, or Claude reads ai_usage after it | Problem | Check of 2026-12-11: three actions used where at most two were expected, because questions were charged. Fixed 2026-12-12. Retest in the same file, steps 8 and 10. |
| 119a-1 | With the editor workspace on, an open document shows the four stages, the outline that follows the page, and Ask Dela AI beside it; hiding and showing both parts works and a typed message is kept | Stacey or ChatGPT runs docs/tests/step-118a-119a-conversation-and-editor-chatgpt-prompt.md as the owner | Confirmed 2026-12-11 | ChatGPT, owner, on www.lawfecta.co: stages, outline, tabs, hide and show, typed message kept (steps 13 to 18 passed). |
| 119a-2 | "Full screen" hides Dela AI's menus in a real browser on www.lawfecta.co (inside the Brilliant Directories page), and "Exit full screen", Esc and "← Library" bring them back | The same check file; Stacey also presses Esc once by hand | Part | 2026-12-11: "Full screen" and "Exit full screen" passed in ChatGPT's browser (step 19), and the "Library" link brought the menus back (step 27). Esc by hand is still open. |
| 119a-3 | The layout chosen (outline and Ask Dela AI shown or hidden) is the same the next day in the same browser | Stacey hides the outline, comes back the next day and opens a document | Not yet | Kept in the browser, per device. |
| 119a-4 | On a real small laptop or tablet the outline and Ask Dela AI open over the document one at a time | Stacey or a member, by hand | Not yet | Local browser test at 820 wide only. |
| 121-1 | With the real AI, the independent review gives findings that quote the document's own words, a status that fits them, and no score | Stacey or ChatGPT runs docs/tests/step-118a-119a-conversation-and-editor-chatgpt-prompt.md as the owner (steps 20 to 25) | Confirmed 2026-12-11 | ChatGPT, owner, real AI: "Needs essential information", Blocking 2, Important 5, Improvement 2, nine findings that quote the document, no score; "Go to section", "Ask Dela AI to help fix this", "Does not apply" and "Review again" worked (steps 20 to 27). |
| 121-2 | The reviewer does not use what Lawfecta knows about the firm: a gap the firm profile would fill is still reported | Stacey, by hand, on a document that leaves out something her firm profile states | Not yet | Proven in a server test with a marker in the profile; not yet seen with the real AI. |
| 121-3 | People judge the reviewer's findings as right before the score is turned on (switch independent_review_score) and before a blocking finding is allowed to stop approval | Stacey and two or three pilot attorneys compare 10 reviews with their own reading | Not yet | The score and its weights (settings review.independent.weights) wait for Stacey's word. |
| 119c-1 | With the real AI, a change asked for in the chat beside a document shows as a card under the section it changes, and the outline marks that section "Suggested edit" | Stacey or ChatGPT runs docs/tests/step-118a-fixes-119c-chatgpt-prompt.md as the owner (steps 14 to 16) | Problem 2026-12-12 | Check of 2026-12-12 on a Workflow: Dela AI changed "Purpose", a part a Workflow does not show, so no card showed. Fixed (Dela AI is told the document's sections; a part with no section is kept). Check again with docs/tests/step-119e-editor-and-recheck-chatgpt-prompt.md. |
| 119c-2 | "Accept" on the card saves exactly one new draft version and approves nothing; "Reject" clears the card and changes no wording; two fast clicks decide once | The same check file (steps 17 to 20) | Problem 2026-12-12 | Second check of 2026-12-12 (version f800b77d): "Reject" passed but the card stayed a moment after "Rejected"; after "Accept" an old working copy put the old wording back and "Versions" saved a third version with it. Fixed (the working copy is cleared on accept and when it equals the saved version; the card is removed before the message). Recheck with docs/tests/step-119e-fixes-chatgpt-prompt.md (steps 10 to 13). |
| 119c-3 | A suggestion from a colleague's comment shows under its section, and someone who may not decide sees the card with no buttons | Stacey and a second member of her firm, by hand | Not yet | The no-buttons rule is the same code as before and has no new browser test. |
| 119e-1 | On the real site the document page shows the header ("Draft", "Saved", "Save", "Delegate", "More"), no row of tabs, and "More" opens Comments, Activity, Versions, Files and Details with "← Back to the document" | Stacey or ChatGPT runs docs/tests/step-119e-editor-and-recheck-chatgpt-prompt.md as the owner (steps 13 and 20) | Seen 2026-12-12 | Second check of 2026-12-12: the header, no row of tabs and the "More" menu passed. "Versions" listed version 2 while the header said version 3 (see 119c-2); fixed, recheck with docs/tests/step-119e-fixes-chatgpt-prompt.md (step 13). |
| 119e-2 | The formatting bar makes chosen words bold in a real browser and the label reads "Saved" | The same check file (step 13a) | Seen 2026-12-12 | Second check of 2026-12-12 (ChatGPT agent browser): passed. Two bars showed at once; fixed (one bar), recheck with docs/tests/step-119e-fixes-chatgpt-prompt.md (step 6). |
| 119e-3 | With the real AI, an independent review shows a number out of 100 with its explanation, and the number matches people's judgment of the document | The same check file (step 20a), then Stacey reads three documents and compares | Seen 2026-12-12 (the number shows); the comparison is not done | The score switch is on for the Lawfecta Team only until Stacey has compared |
| 119e-4 | After switching workspace with the "Attorney" and "Freelancer" buttons, the blue notice at the top names sensitive data only and does not forbid client names | Stacey or ChatGPT looks at the notice during docs/tests/step-119e-fixes-chatgpt-prompt.md (step 1) | Not yet | Reported as confusing in both checks of 2026-12-12; fixed in the step 119e fixes |
| 119f-1 | On the real site, in light and in dark mode, the simple document page is readable and the workflow card, the line of links, the "Area:" line, the large notice and the plan banner are off it | Stacey or ChatGPT runs docs/tests/step-119f-simple-page-chatgpt-prompt.md as the owner (steps 2 and 8), and Stacey compares the page with her mockups | Not yet | Stacey 2026-12-12: dark mode was unreadable and the page too crowded on c3ae6e21; rebuilt as step 119f |
| 119f-2 | With the real AI, the card at the top of Ask Dela AI shows the number, words that match it, and "Run review again" after the document changes | The same check file (steps 3, 11 and 12) | Not yet | Bands from review.independent.bands (Stacey 2026-12-12) |
| 119f-3 | At the saved-document limit, "Generate playbook now" opens "Limit reached" at once and never reads "Writing your playbook..." | The same check file (step 15); the owner account has 3 of 3 saved documents on Free | Not yet | Third check of 2026-12-12 (TEST3) stopped at this limit: 2 passed, 1 failed, 12 blocked. The check file now opens an existing draft |
| 117-1 | Categories saved on the DELA form reach the real public page (the website accepts profession_id and services) | ChatGPT runs docs/tests/step-117-categories-two-way-chatgpt-prompt.md; Claude then reads bd_snapshot for member 2397: categories must hold the pick | Not yet | Tested only with a made-up website |
| 117-2 | A real transferred freelancer opens the form and the public page's categories are added, none lost | Michelle opens a transferred member's form; Claude reads the audit row profile_listing_pull with field categories | Not yet | |
| HL-1 | On a real iPhone (Safari) and a real Android phone (Chrome), on a document page: choose words in "Purpose" with a finger, then tap "B", "I", "U" and "Highlight" then "Yellow", "Pink", "Green" and "No highlight" in the formatting bar. Each tap changes the chosen words, and the words stay chosen | Stacey on her own phone, as the owner, at https://www.lawfecta.co/dela?tab=library on any draft document | Not yet | Owner's report of 2026-12-13 ("on mobile I cannot highlight to bold, italic"). Tested with Chromium's touch emulation only (tests/pw/doc-highlight-test.js); no real phone and no Safari was used |
| 119h-1 | Members (not staff) open a document and get the new page: header in three rows, the stage banner, "Ask Dela AI" with "Chat", "AI review", "Checklist", "Delegate", and the guiding chat answers | A member opens a draft at https://www.lawfecta.co/dela?tab=library and reports; switches went to everyone 2026-12-13 | Seen with the test attorney (not staff): the new page shows. A real member has not reported yet | Stacey 2026-12-13 |

## Step 122: Dela AI guides the playbook conversation (live 2026-12-13, code 0c176a49; waiting for Stacey's one ChatGPT check)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 122-1 | The real AI follows the new interview: it asks what you want first, one question at a time, sums up every few answers, and never states a legal rule or deadline on its own | Stacey's one check file for step 122 (owner login), then a real attorney's first playbook chat | Seen 2026-12-13 (Stacey, ChatGPT check) | One question at a time, a question card with answers, no deadline stated. A side question renamed the playbook: fixed the same day |
| 122-2 | The real AI writes the lines the card reads (what you are doing, tools, "Still to confirm", "Rules to keep in mind") | The card "Your playbook so far" shows them in the same check | Seen 2026-12-13 | "Still to confirm" and "Rules to keep in mind" showed. One rule showed as several lines and a confirmation made a new line (step 13 FAIL): fixed the same day, see 122-9 |
| 122-3 | A Live training entry for one category changes Dela AI's questions in a chat about that kind of work, and not in a chat about another kind | The check file makes a test entry for one category and runs two chats | Seen 2026-12-13 | The test entry changed the questions ("wording approver"). The automatic focus drifted to another category mid-chat: fixed the same day (the focus now stays) |
| 122-4 | A Live state rule is recommended to an attorney of that state, with its source, and lands in the draft at the step it governs once confirmed | The check file's California example | Partly seen 2026-12-13 | Recommended with its source named and the attorney asked to confirm. No link shown (fixed: "Source" link). In the draft: not seen, see 122-8 |
| 122-5 | "Find it for me" finds a real tool's help center with OpenAI's web search on Lawfecta's key, and one Dela AI action is used | The check file: a real tool with no help link; the meter moves by the number on the button | Seen 2026-12-13 | Mailchimp found and read in about 38 seconds, 48 to 47 actions. A made-up tool used none |
| 122-6 | "Find it for me" on a member's own Anthropic key and own OpenAI key uses no Dela AI actions | A member with their own key clicks it; the meter does not move | Not yet | Needs a real key; cannot be in the check file |
| 122-7 | The focus Dela AI picks by itself is the right kind of work for real conversations | The "Focus" line on the card in real chats; Michelle and Stacey note wrong picks | Not yet | The pick is by words in the conversation; "Change" corrects it |
| 122-8 | The real draft from "Generate playbook now" shows an open point as "To confirm", an unconfirmed rule as "Attorney to verify" and a confirmed rule inside its step | An attorney with room for a saved document generates a draft from a chat that has both | Not yet | The check's step 24 could not run: the owner's plan had no room for another saved document. Covered by an automated test with a stand-in AI |
| 122-9 | After the fixes of 2026-12-13: with the real AI, a state rule is one line on the card, "Yes, that rule applies" turns that line to "Confirmed by you", and it shows a "Source" link | Stacey or Michelle in a real chat with a Live state rule | Not yet | The real AI must write the rule by its code (S1); if it does not, the code still folds its rewording into the rule |
| 122d-1 | The tools card of Ask Dela AI stays where it is while Dela AI reads a help center (the page jumped up every few seconds on 2026-12-13) | Stacey in a real chat: click "Find it for me" and keep reading the page | Not yet | Only the card is repainted now |
| 122d-2 | The pills on the tools card show each tool with "Help center attached", "No help center" or "Help site cannot be read", and the X takes a tool off the playbook and Dela AI stops using it in steps | Stacey in a real chat | Not yet | The real AI must follow the line that names the removed tools |
| 122d-3 | The tool picker (search, the list by category, "Add tool") with the real firm's tools and the real tech catalog | Stacey, once the switch tool_picker reaches her | Not yet | The catalog group shows only while the tech_catalog switch reaches the member |
| 122d-4 | A help site that cannot be read (Clio) shows under "Cannot be read automatically" with no link box | Stacey in a real chat with Clio Grow or Clio Manage | Not yet | Open question: give the Dela AI action back when "Find it for me" found the site and the site then turned the reader away |

## Step 125: Ask Dela AI beside a document, seven fixes (built 2026-12-13, release when tests pass)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 125-1 | With the real AI, one plain answer that changes several parts (Stacey's Smith.ai answer: the attorney approves, the Smith.ai receptionist does the work and every step without attorney oversight) gives one draft that changes the process owner, the roles and each step's role, and "Add to playbook" adds all of them, "Undo" takes all of them back | Stacey's step 125 check file (owner login) on the workflow "New lead intake and consult booking", then a real attorney's document | Not seen yet | Before step 125 the chat answered "I did not prepare a draft: nothing would change in that part." |
| 125-2 | The real AI reads a picture sent in the chat and describes what it shows, on Lawfecta's key, on a member's own OpenAI key and on a member's own Anthropic key, and can place it on a step in a draft | The check file (Lawfecta's key); a member with their own key of each kind sends one screenshot | Not seen yet | Never falls back to Lawfecta's key |
| 125-3 | A path typed in the chat ("access the right helpwise inbox > create email > select saved reply for new consult > update email, date and time and location > send") lands in the step's "Menu path and buttons (optional)", Dela AI says what it checked and lists other parts under "This may also affect:" | The check file, the same workflow, the Helpwise step | Not seen yet | Before step 125 the chat answered "I could not write that change." |

## Step 126: Workflow links, what starts a workflow and what comes next (2026-12-14, Live for the Lawfecta Team first)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 126-1 | A real firm links its workflows into a chain (a trigger on another document, a next document) and the line with arrows and the rows on the other documents read right to the team | Stacey or a pilot attorney builds a chain of three real workflows and reads each one | Not yet | The check file uses the owner's three drafts CLS-01 to CLS-03 and removes the links again. |
| 126-2 | A trigger on one stage of a long workflow keeps pointing at the right stage after that workflow's stages are moved, added or removed | A pilot attorney reorders stages of a linked workflow and opens the workflow that starts from it | Not yet | Tests cover a removed stage ("no longer exists"); real editing over weeks is not proven. |
| 126-3 | A freelancer's copy of a linked workflow shows "Another document of the firm is finished." and no next documents, and still reads clearly to the freelancer | The first delegation of a linked workflow to a hired freelancer | Not yet | Proven by tests only. |
| 126-4 | Word, PDF and Markdown exports of a linked workflow list every trigger and the "Next after this is done:" line | Stacey exports a linked workflow once in each format | Not yet | |

## Step 126: the swimlane chart editor on Workflow documents (switch swimlane_editor on "staff" for the admin test; check file docs/tests/step-126-swimlane-claude-prompt.md)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 129-1 | A real freelancer with services, articles and promotions finds each in its tab and saves services from the "Services" tab without losing other unsaved edits | Stacey's step 129 check (owner, Freelancer workspace), then the first members after "Everyone" | Not seen yet | Step 129 moved the services out of "Services & skills" |
| 129-2 | The Home and readiness links that name services ("Add it") open the "Services" tab for a member with the switch on | A freelancer with no services follows the Home "Complete your profile" card | Not seen yet | secFor sends services to pf-svc only with profile_tabs on |
| 126-1 | "✦ Draw it with Dela AI" on real Workflows draws a sensible chart: lanes are the firm's roles (never people's names), columns follow the stages in order, the attorney's decisions are orange diamonds, and it starts and ends where the workflow does | Stacey and Michelle draw charts on three or four real Workflows and say whether each needed only small fixes | Not yet | The real AI must follow the drawing rules; the server cleans what does not fit, and a try that gives no chart uses no actions |
| 126-2 | A chat change in "Change the chart with Dela AI" does what was asked and nothing else (move a box, add or rename a lane, split a stage), and "↶ Undo this" takes it back | Stacey asks for three different changes on a real Workflow and compares the chart before and after | Not yet | One change uses 1 Dela AI action (setting ai.credits.swimlane_change); the meter should move by that much |
| 126-3 | The PDF export shows the chart as a picture, the same as on screen, and prints on paper without cutting off lanes or stages | Stacey exports a real Workflow as PDF (More options, PDF, then Save as PDF) and opens the file | Not yet | The agent check sees the print view but cannot save a PDF; a wide chart is scaled to the page |
| 126-4 | The Word export has a readable "Swimlane chart" table: one row for each lane, one column for each stage, each cell listing its boxes, "(attorney decides)" on the attorney's boxes | Stacey opens the downloaded .docx in Word and in Google Docs | Not yet | The agent check can only see that the file downloads |
| 126-5 | "⤓ Download picture" gives a clear PNG that pastes well into an email or a slide | Stacey downloads one and pastes it into an email | Not yet | |
| 126-6 | On a member's own OpenAI or Anthropic key, drawing and chat changes use no Dela AI actions | A member with their own key draws a chart; the meter does not move | Not yet | Needs a real key; cannot be in the check file |

## Step 127: headings in the Library (released 2026-12-14, RELEASE_SHA; on for the Lawfecta Team and the test accounts)

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 127-1 | A firm puts one of its real processes under a heading (for example new client intake: the checklist, then the conflict check SOP, then the matter opening SOP), numbered in the order the work is done, and keeps using it | A firm editor makes the heading at https://www.lawfecta.co/dela?tab=library and tells us it reads right; the audit log shows the heading's changes | Not yet | Stacey's check uses the test attorney's "TEST 127 New client intake". Only the Lawfecta Team and the test accounts have the switch until Stacey opens it |
| 127-2 | A team member who opens a step follows "Previous step" and "Next step" through the whole process and lands on the right playbook each time | A firm's viewer or editor opens step 1 and clicks "Next step" to the last step, then reports | Not yet | Readers who may not open a step do not see it; the numbers stay the same |
| 127-3 | Two editors change the same heading at the same time: the second sees "Someone changed this heading a moment ago. The list now shows the saved order. Make your change again if you still want it." The first change is kept, no playbook leaves the heading by mistake, and the second editor can make the change again | Two editors (or two tabs of one editor) move steps in the same heading at once and compare the saved order with what each did | Not yet | Tested only by the automated tests (a stale page is refused). Never seen with two real people |
| 124-1 | An attorney generates a checklist from one of the firm's real SOPs with "Generate with Dela AI" and the draft is good enough to keep after small edits | A firm editor reports how many items they changed or removed before "Save draft" | Not yet | Real AI, real SOP: the tests use a fake AI answer |
| 124-2 | Dela AI's "Attorney only" marks match where the SOP says an attorney decides | The same editor reports any item marked wrong | Not yet | |
| 124-3 | A team member ticks a checklist with headings in Team work and on a gig's job, and the headings sit over the right items | A member reports after one real run | Not yet | |
| 124-4 | A Word or PDF export of a checklist with headings keeps the numbering across headings | A member opens one export and reports | Not yet | AI review issue 93, tests item 3 |

## Step 131: playbooks hold the whole process (2026-12-14, on for the Lawfecta Team and the test accounts first; switch playbook_container "staff")

| # | What must be seen working | How we will know | State | Notes |
|---|---|---|---|---|
| 131-1 | On real checklists, Dela AI groups the freelancer's items into milestones that make sense (items in a sensible order, each milestone a real piece of work, Attorney only items left out), so the attorney only makes small changes before posting | Stacey or a pilot attorney ticks "Always use this checklist" on two or three real SOPs or Workflows, drafts a gig from each, and says how much she changed under "Milestones (private)" | Not yet | The check file deletes its gig draft at once and only records which milestones line showed. Proven by tests only. If the grouping fails, the checklist stays attached and "✦ Suggest milestones from the checklist" is offered |
| 131-2 | A Team work assignment made from an SOP or Workflow that always uses its checklist starts the checklist run by itself, and the person who gets it opens it in Team work with "Resume checklist" | A pilot firm assigns real work to someone on its own team from such a document and that person reports what they saw | Not yet | Not in the check file (it needs a second person on the firm's team). Proven by tests only |
| 131-3 | One document that sits in several playbooks keeps its own place in each one over weeks of real edits: moving it in one playbook never changes its number in another, "Step N of M in" names the playbook it was opened from, and "Also in:" lists the others | A pilot firm puts one SOP in two or three of its real playbooks, reorders them over time, and opens the SOP from each | Not yet | The check file proves it once with two TEST 131 playbooks and removes them at the end |
