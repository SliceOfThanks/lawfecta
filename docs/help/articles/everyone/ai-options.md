---
slug: ai-options
title: AI options: what Dela AI runs on
audience: everyone
wave: 81
kind: article
switch: settings_tabs
screen: aioptions
sort: 4
summary: The AI options tab in Settings shows that Dela AI is ready, how many actions you have left, and two optional extras. One puts Dela AI inside ChatGPT or Claude. The other runs Dela AI on your own API key.
---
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
