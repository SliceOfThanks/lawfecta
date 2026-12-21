# Release hand-off: AI options (Settings in three tabs, own API key, MCP connector), version step 143

Written 2026-12-21, before the release, from the plan (docs/briefs/step-143-ai-options.md) and mock-up 2
(docs/mockups/step-143-ai-options-mockup.html). This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Categories and sections are named exactly as the help articles in this project name them.
Lines that start with "TO FILL AT RELEASE:" hold facts known only when the version is released.
TO FILL AT RELEASE: check every button and heading named in sections 3 and 7 against the released screens (the list of quoted names is in section 9), then change the second sentence above to "Every name, number and step below was checked against the released feature."

## 1. What was released
- Feature: AI options. Settings has three tabs (General, Subscription, AI options). The AI options tab says what Dela AI runs on and holds two optional extras, each set up in three short screens: the member's own API key from OpenAI or Anthropic, and the Dela AI MCP connector for ChatGPT or Claude.
- Version: step 143. TO FILL AT RELEASE: the release commit and the release record number.
- Where: Lawfecta (www.lawfecta.co). TO FILL AT RELEASE: the date.
- For: attorneys and freelancers
- Switch: settings_tabs. Off at release, then on for the Lawfecta Team, then on for everyone. TO FILL AT RELEASE: its state today and since when ("Off", "Lawfecta Team" or "Everyone").
- In short: with the switch on, a member opens Settings and sees three tabs. "AI options" first says "Dela AI is ready to use" and how many Dela AI actions are left, so a member who wants nothing more can stop there. Below it are two optional boxes: "Use Dela AI inside ChatGPT or Claude (MCP)" and "Run Dela AI on your own OpenAI or Claude account". Each opens a setup of three screens with one question per screen. With the switch off, Settings is exactly as before.
- Page: https://www.lawfecta.co/dela?tab=aioptions (Settings, the tab "AI options"). The General tab is https://www.lawfecta.co/dela?tab=ai and the Subscription tab is https://www.lawfecta.co/dela?tab=subscription

How the help articles follow the switch:
- Dela AI's Help Center can show an article only when a switch is on. It cannot hide an article when a switch is on.
- So this release adds four new articles tied to settings_tabs and leaves the three earlier articles as they are. A member with the earlier Settings page sees only the earlier articles. A member with the new Settings page sees the new articles, and the earlier three as well until they are taken down.
- The outside knowledge base has no switches. Do sections 3 and 7 there only once settings_tabs is on for everyone, and do section 5 at the same time. Until then, change nothing in the outside knowledge base.
- TO FILL AT RELEASE: if settings_tabs is not yet on for everyone, write here "Hold this whole document until settings_tabs is on for everyone."

## 2. Summary of changes
- Articles to create: 4
- Articles to revise: 0 at this release. 8 articles get small changes once settings_tabs is on for everyone (section 4)
- Articles to remove: 0 at this release. 3 once settings_tabs is on for everyone (section 5)
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 8 to add at this release. 3 to remove once settings_tabs is on for everyone (section 7)

## 3. Articles to create

### AI options: what Dela AI runs on
- Category: Platform Overview
- Section: Dela AI
- Place in the order: right after "Dela AI actions and your usage" and before "Use your own API key (OpenAI or Claude)"
- For: attorneys and freelancers
- File in this project: docs/help/articles/everyone/ai-options.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/help/articles/everyone/ai-options.md)
- Summary line: The AI options tab in Settings shows that Dela AI is ready, how many actions you have left, and two optional extras. One puts Dela AI inside ChatGPT or Claude. The other runs Dela AI on your own API key.
- Shown in Dela AI when: the switch settings_tabs is on for the member (the article's switch)
- Links: the lines under "Related" and the links in the text point to Dela AI guides. Point them to the same articles in the outside knowledge base.
- Numbers: none. The article holds no number from settings.

## What this guide covers
What the **AI options** tab in Settings shows, what the two optional extras are, and how to tell which one is for you.

## What it is
This guide is for the Settings page with three tabs: **General**, **Subscription** and **AI options**.

**AI options** has three boxes, from top to bottom:
- **The status box.** It says "Dela AI is ready to use", how many Dela AI actions you have left this month and when they reset. It also says "You don't need to set anything up".
- **Use Dela AI inside ChatGPT or Claude (MCP).** You keep chatting in the ChatGPT or Claude app, and it can read your Dela AI work and save drafts for you. This is the Dela AI MCP connector.
- **Run Dela AI on your own OpenAI or Claude account.** You keep working in Lawfecta as usual. OpenAI or Anthropic bills you for what you use, and your included Dela AI actions are saved.

Under the status box is the heading "Two optional extras". Both extras show **Off** or **On** at the right of their heading. You can skip both.

## Why you would use it
- You see in one place that Dela AI works and how many actions are left.
- You can tell the two extras apart, because each one has the same three lines: "Good for", "You need" and "Cost".
- Each extra is set up one question at a time, and you can leave a setup at any point without changing anything.

## How to use it
1. Open **Settings** at the bottom of the menu, then click the **AI options** tab at the top of the page. The link is https://www.lawfecta.co/dela?tab=aioptions
![The AI options tab with its three boxes](shot:ai-options/1.png)
2. Read the first box. If it says "Dela AI is ready to use", there is nothing to set up. You can stop here.
3. To use Dela AI from the ChatGPT or Claude app, go to the second box, "Use Dela AI inside ChatGPT or Claude (MCP)", and click **Connect ChatGPT or Claude**. The steps are in [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector).
4. To run Dela AI on your own OpenAI or Claude account, go to the third box, "Run Dela AI on your own OpenAI or Claude account", and click **Set up my API key**. The steps are in [Use your own API key (OpenAI or Claude)](help:own-api-key).

## The goal
You know what Dela AI is running on, how many actions you have left, and whether either extra is worth setting up for you.

## Use it to full capacity
Which extra is for you:
- **You work in the ChatGPT or Claude app most of the day:** the second box. You need a ChatGPT or Claude plan that allows custom MCP connectors. Lawfecta charges nothing extra for it.
- **You use Dela AI a lot and want to save your included actions:** the third box. You need an API key. A ChatGPT or Claude subscription does not include one. OpenAI or Anthropic bills you by use.
- **Neither sounds like you:** leave both off. Dela AI already works with your plan.

You can have both on at the same time. They do different jobs.

When your own key is on, the first box says "Dela AI is running on your OpenAI account" (or your Claude account) and shows the included actions you are saving.

If your firm owner set up a key for the firm and it is on for you, the first box has the heading "Dela AI is running on your firm's OpenAI account" and says "Your firm owner set this up." If the third box says your firm has a key that "is not in use for you", click **Turn on** in that box to use the firm's key. Dela AI never turns it on for you.

Need more actions? The first box has the link "Need more actions? See plans."

## Rules and common mistakes
- A ChatGPT or Claude subscription is different from an API key. The second box works with your ChatGPT or Claude app. The third box needs an API key from OpenAI or Anthropic.
- Turning an extra off is safe. **Turn off** keeps your key saved until you click **Remove key**. The button that names your app, for example **Disconnect Claude**, stops that app at once.
- Dela AI never moves from your own key to your included actions by itself. It changes only when you click a button.
- The sensitive data rule applies here too (see [What never goes in Dela AI](help:sensitive-data)).

## If something goes wrong
- **The first box is red and says "Dela AI needs your attention":** your own key stopped working. The box says what happened and has the buttons **Use my included actions** and **Replace key**. When the cause is billing, it also has a button that opens the billing page (**Open OpenAI billing** or **Open Claude billing help**). AI requests will not run until you fix the key or click **Use my included actions**. The **General** tab shows a red note with the link "Open AI options to fix it" for as long as this lasts.
- **An extra says "Opens soon.":** it is not available for your account yet. Dela AI still works with your plan.
- **You do not see the AI options tab:** your Settings page still has the earlier layout. Follow [Your settings and account](help:settings-and-account) instead.

## Related
- [Use your own API key (OpenAI or Claude)](help:own-api-key)
- [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)
- [Dela AI actions and your usage](help:dela-actions-and-usage)
- [Your settings: General, Subscription and AI options](help:settings-three-tabs)

### Use your own API key (OpenAI or Claude)
- Category: Platform Overview
- Section: Dela AI
- Place in the order: right after "AI options: what Dela AI runs on", in the place "Use your own AI key (OpenAI or Claude)" has today
- For: attorneys and freelancers
- File in this project: docs/help/articles/everyone/own-api-key.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/help/articles/everyone/own-api-key.md)
- Summary line: If you have an API key from OpenAI or Anthropic, Dela AI can run on it, so your included Dela AI actions are saved. Set it up in Settings, AI options, in three short screens.
- Shown in Dela AI when: the switch settings_tabs is on for the member (the article's switch)
- Links: the lines under "Related" and the links in the text point to Dela AI guides. Point them to the same articles in the outside knowledge base.
- Numbers: none. The article holds no number from settings.

## What this guide covers
What an API key is, how to add yours in three short screens, how to turn it off or remove it, and what to do when a key stops working.

## What it is
This guide is for the Settings page with three tabs: **General**, **Subscription** and **AI options**.

An API key is a long password from OpenAI or Anthropic. It lets Dela AI use your account with them, and they bill you for what you use.

An API key is separate from a ChatGPT or Claude subscription. A subscription does not include one.

You add the key in the box **Run Dela AI on your own OpenAI or Claude account**, the third box on the **AI options** tab. Dela AI stores the key encrypted and only ever shows its last 4 characters.

No key? You do not need one. Dela AI already works with your plan.

## Why you would use it
- Your AI tasks run on your own OpenAI or Claude account, so your included Dela AI actions are saved.
- You use an account you already pay for.
- On a Business plan, the owner can let everyone in the firm use one key.

## How to use it
1. Open **Settings** at the bottom of the menu, then the **AI options** tab. The link is https://www.lawfecta.co/dela?tab=aioptions
2. Go to the third box, "Run Dela AI on your own OpenAI or Claude account", and click **Set up my API key**.
3. Screen 1 of 3, **Which company is your API key with?** Click **OpenAI** (the company that makes ChatGPT) or **Anthropic** (the company that makes Claude). Landed here by mistake? The box "Don't have one and not sure you want one?" has the link "Go back".
![Screen 1: "Which company is your API key with?"](shot:own-api-key/1.png)
4. Screen 2 of 3, "Get your key from OpenAI" (or "Get your key from Anthropic"). There are two things to do, each with one button that opens the company's page in a new tab:
   - "Add a way to pay." The company bills you for what you use. The button is **Open OpenAI billing** (or **Open Claude billing help**).
   - "Create a key and copy it." The company shows the key only once. The button is **Open OpenAI API keys** (or **Open Claude API keys**).
5. When you have the key, click **I have my key**. If you already had a key, click it straight away.
6. Screen 3 of 3, "Paste your OpenAI key" (or "Paste your Anthropic key"). Paste the key into the box "Your API key".
![Screen 3: the "Your API key" box and "Test and turn on"](shot:own-api-key/2.png)
7. Click **Test and turn on**. Dela AI tests the key first. Nothing changes unless the test passes.
8. The page says "Your key works". Click **Done**. The third box on **AI options** now shows **On** and the last 4 characters of your key.

To turn it off and keep the key: click **Turn off** in the same box. The box then shows "Off, key saved" and says the key is saved but not in use, and Dela AI uses the actions included in your plan. Click **Turn back on** to use the key again.

To test, replace or remove the key: click **Manage key** in the same box. It shows how many AI tasks ran on your key this month, and the buttons **Test key**, **Replace key** and **Remove key**. **Remove key** asks you to confirm in a small pop-up first.
![The "Manage key" part of the box, opened](shot:own-api-key/3.png)

## The goal
The first box on **AI options** says "Dela AI is running on your OpenAI account" (or your Claude account), and the third box shows **On** with the last 4 characters of your key.

## Use it to full capacity
- **More options** on screen 3 holds "Use this key for" and, for the owner of a Business plan, "Who can use this key". Most members can leave them as they are.
- **Use this key for:** "All AI tasks (recommended)" or "Chat and documents only". With "Chat and documents only", other AI tasks use the actions included in your plan.
- **Who can use this key:** shown to the owner of a Business plan only. Choose "Only me" or "Everyone in my firm". When the owner saves it, Dela AI runs on the firm key for the owner, and the page says "Your firm key works and is saved." Each other member of that firm sees in the third box that the firm has a key and that it "is not in use for you", and clicks **Turn on** to use it. A member who would rather use a key of their own clicks **Use my own key instead** in the same box. The first box then has the heading "Dela AI is running on your firm's OpenAI account" and says "Your firm owner set this up."
- Home may show the card "Have an OpenAI or Claude API key?". **Show me how** opens the same setup at screen 1. **Not now** closes the card for good.
- The cost of what you use is on your billing page with OpenAI or Anthropic. Dela AI shows the number of AI tasks that ran on your key under **Manage key**.

## Rules and common mistakes
- A ChatGPT or Claude subscription does not include an API key. The key comes from the pages that the buttons on screen 2 open.
- Paste the key into the "Your API key" box only. Never send your key to anyone by email or chat, the Lawfecta Team included.
- With a Claude key, Talk (speaking in place of typing) still uses your included actions. Claude keys cannot turn speech into text.
- Dela AI never moves to your included actions by itself. If your key stops working, AI requests wait until you click **Use my included actions**, fix the key or replace it.
- **Turn off** keeps the key saved. Only **Remove key** deletes it from Dela AI.
- A key is a login, so it is sensitive data. It goes in this one box and nowhere else in Dela AI (see [What never goes in Dela AI](help:sensitive-data)).

## If something goes wrong
- **"Paste your key first.":** the "Your API key" box is empty. Paste your key, then click **Test and turn on** again.
- **"OpenAI did not accept this key."** (or Anthropic): check that you copied the whole key and that it is from the company you chose on screen 1, then try again. Nothing was changed.
- **"That looks like a Claude key."** (or "That looks like an OpenAI key."): you chose one company and pasted the other company's key. Click **Switch to Anthropic** (or **Switch to OpenAI**) under the message, then click **Test and turn on** again.
- **The test says there is a billing problem:** open your billing page with the button shown, add a way to pay or credit, then click **Test and turn on** again.
- **The first box on AI options turns red and says "Dela AI needs your attention":** your key stopped working, most often because the account is out of credit or has no billing set up. Open your billing page and fix it (the box has a button for that when the cause is billing), or click **Use my included actions** to go on with the actions in your plan, or click **Replace key** to paste a new key.
- **A message in Ask Dela AI says your own key did not work:** open **Settings**, then **AI options**, and follow the red box.
- **You want to stop for good:** click **Manage key**, then **Remove key**. Dela AI goes back to the actions included in your plan.

## Related
- [AI options: what Dela AI runs on](help:ai-options)
- [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)
- [Dela AI actions and your usage](help:dela-actions-and-usage)
- [Ask Dela AI, start to finish](help:ask-dela)

### Use Dela AI from ChatGPT or Claude (MCP connector)
- Category: Platform Overview
- Section: Dela AI
- Place in the order: right after "Use your own API key (OpenAI or Claude)" and before "Webhooks (advanced)", in the place "Use Dela AI from ChatGPT or Claude" has today
- For: attorneys and freelancers
- File in this project: docs/help/articles/everyone/dela-ai-mcp-connector.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/help/articles/everyone/dela-ai-mcp-connector.md)
- Summary line: Add the Dela AI MCP connector to ChatGPT or Claude in three short screens. The app can then read your Dela AI work and save drafts when you ask. Money, hiring and signing stay on the Dela AI website.
- Shown in Dela AI when: the switch settings_tabs is on for the member (the article's switch)
- Links: the lines under "Related" and the links in the text point to Dela AI guides. Point them to the same articles in the outside knowledge base.
- Numbers: none. The article holds no number from settings.

## What this guide covers
What MCP is, how to connect ChatGPT or Claude in three short screens, what a connected app can and cannot do, and how to disconnect.

## What it is
This guide is for the Settings page with three tabs: **General**, **Subscription** and **AI options**.

MCP is the standard way apps such as ChatGPT and Claude connect to other tools. Dela AI has an MCP connector, and the steps below add it to your app.

Once it is added, you chat in ChatGPT or Claude as usual and ask it about your Dela AI work. It signs in to your Dela AI workspace only after you approve it on Lawfecta's own page.

You set it up in the box **Use Dela AI inside ChatGPT or Claude (MCP)**, the second box on the **AI options** tab. This is separate from an API key: you do not need one for this.

## Why you would use it
- You work from the AI app you already use every day, with your Dela AI work in reach.
- Lawfecta charges nothing extra for it.
- You stay in control: the app saves drafts, and you check and send them on the Dela AI website.

## How to use it
1. Open **Settings** at the bottom of the menu, then the **AI options** tab. The link is https://www.lawfecta.co/dela?tab=aioptions
2. Go to the second box, "Use Dela AI inside ChatGPT or Claude (MCP)", and click **Connect ChatGPT or Claude**.
3. Screen 1 of 3, **Which app do you use?** Click **ChatGPT** or **Claude**. The boxes under the two buttons say what connecting does and answer "What is MCP?".
![Screen 1: "Which app do you use?"](shot:dela-ai-mcp-connector/1.png)
4. Screen 2 of 3, "Copy your Dela AI MCP address". Click **Copy MCP address**. The page says "MCP address copied". Then click **Next**.
![Screen 2: the MCP address and "Copy MCP address"](shot:dela-ai-mcp-connector/2.png)
5. Screen 3 of 3, "Add the Dela AI MCP connector in ChatGPT" (or "in Claude"). It lists four steps for the app you chose:
   - Open the app with the button on the page. It opens in a new tab.
   - Open the menu the page names, in bold, and choose to add a custom MCP connector.
   - Type the name **Lawfecta Dela AI** and paste your MCP address.
   - The app sends you to Lawfecta. Click **Approve**, then come back to this page.
![Screen 3: the four steps for the app you chose](shot:dela-ai-mcp-connector/3.png)
6. Click **I approved it**. Dela AI checks for the approval. If it is not there yet, the page says "Lawfecta has not received the approval yet." and the button becomes **Check again**.
7. The page says "ChatGPT is connected" (or "Claude is connected"). Click **Done**. The second box on **AI options** now shows **On** and names the app.
8. Try it. In ChatGPT or Claude, choose Lawfecta Dela AI and ask: "What can you see in my Dela AI workspace?"

To disconnect: on the **AI options** tab, in the second box, click the button that says "Disconnect" and the app's name (it reads "Disconnect ChatGPT" or "Disconnect Claude"), and confirm in the small pop-up. It stops at once.

To add a second app: click **Connect another app** in the same box.

## The goal
The second box on **AI options** shows **On** with the app's name, and ChatGPT or Claude can answer "What can you see in my Dela AI workspace?".

## Use it to full capacity
What a connected app can do in an Attorney workspace:
- See your name, workspace, plan and Dela AI actions left.
- Read your profile and where your verification stands.
- List and read the documents in your library.
- Save new document drafts and suggest changes. You accept changes on the Dela AI website.
- Have Dela AI draft a document, using your Dela AI actions or your own key.
- Export a document as text, a web page or a checklist.

What a connected app can do in a Freelancer workspace:
- See your name, workspace, plan and Dela AI actions left.
- Read your profile and what is missing to be match-ready.

The connector also reaches your gig work. Attorneys: it can list your gigs, draft a gig from a playbook and show the proposals for a gig. Freelancers: it can list your matches, invitations and proposals, and save a proposal draft. On both sides it can read your gig message threads, meetings, engagements, reviews and bench, and save a reply draft. A draft is never sent from there: you check and send it on the Dela AI website.

The page where you click **Approve** lists exactly what that app can access and change for your workspace. Read it before you approve.

If you have an Attorney workspace and a Freelancer workspace, the connection uses the one you are in when you approve. Switch workspaces first to connect the other one.

## Rules and common mistakes
- A connected app cannot pay, hire, sign, send messages, delete anything or see your passwords or AI keys. Money, hiring and signing stay on the Dela AI website.
- Never type sensitive data in ChatGPT or Claude for Dela AI either: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Keep it in your own storage (see [What never goes in Dela AI](help:sensitive-data)).
- What the app reads from Dela AI is processed by OpenAI (ChatGPT) or Anthropic (Claude) under your own account with them, and their terms apply to it.
- Disconnecting stops new reading right away. It cannot recall what the app already read.
- You need a ChatGPT or Claude plan that allows custom MCP connectors.

## If something goes wrong
- **You cannot find the menu on screen 3:** your ChatGPT or Claude plan may not allow custom MCP connectors, or your workspace admin may need to turn it on. The box "Can't find the menu in step 2?" on that screen links to the app's own guide.
- **You clicked "I approved it" and the page says "Lawfecta has not received the approval yet.":** go back to ChatGPT or Claude, finish adding the connector and click **Approve** on Lawfecta's page, then click **Check again**.
- **The approval page says the request ran out or was already answered:** start again from ChatGPT or Claude.
- **The approval page says the connector is not open for your account or not in your plan:** it is not available to you yet. Dela AI on the website still works.
- **You want to stop it:** open **Settings**, then **AI options**, and in the second box click the button that names the app, for example **Disconnect Claude**.

## Related
- [AI options: what Dela AI runs on](help:ai-options)
- [Use your own API key (OpenAI or Claude)](help:own-api-key)
- [What never goes in Dela AI](help:sensitive-data)
- [Ask Dela AI, start to finish](help:ask-dela)

### Your settings: General, Subscription and AI options
- Category: Platform Overview
- Section: Getting started with Dela AI
- Place in the order: after "Meetings and calls" and before "Community", in the place "Your settings and account" has today
- For: attorneys and freelancers
- File in this project: docs/help/articles/everyone/settings-three-tabs.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/help/articles/everyone/settings-three-tabs.md)
- Summary line: Settings has three tabs. General holds your account, the look of Dela AI, alerts, messages, emails and what Dela AI knows about you. Subscription holds your plan and usage. AI options holds what Dela AI runs on.
- Shown in Dela AI when: the switch settings_tabs is on for the member (the article's switch)
- Links: the lines under "Related" and the links in the text point to Dela AI guides. Point them to the same articles in the outside knowledge base.
- Numbers: none. The article holds no number from settings.

## What this guide covers
What each of the three tabs in Settings holds, and how to change your password or email.

## What it is
**Settings** is at the bottom of the menu. With the new layout it has three tabs at the top of the page:
- **General:** your account and every choice about how Dela AI looks and works for you.
- **Subscription:** your plan, your usage and limits, and the plans to compare.
- **AI options:** what Dela AI is running on, how many actions you have left, and two optional extras.

## Why you would use it
Set Dela AI up once the way you like it, keep your account safe, and find each setting under the tab its name suggests.

## How to use it
1. Open **Settings** at the bottom of the menu. It opens on the **General** tab. The link is https://www.lawfecta.co/dela?tab=ai
![Settings with its three tabs, on General](shot:settings-three-tabs/1.png)
2. On **General**, the cards run from top to bottom in this order: **Account and security**, **Appearance**, **Suggestions and alerts**, **Emails**, **What Dela AI knows about you**, **What Dela AI has learned about you**, **Messages**, and **Advanced: webhooks** at the bottom. A card shows only when its feature is on for you.
3. **Account and security** shows the email you sign in with.
4. To change your password: sign out, click "Forgot Password? Click to Reset Password" on the login page, and follow the emailed link.
5. To change your email, contact the Lawfecta Team through **Help**.
6. Under **Appearance**, choose **Match my device**, **Light** or **Dark**.
7. Click the **Subscription** tab for your plan and usage. The link is https://www.lawfecta.co/dela?tab=subscription
8. Click the **AI options** tab for everything about the AI. The link is https://www.lawfecta.co/dela?tab=aioptions

## The goal
Dela AI looks and works the way you want, only you can get into your account, and you know which tab holds what.

## Use it to full capacity
- **AI options** says first that Dela AI is ready to use. Its two extras are optional (see [AI options: what Dela AI runs on](help:ai-options)).
- Run Dela AI on your own OpenAI or Claude account (see [Use your own API key (OpenAI or Claude)](help:own-api-key)).
- Use Dela AI from the ChatGPT or Claude app (see [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)).
- Review **What Dela AI knows about you** now and then (see [Teach Dela AI how you work](help:teach-dela)).
- How to talk to Dela AI in place of typing is in [Ask Dela AI, start to finish](help:ask-dela).

## Rules and common mistakes
- Dela AI never stores your Lawfecta password.
- The AI cards are on the **AI options** tab now. **General** no longer holds them.
- An older link to Settings still works. It opens the **General** tab.

## If something goes wrong
- **You cannot sign in:** use "Forgot Password? Click to Reset Password" on the login page.
- **A red note at the top of General says your key stopped working:** click "Open AI options to fix it" in that note.
- **You cannot find the AI key or the ChatGPT and Claude connection:** click the **AI options** tab.
- **You do not see three tabs:** your Settings page still has the earlier layout. Follow [Your settings and account](help:settings-and-account) instead.

## Related
- [AI options: what Dela AI runs on](help:ai-options)
- [Notifications and emails](help:notifications-and-emails)
- [Change your plan](help:change-plan)

## 4. Articles to revise
None at this release. No article that exists today was changed in docs/help/articles.

Once settings_tabs is on for everyone and the three articles in section 5 are taken down, these articles need the small changes below, in Dela AI (a later help wave) and in the outside knowledge base. They are listed now so nothing is missed. Until then their links still work, because the earlier articles stay.

| Article (category, section) | File | Where in the article | Old wording | New wording |
| --- | --- | --- | --- | --- |
| Ask Dela AI, start to finish (Platform Overview, Dela AI) | docs/help/articles/everyone/ask-dela.md | Related | [Use your own AI key](help:own-ai-key) | [Use your own API key (OpenAI or Claude)](help:own-api-key) |
| Dela AI actions and your usage (Platform Overview, Dela AI) | docs/help/articles/everyone/dela-actions-and-usage.md | If something goes wrong, first line | add your own key in Settings, wait for the reset, or upgrade. | add your own API key in Settings, AI options, wait for the reset, or upgrade. |
| Dela AI actions and your usage (Platform Overview, Dela AI) | docs/help/articles/everyone/dela-actions-and-usage.md | Related | [Use your own AI key](help:own-ai-key) | [Use your own API key (OpenAI or Claude)](help:own-api-key) |
| Plans and limits (Platform Overview, Dela AI plans) | docs/help/articles/everyone/plans-and-limits.md | Use it to full capacity | (see [Use your own AI key](help:own-ai-key)) | (see [Use your own API key (OpenAI or Claude)](help:own-api-key)) |
| Notifications and emails (Platform Overview, Getting started with Dela AI) | docs/help/articles/everyone/notifications-and-emails.md | How to use it, step 4 | To choose your emails, open **Settings** and find **Emails**. | To choose your emails, open **Settings**, stay on the **General** tab and find **Emails**. |
| Notifications and emails (Platform Overview, Getting started with Dela AI) | docs/help/articles/everyone/notifications-and-emails.md | Related | [Your settings and account](help:settings-and-account) | [Your settings: General, Subscription and AI options](help:settings-three-tabs) |
| Teach Dela AI how you work (Platform Overview, Dela AI) | docs/help/articles/everyone/teach-dela.md | How to use it, step 1 | Open **Settings** and find the card **What Dela AI knows about you**. | Open **Settings**, stay on the **General** tab and find the card **What Dela AI knows about you**. |
| Teach Dela AI how you work (Platform Overview, Dela AI) | docs/help/articles/everyone/teach-dela.md | Related | [Your settings and account](help:settings-and-account) | [Your settings: General, Subscription and AI options](help:settings-three-tabs) |
| Webhooks (advanced) (Platform Overview, Dela AI) | docs/help/articles/everyone/webhooks.md | How to use it, step 1 | Open **Settings** and find **Advanced: webhooks**. | Open **Settings**, stay on the **General** tab and scroll to **Advanced: webhooks** at the bottom. |
| Webhooks (advanced) (Platform Overview, Dela AI) | docs/help/articles/everyone/webhooks.md | Related | [Use Dela AI from ChatGPT or Claude](help:dela-in-chatgpt-claude) | [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector) |
| What Dela AI is and how it works (Platform Overview, Getting started with Dela AI) | docs/help/articles/everyone/what-is-dela.md | Use it to full capacity | (see [Use Dela AI from ChatGPT or Claude](help:dela-in-chatgpt-claude)) | (see [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)) |
| Dela AI helpers for freelancers (TO FILL AT RELEASE: its category and section, from tools/helpcrunch_export.py) | docs/help/articles/freelancer/dela-helpers-for-freelancers.md | If something goes wrong | add your own AI key in Settings, or wait for the 1st of the month. See [Use your own AI key](help:own-ai-key). | add your own API key in Settings, AI options, or wait for the 1st of the month. See [Use your own API key (OpenAI or Claude)](help:own-api-key). |

TO FILL AT RELEASE: check every row's old wording against docs/help/articles on the day the table is used, in case an article changed in between.

Steps added or removed: None

## 5. Articles to remove
None at this release.

Once settings_tabs is on for everyone, remove these three. In Dela AI they are taken down in the admin area (Help tab, set each to draft) or by a later help wave. Do not remove them while any member still has the earlier Settings page.

| Article title | Category | Section | Why | Replaced by |
| --- | --- | --- | --- | --- |
| Use your own AI key (OpenAI or Claude) | Platform Overview | Dela AI | It describes the card "Which AI model Dela AI uses" on the earlier Settings page, which the AI options tab replaces | Use your own API key (OpenAI or Claude) |
| Use Dela AI from ChatGPT or Claude | Platform Overview | Dela AI | It describes the card "Use Dela AI in ChatGPT and Claude" on the earlier Settings page, which the AI options tab replaces | Use Dela AI from ChatGPT or Claude (MCP connector) |
| Your settings and account | Platform Overview | Getting started with Dela AI | It describes Settings as one page, which the three tabs replace | Your settings: General, Subscription and AI options |

## 6. Articles to move or rename
None

## 7. Annotated screenshots
The eight pictures to add were taken on 2026-12-21 with tools/help_shots.mjs, the way every earlier help picture was taken: on the local test server, as a test member with made-up data, from the code of this version. They are saved under docs/images/help. TO FILL AT RELEASE: take them again with `node tools/help_shots.mjs ai-options own-api-key dela-ai-mcp-connector settings-three-tabs` if a screen changed after 2026-12-21.

| Add, replace or remove | File and GitHub link | Article and step | What the annotation points at | Alt text |
| --- | --- | --- | --- | --- |
| Add | docs/images/help/ai-options/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/ai-options/1.png) | AI options: what Dela AI runs on, step 1 | Attorney workspace, Settings, the "AI options" tab, nothing set up. 1: the tab "AI options". 2: the box "Dela AI is ready to use". 3: the box "Use Dela AI inside ChatGPT or Claude (MCP)". 4: the box "Run Dela AI on your own OpenAI or Claude account" | The AI options tab with its three boxes |
| Add | docs/images/help/own-api-key/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/own-api-key/1.png) | Use your own API key (OpenAI or Claude), step 3 | Key setup, screen 1. 1: the heading "Which company is your API key with?". 2: the button "OpenAI". 3: the button "Anthropic". 4: the box "What is an API key?" | Screen 1: "Which company is your API key with?" |
| Add | docs/images/help/own-api-key/2.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/own-api-key/2.png) | Use your own API key (OpenAI or Claude), step 6 | Key setup, screen 3, OpenAI chosen, the box empty (never a real key). 1: the box "Your API key". 2: "More options". 3: the button "Test and turn on" | Screen 3: the "Your API key" box and "Test and turn on" |
| Add | docs/images/help/own-api-key/3.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/own-api-key/3.png) | Use your own API key (OpenAI or Claude), after step 8 | The AI options tab with a test key on and "Manage key" opened. 1: "On". 2: "Turn off". 3: "Manage key". 4: "Test key". 5: "Replace key". 6: "Remove key" | The "Manage key" part of the box, opened |
| Add | docs/images/help/dela-ai-mcp-connector/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/dela-ai-mcp-connector/1.png) | Use Dela AI from ChatGPT or Claude (MCP connector), step 3 | App setup, screen 1. 1: the heading "Which app do you use?". 2: the button "ChatGPT". 3: the button "Claude". 4: the box "What is MCP?" | Screen 1: "Which app do you use?" |
| Add | docs/images/help/dela-ai-mcp-connector/2.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/dela-ai-mcp-connector/2.png) | Use Dela AI from ChatGPT or Claude (MCP connector), step 4 | App setup, screen 2, the address blurred. 1: the heading "Copy your Dela AI MCP address". 2: the button "Copy MCP address". 3: "Next" | Screen 2: the MCP address and "Copy MCP address" |
| Add | docs/images/help/dela-ai-mcp-connector/3.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/dela-ai-mcp-connector/3.png) | Use Dela AI from ChatGPT or Claude (MCP connector), step 5 | App setup, screen 3, ChatGPT chosen. 1: the heading "Add the Dela AI MCP connector in ChatGPT". 2: the four steps. 3: the box "Can't find the menu in step 2?". 4: the button "I approved it" | Screen 3: the four steps for the app you chose |
| Add | docs/images/help/settings-three-tabs/1.png (https://github.com/SliceOfThanks/lawfecta/blob/claude/great-johnson-9yoyik/docs/images/help/settings-three-tabs/1.png) | Your settings: General, Subscription and AI options, step 1 | Settings on the "General" tab. 1: the tab "General". 2: the tab "Subscription". 3: the tab "AI options". 4: the card "Account and security" | Settings with its three tabs, on General |
| Remove, once settings_tabs is on for everyone | docs/images/help/own-ai-key/1.png | Use your own AI key (OpenAI or Claude), step 2 | Goes with the article in section 5 | The "Which AI model Dela AI uses" card in Settings |
| Remove, once settings_tabs is on for everyone | docs/images/help/dela-in-chatgpt-claude/1.png | Use Dela AI from ChatGPT or Claude, step 1 | Goes with the article in section 5 | The connector card |
| Remove, once settings_tabs is on for everyone | docs/images/help/settings-and-account/1.png | Your settings and account, step 1 | Goes with the article in section 5 | Settings |

How to add them in HelpCrunch: follow exports/helpcrunch/HOW-TO-IMPORT.md.

## 8. Consistency check
- [ ] Sections 3 to 7 match the difference in docs/help/articles and docs/images/help since the last released version.
- [ ] Every button and box name matches the screen.
- [ ] Every number comes from settings and matches config/decisions.json. (These four articles hold no number from settings.)
- [ ] Every category and section name matches this project.
- [ ] Every screenshot shows the released version.
- [ ] TO FILL AT RELEASE: python3 tools/help_seed.py --check passes with wave 81 in SEEDS and the eight pictures listed in tools/help_shots.mjs.
- [ ] TO FILL AT RELEASE: tools/helpcrunch_export.py holds the four new guides in add-later/ (HELD_SWITCHES) while settings_tabs is not on for everyone, and places them in its sections once it is (the note above SECTIONS in that file says where). On 2026-12-21 the tool stops before writing anything, because nine guides from earlier steps have no place in SECTIONS yet: place those first.

## 9. Names quoted from the screens, to check at release
Checked on 2026-12-21 against the screens as built (app/dela-app.js, drawn on the local test server), and the articles in section 3 were corrected to match. TO FILL AT RELEASE: tick each against the released screens again only if a screen changed after that date.

Settings and the AI options tab: "Settings", "General", "Subscription", "AI options", "Dela AI is ready to use", "You don't need to set anything up", "Need more actions? See plans.", "Two optional extras", "Good for", "You need", "Cost", "On", "Off", "Use Dela AI inside ChatGPT or Claude (MCP)", "Connect ChatGPT or Claude", "Disconnect ChatGPT", "Disconnect Claude" (the button is "Disconnect" and the app's name), "Connect another app", "Run Dela AI on your own OpenAI or Claude account", "Set up my API key", "Turn off", "Turn back on", "Turn on" (a firm member, for the firm's key), "Off, key saved", "Needs attention", "Opens soon.", "Manage key", "Test key", "Replace key", "Remove key", "Dela AI is running on your OpenAI account", "Dela AI is running on your firm's OpenAI account" (heading) and "Your firm owner set this up.", "Dela AI needs your attention", "Use my included actions", "Open OpenAI billing", "Open Claude billing help". The page heading is "AI options", under the tab row "General", "Subscription", "AI options".

Key setup: "Which company is your API key with?", "OpenAI", "Anthropic", "What is an API key?", "Don't have one and not sure you want one?", "Go back", "Get your key from OpenAI", "Get your key from Anthropic", "Add a way to pay.", "Create a key and copy it.", "Open OpenAI billing", "Open OpenAI API keys", "Open Claude billing help", "Open Claude API keys" (each ends with "(new tab)" on the screen), "I have my key", "Back", "Paste your OpenAI key", "Paste your Anthropic key", "Your API key", "More options", "Use this key for", "All AI tasks (recommended)", "Chat and documents only", "Who can use this key", "Only me", "Everyone in my firm", "Test and turn on", "Your key works", "Done", "Paste your key first.", "OpenAI did not accept this key.", "Nothing was changed", "That looks like a Claude key.", "That looks like an OpenAI key.", "Switch to Anthropic", "Switch to OpenAI".

App setup: "Which app do you use?", "ChatGPT", "Claude", "What is MCP?", "Copy your Dela AI MCP address", "Copy MCP address", "MCP address copied", "Next", "Add the Dela AI MCP connector in ChatGPT", "Lawfecta Dela AI", "Approve", "Can't find the menu in step 2?", "I approved it", "Lawfecta has not received the approval yet. Finish the steps in ChatGPT, click Approve on the Lawfecta page, then check again.", "Check again", "ChatGPT is connected", "Claude is connected", "What can you see in my Dela AI workspace?".

Home: "Have an OpenAI or Claude API key?", "Show me how", "Not now".

General tab (page heading "Settings"), cards in this order: "Account and security", "Appearance" ("Match my device", "Light", "Dark"), "Suggestions and alerts", "Emails", "What Dela AI knows about you", "What Dela AI has learned about you", "Messages", "Advanced: webhooks". The note when a key needs attention: "Open AI options to fix it". On the login page: "Forgot Password? Click to Reset Password".
