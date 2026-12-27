# Send members to /dela instead of the website dashboard

What this does: anyone who opens www.lawfecta.co/account/home (or www.lawfecta.co/account) is sent straight to /dela. This includes the "go to your dashboard" link the login page shows when you are already logged in. Every link on the website that points to the dashboard is changed to point to /dela.

On the account pages DELA still sends members to (the upgrade page, the usage page and the bookmarks page), the website's left menu is hidden, the page's own box fills the screen and a "Back to DELA" link is shown above it. The upgrade buttons work as before.

Since version 1.3.0 (2026-12-21): anyone who opens www.lawfecta.co/search_results, logged in or not, is sent to www.lawfecta.co/dela?tab=talent, and every link to that page points there too. The usual way to install a new version is the website connector prompt docs/handoff/bd-search-results-to-talent-prompt.md; the steps below are the by-hand way.

Since version 1.4.0 (2026-12-24): a member on website plan 4 ("Admin - Blog Author", today Team Lawfecta) opens every /account page as the website draws it, so "Login To Create Post" in the admin area works. Everyone else goes to /dela as before. It needs the widget DELA-Plan-Flag on the /dela page (docs/STACEY_PLAN_FLAG_WIDGET.md) and is installed with the website connector prompt docs/handoff/bd-admin-plan-account-prompt.md.

What it leaves alone: the other website account pages that DELA itself uses, such as the upgrade page (/account/upgrade) and the bookmarks page (/account/favorite-members).

## Steps (one time)

1. Open the code file. On GitHub: https://raw.githubusercontent.com/SliceOfThanks/lawfecta/claude/gracious-einstein-xdg8tk/widgets/DELA-No-Website-Dashboard.html (it is also attached in the chat as DELA-No-Website-Dashboard.html).
2. Press Ctrl+A (Cmd+A on a Mac) to select all of it, then Ctrl+C (Cmd+C on a Mac) to copy it.
3. In a new tab, go to www.lawfecta.co/admin and log in to the Brilliant Directories admin area.
4. In the left menu, click "Design Settings".
5. Click the tab "Custom CSS / HEAD". This is the same place where you pasted the Userback code.
6. If an older copy of this code is already in the box (it starts with `<script>` and its first note says DELA-No-Website-Dashboard), select it from `<script>` to `</script>` and delete it first, so there is only one copy.
   Find the box for code that goes in the page HEAD (the box for head code, not "Additional Footer Code"). Click at the very end of whatever is already in that box, press Enter to start a new line, and paste with Ctrl+V (Cmd+V on a Mac). Do not delete anything already in the box.
   If you cannot find a head code box, paste it at the end of "Additional Footer Code" instead. It still works there; the dashboard may show for a split second first.
7. Click the save button for that page.
8. Check it: in the same browser, logged in as yourself, go to www.lawfecta.co/account/home. You should land on DELA (/dela). Then go to www.lawfecta.co/login. If it says you are already logged in, click its dashboard link; you should land on DELA too.

To undo it: delete the pasted block (from `<script>` to `</script>`) from that box and save.
