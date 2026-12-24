# Lawfecta | Attorney-Facing Talent Profile
## Master developer implementation prompt

**Assignment:** Audit, redesign and safely implement the attorney-facing freelancer and agency profile in the existing Lawfecta / Dela AI application. Preserve established capabilities, data, permissions, integrations and workflows. Implement the approved improvements using the final design reference.

**Audience:** A developer or engineering agent with authorized access to Lawfecta's existing repository, application, staging environment, relevant documentation and permitted test accounts.

**Current status:** Design and handoff are complete. The live technical implementation has not yet been audited for this change. The requested first phase is read-only discovery/audit within existing authorization; this prompt itself grants no credentials or production access and does not authorize production modifications.

---

# 1. Read the governing references before doing anything

Read both finalized artifacts in full:

1. **Lawfecta Attorney-Facing Profile - Developer Handoff.pdf** (the editable DOCX contains the same specification). Read all 16 pages, including the conditional-display contract, data safeguards, regression matrix and release gates.
2. **Lawfecta Attorney-Facing Profile - Final Interactive Mockup.html**. Open the standalone HTML in a browser, select each available demonstration profile, and walk through every visible tab and interaction. Inspect the profile header, desktop sidebar, Services, Promotions, Experience, Portfolio including preview modal, Articles including dedicated reader and Community Blog return path, and Reviews.
3. Read the existing repository instructions, architecture notes, current product specifications and relevant prior implementation decisions, including the approved Community requirements where the article reader overlaps that module.
4. Inspect the actual currently deployed application and source. The original screenshots and prototype demonstrate the UI, not the complete inventory of real functionality.

**Authority and conflict resolution**

- The current authorized product behavior and stored records are the baseline. Preserve them unless a specific product decision expressly changes them.
- The handoff defines the approved product intent, functional rules and explicit future enhancements. The final interactive mockup is the visual and interaction reference, not production source or a database/API specification.
- If the handoff, mockup and actual application differ, document the discrepancy with evidence; preserve existing authorized behavior by default. Ask the product owner to decide on material conflicts before implementation. Do not infer a feature removal from an omitted prototype element.
- Prototype profile data includes two screenshot-based examples (Lauren and Brenda) plus six illustrative profiles. The sample selector, initials, illustrative media, fake file previews and simulated dialog interactions MUST NOT ship to production.
- Do not invent API names, tables, field names, entitlement logic, app architecture, existing test results, membership restrictions, storage capabilities or provider functions. Establish them from the actual code and current configuration. Where evidence is unavailable, mark it UNVERIFIED and state what access or decision is needed.

# 2. Mission, product intent and non-goals

The attorney's job is to determine whether an individual or team can help their firm, what they can delegate, their relevant capabilities, indicative cost, availability, working arrangements, evidence of competence and appropriate next action. This is a delegation and hiring decision page, not a conventional résumé, social network or public contact directory.

The design must work for individual freelancers, paralegals, law clerks, legal technology consultants, fractional HR, marketing professionals, fractional finance and other legal back-office providers, as well as agencies. It must adapt to actual populated, eligible data, not hard-code a separate design for a paralegal or require everybody to have legal practice areas.

The primary visible changes are:

- Compact neutral/white identity header, readable information hierarchy, neutral skill chips, restrained borders, dark text and Lawfecta burgundy action emphasis. Remove the large pink/blue profile backgrounds and heavy gray card headers.
- One reusable attorney-facing profile layout with conditional tabs and sections.
- Easier assessment of services, capabilities and trust with consistent in-platform actions.
- Role-neutral “Specializes in,” with existing category/filter/matching behavior preserved.
- Unified profile-level count of eligible reviews, retaining source distinctions and legitimate ratings on the Reviews page.
- Promotional offer cards with a strong burgundy headline, prominent optional code and required end date.
- An article listing that opens a dedicated formatted article reader, shared by profile and Community Blog.
- Rename the attorney-facing Work samples tab to Portfolio and prepare backward-compatible owner-side title/description inputs, an in-app viewer, and explicit download.

**Out of scope unless separately approved:** Changes to subscription prices, platform fees, payment/redemption logic, hiring eligibility, search ranking, Dela AI matching algorithms, public visibility policies, existing gig/meeting/message systems, article moderation governance, unrelated Community redesign, automatic profile text rewriting, AI scoring, new ratings/verification claims or a new marketplace shell.

# 3. Phase 0 — mandatory read-only audit and preservation gate

**STOP. Do not edit production, deployment configuration, code, routes, schema, records, permissions or content until the audit is completed and the preservation plan is approved.** Do not run destructive migrations, seed real member accounts, send invitations/messages/emails, change membership, publish posts or use confidential client files to test.

Perform the audit in a safe environment using authorized read-only access and sanitized test fixtures. If staging, source access, representative roles, provider sandboxing or a legitimate test environment are unavailable, list the gap and ask for an appropriate access/verification plan. Do not use a real customer account to perform test writes. Capture the exact environment, release and repository commit examined. Never include credentials, signed file URLs or sensitive member/client data in the report.

## 3.1 Walk the real current experience

Inspect current Talent search and detail workflows, owner profile and Preview as attorney, both directory-level Services and Promotions, linked Community Blog, real owner authoring interfaces and authorized admin tools.

Work through the actual available roles/plan combinations:

- Attorney accounts with different eligible subscription plans, including any restricted action state and any dual-role switch.
- Individual freelancer with a nearly complete profile, a partially populated profile, a non-paralegal profile, a new member and a member not eligible for Talent discovery.
- Agency owner, agency staff/member where the existing system supports them, and attorneys viewing agency profiles.
- Admin/moderator and unauthenticated/public visitor where applicable. Do not assume public profile access is supported.

Record desktop, tablet and mobile layouts. Inventory every screen, field, display label, header indicator, card, tab, count, menu, help link, filter, action, deep link, status, loading state, error, confirmation, notification, integration and secondary route. Include legacy URLs, conditional entitlement states and features missing from the screenshots.

Trace each current action from UI to application handler through authorization, business rules, data, side effects and user-visible result. Test mutating flows in an isolated environment only. Preserve, at minimum, the following known surfaces; this list is a starting point, not the complete inventory:

| Surface | What must be investigated |
|---|---|
| Talent search / profile entry | Find talent, search filters/categories, pagination, sorting, result cards, profile eligibility, back behavior, bookmark destinations, direct profile links, role switch |
| Shell and global actions | Existing navigation, inbox, notifications, subscription/usage warning and dismiss, support, page help, collapse/mobile navigation |
| Header and overview | Existing photo/logo, display name, headline, company/agency relationship, LinkedIn check, capacity, time zone, review summary, about text and formatted lists |
| Services | Creation/edit/removal, visibility, title/audience/description, pricing types and units, directory listing, ordering and any actions |
| Promotions | Create/save/cancel/edit/remove, entitlement, code, required end date, active/expired status, directory listing, time-zone rules, visibility and current offer links |
| Experience | Free-form and structured experience, roles/employers/dates/descriptions, education, credentials, categories, specialized skills, software, languages/jurisdictions and disclaimers |
| Portfolio / Work samples | File uploads, accepted MIME/formats/limits, metadata, private/shared readiness, readiness processing, existing open/download behavior, make private, remove, access and expiration |
| Articles | Eligibility, title/topic/rich editor, inline images/videos, marks, preview/draft/publish/cancel, management, revisions, moderation, redaction, Community and public reading routes, author display |
| Reviews | Engagement reviews and external past-client reviews, exact metrics and category ratings, reviewer verification scope, source and review creation/visibility/moderation |
| Engagement actions | Bookmark/unbookmark, Book a call, Send message, Invite to gig, all existing entitlement/availability rules, destinations, forms, cancellation, confirmation, side effects |
| Member preview | Publication warnings, editing/back navigation, attorney-preview representation, differences between preview and actual authorized attorney experience |
| Related systems | Talent directories, Community Blog, Dela AI matching, role/plan gates, admin, billing and notification dependencies, data export/search/indexes, analytics and integrations |

## 3.2 Map actual technical behavior

Identify and document:

- Current source files, route definitions, shared components, design tokens/styles, state management, frontend/backend boundaries and auth/session model.
- Canonical record IDs and relationships for users/members, roles, plans, agencies, categories, services, promotions, experience, documents, articles, reviews, bookings, conversations, gig invitations and bookmarks. Distinguish stored fields, derived presentation values and unstructured member text.
- Server-side eligibility checks and field-level visibility; read and write rules for direct record access, list results, counts, detail URLs, files, thumbnails, embeds, downloads and owner/admin management. Verify anonymous access where applicable. Check tenant/agency ownership boundaries, not just front-end button visibility.
- The existing Brilliant Directories and/or other systems only where verified from real configuration. Determine the actual source of truth per module; do not assume routing, data ownership or infrastructure.
- Current schemas, migrations, legacy nulls, duplicated or orphaned records, permission relationships, constraints, storage grants, indexes, caching, time zone and expiration behavior, async jobs, moderation/versioning, notifications, integrations and error handling.
- Existing Dela AI matching and Talent search consumers of category/specialization fields. Identify all dependent surfaces before proposing a change to the label or taxonomy.
- Current article editor storage format, renderer and safe embed pipeline; version/publication and redaction mechanism; existing Blog/public routes and authorization.
- Current file storage, preview/download mechanisms, confidentiality confirmation, validation, scanning/conversion if present, expiry and revocation semantics. Validate what is actually supported, including Word variants.
- Current CI/CD, tests, staging parity, feature flags, rollback, backup/restoration procedure, logging/monitoring and existing support escalation path. Identify any existing defects separately.

Do not treat the screenshots as proof of backend security. If an access-control bug is discovered, record it as a high-consequence issue; do not silently preserve a vulnerability or broaden visibility. Propose a scoped reviewed remediation.

## 3.3 Deliver the feature preservation register

Create a maintained, evidence-backed inventory. Every existing capability must have a row, including features that are absent from the mockup.

| ID | Existing feature / state | Roles / plans | Current UI / route | Source path / backend / data / evidence | Target location / behavior | Disposition | Compatibility / migration impact | Regression test | Status / sign-off |
|---|---|---|---|---|---|---|---|---|---|
| EX-001 | Bookmark and unbookmark | Verify | Verify | Verify; capture real state and handler | Header Bookmark; existing saved state and destination | Preserve/relocate | No record changes | Save, reload, unbookmark | Pending |
| EX-002 | Work samples | Verify | Verify | Verify file, owner and visibility contract | Portfolio; retain shared documents; new viewer | Rename/enhance | Preserve IDs, filenames, visibility | Legacy and new shared/private file workflows | Pending |
| EX-003 | Reviews | Verify | Verify | Verify both source types and metrics | Unified count; source detail on Reviews | Enhance presentation | Preserve all historical records/ratings | No/one/both source cases | Pending |
| EX-004 | Member articles | Verify | Verify | Verify editor, versioning and published renderer | Article cards and common reader | Enhance | Preserve IDs, versions and links | Publish/hold/read/return | Pending |

Populate real entries during audit; these starting rows are illustrative, not verification.

Allowed dispositions: **preserve unchanged; relocate; rename display only; enhance; consolidate without loss; explicitly approved change/removal; unresolved**. No row may be silently dropped. If the visual design omits a capability, propose a coherent location without removing access; resolve conflicts with product owner.

Maintain a second requirement traceability matrix (requirement ID, handoff page, mockup screen, baseline feature ID, proposed code/data changes, test IDs, status, approval). Maintain a decision log and evidence ledger. Mark evidence **VERIFIED PASS / VERIFIED FAIL / UNVERIFIED / BLOCKED / NOT APPLICABLE**, with reason, date, environment, commit, source/test artifact and actual observed result. Do not call an unrun test successful.

## 3.4 Audit gate and first deliverable

Before building, return an audit packet containing:

1. Concise current feature inventory and as-is workflows.
2. Existing screenshots and source-backed technical/permission map.
3. Completed feature preservation register, traceability matrix and coverage gaps.
4. Explicit conflicts or differences between the live implementation, the handoff and the mockup.
5. Baseline regression results (or exact blockers and unverified checks).
6. Proposed target architecture, migration plan, affected modules/dependencies, security/accessibility implications and implementation/test/rollback plan.
7. Required product decisions (see section 12), with recommended options and consequences.
8. Named gate verdict: GO, CONDITIONAL GO, NO-GO or INSUFFICIENT EVIDENCE for **readiness to implement**, not readiness to release.

**Wait for explicit approval of the audit, preservation map and material design/data decisions.** Continue only when the product owner approves the next phase. Do not make changes while approval is pending. A visual match is not a completed audit.

# 4. Phase 1 — shared profile architecture and UX

After the audit gate is approved, implement the profile inside the real Talent route using existing app architecture and design system. Do not build a parallel app or copy mockup CSS/JavaScript wholesale. Reuse authorized data and action handlers.

## 4.1 Navigation and identity

- Keep the existing Lawfecta shell and attorney navigation, Talent tabs (Find talent / Services / Promotions), page help, Back to Talent search, support, inbox, notifications, role switch where permitted, Dela AI actions usage warning and subscription/dismiss behavior. Do not create duplicate shell/navigation.
- Preserve originating search parameters, filters, sorting, selected page and scroll position where supported when returning from a profile. Use established routing/history conventions. Old valid URLs, bookmarks and email links must continue to resolve, including legacy Work samples links.
- Compact white identity card: current member photo or agency logo (unchanged), display name, role and company/agency affiliation only when authorized, existing professional headline, truthful LinkedIn check when applicable, capacity and time zone when provided.
- Header-level reviews display is one combined eligible count or “No reviews yet.” Link it to Reviews. If active offers exist, an optional compact link/count goes to Promotions. Keep Bookmark with actual saved state, not a fake preview label.
- Use a restrained neutral canvas and cards, subtle borders, existing burgundy as primary accent, dark readable headings, secondary text, status colors only for meaning. No large pink background or blue banner; neutral tag chips, no decorative verification status.
- Main content column and right-hand sidebar. Align cards and action controls without overlapping global support widgets. On narrow displays, keep engagement actions discoverable, reflow sidebar and tabs, retain content and navigation, and avoid horizontal page overflow.

## 4.2 Conditional tab and section contract

Derive one authorized view model per viewer/profile. All content, counts, previews, tabs and direct detail routes must consume the same eligible collections. Server-side authorization is authoritative. Never send inaccessible/private data to the client simply to hide it.

| Tab (order) | Show when | Summary / destination |
|---|---|---|
| Overview | Always for an authorized, visible profile | Populated decision-making sections only |
| Services | At least one visible eligible service | Overview and full list use same records |
| Promotions (count) | At least one active, eligible published promotion | Header/link, sidebar and full tab stay in sync |
| Experience | Relevant published narrative, history, qualifications, skills, specialties, tools, languages, jurisdiction experience or team/delivery details are available | Hide each unpopulated group |
| Portfolio (count) | At least one ready, explicitly shared eligible document | Preview only authorized documents |
| Articles (count) | At least one eligible published article | Compact list to dedicated reader |
| Reviews | Always | Unified summary; dedicated source detail and zero state |

Normalize whitespace-only values and empty collections. Treat a legitimate zero as a value when meaningful. Distinguish unknown from unavailable. Do not infer rates, years of experience, specialties, team size, credentials, location, languages or availability from a role or missing record. Do not expose counts of hidden records. Conditional sections disappear without deleting or mutating their underlying data.

If a selected tab is no longer eligible, route to Overview or its valid parent with appropriate neutral feedback. Stale or manipulated direct links must not leak record metadata, names or content. Handle loading distinctly from no data; do not flash empty tabs or sensitive content while eligibility is being resolved.

**Owner preview parity:** Reuse the actual attorney-facing component inside “Preview as an attorney.” Retain owner-only publication status banner, edit/back and form instructions outside that component. The owner visual preview must never expose private records as attorney-visible or bypass publication rules. Distinguish preview context from genuine attorney actions and preserve current owner controls.

## 4.3 Overview and role-neutral expertise

Main column order: “How I can help your firm” (agency “How we can help your firm”), services, team/delivery or practical work style where populated, experience at a glance, expertise and capabilities, Portfolio, Professional insights, Reviews. Use only appropriate populated cards and navigation to the corresponding tab. Do not repeat the entire work history or article bodies on Overview.

- Preserve the member's original about text, structured bullets and existing “What we're known for” content. Improve reading presentation, not the author’s words. Do not automatically write new claims or replace member-authored content.
- Surface a representative service list and indicative pricing; allow access to all visible services.
- “Specializes in” is the role-neutral display label replacing “Practice area.” Preserve category IDs and relationships. Determine whether the source taxonomy is legal-only; merely renaming a label does not add broader categories. If expansion is needed, propose and approve backward-compatible category mapping, selection UI and search/matching validation. Do not remove legal practice areas or change category IDs.
- Separate “Professional skills” (capabilities/tasks) from “Software & tools” (actual member-selected tools) and “Specializes in” (areas of focus). No invented certifications. Keep nested specialties/category relationships intact where used.
- Experience at a glance is existing narrative/qualifications only; link to Experience when available.
- “How I work” / “How we work” and “Team & delivery approach” adapt to individual versus agency and only display supported populated facts. Optional future fields must be confirmed/approved before adding; do not infer team structure, lead, assignments, review, backup coverage or delivery promises.
- Agencies may show existing authorized company identity, team capacity and delivery details, without exposing private team records or contact details. A consultant or fractional professional need not have traditional legal practice areas, jurisdiction or paralegal experience. Sparse profiles should remain clean and usable, subject to existing discovery/publication eligibility.

## 4.4 Sidebar and real engagement actions

Keep the same authorized sidebar across tabs to support the attorney's decision. Use “Connect with [member]” or “Connect with this agency.” Show only actions the viewer is allowed to perform under existing policy. Preserve existing disabled/error/upgrade states if they convey required information; do not turn an entitlement restriction into inaccessible behavior without approval.

- **Bookmark:** real toggle and persisted saved state; preserve the bookmarked list and destinations. Reconcile failures or concurrent changes. Do not invent a separate bench feature.
- **Book a call:** open existing in-platform scheduling/booking route; preserve eligibility, availability, time zone, cancellation, confirmations and meeting integration. Never expose an external private booking link or simulate available time slots.
- **Send message:** real current conversation/composer for the selected member/agency. Preserve existing thread, draft, sending and permission rules. Contextual shortcuts may open an appropriate draft for user review only; no auto-send.
- **Invite to gig:** real existing project/gig selection or creation flows where supported, confirmation and notification, no accidental duplicate invitations.
- If a proposed “Discuss this service” or “Ask about this promotion” shortcut is implemented, use the existing authorized messaging flow with permitted context, not a new messaging system or automatic send. Verify it does not reveal private data.
- “Availability & working details”: show reported hours/week or team capacity, separate limited availability/status, work hours, actual time zone, agency affiliation, languages or jurisdiction experience only where populated/eligible. Time zone is not jurisdiction; reported capacity is not a guarantee.
- “Trust & reviews”: exact existing “LinkedIn check completed” status and applicable “What the check covers” disclosure. Clarify experience, education and skills are member-provided. Never imply background check, license verification, identity verification beyond the real check scope, or endorsed work.
- Keep one review count and link; no duplicate source labels outside Reviews. Active promotion card when applicable.

Respect existing Lawfecta contact restrictions. No direct exposure of phone, email, website, external booking URL, LinkedIn URL or other hidden contact fields in attorney profile, cards, previews, client payloads, direct routes or rendered excerpts. Preserve the established lawful in-app communication options and current policy for legitimately authorized exceptions; resolve any conflicts explicitly.

# 5. Phase 2 — Services and Experience tabs

## Services

Use the existing eligible service records. Show title, intended audience and member-supplied description where available. Retain actual pricing strings/structures, currency, amount/range and unit (hourly, fixed, project, other established types). Missing price must be neutral and honest (“Price not specified” / established wording), not zero or a guessed hourly rate. Label relevant figures as indicative pricing; the final scope and price are agreed in the proposal.

Preserve management and publication in existing freelancer/agency editor and Services directory. Existing identifiers, ordering and actions remain. The new screen is not a checkout, purchase button, rate calculator, automatic quote or automatic contract. Verify compatibility of pricing and any existing service-specific action at all entry points.

## Experience

Preserve both free-form professional experience and structured work history. Render roles, employers, date ranges and descriptions without dropping original text. Where structured history exists, show accessible entries; do not fabricate a timeline for prose. Display education/credentials separately and retain existing member-provided qualification disclosures. Preserve skills, software, specialties, languages and jurisdiction experience that were actually supplied. Retain agency/team delivery model if authorized and supported.

Test lengthy history, no history but skills/tools, no skills but narrative, no certifications, long employers, old records, partially populated values and non-paralegal roles. Keep every historical record and existing relevant category; hiding an empty or inaccessible section never migrates or deletes data.

# 6. Phase 3 — Promotions redesign

Implement the compact promotion sidebar and full Promotions tab with the same canonical active offer records. Preserve existing directory visibility, navigation and eligible owner management.

## Display and interaction

- Distinguish this from standard neutral cards: compact solid burgundy header, small “Current promotion” label, prominent white member-authored title. White body. No pink background, heavy gray heading bar or redundant date box.
- Prominent **Promotion code** if supplied; display exact code with selectable text. Full card has an accessible Copy control and feedback only after confirmed copy; offer manual selection when clipboard unavailable. Never invent a code or assume “none” is a code.
- Prominent **Offer ends** with the actual formatted end date. Full description under “What attorneys get” and the existing proposal/agreement disclaimer. Do not bury expiry in body text.
- Sidebar shows compact active cards or approved bounded subset, with View promotion(s) linking to the full tab. Every eligible active offer remains accessible; counts reflect the full active set.
- Appropriate existing authorized booking/message action only where applicable. Avoid inferring offer semantics solely from a word in its title; use supported data or approved rules. Do not silently fix member content.
- Existing expiry behavior controls visibility across profile, sidebar, counts and Promotions directory; invalidate stale caches. Recheck when a route is opened and when an offer is used.

## Owner workflow and validations

The supplied editor displays title up to 100 characters; “What attorneys get” up to 600; optional code with letters, numbers and dashes; end date limited to 365 days from today. These are observed UI values to verify against actual backend validation. Preserve additional existing validation, permission, save/cancel, edit/removal, published-state and moderation behavior discovered by audit.

Retain existing restriction on confidential client data, sensitive information, links and contact details. Preserve code case/normalization according to verified behavior. Exact cutoff time zone and inclusive end-of-day semantics must be verified; avoid treating a date-only value as an arbitrary UTC timestamp. Resolve legacy missing/invalid end dates with product owner before changing visibility; do not present an indefinite offer as real.

The Lauren design reference contains a 20-minute consultation title and 30-minute body. Preserve actual source text until the member/product owner resolves the discrepancy; do not silently rewrite or advertise an invented duration.

Promotion code display/copy is not a new coupon redemption or payment system. No discount/fee calculation, automated purchase, financial commitment or automatic acceptance. The scope/price are confirmed in the actual proposal/agreement.

# 7. Phase 4 — shared article reader and article lifecycle

Implement a common reader component and canonical data flow, not separate copies of article content for profile and Community. The profile should provide professional insights that help establish expertise, not become a long-form blog screen.

## List-to-reader workflow

1. Attorney opens Articles tab or Professional insights on Overview.
2. Show eligible published article list cards: title, optional actual topic, publication date, short safe text excerpt, and suitable actual thumbnail only when an eligible article image/featured image exists. A text-only article remains text-only, with no fake picture or forced empty media block.
3. “Read article” opens a dedicated in-app reading screen. Use existing route pattern/compatible link. Main title, optional topic, date, author byline/avatar/headline and profile link only to the extent allowed in that context. Use readable typography, natural heading hierarchy and comfortable line length; preserve actual rich content.
4. Back to profile Articles restores the member, tab, original list position/context. Existing Community Blog listing remains; Community readers open the same renderer and go back to Blog with prior filters/search/scroll where supported. Browser history and old links should work; direct reader links resolve under current visibility rules.
5. Retain any existing public article view/route for authorized published content. Do not create new public profile access or broaden author identity disclosure. Community first-name/last-initial convention from existing UI must be respected where applicable; verify actual policy per surface. Public visitor and attorney role see only appropriate data.

## Shared formatted rendering contract

Use the existing canonical article ID, author, actual published version, publication date, optional topic and content serialization. Render existing text, paragraph breaks, headings, subheadings, bold, italic, bullets, ordered lists with correct sequential numbering, plain formatting and ordered inline media. Rich editor preview must use the same sanitized renderer but read the authorized draft/version.

Existing author UI indicates up to 10 PNG/JPG images and up to 5 video links from YouTube, Vimeo or Loom, inserted at cursor. Verify real limits, MIME and provider allowlist server-side. Render real image content responsively; preserve captions/alt text if present and provide appropriate accessible fallbacks. Render only safe supported embeds, with aspect ratio, accessible controls and no autoplay. No arbitrary scripts, raw untrusted HTML, tracking/sensitive data leakage or unsanitized third-party URLs.

Audit image/video grants, source URL handling, redaction, CSP/frame restrictions, embed fallback and any external provider privacy conditions. Use existing approved media infrastructure. Missing or blocked media must show a non-disruptive understandable fallback while preserving readable article body. Reject malformed or unauthorized embeds according to approved policy; do not strip legitimate historical formatting silently. Ask for approval if content migration is needed.

## Author and moderation workflows to preserve

Preserve eligibility for freelancer/agency authoring, current plan gates and actual admin policies. Do not add attorney publishing. Preserve title, optional topic, editor body, bold/italic, heading/subheading, bullet/number list, plain, Add picture, Add video, Show the marks, Preview, Save draft, Publish, Cancel, management and edit/delete workflow. Preserve all additional controls found in audit.

- A draft preview is author-authorized and not publicly visible.
- Saving drafts, revising published articles, cancellation/unsaved changes and publish validations follow actual existing behavior.
- Preserve version history and the existing moderation/lifecycle states including held, reinstated, removed, published and whatever other states are verified. Only the correct eligible published version appears on profile, Blog and public surfaces.
- Preserve sensitive-data warning and contact detail removal. Apply consistent redaction to text, metadata, excerpts, author information and accessible media under verified policy. Do not expose drafts, unpublished versions or private media in counts, URLs, previews, search or client payloads.
- Do not copy sample prototype paragraphs, simulated media thumbnails or invented article content into any existing member record.

# 8. Phase 5 — Portfolio, owner metadata, preview and deliberate download

Rename the **attorney-facing** Work samples navigation to **Portfolio** while preserving the existing Profile documents feature and existing sample identifiers. Support résumés, certificates, work samples and other allowed professional evidence for any role. Existing eligible documents must remain accessible; no reset of owner metadata, visibility, ownership or underlying files.

This phase has two approved product enhancements in principle: document display names/descriptions, and in-app preview before intentional download. The actual schema, metadata requiredness, supported preview conversion method and security approach require post-audit technical approval. Do not imply that these already exist.

## 8.1 Owner-side upload and management

Audit the supplied Profile documents workflow and all currently supported formats and restrictions. The visible upload UI says PDF, Word, PNG or JPG, up to 10 MB per document and at most 10 documents; verify server enforcement and permitted extensions/MIME. Confirm the exact private/shared, processing, ready and removed states and current error paths.

Proposed additive metadata:

| Field | Target behavior |
|---|---|
| Document title | Member-defined display name. Recommend required for new uploads after approval. Legacy title missing/blank falls back to original filename. Keep the original filename separately. |
| Description | Optional member-authored plain/safely formatted description of purpose or context. Confirm limits/format and redaction rules, validate and omit if absent. |
| Existing file data | Preserve file ID, storage reference, original filename, detected format, size, owner/agency relationship, all existing access and status flags. |

Retain the confidentiality confirmation and no-client-information notice. Validate size/count/format, actual detected content, metadata and file readiness; preserve existing scanning/checks and propose secure handling for any new conversion. Never automatically share because upload succeeds or title/description is saved.

Owner can enter title/description when uploading, edit metadata without replacing the original file if approved, preview/open existing permitted files, explicitly show to attorneys, make private and remove. Preserve existing buttons/state transitions and confirmation/error behavior. A legacy member can continue using their existing document without providing new metadata; do not fabricate descriptions, rename original files or broadly publish them. If an optional document-type categorization is desired, treat it as a separate approved addition, not a requirement inferred from the mockup.

## 8.2 Attorney display and viewer

- Show the Portfolio tab and count only if one or more eligible, ready documents are explicitly shared with attorneys. No private metadata or counts leak through UI/search/routes/API.
- Card/row: file-type visual, custom document title (legacy filename fallback), type and size, optional description, Preview action. Keep clear labels and existing member-confirmed confidentiality explanation without implying Lawfecta independently verified the contents.
- Clicking Preview must not download the original. Open responsive large viewer/dialog showing title, permitted original filename/type/size, description if present, actual rendered file and explicit **Download original** plus Close. Fit image to viewer, show PDF pages and page navigation only when applicable, safely preview supported Word documents via approved renderer or isolated conversion. On mobile use full-screen accessible modal/reflow; no clipped toolbar or inaccessible download.
- Loading, converting, unavailable/unsupported preview, expired authorization, corruption, network failure, revoked visibility and removed state all have understandable responses. If preview is unavailable, independently verify whether original download is allowed before offering it; never silently auto-download or substitute an invented document.
- Download is a deliberate click, using existing or approved authorized delivery for the original, correct filename and content type. Preserve existing access restrictions except the explicit change in trigger. Failure must not grant unauthorized access.
- Focus enters dialog, keyboard controls work, Escape/Close dismiss, background is not focusable while open, focus returns to the trigger. Manage scroll and zoom sensibly without trapping users.

## 8.3 Secure document delivery design

Treat this as a high-consequence part of the change, because sample files can contain confidential information despite upload attestation.

- Enforce viewer role/entitlement, profile visibility, member ownership/agency access, document readiness and current shared state on *each* preview, download and derivative-media request. Never rely on hiding UI or passing a predictable ID.
- Use scoped short-lived authorization and private storage; do not expose permanent public URLs, storage secrets, unauthorized metadata, content snippets, thumbnail URLs or signed grants in logs. Check the actual TTL and grant revocation behavior before choosing implementation.
- Making private or removing must block subsequent access. Re-check state before preview refresh/download; revoke/expire earlier grants where supported. Determine how to prevent valid-but-revoked grants from fetching original bytes; if immediate invalidation cannot be supported, raise the security tradeoff before release. Cannot revoke a local copy already downloaded.
- Approve safe MIME validation and isolated rendering/conversion. Prevent macros, embedded active content, external document resources, script execution, dangerous file types, path traversal, cross-tenant access and resource exhaustion; preserve original data, do not alter it to create a preview. Conversions/derived assets must follow the same protection and retention/deletion policy. Rehearse failure and retry behavior without leaking files.
- Consider sensitive data and off-platform contact information in titles, descriptions, filenames, document body/metadata and generated previews. Preserve and evaluate existing privacy policy and controls; escalate gaps to product owner. Do not claim automatic confidentiality detection if none exists.
- Never use actual client or confidential material for fixtures. Real sample content from prototype is not available; demonstrate rendering using authorized sanitized test documents across each supported format.

# 9. Phase 6 — Reviews, source distinctions and trust

The stakeholder explicitly requested that attorneys see one **Reviews** concept on the profile, and learn the source on the Reviews page itself.

- Derive one combined count from eligible completed Lawfecta engagement reviews plus eligible past-client reviews from outside Lawfecta. Count distinct source-qualified identities according to actual source schemas so numeric IDs that coincide across tables are not accidentally merged; do not double-count duplicate references/records. Use the same eligible set for overview/header/sidebar and dedicated page. Exclude hidden/deleted/unapproved records according to actual policy.
- All profile-level summaries say “2 reviews,” “1 review,” or neutral “No reviews yet.” No separate platform/outside count or zero-state cards outside Reviews. No cross-source blended star rating, fabricated category scores or review claim.
- The dedicated Reviews page keeps existing source sections, existing engagement-specific ratings/metrics and explanations. Reviews for completed Lawfecta engagements stay governed by existing eligibility and actual review-writing workflow. Do not include external review counts in platform-only engagement metrics.
- Past clients (outside Lawfecta) retain actual reviewer identity as allowed, date, jurisdiction if supplied, text, category ratings and details controls. Maintain accurate wording: Lawfecta confirmed the reviewer is an attorney, not the work itself. Do not represent the reviews as platform engagement outcomes or independently verified performance.
- If both sources are empty, show one compact neutral zero state. If one source is empty and the other present, make available evidence easy to find without misleading totals. Preserve explanatory source details and all historical category ratings. If the actual verified dedicated page supports source metrics, preserve those only there.
- Preserve existing review creation, submission, moderation, edit/removal and admin policies. Verify counts react to changes everywhere. LinkedIn check remains separate, scoped and member claims remain member-reported.

Lauren fixture: screenshots showed 0 on-platform engagement reviews and 2 outside past-client reviews; when the same eligible records are used, the profile shows 2 reviews. Brenda fixture: no reviews; Reviews remains available. These examples are historical screenshots, not assertions about current production records. Do not populate or overwrite real member records from them.

# 10. Cross-cutting implementation and compatibility requirements

## 10.1 Architecture and data

Produce an approved implementation plan with actual file/module names, route/API contracts, schema, access policy and storage references obtained from audit. Prefer shared selectors/view-model functions for eligible records, shared UI components, reusable reader and secure file delivery. Use actual stable IDs, existing backend patterns and actual design tokens. Avoid hardcoded sample data, hardcoded dates/counts, invented schema/API contracts, broad rewrites or another account/profile model.

Verify every existing consumer. Maintain backward compatibility for old routes, persisted bookmarks, search filters, category IDs, article versions, samples and links. If a display label changes, keep existing underlying identifiers. Any schema changes must be additive/null-safe with compatibility for current and older deployed code during rollout. Use an expand/backfill/contract strategy only where necessary and separately approved; do not drop or rename fields destructively. Document contract changes, migrations, data checks and rollback limits. No unrequested content backfill, fake profile enhancement or visibility change.

Detect cache invalidation triggers: profile edit, publish/hold/reinstate, promotion expiry/removal/change, review visibility, document share/private/remove, eligibility/role/plan change. Avoid surfacing stale authorized content to a newly unauthorized viewer. Ensure no privacy leakage through list counts, excerpt, URLs, prefetch, thumbnails, cache keys or client state. Use consistent status/time logic and server enforcement.

## 10.2 UX, accessibility and responsive

Aim for WCAG 2.2 AA as an engineering target, not a certification. Use semantic headings, labels, native controls or accessible component equivalents, keyboard navigation, visible focus, meaningful active tab state, accessible roving tab behavior where appropriate, screen-reader labels and status announcements for copy/bookmark/load/fail, appropriate contrast and effective touch targets. Do not make color the only indicator of status. Ensure modal focus trap, Escape and restoration; assistive technology and keyboard tests are required in addition to automated checks.

Test long display names, headlines, descriptions, tags, prices, dates, code values, article headings, file titles and formatted content. Reflow at 320px through wide desktop, with narrow shell, zoom/text scaling, scroll, no horizontal clipping, no floating support elements overlaying controls. Preserve existing responsive shell/menu/support behavior. For full profile, sparse profile and no-action states, maintain clear reading order and avoid empty cards, redundant metrics and decorative labels.

## 10.3 Security, privacy, performance and operations

Enforce role, entitlement and record-level authorization server-side on list and detail/action requests. Test wrong member/tenant IDs, unauthorized direct links, removed items, role/plan changes and saved grants. Sanitize rich content and text, validate input, maintain CSRF/session protections, escape filenames, prevent unsafe embeds, restrict files and keep sensitive data out of analytics/logs. Do not expand public access or expose credentials. Use the existing appropriate rate limiting, monitoring and security controls; document gaps rather than claiming compliance.

Establish pre-change performance baseline for profile/reader/document flows and monitor the effect of extra content queries, file conversion and shared components. Avoid unnecessary queries and media loading; use safe pagination/bounded previews/lazy loading where justified and compatible with current behavior. Do not make arbitrary latency or cost promises. Define realistic guardrails and alerts with owner based on current data. Preserve existing analytics/integrations; if adding event instrumentation, specify approved event names and non-sensitive metadata, never log documents, article private content, message text, or contact details.

# 11. Phase 7 — testing and explicit acceptance criteria

Maintain traceability from audit entries and handoff requirements to executable tests and evidence. Run baseline tests before changes and again after implementation. Add unit tests for eligibility/count/date/predicate logic, component tests, API/authorization and integration tests, end-to-end flows, migrations/legacy compatibility, accessibility and visual checks. Use existing toolchain and test naming conventions. Run lint, type checks, build, test suite and dependency/security checks appropriate to code changes. Record actual command, environment, commit, result, screenshot or trace. Do not mark blocked/unverified checks passed.

Use sanitized isolated fixtures that reproduce the following:

| Test ID | Given | When | Then |
|---|---|---|---|
| AC-01 | Full profile like screenshot-based Lauren | Attorney opens Talent result | All seven tabs if eligible, actual services/prices, one active offer/two articles/one shared sample and two combined reviews for matching fixture; all four allowed engagement actions work |
| AC-02 | Limited-capacity profile like Brenda; five services, shared résumé, no promotions/articles or reviews | Open profile, navigate tabs | Show Services/Experience/Portfolio/Reviews, not Promotions/Articles; Eastern time and reported limited status; no fabricated skills/reviews |
| AC-03 | Consultant, fractional HR/marketing/finance and agency role fixtures | Review each | Specializes in supports role-specific data; no required legal practice areas; agency fields appear only if supported/populated and authorized |
| AC-04 | Sparse but discoverable profile; missing optional data | Open and change tabs | Overview and Reviews remain, no empty groups or invented data; only eligible actions, no route leak |
| AC-05 | Unpublished/ineligible profile, owner preview and unauthorized attorney | Attempt discovery/preview/direct entry | Current publication restrictions remain; owner-only controls only in owner mode, no private attorney data leakage |
| AC-06 | Available and unavailable/unauthorized action combinations | Bookmark, book, message, invite; success/cancel/failure | Real handlers, persistence, destination and existing restrictions; no accidental send or duplicated side effects |
| AC-07 | Filtered/paged Talent and service/promotion directories | Navigate to selected profile then back; follow old URLs | Origin context and existing navigation retained; IDs and links stable |
| AC-08 | Legacy services with range, hourly, fixed, no price and long descriptions | Compare overview and Services directory/tab | No changed amounts/units/order or invented price; descriptions and disclaimer preserved |
| AC-09 | Multiple active promotions, code/no code, expiry today, expired, removed, invalid legacy date | Open tabs, copy, cross end boundary | Prominent title, date, optional exact code; count and directory/sidebar consistent; no expired access; legacy exception handled |
| AC-10 | Published text-only article and rich article with headings/lists, images and safe videos | Read from profile and Blog/approved public route | Same correct published version and presentation; no fake thumbnail, correct list numbering, safe media, correct origin/back and author visibility |
| AC-11 | Draft, held, reinstated, unpublished, restricted article; unusual formatting | Author management/preview or attorney direct link | Existing lifecycle and marks/editor controls preserved; only eligible published versions visible; no draft/private media or count leak |
| AC-12 | Shared old PDF with no metadata and new titled PDF/image/Word | Open Portfolio, click Preview then explicit Download | Filename fallback or title/description, real file preview, paging where applicable, no automatic download, authorized original on explicit action |
| AC-13 | Private/pending/removed files, exceeded upload limits and unsafe/malformed format | Attempt direct preview/download and upload | No private metadata/count/bytes; validation and state-specific feedback; safe failure and no auto-share |
| AC-14 | Existing shared file is made private/removed while viewer is open | Refresh preview or attempt download with stale link | New access denied; grant/derivative behavior follows approved secure revocation strategy; no cross-user/tenant access |
| AC-15 | Member uploads and edits metadata; legacy records lack new fields | Save, cancel, retry, keep private or explicitly share with attorneys as authorized | Original IDs/files/metadata unaffected; approved validation; confidentiality notice; privacy defaults and explicit sharing preserved |
| AC-16 | No reviews, external only, engagement only, both sources; duplicate-like IDs | Navigate header/sidebar to Reviews, expand ratings, change visibility | Correct unified eligible count; dedicated source distinctions; no fake/blended rating; historical values retained; neutral empty state |
| AC-17 | LinkedIn status true, false, missing | View header/Trust details | Truthful check and correct disclaimer only where supported; no unverified qualifications claim |
| AC-18 | Desktop/320px/mobile, keyboard/screen reader, zoom, long data, loading/error and network/provider failure | Navigate all tabs, article and modal, copy code, return to origin | Readable layout, no clipped actions, correct accessible names/focus and feedback; no privacy flashes |
| AC-19 | Real authorized role/plan combinations from audit | Run every preserved baseline entry in staging | No unapproved regression, access widening, feature removal, changed data or unintended integration side effect |
| AC-20 | Mixed old/new data; partial staged deployment or rollback | Exercise existing/updated reads, write approved metadata, revert code flag | Backward-compatible reads/writes, no lost records or visibility reset, rollback/forward-fix strategy verified |

Supplement these cases with all additional observed features, existing defects, boundary cases, moderation workflows, notification paths and tenant/agency combinations from the audit. Do not treat this table as the maximum test coverage.

Perform owner UAT using current representative test records and desktop/mobile screenshots. Compare with final mockup visually, but verify real functionality, data, access, interactions and transitions. Document any intentional departure (reason, impact, approval). No hidden placeholder controls or unsupported viewer states in release.

# 12. Open decisions and conflicts to resolve at audit gate

Ask targeted questions if the verified implementation conflicts with requirements. Do not block discovery by asking everything in advance; do not silently decide material changes afterward.

- Which current membership/role/agency/viewer gates apply to each action, article, document and review? Existing policy controls unless a later explicit decision changes it.
- Is the actual taxonomy legal-practice-area only? Which existing taxonomy(s) support other roles, and what backward-compatible changes, if any, are needed in profile forms, Talent search, directory and Dela AI matching? Confirm new categories and field changes separately.
- Which working style, team/delivery, language and jurisdiction fields already exist and are visible? Do not introduce or backfill new fields without approval.
- Confirm title/description validation limits and requiredness for future uploads, legacy fallback and permitted formatting. Verify exact MIME/count/size limits and whether a document-type classifier is desired (not required by this brief).
- Approve PDF/image/Word preview strategy, file delivery, processing, provider/cost/security, revocation and permissible access for download. If a secure supported Word viewer is unavailable, propose a safe alternative rather than fake rendering.
- Confirm time zone and inclusive expiration behavior, missing-date legacy handling, compact sidebar behavior for multiple offers, exact code behavior and any permitted contextual promotion action. No real promo duration text changes without member/owner confirmation.
- Confirm existing article serialization, public reader scope, author identity, editorial moderation/redaction/media limits, routing and migration needs. If two existing renderers differ, retain compatible behavior until proposed consolidation is approved.
- Confirm review eligibility, count de-duplication and source-specific statistics. No algorithm changes or mixed rating.
- Confirm current support/navigation, rollout env, feature flag mechanism, release owner, approval process, post-release measurement and abort plan.

Record each decision: ID, evidence, options, recommendation, affected data/permissions, owner, approval date and resulting changes/tests. If no answer is necessary because the existing implementation can be preserved and requirements are clear, record evidence rather than manufacturing a decision.

# 13. Phase 8 — phased delivery, deployment and rollback

After the mandatory discovery gate, work in scoped, reviewable increments. Proposed sequence may be revised with approved dependency evidence:

1. **Audit & preservation** (read-only); approval required before changes.
2. **Design/technical contract**: approve canonical selectors, components, API/schema/access mapping, new viewer strategy, specific enhancements, test and rollback plan.
3. **Shared profile shell/interior**: header, tabs, conditional fields and real actions, Overview, Services and Experience, same owner preview, existing search/navigation.
4. **Content surfaces**: promotion redesign, article list/reader and Blog integration, combined reviews summary; preserve source lifecycles.
5. **Portfolio**: approved additive metadata and private safe preview/download; legacy compatibility. Isolate new feature if rollout needs to happen separately.
6. **Staging verification**: full regression and acceptance matrix, migrations/rehearsal, security/accessibility, real data mapping and UAT.
7. **Release**: separate code deployment from enabling the redesigned experience. Use existing safe release practices, feature flag or approved staged rollout where appropriate, without relying on the flag for security. Obtain explicit production authorization only after successful evidence review.

For each increment: create scoped branch/PR using project conventions; report real files changed, explain decisions and risks, run applicable checks, update traceability and preservation register, and present checkpoint. Do not mutate unrelated modules or deploy to production because a PR merges. Do not discard pre-existing work or overwrite another developer’s changes.

Before release:

- Establish current known-good commit/artifact, authorized release owner, deployment plan, migration ordering, backup/restoration readiness and test evidence. Apply migrations only with approved compatible read/write sequencing; a code rollback alone does not undo data changes, sends or released files.
- Confirm flags default safely, permissions enforced regardless of flag state, rollout audience, monitoring and approved abort conditions based on actual baseline. Track profile/API/reader/viewer errors, unauthorized access signals, legacy lookup failures, latency, engagement action completion/failure and relevant support feedback without logging confidential content.
- Rehearse rollback/forward-fix in staging. Ensure old profiles/documents/URLs continue to work across mixed versions. Retain ability to disable new UI/preview when necessary without deleting files or changing access. Rollback public disclosure cannot retract bytes already downloaded; avoid exposure before release.
- Explicit approval gate: DO NOT deploy or enable live until authorized. Confirm production configuration and release artifact identity; execute only approved release. Verify live read-only smoke tests and authorized safe flows, monitor agreed interval and report actual outcomes. Update existing help, tutorials and changelog only for genuinely released/verified behavior; do not publish on the strength of a mockup.

# 14. Final deliverables and definition of done

Return the following in the development handoff/checkpoints:

- Phase 0 audit packet and approval record.
- Current/target workflow map and feature preservation register, including resolution for every existing baseline feature.
- Requirement-to-implementation/test traceability matrix and decision log.
- Technical architecture and actual changed files/routes/data/contracts; migration scripts where needed, reversibility and security design; scoped PRs.
- Automated and manual test results tied to exact commit/environment. Include failing and blocked results, not just a green summary.
- Representative final screenshots/recordings for full, sparse, agency, non-paralegal and mobile layouts. Demonstrate all eligible tabs, actual actions, promo copy/date, article reader origins, legacy and titled Portfolio previews/intentional downloads, review-source behavior and owner preview.
- Final accessibility, security, compatibility and performance checks, plus known limitations or approved deferrals.
- Staging/UAT sign-off, deployment and rollback plan, production authorization (separate), monitoring and post-release verification if authorized and performed.

**Definition of done:** Every audited existing feature is preserved in its current or explicitly approved redesigned location; no unapproved data/permissions/eligibility changes; all mandatory new product requirements and real workflows work on actual eligible data; regression, negative/security, accessibility and responsive checks pass with evidence; migrations and rollback are reviewed; product owner approves actual staging results; release and post-release verification occur only when explicitly authorized. Do not conflate documented, designed, implemented, tested, deployed and working in production.

# 15. Start here

Your first response/work product is the **read-only Phase 0 audit**, not implementation code.

1. Confirm you have opened and read the final handoff and interactive mockup.
2. State the actual authorized repository/environment and version you can inspect, or what is missing.
3. Conduct the audit, deliver the preservation register and evidence-backed plan, identify material differences and open decisions.
4. Provide a specific readiness-to-build verdict and **stop for approval**.

Do not begin implementation while the preservation audit is incomplete or awaiting approval. The goal is not to reproduce prototype screens at the expense of the live product. The goal is a cleaner, more useful attorney experience with all established functionality retained, and new capabilities introduced deliberately and safely.
