# DELA help review: what is built, what help exists, and the help docs to create

Written 2026-11-29 from the code released as step 98 (code_version 1b52cbc). Plan for the build: docs/briefs/step-99-help-center.md.

## 1. The short answer
- DELA has a large, working product: about 31 feature areas for attorneys, about 30 for freelancers, and a full agency system.
- Members have no help articles. They get one-line hints, a short setup checklist and the DELA guide's one to three sentence suggestions. None of it says why to use a feature, what the goal is, or how to get the most from it, and there are no pictures of member screens anywhere.
- The Help page sends members to Ask DELA for "how DELA works", but Ask DELA has no description of DELA's own features, so it guesses.
- All help text is inside the code, so fixing one sentence needs a release.

The fix is a Help Center inside DELA: about 75 feature articles plus journeys, quick starts, a glossary, FAQ and plan guides, each with annotated screenshots and flow diagrams, editable in the admin area, and used by Ask DELA to answer how-to questions.

## 2. The standard every help doc must meet
Each article says: what this guide covers, what the feature is, why you would use it, how to use it (numbered steps, one annotated screenshot per step), the goal, and how to use it to full capacity. It also lists rules and common mistakes, what to do if something goes wrong, and related articles. Template: docs/help/TEMPLATE.md.

## 3. What help exists today, scored
Score: 0 = missing, 1 = partly there, 2 = meets the standard.

| Help today | Where | What | Why | How | Goal | Full capacity | Visuals |
|---|---|---|---|---|---|---|---|
| Help page | Settings menu, Help | 1 | 0 | 0 | 0 | 0 | 0 |
| DELA guide (next step on Home) | Home | 1 | 1 | 1 | 1 | 0 | 0 |
| Help tips "?" (21 shared terms plus screen tips) | Profile, Library, Projects, Work, Bench, Usage | 2 | 0 | 0 | 0 | 0 | 0 |
| Get set up (attorneys, 6 steps) | Menu | 1 | 0 | 1 | 1 | 0 | 0 |
| Get started (freelancers, 5 screens; Lawfecta Team and test accounts only) | tab=start | 1 | 0 | 2 | 1 | 0 | 0 |
| Own AI key steps | Home card, Settings | 2 | 1 | 2 | 1 | 0 | 0 |
| "Not sure where to start?" panels (3) | Ask DELA, Library, Get started | 1 | 0 | 1 | 0 | 0 | 0 |
| Empty states (about 88) | Every list | 1 | 0 | 1 | 0 | 0 | 0 |
| Security page | /security | 2 | 2 | 1 | 1 | 0 | 0 |
| Ask DELA for "how does DELA work" | Ask DELA | 0 (no product knowledge) | 0 | 0 | 0 | 0 | 0 |
| Admin Guide tab (Lawfecta Team only) | Admin | 2 | 1 | 2 | 1 | 0 | 1 (backup section only) |

Screens with no help tip at all: Home, Ask DELA, Files, Talent, Inbox, Meetings, Notifications, Earnings, Agency (apart from Bench), Team work, Community, Services, Promotions, Get set up, Get started, Subscription, Settings, Connect, Help.

## 4. Feature review by audience, with the help each needs
"Today" is the help a member sees now. Every row needs a full article.

### 4a. Everyone (attorneys and freelancers)
| Feature | Today | Article to write |
|---|---|---|
| What DELA is, the two sides, one person with both sides | none | What DELA is; Switching sides |
| Plans, limits and the 80% banner | Subscription tabs | Plans and limits (one per side) |
| DELA actions (credits), Usage page | Usage numbers | DELA actions and your usage |
| Own OpenAI or Claude key | 5 steps, no pictures | Use your own AI key |
| Ask DELA: chat, sources, Talk, screenshots, saved chats, Stop, 90-day deletion | one subtitle | Ask DELA, start to finish |
| DELA instructions and "What DELA knows about you" | example text | Teach DELA how you work |
| Sensitive data rule | notice card | What never goes in DELA |
| Off-platform rule (messages and proposals held) | warning text | Keeping work on Lawfecta |
| Fees ({fee} each side, minimums), refunds | tips | Fees, minimums and refunds |
| Inbox: threads, edit within 15 minutes, report, AI reply tools | none | Messages and the Inbox |
| Meetings: booking, availability, joining, consent for transcripts, report | none | Meetings and calls |
| Agreements and e-signature, new versions, 14 days to sign | tips | Agreements and signing |
| Disputes, settlement offers, chargebacks | tip | Disputes and chargebacks |
| Reviews, editing window, responses | none | Reviews |
| Monthly engagements and standing arrangements | tips | Monthly and repeat work |
| Notifications and email choices | none | Notifications and emails |
| Settings, Account and security, password and email changes | none | Your settings and account |
| Subscription: upgrade, downgrade, billing on the website | none | Change your plan |
| Community: events, blog, discussions | none | Community |
| DELA in ChatGPT and Claude (connector) | setup card | Use DELA from ChatGPT or Claude |
| Webhooks | setup card | Webhooks (advanced) |

### 4b. Attorneys
| Feature | Today | Article to write |
|---|---|---|
| Get set up (6 steps, reminders on days 2 and 7) | one line per step | Your first week: Get set up |
| License and identity check, yearly re-check | form hints | Get verified as an attorney |
| Firm details, signatory, logo, staff | form hints | Firm details |
| Library and the four document types | "Ready to use" tip | The Library and the four document types |
| New document: starters, describe it, from a chat | one panel | Create your first document |
| Self-check, RACI, KPIs, IDs, review dates | tips | The quality self-check |
| Edit, comment, suggested edits, versions, approve | none | Review, approve and version |
| Library roles and guests | none | Who can see and edit your Library |
| Pictures in documents, Box, Arrow, Blur | none | Add pictures safely |
| Exports (Word, PDF, Markdown, web page, CSV, checklist) | none | Export a document |
| Import from Scribe (file or account) | one line | Import from Scribe |
| Process Recorder (beta) | consent text | Record a process |
| Files: folders, versions, trash, storage | none | Files |
| Automate or delegate | none | Find work to automate or delegate |
| Handoff kit (access list only) | none | Hand off part of a document (hidden until on) |
| Post a gig (3 steps, 14 days open, sensitive job box) | gig sheet tips | Post a gig |
| "Check the scope" | none | Get the scope right |
| Talent search, filters, "Help me find a fit" | none | Find the right freelancer |
| Bookmarks, tags and notes | none | Keep a shortlist |
| Services and Promotions pages | none | Browse services and promotions |
| Compare proposals and choose | none | Compare proposals and hire |
| Pay milestones, DELA's check, 7 days to review, 2 rounds of changes | tips | Pay and review work |
| Cancel and refunds | none | Cancel an engagement |
| Trusted bench (firm bench on Business) | tip | Build your trusted bench |
| Team work (access list only) | none | Assign work to your team (hidden until on) |
| Customize Home | none | Make Home yours |

### 4c. Freelancers
| Feature | Today | Article to write |
|---|---|---|
| Get started guided path (Lawfecta Team and test accounts only) | one line per screen | Get started in 10 minutes (hidden until on) |
| Match-ready: required items, LinkedIn check, availability every 14 days | progress card | Become match-ready |
| LinkedIn check | one line | The LinkedIn check |
| Live profile, hidden last name until hired | none | Your live profile |
| Contact details removed from profiles | notice email | Why contact details are removed |
| Services and prices | field hints | Services and prices that win work |
| Promotions (posted on the Lawfecta website) | none | Promotions |
| Work tab: invitations, matches, open gigs, drafts | none | The Work tab |
| "Why it fits" and gig alerts | none | How matching works |
| Gig questions | warning text | Ask a question about a gig |
| Proposals and the monthly allowance | counter | Write a proposal that wins |
| Free until hired | agreement page text | Start free, subscribe when hired |
| Deliver a milestone and pass DELA's check (90 of 100) | tips | Deliver work and get paid |
| Earnings and Stripe payout setup | payout card | Set up payouts |
| Payout holds | status lines | Why a payout is waiting |
| Past-client reviews | none | Ask past clients for reviews |
| Joining an attorney's bench | none | Joining a bench |
| Ask DELA for freelancers | one subtitle | Ask DELA for your own work |

### 4d. Agencies (freelancer Business plan)
| Feature | Today | Article to write |
|---|---|---|
| Becoming an agency | Agency page text | Run your agency on DELA |
| Business details check | status line | The business check |
| Team and seats (3 including the owner) | none | Invite your team |
| Team member view ("Agencies you work with") | none | For team members: working in an agency |
| Agency Home (My work and My agency) | none | Your agency dashboard |
| Agency profile ("Let DELA draft it") | card | Your agency profile |
| Proposals as the agency, "Who will do this work" | none | Propose as an agency |
| Bench and fee split, bench agreements, Plus minimum | Bench tips | Your bench and the fee split |
| Bench assignments and payout holds | tips | Assign bench members and pay them |
| The agency's own gigs (Library, Talent, the fee rules) | none | Post your own gigs |
| Subcontracting, the disclosure, "No subcontractors on this engagement" | none | Subcontracting the right way |
| Downgrade or lapsed plan | none | If your agency plan ends |
| Agency guided path (96c) | not built | Agency quick start (hidden until built) |

## 5. Types of help docs to create
1. **Feature articles**: the tables above, about 75.
2. **Journeys**: Day 1, Week 1, Month 1, plus a "Full capacity" checklist, for five readers:
   - Solo attorney (Free or Plus): verify, first document, first gig, first hire.
   - Firm on Business: seats, shared actions, firm bench, Library roles, Team work.
   - Freelancer: match-ready, first proposal, first payout, first review, a bench invitation.
   - Agency owner: business check, team, agency proposals, bench, own gigs, subcontracting.
   - Agency team member: joining, assigned work, hours, payouts.
3. **Quick starts**: one page per side, the five things to do first.
4. **Glossary**: grow the 21 shared terms to about 60, each linking to its article and shown in help tips.
5. **FAQ and troubleshooting**: payout waiting, proposal or message held, "not match-ready", contact details removed, a limit reached, own key refused, a gig I cannot post, a dispute I opened.
6. **Plan guides**: what each plan unlocks for each side, and when an upgrade pays for itself.
7. **Policy explainers in plain words**: sensitive data, off-platform rule, fees and minimums, refunds, disputes, reviews.
8. **Visuals**: annotated screenshots (numbered boxes and arrows, test names blurred, light and dark), retaken automatically each release; flow diagrams for hiring (gig to proposal to agreement to milestone to payout), the bench split, bench hire fees, the dispute timeline and the own key setup.

## 6. Features that are off or unfinished
Pitches, confidential materials, standing arrangements, the handoff kit, Team work, the guided paths, trials. Their articles are written now and stay hidden. Each article names its feature's switch; when the switch goes on in the admin area, the article shows to the same people at the same moment. The admin Help tab says "Hidden: waiting on switch ..." with a button to that switch.

## 7. Order of work
1. This review and the brief (now).
2. The Help Center itself, plus the "Everyone" articles and the two quick starts.
3. Attorney articles.
4. Freelancer articles.
5. Agency articles, journeys and FAQ.
Each wave ends with a ChatGPT test that covers attorneys, freelancers, agency owners and team members, mistakes and misuse included.
