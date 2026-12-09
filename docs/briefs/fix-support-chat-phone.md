# Feature brief: the support chat stays off the phone menu

Step: fix (Stacey 2026-12-09)   Spec references: Step 15 compact workspace (bottom menu and More), Step 65 site code
Status: questions answered (acceleration mode), built

## Who
Every member on a phone: attorneys, freelancers, agency owners and members, on every plan. The Lawfecta Team answers the chat in HelpCrunch.

## What
On a phone the HelpCrunch chat bubble and its "What's your question?" pop-up sat on DELA's bottom menu and covered "Earnings", "Meetings" and "More". Done means: on a phone the bubble and the pop-up are gone from the DELA page, the bottom menu is free, and a member who wants to chat taps "More", then "Chat with support". When the chat is closed the bubble goes away again. On a computer nothing changes.

## Where
The DELA page (https://www.lawfecta.co/dela). Phone: "More" at the bottom right, item "Chat with support" under "Settings" and "Help". Every screen size: the Help page (https://www.lawfecta.co/dela?tab=help), card "More help", first row "Chat with support". The chat itself comes from the code in the admin area, Site code, "Before the closing body tag". The rest of the website is not touched.

## When
The bubble is hidden as soon as the DELA page loads on a screen narrower than 900 pixels (the width at which DELA shows the bottom menu instead of the sidebar). It shows again when the member taps "Chat with support" and hides again when the chat closes.

## Why
The bottom menu is how members move around DELA on a phone. A bubble on top of it blocks Earnings, Meetings and More. Support stays one tap away, in the place members look for everything else.

## How it could go wrong
- HelpCrunch changes its page names: the page hides every element on the page whose class or id holds "helpcrunch" (only top-level ones, never the page itself), and the HelpCrunch frame.
- HelpCrunch's open command does not work: the bubble still shows after "Chat with support", so the member can tap it.
- HelpCrunch does not report that the chat closed: the page sees the chat window shrink back to a bubble and hides it.
- No chat code on the page (the site code is turned off): "Chat with support" does not show anywhere.
- An answer from the Team while the bubble is hidden: the member does not see a badge on a phone. HelpCrunch also emails a reply when the member left their email.
- The site's own footer also loads HelpCrunch: the same hiding applies on the DELA page.

## Help article
None changed. The new row on the Help page explains itself ("Opens a chat with the Lawfecta Team. Never type ID numbers, account numbers or passwords."). Changing an article needs a new help seed migration; Stacey can add a line in the admin area, Help tab, if she wants one.

## Settings and switches it uses
No number and no switch. The 900-pixel width is the layout's own phone width, not a business number. The chat is on when its code is in the admin area, Site code, with "On" ticked.

## Questions to make it better
1. Hide the bubble on a phone only, or everywhere with a button? Answer (Claude): phone only. On a computer the bubble sits to the right of the sidebar and blocks nothing.
2. Where does the button go? Answer: in "More" on a phone (with Settings and Help), and on the Help page under "More help" for every screen.
3. What is it called? Answer: "Chat with support".
4. Show it when the chat code is off? Answer: no, it shows only when HelpCrunch is on the page.
5. Hide the bubble on the rest of the website too? Answer: no. Only the DELA page has the bottom menu.

## Success looks like
- Phone: no bubble and no "What's your question?" over the bottom menu, on Home, Help and every other DELA page.
- Phone: More, "Chat with support" opens the chat; closing it hides the bubble again.
- Computer: the bubble shows as before.
- Browser test: tests/pw/support-chat-test.js (fails on the old code, passes on the new).
