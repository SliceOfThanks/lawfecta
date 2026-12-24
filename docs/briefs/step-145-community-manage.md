# Step 145: Community discussions, managed (labels, pinning, closing, nested replies, images, the admin page, phones)

Stacey 2026-12-24, in her words: "can the admin 'pin' certain discussions to the top?", labels that "users be able to
filter by", "The ability to manage it and see very quickly in the back", "The admin should also be able to close a
thread", "being able to reply to a specific comment and have it nested", "comment and replies and nested replies
should be able to upload images", "Yes, they work" (the eight starting labels), "Ensure that the community section is
mobile responsive as well".

Mockup: docs/mockups/community/thread-replies-mockup.html (nested replies and a closed discussion).

## Who

- Members (attorneys, freelancers, agency owners and their teams) who read and write in Community.
- The Lawfecta Team, who keep it useful and safe.

## What

Inside the new Community (switch community_hub, step 144):

1. Labels. One list for all spaces, managed by the Lawfecta Team. A member picks one label when posting (optional) and
   filters a space by label. Starting list: Delegation, Working together, SOPs and processes, Hiring and gigs, Tools
   and software, Pricing and billing, Growing your business, Using Lawfecta.
2. Pinning. The Team pins a discussion to the top of its space ("Pinned" tag). At most community.pins_per_space.
3. Closing. The Team closes a discussion with a reason. It stays readable; nobody replies or edits. "Reopen discussion"
   undoes it. The buttons read "Close discussion" and "Reopen discussion".
4. Replies to a reply. Every reply has "Reply". Answers sit under the reply they answer, two levels deep. A reply to a
   nested reply stays on the second level and starts with the name of the member answered. Branches fold.
5. Images. JPG and PNG, on a new discussion, a reply and a nested reply. Hidden details in the file (such as where a
   photo was taken) are dropped. Stored privately; shown through links that last a few minutes, made only for a
   member who may read that space.
6. The admin page "Discussions" (admin area, menu group "Safety"): numbers, every discussion in one table with search
   and filters, and the actions: open, pin, close, change label, move to another space, remove and put back, read and
   clear earlier wording, and the label list.
7. Phones. Every Community screen and pop-up fits a phone's width.

## Where

- https://www.lawfecta.co/dela?tab=community (members)
- https://www.lawfecta.co/dela-admin?tab=discussions (the Lawfecta Team)

## When

Released behind community_hub, which is on for the Lawfecta Team and the access list. It reaches everyone when Stacey
opens that switch.

## Why

Stacey wants to manage discussions quickly from the back, keep the best ones on top, stop a thread that has run its
course, let members answer each other directly, and let them show an example.

## How it could go wrong

- An image shows a client's name. The notice sits at the button, the member ticks "This image shows no client or
  sensitive data" once per visit, anyone can report the post, and the Team removes a single image with a reason. A
  removed image is deleted from storage.
- A member floods a room with images. Limits per post, per day and per file are settings.
- A discussion is moved to a space its author cannot read. Refused.
- Someone replies to a closed discussion by calling the server directly. The server refuses.
- A label is hidden while discussions carry it. They keep it; it is no longer offered for new posts or in the filter.
- A member on hold uploads or replies. Refused, as for posts.
- A copied image link is passed on. It stops working after a few minutes.
- Earlier wording holds something that should not be kept. Clearing it is built and off (setting
  community.edits_clear): erasing kept words for good is Stacey's decision (AI review, issue 147). With the setting
  on, the Team clears it; the fact of the clearing is recorded in the audit log, the words are not.

## Questions to make it better (acceleration mode: Claude's answers)

1. One label or several per discussion? One.
2. One list for all spaces? Yes.
3. Is a label required? No.
4. How many pins per space? 3, a setting (community.pins_per_space).
5. Where do pinned discussions show first? In their space under "Latest". Other views show the "Pinned" tag only.
6. Who closes? The Lawfecta Team only. A solved discussion stays open unless closed.
7. How deep do replies nest? Two levels.
8. Order inside a branch? Oldest first.
9. Which image types? JPG and PNG. WebP is not accepted: the cleaner that drops hidden details reads only these two.
10. Image limits? 3 per post, 5 MB each, 20 a day per member. All settings.
11. Can a member remove their own image? Yes, while the discussion is open. It is deleted from storage.
12. Who moves a discussion? The Team only, and only to a space its author can read. The author is told.
13. Is anything deleted for good? No post is. "Remove" hides and keeps the record. A removed image is deleted from
    storage, as Stacey was told on 2026-12-23. Earlier wording is never deleted while the setting
    community.edits_clear is off; it starts off and waits for her words.
15. May a discussion with replies leave a private space? No, when another member replied: those replies were
    written for that space's readers only (AI review, issue 147).
16. How long does an image link work? 10 minutes, a setting (community.image_link_minutes). An image added and
    never posted is deleted after 24 hours, a setting (community.image_pending_hours).
14. Old replies? They stay first-level replies.
