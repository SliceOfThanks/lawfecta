# Release hand-off: Library invitations by email or link, and three Library fixes, version step 109e

Written 2026-12-11. This document lists every change to make in the outside knowledge base
(the FAQ help center and the HelpCrunch Help Center) so it matches the help articles in Dela AI.
It stands on its own. Every name, number and step below was checked against the released feature.
Categories and sections are named exactly as the help articles in this project name them.

## 1. What was released
- Feature: Library invitations by email or link; "Start a draft" on Dela AI's suggestions; at most 5 suggestions; one section open at a time at the bottom of the Library
- Version: step 109e
- Where: Live, Lawfecta (www.lawfecta.co), shown only to the Lawfecta Team and the test accounts. It is part of the new Library, which is not open to all members yet.
- For: attorneys
- Switch: library_areas (on for the Lawfecta Team and the accounts on the access list)
- In short: A Library administrator invites someone to the firm's Library by typing an email address, or by copying a link and sending it. The person logs in to Lawfecta, or creates a free account, and clicks "Accept". "What am I missing?" lists up to 5 suggestions, each with a "Start a draft" button, and the sections at the bottom of the Library open one at a time.
- Page: the Library, https://www.lawfecta.co/dela?tab=library ("Library settings" is in the row of links at the bottom of the page)

## 2. Summary of changes
- Articles to create: 1
- Articles to revise: 1
- Articles to remove: 0
- Articles to move or rename: 0
- Screenshots to add, replace or remove: 0

Publish these outside only when the new Library is open to all members. Until then members still see the older panel that asks for a member ID.

## 3. Articles to create

### Invite someone to your Library
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- Place in the order: after "Choose your firm's Library areas"
- For: attorneys
- File in this project: docs/help/articles/attorney/invite-someone-to-your-library.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/invite-someone-to-your-library.md)
- Summary line: Library administrators invite a colleague by email address or by a link they copy. The person logs in to Lawfecta, or creates a free account, and clicks Accept.

In the text below, a link written as (help:name) points to the help article with that name.

## What this guide covers
How a Library administrator invites someone to the firm's Library by email or with a link, how to see and cancel invitations that are waiting, how to remove someone, and what the invited person does.

## What it is
In **Library settings**, under **Invite someone**, you type a person's email address and choose their role. Dela AI emails them a link. You can also copy the link and send it yourself, for example in a message.
- The person opens the link while logged in to Lawfecta. If they have no account, they create a free one first. A card named **Library invitation** says which firm invited them, the role and who invited them, with the buttons **Accept** and **Decline**.
- The link works once and for a set number of days. The card under the form shows how many.
- The link works for the first logged-in member who accepts it, whatever email address their account uses. You get a notice saying who accepted, and you can remove them at any time.
- Invitations that are waiting hold a place: an editor or administrator invitation holds a seat, and a commenter or viewer invitation holds a guest place.

## Why you would use it
- You only need the person's email address. Nobody has to look up a number on the Lawfecta website.
- A colleague who has no Lawfecta account yet can still be invited. They create a free account and accept.
- You see every invitation that is still waiting, and you can cancel one or send a fresh link.

## How to use it
1. **Open Library settings:** click **Library** in the menu. Scroll to the bottom of the Library page. In the row of links under the list of playbooks, click **Library settings**. Only Library administrators see it. A panel opens on the right with the heading **Library team**, the people who have access, and their roles.
2. **Type the email address:** under the heading **Invite someone**, type the person's email address in the box **Email address**.
3. **Choose the role:** in the **Role** box below it, choose **Editor**, **Commenter**, **Viewer** or **Administrator**. The line under the box explains what each role can do.
4. **Send it:** click **Send invite**. Dela AI says "Invitation sent", and a box under the form says "Invitation sent to" and the address, with the link.
5. **Copy the link if you like:** click **Copy invite link** beside the link to copy it, and send it to the person yourself. You can also select the link in the box and copy it by hand.
6. **See what is waiting:** under the heading **Invitations waiting**, each row shows the email address, the role and the date the invitation expires. Click **Copy invite link** on a row to get a fresh link for that invitation. The earlier link for it stops working. Click **Cancel invite** to cancel it.
7. **Remove someone:** in the list of people at the top of the panel, click **Remove** beside the person, then **Yes, remove**. They lose access straight away. Click **Keep** to leave them.
8. **What the invited person does:** they open the link, log in to Lawfecta (or create a free account first) and see the **Library invitation** card at the top of the page. They click **Accept**, and Dela AI says "You now have access" and opens your Library. If they click **Decline**, you get a notice.

## The goal
The person appears in the list under **Library team** with the role you chose, and their invitation is no longer under **Invitations waiting**.

## Use it to full capacity
- Invite reviewers as commenters and people who only follow the playbooks as viewers. They do not use a seat.
- If the person says the email did not arrive, click **Copy invite link** on their row under **Invitations waiting** and send the new link yourself.
- Sending an invitation again to the same address does not make a second invitation. Dela AI sends the email again with a new link, and the earlier link stops working.
- Cancel invitations nobody will accept, so their seat or guest place is free again.
- See [Who can see and edit your Library](help:library-roles) for what each role can do.

## Rules and common mistakes
- **Anyone with the link can accept it once.** Send the link only to the person you mean to invite. If the wrong person accepts, remove them under **Library team** and send a new invitation.
- **Seats and guest places include waiting invitations.** An editor or administrator invitation cannot be sent when every seat on your plan is used or held by another waiting invitation. The same goes for commenters and viewers and the guest places.
- **There is a limit on invitations waiting at once.** Cancel one before you send another.
- **Never put sensitive data in Dela AI.** An invitation only holds an email address and a role. Do not add Social Security numbers or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords anywhere in Dela AI. See [What never goes in Dela AI](help:sensitive-data).

## If something goes wrong
- **"That does not look like an email address.":** check the address for a missing @ or a typing mistake, then click **Send invite** again.
- **"That person already has access to this Library.":** they are already on the team. Change their role by removing them and inviting them again with the new role.
- **"Every seat on this plan is in use":** remove an editor, cancel a waiting editor invitation, invite the person as a commenter or viewer, or add seats on the Business plan.
- **"This library already has ... commenters and viewers, the most allowed.":** remove a commenter or viewer, or cancel a waiting invitation for one.
- **"You have ... invitations waiting. Cancel one before you send another.":** cancel an invitation under **Invitations waiting** first.
- **The invited person sees "This invitation has expired. Ask the firm to send a new one.":** send a new invitation to the same address.
- **The invited person sees "This invitation was already used.":** someone accepted it already. Send a new invitation.
- **The invited person sees "The firm canceled this invitation.":** the invitation was canceled. Send a new one if you still want them.
- **The invited person sees "This invitation link no longer works.":** a newer link was made for that invitation. Send them the newest link.

## Related
- [Who can see and edit your Library](help:library-roles)
- [Find your way around the Library](help:find-your-way-around-the-library)
- [Choose your firm's Library areas](help:choose-your-library-areas)
- [Team work](help:team-work)

## 4. Articles to revise

### Who can see and edit your Library
- Category: Attorney FAQs
- Section: Dela AI: Library and documents
- File in this project: docs/help/articles/attorney/library-roles.md (https://github.com/SliceOfThanks/lawfecta/blob/claude/keen-lamport-4gnj7m/docs/help/articles/attorney/library-roles.md)
- Why: people are now invited by email address or link. The member ID box is gone in the new Library.

| Where in the article | Old wording | New wording |
| --- | --- | --- |
| How to use it, step 2 | In **Library team**, enter the person's member ID on the Lawfecta website, choose a role and click **Add**. | Under **Invite someone**, type the person's email address in **Email address**, choose a **Role** and click **Send invite**. Dela AI emails them a link; they log in to Lawfecta, or create a free account first, and click **Accept**. See [Invite someone to your Library](help:invite-someone-to-your-library). If your Library page does not show **Invite someone** yet, enter the person's member ID on the Lawfecta website in **Library team**, choose a role and click **Add**. |
| How to use it, step 3 | Change a role or remove someone from the same list. | Remove someone from the same list. To change a role, remove the person and invite them again with the new role. |
| If something goes wrong, "No seat" | **"No seat":** remove an editor, make the person a commenter, or upgrade. | **"No seat":** remove an editor, cancel a waiting editor invitation, make the person a commenter, or upgrade. Invitations that are waiting hold a seat or a guest place too. |
| Related | (list ends with "Plans and limits") | Add a last line: [Invite someone to your Library](help:invite-someone-to-your-library) |

Steps added or removed: None

## 5. Articles to remove
None

## 6. Articles to move or rename
None

## 7. Annotated screenshots
None. The new article has no pictures yet: the screenshot tool has to open www.lawfecta.co, which the build session could not reach. Pictures will follow in a later hand-off.

## 8. Consistency check
- Button and label names were checked against the member app's code: "Library settings", "Library team", "Invite someone", "Email address", "Role", "Send invite", "Copy invite link", "Invitations waiting", "Cancel invite", "Remove", "Yes, remove", "Keep", "Library invitation", "Accept", "Decline", "Start a draft", "What am I missing?", "Ask again".
- Numbers come from settings: an invitation link works for 14 days (library.invite_days), at most 10 invitations wait at once in one Library (library.invites_waiting_max), "What am I missing?" lists up to 5 suggestions (playbooks.suggest_missing_max), and a Library with one seat can have up to 3 commenters or viewers as guests (playbooks.guests).
- The list of articles comes from the difference in docs/help/articles between the last released version and this one: one new file and one changed file. No file under docs/images/help changed.
- The HelpCrunch copy (tools/helpcrunch_export.py) was not rebuilt for this release. Use the text in this document.
