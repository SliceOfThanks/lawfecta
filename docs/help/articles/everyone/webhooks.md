---
slug: webhooks
title: Webhooks (advanced)
audience: everyone
wave: 2
kind: article
switch: member_webhooks
screen: ""
sort: 22
summary: Webhooks send a signed notice to your own system when something happens in Dela AI, so you can connect Dela AI to the tools you already use.
revised: 93
---
## What this guide covers
What a webhook is, how to add one, and how Dela AI delivers it.

## What it is
A **webhook** is an https address in your own system (or a tool like Zapier) that Dela AI calls when something happens, for example a new proposal or an accepted milestone. Each call is signed with a DELA-Signature header so you can check it came from Dela AI.

## Why you would use it
Connect Dela AI to your practice management, accounting or task tools without copying things by hand.

## How to use it
1. Open **Settings**, stay on the **General** tab and scroll to **Advanced: webhooks** at the bottom.
![Advanced: webhooks](shot:webhooks/1.png)
2. Add your https address and choose the events.
3. Check the DELA-Signature header in your system.

## The goal
Your other tools update themselves when things change in Dela AI.

## Use it to full capacity
- Higher plans allow more webhook addresses.

## Rules and common mistakes
- Only https addresses are accepted.
- A failed call is tried again for about 21 hours. An address pauses after 20 failures in a row.

## If something goes wrong
- **An address paused:** fix your system, then turn the address back on in the same card.

## Related
- [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)
