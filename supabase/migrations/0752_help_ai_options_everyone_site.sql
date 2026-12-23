-- Step 143 opened to everyone: 0750 (help wave 93) left five guides as they were on the site, because their first
-- saved version there is older than the text the seeds name (the site's text was changed in place before). Each was
-- read from the site on 2026-12-23 with a read-only select and had never been changed by the Team (updated_by empty).
-- This gives those five the wave 93 text, only where the guide still holds exactly the text read that day. Written by
-- hand with tools/help_seed.py's own revision(); it changes nothing where 0750 already applied.

-- dela-actions-and-usage: new text from docs/help/articles, only where the article still has the text it was seeded with
update help_articles a set title = 'Dela AI actions and your usage', summary = 'Dela AI actions are your monthly allowance for the AI helpers. Each helper shows its cost before you use it, and a request that fails gives the action back.', body = '## What this guide covers
What a Dela AI action is, what each helper costs, and how to see what you have left.

## What it is
A **Dela AI action** is one use of Dela AI. Your plan includes a number of actions each month. Most helpers cost 1 action; bigger jobs cost more, for example comparing proposals costs {num:ai.credits.compare_proposals} and checking an agreement costs {num:ai.credits.agreement_check}.

## Why you would use it
Knowing the cost lets you spend actions on the work that matters most, and avoid running out mid-month.

## How to use it
1. Look at the **Dela AI actions** box in the left menu, just above **Settings**. It shows the percentage you have used and the count for this month, for example "12 of 50 this month". On a phone, tap **More**: the box is at the top of the menu.
2. Click the box for the full picture. It opens **Settings**, then **Subscription**, then **Usage & Limits**. Attorneys can also open the **Usage** page.
![The Dela AI actions box in the left menu, with Usage & Limits open behind it](shot:dela-actions-and-usage/1.png)
3. Read the number of actions left and the date they reset.
4. Before you use a "✦" helper, check the cost written on its button or next to it.

## The goal
You always know how many actions you have, and you never lose actions to an error.

## Use it to full capacity
- Watch the color of the box in the left menu: it turns yellow when you are close to your limit and red when this month''s actions are used. It updates a moment after each use, with no need to reload the page.
- Attorney and freelancer workspaces each have their own count. The box shows the count of the workspace you are in.
- Add your own OpenAI or Claude key: your requests then use your key and no Dela AI actions.
- On Business, actions are shared by the whole firm or agency.
- A request is reserved before it runs and given back if it fails. Asking the same thing twice is not charged twice.

## Rules and common mistakes
- Typed questions to the Dela AI guide on Home are free.
- Buying extra actions is not offered yet.

## If something goes wrong
- **"You have used this month''s Dela AI actions":** add your own API key in Settings, AI options, wait for the reset, or upgrade.
- **Your own key fails:** Dela AI never switches to Lawfecta''s AI on its own. It asks you first with "Use Lawfecta credits this time".

## Related
- [Use your own API key (OpenAI or Claude)](help:own-api-key)
- [Plans and limits](help:plans-and-limits)
- [Ask Dela AI, start to finish](help:ask-dela)
', version = a.version + 1, last_checked = current_date, updated_at = now()
where a.slug = 'dela-actions-and-usage' and ((a.title = (select v.snapshot->>'title' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.summary = (select v.snapshot->>'summary' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.body = (select v.snapshot->>'body' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1)) or (a.updated_by is null and md5(a.body) = 'a2ce8abf3cf7e59aa9d5c4f007697d18'));
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'dela-actions-and-usage' and a.body = '## What this guide covers
What a Dela AI action is, what each helper costs, and how to see what you have left.

## What it is
A **Dela AI action** is one use of Dela AI. Your plan includes a number of actions each month. Most helpers cost 1 action; bigger jobs cost more, for example comparing proposals costs {num:ai.credits.compare_proposals} and checking an agreement costs {num:ai.credits.agreement_check}.

## Why you would use it
Knowing the cost lets you spend actions on the work that matters most, and avoid running out mid-month.

## How to use it
1. Look at the **Dela AI actions** box in the left menu, just above **Settings**. It shows the percentage you have used and the count for this month, for example "12 of 50 this month". On a phone, tap **More**: the box is at the top of the menu.
2. Click the box for the full picture. It opens **Settings**, then **Subscription**, then **Usage & Limits**. Attorneys can also open the **Usage** page.
![The Dela AI actions box in the left menu, with Usage & Limits open behind it](shot:dela-actions-and-usage/1.png)
3. Read the number of actions left and the date they reset.
4. Before you use a "✦" helper, check the cost written on its button or next to it.

## The goal
You always know how many actions you have, and you never lose actions to an error.

## Use it to full capacity
- Watch the color of the box in the left menu: it turns yellow when you are close to your limit and red when this month''s actions are used. It updates a moment after each use, with no need to reload the page.
- Attorney and freelancer workspaces each have their own count. The box shows the count of the workspace you are in.
- Add your own OpenAI or Claude key: your requests then use your key and no Dela AI actions.
- On Business, actions are shared by the whole firm or agency.
- A request is reserved before it runs and given back if it fails. Asking the same thing twice is not charged twice.

## Rules and common mistakes
- Typed questions to the Dela AI guide on Home are free.
- Buying extra actions is not offered yet.

## If something goes wrong
- **"You have used this month''s Dela AI actions":** add your own API key in Settings, AI options, wait for the reset, or upgrade.
- **Your own key fails:** Dela AI never switches to Lawfecta''s AI on its own. It asks you first with "Use Lawfecta credits this time".

## Related
- [Use your own API key (OpenAI or Claude)](help:own-api-key)
- [Plans and limits](help:plans-and-limits)
- [Ask Dela AI, start to finish](help:ask-dela)
'
and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;

-- plans-and-limits: new text from docs/help/articles, only where the article still has the text it was seeded with
update help_articles a set title = 'Plans and limits', summary = 'Each side has four plans: Free, Plus, Pro and Business. Your plan sets your monthly Dela AI actions, storage, documents, gigs or proposals, and seats. The fee on work is the same on every plan.', body = '## What this guide covers
What each plan changes, where to see your limits, and what happens when you get close to one.

## What it is
Every workspace is on one of four plans: **Free**, **Plus**, **Pro** or **Business**. Attorney and freelancer plans are separate, with their own prices and limits. A year costs ten months.

What a plan changes:
- **Dela AI actions** each month (the AI helpers).
- **Storage** for Files and recordings.
- For attorneys: saved documents and open gigs at one time. Business adds seats for the firm.
- For freelancers: proposals each month, published services and running promotions. Business turns the account into an agency.

What a plan does not change: the fee on paid work. Every plan pays {pct:fee.client_bps} on the client side and {pct:fee.freelancer_bps} on the freelancer side, at least {money:fees.floor_cents_per_party} per side.

## Why you would use it
Knowing your limits lets you plan your month, and shows when an upgrade pays for itself.

## How to use it
1. Open **Settings** at the bottom of the menu, then **Subscription**.
![The Subscription page](shot:plans-and-limits/1.png)
2. **My Subscription** shows your plan and what it allows.
3. **Usage & Limits** shows how much of each limit you have used this month.
4. **Compare Plans** shows all four plans side by side.

## The goal
You know your plan, how close you are to each limit, and what the next plan adds.

## Use it to full capacity
- A yellow banner appears when you reach 80% of a limit, so you can act before you run out.
- Add your own AI key and your AI helpers use none of your Dela AI actions (see [Use your own API key (OpenAI or Claude)](help:own-api-key)).
- Freelancers can start on Free. You need Plus or higher only to sign your first agreement.

## Rules and common mistakes
- Limits reset on the 1st of each month.
- Archived and deleted documents do not count toward the document limit.

## If something goes wrong
- **"Limit reached":** wait for the reset on the 1st, remove something you no longer need, or upgrade (see [Change your plan](help:change-plan)).

## Related
- [Dela AI actions and your usage](help:dela-actions-and-usage)
- [Change your plan](help:change-plan)
- [Fees, minimums and refunds](help:fees-minimums-refunds)
', version = a.version + 1, last_checked = current_date, updated_at = now()
where a.slug = 'plans-and-limits' and ((a.title = (select v.snapshot->>'title' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.summary = (select v.snapshot->>'summary' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.body = (select v.snapshot->>'body' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1)) or (a.updated_by is null and md5(a.body) = 'a139b1b948f64354ed44efaaec6de315'));
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'plans-and-limits' and a.body = '## What this guide covers
What each plan changes, where to see your limits, and what happens when you get close to one.

## What it is
Every workspace is on one of four plans: **Free**, **Plus**, **Pro** or **Business**. Attorney and freelancer plans are separate, with their own prices and limits. A year costs ten months.

What a plan changes:
- **Dela AI actions** each month (the AI helpers).
- **Storage** for Files and recordings.
- For attorneys: saved documents and open gigs at one time. Business adds seats for the firm.
- For freelancers: proposals each month, published services and running promotions. Business turns the account into an agency.

What a plan does not change: the fee on paid work. Every plan pays {pct:fee.client_bps} on the client side and {pct:fee.freelancer_bps} on the freelancer side, at least {money:fees.floor_cents_per_party} per side.

## Why you would use it
Knowing your limits lets you plan your month, and shows when an upgrade pays for itself.

## How to use it
1. Open **Settings** at the bottom of the menu, then **Subscription**.
![The Subscription page](shot:plans-and-limits/1.png)
2. **My Subscription** shows your plan and what it allows.
3. **Usage & Limits** shows how much of each limit you have used this month.
4. **Compare Plans** shows all four plans side by side.

## The goal
You know your plan, how close you are to each limit, and what the next plan adds.

## Use it to full capacity
- A yellow banner appears when you reach 80% of a limit, so you can act before you run out.
- Add your own AI key and your AI helpers use none of your Dela AI actions (see [Use your own API key (OpenAI or Claude)](help:own-api-key)).
- Freelancers can start on Free. You need Plus or higher only to sign your first agreement.

## Rules and common mistakes
- Limits reset on the 1st of each month.
- Archived and deleted documents do not count toward the document limit.

## If something goes wrong
- **"Limit reached":** wait for the reset on the 1st, remove something you no longer need, or upgrade (see [Change your plan](help:change-plan)).

## Related
- [Dela AI actions and your usage](help:dela-actions-and-usage)
- [Change your plan](help:change-plan)
- [Fees, minimums and refunds](help:fees-minimums-refunds)
'
and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;

-- teach-dela: new text from docs/help/articles, only where the article still has the text it was seeded with
update help_articles a set title = 'Teach Dela AI how you work', summary = 'Tell Dela AI your preferences once, and see and remove what Dela AI has learned about you. Attorneys can also set firm guidance that the Library administrator approves.', body = '## What this guide covers
Where Dela AI keeps what it knows about you, how to add your own instructions, and how to remove anything.

## What it is
- **What Dela AI knows about you** is a list in Settings of what Dela AI has learned from your work. Each item can be removed.
- **Dela AI instructions** (attorneys) hold personal preferences and firm guidance. Firm guidance is a proposal until the Library administrator approves it, and every change is kept in a history.

## Why you would use it
Dela AI''s answers fit the way you and your firm work, without you repeating the same instructions in every chat.

## How to use it
1. Open **Settings**, stay on the **General** tab and find the card **What Dela AI knows about you**.
![What Dela AI knows about you, in Settings](shot:teach-dela/1.png)
2. Read each item. Remove any that are wrong or that you do not want Dela AI to use.
3. Attorneys: in Ask Dela AI, open **Dela AI instructions** and write a preference, for example "Give me checklists as numbered steps, no longer than ten."
4. For firm-wide guidance, write it as firm guidance. It changes nothing until the administrator approves it.

## The goal
Dela AI''s answers start the way you want them, every time.

## Use it to full capacity
- Write short, specific instructions. One instruction per line works best.
- Review the list every few months and remove anything out of date.

## Rules and common mistakes
- Never put sensitive data in an instruction.
- Firm guidance waits for the administrator; personal preferences apply at once.

## If something goes wrong
- **Dela AI keeps doing something you removed:** start a new chat; old chats keep their own history.

## Related
- [Ask Dela AI, start to finish](help:ask-dela)
- [Your settings: General, Subscription and AI options](help:settings-three-tabs)
', version = a.version + 1, last_checked = current_date, updated_at = now()
where a.slug = 'teach-dela' and ((a.title = (select v.snapshot->>'title' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.summary = (select v.snapshot->>'summary' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.body = (select v.snapshot->>'body' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1)) or (a.updated_by is null and md5(a.body) = '3b6ea40d207354d9c6d4d730ca052a13'));
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'teach-dela' and a.body = '## What this guide covers
Where Dela AI keeps what it knows about you, how to add your own instructions, and how to remove anything.

## What it is
- **What Dela AI knows about you** is a list in Settings of what Dela AI has learned from your work. Each item can be removed.
- **Dela AI instructions** (attorneys) hold personal preferences and firm guidance. Firm guidance is a proposal until the Library administrator approves it, and every change is kept in a history.

## Why you would use it
Dela AI''s answers fit the way you and your firm work, without you repeating the same instructions in every chat.

## How to use it
1. Open **Settings**, stay on the **General** tab and find the card **What Dela AI knows about you**.
![What Dela AI knows about you, in Settings](shot:teach-dela/1.png)
2. Read each item. Remove any that are wrong or that you do not want Dela AI to use.
3. Attorneys: in Ask Dela AI, open **Dela AI instructions** and write a preference, for example "Give me checklists as numbered steps, no longer than ten."
4. For firm-wide guidance, write it as firm guidance. It changes nothing until the administrator approves it.

## The goal
Dela AI''s answers start the way you want them, every time.

## Use it to full capacity
- Write short, specific instructions. One instruction per line works best.
- Review the list every few months and remove anything out of date.

## Rules and common mistakes
- Never put sensitive data in an instruction.
- Firm guidance waits for the administrator; personal preferences apply at once.

## If something goes wrong
- **Dela AI keeps doing something you removed:** start a new chat; old chats keep their own history.

## Related
- [Ask Dela AI, start to finish](help:ask-dela)
- [Your settings: General, Subscription and AI options](help:settings-three-tabs)
'
and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;

-- webhooks: new text from docs/help/articles, only where the article still has the text it was seeded with
update help_articles a set title = 'Webhooks (advanced)', summary = 'Webhooks send a signed notice to your own system when something happens in Dela AI, so you can connect Dela AI to the tools you already use.', body = '## What this guide covers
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
', version = a.version + 1, last_checked = current_date, updated_at = now()
where a.slug = 'webhooks' and ((a.title = (select v.snapshot->>'title' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.summary = (select v.snapshot->>'summary' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.body = (select v.snapshot->>'body' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1)) or (a.updated_by is null and md5(a.body) = 'bb6e93acf6559d736cafabd429cc1d66'));
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'webhooks' and a.body = '## What this guide covers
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
'
and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;

-- what-is-dela: new text from docs/help/articles, only where the article still has the text it was seeded with
update help_articles a set title = 'What Dela AI is and how it works', summary = 'Dela AI is Lawfecta''s delegation center. Attorneys turn their back-office processes into documents and hand the work to vetted freelancers; freelancers find steady legal support work and get paid safely.', body = '## What this guide covers
What Dela AI is, who it is for, the two sides (attorney and freelancer), and how a piece of work moves from idea to payment.

## What it is
Dela AI is the workspace inside Lawfecta where law firm back-office work gets written down, delegated and paid for. It covers legal support, intake, billing, finance, HR, IT, marketing and operations.

- **Attorneys** write their firm''s processes as documents in the Library (SOPs and Policies), ask Dela AI for help, post gigs, hire freelancers and pay by milestone.
- **Freelancers** (paralegals, virtual assistants, bookkeepers, marketers and other legal support) build a profile, get matched to gigs, send proposals, deliver work and get paid through Stripe.
- **Agencies** are freelancer businesses on the Business plan, with a team, a bench and their own gigs.

## Why you would use it
- Attorneys get back hours each week by handing repeatable work to people who follow the firm''s own steps.
- Freelancers get clear scopes, written agreements and payment that is held before work starts.
- Both sides keep every message, file, agreement and payment in one place, with Lawfecta''s rules protecting them.

## How to use it
1. Sign in to Lawfecta and open Dela AI. You land on **Home**, which shows what needs you today.
![Home shows what needs you today](shot:what-is-dela/1.png)
2. Use the menu on the left (or the bar at the bottom on a phone). Attorneys see Home, Projects, Ask Dela AI and Library first. Freelancers see Home, Work and Earnings first.
![The menu on the left](shot:what-is-dela/2.png)
3. Follow the next step Dela AI suggests at the top of Home. It always picks the most useful thing to do next.
4. Open **Help** at the bottom of the menu whenever you want a guide like this one.

[[flow: Attorney writes a process > Posts a gig > Freelancer sends a proposal > Both sign > Milestone paid > Work delivered > Freelancer paid]]

## The goal
You know which side you are on, where things live, and the path work takes: document, gig, proposal, agreement, milestone, payment.

## Use it to full capacity
- Keep your profile complete. Matching and trust both depend on it.
- Let Dela AI draft for you: profiles, documents, gig scopes, proposals, replies and reviews all have a "✦" helper.
- Connect Dela AI to ChatGPT or Claude so you can read and draft from there (see [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)).
- Read the quick start for your side and do its five steps in your first week: [Attorney quick start](help:quick-start-attorney) or [Freelancer quick start](help:quick-start-freelancer).

## Rules and common mistakes
- Never put sensitive data in Dela AI (see [What never goes in Dela AI](help:sensitive-data)).
- Keep the work and the payment on Lawfecta (see [Keeping work on Lawfecta](help:off-platform-rule)).

## If something goes wrong
- **A page says it is not on yet:** that feature is still being opened up. It appears for you when it is turned on.
- **You see the wrong workspace:** see [Switching sides](help:switching-sides).

## Related
- [Switching sides](help:switching-sides)
- [Plans and limits](help:plans-and-limits)
- [Ask Dela AI, start to finish](help:ask-dela)
', version = a.version + 1, last_checked = current_date, updated_at = now()
where a.slug = 'what-is-dela' and ((a.title = (select v.snapshot->>'title' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.summary = (select v.snapshot->>'summary' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1) and a.body = (select v.snapshot->>'body' from help_article_versions v where v.slug = a.slug and v.action = 'created' order by v.version limit 1)) or (a.updated_by is null and md5(a.body) = 'c2a875133e31b0920f6e09ad78926c4f'));
insert into help_article_versions (slug, version, snapshot, action)
select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'what-is-dela' and a.body = '## What this guide covers
What Dela AI is, who it is for, the two sides (attorney and freelancer), and how a piece of work moves from idea to payment.

## What it is
Dela AI is the workspace inside Lawfecta where law firm back-office work gets written down, delegated and paid for. It covers legal support, intake, billing, finance, HR, IT, marketing and operations.

- **Attorneys** write their firm''s processes as documents in the Library (SOPs and Policies), ask Dela AI for help, post gigs, hire freelancers and pay by milestone.
- **Freelancers** (paralegals, virtual assistants, bookkeepers, marketers and other legal support) build a profile, get matched to gigs, send proposals, deliver work and get paid through Stripe.
- **Agencies** are freelancer businesses on the Business plan, with a team, a bench and their own gigs.

## Why you would use it
- Attorneys get back hours each week by handing repeatable work to people who follow the firm''s own steps.
- Freelancers get clear scopes, written agreements and payment that is held before work starts.
- Both sides keep every message, file, agreement and payment in one place, with Lawfecta''s rules protecting them.

## How to use it
1. Sign in to Lawfecta and open Dela AI. You land on **Home**, which shows what needs you today.
![Home shows what needs you today](shot:what-is-dela/1.png)
2. Use the menu on the left (or the bar at the bottom on a phone). Attorneys see Home, Projects, Ask Dela AI and Library first. Freelancers see Home, Work and Earnings first.
![The menu on the left](shot:what-is-dela/2.png)
3. Follow the next step Dela AI suggests at the top of Home. It always picks the most useful thing to do next.
4. Open **Help** at the bottom of the menu whenever you want a guide like this one.

[[flow: Attorney writes a process > Posts a gig > Freelancer sends a proposal > Both sign > Milestone paid > Work delivered > Freelancer paid]]

## The goal
You know which side you are on, where things live, and the path work takes: document, gig, proposal, agreement, milestone, payment.

## Use it to full capacity
- Keep your profile complete. Matching and trust both depend on it.
- Let Dela AI draft for you: profiles, documents, gig scopes, proposals, replies and reviews all have a "✦" helper.
- Connect Dela AI to ChatGPT or Claude so you can read and draft from there (see [Use Dela AI from ChatGPT or Claude (MCP connector)](help:dela-ai-mcp-connector)).
- Read the quick start for your side and do its five steps in your first week: [Attorney quick start](help:quick-start-attorney) or [Freelancer quick start](help:quick-start-freelancer).

## Rules and common mistakes
- Never put sensitive data in Dela AI (see [What never goes in Dela AI](help:sensitive-data)).
- Keep the work and the payment on Lawfecta (see [Keeping work on Lawfecta](help:off-platform-rule)).

## If something goes wrong
- **A page says it is not on yet:** that feature is still being opened up. It appears for you when it is turned on.
- **You see the wrong workspace:** see [Switching sides](help:switching-sides).

## Related
- [Switching sides](help:switching-sides)
- [Plans and limits](help:plans-and-limits)
- [Ask Dela AI, start to finish](help:ask-dela)
'
and not exists (select 1 from help_article_versions v where v.slug = a.slug and v.version = a.version) on conflict do nothing;

