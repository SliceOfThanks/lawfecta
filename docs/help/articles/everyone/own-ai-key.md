---
slug: own-ai-key
title: Use your own AI key (OpenAI or Claude)
audience: everyone
wave: 2
kind: article
switch: byok
screen: ""
sort: 5
summary: If you already pay for OpenAI or Anthropic, add your API key in Settings. DELA then uses your key for its AI helpers, and none of your monthly DELA actions are used.
---
## What this guide covers
How to get an API key from OpenAI or Anthropic, add it to DELA, and what changes once it is in.

## What it is
DELA's AI runs on Lawfecta's key by default. You can add your own **OpenAI** or **Anthropic (Claude)** key instead. It works on every plan. DELA keeps the key sealed and shows only its last 4 characters.

## Why you would use it
- Your AI requests stop using your monthly DELA actions, so the limit stops mattering.
- You use the AI account you already pay for.

## How to use it
1. Get a key from the provider. For OpenAI, go to platform.openai.com and open **API keys**; the account needs billing set up. For Anthropic, go to console.anthropic.com and open **API Keys**; the account needs credit.
2. In DELA, open **Settings** at the bottom of the menu and find the card **Which AI DELA uses**.
![The "Which AI DELA uses" card in Settings](shot:own-ai-key/1.png)
3. Pick the **Provider**, paste the key and save. DELA checks it with the provider.
4. If you are not sure how to get a key, click **Show me the steps to get a key** on the same card.

## The goal
The card shows your provider and the last 4 characters of your key, and your AI requests no longer count against your DELA actions.

## Use it to full capacity
- On Business, the owner can add one key for the whole firm or agency.
- Home asks once whether you already use ChatGPT or Claude. Answer yes to see the steps right there.

## Rules and common mistakes
- A ChatGPT Plus or Claude Pro subscription is not an API key. You need an API key from the developer pages above.
- DELA never falls back to Lawfecta's key on its own. If your key fails, it asks you first, with "Use Lawfecta credits this time".

## If something goes wrong
- **The key is refused:** check billing or credit on your provider account, then paste the key again.
- **You want to stop using it:** remove the key on the same card. DELA goes back to Lawfecta's AI and your DELA actions.

## Related
- [DELA actions and your usage](help:dela-actions-and-usage)
- [Ask DELA, start to finish](help:ask-dela)
