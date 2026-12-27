-- Step 122d: the article "Build a playbook with Dela AI, one question at a time" on a site where step 120 renamed its text.
-- Written by hand (not by tools/help_seed.py). Waves 40 (0370) and 41 (0381) replace the article only where it still has
-- the text it was seeded with. On the site, step 120 (0300) had rewritten that text with the name "Dela AI" and saved it as
-- version 2, so both waves left it alone and the Help Center kept the wording from before step 122. This puts the text of
-- wave 41 in place only where the article holds exactly that renamed text (its md5), so an article the Team changed in
-- the admin Help tab is still left alone. Additive; running it again changes nothing.

create or replace function dela_help_122d_text() returns int language plpgsql security definer set search_path = public, extensions, pg_temp as $fn$
declare n int;
begin
  update help_articles a set title = 'Build a playbook with Dela AI, one question at a time', summary = 'Tell Dela AI what you want written down. It asks about what is missing, one question at a time, and you can click "Generate playbook now" whenever you like.', body = '## What this guide covers
How to turn a task into a playbook by talking it through with Dela AI, and how to generate the playbook at any point.

## What it is
A conversation in Ask Dela AI. You describe a task your firm does. Dela AI first finds out what you want: to write down how your firm does the work today, to design a new process, or to improve one you have. Then it walks through the work the way a new person would meet it: what starts it, what is needed, who does each step, which tool is used, what gets decided, what can go wrong and what done looks like. It asks one question at a time and picks each question from what you told it. A card at the right, **Your playbook so far**, shows which parts of a complete playbook Dela AI has, what is still to confirm and which rules to keep in mind.

## Why you would use it
- A playbook written from one sentence has holes. A few short answers fill them.
- You do not fill in a form. Most answers are a few words or one click.
- You are never held up. **Generate playbook now** works from the first answer on.

## How to use it
1. Open **Ask Dela AI** (https://www.lawfecta.co/dela?tab=delegate).
2. In the message box in the middle of the page, type the task you want written down. For example: "I want a playbook for how we close a matter." Click **Send**.
3. Read Dela AI''s answer. It says what it understood and ends with one question. The card **Dela AI''s question** under the answer repeats the question and shows suggested answers. Click one to put it in the message box, or type your own, then click **Send**. Every question also offers **Not sure**, **Skip for now**, **Not applicable** and **Show me an example**.
4. When the work happens on a screen, Dela AI offers ways to show it under **Show Dela AI instead of typing**: **Record my screen**, **Upload screenshots**, **Import from Scribe**, **Talk**, or **Paste a tool''s help link**. Use one, or keep typing.
5. When you name a tool Dela AI has no help pages for, a card shows under the answer. Its name starts with **Add the tech tools you use for this** and ends with the kind of document, for example "playbook" or "workflow". Paste the link to the tool''s help center and click **Read this link**. If you do not have the link, click **Find it for me**: Dela AI searches the web for the tool''s help center and reads it. The button says how many Dela AI actions it uses before you click. Click **Hide** at the top right of the card to fold it to one line, and **Show** to open it again. Where the card has a search box, you can also choose your tools yourself: type a name in the box and click a match, or pick one from the list under it, where your firm''s tools come first. For a tool that is not listed, type its name and click **Add tool**. A tool you choose is put in the message box as a sentence; nothing is sent until you click **Send**.
6. Look at the card **Your playbook so far** at the right of the page. It shows from Dela AI''s first answer on. Each part says "Dela AI has this" or "Not yet". A part that does not fit your task says "Does not apply". Under the title the card says what you are doing, for example "Writing down how your firm does it today". **Focus** names the kind of work Dela AI is concentrating on; click **Change** next to it to pick another and click **Use this focus**. **Rules to keep in mind** lists each rule as "Confirmed by you" or "Attorney to verify". **Still to confirm** lists what Dela AI does not know yet.
7. Click **Generate playbook now** whenever you are ready. The button is under Dela AI''s newest answer and at the bottom of the card. Dela AI writes the playbook and opens the draft in your Library. This takes about a minute.

## The goal
A draft playbook in your Library that already names your tools, who does each step, what the attorney decides and what done looks like. You review it and approve it there. Nothing is approved or shared from the chat.

## Use it to full capacity
- Answer in your own words. Dela AI asks about what you left vague, so a short honest answer is enough.
- If Dela AI got something wrong, click **Correct Dela AI''s understanding** under its answer and say what is different.
- Click **Not sure** when you do not know an answer. Dela AI keeps the point under **Still to confirm** and marks it "To confirm" in the draft, so nothing is guessed.
- Every few answers Dela AI sums up what it has and what is still to confirm. Read it and correct anything that is off.
- Tell Dela AI which state or states your firm practises in. It asks once when it does not know, because rules differ by state.
- When a rule may apply to the work, Dela AI recommends it, names its source and asks you to confirm. A rule you confirm is written into the playbook at the step it governs. A rule you have not confirmed shows in the draft as "Attorney to verify".
- Paste the help link of a tool Dela AI does not know. The tool joins your firm''s tools, Dela AI reads its public help pages, and the steps of your playbook name the real menus.
- Generate early if you are short on time. Parts Dela AI did not get show in the draft''s quality panel, and you can add them there later.
- A question Dela AI asks to complete your playbook does not count as a Dela AI action, up to a limit in each chat and each month. Writing the playbook counts as it always has. You still need at least one Dela AI action left for Dela AI to answer at all.

## Rules and common mistakes
- Never enter sensitive data: SSNs or ITINs, government ID numbers, financial account numbers, health information, biometric data, or logins and passwords. Describe the process with made-up examples.
- Dela AI does not write the full playbook in the chat. The button writes it, so it goes through your firm''s document standard and its checks.
- A help link must be a public help or support page. A page behind a login is refused.
- Dela AI does not decide which rules apply to your firm, and it does not state a legal deadline on its own. You confirm each rule. Check the source before you rely on it.
- **Find it for me** uses a Dela AI action when Dela AI finds the tool''s help site. A search that finds nothing uses none. Some help sites do not let automatic readers in: the action is still used, the card lists the tool under "Cannot be read automatically", and the Lawfecta Team adds what Dela AI needs to know about it. With your own AI key, the search runs on your key and uses no Dela AI actions.
- **Focus** decides which of Lawfecta''s guidance Dela AI uses. A marketing playbook uses marketing guidance only. If the focus is wrong, change it before you go on.
- The first playbook asks for your firm profile once. Dela AI takes you to that form, and when you save it, Dela AI writes your playbook from the conversation.

## If something goes wrong
- A page headed "One thing first: your firm profile" opens when you click **Generate playbook now**: choose your firm size, fill in what you know and click **Save and continue**. Dela AI then writes your playbook from the conversation and opens the draft. **Back to the conversation** at the top returns to the chat without writing anything.
- A message that your Library is full, or that your Dela AI actions are used up: the page says what your plan includes and how to get more.
- **Find it for me** says it could not find the tool''s help center: paste the link to the help center and click **Read this link**. No Dela AI action was used.
- Dela AI asks about something you already said: click **Correct Dela AI''s understanding** and say so, or click **Generate playbook now**.

## Related
- [Create a document](help:create-a-document)
- [Record a process](help:record-a-process)
- [Import from Scribe](help:import-from-scribe)
- [Your firm''s tools](help:your-firms-tools)
- [Check a document''s quality](help:quality-check)
', version = a.version + 1, last_checked = current_date, updated_at = now()
  where a.slug = 'build-a-playbook-with-dela' and md5(a.body) = '3f77c43163187bd0c1f3518d6ac063fc';
  get diagnostics n = row_count;
  if n > 0 then
    insert into help_article_versions (slug, version, snapshot, action)
    select a.slug, a.version, dela_help_row(a), 'saved' from help_articles a where a.slug = 'build-a-playbook-with-dela' on conflict do nothing;
  end if;
  return n;
end $fn$;
revoke all on function dela_help_122d_text() from public, anon, authenticated;

select dela_help_122d_text();
