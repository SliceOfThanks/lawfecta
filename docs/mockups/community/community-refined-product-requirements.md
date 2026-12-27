# Lawfecta Community
## Refined product requirements and UX/UI handoff
December 23, 2026 | Proposed specification incorporating confirmed product decisions and additional marketplace and Member Vault requirements

### 1. Purpose and current-state context

Build a professional community where attorneys, freelancers and agencies can exchange practical knowledge, learn, discover expertise and improve law firm operations. The community should support Lawfecta's marketplace and Dela AI without becoming another social network or duplicating the private work Library.

The existing Community experience includes Events, Blog, Everyone, Freelancer Lounge, and Help with Lawfecta. Preserve those functions, historical content, IDs and links where feasible. The October 2026 Community Help Center master build prompt is a prior reference for Q&A, optional AI assistance, analytics and non-destructive integration; validate its architecture against the actual current Dela environment before implementation. Recent December screenshots were available as extracted text, not pixels. This specification is a proposed UX, not a live UI or backend audit.

### 2. Confirmed decisions

1. Agencies retain Freelancer Lounge access and receive a private Agency Owners Lounge.
2. Only freelancers and agencies can publish member-authored professional articles.
3. Only Lawfecta can publish resources and templates; no member resource submission or upload-to-library workflow.
4. Community is available on every membership plan, with selected premium content.
5. Only Lawfecta hosts educational events at launch.
6. Discussion identities appear as first name, last initial, role and a permitted internal profile link.
7. Course-specific private spaces are available based on program enrollment.
8. A weekly email digest is personalized by member type and interests.
9. Attorneys have a Community master page showing all eligible published member services.
10. Attorneys have a separate Community master page showing all eligible published member promotions.
11. Attorneys and freelancers have separate Member Vault experiences, using the existing Baseline.is embed integration. Agencies also have access to the Freelancer Member Vault (confirmed).

### 3. Information architecture

Keep Community in the existing primary application sidebar. Use a single secondary navigation within Community, not separate top-level application modules.

- **Overview:** personalized discovery, latest conversations, needs an answer, relevant articles/resources, event preview, enrolled programs.
- **Discussions:** Everyone, Freelancer Lounge (freelancer and agency), Agency Owners Lounge (authorized agency owners), Help with Lawfecta. Keep room-specific lists and existing threads.
- **Articles:** rename Blog to Articles; searchable professional learning and member expertise.
- **Resources:** curated Lawfecta templates, educational downloads, guides and checklists.
- **Events:** Lawfecta-hosted webinars, demonstrations, workshops and information sessions. Preserve current card/list view, date and category filters if they exist.
- **Member Services (attorneys only):** consolidated discovery of all eligible published member service listings, linked to their existing service detail and approved engagement workflow.
- **Member Promotions (attorneys only):** separate consolidated discovery of eligible published member promotions and offers linked to their existing promotion details and redemption workflow.
- **Member Vault:** role-specific embedded Baseline.is experience. Attorneys and freelancers see their own separate vault; agencies share the freelancer-side vault.
- **My Programs:** enrolled course-specific spaces; only show individual rooms the member can access.
- **Saved:** bookmarked authorized discussions, articles, resources and events (recommended enhancement; not a blocking launch dependency).
- **Community preferences:** topic interests, followed spaces, notification and digest settings.

An attorney-only lounge was not among the eight decisions. Do not introduce one without approval. Keep generic help and Everyone available to all members. Use a consistent navigation order, with authorized sections and subspaces dynamically displayed. Group desktop navigation into Community (Overview, Discussions, Articles), Learning (Resources, Events, Member Vault, My Programs) and Marketplace (Member Services, Member Promotions, attorney-only). On mobile use a clearly labeled section menu rather than a crowded horizontal bar. These are secondary navigation groups, not additional application sidebar modules. A member who has never enrolled sees a simple legitimate program discovery route, not a list of private cohort names.

### 4. Permission matrix

All rules assume an authenticated active account. Roles and actual subscription/enrollment entitlements must come from trusted server-side state.

| Capability | Attorney | Freelancer | Agency owner | Lawfecta staff |
|---|---|---|---|---|
| Overview, Everyone, Help | Read/post/reply | Read/post/reply | Read/post/reply | Authorized administration |
| Freelancer Lounge | No access | Read/post/reply | Read/post/reply | Authorized moderation |
| Agency Owners Lounge | No access | No access | Read/post/reply | Authorized moderation |
| Professional articles | Read eligible articles | Read + author/publish via configured editorial workflow | Read + author/publish via configured editorial workflow | Editorial administration |
| Resources/templates | View/download eligible items | Same | Same | Create, update, publish, retire |
| Events | View/RSVP eligible events | Same | Same | Create, host, update, cancel |
| Member Services master page | Browse eligible published services | No attorney-facing catalog access; existing own listing management remains | No attorney-facing catalog access; existing own listing management remains | Authorized administration |
| Member Promotions master page | Browse eligible published promotions | No attorney-facing catalog access; existing own promotion management remains | No attorney-facing catalog access; existing own promotion management remains | Authorized administration |
| Member Vault | Attorney vault only | Freelancer vault only | Freelancer vault | Authorized administration |
| Private program space | Only if enrolled | Only if enrolled | Only if enrolled | Authorized program staff |
| Digest | Own eligible content | Own eligible content | Own eligible content | Configure/schedule/monitor |

Agency employee access is not automatically equivalent to owner access. Treat owner permission as explicit until the actual agency account model is confirmed. If team members have distinct accounts, validate which may publish as the agency and whether any non-owner may read the Freelancer Lounge. Lawfecta editorial and moderation privileges must be separately assigned, not granted to ordinary users. Official Lawfecta communications may be administered as first-party content without allowing ordinary attorney accounts to publish articles.

### 5. Separate role, plan and enrollment

Do not confuse paid plan with member type. A free freelancer can participate in Everyone and Freelancer Lounge; a free eligible agency owner has both lounges. A paid attorney cannot access freelancer/agency rooms simply by upgrading. Program access follows valid enrollment, independently of the general plan; upgrades alone do not join a program. If multiple requirements apply, all required conditions must pass.

Configure premium eligibility per content item using stable plan identifiers and/or explicit entitlement IDs. Do not hard-code which plan has access until commercial rules are approved. General discussions and role-appropriate lounges remain part of baseline community access. Premium candidates include advanced Lawfecta guides, template bundles, specialized workshops, and recordings. Publicly discoverable premium content may show a title, description and clear access CTA, but never expose the protected body/file. Private rooms must not expose names, counts, snippets, notifications, or existence to unauthorized accounts.

### 6. Proposed desktop layout

Keep existing global Lawfecta navigation, maroon/burgundy accent, typography and spacing tokens. No new branded sidebar or redundant chat widget. Community becomes a content-led dashboard, not a wall of tabs and posting forms.

```
Existing application sidebar | Community                         Preferences
                             | Search discussions, articles and resources
                             | Overview  Discussions  Articles  Learning ▾  Marketplace ▾*
                             |
                             | What's happening in your community?     | Your spaces
                             | [Ask the Community]                     | Everyone
                             |                                        | Freelancer Lounge*
                             | Relevant discussions                   | Agency Owners Lounge*
                             | [Latest] [Needs an answer] [Solved]    | Help with Lawfecta
                             | [Question + author/role + replies]      | Enrolled program*
                             | [Question + author/role + replies]      |
                             |                                        | Upcoming event
                             | Professional articles                  | [View event]
                             | [article cards]                        |
                             | Resources for you                      | Weekly digest settings
                             | [curated resource cards]                | Member Vault
```

*Visibility is conditional. Marketplace contains Member Services and Member Promotions for attorneys only; Learning contains Resources, Events, Member Vault and My Programs. A role-specific Member Vault link should be directly findable without requiring a search. Use one-column main content plus compact secondary column on desktop. The overview shows a small, useful selection, not every available feed. Search stays visible. Space counts, if used, represent meaningful unread content rather than a permanent total. Default to useful content (recent, relevant or unanswered), not a popularity-only ranking.

### 7. Discussion experience

Move the existing always-visible topic form behind a clear Ask the Community / New discussion button. Preserve title, details, room selection and sensitive-data notice. Let members read first without a long form obstructing the conversation list.

Each discussion row: title, short excerpt if useful, author display name and role, room when browsing across rooms, time, reply count, solved/unanswered status where applicable. Filters: Latest, Needs an answer, Solved, and topic tags. Search and sort should preserve room context. Pinned official help posts appear above regular results and are labeled.

Composer: select eligible room, title/question, body, optional tags, preview, post/cancel. Show audience clearly (e.g. “Visible to freelancers and agency members”). Keep draft if validation or network request fails. Optional Dela AI assistance may suggest a clearer question and similar authorized discussions; never silently publish, expose private material, or require AI usage. A member can keep their original text. The posting workflow remains usable without AI.

Thread detail: title, author/role, room, post and replies; reply action; follow/save if available; report; author edit controls subject to policy; accepted/helpful answer controlled by original author or authorized staff. No direct contact details or external contact buttons to bypass Lawfecta. Help with Lawfecta is for general product questions; account-specific, billing, confidential or urgent support goes to private support.

### 8. Professional articles

All member types can browse permitted articles. Only eligible freelancers/agencies see Write an article and their own drafts. Articles are longer-form educational content, not forum posts. Display title, summary, category/tags, author identity, publish date and reading time only if accurately calculated. Dedicated article detail includes the authorized in-platform author profile link and related eligible content. No direct external lead-capture CTA.

Recommended workflow: draft → submit for editorial review → changes requested or approved/published → archived. This is a recommended moderation decision, not an already approved requirement; if direct publishing is preferred, retain reporting, revision history and staff unpublish controls. Keep existing Blog posts and map them to Articles without accidental loss or public exposure. Article authoring can include images if current approved workflow allows them, but do not use it as a backdoor for publishing downloadable resources or templates.

### 9. Lawfecta resources

Create a member-facing curated catalog, with categories such as firm operations, delegation, legal technology, freelance business, agency operations and education. Filters: topic, format (guide, checklist, template), intended audience and access level. Cards show title, purpose, format, ownership (Lawfecta), and access state; detail shows what is included, update date and download/use action. Premium locked cards show an accurate entitlement CTA. No public file URL for protected downloads. Admins can draft, preview, publish, revise and retire resources. Maintain version, owner, metadata, file pointer and entitlement. Resources are general reusable Lawfecta materials, not the private firm documents in Dela AI Library. If copying an approved template into a personal Library becomes available, use an authorized explicit copy action rather than automatically linking private data.

### 10. Lawfecta-hosted events

Preserve event listings and add audience, date/time/time zone, online/location, host, description, registration/access and event status. Members can filter upcoming/past and relevant topics; only Lawfecta staff can publish or host. No Host event or Submit event button for members. Lawfecta may invite a guest presenter while remaining the organizer. RSVP/join flows check access at registration and attendance. Include reminders, cancellations, calendar add and recording links where supported; recordings have their own access rule. Show full/closed/canceled states accurately. External event links must not expose restricted meeting IDs to ineligible members.

### 11. Private program spaces

Under My Programs, show each program/enrolled cohort that the member is currently authorized to enter, such as the Paratechnologist Program if enrollment is confirmed. A room can include announcements, program Q&A, cohort conversations, Lawfecta-posted learning resources and relevant Lawfecta events. Individual sections inherit the room entitlement; further content entitlements can narrow access. Do not assume an LMS or course platform exists; verify enrollment source and integration.

Provide automatic access grant on verified enrollment, and revoke according to the actual program access policy (completion, cancellation, refund or expiry rules must be decided). Revocation applies to deep links, search, files, notifications and digest. Do not leak private program names or content through a global feed. Staff need an audit trail of enrollment and access changes.

### 11A. Attorney Member Services master page

Purpose: give attorneys one browsable location to discover the services currently published by eligible freelancers and agencies without first opening individual profiles. This is a discovery directory within Community, not a replacement for Talent search or a new service publishing system.

- Include all active, published, eligible services, subject to verified visibility rules, not only featured or promoted services. Exclude drafts, withdrawn, suspended, deleted or otherwise hidden items.
- Search and filter by service category, keyword, professional/agency type and service attributes actually present in the source data. Offer price or delivery filters only if values are consistently available; preserve custom quote options.
- Present service cards with service title, provider's permitted business/profile identity, category, short description, pricing or pricing model if actually published, and an accessible View service action. A card may show a service image only when available. Avoid fabricated ratings, discounts, or delivery guarantees.
- Detail links must use the canonical existing service listing. Respect Lawfecta's existing service interaction rules, including Book a consult or Request a custom quote where configured; do not add an invitation button or expose off-platform contact details. Keep listing creation/editing in the existing freelancer or agency workflow.
- Default to recent/relevant published services; allow sorting and pagination. Distinguish featured placements, if any, from organic results without hiding other published listings.
- Attorney overview can surface a few relevant service cards and View all member services. Do not duplicate the full directory on Overview.

### 11B. Attorney Member Promotions master page

Purpose: a dedicated centralized list of member-published offers and promotions for attorneys, separate from the evergreen services catalog. Reuse existing supported publication workflows and approved promotion source rather than duplicating listing records.

- Include all active, published, attorney-eligible promotions, excluding drafts, withdrawn/suspended content, and expired promotions. Verify when start/end dates or other eligibility fields actually exist.
- Filters: promotion category, provider type, keyword, and published offer type where the source supports them. Sort newest or ending soon if reliable end dates exist.
- Card: offer title, provider identity, concise offer terms, associated service if available, valid-through date if present, and View promotion. Display discount amounts, eligibility and redemption conditions only from the actual published record.
- Detail: full terms, expiration, service/provider link, and existing approved redemption or inquiry action. Revalidate active status when opened or redeemed. Do not add an unsupported checkout or coupon redemption mechanism.
- Show a clear empty state when no active offers are published. No artificial urgency or invented expiration.
- Attorney overview and digest may highlight relevant eligible promotions, with a View all member promotions route. Do not make promotions a substitute for professional discussion or permit forum spam.

### 11C. Role-specific Member Vault (Baseline.is)

Create one role-aware navigation label, Member Vault, but two separate content destinations. The user has confirmed Baseline.is is currently used and supports embedding content. Do not assume exact embed syntax, authentication, domain restriction, tracking or private vault capabilities without verifying the existing configuration and current product documentation.

- Attorney Member Vault: curated attorney-facing benefits, tools, educational material, offers and other authorized vault content as actually configured in Baseline.
- Freelancer Member Vault: separate freelancer-facing content, benefits and learning materials. Agencies use the freelancer vault rather than a third vault (confirmed).
- Use independent approved embed configurations or destinations with explicit audience mapping. Render only the appropriate embed after server-side Lawfecta role/entitlement validation. Do not expose the other audience's embed URL or private content to unauthorized users.
- Define whether free and paid members get the same vault access or selected premium vault content. The general community remains accessible to all plans; vault item gating is not yet defined.
- Keep a native Lawfecta shell (heading, purpose, role-appropriate navigation, loading state, error state, refresh/retry). Embed content responsively with sufficient space, keyboard access and mobile scroll behavior. Use a secure fallback link only if independently authorized.
- If the third-party embed exposes private content via a shareable URL, query parameters, or direct access without authentication, hiding it within Lawfecta is insufficient. Verify the actual provider-side controls and whether the vault is safe to host as an embed; otherwise hold restricted material until a secure solution exists. Avoid storing private case/client information in the vault.
- Protect against unintended cross-origin data exposure; validate embed URL/allowed host, appropriate iframe/CSP policy, privacy impact and any third-party cookie constraints. Do not grant arbitrary user-supplied embed code. Keep secrets server-side and avoid claiming SSO or per-item access unless verified.
- Vault is distinct from the Lawfecta Resources catalog: Resources is first-party published templates and guides; Member Vault is a role-specific external embedded benefit/content experience. Do not ingest, index or duplicate vault contents without explicit approval and actual permissions.
- Track opening the Lawfecta vault page, load/failure only if reliably observable, and permitted navigation/referrals. Do not claim individual external item views without verified supported analytics.

**Illustrative navigation by role**

| Attorney | Freelancer | Agency owner |
|---|---|---|
| Overview | Overview | Overview |
| Discussions: Everyone, Help | Discussions: Everyone, Freelancer Lounge, Help | Discussions: Everyone, Freelancer Lounge, Agency Owners Lounge, Help |
| Articles | Articles + Write an article | Articles + Write an article |
| Member Services | Not shown | Not shown |
| Member Promotions | Not shown | Not shown |
| Resources, Events | Resources, Events | Resources, Events |
| Member Vault (attorney) | Member Vault (freelancer) | Member Vault (freelancer) |
| My Programs (enrolled) | My Programs (enrolled) | My Programs (enrolled) |

### 12. Identity, privacy and trust

Example: “Jordan M. · Freelancer” or “Taylor R. · Agency owner”. These are fictional display examples. Use first name, last initial, current permitted display role and permitted in-platform profile link. For a person representing an agency, distinguish the individual speaker from the agency account; do not display full names, personal email, phone, LinkedIn, website or other blocked contact details. If profile visibility rules do not permit the viewer to open it, render plain text. A role label must not imply verification or credentials that are not actually established. Fully identify contributors internally for moderation through stable IDs, not public display names.

Apply consistent display rules to thread authors, replies, article bylines where appropriate, search snippets and digest. Explicitly warn users not to post client/case identifiers, privileged material or confidential details. Provide reporting for spam, harassment, client data, solicitation and misleading claims. Authorized staff can hide/unpublish, restore or escalate as appropriate, with an audit log. Do not treat the community as a source of case-specific legal advice. Make clear that member contributions are not necessarily reviewed or endorsed by Lawfecta. Moderation and permission checks apply to edits, links and content as well as new posts.

### 13. Weekly personalized digest

Members receive a weekly summary according to preferences and applicable email permissions. New members select interests optionally; use member type as a default if none are chosen. Example sections: useful recent discussions, unanswered questions matching interests, professional articles, resources and upcoming events, with relevant published member services and promotions featured for attorneys where appropriate, and an enrolled-program section only when authorized. Vault updates may link to the correct vault but should not reproduce unverified or private Baseline content. The same agency owner gets one combined digest, not duplicate freelancer and agency copies.

Recommended personalization starts with transparent deterministic rules, not generative AI: filter for permissions, rank by role/selected topics/followed rooms, prioritize recent useful items, deduplicate, limit length. Do not use private legal project, client or conversation data to infer interests. Provide edit preferences, frequency/opt-out and unsubscribe controls. Separate digest opt-out from transactional notices. Pre-send entitlement recheck; links must independently authorize access when clicked. Use safe summaries rather than sensitive excerpts from private spaces; ideally private room updates use generic authorized links and omit discussion text. Never send content from a room whose access expired. Skip an empty edition. Configure day/time, respect time zone where supported, retry idempotently and record delivery status.

Suggested role emphasis:
- Attorney: delegation, firm operations, legal technology and relevant vetted Lawfecta resources.
- Freelancer: business development, workflows, skills, professional articles and freelancer discussions.
- Agency owner: freelancer and agency discussion highlights, scaling operations, team systems, and relevant programs/events.

### 14. Responsive and accessible UX

On narrow screens retain global mobile navigation. Use a scrollable or dropdown Community section switcher, clearly selected; horizontal scroll must not hide essential actions without an affordance. Stack overview cards; show eligible rooms in a simple selector/list; place Ask the Community prominently and use a dedicated accessible composer or full-screen sheet. Do not introduce a second floating chat bubble. Maintain keyboard navigation, clearly labeled controls, visible focus, readable contrast, appropriate touch targets, semantic headings, alt text, predictable form errors and accessible status announcements. Test long titles, narrow layouts, no content, loading, error, locked, denied, pending review, expired enrollment and canceled event.

### 15. Administration, architecture and security

Verified product decisions do not prove the necessary existing BD, Dela or Supabase capabilities. Inventory real routes, roles, database schema, native posting and article workflows, program enrollment, current entitlement checks, event host features, published service and promotion records/status/visibility/URL scheme, current Baseline embed configuration and access controls, mailing tools and storage permissions before engineering. Preserve the source of truth and avoid duplicating existing authentication or content. Use supported integration mechanisms; do not invent API endpoints.

Use centralized access evaluation for member, role, room, content item, plan entitlement, enrollment and administrative permissions. Deny by default when a required authority is unknown. Every read, write, attachment download, search, recommendation, feed, notification and digest is server-authorized; a hidden button alone is not a security boundary. Protect cached and indexed content and revoke stale access across surfaces. Keep stable object IDs and relationships for room, author, discussion/reply, article, resource/version, event, enrollment, entitlement, digest preference and moderation event. Add only missing data structures. Keep content changes non-destructive, migration reversible and existing routes functional wherever feasible.

Admin capabilities: manage spaces, permissions, premium content configuration, resources and events, editorial queues, reports, program access, digest schedule/templates, send diagnostics and role-aware preview. No arbitrary member-created rooms at launch. Separate admin privileges, isolate secrets, validate inputs and generated output, rate-limit posting/sending, audit sensitive changes and minimize personal data.

### 16. Rollout order and acceptance criteria

**Release foundation:** audit, migrations/redirects, access matrix and profile visibility enforcement; do not release private rooms before authorization tests.
**Core UX:** unified Community overview, discussions, room switching, Articles rename and author gating, curated resources, hosted events, attorney service and promotion master pages, role-specific Member Vault when safe embed configuration is verified, and programs when valid enrollment is integrated.
**Re-engagement:** digest preferences, permission-filtered weekly digest, saved/follow features if approved; track usefulness and moderation.
**Enhancements:** optionally bring forward validated existing AI Q&A, semantic discovery, solved/needs-answer functionality and marketplace attribution from the earlier prompt. Do not remove working functionality; schedule new AI features only after checking current scope, costs and access controls.

Required tests:
- Free and paid attorney, freelancer, agency owner, agency employee, admin and logged-out sessions.
- Agency owner can open both lounges; attorney cannot access either; freelancer cannot access Agency Owners Lounge.
- Unauthorized direct routes, API requests, attachments, search results, cached feeds and emails never expose restricted content.
- Attorney has no article author action and author endpoint rejects unauthorized requests; eligible members can author according to approved workflow.
- Ordinary members cannot create resources or events, even through direct requests.
- Attorney master pages enumerate eligible published service and promotion inventory without duplicates, including unfeatured listings; edits, withdrawals, suspensions and expiration are reflected. No unauthorized catalog access or off-platform contact exposure. Canonical listings and engagement actions continue working.
- Attorney and freelancer vault embeds resolve to their correct separate configurations; cross-role routes/access and fallback URLs cannot expose restricted content; agencies receive access to the Freelancer Member Vault. Test load failures, mobile, keyboard and third-party restrictions.
- Premium lock/upgrade/downgrade transitions; general community remains available.
- Valid enrollment grants correct room only; expired/revoked enrollment denies room and future email content.
- Identity exactly follows policy; profile links are viewer-specific; contact details do not leak.
- Digest reflects member type/interests, avoids duplication, respects opt-outs, excludes inaccessible items at send and click time.
- Existing discussion posts, replies, article IDs, events, relevant functionality and navigation retained; mobile accessibility and error states tested.

Track eligible active members, return visits, posts/answers, answer rate and time to first answer, solved rate where implemented, article reads and submissions, resource use, service/promotion catalog views and eligible listing referrals, role-specific vault visits and observable load failures, event registration/attendance, program engagement, digest delivery/click/unsubscribe, permitted profile referrals and moderation workload. Segment by role and plan. Count marketplace transactions only if reliably attributed; do not claim causation from clicks. Avoid storing confidential text in analytics.

### 17. Outstanding product decisions before implementation

- Which specific plans, items and recordings are premium; whether premium content is exclusively gated or previewable.
- Whether eligible article authors publish immediately or require Lawfecta review (review recommended at launch).
- Which agency team-member roles can participate or author, and how agency representation appears on articles.
- Course enrollment system and access duration after completion, cancellation or refund.
- Digest default enrollment/consent, sender, schedule and preferred content length; verify deliverability requirements.
- Whether a dedicated attorney-only lounge is desirable later (not included in the approved scope).
- Establish content-level premium vault rules and map confirmed agency vault access to the actual agency team permission model.
- Verify the existing source and publication workflow for services and promotions, their audience/expiry/contact rules, and canonical detail links before build.
- Provide or discover both current Baseline.is embed configurations and verify actual content separation, provider-side access control, and permitted use.
- Existing platform capability audit, migration plan and release approval.

No private-room or premium entitlement assumptions should be silently converted into production policy. This document describes the proposed design; no production changes have been made.
