# Add the widget DELA-Plan-Flag (one time)

What this does: it lets the website tell Dela AI's head script which membership plan the logged-in member is on, so a member on plan 4 ("Admin - Blog Author") can open the website's /account pages and "Login To Create Post" works. It shows nothing on the page.

Do this first. The website connector prompt (docs/handoff/bd-admin-plan-account-prompt.md) comes after it.

## Steps

1. Open the code file: https://raw.githubusercontent.com/SliceOfThanks/lawfecta/claude/gracious-einstein-xdg8tk/widgets/DELA-Plan-Flag.php
2. Press Ctrl+A (Cmd+A on a Mac) to select all of it, then Ctrl+C (Cmd+C on a Mac) to copy it.
3. In a new tab, go to www.lawfecta.co/admin and log in to the Brilliant Directories admin area.
4. In the left menu, click "Toolbox", then "Widget Manager".
5. At the top right of the Widget Manager page, click "New Widget" (the website may call it "Create New Widget").
6. In the box "Widget Name", type exactly: DELA-Plan-Flag
7. Click into the big code box ("Widget Code"). Delete anything already in it, then paste with Ctrl+V (Cmd+V on a Mac). Leave the other boxes empty.
8. Click the "Save" button (bottom or top right of the widget editor).

To undo it: remove the widget DELA-Plan-Flag from the /dela page. Everything then works as before.
