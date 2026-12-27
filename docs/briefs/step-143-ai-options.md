# Feature brief and plan: AI options in plain words (own key and ChatGPT or Claude)

Step: 143   Spec references: step 2a (AI keys), step 2b (connector), step 63 (own key on Home), Stacey's files of 2026-12-21 ("Dela AI settings redesign" and its interactive prototype)
Status: plan and mock-up only. Nothing is built or released. Stacey 2026-12-21: "We need to reevaluate the MCP connection and add their own key because it's a bit jumbled and confusing."
Mock-up: docs/mockups/step-143-ai-options-mockup.html. This is mock-up 2 (the first, with four tabs, is commit c973eee).
Revision 2, Stacey 2026-12-21: "it's still a bit hard to follow. We want to build it in the mindset of somebody who is not technical. They need very simple, informative language and help ... there isn't too much going on. We want it to be very streamlined."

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

Revision 3, Stacey 2026-12-21: "Much better - need to add the words MCP because that's the common acronym for these type of connectors, they understand quickly what it is."

## Why mock-up 1 was still hard to follow
- Two tabs, "AI Provider" and "Connected Apps", whose names do not say what they do. Both are about ChatGPT or Claude, so each needed a link to the other.
- "AI Provider" had six boxes. Most were for the few members who have a key.
- The key form showed five things at once: provider, key, help, "Use this key for", the storage sentence.
- Technical words: provider, active, eligible tasks, API billing, connector address, tokens, workspace permissions.
- The Home card's button "Set up my API key" sent members who have no key into a setup they cannot finish.
- Nothing told the ordinary member "you are fine, there is nothing to do".

## Rules for these screens (a member who is not technical)
1. The first thing said is that nothing needs setting up.
2. One page. Two optional extras, each described the same way: what it does, Good for, You need, Cost.
3. Setup asks one question per screen. Three screens each.
4. A technical word is used only when the other company's own page uses it: "API key" and "MCP". Each is explained once, in two sentences, on the first screen of its setup.
5. "On" and "Off". One main button per screen. Every setup screen has a way back.
6. Details show only when asked for ("Manage key", "More options").
7. A problem says what happened, what it means and what to do, with the button to do it.

## Who
Every member, attorney and freelancer. The choice "Everyone in my firm": owners on Business.

## What
Settings has three tabs: General, Subscription, AI options.
- General: today's page with the AI cards taken out. Account and security, Appearance, Suggestions and alerts, Messages, Emails, "What Dela AI knows about you", "What Dela AI has learned about you", "Advanced: webhooks" at the bottom. Cards as today.
- Subscription: as today.
- AI options, three boxes:
  1. Status. "Dela AI is ready to use", the actions left, the reset day, "You don't need to set anything up", and a link to the plans. With a key on: "Dela AI is running on your OpenAI account". With a key that stopped working: what happened and three buttons ("Open OpenAI billing", "Use my included actions", "Replace key").
  2. "Use Dela AI inside ChatGPT or Claude (MCP)", Off or On, button "Connect ChatGPT or Claude". When on: which app, a first thing to try, "Disconnect", "Connect another app".
  3. "Run Dela AI on your own OpenAI or Claude account", Off or On, button "Set up my API key". When on: the key's last 4 characters, "Turn off", and "Manage key" (the month's count, "Test key", "Replace key", "Remove key"). When off with a key saved: "Turn back on" and "Remove key".
- Key setup, three screens: "Which company is your API key with?" (with "What is an API key?" and a way out); "Get your key from OpenAI" (two things to do, one button each); "Paste your OpenAI key" ("Test and turn on", with "More options" holding "Use this key for" and, for a Business owner, "Who can use this key"). Then "Your key works".
- App setup, three screens: "Which app do you use?" (with "What is MCP?"); "Copy your Dela AI MCP address"; "Add the Dela AI MCP connector in ChatGPT" (four steps, one box for "Can't find the menu?"). Then "ChatGPT is connected" with a first thing to try.
- Home: "Have an OpenAI or Claude API key?" with "Show me how" and "Not now".

## Where
- https://www.lawfecta.co/dela?tab=ai (General), ?tab=subscription, ?tab=aioptions (new), with &open=key and &open=app for the two setups.
- Home, https://www.lawfecta.co/dela, above "Ask Dela AI" on a computer, under Home's own cards on a phone (as today).
- The approval page ?tab=connect stays; its sentence about disconnecting names "Settings, AI options".

## When
Behind a new switch, settings_tabs: off at release, then the Lawfecta Team, then everyone. With it off the page is exactly today's.

## Why
A member who is not technical should learn in one screen that Dela AI already works, see the two extras in the same plain terms, and be walked through either one a question at a time.

## How it could go wrong
- A member with a ChatGPT subscription thinks it is an API key: the Home card, the box on AI options and the first setup screen each say it is not.
- A member with no key starts the setup: the first screen explains what a key is and offers "Go back".
- A member pastes a Claude key after choosing OpenAI: caught as today, in plain words.
- A failed test changes something: it does not. The screen says "Nothing was changed".
- The included actions are used without the member choosing: never. "Use my included actions" is a button the member presses.
- "Turn off" loses the key: the key stays saved until "Remove key".
- A firm owner cannot find the firm key: it is under "More options" on the paste screen, and "Manage key" lists a firm key apart from a personal one.
- Hiding details hides a problem: a key that stops working turns the first box red, on a page the failure message in Ask Dela AI links to.
- ChatGPT or Claude change their menus: the steps live in one list per app, and both are on the pilot checks.
- Old links: ?tab=ai still opens General.
- A phone: three tabs fit; the two choice buttons on a setup screen stack.

## Settings and switches it uses
- New switch settings_tabs (one additive migration).
- Existing: byok, mcp_connector, member_webhooks, profiles, member_insights, gig_chat, onboarding_widget.
- No business number changes. No change to the API, the key storage or the routing rules.

## What moves, changes and goes
| Today | After | Change |
| --- | --- | --- |
| Tabs "Settings · Subscription" | "General · Subscription · AI options" | Changed |
| Account and security, Appearance, Suggestions and alerts, Messages, Emails, the two "about you" cards, Advanced: webhooks | General | Same |
| Which AI DELA uses (two round buttons) | AI options: the status box, and On or Off on the own-account box | Changed |
| Your own key and its form | Three setup screens | Changed |
| Get your key (five steps) | Screen 2 of the setup: two things to do | Changed |
| Firm key card | "Who can use this key" under "More options", Business owner only | Changed |
| This month | Actions left in the status box; tasks on the key under "Manage key" | Changed |
| Talking to the AI | Help Center. The Claude key rule shows after a Claude key is added | Removed from Settings |
| Use DELA in ChatGPT and Claude (one long card) | One box and three setup screens | Changed |
| Home: "Do you already use ChatGPT or Claude?" (four buttons) | Home: "Have an OpenAI or Claude API key?" (two buttons) | Changed |

Words gone from these screens: provider, active, eligible tasks, tokens, "It takes about 5 minutes", "costs cents a day", "buy the smallest credit", Developer mode.
Buttons: "Save and test" becomes "Test and turn on". "Replace" becomes "Replace key". "Remove" becomes "Remove key".
Name typed into ChatGPT or Claude: "Lawfecta DELA" becomes "Lawfecta Dela AI". Apps already connected keep working.

Where "MCP" appears (Stacey 2026-12-21):
- AI options, second box. Heading: "Use Dela AI inside ChatGPT or Claude (MCP)". Sentence ends: "This is the Dela AI MCP connector." Under "You need": "A ChatGPT or Claude plan that allows custom MCP connectors." When on: "Claude is connected through the Dela AI MCP connector."
- App setup, screen 1: a box "What is MCP?" ("MCP is the standard way apps such as ChatGPT and Claude connect to other tools. Dela AI has an MCP connector, and these steps add it to your app.").
- App setup, screen 2: heading "Copy your Dela AI MCP address", button "Copy MCP address", message "MCP address copied".
- App setup, screen 3: heading "Add the Dela AI MCP connector in ChatGPT"; "paste your MCP address"; the help box says "custom MCP connectors".
- App setup, last screen: "The Dela AI MCP connector is now in your ChatGPT."
- The approval page (?tab=connect): heading "Connect the Dela AI MCP connector to ChatGPT or Claude".
- Help Center: the article becomes "Use Dela AI from ChatGPT or Claude (MCP connector)", with "MCP" in its summary so a search for it finds the article.
- The Home card, the first box and the own-key screens never say MCP: they are about the API key.

In-app pointers to change:
- Ask Dela AI, the "Add my own key" button when actions run out: opens the key setup.
- The message "Your own AI key did not work ... Open Settings": names "Settings, AI options".
- Tool reading note "Check your key on the AI keys page": names "Settings, AI options".
- The approval page: "Open Settings, AI options, and click Disconnect".

## Questions, and how Claude answered them (acceleration mode)
1. One AI tab or two? **One, "AI options".** Side by side, the two extras explain each other; apart, each tab needed a link to the other.
2. What does "Not now" on the Home card do? **It closes the card for good** (saved with the existing answer). Setup stays in Settings.
3. Who never sees the Home card? **Members with a working key, members covered by a firm key, members with unlimited actions, and everyone while byok is off.**
4. Is the term "Lawfecta AI" needed on these screens? **No.** They say "the actions included in your plan". The label under an answer in Ask Dela AI is not part of this step.
5. "Dela AI" or "DELA"? **"Dela AI"** on every screen in this step. A whole-app rename is its own step.
6. Where does the firm key go? **Into the key setup**, as a choice only a Business owner sees. A member covered by a firm key sees "Dela AI is running on your firm's OpenAI account. Your firm owner set this up." and no setup button.
7. Where do the usage numbers go? **Actions left: status box. Tasks on the key: "Manage key".** The token count is dropped from the screen; the provider's billing page has the cost.
8. Does "Talking to the AI" stay in Settings? **No.** It is a how-to. The build checks that the Help Center article covers it before the card is taken out.
9. Where does "MCP" go? **Everywhere the connector is named, as "MCP connector" or "MCP address"**, and in brackets in the box heading, so the plain sentence still reads without it. It is explained once, on the first setup screen.
9b. How does the page know an app is connected? **From the list Lawfecta already keeps.** Every connected app is listed with its own "Disconnect", whatever its name.
10. Which first task? **"What can you see in my Dela AI workspace?"**
11. Which links for the key steps? **The ones in Stacey's file.** They could not be opened from the build machine, so they are on the pilot checks.
12. The old layout? **Untouched.**

## Build order (after Stacey has seen mock-up 2)
1. Switch and tabs: migration for settings_tabs; General without the AI cards; the AI options page with its three boxes in every state. Tests: old links, switch off equals today.
2. Key setup, three screens, and "Manage key". Tests for each state, a failed test changing nothing, the key never in a link or message, the firm choice shown to a Business owner only.
3. App setup, three screens, both sides. Tests with the stand-in connector.
4. Home card. Tests: the four groups who never see it, "Not now", "Show me how".
5. Help articles "Use your own AI key", "Use Dela AI from ChatGPT or Claude", "Your settings and account", their screenshots, the hand-off document and the change log entry.
6. One agent check file for the owner account (both workspaces), and pilot checks for: a real OpenAI key, a real Claude key, the ChatGPT steps, the Claude steps, the provider links.

## Success looks like
- A member with no interest in any of this opens AI options, reads "Dela AI is ready to use", and leaves.
- A member can say, after reading the two boxes, which one is for them.
- Neither setup ever shows more than one question, and each can be finished or left without harm.
- Nobody's key, scope, usage or connected apps change because the page was rearranged.
