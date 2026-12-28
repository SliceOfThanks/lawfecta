# Hand-off: claim listings through the Lawfecta Team connector

Written 2026-12-28. Checked against the code and the live settings on that day.

## What it is

The Lawfecta Team connector lets Stacey and Michelle create claim listings on Lawfecta (www.lawfecta.co) from a spreadsheet, inside a Claude chat. It covers attorneys, freelancers and agencies.

A claim listing is a profile Lawfecta makes for someone from public facts. The person later claims it with a private link and it becomes their own account.

The connector never contacts anyone. A person sends the outreach from their own tool.

## Who can use it

- Stacey (owner).
- Michelle (the team role "Growth").
- Nobody else. Every call checks the role again at that moment.

## What is on today

| Item | State on 2026-12-28 |
|---|---|
| Lawfecta Team connector | On, Lawfecta Team only |
| Creating claim listings | On |
| The claim page (claiming with an emailed code) | On |
| Growth may create, correct, take down, make links and write sections | Yes |
| Listings are created at once after the check | Yes |
| Profile sections show on the claim page at once | Yes |
| Claim plan numbers | Freelancer 6, Attorney 15, Agency 16 |

## How the three kinds differ

| | Attorney | Freelancer | Agency |
|---|---|---|---|
| Value in the "kind" column | attorney | freelancer | agency |
| Name needed | First and last name | First and last name | Company name |
| Website claim plan | 15 | 6 | 16 |
| Profile sections written by the team | No. An attorney listing shows no Talent profile. | Yes | Yes |
| Joins the attorney pipeline | Yes, as "Listing built" | No | No |
| Trial after claiming (7 days, then Free) | Attorney Pro | Pro | Agency Business |

## The sheet

One row per person or firm, with exactly these 12 columns:

`kind,first_name,last_name,company,city,state,country,website,category,description,source_url,email`

| Column | Rule |
|---|---|
| kind | freelancer, attorney or agency |
| first_name, last_name | Required for an attorney and a freelancer |
| company | Required for an agency. Optional for the others. |
| city | Free text |
| state | Required. Two letters, for example TX. |
| country | Two letters. Empty means US. |
| website | Optional. Must start with https:// |
| category | Optional. Must be one of the website's existing top categories, by name. Dela AI never makes a new category. |
| description | Optional. At most 500 characters. No contact details. |
| source_url | Required. The public page the facts came from. Must start with https:// |
| email | Required on every row. It is where the claim code is sent. |

Template: docs/templates/claim-listings-sheet.csv

## What makes a row fail

- A column that is not one of the 12 (a phone number or a bar number, for example).
- A kind other than freelancer, attorney or agency.
- A missing name, state, source link or email.
- A website or source link that does not start with https://
- A description over 500 characters, or one that holds contact details.
- A bar number, an SSN or a password anywhere in the row.
- A category that is not a top category on the website.

## What counts as a duplicate

- The same website as a row in this sheet or an earlier one.
- The same name and state.
- The same email.
- An email that already belongs to a Dela AI member.
- A person or firm that asked not to be listed.

Two people at one firm share a website, so the second one comes back as a duplicate. To list both, give each row its own page as the website (for example each person's profile page on the firm's site), or leave the website empty on the second row.

## Limits

| Limit | Number |
|---|---|
| Rows in one sheet | 50 |
| Listings created in one day, whole team | 100 |
| Claim links in one call | 50 |
| Listings in one profile sections call | 50 |
| Services per listing | 8 |
| Promotions per listing | 3 |
| Articles per listing | 3 |
| Items in a list (skills, software, practice areas) | 25 |
| Headline | 160 characters |
| Summary, experience | 4,000 characters each |
| Education | 2,000 characters |
| Article text | 6,000 characters |
| Connector calls per minute | 60 |

A sheet whose ready rows would take the day past 100 is not started. It waits on the Pipeline page (https://www.lawfecta.co/dela-admin?tab=pipeline) under "Listing batches". Open it the next day and click "Create these listings". Do not upload the same sheet again: its rows would come back as duplicates.

## Before you start

- The Lawfecta Team connector is connected in your Claude. Its address is on the Pipeline page (https://www.lawfecta.co/dela-admin?tab=pipeline), with a "Copy" button.
- The sheet is saved as a CSV with the 12 columns and no more than 50 rows.
- Stay in one Claude chat for all the steps below, so Claude keeps the batch and the member numbers.

## The steps, with the exact prompts

### Step 1: upload the sheet

Attach the CSV to a new Claude chat and paste:

```
Use the Lawfecta Team connector. The attached CSV is a completed claim listings sheet.

Call claim_batch_check once with every row of the CSV: one object per row, the column names as keys, empty cells left out. Do not add, rename or drop a column, and do not change any value. Set the note to today's date and the file name. Make up a unique request_id and tell me what it is.

Then tell me: the batch ID, how many rows are ready, how many have problems and how many are duplicates, and a table of every row that was not ready with its row number, name and problem in the tool's own words.

Do not fix or resend any row yourself. Do not call any other tool yet.
```

What happens: Dela AI checks every row and starts creating the ready ones on the website, about eight at a time. Rows with a problem are not created.

### Step 2: confirm the listings were created

Wait two minutes, then paste:

```
Call claim_batch_status with the batch ID from the last step.

Give me a table of every row: row number, name, kind, status (created, failed, invalid or duplicate), website member number and the listing's address. If any row is still waiting to be created, say so and stop, and I will ask again in a minute.
```

Repeat it until no row is waiting. A sheet of 50 takes a few minutes.

### Step 3: fix the rows that came back with a problem

Correct those rows in the sheet, save them as a new CSV that holds only the corrected rows, and run Step 1 and Step 2 again with that file in the same chat. Rows already created must not be in the new file.

### Step 4: write the profile sections (freelancers and agencies only)

Skip this step for attorney listings. Paste:

```
For every freelancer and agency listing created in this chat, first call claim_listing_read to see what the listing has now.

Then write its profile sections using only facts in that listing's CSV row and facts I give you in this chat. Write in plain words, as the person would describe their own work. Never invent a qualification, a license, a review, a price or a client. Leave out contact details and client names. If the facts support only a headline and a summary, write only those.

Save them with claim_prepare_save, with a unique request_id. Skip attorney listings.

Then show me a table: website member number, name, which sections were saved, and any listing that was refused with the reason.
```

Sections the connector takes: headline, summary, experience, education, skills, software, practice_areas, services, promotions, articles.

The 12 columns hold enough for a headline and a summary. For services with prices, skills or experience, give Claude those facts in the chat or attach a second sheet with them, and say which listing each belongs to.

The sections show on the claim page at once. When the person claims, the sections become their own profile.

### Step 5: make the claim links

Paste:

```
Call claim_links_make for the website member number of every listing created in this chat, at most 50 in one call.

Give me a table I can copy into a spreadsheet: website member number, name, kind and the claim link. The links are shown only once, so show every one in full.
```

Copy the table into your outreach sheet straight away. The connector cannot show a link a second time. Making a new link for a listing switches the old one off.

### Step 6: send the outreach yourself

Send the emails from your own tool, with each person's claim link. The connector sends nothing.

### Step 7: record the outreach (attorneys only)

Only attorney listings are in the pipeline. After the emails are sent, paste this, and change "Instantly" if you sent from another tool:

```
Call outreach_mark for the website member numbers of the attorney listings created in this chat: kind "emailed", tool "Instantly", sent today, with a unique request_id and the note "First claim email". Then tell me how many were recorded.
```

For a later follow-up, use the same prompt with kind "follow_up".

### Step 8: check what happened

Paste any of these in the same chat or a new one:

```
Call claim_links_status and show me which claim links were opened, which listings were claimed, and each claimed listing's trial.
```

```
Call team_activity for today and show me the list: time, website member number, what happened and who did it.
```

## Correcting and taking down a listing

Both work only on a listing Dela AI created, and only until it is claimed.

To correct a name, company, city, state, website or short description, paste a prompt like this one, with the real name and the real change:

```
Call claim_listing_fix for the listing of Dana Sample created in this chat and change the city to Houston. Then call claim_listing_read and show me the listing.
```

To take a listing down when the person asks:

```
Call claim_listing_remove for the listing of Dana Sample created in this chat, with the reason "Asked not to be listed". Confirm it was taken down.
```

Taking down hides the listing on the website. Nothing is deleted. Dela AI remembers the person, so a later sheet cannot list them again.

Michelle can also edit a listing on the website: sign in to the Brilliant Directories admin and use "login as member" on the listing. Edits made there skip Dela AI's checks, so never put a phone number, a bar number or any sensitive data in a listing that way.

## What the person sees when they claim

1. They open the private link from the outreach email. It opens the claim page on Lawfecta (www.lawfecta.co).
2. They ask for a code. It goes to the email on the listing and works for 15 minutes.
3. After 5 wrong codes there is a 30 minute wait. A new code can be asked for after 60 seconds.
4. They choose a password within 30 minutes.
5. They start on the Free plan with a 7-day trial: Attorney Pro for an attorney, Pro for a freelancer, Agency Business for an agency. After the trial they are on Free.
6. The listing is theirs. The team's tools no longer change it.

## What the connector cannot do

- Send an email, a message or a post.
- Create a listing without an email address.
- Show a listing's email or phone to Claude.
- Show a claim link a second time.
- Change or take down a listing after it is claimed.
- Change a listing Dela AI did not create.
- Make a new category.
- Delete a listing.
- Write profile sections for an attorney listing.
- Put a freelancer or an agency in the attorney pipeline.
- Make a listing searchable. Claim listings open by direct link only.

## Messages you may see

| Message | What to do |
|---|---|
| "That is more rows than one batch takes." | Split the sheet into files of 50 rows or fewer. |
| "Every row needs an email address." | Add the email to the row and upload that row again. |
| "Columns Dela AI does not take: ..." | Remove those columns from the sheet. |
| "Already in this batch or an earlier one ..." | The person is already listed, or shares a website with someone who is. |
| "This person or firm asked not to be listed." | Leave them out. |
| "A DELA member already has this email address." | They already have an account. Leave them out. |
| "That listing has been claimed." | It belongs to the member now. Nothing to do. |
| "Attorney listings do not show a Talent profile, so there is nothing to prepare." | Skip profile sections for attorneys. |
| "Creating claim listings is switched off." | An owner turns it on in the admin area, under Switches. |

## Not tested for this document

The facts above come from the code and the live settings. No listing was created while writing it.
