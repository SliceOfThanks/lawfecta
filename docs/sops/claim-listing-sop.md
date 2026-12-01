# SOP: Adding a new claim listing

Version 1 (draft), December 2026. Owner: Stacey (Lawfecta). Reviewed by: (name, date)

## 1. What this is about, in two minutes

**Lawfecta** is a website where small law firms find help with their office work. Attorneys post work ("gigs") and hire freelance paralegals, legal assistants and small support agencies to do it. **DELA** is the part of Lawfecta where that work happens.

**A claim listing** is a listing that the Lawfecta Team makes on the Lawfecta website for a real freelancer, agency or attorney who has not signed up yet. It uses only public facts (name, city, what they do). It sits on a special website plan:
- freelancers and agencies: plan **"Claim Listing"** (plan 6),
- attorneys: plan **"Attorney Claim Listing"** (plan 15).

**Claiming** is how that person makes the listing their own. They open the DELA claim page, click **"This is me, claim it"**, and type a 6-digit code that DELA emails to the address on the listing. Nobody else can claim it, because only that inbox gets the code. They need no password to claim.

**What the person gets when they claim:**
- Their website listing moves to the Free plan of their side.
- They get a 7-day trial of a paid plan: Pro for a freelancer, Attorney Pro for an attorney, Agency Business for an agency.
- DELA makes their profile from the listing, plus anything the team prepared and approved for them (section 5, step 3).
- They land in DELA's "Get started" path.

**Why we do it:** claim listings are how Lawfecta grows. Attorneys can find a freelancer who already has a profile. A freelancer who claims starts with a ready profile and a free trial, instead of an empty sign-up form.

## 2. When to use this SOP

Use it when you:
- add one new claim listing for a freelancer, an agency or an attorney,
- prepare a claim listing's profile (services, promotions, articles) before sending the link,
- send someone the link to claim their listing,
- check whether a listing was opened or claimed,
- take a listing down, or answer someone who asks to be removed.

Do not use it for members who signed up themselves. They are not claim listings.

## 3. Where things are

| What | Where |
|---|---|
| The website's admin area (Brilliant Directories) | The Lawfecta website's own admin login. This is where the listing itself is made. |
| DELA admin: Pipeline page | https://www.lawfecta.co/dela-admin?tab=pipeline (Lawfecta Team login needed) |
| DELA admin: Access list | https://www.lawfecta.co/dela-admin?tab=access (owner only) |
| The claim page, for one listing | https://www.lawfecta.co/claim?m=MEMBER (put the website member number in place of MEMBER) |
| A listing's profile address | https://www.lawfecta.co/profile?m=MEMBER. For a claim listing it opens the claim page. |

The Pipeline page has four cards about claim listings, from top to bottom: **"Listing batches"**, **"Claim links"**, **"Prepared listings"** and **"Profile links"**.

**Today (December 2026) two things are not fully open yet:**
- **The claim page is open only for member numbers on the access list.** The switch "Claim a listing on the DELA claim page" is set to the access list while we test, so every new claim listing must also be added to the access list (section 5, step 2). This step goes away when Stacey opens the switch to everyone.
- **"Listing batches" is switched off.** It makes many listings at once from a reviewed spreadsheet. It stays off until the lawyer's review. Until then, listings are made one by one on the website (section 5, step 1).

![The "Listing batches" card while it is switched off](images/claim-listing-batches.png)

## 4. Before you add a listing: check these first

1. **Only public facts.** Use what the person publishes themselves: their own website, LinkedIn, a bar directory, a staffing page. Write down where each fact came from. Never invent a qualification, a license, a price or a review.
2. **A real email address of the person.** The claim code goes only to the email on the listing. If you cannot find a real address, do not make the listing yet: nobody could claim it.
3. **Not a member already.** Search the website's members for the person's name and email. If the email already belongs to an account, the claim page stops and tells them to sign in to that account. Do not make a second listing.
4. **Not someone who asked to be removed.** DELA remembers everyone who clicked "Remove me". Section 5, step 4 catches this: DELA refuses the link with "taken down".
5. **No sensitive data, ever.** No Social Security numbers, ID numbers, account numbers, health information or passwords, and no client names.

## 5. How to add a new claim listing

### Step 1. Make the listing on the website

Make the listing in the website's admin area, or ask Stacey's website connector to do it. Use these values:

| Field | Freelancer | Agency | Attorney |
|---|---|---|---|
| Plan | "Claim Listing" (6) | "Claim Listing" (6) | "Attorney Claim Listing" (15) |
| Listing type | Individual | Company | Individual |
| Name | First and last name | The agency's name as company | First and last name, firm as company |
| Status | Active | Active | Active |
| Email | The person's real email | The agency's real email | The attorney's real email |
| City, state | From public sources | From public sources | From public sources |
| Welcome email | Do not send | Do not send | Do not send |

A ready prompt for the website connector (fill in the parts in capitals):

```
You are working on the Brilliant Directories website www.lawfecta.co (Lawfecta). Do only what is listed here and report back.

Create one new member with status "Active", with no welcome email sent:
- Name: FIRST LAST (for an agency: leave the name empty and put the agency name as company)
- Plan: "Claim Listing" (6) for a freelancer or an agency, "Attorney Claim Listing" (15) for an attorney
- Listing type: Individual (Company for an agency)
- Company: COMPANY OR FIRM (if any)
- City: CITY, state: STATE
- Email: EMAIL
- Description: ONE OR TWO PLAIN SENTENCES FROM PUBLIC FACTS

Do not touch: any other member, any plan's settings or prices, payment settings, email templates, widgets or pages.

Report back: the new member's number (user ID), name, plan, email, and the address of the listing's profile page.
```

**Write down the member number** the website gives the new listing (for example 9104). You need it in every step below.

### Step 2. Add the member number to the access list (only while the claim page is not open to everyone)

1. Go to https://www.lawfecta.co/dela-admin?tab=access and log in with your Lawfecta Team account (owner).
2. At the top of the page, in the card **"Add someone"**, type the member number in the first box ("BD member ID").
3. In the second box ("Note"), type "Claim listing:" and the person's name, for example "Claim listing: Sample Agency".
4. Click **"Add"**. The number appears in the list **"May open DELA"** below.

![The Access list page: "Add someone" at the top, "May open DELA" below](images/claim-access-list.png)

Skip this step once Stacey has set the switch "Claim a listing on the DELA claim page" to everyone. The note at the top of the "Claim links" card tells you which it is.

### Step 3 (optional, freelancers and agencies). Prepare the profile

A claim page looks much better with a real headline, services and a promotion. Without them, the page shows examples marked "Example" in the empty sections. Only an owner can prepare and approve.

1. Put what you found in a spreadsheet: one row per listing, with the member number and the facts (headline, summary, experience, skills, software, practice areas, services with prices, promotions, articles). Only public facts.
2. In ChatGPT or Claude, with the **Lawfecta Team connector** connected, upload the spreadsheet and ask: "Prepare the claim listings in this spreadsheet with claim_prepare_save. Use only facts from the sheet."
3. Go to https://www.lawfecta.co/dela-admin?tab=pipeline and scroll down to the card **"Prepared listings"**. The listing is there as "Draft, waiting for an owner".
4. Click **"Preview"** on its line. Below the table you see the listing exactly as the claim page will show it. Read every section. Is it true? Is it in plain words? Is there no contact detail and nothing invented?
5. If it is right, click **"Approve"**. The claim page shows it from now on. To hide it again, click **"Take back"**. To change it, ask the connector to save it again: it becomes a draft again and needs a new approval.

![The "Prepared listings" card: Preview, Approve and Take back](images/claim-prepared.png)

![The preview under the card, drawn the way the claim page draws it](images/claim-prepared-preview.png)

Attorney listings show a short card on the claim page, not a Talent profile. For an attorney, skip this step.

### Step 4. Make the private claim link

1. On the same Pipeline page, scroll up to the card **"Claim links"**.
2. In the box ("For example 709, 712"), type the member number. You can type several, separated by commas.
3. Click **"Make claim links"**.
4. Under the box, each number gets either:
   - a link (starting with www.lawfecta.co/claim?c=) and a **"Copy link"** button. Click "Copy link" and paste the link into your outreach email right away. **The link is shown only once.** If you lose it, make a new one: the new link replaces the old one.
   - or "no link" with the reason. See section 7.

![The "Claim links" card: a link made for 9104, and "no link" for 9105, which is not on a claim plan](images/claim-links.png)

Making a link is also the final check of steps 1 and 2. DELA asks the website about the member at that moment.

### Step 5. Look at the claim page yourself before you send anything

1. Scroll down to the card **"Profile links"**.
2. In the box next to **"Any member:"**, type the member number. A link appears (www.lawfecta.co/profile?m=...). Click it: the claim page opens in a new tab.
3. Check: the name and city are right, there is no email address or phone number on the page, and the prepared sections (if any) are there.

![The "Profile links" card: any member's link, and the list of every claim listing](images/claim-profile-links.png)

The list **"Claim listings"** in the same card shows every claim listing on the website, with **"Open"** and **"Copy link"**. This public link works too, but you cannot see whether it was opened. For outreach, use the private link from step 4.

### Step 6. Send the link from your own outreach email

DELA sends nothing to the person. Send the link from your own email or outreach tool, with a short, honest note: who you are, that Lawfecta made a listing from public information, and that they can claim it for free or ask to be removed.

For an attorney, also record the outreach. In the card **"Add attorneys"** on the Pipeline page, type the member number and click **"Add to the pipeline"**. Then use **"Record email"** on the attorney's line, so the team can see who was contacted and who is stuck.

### Step 7. Follow up

In the card **"Claim links"**, the table shows every link:
- **Opened**: when the person first opened the link ("Not yet" if never).
- **State**: "Waiting", "Claimed" with the date, or "Replaced or taken down".

Below it, **"Claimed listings"** shows each claim, whether it came from a link or from the listing page, and when the trial ends.

## 6. What the person sees

1. **The claim page.** "Claim your Lawfecta listing", their listing as attorneys will see it, and two buttons: **"This is me, claim it"** and **"Remove me"**. The email address is shown only in part (for example sa***@example.com).

![The claim page as the person sees it](images/claim-page-listing.png)

2. **The code.** DELA emails a 6-digit code. They type it under **"Code from the email"** and click **"Claim my listing"**. The code works for 15 minutes, with 5 tries. After 5 wrong tries they wait 30 minutes. "Send a new code" sends another one, at most once a minute.

![The code step](images/claim-page-code.png)

3. **Done.** "Your listing is yours", their plan and trial, and **"Choose a password"** so they can sign in to the website later. **"Skip for now"** is always there.

![After the claim](images/claim-page-claimed.png)

If they click **"Remove me"** instead (also with the code), the listing is taken off the website, and Lawfecta never lists them again.

## 7. When something goes wrong

**"Make claim links" says "no link":**

| Reason shown | What it means | What to do |
|---|---|---|
| not on a claim plan | The website listing is on another plan | Fix the plan on the website (step 1), then make the link again |
| not active on the website | The listing is not Active | Set it to Active on the website, if it should be |
| not on the website | No member has that number | Check the number the website reported |
| the website did not answer | The website was busy | Try again in a minute |
| already claimed | The person claimed it already | Nothing to do. They are a member now. |
| taken down | Taken down, or the person clicked "Remove me" | Do not list this person again |
| not a member number | Letters or a typo in the box | Type numbers only, separated by commas |

**The person says they did not get the code:** ask them to check their spam folder and to use "Send a new code". If the email on the listing is wrong, correct it on the website, then make a new claim link (step 4) and send it. The new link replaces the old one.

**The person says "This email address already belongs to another account":** they are already a member. Ask them to sign in to that account. Then take the claim listing down (below), so there are not two listings.

**Someone asks to be removed by email:** take the listing down on the website (set it to canceled, below) and confirm to them that it is done. They can also do it themselves with "Remove me" on the claim page.

**To take a listing down:** on the website, set the member's status to canceled. Never delete it: the record shows that we listed them and took them down. Any claim link for it stops working.

## 8. Rules that keep this safe

- Only public facts, with their source noted. Nothing invented: no license, qualification, review or price the person did not publish.
- Never put an email address or phone number in the description or in prepared sections. The claim page never shows them, and the description must not either.
- No sensitive data anywhere: no Social Security numbers, ID numbers, account numbers, health information, passwords or client names.
- One listing per person. Search before you make one.
- Never list someone again after they asked to be removed.
- A claim link is private. Send it only to the person's own email from the listing.
- Never delete a listing. Take it down (canceled).
- Only an owner makes claim links, approves prepared listings and adds to the access list. A team member with the "growth" role can see the Pipeline cards but cannot use these buttons.

## 9. Words used in this SOP

- **Claim listing**: a website listing the Lawfecta Team made from public facts, on plan 6 or 15, waiting for the person to claim it.
- **Claim**: the person proves the listing is theirs with the emailed code and takes it over.
- **Member number**: the website's number for a member (its "user ID").
- **Access list**: who may use DELA while a feature is not open to everyone.
- **Prepared listing**: profile sections the team wrote from public facts. They show on the claim page only after an owner approves them.
- **Team connector**: the Lawfecta Team's connection between ChatGPT or Claude and DELA.
- **Pipeline**: the admin page that tracks outreach to attorneys and claim listings.
