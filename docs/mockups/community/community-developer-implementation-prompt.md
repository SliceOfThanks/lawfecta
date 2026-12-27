# Lawfecta Community: Master Developer Implementation Prompt

**Purpose:** Audit, improve, and implement the role-specific Lawfecta Community experience in the existing Lawfecta / Dela AI application without losing any existing functionality, content, permissions, integrations, or member workflows.

**Audience:** Developer or engineering agent with authorized access to the existing application, repository, configuration, and relevant systems.

## 1. Your assignment and governing references

You are implementing an enhancement to an existing live product, not creating a replacement community application from scratch. Your job is to understand the current implementation first, preserve everything that remains useful, then introduce the approved requirements and UX/UI in a safe, maintainable, tested sequence.

Read the following together before proposing an implementation:

1. **Lawfecta Community Developer Handoff.pdf**: product decisions, role-specific wireframes, functionality, permissions, workflows, integration contracts, security, rollout, and release criteria.
2. **Lawfecta Community Interactive Mockups.html**: interactive design reference for attorney, freelancer, and agency experiences, including navigation and illustrative screen states.
3. **Lawfecta Community - Refined Product Requirements.md**: detailed approved product decisions and supporting specifications.
4. The actual current Lawfecta application, existing Community implementation, relevant project documentation, repository instructions, database schema, integration configurations, and verified production behavior.

The mockups are design references, not production source code or a complete inventory of existing features. They contain fictional/sample content and are not evidence that a route, API, database table, action, entitlement, integration, or event is already implemented. The PDF includes reconstructed wireframes. Use established application components and design tokens, not hard-coded prototype data or a separate application shell.

**Priority order:** Preserve existing authorized behavior and data unless an explicit approved decision changes it. Apply the confirmed product requirements. Use the mockups for intended presentation and interaction. Where the sources disagree or the current system has additional features, document the difference and ask the product owner to resolve it before any destructive, access-changing, or policy-sensitive implementation. Do not assume an omission in a mockup is a removal request.

## 2. Mandatory Phase 0: Audit the existing Community before development

**STOP before changing code, configurations, schema, content, routes, permissions, or the live website.** Perform a read-only audit first. Do not run destructive migrations, seed production, send real notifications, change memberships, or publish content during discovery. Use authorized test accounts, sanitized data, and a safe environment. If staging or an isolated environment is unavailable, propose a safe replica or development/test strategy and obtain approval before risky work. Do not expose secrets or member/client data in audit evidence.

### 2.1 Inspect the current user experience

Walk the actual Community from start to finish as an attorney, freelancer, and agency owner. Where applicable, inspect agency non-owner staff behavior, existing free and paid plans, enrolled and unenrolled users, and authorized administrative roles. If credentials or a legitimate test environment are missing, record the gap instead of claiming verification.

Inventory desktop and mobile experiences, all reachable screens, deep links, sections, content formats, action menus, navigation, forms, filters, search, sorting, pagination, status badges, permission states, notifications, emails, help paths, and accessibility behavior. Test both normal and error/empty states. Capture screenshots or recordings of the current state using non-sensitive data.

Start with the known current Community areas: Events, Blog, Everyone, Freelancer Lounge, and Help with Lawfecta. These are starting points, not the complete list. Discover everything additional, including hidden or conditional features, legacy URLs, staff-only controls, optional Dela AI/Q&A/help functions, moderation, reporting, attachments, accepted answers, follow/save behavior, event registration, existing article publishing, analytics, integrations and plan restrictions, where they actually exist.

Trace every member-facing action through to the result. Example: when a user posts, replies, edits, deletes, follows, opens a service, registers, or changes notification settings, determine the real UI, backend, data and authorization behavior. Inventory functionality outside Community that depends on its records or routes, including marketplace profiles and listing editors, email links and support workflows.

### 2.2 Audit technical implementation and data

Determine the real architecture from the code and configuration. Lawfecta uses existing systems that may include Brilliant Directories, Dela AI, Supabase, Baseline.is and mailing/integration providers. Do not invent exact endpoints, permissions, tables, fields, provider capabilities, or the source of truth. Verify current documentation/configuration as necessary.

- Identify application entry points, routes and redirects, frontend components, styles, accessibility utilities, authentication/session boundaries, backend handlers, database/storage objects, triggers, jobs, webhooks, search/indexes, caching, analytics and integrations relevant to Community.
- Identify canonical records and stable IDs: members, roles, agency owner/staff relationships, membership plans, entitlements, discussions/replies, Blog/articles, resources, events/registrations, member services/promotions, program/cohort enrollments, and any existing saved/follow/preferences records.
- Map actual read/write authorization for every action and field, including profile visibility, direct routes, file downloads, search, and secondary surfaces. Distinguish existing behavior from an unverified assumption or an observed security issue.
- Audit publication status, timestamps, URLs, audience, expiration, author attribution, moderation status and dependencies. Reconcile counts by record type/status without exposing member content.
- Verify the two intended Baseline destinations and current embed configuration, provider-side security, and failure behavior. Establish whether restricted content is actually protected outside the Lawfecta shell.
- Determine existing digest/notification sending provider, subscriptions, consent, suppression, schedules, idempotency and deliverability behavior. Avoid duplicate notifications and accidental mail sends.
- Identify the correct Lawfecta environment/domain, repository/version, feature flags, release process, rollback facilities, backups and safe testing options. Do not assume production and staging are equivalent.

### 2.3 Produce a feature preservation register

Create a maintained, evidence-backed register. Every existing feature, action, content type and significant integration must have an entry, including features absent from the mockups.

| ID | Existing feature/action | Where and which roles/plans see it | Current route, component, data source and evidence | Proposed destination/behavior | Disposition | Migration/compatibility impact | Regression test | Approval/status |
|---|---|---|---|---|---|---|---|---|
| EX-001 | Existing Community discussion posting | Verify | Verify | Existing composer functionality in redesigned Discussions | Preserve / relocate | Preserve record IDs and links | Create/reply as each eligible role | Pending audit |
| EX-002 | Existing Blog | Verify | Verify | Articles, retaining historical content | Enhance / rename | Stable detail IDs, compatible links | Existing article opens and eligible authoring works | Pending audit |
| EX-003 | Existing event behavior | Verify | Verify | Events | Preserve / enhance | Existing registration and records retained | Registration and cancellation regression | Pending audit |

Disposition choices: **preserve unchanged, relocate, enhance, consolidate without functionality loss, explicitly approved change/removal, unresolved**. No feature may disappear merely because it is missing from the new design. For each relocation, specify how users find the same capability and how old navigation or direct links continue to work. For a confirmed policy change that restricts future behavior (e.g., no member-hosted new events), document existing legacy records and approval for their treatment; never silently delete or broaden visibility.

Create a corresponding requirements traceability matrix linking each approved requirement to existing code/data, planned changes, dependencies, test cases, and completion status. Record known bugs separately; preserving a feature doesn't require perpetuating a security flaw. Report and remediate defects through a reviewed change, not stealth removal.

### 2.4 Deliver the audit before building: approval gate A

Provide the product owner:

- Current-state audit with screenshots for each verified role/device and a complete navigation/action inventory.
- Feature preservation register, data/schema and integration inventory, and current vs proposed access matrix.
- Route and component map, canonical source-of-truth map, and dependency/data-flow diagram.
- Gap analysis: what already works, what can be reused, what requires extension, what is unsupported, and what remains unknown.
- Migration, rollback and test strategy; before/after data reconciliation plan; risk assessment.
- Proposed phased implementation tickets, acceptance criteria, dependencies and decisions requiring approval.

**Stop for review and approval of the audit and preservation register before Phase 1.** Do not proceed on guesses. If the product owner approves only part of the plan, implement only that part. Keep safe, non-mutating discovery separate from development.

## 3. Product requirements: confirmed scope

### 3.1 Role/navigation access

Keep Community within the existing primary application navigation, with a unified role-aware secondary navigation (Overview, Discussions, Articles, Learning, and attorney-only Marketplace where appropriate). Use the current application shell, visual language, accessible components, mobile navigation and support affordances. Show meaningful actions, not filler; do not introduce a separate social network or duplicate the private Dela AI Library.

| Member-facing capability | Attorney | Freelancer | Agency owner |
|---|---|---|---|
| Community overview, Everyone, Help with Lawfecta | Read/post/reply in eligible spaces | Same | Same |
| Freelancer Lounge | No access | Read/post/reply | Read/post/reply |
| Agency Owners Lounge | No access | No access | Read/post/reply |
| Professional articles | Read eligible | Read + eligible author/publisher | Read + eligible author/publisher |
| Resources/templates | View/download eligible | Same | Same |
| Educational events | View/RSVP eligible | Same | Same |
| Member Services master page (attorney-facing) | Browse eligible published listings | No attorney catalog; retain own listing management | No attorney catalog; retain own listing management |
| Member Promotions master page (attorney-facing) | Browse eligible published offers | No attorney catalog; retain own promotion management | No attorney catalog; retain own promotion management |
| Member Vault | Attorney destination | Freelancer destination | Freelancer destination |
| My Programs / private course spaces | Verified enrollment only | Verified enrollment only | Verified enrollment only |
| Personalized weekly digest/preferences | Own authorized content | Own authorized content | Own authorized content, one combined digest |

All active membership plans, including free plans, receive Community access; selected content may require approved premium entitlements. A paid plan does not change role rights or automatically enroll someone in a course. An agency owner retains both lounges and shares the freelancer vault. Do not invent a separate agency vault or attorney-only lounge. Agency staff/non-owner access is a separate decision: verify actual account model and approved rights. Apply authorized staff privileges independently of ordinary member roles, including editorial administration, resources, event hosting, moderation and configuration.

### 3.2 Overview and discussions

- Role-personalize the overview with relevant discussions, articles, resources, upcoming events, accessible spaces and program/vault shortcuts. Attorney discovery may feature a small selection of eligible services/promotions with View all links. Avoid an overloaded dashboard or duplicate full catalogs.
- Keep Everyone and Help with Lawfecta discoverable; add the private Agency Owners Lounge only for authorized owners, preserve the Freelancer Lounge for freelancers and agencies. Preserve existing content, thread/reply relationships, meaningful filters, sorting, status and other verified interactions.
- Retain posting functionality behind the clearly visible Ask the Community/New discussion action. Composer: eligible room/audience, title, body, tags if supported, validation, privacy notice, cancel/publish. Retain draft on recoverable failure; prevent duplicate submits. Explicit audience selection and authorization are required.
- Discussion list/detail: authorized author display, role, date/time, room, meaningful status, replies, search/filter, thread actions. Preserve existing author edit, report, reply, moderation, accepted answer, follow/save and attachment behavior where supported; enhancements only as approved. Help with Lawfecta routes general product questions; sensitive account/billing/client issues use private support.
- Explain that users must not include confidential client/case information. Keep existing Dela AI assistance and quota/entitlement behavior if verified. Any new AI assistance is optional, role-aware, transparent, and never publishes without explicit user action or exposes restricted content.

### 3.3 Professional articles (existing Blog evolution)

- Rename the member-facing Blog destination to Articles while retaining legitimate historical content, author attribution, existing URLs or approved redirects, moderation and canonical IDs.
- Freelancers and agencies can write and publish professional articles through the approved editorial flow; attorneys can read eligible articles but cannot author or publish member articles. Authorized Lawfecta first-party communications/editorial access are separate privileges.
- Provide article browsing, search/category filters, detail and appropriate author profile link; writer interface and own drafts, validation, preview, author controls and status.
- Suggested lifecycle: draft → submitted → changes requested/approved → published → archived. Editorial review is recommended, not confirmed; preserve current workflow until a reviewer/direct-publication policy is approved. Do not introduce a backdoor for members to publish downloadable resources or off-platform lead capture.

### 3.4 Lawfecta Resources and Events

- Only authorized Lawfecta staff publish, edit, retire or administer the curated Resources catalog (templates, guides, checklists, educational material). Members browse/download/use only eligible resources. No member submissions or resource upload flow.
- Keep first-party Resources distinct from both the external Member Vault and private Dela AI firm Library. Secure protected files and enforce entitlement at retrieval, not just button display. Support appropriate versioning, categories, format, audience, access state and clear accurate upgrade CTA for discoverable premium content.
- Preserve all verified existing events, registration, attendee relationships, reminders, cancellation and historical links. Only Lawfecta organizes/hosts educational events initially; guest presenters may participate under Lawfecta hosting. Members must not receive event creation/hosting rights. Support upcoming/past, actual time zone, event details and eligible RSVP/join actions, capacity/full/closed/canceled states and recordings only where supported. Recheck access when registering/joining/opening recording links.

### 3.5 Attorney-only Member Services and Member Promotions

Implement two separate Community master pages. Both are read/discovery experiences over existing canonical member-published marketplace records, not separate publishing systems.

**Member Services:** Show all eligible active published services by freelancers/agencies, including non-featured records. Exclude drafts, withdrawn/suspended/deleted/hidden items. Use supported search, categories, provider type, sorting and pagination. Price, delivery and image information must come from actual fields, not fabricated values. Show pricing model or custom quote where available. View service opens the existing canonical listing; honor existing permitted engagement flow (e.g., Book a consult or Request a custom quote when configured). Do not add invitation actions to service cards or bypass platform contact protections.

**Member Promotions:** Show all eligible active published promotions/offers separately, excluding drafts, expired, future/inactive or withdrawn offers according to verified status/date rules. Search/filter supported terms/categories/provider type; only offer ending-soon filters if reliable expiry metadata exists. Show published terms, scope, provider, valid-through date when present and canonical View promotion. Preserve actual redemption/inquiry flow and recheck status on action. No invented discount, expiry, urgency, checkout or coupon mechanism.

Verify source-of-truth, audience, canonical IDs, status, date and contact rules. Reuse existing freelancer/agency listing create/edit/publish workflow and keep own management access; no manual copy or duplicate publishing records. A canonical edit, withdrawal, expiry or suspension must propagate to list, detail, discovery, search and digest. Derive indexes/caches only as needed; do not use them to bypass live eligibility. Both catalogs must be comprehensively paginated, not limited to a curated subset.

### 3.6 Role-specific Member Vault: existing Baseline.is integration

Use one understandable Member Vault navigation label with two independent approved Baseline embed destinations:

- Attorney → Attorney Member Vault.
- Freelancer → Freelancer Member Vault.
- Agency owner → Freelancer Member Vault.

Resolve the appropriate embed configuration on the server only after authentication and entitlement checks; never deliver the other role's configuration or URL. Use native Lawfecta heading, purpose, loading, retry, error handling and responsive accessible embed container. Verify actual existing Baseline.is embed method, allowed hosts, configuration, authentication/domain controls, browser cookie behavior, content separation and permissible analytics. Do not assume provider SSO, item-level entitlement, tracking or iframe security exists. If a private vault is accessible via a leaked/shared URL outside Lawfecta, do not ship private content through that embed until secure access is independently verified. Block unauthorized fallbacks, secrets in frontend, arbitrary embed URLs and uncontrolled cross-origin messages. Establish premium vault content rules before enabling restricted items. Never copy private vault contents into Community search/digest or analytics without approval and verified ability.

### 3.7 Private course/program spaces

Grant spaces according to verified current enrollment and approved program/cohort rules, not member type or paid plan alone. My Programs shows only authorized enrolled courses and eligible private spaces. Include approved program announcements, discussion/Q&A, Lawfecta resources and events without creating a parallel enrollment system. Enrollment grants and cancellation/refund/completion/expiry rules must be confirmed; revoke as required across direct routes, files, search, cached content, notifications and digest. Do not reveal private room names, existence, member counts, content or snippets to unauthorized users. Audit enrollment changes and staff overrides. Preserve legitimate existing course access.

### 3.8 Identity, trust, preferences and weekly personalized digest

- Discussions display first name, last initial, role and permitted in-platform profile link (plain text if not permitted). Enforce field-level redaction across replies, snippets, author views and email. Keep stable internal identifiers for ownership and authorized moderation. No hidden-in-UI phone, email, website, booking link or social contact exposure when platform policy prohibits them.
- Authorized staff must retain moderation/report handling, hide/unpublish/restore/escalate where supported, and audit trails. Preserve existing role/plan entitlements and privacy settings unless explicitly changed. Sanitize rich content, files and links; never include sensitive client data in logs or analytics.
- Preferences support voluntary interests and existing notification controls, opt-out and unsubscribe. Do not infer interests from law firm/client documents or private AI conversations.
- Weekly email digest: filter content by current authorized recipient rights before ranking; rank by role, selected topics, recency, relevant unanswered discussions. Include eligible articles, resources and Lawfecta events; attorneys may get eligible services/promotions; agency owners get one combined digest covering both accessible lounges. Include only authorized program links and avoid revealing private thread excerpts. Revalidate before composition and immediately before send; linked destinations check current permissions at click time. Skip empty editions, respect suppression and opt-outs, deduplicate by item/member/edition, retry safely without duplicate mail, report delivery status. Preserve transactional notifications separately. Obtain approval for sender, send schedule/time zone, consent/default enrollment, length and cadence implementation before enabling live sends.

## 4. Engineering contracts and UX implementation standards

1. **Central authorization.** Use the existing identity/session authority and trusted role, agency privilege, current plan, explicit entitlement, program enrollment, ownership, object visibility/state and requested action. Read/write/modify/publish/moderate/download/RSVP/digest inclusion are individually authorized. Deny when required authority is missing; handle restricted existence without leaking metadata. Recheck writes, deep links and file access server-side. Hide denied controls for clarity, not as a security boundary.
2. **Least-privilege projections.** Apply access before returning records, creating search results, suggestions, snippets, attachments, counts, notifications, feeds, embeds or emails. No raw restricted records in HTML, JSON/preloaded state, caches, analytics, URLs or client-side filters. Invalidate indexes, prepared digests, and cached responses on access or status changes. Test cross-user isolation and stale session behavior.
3. **Reuse canonical records and supported services.** Determine actual capabilities via current documentation/code. Existing IDs, records and native workflows are authoritative. Add only approved missing structures; use compatibility routes/redirects and additive, reversible migrations. Do not create parallel auth, publishing, listing, enrollment or mail systems.
4. **State handling.** Use existing responsive components, typography, colors, spacing, navigation and interaction patterns. All buttons must perform the advertised authorized action. Provide loading, empty vs filtered-empty, validation, failed fetch/retry, pending, canceled, locked premium, denied/unavailable, expired and successful states. Preserve draft/filter/scroll context where practical. No sample content or no-op actions in production.
5. **Accessibility.** Test phone/tablet/desktop, long texts, zoom, keyboard and screen-reader labels, focus order/trapping/return, contrast, tap targets, accessible error/status feedback, scrolling and embed fallback. Preserve global support access and avoid duplicating application-wide UI.
6. **Security and observability.** Use project security conventions: validated inputs and uploads, unsafe markup/link prevention, rate limits, CSRF protections where applicable, role spoofing/IDOR tests, secure files/URLs, known embed hosts, safe logs, minimum privileges and environment-managed secrets. Track only approved operational metrics (posting success, registration, catalogs, vault shell loads/failures, digest success, moderation), avoiding private message text or unauthorized provider analytics.
7. **Testing and source control.** Follow repository guidelines, use targeted commits or PRs, document changed files and migrations, test automated and manual cases, and report real command results. Never assert an integration works without evidence. Do not change live configuration, send email, run production migrations or deploy without the approved release gate.

## 5. Delivery phases and checkpoints

Proceed only after audit approval.

| Phase | Deliverable | Exit condition |
|---|---|---|
| 0: Discovery | Audit package, preservation and traceability registers, architecture and decisions | Gate A: owner reviews and approves plan; unresolved policy documented |
| 1: Foundation | Central permissions, role/plan/agency/enrollment mapping, responsive Community shell, compatibility and migration approach | Unit/integration access tests pass; verified existing shell and links preserved |
| 2: Core Community | Overview, discussion spaces/composer/thread, identity, Articles, Resources, Events and approved administrative controls | Functional and regression checks; migrated/preserved content reconciled |
| 3: Marketplace and learning | Separate attorney master catalogs, approved vault embeds, program access | Complete eligible records; canonical links; role, expiry, enrollment and embed security verified |
| 4: Re-engagement | Preferences, authorized search, weekly digest, optional approved enhancements | Test-mode digest proofs for all roles; suppression, dedupe and revocation tests; no live sends without approval |
| 5: Full QA and release | Cross-role and plan regression matrix, accessibility, migration dry-run, performance/error checks, security review, rollback rehearsal | Gate B: owner reviews evidence and explicitly approves production rollout |

After each phase, deliver a brief checkpoint identifying what was completed, files/schema/config changed, tests executed/results, existing features retained, deviations and unresolved items, and the next step. Update the preservation and traceability registers rather than treating them as one-time documents. Pause for approval when a phase would alter an unresolved product policy or require destructive changes; deliver only approved work.

## 6. Minimum acceptance tests (expand from audit register)

Use actual verified test roles and plan IDs, not invented production identities. Include automated authorization/integration tests and manual UX evidence. Test direct requests in addition to visible UI. Every existing inventoried feature needs a corresponding before/after regression test.

| Test group | Required evidence |
|---|---|
| Baseline access | Free and paid attorneys, freelancers and agency owners can enter the Community and their permitted spaces. An ordinary plan upgrade/downgrade changes premium entitlements only, not role or course rights. |
| Space isolation | Attorney cannot read/query/post in Freelancer Lounge or Agency Owners Lounge; freelancer cannot access owners' room; authorized owner accesses both. Direct links, API requests, search, counts, feeds, cached responses and digest return no restricted metadata. |
| Auth/account transitions | Anonymous/inactive/unknown or unauthorized access is handled without leakage; role/owner privilege and enrollment change invalidate stale access. Non-owner agency staff get only explicitly approved rights. |
| Discussions and identity | Existing threads/replies and links work; create/reply/edit/report/other verified actions work in eligible spaces; invalid room/write rejected; first name/last initial/role and permitted profile link enforced; protected contacts and confidential fields absent from responses. |
| Articles | Historical Blog content and links preserved; eligible freelancer/agency can author via approved workflow; attorney direct write/publish denied; staff moderation works; draft/archived visibility enforced. |
| Resources and events | Ordinary members cannot publish resources or host events, even via direct requests. Eligible staff can manage them; selected premium resource downloads cannot bypass entitlement; actual registration, cancellation, capacity and recording rules honored. |
| Services catalog | Every eligible published service is reachable across pagination/filtering; withdrawn/suspended/draft/hidden items excluded; detail and approved actions match canonical listing; non-attorneys cannot open attorney catalog directly; providers retain own listing editor. |
| Promotions catalog | Every eligible active offer reachable; expiry or withdrawal removes it consistently; terms/validity match canonical data; regular members retain approved own management; no unauthorized checkout or contact exposure. |
| Vault | Attorney gets only attorney configuration; freelancer and agency owner get only freelancer configuration; unauthorized/direct provider links assessed; no wrong embed/secret in network responses; loading and failure states verified at mobile/desktop. |
| Programs | Enrolled users see only their enrolled program; unauthorized users receive no private names/counts/snippets/files; revoke on approved lifecycle and check direct access, search, notifications and pending digest. |
| Weekly digest | Preview/send only to approved test destinations, correct role/interest content, one owner edition, no unauthorized metadata, duplicate-safe retry, suppression/opt-out, empty edition skip, recheck changed access before send and on click. |
| Migration/compatibility | Compare actual before/after counts per type/status and relationships; check representative historical URLs, authors, event registrations, listing IDs and settings; explain any discrepancy and prove rollback/dry-run. |
| UX and reliability | Keyboard, mobile, error/empty/loading/locked/denied states, long content, failed submissions/draft recovery, pagination, repeated actions, slow/failing integrations and accessibility reviewed. |
| Full regression | Every entry in preservation register tested; unrelated marketplace/profile, Dela AI, private Library, support and relevant global navigation flows unchanged except explicit approved changes. |

## 7. Decisions to resolve rather than assume

- Exact plan IDs and premium content eligibility (including vault items, resources, event recordings).
- Agency non-owner membership rights, author attribution and owner-only privileges.
- Article editorial review vs direct publication, allowed media, moderation and legacy handling.
- Effective program access lifecycle and enrollment authority.
- Existing service/promotion status, visibility, permitted actions, expiry and source fields.
- Baseline embed configuration and provider-side access protection; no unsafe private content.
- Digest consent/default subscription, sender, schedule/timezone, provider, length and deliverability.
- Scope of optional Saved/follow, solved-answer or Dela AI enhancements, based on existing capabilities and product approval.
- Treatment of any existing functionality that conflicts with a newly confirmed decision. No silent removal or data loss.
- Approved test environment and production rollout/rollback arrangements.

Report each unknown with evidence, impact, recommended safe option and specific decision needed. Do not fill in missing API syntax, credentials, data models, commercial policy or access rules with assumptions.

## 8. Final handoff and release criteria

Deliver an implementation report that includes:

- Approved audit, up-to-date preservation register and requirements traceability matrix, documenting any explicitly approved changes/removals.
- Architecture/data-flow map; actual routes/components, canonical relationships, privilege matrix, integration configuration requirements (without secrets).
- Code change summary, reviewable diffs/PRs, migration scripts, backup/reconciliation and rollback instructions, deployment sequence and feature flags.
- QA report with actual test results, sanitized screenshots for all three member types on desktop and mobile, program and plan scenarios, security/authorization tests, integration evidence and known limitations.
- Admin and member workflow documentation, monitoring/alerting plan, open issues and follow-up recommendations.

**Definition of done:** The new Community matches the approved functionality and intent of the role-specific UX, all authorized prior features remain accessible and data is preserved, all newly confirmed permissions are enforced end to end, canonical marketplace records and legacy links remain intact, third-party embeds are verified, notifications cannot leak private information, accessibility and regression tests pass, and the owner has explicitly approved release. A visually matching prototype alone is not completion. If something cannot be verified, implemented safely or migrated without loss, report it and stop at the appropriate gate.

## 9. Your immediate next response

Begin with Phase 0 only. Confirm which reference files and authorized environments you can access. State the audit approach, identify any missing access or evidence, and then perform the read-only audit. Return the audit package and preservation register for approval before implementing changes. Do not claim functionality has been preserved until the relevant baseline and regression evidence exist.
