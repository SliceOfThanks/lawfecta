-- Step 142: migration 0722 (help wave 84) must change the guide "editor-workspace" on the site, never skip it
-- quietly. On 2026-12-22 a read-only select on the site showed that the guide still held its text of 2026-12-11
-- (md5 280aaa5cf71f1b380c146de98ef2fc26), a text no seed names, so 0722 as first written would have left it alone.
-- tools/help_seed.py now names that text (SITE_BODIES, wave 84). This puts the guide on the site's text and checks
-- that 0722 changes it to the new one, that a second run changes nothing, and that a guide the Team saved is left
-- alone. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

create temp table w84 on commit drop as select md5(body) as new_md5, title, summary from help_articles where slug = 'editor-workspace';
select t_ok((select new_md5 from w84) <> '280aaa5cf71f1b380c146de98ef2fc26' and (select body from help_articles where slug = 'editor-workspace') like '%Finish this with Dela AI%',
  'after every migration, the guide has the step 142 text');

-- The site's text, as read on 2026-12-22. The history is append-only, so it takes a version number with no history yet
update help_articles set version = 50, updated_by = null, body = $site$## What this guide covers
How to move around a document with the outline, keep Ask Dela AI beside the page, and choose how much of the screen the document gets.

## What it is
A layout for an open document in your Library. The document is in the middle. **Outline** at the left lists its sections. **Ask Dela AI** at the right has three tabs: **Chat** (the chat about this document), **Review** (suggested edits and the check as someone new) and **Checklist** (the quality panel, with what must be fixed before approval, and its buttons). A line above the document shows where it stands: **Build**, **Review**, **Approve**, **Delegate**.

## Why you would use it
- You jump to a section with one click.
- You ask Dela AI about the document without leaving the page you are editing.
- You hide what you do not need and write with the whole screen.

## How to use it
1. Open your **Library** (https://www.lawfecta.co/dela?tab=library) and open a document.
2. Look at the line above the document. At the left it shows the four stages, and the stage your document is in is marked. At the right are three buttons: **Outline**, **Ask Dela AI** and **Full screen**.
3. In **Outline**, at the left of the page, click a section name. The page moves to that section. The section you are reading is marked as you scroll. A section with nothing in it says "Empty".
4. In **Ask Dela AI**, at the right of the page, the tab **Chat** is open. Type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one.
5. Click the tab **Review** to see the suggested edits that wait for you and the card **Can someone new follow this?**. A number on the tab says how many items wait.
6. Click the tab **Checklist** to see the quality panel: what is missing, what must be fixed before approval, and the buttons to save, send for review and approve. A number on the tab says how many items block approval.
7. Click **Outline** or **Ask Dela AI** in the line above the document to hide that part. Click it again to bring it back. This gives four ways to see the page: both, outline only, Ask Dela AI only, or the document alone.
8. Click **Full screen** to hide Dela AI's menus and give the document the whole screen. Click **Exit full screen**, or press Esc, to go back.

## The goal
You write and review in one place: the document in the middle, the map of it at the left, and Dela AI at the right when you want help.

## Use it to full capacity
- Dela AI remembers which parts you show, in this browser, for the next document you open.
- On a small screen, **Outline** and **Ask Dela AI** open over the document one at a time. Click **Close** in the part, or pick a section, to return to the document.
- A message you are typing to Dela AI stays in the box while you edit the document or look at the other tabs.
- With **Ask Dela AI** hidden, the quality panel and the card **Can someone new follow this?** show beside the document instead.
- Use the outline's "Empty" marks as a to-do list before you send the document for review.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. This holds in the document and in Ask Dela AI.
- The four stages show where the document stands. They do not approve anything. Approval is still the author's or a Library administrator's click on **Approve**.
- Hiding **Ask Dela AI** does not delete the conversation.

## If something goes wrong
- Your browser does not go to full screen: Dela AI still hides its menus around the document. Click **Exit full screen** to bring them back.
- The outline does not show: click **Outline** in the line above the document.
- Your changes were not saved: the page says so at the top, next to the document's version. Click **Save**.

## Related
- [Create a document](help:create-a-document)
- [Check a document's quality](help:quality-check)
- [Build a playbook with Dela AI, one question at a time](help:build-a-playbook-with-dela)
$site$ where slug = 'editor-workspace';
select t_ok(md5(body) = '280aaa5cf71f1b380c146de98ef2fc26', 'the guide is back on the site''s text') from help_articles where slug = 'editor-workspace';
\ir ../migrations/0722_help_chat_to_draft.sql
select t_ok(a.version = 51 and md5(a.body) = w.new_md5, '0722 changes the site''s text of "editor-workspace", never skips it') from help_articles a, w84 w where a.slug = 'editor-workspace';
select t_ok(exists (select 1 from help_article_versions where slug = 'editor-workspace' and version = 51 and action = 'saved'), 'and saves it in the history');
\ir ../migrations/0722_help_chat_to_draft.sql
select t_ok(a.version = 51 and md5(a.body) = w.new_md5 and (select count(*) from help_article_versions where slug = 'editor-workspace' and version > 51) = 0,
  'running 0722 twice changes nothing more') from help_articles a, w84 w where a.slug = 'editor-workspace';

-- A guide the Team saved in the admin Help tab is left alone, even with the site's text
update help_articles set version = 60, updated_by = (select id from people order by created_at limit 1), body = $site$## What this guide covers
How to move around a document with the outline, keep Ask Dela AI beside the page, and choose how much of the screen the document gets.

## What it is
A layout for an open document in your Library. The document is in the middle. **Outline** at the left lists its sections. **Ask Dela AI** at the right has three tabs: **Chat** (the chat about this document), **Review** (suggested edits and the check as someone new) and **Checklist** (the quality panel, with what must be fixed before approval, and its buttons). A line above the document shows where it stands: **Build**, **Review**, **Approve**, **Delegate**.

## Why you would use it
- You jump to a section with one click.
- You ask Dela AI about the document without leaving the page you are editing.
- You hide what you do not need and write with the whole screen.

## How to use it
1. Open your **Library** (https://www.lawfecta.co/dela?tab=library) and open a document.
2. Look at the line above the document. At the left it shows the four stages, and the stage your document is in is marked. At the right are three buttons: **Outline**, **Ask Dela AI** and **Full screen**.
3. In **Outline**, at the left of the page, click a section name. The page moves to that section. The section you are reading is marked as you scroll. A section with nothing in it says "Empty".
4. In **Ask Dela AI**, at the right of the page, the tab **Chat** is open. Type a question or a change you want and click **Send**. Dela AI proposes changes as suggestions. Nothing changes until you accept one.
5. Click the tab **Review** to see the suggested edits that wait for you and the card **Can someone new follow this?**. A number on the tab says how many items wait.
6. Click the tab **Checklist** to see the quality panel: what is missing, what must be fixed before approval, and the buttons to save, send for review and approve. A number on the tab says how many items block approval.
7. Click **Outline** or **Ask Dela AI** in the line above the document to hide that part. Click it again to bring it back. This gives four ways to see the page: both, outline only, Ask Dela AI only, or the document alone.
8. Click **Full screen** to hide Dela AI's menus and give the document the whole screen. Click **Exit full screen**, or press Esc, to go back.

## The goal
You write and review in one place: the document in the middle, the map of it at the left, and Dela AI at the right when you want help.

## Use it to full capacity
- Dela AI remembers which parts you show, in this browser, for the next document you open.
- On a small screen, **Outline** and **Ask Dela AI** open over the document one at a time. Click **Close** in the part, or pick a section, to return to the document.
- A message you are typing to Dela AI stays in the box while you edit the document or look at the other tabs.
- With **Ask Dela AI** hidden, the quality panel and the card **Can someone new follow this?** show beside the document instead.
- Use the outline's "Empty" marks as a to-do list before you send the document for review.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. This holds in the document and in Ask Dela AI.
- The four stages show where the document stands. They do not approve anything. Approval is still the author's or a Library administrator's click on **Approve**.
- Hiding **Ask Dela AI** does not delete the conversation.

## If something goes wrong
- Your browser does not go to full screen: Dela AI still hides its menus around the document. Click **Exit full screen** to bring them back.
- The outline does not show: click **Outline** in the line above the document.
- Your changes were not saved: the page says so at the top, next to the document's version. Click **Save**.

## Related
- [Create a document](help:create-a-document)
- [Check a document's quality](help:quality-check)
- [Build a playbook with Dela AI, one question at a time](help:build-a-playbook-with-dela)
$site$ where slug = 'editor-workspace';
\ir ../migrations/0722_help_chat_to_draft.sql
select t_ok((select count(*) from people) > 0 and version = 60 and md5(body) = '280aaa5cf71f1b380c146de98ef2fc26', '0722 leaves alone a guide the Team saved') from help_articles where slug = 'editor-workspace';

rollback;
