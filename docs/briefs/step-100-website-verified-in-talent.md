# Feature brief: members marked verified on the website show in Talent

Step: 100   Spec references: step 20 (match-ready), step 82c (claim listings), step 90 (member move), dela_talent_shown (migration 0160)
Status: questions answered (Stacey 2026-11-30), approved to build

## Who
The Lawfecta Team (owner), who creates or imports members in Brilliant Directories and marks them verified there. Freelancers and agencies who are imported. Attorneys searching Talent.

## What
Stacey adds members on the website (by hand or by the website's import), marks the ones she has checked as verified in the website's admin area, and they show in Talent without first opening DELA.
Done looks like: member 707 (Corrin Swintosky, Pro) is marked verified on the website and shows in Talent within the hour.

## Where
Website admin area (the member's verified mark). DELA: Talent search, the profile page, Services and Promotions pages (all use dela_talent_shown). Admin area: a "Website members" list showing who was picked up and why someone was not.

## When
A job reads the website's members on a schedule (and on a "Read now" button). A member marked verified is picked up; a member un-marked, canceled or put on hold leaves Talent at the next read.

## Why
Today Talent shows only people who opened DELA, filled the DELA profile, passed the team's LinkedIn check and confirmed availability (12 people on 2026-11-30). Members imported straight into the website (706 to 709) are unknown to DELA. Stacey has many already-verified members to import and needs them findable at once.

## How it could go wrong
- An unverified member shows: only the website's verified mark counts, read at the moment of the job; the plan must be one of the listed freelancer or agency plans.
- A claim listing shows in Talent: claim plans are excluded unless Stacey says otherwise (question 2).
- A thin profile (no services, no availability) is invited to work and never answers: question 3.
- Duplicate person: matched by website member number, then by email without regard to capitals.
- The website is slow or down: the last good copy is kept.
- The member later opens DELA: their imported details become their DELA profile; nothing is made twice.

## Help article
"How members marked verified on the website appear in Talent" (Lawfecta Team only).

## Settings and switches it uses
- New switch website_verified_talent, off until Stacey approves.
- New settings: talent.website_verified_field (which website field means verified), talent.website_verified_plans (website plan numbers that may show), sync minutes.

## Questions to make it better
1. Which mark on the website means verified? (For example the member's "Verified" setting in the website admin area.)
2. Should a verified member on a Claim Listing plan (like 709 Rashida Forbes) show in Talent, or only on their own direct link?
3. A verified member who has never opened DELA has no confirmed availability. Show them anyway with "Availability not confirmed", or show them only after they confirm?
4. Attorneys (like 706 Eric Ramos) do not appear in Talent. Should the verified mark also count as their bar license check in DELA?

## Stacey's answers (2026-11-30)
1. Verified means **the member's own Verified setting in the website admin area**.
2. Claim listings: **No, direct link only.** A verified member on a claim plan does not show in Talent.
3. A verified member who never opened DELA: **show them**, with "Availability not confirmed yet". Attorneys can still invite them.
4. Attorneys: **"Attorneys shouldn't ever appear in Talent, they are not talent. If they are verified then their gigs can be posted."** So the website's Verified mark counts as the attorney's verification in DELA: a verified attorney may post gigs (and everything else a verified bar license allows). Attorneys never show in Talent.

## Success looks like
- Owner: marks 707 verified on the website, clicks "Read now"; 707 shows in Talent.
- Owner: removes the mark; 707 leaves Talent at the next read.
- Attorney: finds 707 in Talent and opens the profile; no contact details or last name shown beyond the usual rules.
- An unverified member and a claim listing (per answer 2) do not show.
