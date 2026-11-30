# Onboarding review, attorney: run 1 (2026-11-30)

Not part of the prompt. Run by Claude in the desktop app's browser as a new attorney (member 715). 22 of 23 steps PASS; step 21 failed because the account was not on the test list yet (it is now), so its license waited for the Lawfecta Team as a real member's would. 22 suggested changes.

## Checked against the code and the database
- Item 4 (the box was rewritten to "[social security number redacted]"): DELA has no code that rewrites what a member types. The words do not exist anywhere in the repository. The test agent's own browser tool removed the number it was typing. DELA's refusal message was correct. Nothing to fix in DELA.
- Step 21: the account was signed up with another address than the listed one. Listed now, until 2026-12-14.

## Fixed in the release after this report (batch 1)
- 3: DELA no longer asks for the firm's name, city or state in its follow-up questions, and puts them to the attorney as "you".
- 6: the last screen says "Firm basics" and adds the line "Firm details for paid work ... Asked at your first agreement." with the label "Later".
- 7: one sentence for the license rule on screen 1, the last screen, "What happens next?" and Home: before you post a gig, write to a freelancer or book a call.
- 11: in the window "Add your bar license" the line about what is wrong goes under its box, the box is marked for screen readers, the cursor is put in it, and the line clears when the box is changed.
- 12 (second half): after "Send for the check" a message says it was sent and how long the check usually takes.
- 16: a chosen tool or hours button carries a check mark, not only a color.
- 17: the step row shows a check mark and the word "done" on the screens behind you (all three paths).

## To do next (batch 2), each needs more than wording
- 5: write the first document after the tool readings finish (or after a minute), and say on the last screen when a tool's help pages could not be found.
- 9: the three starter tasks drawn from the firm's practice areas and tools.
- 10: the first document's gaps (empty Roles, "Attorney decides" on the wrong rows, the menu path placeholder). Overlaps step 102.
- 13: the firm profile for documents uses the same tag pickers as "Get started"; a pasted tool goes under its own group; "Describe your firm" takes the text from screen 2; fewer roles ticked for a small firm.
- 14 and 15: the "Support" button and the chat bubble cover the bottom menu on narrow screens, and an empty band sits above the top bar. Both floating buttons are the website's own add-ons; needs a look at how DELA can make room or hide them.
- 1: the round button shows the first letter of the email until the website knows the name.
- 12 (first half): "One thing left" sits seventh on Home.
- 8: "playbook", "SOP" and "document" for the same thing.
- 18, 19, 21: the missing-task line far from the button; small tick boxes for team roles; the Subscription page does not say who pays the 5% or of what.
- R1: a "Skip to content" link; one picture-only button with no name.

## Not changed, with the reason
- 20 (turn http into https by itself): DELA refuses an http address on purpose and says to use https. Left as it is.

## The website's own pages (a prompt for Stacey's website connector)
- 2: the pop-up after sign-up says "CHECK YOUR EMAIL NOW" while its button continues without the email.
- 22: the sign-up page does not say what the free plan includes, and its third tick box talks about billing.
