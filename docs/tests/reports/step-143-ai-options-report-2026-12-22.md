DELA AI TEST REPORT
Release step 143 — Settings in three tabs and AI options
Date: December 21, 2026 (Pacific time)
Site: https://www.lawfecta.co
Account: stacey@lawfecta.com (owner; Attorney and Freelancer workspaces)

RESULT: 40 steps exercised; no functional failure observed against the specified
expected messages and navigation. PASS denotes observed functional results;
see verification limitations below for individual visual/sub-check details.

GROUP 1 — OWNER

01 PASS — Owner completed login; authenticated account confirmed.
02 PASS — Attorney workspace already selected; Home, Projects, Ask Dela AI.
03 PASS — General, Subscription, AI options in order; General selected; Settings and Attorney workspace wording correct.
04 PASS — Account and security first; Emails and What Dela AI knows about you present; no excluded AI cards found.
05 PASS — Subscription URL, active tab, heading and My Subscription, Usage & Limits, Compare Plans confirmed.
06 PASS — Three boxes and optional-extras copy present; box 2 label: Off; box 3 label: Off.
07 PASS — Dela AI is ready to use; 42 of 99 Dela AI actions left; reset on the 1st; no setup required; plans link present.
08 PASS — Off-state Attorney MCP explanation, Good for, You need, Cost and Connect ChatGPT or Claude present. See confusing-message note below.
09 PASS — Off-state own-key explanation, Good for, You need, Cost and Set up my API key present.
10 PASS — Key setup step 1; tabs hidden, both providers, back links and explanatory boxes present.
11 PASS — Go back restored AI options URL without open parameter and restored tabs; see verification limitation.
12 PASS — OpenAI step 2; billing/key links, explanatory copy, I have my key and Back present.
13 PASS — OpenAI step 3; empty API key field, security copy, More options, Test and turn on and Back present.
14 PASS — More options opened; All AI tasks (recommended) selected; Chat and documents only explanation present. Who can use this key did not appear. No selection changed.
15 PASS — Empty key rejected with "Paste your key first."; same screen retained.
16 PASS — Masked fabricated OpenAI key; testing status appeared; expected OpenAI rejection and "Nothing was changed." No success screen.
17 PASS — Back twice returned to OpenAI step 2, then provider choice (step 1).
18 PASS — Anthropic step 2; correct instructions and billing/key links present.
19 PASS — OpenAI-shaped fabricated key rejected in Anthropic setup with correct provider-mismatch message and Switch to OpenAI button.
20 PASS — Fabricated Anthropic key rejected with expected message ending "Nothing was changed."; no success screen.
21 PASS — Back to AI options restored clean URL and three tabs; own-key label remained Off; status heading unchanged.
22 PASS — Set up my API key opened the expected setup URL; Back to AI options restored three tabs; see verification limitation.
23 PASS — MCP step 1; tabs hidden; app choices, permission limits, MCP definition and sensitive-data warning present.
24 PASS — ChatGPT step 2; HTTPS address, correct instructions, Copy MCP address, Next and Back present; see verification limitation.
25 PASS — Copy MCP address showed "MCP address copied".
26 PASS — ChatGPT step 3; all four instructions, plan/admin note, guide link and approval/back buttons present.
27 PASS — I approved it and Check again both returned the expected missing-approval message; no connection success shown.
28 PASS — Back twice, select Claude, Next; correct Claude instructions and guide; I approved it reset with no message.
29 PASS — Claude missing-approval message and Check again shown; exit restored clean URL, tabs and box 2 label Off.
30 PASS — Connect ChatGPT or Claude opened expected setup URL and step 1; back restored AI options.
31 PASS — Need more actions? See plans. opened Subscription with correct URL and heading.
32 PASS — Legacy ?tab=ai link opened General Settings, Account and security first.
33 PASS — Freelancer switch successful; Home, Work, Earnings; Freelancer-only copy; MCP On, own key Off. Off-state MCP wording condition not applicable because MCP was On.
34 PASS — Freelancer-specific MCP permission wording matched; back restored three tabs.
35 PASS — AI options guide title, four instructions, step 3 text and image with four pink numbered outlines confirmed.
36 PASS — Own API key guide title, eight instructions, steps 6/7 and troubleshooting messages matched, including both provider-mismatch variants.
37 PASS — MCP guide title, eight instructions, steps 4/6 and missing-approval wording matched.
38 PASS — Three-tabs guide title, eight instructions, steps 1/8 and both expected URLs matched.
39 PASS — Returned to Attorney workspace; Home, Projects, Ask Dela AI confirmed.
40 PASS — Sign out selected; redirected to https://www.lawfecta.co/login?action=loggedout.

FAIL LIST
None observed.

CONFUSING MESSAGES / UX NOTES
- Step 8: The Attorney MCP card correctly says Off but also lists two existing
  Claude connections labeled Freelancer workspace, both with Disconnect Claude
  buttons. The required Off-state copy and connect button are present. Step 33
  confirms the Freelancer card is On and lists those same two connections.
  The workspace labels explain the distinction, but displaying a disconnect
  action for the other workspace under a page explicitly described as
  Attorney-only may confuse members. Consider clearly separating other-workspace
  connections or hiding them here. This is a UX observation, not proof of
  a cross-workspace authorization or security defect.
- A saved-documents limit banner was present in the Attorney workspace:
  "You have reached a limit of your plan: Saved documents, 3 of 3 saved."
  It did not block this test.
- No unexpected or confusing validation or approval error messages observed.

TIMING
No observed individual product response took longer than 60 seconds.
Initial Dela AI loading was slower than subsequent interactions but resolved.
Both provider rejection responses and all three MCP approval checks completed
within their specified limits.

VERIFICATION LIMITATIONS
- Tested via live browser interactions; functional copy and navigation were
  chiefly verified using the rendered accessibility/DOM tree. General and
  Subscription active-tab styling and the annotated help image were checked
  visually. Exact colors, spacing, and other visual styling were not individually
  audited on every screen.
- Step 11: the clean URL and tabs were observed immediately after Go back;
  the cards were briefly loading when proceeding. The unchanged own-key label
  was confirmed later in step 21, not captured independently immediately
  after step 11.
- Step 22: the correct setup URL and subsequent back control were observed;
  the page was loading in the immediate snapshot, so the step-1 heading was
  not separately captured at that moment. The same setup heading was confirmed
  via direct entry in steps 10 and 12.
- Step 24: the HTTPS address and Copy control were observed, but read-only
  behavior of the address input was not independently confirmed.
- Original browser was narrow/mobile. Temporarily used a 1440 x 1000 desktop
  viewport to match the supplied desktop-layout procedure and restored it
  after sign-out.
- No screenshots included because no functional FAIL was observed. Visual
  inspection screenshots for successful checks are not included.

SAFETY / STATE
Only the specified fabricated API keys were submitted; no real key was entered.
No external ChatGPT, Claude, OpenAI billing, or API-key link was opened.
No app was authorized or connected; no Disconnect or Remove key button clicked.
No settings changed beyond temporary workspace switching and final sign-out.
Attorney MCP and own-key labels remained Off. Existing Freelancer MCP
connections remained On. The Attorney workspace was restored before sign-out.
