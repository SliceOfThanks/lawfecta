# Feature brief and plan: Settings in four tabs (AI Provider and Connected Apps)

Step: 112   Spec references: step 2a (AI keys), step 2b (connector), step 63 (own key on Home), Stacey's files of 2026-12-21 ("Dela AI settings redesign" and its interactive prototype)
Status: plan and mock-up only. Nothing is built or released. Stacey 2026-12-21: "We need to reevaluate the MCP connection and add their own key because it's a bit jumbled and confusing."
Mock-up: docs/mockups/step-112-settings-mockup.html (every change is labelled New, Revised, Moved, Kept or Removed).

## The problem
Settings (https://www.lawfecta.co/dela?tab=ai) is one long page with up to 14 cards. Two different things sit on it far apart and read alike:
- "Which AI DELA uses" with "Your own key": the member's own OpenAI or Claude API key runs the AI inside Lawfecta. It needs API billing.
- "Use DELA in ChatGPT and Claude": the connector lets ChatGPT or Claude read and draft from a conversation. It needs no API key.
Both say "ChatGPT or Claude", so members cannot tell which one they need. Home asks "Do you already use ChatGPT or Claude?", which adds to the mix-up: a member who uses the ChatGPT app is led to an API key.

## Evaluation of the attached design
What it gets right, and the plan keeps:
- Two tabs for two jobs, each with a link to the other.
- One provider choice that drives both the steps and the form.
- The key box first, the steps folded under "How do I get a key?".
- The Home card sells one benefit (save included actions) with one main button.
- No price or time promises.
- One connector panel at a time, with "Copy connector address" first.

What it leaves out or gets wrong against the product as built, and the plan adds:
1. Firm key (Business plans). The design has no place for it. Kept as its own card on AI Provider.
2. Removing a key. The design only has "Replace". "Remove key" stays.
3. A saved key that is not in use. Switching back to Lawfecta AI keeps the key saved (checked in the code: the choice and the key are stored apart). The design shows nothing then. Added: the key shows as "Saved, not in use" with "Use this key again" and "Remove key".
4. The month's usage numbers ("This month") and "Talking to the AI". Kept on AI Provider.
5. "Chat and documents only", the second choice under "Use this key for". Kept, with one sentence on what then runs on Lawfecta AI.
6. Claude keys and Talk. Speech to text on a Claude key runs on Lawfecta AI and uses included actions. The Home card's flat promise stays true only with the word "eligible" on the tab and this note beside it.
7. Plans with unlimited actions. "Save your included actions" means nothing there. The Home card is not shown to them.
8. Freelancers. The Connected Apps intro in the design describes the attorney side only (documents and suggested edits). Each side gets its own sentence, taken from the connector's own list in the code.
9. Existing connections. The design has no list of what is connected and no "Disconnect". Kept under the two app cards, including an app with another name.
10. The words about what the connector cannot do, and the sensitive data notice. Kept.
11. Plan and switch states ("Opens soon", "not in your plan"). Kept.
12. "Continue setup" after a cancelled authorization. Lawfecta is never told that a member gave up in the other app, so this state cannot be shown truthfully. Replaced by "Check connection".
13. First task "Find my client intake playbook". Many members have no such document. Replaced by a question that always works.
14. The name. The design writes "Dela" alone in places ("Connect Dela", "Dela documents"). Every new sentence says "Dela AI".

## Who
Every member, attorney and freelancer. The firm key card: owners on Business.

## What
Settings becomes four tabs: General, Subscription, AI Provider, Connected Apps.
- General: Account and security, Appearance, Suggestions and alerts, Messages, Emails, "What Dela AI knows about you", "What Dela AI has learned about you", and "Advanced: webhooks" at the bottom. Cards as today.
- Subscription: as today.
- AI Provider: the provider in use with its "Active" label and the live count of actions left; "Use your own API key" with the setup form; Firm key; This month; Talking to the AI.
- Connected Apps: one card for ChatGPT and one for Claude with status and one button each; one setup panel; the list of connected apps with "Disconnect".
- Home: the card "Save your included Dela AI actions" with "Set up my API key" and "Not now", in place of "Do you already use ChatGPT or Claude?".

## Where
- https://www.lawfecta.co/dela?tab=ai (General), ?tab=subscription, ?tab=provider (new), ?tab=apps (new).
- Home, https://www.lawfecta.co/dela, above "Ask Dela AI" on a computer, under Home's own cards on a phone (as today).
- The approval page ?tab=connect stays where it is; its sentence about disconnecting names the new tab.

## When
Behind a new switch, settings_tabs: off at release, then the Lawfecta Team, then everyone. With it off the page is exactly today's.

## Why
A member should know in one glance which of the two they want, and reach the key box or the connector address in one click.

## How it could go wrong
- A member thinks a ChatGPT or Claude subscription covers the API key: the card says "API billing is separate from your ChatGPT or Claude subscription" before the form opens.
- A member pastes a Claude key under OpenAI: caught as today ("That looks like a Claude key").
- A failed test changes the provider: it does not. The key is saved and made active only after the test passes (as built).
- Lawfecta AI is used without the member choosing it: never. A failing key shows "needs attention" with "Use Lawfecta AI" as a button the member presses, and the count of actions left beside it.
- A member loses the key by switching back: the key stays saved until "Remove key".
- Old links: every link to ?tab=ai still opens General. In-app pointers that mean the key or the connector are changed to the new tabs (list below).
- Provider menus change: the steps live in one list per app in the code, and both are on the pilot checks.
- The key reaches a log, a link or a message: unchanged rules. It is sent once in the request body, sealed, and only its last 4 characters are ever shown.
- A phone: the four tabs scroll sideways in the existing tab row; cards stack.

## Settings and switches it uses
- New switch settings_tabs (one additive migration).
- Existing: byok, mcp_connector, member_webhooks, profiles, member_insights, gig_chat, onboarding_widget.
- No business number changes. Actions left and the reset day are read from the plan as today.
- No change to the API, the key storage or the routing rules.

## What moves, changes and goes
| Today (top to bottom of Settings) | After | Change |
| --- | --- | --- |
| Tabs "Settings · Subscription" | "General · Subscription · AI Provider · Connected Apps" | Revised |
| Account and security | General | Kept |
| Appearance | General | Kept |
| Suggestions and alerts | General | Kept |
| Heading "AI and messages" | Gone | Removed |
| Which AI DELA uses (two round buttons) | AI Provider: provider card with "Active" and the buttons "Use Lawfecta AI" and "Use this key again" | Revised |
| Line "To add your own key, choose Use my own key above" and "Show me the steps to get a key" | Gone: "Set up my API key" opens the form | Removed |
| Get your key (five steps, own card, own provider buttons) | AI Provider: "How do I get a key?" inside the form, three steps for the chosen provider | Revised |
| Your own key | AI Provider: part of "Use your own API key" | Revised |
| Firm key | AI Provider | Moved |
| This month | AI Provider | Moved |
| Talking to the AI | AI Provider | Moved |
| What DELA knows about you | General | Kept |
| What DELA has learned about you | General | Kept |
| Messages | General | Kept |
| Emails | General | Kept |
| Use DELA in ChatGPT and Claude (one long card, both sets of steps open) | Connected Apps: two cards, one setup panel, the connected list | Revised |
| Advanced: webhooks | General, bottom | Kept |
| Home: "Do you already use ChatGPT or Claude?" (four buttons) | Home: "Save your included Dela AI actions" (two buttons) | Revised |

Words removed: "It takes about 5 minutes", "ordinary use costs cents a day", "buy the smallest credit", "Developer mode" as a first instruction.
Words changed everywhere they appear in the app (13 places): "Lawfecta's AI" becomes "Lawfecta AI", including the label under an answer ("Answered with Lawfecta AI").
Button changed: "Save and test" becomes "Test and activate". "Replace" becomes "Replace API key". "Remove" becomes "Remove key".
Connector name in the steps: "Lawfecta DELA" becomes "Lawfecta Dela AI". Apps already connected keep working under their old name.

In-app pointers to change:
- Ask Dela AI, the "Add my own key" button when actions run out: opens AI Provider with the form open.
- The message "Your own AI key did not work ... Open Settings": names "Settings, AI Provider".
- Tool reading note "Check your key on the AI keys page": names "Settings, AI Provider".
- The approval page: "Open Settings, Connected Apps, and click Disconnect".
- Account menu "Settings": opens General.

## Questions, and how Claude answered them (acceleration mode)
1. What does "Not now" on the Home card do? **It closes the card for good** (saved with the existing answer, so no new table). Setup stays in Settings. A reminder can be added once there is a rule for it.
2. Who never sees the Home card? **Members with a working key, members covered by a firm key, members on a plan with unlimited actions, and everyone while byok is off.**
3. Does "Set up my API key" on Home record anything? **No.** It opens AI Provider with the form open. The card stays until a key is active or "Not now".
4. "Lawfecta AI" or "Lawfecta's AI"? **"Lawfecta AI"**, one name in the whole app.
5. "Dela AI" or "DELA" on these tabs? **"Dela AI"** in every sentence on the four tabs, the Home card and the two help articles. The rest of the app still says "DELA"; a whole-app rename is its own step.
6. Is the connector address hidden until copying fails? **No, it stays visible** next to "Copy connector address", as today. A member can then select it by hand in any browser.
7. How does a card know it is connected? **From the list Lawfecta already keeps**, by the app's name. An app with another name appears in the list under the cards.
8. Which first task? **"What can you see in my Dela AI workspace?"** It reads only and works for every member on both sides.
9. Where do "What Dela AI knows about you" and "has learned about you" go? **General.** They are about the member, and AI Provider stays about who runs the AI.
10. Which links for the key steps? **The ones in Stacey's file** (OpenAI billing and API keys; Claude API billing help and Claude Console keys). They could not be opened from the build machine, so they are on the pilot checks.
11. The sentence about how the key is stored? **Kept as today** ("tested, stored encrypted, only the last 4 characters shown, the Lawfecta Team cannot see it"): it matches the code.
12. The old layout (members without the new menu)? **Untouched.** Tabs exist in the new layout only.

## Build order (after Stacey has seen the mock-up)
1. Switch and tabs: migration for settings_tabs; the tab row; ?tab=provider and ?tab=apps; cards moved, no words changed. Tests: old links, each tab, switch off equals today.
2. AI Provider: provider card, setup form, the six states in the mock-up, pointers. Tests for each state, a failed test leaving everything as it was, the key never in a link or message.
3. Connected Apps: two cards, panel, list, both sides. Tests with the stand-in connector.
4. Home card. Tests: the four groups who never see it, "Not now", the button opening the form.
5. Help articles "Use your own AI key", "Use Dela AI from ChatGPT or Claude", "Your settings and account", their screenshots, the hand-off document and the change log entry.
6. One agent check file for the owner account (attorney and freelancer workspaces), and pilot checks for: a real OpenAI key, a real Claude key, the ChatGPT connector steps, the Claude connector steps, the provider links.

## Success looks like
- A member on Home clicks "Set up my API key" and is looking at the key box.
- A member who wants Dela AI inside ChatGPT opens Connected Apps, clicks "Set up ChatGPT" and sees only ChatGPT's steps.
- Nobody's provider, key, scope or usage changes because the page was rearranged.
