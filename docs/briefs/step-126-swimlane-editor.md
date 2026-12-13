# Feature brief: step 126, the swimlane chart editor on Workflow documents

Step: 126   Spec references: the document standard (a Workflow has a swimlane chart: lanes are roles, columns are stages), docs/briefs/step-2d (the four document types), step 2e (pictures in documents), step 119h (the document page)
Status: questions answered by Claude (acceleration mode), built for the admin test. Stacey reviews the answers when the release is ready to test.

Asked by Stacey 2026-12-13:
1. "For attorneys playbook editing - need to have a button to allow dela to create swimlane chart, and they should be able to chat and have it change it. this should be a toggle section to expand and collapse as needed"
2. "can the swimlane be wysiwyg edited? attorneys can drag and drop and add new sections/edit?"
3. "build it"
4. "deploy ... for admin test asap"

## Who
- Attorneys, firm owners and firm staff who write Workflow documents in the Library, on every attorney plan (att_free, att_plus, att_pro, att_business). The chart uses Dela AI actions from the attorney side only.
- Anyone who can edit the document (Library role Editor or Administrator) can draw and change the chart. Readers, commenters and guests see the chart and "Chart as a list", with no tools.
- Freelancers never draw it. A freelancer who reads a Workflow through a gig or a shared link sees the chart in the read-only view and in exports.
- Lawfecta Team first: the switch swimlane_editor starts on "staff" (Lawfecta Team only) for the admin test.

## What
A section "Swimlane chart" on every Workflow document, between "Start and end points" and "Stages, handoffs, target times and linked SOPs". It folds open and shut. Inside it:
1. "✦ Draw it with Dela AI": Dela AI reads the workflow (title, roles, start and end points, stages, decisions) and draws a chart: one lane per role, one column per stage, a box for each piece of work, decision diamonds with "yes" and "no", a start and the ways it ends. It uses 2 Dela AI actions on Lawfecta's key (setting ai.credits.swimlane_create), none on the member's own AI key.
2. "Use my stages": draws the chart from the document's own stages with no AI and no actions (one lane per role, one column per stage name in order, arrows in order, a stage marked "attorney decides" becomes an orange decision box).
3. Editing by hand, like a drawing tool: "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect", "✎ Edit", "⚖ Attorney decides", "🗑 Delete", "↶ Undo", "↷ Redo". Drag a box to another lane or stage; drag a lane or stage name to reorder; double-click a box or a name to type in it; drag from a selected box's dot to another box to draw an arrow; double-click an arrow to label it.
4. A chat under the chart, "Change the chart with Dela AI": the attorney types a change ("Move Run conflict check to the Intake specialist lane"), clicks "Send", and Dela AI changes the chart and says in one or two sentences what it did. Each reply has "↶ Undo this". Each change uses 1 Dela AI action (setting ai.credits.swimlane_change).
5. "⤓ Download picture": a PNG of the chart.
6. "Chart as a list": the chart in words, lane by lane, for screen readers and for checking.
7. The old picture upload stays, folded under "Attached pictures (N)", for a chart drawn in Visio or Lucidchart.
Done looks like: a Workflow whose chart matches how the work really moves, saved with the document, shown in its exports.

## Where
- The document page in the Library (https://www.lawfecta.co/dela?tab=library, then a Workflow document): the section "Swimlane chart", about a third of the way down the document.
- Server: GET /documents/swimlane/info and POST /documents/swimlane in supabase/functions/api/app.ts (the Edge Function api). The chart is stored in the document body as body.swimlane and saved by the document's normal autosave. The route never saves.
- Exports: "Web page" and "PDF" show the chart as a picture drawn by the server. "Word" and "Markdown" show a table with one row per lane and one column per stage. "Step checklist" is unchanged.
- Migration 0390_swimlane_editor.sql: the switch and the settings. Migration 0391_help_swimlane_chart.sql: the Help Center article (help wave 45).
- Admin area: Switches (swimlane_editor), Settings (the numbers below), Help (the article, hidden until the switch reaches the reader).

## When
- Starts: the attorney opens a Workflow document. The section shows when the switch is on for them, or a chart already exists, or pictures are attached.
- Open or closed is remembered per document in the browser (default open). Closed, the heading line says "(N lanes, M boxes)" or "(not drawn yet)".
- Every change by hand, by "Use my stages", by Dela AI or by chat goes into the document and the normal autosave keeps it ("All changes saved").
- Ends: the chart stays with the document through review, approval and new versions, like any other section.

## Why
- For the attorney: a Workflow is a map, and a map is easier to check as a picture than as a list. Drawing one by hand in Visio takes an hour; Dela AI draws a first chart in under a minute, and the attorney fixes it by dragging or by asking.
- For the freelancer or new staff member: they see at a glance whose lane they are in, what comes before them and where the attorney decides.
- For Lawfecta: the document standard asks for a swimlane chart on every Workflow, and most uploaded pictures were missing or out of date. Better Workflows mean better gigs made from them, and the exports make Dela AI the place where the firm's process maps live.

## How it could go wrong
- Two tabs on the same document: the chart is part of the document body, so it saves through the same save as every other section, with the version it started from. The document's usual check catches a save from an older tab; a chart is never saved on its own path.
- A huge chart: limits as settings (lanes, stages, boxes, arrows, characters in a box). The buttons stop at the limit with a plain message. The server cuts anything past the hard ceilings while reading and the settings again when it answers, so a pasted or old chart cannot grow the page without end. A wide chart scrolls sideways inside its frame.
- Dela AI returns junk (no JSON, boxes in lanes that do not exist, arrows to nothing, duplicate ids): the server cleans the answer (drops what does not fit, makes new ids). If nothing usable is left, the route answers ai_failed, the member sees the usual message with a way to try again, and no actions are charged for that try.
- A locked document (over the plan's saved documents after a downgrade, dela_pb_locked): the route answers document_read_only and the section shows read-only, like the rest of the page. Nothing is charged.
- Read-only roles (Reader, Commenter, guest, rank under 3): no tools, no chat; the route refuses with not_allowed even if called directly.
- A downgrade: the chart is kept. If the document becomes locked, see above. Dela AI actions follow the attorney side's plan and usage, as for every other Dela AI action; "Use my stages" and hand edits stay free.
- Client information typed in the chat: the chat message goes through the same client information check as every other Dela AI helper. Sensitive data (an SSN, an ITIN, a government ID number, a financial account number, health information, a login or password) is refused outright, nothing is sent to the AI and nothing is charged. Other client details get the usual question (a browser pop-up) whether it really is client information; only OK sends it. The check covers the message, the stages and the chart's own words. Names of the firm's people in Dela AI's answer are turned into their roles, as in every document.
- Names of people: the chart uses roles, never people's names. Dela AI is told to name lanes by role ("Paralegal", "Attorney"), and the help article says so.
- Undo after autosave: undo and redo live in the page and cover the recent changes of this visit, including changes Dela AI made. A change that was already saved is undone by saving the earlier chart again. After a reload the undo list is empty; an earlier version of the document is under "More options", "Versions".
- Replacing a chart by mistake: "✦ Draw it with Dela AI" and "Use my stages" ask before replacing a chart that has boxes; removing a lane or a stage that holds boxes asks too. All of them can be undone.
- Someone sends the chat before there is a chart: the route answers no_chart, the page says to draw one first, nothing is charged.
- An empty Workflow (no title and no stages): "✦ Draw it with Dela AI" answers nothing_to_draw, nothing is charged.
- Own AI key: the member's key is used, the card says "none on your own AI key", and Dela AI never silently falls back to Lawfecta's key.
- A switch turned off after charts exist: the chart still shows (read-only) and still exports; only drawing and the chat are off.
- Old pages: a page from before this release ignores body.swimlane and keeps it when it saves, because the server's normalizeDoc keeps the field.

## Help article
docs/help/articles/attorney/swimlane-chart.md, "Draw and change a swimlane chart". Audience attorney, all plans, switch swimlane_editor, screen library, sort 28, help wave 45 (migration 0391_help_swimlane_chart.sql). It stays hidden until the switch reaches the reader.

## Settings and switches it uses
In migration 0390_swimlane_editor.sql and config/decisions.json (section "Library", status "P", source "Claude 2026-12-13 (step 126 brief), waiting for Stacey"):
- ai.credits.swimlane_create = 2 (Dela AI actions for "✦ Draw it with Dela AI")
- ai.credits.swimlane_change = 1 (Dela AI actions for each chat change)
- swimlane.max_lanes = 12, swimlane.max_stages = 20, swimlane.max_boxes = 80, swimlane.max_arrows = 120, swimlane.box_chars = 120
- Switch swimlane_editor, "Swimlane chart editor on Workflow documents (Dela AI draws it, chat and drag to change it)", set to "staff" for the admin test. Stacey checks it on the site, then opens it to everyone.

## Questions to make it better (acceleration mode: Claude's recommended answers)
1. Which documents get the chart? Workflows only. The document standard puts the swimlane on Workflows; SOPs, Playbooks and Policies are step lists or rules, not maps.
2. Does changing the chart rewrite the stages list? No. The chart and the list "Stages, handoffs, target times and linked SOPs" are separate. Dela AI reads the stages to draw; "Use my stages" redraws from them on request. Changing the chart never changes the stages, so nothing in the document changes behind the attorney's back.
3. What costs Dela AI actions? "✦ Draw it with Dela AI" uses 2, each chat change 1 (settings ai.credits.swimlane_create and ai.credits.swimlane_change). Hand edits, "Use my stages", undo, redo and the picture download are free. On the member's own AI key, none. These are proposed numbers, waiting for Stacey.
4. How do exports show it? "Web page" and "PDF": the chart as a picture drawn by the server (so it looks the same for everyone). "Word" and "Markdown": a table with one row per lane and one column per stage, each cell listing its boxes; decisions keep their question mark and attorney boxes add "(attorney decides)". "⤓ Download picture" gives a PNG for anything else.
5. Does the picture upload go away? No. It stays under "Attached pictures (N)" for firms that already have a chart in Visio or Lucidchart. In exports those pictures follow the chart under "Swimlane chart pictures".
6. Who gets it first? The switch goes to "staff" (Lawfecta Team only) for the admin test, then to everyone when Stacey says so.
7. Are the limits fixed? No, they are settings (above), changed in the admin area.
8. Is the chat checked for client information? Yes, the same check as every Dela AI helper; sensitive data is refused, never sent.
9. People's names in lanes? Never; roles only. Dela AI is told so, and the help article says so.
10. Open or closed by default? Open, remembered per document in the browser.
11. Does a chat change apply at once or wait for approval like suggested edits? At once, on the working draft, with "↶ Undo this" on the reply. The document still needs approval before the new chart is in use, as for any change.

## Success looks like
On Staging and then www.lawfecta.co, as the owner (stacey@lawfecta.com, Attorney workspace), in one new test Workflow document:
- The section "Swimlane chart" shows, folds and unfolds, and remembers it after a reload.
- "✦ Draw it with Dela AI" draws a sensible chart (lanes are roles, columns are stages) and uses 2 actions; asking before it replaces a chart.
- "Use my stages" draws from the stages for free.
- A chat change does what was asked and "↶ Undo this" takes it back.
- Dragging, "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect", "✎ Edit", "⚖ Attorney decides", "🗑 Delete", "↶ Undo" and "↷ Redo" all work, and the chart is still there after a reload.
- "Web page" export shows the chart as a picture; "Word" export has the lane by stage table; "⤓ Download picture" gives a PNG.
- Misuse: an SSN in the chat is refused and nothing is charged; an empty message sends nothing.
- The test document is deleted at the end.
The check prompt: docs/tests/step-126-swimlane-claude-prompt.md.
