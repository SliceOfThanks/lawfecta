// Step 99: the pictures in the Help Center articles. Each picture is a real DELA screen, opened as a test member on the
// local test server, with numbered boxes drawn around the buttons and cards the article's steps name. Saved to
// docs/images/help/<slug>/<n>.png and served with the code, so a release carries pictures that match its screens.
// Run again after a release that changes a screen:
//   tools/dbtest.sh; (npx deno run -A tests/pw/server.ts &); sleep 12; node tools/help_shots.mjs [slug ...]
// Only test accounts (bd 99xx01 to 99xx09) and made-up names appear in the pictures.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const OUT = path.join(ROOT, "docs", "images", "help");
const ATT = 990001, FL = 990002, BOTH = 990003, FL2 = 990004;

// Pictures a person supplied by hand. This script never takes or replaces them; tools/help_seed.py still finds their
// names here. Stacey 2026-12-21: on the swimlane chart article, only the picture of the buttons that she sent.
export const GIVEN = ["swimlane-chart/1"];

// id: "<article slug>/<n>"; as: which test member; tab: the DELA page; click: buttons to press first (by their words);
// boxes: the words of the elements to number, in order; height: how much of the page to keep
// Step 143 added: a click or a box that starts with "#" or "." is a CSS selector, and ".sel|words" is the element of that
// selector with those words; sw: a switch that is on for this picture only (the earlier pictures keep the earlier
// Settings page); prep: a set-up from PREP, made before the picture and taken back after it; blur: selectors to blur;
// tall: a taller browser window when the page is longer than one screen; tight: closer boxes, and around the words only
// for a heading, a label or a line that opens and closes
// Step 149 added: a click that starts with "?" is pressed only when it is on the page (a set-up that is already there
// from an earlier run is not made twice); wide: a wider browser window, and picture, than 1280; say: words of the
// test server's stand-in AI, replaced in the answers the page reads by made-up words a member could get
// Step 149: the test server's stand-in AI gives every criterion the reason "Stand-in reason for <id>.". In the pictures
// the two lines of the Headline part read as a member's audit would (made-up words about the made-up headline below).
const AUDIT_SAY = {
  "Stand-in reason for h1.": "Your headline says \"paralegal\", so an attorney knows your role.",
  "Stand-in reason for h2.": "It names no specialty or service. \"Best in Texas\" tells an attorney nothing they can hand to you.",
};

export const SHOTS = [
  { id: "what-is-dela/1", as: ATT, tab: "home", boxes: ["Needs your attention"] },
  { id: "what-is-dela/2", as: ATT, tab: "home", boxes: ["Home", "Projects", "Ask Dela AI", "Library"], menu: true },
  { id: "switching-sides/1", as: BOTH, tab: "home", boxes: ["Attorney", "Freelancer"], within: ".nl-seg" },
  { id: "plans-and-limits/1", as: ATT, tab: "subscription", boxes: ["My Subscription", "Usage & Limits", "Compare Plans"] },
  // Steps 109 and 110: the count is the box in the left menu; the page behind it is Settings, Subscription, Usage & Limits
  { id: "dela-actions-and-usage/1", as: ATT, tab: "subscription", click: ["Usage & Limits"], boxes: ["Dela AI actions"], within: ".nl-side" },
  { id: "own-ai-key/1", as: ATT, tab: "ai", boxes: ["Which AI model Dela AI uses"] },
  { id: "ask-dela/1", as: ATT, tab: "delegate", boxes: ["Talk", "Send"] },
  { id: "teach-dela/1", as: ATT, tab: "ai", boxes: ["What Dela AI knows about you"] },
  { id: "sensitive-data/1", as: ATT, tab: "help", boxes: ["Sensitive data: what never goes in Dela AI"], scroll: "#help-sensitive" },
  { id: "inbox-and-messages/1", as: ATT, tab: "inbox", boxes: ["Inbox"] },
  { id: "meetings-and-calls/1", as: ATT, tab: "meetings", boxes: ["Meetings"] },
  { id: "notifications-and-emails/1", as: ATT, tab: "notices", boxes: ["Notifications"] },
  { id: "settings-and-account/1", as: ATT, tab: "ai", boxes: ["Account and security"] },
  { id: "change-plan/1", as: ATT, tab: "subscription", click: ["Compare Plans"], boxes: ["Compare Plans"] },
  { id: "community/1", as: ATT, tab: "community", boxes: ["Community"] },
  { id: "dela-in-chatgpt-claude/1", as: ATT, tab: "connect", boxes: ["ChatGPT"] },
  // Step 144: the new Community (switch community_hub), with two made-up discussions
  { id: "community-hub/1", as: ATT, tab: "community", prep: "hub", tight: true, tall: 1180, height: 1040, boxes: ["#hb-search", "#hb-nav", "Ask the Community", "#hb-recent", "#hb-spaces"] },
  { id: "community-hub/2", as: ATT, tab: "community", prep: "hub", tight: true, click: ["#hb-ask"], boxes: ["Choose a space", "#hb-c-audience", "#hb-c-label", "Question or discussion title", "Details", "Add image", "Post discussion"] },
  { id: "community-hub/3", as: ATT, tab: "community", prep: "hub", tight: true, click: ['#hb-nav [data-view="discussions"]'], boxes: ["#hb-spacetabs", "#hb-local", "#hb-label", "#hb-chips", "New discussion"] },
  { id: "community-hub/4", as: ATT, tab: "community", prep: "hub", tight: true, tall: 1000, height: 900, click: ['#hb-nav [data-view="discussions"]', "#hb-results .hb-title"], boxes: ["Mark as the answer", ".hb-a-reply", ".hb-kids", "#hb-reply", "Post reply"] },
  // Step 146: Resources and the Marketplace in Community (switch community_market), with three made-up resources
  { id: "community-market/1", as: ATT, tab: "community", prep: "market", tight: true, tall: 1180, height: 1040, click: ["#hb-g-learning"], boxes: ["#hb-g-learning", ".hb-group[open] .hb-menu", "#hb-g-market", "#hb-res-rec"] },
  { id: "community-market/2", as: ATT, tab: "community", query: "&view=resources", prep: "market", tight: true, tall: 1000, height: 900, boxes: ["#hb-res-q", "#hb-res-cat", "View resource"] },
  { id: "community-market/3", as: ATT, tab: "community", query: "&view=resources", prep: "market", tight: true, click: ["#hb-res-list .hb-lacts button"], boxes: ["#hb-res-by", "Download resource"] },
  // Step 147: the Member Vault (switch community_vault), while it says "Coming soon": no vault has a source yet
  { id: "community-vault/1", as: ATT, tab: "community", prep: "vault", tight: true, tall: 1180, height: 1040, boxes: ['#hb-nav [data-view="vault"]', "#hb-vaultcard"] },
  { id: "community-vault/2", as: ATT, tab: "community", prep: "vault", tight: true, click: ['#hb-nav [data-view="vault"]'], boxes: ["#hb-v-title", ".hb-vault-bar", "#hb-v-soon"] },
  { id: "webhooks/1", as: ATT, tab: "ai", boxes: ["Advanced: webhooks"], scroll: "text=Advanced: webhooks" },
  { id: "quick-start-attorney/1", as: ATT, tab: "setup", boxes: ["Get set up"] },
  { id: "quick-start-freelancer/1", as: FL, tab: "profile", click: ["Hide checklist"], scroll: "label:has-text(\"Summary\")", boxes: ["Headline", "Summary"] },
  { id: "quick-start-freelancer/2", as: FL, tab: "work", boxes: ["Work"] },
  { id: "profile-menu/1", as: FL, tab: "profile", click: ["Hide checklist"], scroll: ".pf-nav", boxes: ["Services & skills", "Work availability", "LinkedIn check"], within: ".pf-nav" },
  // Wave 3: attorney guides. {approved} and {draft} are the sample documents made in main()
  { id: "get-set-up/1", as: ATT, tab: "setup", boxes: ["Your profile and verification", "Skip for now"] },
  { id: "verify-your-license/1", as: ATT, tab: "profile", boxes: ["License verification", "Add a license"], scroll: "text=License verification" },
  { id: "firm-details/1", as: ATT, tab: "profile", boxes: ["Firm details", "Save firm details"], scroll: "text=Save firm details" },
  { id: "library-and-document-types/1", as: ATT, tab: "library", boxes: ["Create a document", "Import", "Ready to use"] },
  { id: "create-a-document/1", as: ATT, tab: "library", click: ["Create a document"], boxes: ["Your firm profile for documents", "✦ Help me describe my firm"] },
  { id: "quality-check/1", as: ATT, tab: "library", query: "&pb={draft}", boxes: ["Quality check"], scroll: "text=Quality check" },
  { id: "review-approve-versions/1", as: ATT, tab: "library", query: "&pb={approved}", boxes: ["Comments", "Activity", "Versions"] },
  { id: "pictures-in-documents/1", as: ATT, tab: "library", query: "&pb={draft}", boxes: ["🖼 Add image"], scroll: "text=Send the intake questionnaire." },
  { id: "export-a-document/1", as: ATT, tab: "library", query: "&pb={draft}", boxes: ["Word", "PDF", "Markdown", "Web page", "Step checklist"], scroll: "text=Step checklist" },
  { id: "record-a-process/1", as: ATT, tab: "record", boxes: ["Start recording", "Upload a recording"] },
  { id: "files/1", as: ATT, tab: "files", boxes: ["Upload", "+ New folder"] },
  { id: "automate-or-delegate/1", as: ATT, tab: "library", query: "&pb={approved}", click: ["Delegate"], boxes: ["✦ Find what to automate or delegate"] },
  { id: "post-a-gig/1", as: ATT, tab: "projects", boxes: ["+ New Gig"] },
  { id: "find-talent/1", as: ATT, tab: "talent", boxes: ["Search freelancers", "Find a freelancer with Dela AI"] },
  { id: "customize-home/1", as: ATT, tab: "home", boxes: ["Customize dashboard"] },
  // Wave 4: freelancer and agency pages
  { id: "set-up-payouts/1", as: FL, tab: "earnings", boxes: ["Set up payouts with Stripe", "Check my payout status"] },
  { id: "run-your-agency/1", as: FL, tab: "agency", boxes: ["Run your own agency"] },
  { id: "get-started-freelancer/1", as: FL2, tab: "start", boxes: ["Tell Dela AI about your work", "Paste my LinkedIn About"] },
  // Wave 92 (step 143): the wait while Dela AI writes a document. NOT TAKEN YET, so the three lines stay switched off
  // and the article has no pictures: each needs a chat whose document is being written at that moment (the switches
  // dela_conversation and gen_progress on, an answer that offers the button, and a slow /documents/draft), which this
  // tool cannot set up with as, tab, click and boxes alone. Give the tool that set-up, switch the lines on, take the
  // pictures and then add the ![...](shot:...) lines to steps 3, 4 and 5 of the article.
  // { id: "while-dela-ai-writes-your-document/1", as: ATT, tab: "delegate", click: ["Generate SOP now"], boxes: ["Writing your SOP...", "Dela AI is writing your SOP"], scroll: "#dw-gen-card" },
  // { id: "while-dela-ai-writes-your-document/2", as: ATT, tab: "library", boxes: ["Writing your SOP"], within: ".nl-side" },
  // { id: "while-dela-ai-writes-your-document/3", as: ATT, tab: "library", boxes: ["Your SOP is ready", "Open SOP"], within: ".gen-pops" },
  // Step 143: Settings in three tabs, AI options and its two setups (switch settings_tabs)
  { id: "ai-options/1", as: ATT, tab: "aioptions", sw: "settings_tabs", tight: true, tall: 1180, height: 1100, boxes: [".nl-sub-b|AI options", "#aio-status", "#aio-app", "#aio-key"] },
  { id: "own-api-key/1", as: ATT, tab: "aioptions", query: "&open=key", sw: "settings_tabs", tight: true, boxes: ["Which company is your API key with?", "#kw-openai", "#kw-anthropic", ".aiow-explain|What is an API key?"] },
  { id: "own-api-key/2", as: ATT, tab: "aioptions", query: "&open=key", sw: "settings_tabs", tight: true, click: ["#kw-openai", "#kw-have"], boxes: ["Your API key", "More options", "Test and turn on"] },
  { id: "own-api-key/3", as: ATT, tab: "aioptions", sw: "settings_tabs", tight: true, prep: "keyOn", tall: 1180, height: 1100, click: ["#aio-key-manage summary"], scroll: "#aio-key", boxes: ["#aio-key-status", "Turn off", "Manage key", "Test key", "Replace key", "Remove key"] },
  { id: "dela-ai-mcp-connector/1", as: ATT, tab: "aioptions", query: "&open=app", sw: "settings_tabs", tight: true, boxes: ["Which app do you use?", "#aw-chatgpt", "#aw-claude", ".aiow-explain|What is MCP?"] },
  { id: "dela-ai-mcp-connector/2", as: ATT, tab: "aioptions", query: "&open=app", sw: "settings_tabs", tight: true, click: ["#aw-chatgpt"], blur: ["#aw-addr"], boxes: ["Copy your Dela AI MCP address", "Copy MCP address", "Next"] },
  { id: "dela-ai-mcp-connector/3", as: ATT, tab: "aioptions", query: "&open=app", sw: "settings_tabs", tight: true, click: ["#aw-chatgpt", "#aw-next"], boxes: ["Add the Dela AI MCP connector in ChatGPT", ".aiow-todo", ".aiow-explain|Can't find the menu in step 2?", "I approved it"] },
  { id: "settings-three-tabs/1", as: ATT, tab: "ai", sw: "settings_tabs", tight: true, boxes: [".nl-sub-b|General", ".nl-sub-b|Subscription", ".nl-sub-b|AI options", "Account and security"] },  // Step 149: the profile audit (switch profile_audit; the score switch stays off, as at the first release). The set-up
  // Step 148: My Programs and program tools, as the freelancer enrolled in one made-up program
  { id: "community-programs/1", as: FL, tab: "community", prep: "programs", tight: true, click: ['#hb-nav [data-view="learning"]'], boxes: ["#hb-nav [data-view=learning]", "#pg-h", ".pg-card .hb-tag", "Open program space"] },
  { id: "community-programs/2", as: FL, tab: "community", prep: "programs", tight: true, click: ['#hb-nav [data-view="learning"]', ".pg-card button"], boxes: ["#pg-back", "#pg-parts [data-part=course]", "#pg-parts [data-part=tools]", ".pg-grp", "Open tool"] },
  { id: "community-programs/3", as: FL, tab: "work", prep: "programs", tight: true, click: ["#pg-mt"], boxes: [".pg-panel-t", ".pg-t .hb-link", "#pg-panel-all", "#pg-panel-close"] },
  // Step 150: Courses & Products. The products are the test server's stand-in for the website's two post types
  { id: "community-products/1", as: ATT, tab: "community", query: "&view=products", prep: "products", tight: true, tall: 1000, height: 900, boxes: ["#hb-g-learning", "#hb-prod-q", "#hb-prod-cat", ".pr-card .pr-price", ".pr-card .pr-go"] },
  { id: "community-products/2", as: FL, tab: "community", query: "&view=products", prep: "products", tight: true, tall: 1000, height: 900, boxes: [".pr-card .pr-have", ".pr-card button"] },
  // Step 150b: a product open inside Dela AI. The page in the frame is the test server's stand-in for the website's own
  { id: "community-products/3", as: ATT, tab: "community", query: "&view=products&product=7501", prep: "products", tight: true, tall: 1000, height: 900, boxes: ["#pr-back", "#pr-site", "#pr-name", "#pr-frame"] },
  // "audit" gives both test freelancers a filled profile. Picture 1 is the second one, who never runs an audit, so the
  // card always shows "Run profile audit". Pictures 2 to 4 are the first one: the audit is run with the button (the
  // test server's stand-in AI answers), then the Headline row is opened, the rewrite is asked for and it is used. A stored
  // audit cannot be deleted, so on a database that already holds it the "?" clicks are skipped and the pictures match.
  { id: "profile-audit/1", as: FL2, tab: "profile", sw: "profile_audit", prep: "audit", tight: true, wide: 1500, click: ["Hide checklist", "#pa-btn"], boxes: ["#pa-btn", "#pa-run", "#pa-run-cost"] },
  { id: "profile-audit/2", as: FL, tab: "profile", sw: "profile_audit", prep: "audit", say: AUDIT_SAY, tight: true, wide: 1500, click: ["Hide checklist", "#pa-btn", "?#pa-run"], boxes: [".pa-sub", "#pa-rows", "#pa-row-headline .pa-show"] },
  { id: "profile-audit/3", as: FL, tab: "profile", sw: "profile_audit", prep: "audit", say: AUDIT_SAY, tight: true, wide: 1500, click: ["Hide checklist", "#pa-btn", "?#pa-run", "#pa-row-headline", "?.pa-item .ai-btn"], scroll: "#pa-card .pa-use-row", boxes: ["#pa-card .pa-text", "#pa-card .pa-now", "Use this headline", "Edit first", "Try again"] },
  { id: "profile-audit/4", as: FL, tab: "profile", sw: "profile_audit", prep: "audit", say: AUDIT_SAY, tight: true, wide: 1500, click: ["Hide checklist", "#pa-btn", "?#pa-run", "#pa-row-headline", "?.pa-item .ai-btn", ".pa-use-row button"], boxes: [".pa-under .pa-applied", "#pa-undo-u-headline", "Save changes"] },
];
const DOCS = {};
// Step 149: the profile the audit pictures are taken on. The headline is broad on purpose, so the audit has help to give.
const AUDIT_BODY = { headline: "Experienced paralegal, best in Texas", summary: "I help attorneys with many things.", practice_areas: ["Family law"],
  experience: "Senior paralegal, family law firm, 2019 to now.", timezone: "Central", capacity_hours_week: 20, acknowledged: true };
// Set-ups for one picture: [make, take back]. The key is a made-up row that no company ever sees.
const PREP = {
  // Step 144: the new Community with its Articles and Events links, and two made-up discussions, one with a reply
  hub: [
    () => sql(`update feature_switches set state = 'everyone' where key in ('community_hub', 'master_pages');
      select dela_community_post(${person(ATT)}, 'attorney', '{"board":"everyone","title":"How do you brief a new freelancer on a first project?","body":"What do you put in the first message so the work starts well?","request_id":"help-hub-1"}');
      select dela_community_post(${person(FL)}, 'freelancer', '{"board":"everyone","title":"What makes a gig description easy to say yes to?","body":"Attorneys, what do you wish freelancers asked before they send a proposal?","request_id":"help-hub-2"}');
      select dela_community_reply(${person(FL)}, 'freelancer', (select id from community_topics where request_id = 'help-hub-1'), 'A short goal, the deadline, who decides, and one example of finished work.', 'help-hub-3');
      select dela_hub_reply(${person(ATT)}, 'attorney', jsonb_build_object('topic_id', (select id from community_topics where request_id = 'help-hub-1'), 'reply_to', (select id from community_replies where request_id = 'help-hub-3'), 'body', 'Do you send the example before or after the first call?', 'request_id', 'help-hub-4'));
      select dela_hub_reply(${person(FL)}, 'freelancer', jsonb_build_object('topic_id', (select id from community_topics where request_id = 'help-hub-1'), 'reply_to', (select id from community_replies where request_id = 'help-hub-4'), 'body', 'Before, so the call is about questions.', 'request_id', 'help-hub-5'));
      update community_topics set label_id = (select id from community_labels where name = 'Working together') where request_id = 'help-hub-1';
      update community_replies set created_at = now() + interval '2 seconds' where request_id = 'help-hub-5';
      update community_topics set last_at = now() + interval '1 second' where request_id = 'help-hub-1'; select 1`),
    () => sql(`update feature_switches set state = 'off' where key in ('community_hub', 'master_pages');
      delete from notifications where link in (select '/dela?tab=community&topic=' || id from community_topics where request_id like 'help-hub-%');
      update community_replies set parent_id = null, reply_to = null where topic_id in (select id from community_topics where request_id like 'help-hub-%');
      delete from community_replies where topic_id in (select id from community_topics where request_id like 'help-hub-%');
      delete from community_topics where request_id like 'help-hub-%'; select 1`),
  ],
  // Step 146: the new Community with Resources and the Marketplace, and three made-up resources (the first is a file)
  market: [
    () => sql(`update feature_switches set state = 'everyone' where key in ('community_hub', 'community_market', 'master_pages');
      insert into community_resources (title, summary, category, format, kind, file, file_name, file_ext, file_bytes, audience, sort, access_ref) values
        ('Delegation readiness checklist', 'Identify the tasks, roles and gaps to settle before you delegate.', 'Delegation', 'checklist', 'file', gen_random_uuid() || '.pdf', 'Delegation readiness checklist.pdf', 'pdf', 184320, 'attorneys', 1, '{"help_picture":true}');
      insert into community_resources (title, summary, category, format, kind, url, audience, sort, access_ref) values
        ('Legal technology readiness guide', 'Evaluate your tools and what your firm needs next.', 'Practice management', 'guide', 'link', 'https://www.lawfecta.co/', 'both', 2, '{"help_picture":true}'),
        ('First project kickoff template', 'Agree the scope, the dates and how you will communicate.', 'Working together', 'template', 'link', 'https://www.lawfecta.co/', 'both', 3, '{"help_picture":true}'); select 1`),
    () => sql(`update feature_switches set state = 'off' where key in ('community_hub', 'community_market', 'master_pages');
      delete from community_resources where access_ref ? 'help_picture'; select 1`),
  ],
  // Step 147: the new Community with the Member Vault on. No vault has a source, so the page says "Coming soon"
  vault: [
    async () => { await PREP.hub[0](); await sql("update feature_switches set state = 'everyone' where key = 'community_vault'; select 1"); },
    async () => { await sql("update feature_switches set state = 'off' where key = 'community_vault'; select 1"); await PREP.hub[1](); },
  ],
  // Step 148: one made-up program with two headings and three tools, and the freelancer enrolled in it by hand
  programs: [
    () => sql(`update feature_switches set state = 'everyone' where key in ('community_hub', 'master_pages', 'community_programs');
      insert into programs (name, summary, audience, course_url, heights_course_id, published) select 'Paratechnologist Program', 'Course lessons and the tools that go with them, for freelancers who serve law firms.', 'freelancer', 'https://courses.example/paratechnologist', 'sample-course', true
        where not exists (select 1 from programs where name = 'Paratechnologist Program');
      insert into program_tool_groups (program_id, name, sort) select g.id, x.name, x.sort from programs g, (values ('Client onboarding', 10), ('Delivery', 20)) x(name, sort)
        where g.name = 'Paratechnologist Program' and not exists (select 1 from program_tool_groups t where t.program_id = g.id);
      insert into program_tools (program_id, group_id, title, line, path, sort) select g.id, gr.id, x.title, x.line, x.path, x.sort from programs g join program_tool_groups gr on gr.program_id = g.id
        join (values ('Client onboarding', 'Intake workflow builder', 'Map a firm''s intake steps and hand them over.', '/tools/intake-workflow-builder', 10), ('Client onboarding', 'Welcome packet maker', 'A first-week packet for a new client.', '/tools/welcome-packet', 20),
          ('Delivery', 'Handoff checklist', 'What to give the attorney at the end of a task.', '/tools/handoff-checklist', 10)) x(grp, title, line, path, sort) on x.grp = gr.name
        where g.name = 'Paratechnologist Program' and not exists (select 1 from program_tools t where t.program_id = g.id);
      insert into program_enrollments (program_id, person_id, active, source) select g.id, ${person(FL)}, true, 'hand' from programs g where g.name = 'Paratechnologist Program' on conflict (program_id, person_id) do update set active = true; select 1`),
    () => sql(`update feature_switches set state = 'off' where key in ('community_hub', 'master_pages', 'community_programs');
      delete from program_enrollments where program_id in (select id from programs where name = 'Paratechnologist Program');
      delete from program_tools where program_id in (select id from programs where name = 'Paratechnologist Program');
      delete from program_tool_groups where program_id in (select id from programs where name = 'Paratechnologist Program');
      delete from programs where name = 'Paratechnologist Program'; select 1`),
  ],
  // Step 150: Courses & Products on, with the Learning menu and My Programs; the made-up program of step 148 is the
  // one the stand-in website's product 7401 sells, so the freelancer's card reads "You have this"
  products: [
    async () => { await PREP.programs[0](); await sql(`update feature_switches set state = 'everyone' where key in ('community_products', 'community_market');
      update programs set bd_product_id = '7401' where name = 'Paratechnologist Program'; select 1`); },
    async () => { await sql(`update feature_switches set state = 'off' where key in ('community_products', 'community_market');
      delete from bd_posts where kind in ('product_attorney', 'product_freelancer'); delete from bd_products_state; select 1`); await PREP.programs[1](); },
  ],
  // Step 149: a filled profile for the two test freelancers (made-up people), so the audit can be run. The profile each
  // had is kept in the same row under "help_shots_was" and put back afterwards.
  audit: [
    () => sql(`insert into member_profiles (person_id, side, body, missing, score, availability)
        select p.id, 'freelancer', '{}'::jsonb, '{}', 0, 'available' from people p where p.bd_member_id in (${FL}, ${FL2}) on conflict (person_id, side) do nothing;
      update member_profiles m set body = '${JSON.stringify(AUDIT_BODY)}'::jsonb
          || jsonb_build_object('first_name', case when p.bd_member_id = ${FL} then 'Riley' else 'Sam' end, 'last_name', case when p.bd_member_id = ${FL} then 'Freelancer' else 'Starter' end, 'help_shots_was', coalesce(m.body->'help_shots_was', m.body))
        from people p where p.id = m.person_id and m.side = 'freelancer' and p.bd_member_id in (${FL}, ${FL2});
      select dela_profile_refresh(${person(FL)}, 'freelancer'); select dela_profile_refresh(${person(FL2)}, 'freelancer'); select 1`),
    () => sql(`update member_profiles set body = body->'help_shots_was' where side = 'freelancer' and person_id in (${person(FL)}, ${person(FL2)}) and body ? 'help_shots_was';
      select dela_profile_refresh(${person(FL)}, 'freelancer'); select dela_profile_refresh(${person(FL2)}, 'freelancer'); select 1`),
  ],
  keyOn: [
    () => sql(`delete from ai_keys where scope = 'person' and person_id = ${person(ATT)} and side = 'attorney';
      insert into ai_keys (id, scope, person_id, side, provider, ciphertext, last4, added_by) values (gen_random_uuid(), 'person', ${person(ATT)}, 'attorney', 'openai', 'not-a-real-key', '4f2a', ${person(ATT)});
      insert into ai_prefs (person_id, side, mode) values (${person(ATT)}, 'attorney', 'own_key') on conflict (person_id, side) do update set mode = excluded.mode; select 1`),
    () => sql(`delete from ai_keys where scope = 'person' and person_id = ${person(ATT)} and side = 'attorney';
      update ai_prefs set mode = 'lawfecta' where person_id = ${person(ATT)} and side = 'attorney'; select 1`),
  ],
};

async function sql(q) {
  const r = await fetch(BASE + "/test/sql", { method: "POST", body: JSON.stringify({ sql: q }) });
  const j = await r.json();
  if (j.error) throw new Error("sql: " + j.error);
  return j.rows;
}
const person = (bd) => `(select id from people where bd_member_id = ${bd})`;
async function makeMember(bd, side, plan, name) {
  await sql(`insert into people (bd_member_id, display_name, email) values (${bd}, '${name}', '${bd}@test.invalid') on conflict (bd_member_id) do nothing;
    select dela_ensure_side(${person(bd)}, '${side}', '${plan}', 'staff_grant');
    insert into access_list (bd_member_id, channel) select ${bd}, 'access' where not exists (select 1 from access_list where bd_member_id = ${bd} and channel = 'access' and revoked_at is null); select 1`);
}

async function open(browser, bd, tab, query, tall, wide, say) {
  const ctx = await browser.newContext({ viewport: { width: wide || 1280, height: tall || 860 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { try { localStorage.setItem("dela_theme", "light"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const u = new URL(route.request().url());
    const f = u.pathname.split("@")[1].split("/").slice(1).join("/");
    const file = path.join(ROOT, f);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ path: file, contentType: f.endsWith(".png") ? "image/png" : "application/javascript" });
  });
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  // Step 150: a product's picture lives on the website. Here a plain made-up picture answers, so nothing leaves this machine
  await page.route("https://www.lawfecta.co/images/products/**", (route) => route.fulfill({ contentType: "image/svg+xml",
    body: "<svg xmlns='http://www.w3.org/2000/svg' width='600' height='280'><rect width='600' height='280' fill='#f3e3e8'/><circle cx='300' cy='140' r='54' fill='#8a1c3c' opacity='.85'/><rect x='270' y='122' width='60' height='36' rx='4' fill='#fff'/></svg>" }));
  // Step 150b: a product's own page lives on the website too. The test server's stand-in page answers for it
  await page.route((u) => u.host === "www.lawfecta.co" && !u.pathname.startsWith("/images/"), async (route) => {
    const r = await fetch(BASE + "/test/site" + new URL(route.request().url()).pathname);
    await route.fulfill({ status: r.status, contentType: "text/html; charset=utf-8", body: await r.text() });
  });
  // say: the stand-in AI's words in what the page reads from the test server, replaced for the picture only
  if (say) await page.route((u) => u.pathname.includes("/profile/audit"), async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    for (const [from, to] of Object.entries(say)) body = body.split(JSON.stringify(from).slice(1, -1)).join(JSON.stringify(to).slice(1, -1));
    await route.fulfill({ response: res, body });
  });
  await page.goto(`${BASE}/page/DELA-App?uid=${bd}&plan=&tab=${tab}${String(query || "").replace(/\{(\w+)\}/g, (_m, k) => DOCS[k] || "")}`);
  await page.waitForFunction(() => { const h = document.querySelector(".dela-host"); const d = h && h.shadowRoot && h.shadowRoot.querySelector(".dela"); return d && d.textContent.length > 40 && !/Loading\.\.\.$/.test(d.innerText.trim()); }, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  return { ctx, page };
}

// Draws numbered boxes around the first element that shows each set of words (buttons, links, headings, labels)
async function mark(page, words, menu, within, tight) {
  return await page.evaluate(({ words, menu, within, tight }) => {
    const root = document.querySelector(".dela-host").shadowRoot;
    root.querySelectorAll(".hc-mark").forEach((x) => x.remove());
    const pick = (w) => {
      if (w.charAt(0) === "#" || w.charAt(0) === ".") {
        const at = w.indexOf("|"), found = [...root.querySelectorAll(at < 0 ? w : w.slice(0, at))].filter((e) => e.getBoundingClientRect().width > 0);
        return at < 0 ? found[0] : found.find((e) => e.innerText.trim() === w.slice(at + 1)) || found.find((e) => e.innerText.trim().startsWith(w.slice(at + 1)));
      }
      const sel = (within ? within + " " : "") + (menu ? ".nl-side .nl-item" : "button, a, h1, h2, h3, label, [role=tab], summary, .nl-item");
      const all = [...root.querySelectorAll(sel)].filter((e) => e.offsetParent !== null && e.getBoundingClientRect().width > 0);
      const area = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; };
      const best = (list) => list.sort((a, b) => area(a) - area(b))[0];
      return best(all.filter((e) => e.innerText.trim() === w)) || best(all.filter((e) => e.innerText.trim().startsWith(w))) || best(all.filter((e) => e.innerText.includes(w)));
    };
    const missing = [];
    words.forEach((w, i) => {
      const el = pick(w);
      if (!el) { missing.push(w); return; }
      let r = el.getBoundingClientRect();
      // tight: a heading, label or "summary" line is boxed around its words, not across the whole page width
      if (tight && /^(H1|H2|H3|LABEL|SUMMARY)$/.test(el.tagName)) { const g = document.createRange(); g.selectNodeContents(el); const t = g.getBoundingClientRect(); if (t.width > 0) r = t; }
      const box = document.createElement("div");
      box.className = "hc-mark";
      const pad = menu ? 0 : tight ? 2 : 5;
      box.style.cssText = `position:fixed;left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px;border:3px solid #d23b62;border-radius:8px;z-index:2147483600;pointer-events:none;box-shadow:0 0 0 3px rgba(210,59,98,.18)`;
      const n = document.createElement("span");
      n.textContent = String(i + 1);
      n.style.cssText = "position:absolute;left:-14px;top:-14px;width:24px;height:24px;border-radius:50%;background:#d23b62;color:#fff;font:700 14px/24px Inter,system-ui,sans-serif;text-align:center";
      box.appendChild(n);
      root.appendChild(box);
    });
    return missing;
  }, { words, menu: !!menu, within: within || "", tight: !!tight });
}

async function shoot(browser, s) {
  if (s.sw) await sql(`update feature_switches set state = 'everyone' where key = '${s.sw}'; select 1`);
  if (s.prep) await PREP[s.prep][0]();
  const tall = s.tall || 860;
  const { ctx, page } = await open(browser, s.as, s.tab, s.query, s.tall, s.wide, s.say);
  try {
    for (let c of s.click || []) {
      const host = page.locator(".dela-host");
      // "?...": pressed only when it is there
      if (c.startsWith("?")) { c = c.slice(1); if (!(await host.locator(c).count())) continue; }
      if (c.startsWith(".") || c.startsWith("#")) await host.locator(c).first().click();
      else await host.getByRole("button", { name: c }).first().click().catch(() => host.getByRole("tab", { name: c }).first().click());
      await page.waitForTimeout(500);
    }
    if (s.scroll) await page.locator(".dela-host").locator(s.scroll).first().scrollIntoViewIfNeeded().catch(() => null);
    await page.waitForTimeout(200);
    for (const b of s.blur || []) await page.locator(".dela-host").locator(b).first().evaluate((e) => { e.style.filter = "blur(5px)"; });
    const missing = await mark(page, s.boxes || [], s.menu, s.within, s.tight);
    const file = path.join(OUT, s.id + ".png");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const top = await page.evaluate(() => Math.max(0, Math.round(document.querySelector(".dela-host").getBoundingClientRect().top)));
    await page.screenshot({ path: file, clip: { x: 0, y: top, width: s.wide || 1280, height: Math.min(s.height || 760, tall - top) } });
    return missing;
  } finally {
    await ctx.close();
    if (s.prep) await PREP[s.prep][1]();
    if (s.sw) await sql(`update feature_switches set state = 'off' where key = '${s.sw}'; select 1`);
  }
}

async function main() {
  const only = process.argv.slice(2);
  await sql(`update feature_switches set state = 'everyone' where key in ('new_layout', 'profiles', 'ai_generation', 'playbook_library', 'flex_gigs', 'talent_search', 'meetings', 'guided_setup', 'community', 'mcp_connector', 'member_webhooks', 'byok', 'engagements', 'help_center', 'voice_input', 'gig_chat')`);
  // Step 130g: the freelancer Profile page for everyone (the banner, the one menu, the skills layout)
  await sql(`update feature_switches set state = 'everyone' where key in ('profile_header', 'profile_menu', 'skills_layout'); select 1`);
  await makeMember(ATT, "attorney", "att_pro", "Avery Attorney");
  await makeMember(FL, "freelancer", "fl_plus", "Riley Freelancer");
  await makeMember(BOTH, "attorney", "att_plus", "Jordan Both");
  await makeMember(FL2, "freelancer", "fl_free", "Sam Starter");
  await sql(`update feature_switches set state = 'everyone' where key in ('guided_onboarding', 'agency_team', 'engagements'); select 1`);
  // Sample documents in the attorney's Library (made-up content), for the Library and document pictures
  await sql(`update feature_switches set state = 'everyone' where key in ('library_workspace', 'document_editor_v2', 'document_images', 'document_standard', 'automate_delegate', 'recorder', 'scribe_import', 'file_uploads', 'flex_gigs', 'talent_search', 'ai_helpers', 'bench', 'guided_setup', 'attorney_verification'); select 1`);
  const org = (await sql(`select dela_side_org(${person(ATT)}, 'attorney') org`))[0].org;
  const STEP = (t, x) => Object.assign({ text: t, role: "Paralegal", raci: { Paralegal: "R", Attorney: "A" } }, x || {});
  const body = (title) => JSON.stringify({ schema: 2, type: "sop", title, lifecycle: "INT", owner_role: "Attorney", roles: ["Attorney", "Paralegal"], role_kinds: { Attorney: "attorney", Paralegal: "staff" },
    purpose: "Bring a new client in the same way every time.", scope: "Every new client.", trigger: "The engagement letter is signed.", before_you_start: ["Access to the practice management system"],
    steps: [STEP("Send the intake questionnaire."), STEP("Send a reminder if it is not back in 2 days."), STEP("Log the returned form in the matter."),
      STEP("Decide whether the matter needs a second attorney.", { attorney_decides: true, role: "Attorney", raci: { Attorney: "R,A" } })],
    quality_check: ["The form is logged"], done_when: "The form is in the matter.", kpis: [{ name: "Days to intake", target: "2" }, { name: "Forms returned", target: "90%" }, { name: "Rework", target: "0" }] }).split("'").join("''");
  for (const [k, title, status] of [["approved", "New client intake (sample)", "approved"], ["draft", "Monthly invoice reminders (sample)", "draft"]]) {
    let row = (await sql(`select id from playbooks where org_id = '${org}' and title = '${title}'`))[0];
    if (!row) {
      row = (await sql(`insert into playbooks (org_id, title, status, current_version, approved_version, completeness, request_id, created_by, doc_type, lifecycle)
        values ('${org}', '${title}', '${status}', 1, ${status === "approved" ? 1 : "null"}, 100, 'help-shots-${k}', ${person(ATT)}, 'sop', 'INT') returning id`))[0];
      await sql(`insert into playbook_versions (playbook_id, version, body, created_by) values ('${row.id}', 1, '${body(title)}', ${person(ATT)}); select 1`);
    }
    DOCS[k] = row.id;
  }
  await sql(`select dela_ensure_side(${person(BOTH)}, 'freelancer', 'fl_plus', 'staff_grant')`);
  // The DELA actions box in the left menu (steps 109 and 110), with some use this month so the bar shows
  await sql(`update feature_switches set state = 'everyone' where key in ('usage_sidebar', 'usage_sidebar_fl'); select 1`);
  await sql(`insert into quota_usage (person_id, side, feature_key, period_start, used) select ${person(ATT)}, 'attorney', 'ai.runs', dela_period_start('month'), greatest(1, round(coalesce((dela_usage(${person(ATT)}, 'attorney')->'actions'->>'limit')::numeric, 50) * 0.24))
    on conflict (person_id, side, feature_key, period_start) do update set used = excluded.used; select 1`);
  const browser = await chromium.launch();
  const problems = [];
  try {
    for (const s of SHOTS) {
      if (only.length && !only.some((o) => s.id.startsWith(o))) continue;
      try {
        const missing = await shoot(browser, s);
        console.log((missing.length ? "partial " : "ok      ") + s.id + (missing.length ? "  (no box for: " + missing.join(", ") + ")" : ""));
        if (missing.length) problems.push(s.id + ": no box for " + missing.join(", "));
      } catch (e) {
        console.log("FAILED  " + s.id + "  " + String(e.message || e).split("\n")[0]);
        problems.push(s.id + ": " + String(e.message || e).split("\n")[0]);
      }
    }
  } finally {
    await browser.close();
  }
  if (problems.length) { console.log("\n" + problems.length + " picture(s) need a look:\n" + problems.join("\n")); process.exitCode = 1; }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
