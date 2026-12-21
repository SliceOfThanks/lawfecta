# Step 116: the profile form and the public page always match (two-way)

Stacey 2026-12-11: "anytime they edit the form fields or do the wysiwyg on the profile front end they match exactly and always reflect one another if changed and saved." This is the "2027: one profile" roadmap item, built now on her word.

## Who
Attorneys, freelancers and agencies with a public directory page, and the Lawfecta Team (Michelle) who corrects profiles inside DELA.

## What
- A change saved on the public page (the website's own editor) shows in the DELA profile form the next time the form opens.
- A change saved in the DELA form shows on the public page (step 115).
- Clearing a box in the DELA form and saving clears it on the public page.
- When the form opens and DELA has an empty box that the public page has filled, the box is filled from the public page.

## Where
Profile page (https://www.lawfecta.co/dela?tab=profile). Server: profileGet (reads the public page), the worker bdProfilePush (clears, then remembers what the public page holds). Database: member_profiles.bd_snapshot, migration 0266. Switch: profile_two_way.

## When
Each time the profile form opens, and each time a save reaches the public page.

## Why
One profile. Before this, an edit on the public page never came back, so the next save from DELA put older words back, and a cleared box stayed on the public page.

## How it works
DELA remembers what the public page held the last time the two were matched (the snapshot). When the form opens, DELA reads the public page. A box whose public page value differs from the snapshot was edited on the website, so DELA takes it. When a save is sent, a box that is empty in DELA and filled in the snapshot is sent empty. After the send, DELA reads the public page again and remembers it.

## How it could go wrong
- A save is still on its way to the public page when the form opens: nothing is read (the DELA change wins and arrives first).
- The website cannot be read: the form opens as saved, nothing changes.
- Rich text (bold, pictures) in DELA becomes plain words on the public page. A public page value that equals DELA's own plain words is never taken back, so formatting is not lost.
- A profile that never matched before (no snapshot): nothing in DELA is replaced. Only empty boxes are filled. This keeps what members typed, and keeps Stacey's rule that no existing public page changes until a save.
- A freelancer's phone, website, LinkedIn address and booking link are never read from or sent to the public page (step 67).
- The form is open in two tabs: the save checks the version, as before.
- The website ignores an empty value: the box stays on the public page. Only real use can show this (PILOT_CHECKS 116-2).
- A person with two workspaces: only the workspace that owns the public page reads and writes it.
- The photo and the categories keep their own rules (step 107, step 17); they are not part of this step.

## Questions to make it better (answered by Claude, acceleration mode)
1. Both sides were edited since the last match, which wins? The public page for the boxes edited there, DELA for the rest. A member who edits both at once in the same box sees the public page words when the form opens, and can change them.
2. A profile that was never matched: replace DELA with the public page? No. Fill empty boxes only. Members and Michelle decide by saving.
3. Who gets it first? The switch profile_two_way starts on "Access list" (the test accounts and the Lawfecta Team). Stacey sets it to "Everyone" after her check.
4. Tell the member when boxes were updated from the public page? Yes, one line at the top of the form naming the boxes.
