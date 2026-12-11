# Feature brief: four Library fixes

Step: 109e   Spec references: the new Library (step 109a, switch library_areas), Stacey's review of the bottom of the Library page as an attorney (2026-12-11)
Status: questions answered (acceleration mode, Stacey 2026-11-19: Claude answered its own questions with its recommended choice; Stacey can ask for a revision)

## Who
- Attorneys in the new Library (switch library_areas on): Library administrators (the owner and named administrators) for invitations and removing people; editors and administrators for "What am I missing?" and "Start a draft".
- The invited person: any logged-in Lawfecta member, on either side, whatever their own switches are. A freelancer can be invited as a viewer or commenter.
- All attorney plans. Seats come from the plan (att.team_seats); guest places from the setting playbooks.guests.

## What
1. "What am I missing?" suggests at most 5 documents (setting playbooks.suggest_missing_max).
2. Each suggestion has "Start a draft" for members who can edit. It opens DELA's drafting screen with "What would you like to document?" already filled in with the suggestion ("title: why"). Nothing is spent by the click; DELA drafts only when the member asks on that screen.
3. Library settings: "Invite someone" by email address or by a copied link replaces the "BD member ID" box. Waiting invitations are listed ("Invitations waiting") with "Copy invite link" and "Cancel invite". People are removed by person, with an in-page "Yes, remove" step (no browser pop-up).
4. One section open at a time at the bottom of the Library: "Recently deleted", "Recordings" and "What am I missing?" share one place; opening one closes the other; clicking the open one again closes it. The last answer is kept for the visit; "Ask again" asks for a fresh one.

Done looks like: an administrator invites a colleague with only their email address, the colleague accepts from the email or a copied link, and appears under "Library team".

## Where
- DELA, Library tab (new Library): the links under the list of playbooks; "Library settings" opens the "Library team" panel.
- The invitation email (sent through the mail adapter, notifications + send_email job) with the link /dela?tab=library&lib_invite=<token>.
- The "Library invitation" card at the top of the DELA page for the invited person (shown on whatever page they land on, above everything else).
- Notices to the inviter: "Your Library invitation was accepted" (in DELA and by email), "<name> declined your Library invitation" (in DELA).
- Server: migration 0245_library_invites.sql (table library_invites and functions dela_lib_*), routes /library/team, /library/invite, /library/invite/link, /library/invite/cancel, /library/invite/get, /library/invite/answer, /library/member/remove. The older /playbooks/team routes and dela_pb_team / dela_pb_team_set stay as they were.

## When
- An invitation starts when the administrator clicks "Send invite". It expires after library.invite_days (14) days, when it is canceled, or when someone accepts or declines it.
- The link works once. "Copy invite link" on a waiting invitation makes a new link; the earlier one stops working.
- Sending again to an address that has a waiting invitation replaces that invitation's link and expiry and emails it again (no second invitation).
- If the invited person is not logged in, the token is kept in the browser tab (sessionStorage) and the card shows after they log in and come back to DELA.

## Why
- Attorneys do not know what a website member number is; an email address is all they have. This was the main blocker to adding colleagues.
- Colleagues without a Lawfecta account can be invited and create a free account, which grows membership.
- Five suggestions each with a one-click start turn "What am I missing?" into new playbooks instead of a list to read.
- One section at a time keeps the bottom of the page short and predictable.

## How it could go wrong
- The link is forwarded to the wrong person: it works once for the first logged-in member who accepts. The administrator is told who accepted (by name) and can remove them at once. Recorded as the owner's decision (question 1).
- Inviting more people than the plan allows: waiting invitations count toward seats and guest places, and seats are checked again at the moment of accepting. A full Library refuses the accept ("no_seat" / "no_guest_place") and the invitation stays waiting.
- Spam or abuse: at most library.invites_waiting_max (10) invitations wait at once per Library; only administrators send; the email says who invited and that it can be ignored.
- Two clicks or two people: an advisory lock per Library on every team change; the invitation row is locked while answering; accepting twice by the same person answers ok + duplicate; a second person gets "invite_used".
- Token guessing: 32 random bytes, only a hash kept in library_invites. The token is in the email link (as with past-client review links) and in the answer to the administrator who made it.
- Expired, canceled, used, own Library, already a member: each has its own plain message.
- Old browser code: the older team routes and functions still work; with library_areas off the old drawer shows exactly as before, and the new administrator routes answer not_available.
- Sensitive data: an invitation holds only an email address and a role. The email holds names, the firm name, the role and the link.

## Help article
- New: "Invite someone to your Library" (docs/help/articles/attorney/invite-someone-to-your-library.md), audience attorney, all plans, switch library_areas, wave 12 (seed 0246_help_library_invites.sql).
- Revised: "Who can see and edit your Library" (library-roles, wave 3, revised 12): step 2 now describes Invite someone, with the member ID way kept for Libraries without it.

## Settings and switches it uses
- playbooks.suggest_missing_max = 5 (kept between 1 and 8 by the server)
- library.invite_days = 14
- library.invites_waiting_max = 10
- att.team_seats (plan feature) and playbooks.guests (existing)
- Switch library_areas (the administrator's routes and screens). Opening and answering an invitation is not behind a switch.

## Questions to make it better
1. Must the person who accepts use the same email address the invitation was sent to? Answer (Stacey 2026-12-11, owner's decision): no. The link works once for the first logged-in member who accepts; the administrator is told who accepted and can remove them.
2. How many suggestions? Answer: 5, as a setting (playbooks.suggest_missing_max).
3. Should "Start a draft" call DELA at once? Answer: no. It opens the drafting screen with the box filled in and waits for the member to click "Next"; nothing is spent by the click.
4. Should waiting invitations hold a seat or guest place? Answer: yes, so a Library never ends up over its plan. Seats are checked again when someone accepts.
5. How long does a link work, and how many may wait? Answer: 14 days; at most 10 waiting per Library (settings).
6. What happens when an administrator sends to the same address again? Answer: the same invitation gets a new link and expiry and the email is sent again; the earlier link stops working.
7. Can an administrator copy the link of an invitation already waiting? Answer: yes, "Copy invite link" makes a new link (only a hash is stored, so the old one cannot be shown again), and the earlier link stops working.
8. How is a role changed? Answer: remove and invite again for this release (the list has Remove only).
9. Confirm before removing? Answer: yes, an in-page "Yes, remove" / "Keep" step, never a browser pop-up.
10. Does "What am I missing?" call DELA every time it opens? Answer: no, the answer is kept for the visit per Library; "Ask again" asks for a fresh one.

## Success looks like
- Attorney (administrator, new Library): "What am I missing?" shows at most 5 suggestions, each with "Start a draft"; "Start a draft" opens "What would you like to document?" filled in; Recordings and "What am I missing?" are never open together; reopening shows the same answer.
- Attorney: Library settings shows "Invite someone", "Email address", "Role", "Send invite"; no "BD member ID". A bad address shows "That does not look like an email address."; a sent invitation shows "Invitation sent to <email>." with "Copy invite link", and "Invitations waiting"; "Cancel invite" removes the row; "Remove" then "Yes, remove" removes a person.
- Invited member: the link shows the "Library invitation" card; "Accept" gives "You now have access" and opens the Library; the address no longer has lib_invite; the same link again says "This invitation was already used."
- Check the results: the administrator sees the "Your Library invitation was accepted" notice.
