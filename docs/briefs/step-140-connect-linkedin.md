# Feature brief: Connect LinkedIn (the LinkedIn check passes by itself)

Step: 140   Spec references: 1A section 7 (profiles and verification), setting verify.freelancer_linkedin, Step 3 question 4 (Stacey 2026-11-04)
Status: questions answered by Claude in acceleration mode (Stacey chose "Connect LinkedIn button" on 2026-12-17)

## Who
Freelancers and agency people on every freelancer plan (Free, Plus, Pro, Business). The Lawfecta Team (reviewer and support roles) for the checks that still need a person.

## What
A freelancer passes the LinkedIn check without waiting for the Lawfecta Team. They press "Connect LinkedIn", sign in on LinkedIn's own page, and LinkedIn tells DELA the name on that account. When it matches the name on the DELA profile, the check passes at once. Done means: the profile shows "Verified" seconds after the member comes back from LinkedIn.

On 2026-12-17 eleven checks were waiting for the Team, the oldest for 13 days. Stacey asked for the checks to be approved automatically. An AI cannot read a LinkedIn profile (LinkedIn blocks automated visitors and its terms forbid it), so the proof comes from LinkedIn's own sign-in.

## Where
- DELA, Profile page (www.lawfecta.co/dela?tab=profile), the "LinkedIn check" card: the button "Connect LinkedIn", with the by-hand button kept under it.
- DELA, Home page, the "One thing left" card when the LinkedIn check is the next step: its button opens the "LinkedIn check" card.
- LinkedIn's sign-in page (linkedin.com), then back to www.lawfecta.co/dela.
- Admin area, Verification, "Freelancer LinkedIn checks": a check that came from a sign-in shows the name LinkedIn gave and why it needs a person.
- Notice and email "Your LinkedIn profile is checked" (the one sent today).

## When
It starts when the member presses "Connect LinkedIn". The sign-in must be finished within verify.linkedin_connect_minutes (15). It ends with one of: passed, sent to the Team, cancelled by the member, or expired.

## Why
Members are ready for matches the same day they sign up. The Team stops doing routine checks by eye. The proof is stronger than today's: the member has shown they can sign in to that LinkedIn account, which a pasted address never showed.

## How it could go wrong
- The names differ (married name, nickname, initials): the check is never refused by DELA. It goes to the Team's list with the name LinkedIn gave.
- One LinkedIn account used for two DELA members: the second one goes to the Team.
- The member cancels on LinkedIn, or LinkedIn refuses: nothing changes, and the card says so.
- The member takes too long, or opens an old link again: "That LinkedIn sign-in ran out", and they press the button again.
- A link made for one member is opened by another member: refused, because the sign-in is tied to the member who started it.
- Two clicks or the page loaded twice on the way back: the second answer is the same as the first, and one check is made.
- LinkedIn is down or the keys are missing: the card says to try again later or use the by-hand button, which still works.
- Too many tries in a day (verify.linkedin_connect_tries_per_day, 5): refused until tomorrow.
- The profile is on hold, closed, or the switch was turned off while the member was on LinkedIn: refused when they come back (permission is checked again at that moment).
- The member pastes another person's LinkedIn address and signs in to their own account: the name still has to match their DELA profile, and the sign-in account is remembered, so the address alone gains nothing.
- A test member: passes as before (step 95).

## Help article
"Pass the LinkedIn check with Connect LinkedIn" (freelancer, all plans, switch linkedin_connect). Hidden until the switch is on.

## Settings and switches it uses
- Switch linkedin_connect (new, off): shows the button.
- Switch freelancer_verification (existing): the LinkedIn check as a whole.
- Setting verify.linkedin_connect_minutes (new, 15): how long a sign-in may take.
- Setting verify.linkedin_connect_tries_per_day (new, 5): sign-ins a member may start in a day.
- Secrets LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET: entered by Stacey in Supabase. Without them the button answers "not ready yet".

## Questions to make it better
1. Does the LinkedIn sign-in replace the "verified badge" rule? Answer: yes, for a check that passes by sign-in. Signing in proves the member holds the account, which is stronger than a badge seen by eye. A check the Team does by hand still needs both ticks.
2. What happens when the names do not match? Answer: it goes to the Team with the LinkedIn name shown. DELA never refuses a member by itself.
3. Does the by-hand route stay? Answer: yes, as a smaller button, for members who cannot or will not sign in.
4. How close must the names be? Answer: the same last name (accents, capitals, hyphens and spaces ignored; one shared last name is enough when someone has two), and the same first name, a known short form (Joe and Joseph, Liz and Elizabeth), or one name starting with the other. Anything else goes to the Team.
5. What does DELA keep from LinkedIn? Answer: the name, and a scrambled form of the LinkedIn account number so the same account cannot pass for two members. No email, photo, password or access key is kept, and DELA asks LinkedIn only for the name.
6. Who gets it first? Answer: the switch ships off. Stacey sets it to "Access list" for her check, then "Everyone".
7. Do members who are already verified need to do anything? Answer: no.
8. Does the Home card get its own LinkedIn sign-in? Answer: no. Its button opens the "LinkedIn check" card on the Profile page, so there is one place to learn.
9. How many tries, and how long? Answer: 5 a day and 15 minutes, both settings.

## Success looks like
- Owner (Freelancer workspace): the "LinkedIn check" card shows "Connect LinkedIn" with the switch on and the old card with it off.
- A matching name passes at once, with the notice, and the Team's list does not get it.
- A name that differs lands in the admin area, Verification, with the LinkedIn name shown.
- Cancelling on LinkedIn, an expired sign-in and a second use of the same link each give their plain message and change nothing.
- The by-hand button still sends a check to the Team.

## AI review
Recorded at release.
