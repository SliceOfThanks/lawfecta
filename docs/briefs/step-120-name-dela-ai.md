# Feature brief: the name people read is "Dela AI"

Step: 120   Spec references: none (a naming change, Stacey 2026-12-11)
Status: questions answered, built

Stacey 2026-12-11: "Everywhere it says DELA on the website should say Dela AI so they know what it is." And: "there are other chats building so ensure you build on a new branch and do not collide."

## Who
Every member (attorneys, freelancers, agency owners and team members, every plan), visitors on the public pages, and the Lawfecta Team in the admin area.

## What
Wherever a person reads the product's name, it reads "Dela AI". A new member sees from the name alone that the product is an AI product. Done means: no screen, email, notice, help article, pricing widget or AI answer shows the old name on its own.

## Where
- The member app at https://www.lawfecta.co/dela (every page, button, hint and message), the admin area at https://www.lawfecta.co/dela-admin, the claim, invite, refer and security pages.
- Emails and notices (subjects and text), agreements and documents written from now on, the sender name of emails ("Lawfecta Dela AI").
- The Help Center inside Dela AI: all 106 articles.
- The pricing widgets, and the two words the app and admin widgets show when the code cannot load.
- The connector for ChatGPT and Claude (its name and descriptions), and the instructions the AI gets, so its answers use the new name.

## When
At release, for everyone at once. Nothing ends it.

## Why
Members and prospects did not know what "DELA" was. "Dela AI" says it. One name everywhere also keeps the help articles, the screens and the emails in step.

## How it could go wrong
- A name in code is changed by mistake (a database function, a widget name, a link) and something breaks. Guard: the change is made by a script (tools/name_on_screen.py) that changes text only, never comments or names in code; the counts of code names are compared before and after; all tests run.
- "Dela AI's AI" or "Dela AI AI". Guard: the script turns "DELA's AI" and "DELA AI" into the name alone, and a search for doubles runs after it.
- Another chat adds a screen that says the old name. Guard: a rule in tools/rules_check.py (name-dela-ai) and a database test (supabase/tests/name_dela_ai_test.sql) fail until the text says "Dela AI".
- A member's own words are changed. Guard: the database change touches settings, switches, help articles, notices and database functions only. Documents, messages, profiles, posts, agreements and signatures keep their words. A message notice, which quotes a member, keeps its words.
- A label gets longer and wraps or is cut. Guard: screens checked at wide and narrow width after the change.
- The website's own pages (menu items, page titles outside Dela AI) still say the old name. Those are in Brilliant Directories, not in this code: Stacey gets a connector prompt for them.
- A help article was edited by hand in the admin area. On the site none was (0 with an editor recorded), so every article takes the new name; each gets a line in its history.

## Help article
No new article. Every article is revised by the same rule (the old name becomes "Dela AI"). "What Dela AI is and how it works" (what-is-dela) explains the name. No switch.

## Settings and switches it uses
No number is read or changed. Wording of settings changes (labels, notes, units) and four text values: data.notice_text, data.notice_text_sensitive, emergency.message, email.from_name and mcp.name (the last two become "Lawfecta Dela AI"). No switch: this is wording, and a switch would need every text twice.

## Questions to make it better
Asked of Stacey in the chat, 2026-12-11:
1. How far should the change go? Answer (Stacey): every mention. "Ask Dela AI", "Dela AI actions", "Dela AI is writing...". Clumsy doubles are smoothed.
2. How is the name written? Answer (Stacey): "Dela AI".
3. Does the admin area change too? Answer (Stacey): yes.

Answered by Claude (acceleration mode):
4. A switch? No. It is wording only.
5. What keeps the old word? Names in code (dela_ functions, DELA-App and the other widget names, file names, links such as /dela, setting and switch keys, connector tool names), code comments, the two database project names, the "DELA health report" issue on GitHub, old briefs, reports, old check files and STATUS history.
6. Doubles: "DELA's AI", "DELA's own AI" and "DELA AI" become "Dela AI". "DELA's" becomes "Dela AI's". The card "Which AI DELA uses" becomes "Which AI model Dela AI uses".
7. Notices already in members' lists? Changed, so the list reads the same as the screens. A message notice keeps its words because it quotes a member.
8. History tables (audit log, settings history, releases, decision log, health runs)? Not changed. They record what was true then.
9. The email sender name? "Lawfecta Dela AI".
10. The explanation "AI Delegation Center" on the first screen? Kept: it says what the name stands for.
11. The outside knowledge base (HelpCrunch)? The copy in exports/helpcrunch gets the same change, and the hand-off gives the one rule to apply there.

## Success looks like
- tools/name_on_screen.py --check finds nothing; all database, server and browser tests pass.
- The owner (stacey@lawfecta.com) sees "Dela AI" in the menu ("Ask Dela AI"), the sidebar box ("Dela AI actions"), Settings, the Help Center and the admin area, in both workspaces, and nothing is cut off.
- The check file: docs/tests/step-120-name-dela-ai-chatgpt-prompt.md (owner login only).

## AI review (issue 55, 2026-12-11) and what was done
The reviewers saw only part of the change (it is large), so some points are questions about files they did not get.
- Must fix (Tests): "the migration was renumbered, and nothing shows it works on a fresh database". The migration was never on the site under its first number; it was only renamed to 0300 so it runs after other chats' migrations. The database tests build a fresh database with the old wording and run it. Added to supabase/tests/name_dela_ai_test.sql: the migration runs a second time and changes nothing (no audit line, no settings history, no new help version, no function changed), a message notice that quotes a member keeps its words, and another notice is renamed.
- Should fix (Tests): "the rule and the script have no tests". They have: tests/rules_test.py, test_name_dela_ai (the reviewer did not get that file). Fixed from the same point: the badge "Dela AI RECORDER" now reads "Dela AI Recorder".
- Should fix (Tests, Payments): two places find a line by its words ("Dela AI is checking", " Dela AI actions this month."). Both the text and the search changed together, in the same file, and the browser suites usage-test and workspace-test that cover them pass. The check file step 5 sends one message.
- Should fix (Data): a database function replaced with an older copy. The migration reads each function as it is in the database at that moment and changes words only, so no older copy can come back.
- Worth knowing (Data): notices and settings history. Notices in members' lists are renamed on purpose (answer 7). The audit log, settings history and the other history tables are not touched. A changed setting text is written to the audit log by the existing trigger.
- Worth knowing (Tests): a Team member can type the old name into a guide in the admin area. Not changed in this step. The database test would then fail in GitHub Tests, which names the article; the Team fixes the word in the admin area.
- Security, Payments: no problems found.
