# Help article template

Every Dela AI help article uses these sections, in this order. The first six are required; a check in GitHub Tests refuses an article that misses one.

```
---
slug: post-a-gig                 (short, lowercase, hyphens)
title: Post a gig
audience: attorney               (everyone, attorney, freelancer, agency_owner, agency_member)
plans: all                       (all, or a list such as plus, pro, business)
switch: null                     (the feature switch key, for example agency_bench; null if always on)
screen: projects                 (the Dela AI page this article belongs to; its "Learn more" link opens here)
last_checked: 2026-11-29 release 1b52cbc
---

## What this guide covers
One or two sentences: what the reader will be able to do after reading.

## What it is
The feature in plain words. Name it exactly as the screen does.

## Why you would use it
The benefit to this reader (time saved, money, trust, fewer mistakes). One short paragraph or three bullets.

## How to use it
Numbered steps. Each step names the page, the card or heading, how far down, and the exact button in quotes.
Each step has one annotated screenshot: ![Step 1: the "Post a New Gig" button](help:post-a-gig/1.png)

## The goal
What "done" looks like, and how the reader can tell it worked.

## Use it to full capacity
Advanced tips, what each plan adds, related automations (webhooks, the ChatGPT and Claude connector), and habits that get the most from it.

## Rules and common mistakes
Limits, minimums, the sensitive data rule, the off-platform rule, anything that is refused and why.

## If something goes wrong
The messages the reader might see, what each means, and what to do.

## Related
Links to two to five other articles.
```

Writing rules: plain and direct, short sentences, no em dashes, no "it's not X, it's Y". Every number (price, fee, limit, day count) is read from settings when the article is shown, written as a placeholder such as {fee.client_bps}, never typed in by hand.
