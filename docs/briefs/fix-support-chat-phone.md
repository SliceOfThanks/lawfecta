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
- A website box (a footer, say) holds a HelpCrunch frame and other content: only the boxes that hold nothing but the chat are hidden; the website box stays (AI review issue 40).
- HelpCrunch changes its page names: the page hides every top-level element whose class or id holds "helpcrunch", every HelpCrunch frame, and the outer box of any HelpCrunch frame or element (marked by DELA), so an empty box cannot catch taps on the menu. Never the box that holds DELA itself.
- HelpCrunch's open command does not work: the bubble shows after "Chat with support", so the member can tap it. If nobody opens the chat within a minute, the bubble hides again.
- The commands used are HelpCrunch's own, checked against a published package that wraps the same web widget: "openChat", "onChatClose" and "onNewUnreadChat".
- HelpCrunch does not report that the chat closed: the page sees the chat window shrink back to a bubble and hides it.
- No chat code on the page (the site code is turned off): "Chat with support" does not show anywhere.
- An answer from the Team while the bubble is hidden: "More" gets a small dot (a screen reader hears "More, new reply from support") and "Chat with support" shows "New reply". Opening the chat clears it.
- The website's own footer loads HelpCrunch after DELA: DELA connects to it when it arrives, however late (it watches the page for new boxes).
- HelpCrunch is down or blocked: when nothing of the chat appears within six seconds of "Chat with support", DELA says "The chat could not open just now. Open Help, then "Contact the Lawfecta Team"."
- HelpCrunch was only slow (a phone on a weak connection) and arrives after that message: within the minute after the tap, DELA shows the chat that HelpCrunch opens, so it is never open where it cannot be seen. After that minute, HelpCrunch's own pop-ups stay hidden.
- A reply comes while More is open: "New reply" appears in the open menu at once (and goes when HelpCrunch says all is read).
- A reply was waiting before the page opened: if HelpCrunch says so when DELA starts listening, More gets the dot. Whether the real HelpCrunch says so is a pilot check (SC-5).
- The page is reloaded on a phone while the chat is open: DELA starts with the bubble hidden. If HelpCrunch reopens the chat by itself, it may not show until the member taps "Chat with support". Pilot check SC-6.
- The keyboard makes an open chat shorter: DELA treats the chat as closed only when its window is back to bubble size (300 pixels or less), so the chat stays while the member types.
- The site's own footer also loads HelpCrunch: the same hiding applies on the DELA page.

## Help article
None changed. The new row on the Help page explains itself ("Opens a chat with the Lawfecta Team. Never type ID numbers, account numbers, health or biometric details, or logins or passwords."). Changing an article needs a new help seed migration; Stacey can add a line in the admin area, Help tab, if she wants one.

## Settings and switches it uses
No number and no switch. The 900-pixel width is the layout's own phone width, not a business number. The chat is on when its code is in the admin area, Site code, with "On" ticked.

## Questions to make it better
1. Hide the bubble on a phone only, or everywhere with a button? Answer (Claude): phone only. On a computer the bubble sits to the right of the sidebar and blocks nothing.
2. Where does the button go? Answer: in "More" on a phone (with Settings and Help), and on the Help page under "More help" for every screen.
3. What is it called? Answer: "Chat with support".
4. Show it when the chat code is off? Answer: no, it shows only when HelpCrunch is on the page.
5. Hide the bubble on the rest of the website too? Answer: no. Only the DELA page has the bottom menu.
6. How does a member on a phone learn the Team answered? Answer: a dot on "More" and "New reply" beside "Chat with support".
7. Remind members about sensitive data? Answer: yes, on the Help page row. Stacey 2026-12-09: not under "Chat with support" in More ("wasted space"); the More item is one line like the others. The reminder text on the Help page row: "Never type ID numbers, account numbers, health or biometric details, or logins or passwords." (AI reviews, issues 33 and 35).
8. The Help page was drawn before a late chat arrived? Answer: the page is drawn again once the chat arrives, so the row shows.

## Success looks like
- Phone: no bubble and no "What's your question?" over the bottom menu, on Home, Help and every other DELA page.
- Phone: More, "Chat with support" opens the chat; closing it hides the bubble again.
- Computer: the bubble shows as before.
- Browser test: tests/pw/support-chat-test.js, 83 checks: phone, misuse (a second tap while open), a reply read in the open chat, a reply while hidden and its clearing, a person with both sides, an attorney on a phone, HelpCrunch's own events with a tall pop-up, a chat that never opens, three other HelpCrunch page shapes (id only, frame address only, a separate pop-up box), 899 and 900 pixels, a wide screen, a late chat on the Help page and one after 10 seconds, every form of HelpCrunch's reply count, an open chat made shorter by the keyboard, the outer box hidden and More tappable at its spot, a HelpCrunch box inside DELA's own page box (DELA stays), HelpCrunch down (a message points to the contact form), HelpCrunch only slow (shown when it arrives after the message), a reply while More is open, a reply waiting when the page opens, a chat that arrives after the minute (stays hidden), a website box with other content around a HelpCrunch frame (stays visible), no chat. The test waits on DELA's own checks, not on guessed times (AI review issue 40).
- On a computer the bubble opens HelpCrunch directly, without DELA's reminder. Stacey can put the same reminder in HelpCrunch's own greeting (HelpCrunch settings), so it shows inside the chat on every screen. That also covers the phone path through More, which has no reminder by Stacey's choice. (fails on the old code, passes on the new).
- The real HelpCrunch cannot load in Claude's test container (its servers are blocked there) and is not on the public pages of www.lawfecta.co, only on the signed-in DELA page. So the phone result with the real widget is Stacey's by-hand check on her phone (SC-1, SC-2, SC-4), done in the same test session as the ChatGPT check (AI review issue 40, Must fix).
