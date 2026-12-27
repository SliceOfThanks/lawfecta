---
slug: own-ai-key
title: Use your own AI key (OpenAI or Claude)
audience: everyone
wave: 2
kind: article
switch: byok
screen: ""
sort: 5
summary: If you already pay for OpenAI or Anthropic, add your API key in Settings. Dela AI then uses your key for its AI helpers, and none of your monthly Dela AI actions are used.
---
## What this guide covers
How to get an API key from OpenAI or Anthropic, add it to Dela AI, and what changes once it is in.

## What it is
Dela AI runs on Lawfecta's key by default. You can add your own **OpenAI** or **Anthropic (Claude)** key instead. It works on every plan. Dela AI keeps the key sealed and shows only its last 4 characters.

## Why you would use it
- Your AI requests stop using your monthly Dela AI actions, so the limit stops mattering.
- You use the AI account you already pay for.

## How to use it
1. Get a key from the provider. For OpenAI, go to platform.openai.com and open **API keys**; the account needs billing set up. For Anthropic, go to console.anthropic.com and open **API Keys**; the account needs credit.
2. In Dela AI, open **Settings** at the bottom of the menu and find the card **Which AI model Dela AI uses**.
![The "Which AI model Dela AI uses" card in Settings](shot:own-ai-key/1.png)
3. Pick the **Provider**, paste the key and save. Dela AI checks it with the provider.
4. If you are not sure how to get a key, click **Show me the steps to get a key** on the same card.

## The goal
The card shows your provider and the last 4 characters of your key, and your AI requests no longer count against your Dela AI actions.

## Use it to full capacity
- On Business, the owner can add one key for the whole firm or agency.
- Home asks once whether you already use ChatGPT or Claude. Answer yes to see the steps right there.

## Rules and common mistakes
- A ChatGPT Plus or Claude Pro subscription is not an API key. You need an API key from the developer pages above.
- Dela AI never falls back to Lawfecta's key on its own. If your key fails, it asks you first, with "Use Lawfecta credits this time".

## If something goes wrong
- **The key is refused:** check billing or credit on your provider account, then paste the key again.
- **You want to stop using it:** remove the key on the same card. Dela AI goes back to Lawfecta's AI and your Dela AI actions.

## Related
- [Dela AI actions and your usage](help:dela-actions-and-usage)
- [Ask Dela AI, start to finish](help:ask-dela)
