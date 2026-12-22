---
slug: own-api-key
title: Use your own API key (OpenAI or Claude)
audience: everyone
wave: 86
kind: article
switch: settings_tabs
screen: ""
sort: 5
summary: If you have an API key from OpenAI or Anthropic, Dela AI can run on it, so your included Dela AI actions are saved. Set it up in Settings, AI options, in three short screens.
---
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
