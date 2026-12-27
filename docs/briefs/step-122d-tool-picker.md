# Step 122d: the tools card in Ask Dela AI gets a toggle, a clearer name and a tool picker

Asked by Stacey 2026-12-13, from a screenshot of the card "Your tools' help pages" during a real playbook chat.

## Who
Attorneys building a playbook, SOP, workflow or policy by talking with Dela AI (Ask Dela AI, https://www.lawfecta.co/dela?tab=delegate). Freelancers do not see the card.

## What
1. A toggle on the card: "Hide" folds it to one line that says how many tools are listed and how many still need a help link; "Show" opens it again. The choice is kept for the browser.
2. A new name: "Add the tech tools you use for this playbook" (the last word follows the document: SOP, workflow, policy or playbook).
3. A picker at the top of the card, so the attorney does not have to wait for Dela AI to notice a tool:
   - "Your firm's tools": the tools the firm already has in Dela AI (from the Profile page and from earlier playbooks). Their help pages are already read, so nothing has to be pasted.
   - The tool list by category: the built-in list of common law firm tools, the Lawfecta tech catalog (while the tech_catalog switch reaches the member) and every tool whose help center the Lawfecta Team confirmed. A tool whose help center is confirmed says "Help pages ready".
   - A search box over all of them, and the button "Add tool" for a tool that is not listed. A tool that is not listed gets the usual block with the link box and "Find it for me".

## Where
app/dela-app.js (dwToolCards), GET /tools/pick and POST /tools/add in supabase/functions/api/app.ts, migration 0380_tool_picker.sql (switch tool_picker, function dela_tool_pick_list), help article build-a-playbook-with-dela.

## When
The toggle and the new name reach everyone who sees the card today. The picker ships behind the switch tool_picker, off until Stacey says who gets it.

## Why
Stacey's test showed three long blocks for three tools, no way to fold them, a name that did not say what to do, and no way to choose a tool Dela AI already knows.

## How it could go wrong
- Picking a tool must never spend Dela AI actions silently. Picking adds the tool to the firm's tools with the existing free reading; when the firm's free readings are used up the tool says "Needs you", as on the Profile page. Only "Find it for me" uses actions, and it says so on the button.
- Only the firm's owner or a manager may add to the firm's tools. Anyone else can still pick a tool for this playbook: it goes in the message box and nothing is added to the firm.
- Picking a tool sends nothing. It puts a sentence in the message box ("We use Clio for this work."), like every other button in the chat, so the attorney says where the tool is used before sending.
- A tool name typed by hand is checked like any other text (no client details, no sensitive data) when it is sent or added.
- A catalog tool that is paused is not listed. A help center the Team has not confirmed is not shown as ready.
- The list can be long: the search shows at most 8 matches, the drop-down groups by category.
- The firm's tools list has a limit (profile setting): when full, the card says so and the tool can still be used for this playbook.

## Questions and answers (acceleration mode, Claude's recommended choice)
a. Does picking a tool send a message? No. It fills the message box; the attorney clicks "Send".
b. Does picking a listed tool add it to the firm's tools? Yes, for an owner or manager, so its help pages are read once and reused in every later playbook. That is what makes "tools used in other playbooks" work.
c. Folded or open at first? Open while a tool still needs a help link; the attorney's last choice wins after that.
d. Which word ends the name? The document's kind as Dela AI has it; "playbook" until it is known.
e. Who gets the picker first? The switch tool_picker starts off in the migration. Stacey 2026-12-13: "TURN ON FOR EVERYONE", so it is set to everyone at the release.
f. New business number? None.

## Added the same day, from Stacey's live use of the card (2026-12-13)
1. The page jumped up every few seconds while Dela AI read a help center. Cause: each progress check redrew the whole chat. Fixed: only the tools card is repainted; the place on the page, what is typed in a link box and the keyboard focus are kept.
2. Pills at the top of the card, always shown, also when the card is folded: one per tool, saying "Help center attached", "Reading help pages", "No help center" or "Help site cannot be read", each with an X. Clicking a pill that says "No help center" opens the card at that tool's link box.
3. The X takes the tool off this playbook only. It stays in the firm's tools. The chat remembers it (the server keeps the list with the playbook's state), Dela AI is told not to use the tool in a step, and the draft is told the same. Adding the tool again, or naming it in a message, brings it back.
4. Three plain groups under the picker instead of one mixed list: "Needs a help center" (each tool in its own block with a colored heading), "Dela AI is reading", "Help center attached", and "Cannot be read automatically".
5. A help site that turns automatic readers away (Clio's does) is said plainly: the site's own setting, trying again will not change it, the Lawfecta Team has been told. The link box and "Find it for me" are put away for that tool; "Try a different link" brings the box back.
6. A search that found nothing is said in a notice that stands out, not in small text.

Questions and answers (acceleration mode):
g. Does the X delete the tool from the firm? No. Only from this playbook.
h. Can a removed tool come back? Yes: add it again or name it in a message (unless the message says it is not used).
i. Open for Stacey, a business rule, not changed here: "Find it for me" used 1 Dela AI action each for Clio Manage and Clio Grow, because the help site was found and the reading started, and then the site turned the reader away. Should the action be given back when the reading ends as "cannot be read"? Stacey 2026-12-13: "NO". The action stays used. The line under the button and the help article now say so.

## After the AI review (2026-12-13)
Fixed before the release, each with a test:
- A removed tool's name is kept only when the chat itself listed that tool. Other text sent in its place is dropped: it is not stored and does not reach Dela AI.
- A removed tool comes back when the member picks it again on the card. An unrelated "not" in another sentence no longer keeps it off, and a short name inside a longer word ("Box" in "inbox") does not bring it back.
- When an owner or manager picks a listed tool, the card says the tool was also added to the firm's tools, where Dela AI reads its help pages.
- A test proves a firm member who is not the owner or a manager cannot add a tool by name.
Left for later: the 8 tools per card limit as a setting, and tests for a full tools list, the staff-only switch, the reading switch off and keyboard focus.
