---
slug: dela-ai-mcp-connector
title: Use Dela AI from ChatGPT or Claude (MCP connector)
audience: everyone
wave: 86
kind: article
switch: settings_tabs
screen: connect
sort: 20
summary: Add the Dela AI MCP connector to ChatGPT or Claude in three short screens. The app can then read your Dela AI work and save drafts when you ask. Money, hiring and signing stay on the Dela AI website.
---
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
