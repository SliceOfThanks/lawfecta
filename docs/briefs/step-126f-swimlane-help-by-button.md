# Feature brief: step 126f, the swimlane chart help article, button by button

Step: 126f   Spec references: Stacey's words of 2026-12-21 (below); docs/briefs/step-126-swimlane-editor.md, docs/briefs/step-126e-swimlane-third-check.md and docs/briefs/step-134-sop-one-document.md (what each button does); docs/help/TEMPLATE.md and docs/help/EVALUATION.md (the article form)
Status: built in acceleration mode (Stacey 2026-11-19); Stacey said "Go build it" on 2026-12-21.

Asked by Stacey 2026-12-21, after she tested the swimlane chart on an SOP:
1. "Tested it and it works well. Ensure in the help center that we have it neatly organized and very clear and informative, but keep it succinct and use bullets as needed to explain what each of these buttons does, why they use it, when they use it, and what they use it for."
2. With a screenshot of the chart's button rows: "add this image into the help center above the section for visual."
3. "I do not want you to add any other pictures except the one I sent to the help center."
4. "Go build it"

## Who
- Attorneys, firm owners and firm staff on every attorney plan (att_free, att_plus, att_pro, att_business) who draw or change the swimlane chart on an SOP or a Workflow in the Library (Library role Editor or Administrator).
- People who can only read a document see the chart, "Chart as a list", "⤓ Download picture" and "⛶ Full screen", with no buttons that change it. The article says so in one line.
- Freelancers never see the article: its audience is attorney only.

## What
A rewrite of the Help Center article "Draw and change a swimlane chart" (slug swimlane-chart, docs/help/articles/attorney/swimlane-chart.md), with the same title in the same place. Its button part follows the screen from top to bottom, one bullet per button: what it does, then when and why to use it.
1. The first row: "✦ Draw it with Dela AI"; on an SOP "Use my steps", which reads "Update from my steps" once the chart has boxes; on a Workflow "Use my stages".
2. The second row, in its four groups:
   - "+ Lane", "+ Stage", "+ Box", "◇ Decision", "→ Connect": add to the chart.
   - "✎ Edit", "⚖ Attorney decides", "🗑 Delete": change the box or arrow you clicked.
   - "↶ Undo", "↷ Redo": take back or bring back a change.
   - "⤓ Download picture", "⛶ Full screen": share the chart, or give it the whole window.
3. Under the chart: "Change the chart with Dela AI" with "Send", and "↶ Undo this" on each answer; "Chart as a list"; "Attached pictures".
4. The heading: "Show" and "Hide". Then what works without a button (dragging, double-clicking, the blue dot) in three short bullets.
5. Stacey's picture (docs/images/help/swimlane-chart/1.png, 1112 x 378, only buttons, no names or client data) sits right above the button part, as she sent it, with no marks. One line under it says why a button is grey. No other picture.
6. About 15% shorter than the current article (2,056 words before, 1,742 after, counted the same way), with the buttons easy to find. It keeps the Help Center's sections (docs/help/TEMPLATE.md), each shorter, and every rule and limit.
Done looks like: a member finds the one button they need in a few seconds and knows when to use it.

## Where
- The Help Center inside Dela AI: "Help" at the bottom of the left menu on https://www.lawfecta.co/dela, or straight to https://www.lawfecta.co/dela?tab=help&article=swimlane-chart.
- The screen it describes: the Library (https://www.lawfecta.co/dela?tab=library), an SOP or a Workflow, the section "Swimlane chart".
- The outside HelpCrunch Help Center, through the hand-off document docs/handoff/release-step126f-swimlane-help.md.
- Files: the article, the picture, migration 0710_help_swimlane_buttons.sql, the wave 83 line in tools/help_seed.py, and a new GIVEN list in tools/help_shots.mjs.

## When
- The article shows to every attorney while the switch swimlane_editor is on. It is at "everyone" (Stacey 2026-12-18), so the new text reaches every attorney as soon as the release is live.
- Release order: after step 130f is live (Stacey 2026-12-21), merge the live version into this branch, then GitHub Tests, the AI review, and Stacey's go.
- At that release: the change log entry (the switch is on for everyone) and the hand-off document for HelpCrunch, with the old and new wording and the picture.

## Why
- The current article explains the buttons inside one long numbered step. A member who needs one button has to read the whole step to find it.
- Stacey's test showed the chart works. Members now need to find one button fast and know when to use it, in the order the screen shows them.
- For Lawfecta: more attorneys finish a chart that matches the work, so more SOPs and Workflows are ready to hand to a new team member or a freelancer, with fewer questions to the Lawfecta Team.

## How it could go wrong
- **A button name differs from the screen.** tools/help_seed.py checks every bold name in "How to use it" against the app code. Each name is copied from app/dela-app.js and checked on a rendered screen.
- **A number typed by hand.** Every cost and limit is a placeholder read from settings, such as {num:ai.credits.swimlane_create}.
- **The picture does not load.** Help Center pictures load from the code store of the live version, so this is a code release, even though no screen or server code changes.
- **The picture falls behind the screen.** It shows the cost line of 2026-12-21 (setting ai.credits.swimlane_create) and an SOP's "Update from my steps". The article's words follow the settings, but the picture keeps that day's screen. If the setting or a button changes, Stacey sends a new picture for the same file.
- **tools/help_shots.mjs overwrites the picture.** It goes in the new GIVEN list, which the script never retakes, and stays out of SHOTS. tools/help_seed.py accepts a picture listed there.
- **Another chat takes the same numbers.** This step takes help wave 83 and migration 0710_help_swimlane_buttons.sql. Wave 81 and 0705 belong to step 130f; wave 82 and 0706 to 0708 belong to step 143. The chats were told.
- **The revision lands on a different text.** The migration changes the article only if it is exactly as wave 76 left it (an article the Team changed in the admin Help tab is left alone). The release step then checks that the article is version 4 with the new text, and stops if it is not.
- **The shorter article drops something members need.** The cut takes repeats and long sentences. Every rule, limit and screen message stays.
- **The HelpCrunch copy cannot be built.** tools/helpcrunch_export.py stops on any number it has no value for, and on guides with no place in its SECTIONS list. This step adds the seven swimlane numbers to docs/help/helpcrunch/numbers.json, each read from the site's settings on 2026-12-21. It does not edit tools/helpcrunch_export.py, which the Playbooks chat (step 131) changes; the HelpCrunch copy of this one article is made with the tool's own functions instead. The whole export still stops on other chats' guides, which is theirs to map.
- **The article reaches freelancers.** Its audience stays attorney only.

## Help article
"Draw and change a swimlane chart" (docs/help/articles/attorney/swimlane-chart.md, slug swimlane-chart): audience attorney, every attorney plan, switch swimlane_editor, screen library; category Attorney FAQs, section "Dela AI: Library and documents". Same title, slug and place in the order. Made in wave 47 and revised in waves 52 and 76; this step revises it in help wave 83 (migration 0710_help_swimlane_buttons.sql). The hand-off document docs/handoff/release-step126f-swimlane-help.md gives each change as the old and the new wording, and the picture with its GitHub link, for HelpCrunch.

## Settings and switches it uses
No new settings, switches or business numbers. The article reads its numbers from ai.credits.swimlane_create, ai.credits.swimlane_change, swimlane.max_lanes, swimlane.max_stages, swimlane.max_boxes, swimlane.max_arrows and swimlane.box_chars. The switch swimlane_editor shows and hides it, as before.

## Questions to make it better
1. Keep the title "Draw and change a swimlane chart"?
   Answer (Claude, acceleration mode): Yes, the same title and place, so links and the outside Help Center stay the same.
2. SOP or Workflow first?
   Answer (Claude, acceleration mode): SOP first, with the Workflow difference in one line where it differs ("Use my stages"), because members now make SOPs more than Workflows.
3. A numbered picture made by the picture tool, or Stacey's picture as it is?
   Answer (Claude, acceleration mode): Stacey's picture as it is, with no marks (her words of 2026-12-21).
4. Explain the grey buttons?
   Answer (Claude, acceleration mode): Yes, in one line under the picture, because the picture shows "✎ Edit", "⚖ Attorney decides", "🗑 Delete" and "↷ Redo" in grey.
5. One bullet per button, or a table?
   Answer (Claude, acceleration mode): One bullet per button, as Stacey asked for bullets.

## Success looks like
- Every button on the screen has one bullet, in the screen's order, checked against app/dela-app.js and a rendered screen.
- The article is about 15% shorter than the current one (2,056 words before, 1,742 after, counted the same way). The independent review of the screen code (14 points, 13 confirmed and used) added the missing grey buttons, what "Use my steps" draws, and four answers in "If something goes wrong".
- python3 tools/help_seed.py --check passes, and tools/rules_check.py finds nothing.
- In the Help Center (https://www.lawfecta.co/dela?tab=help&article=swimlane-chart), Stacey's picture shows right above the button part, and the article has no other picture.
- The migration changes only the text wave 76 left; the release step stops if the article did not change.
- The hand-off document lists every change word for word, with the picture.
- The check, as the owner only: in the Attorney workspace the article shows with the picture above the buttons; in the Freelancer workspace the Help Center does not list it.
