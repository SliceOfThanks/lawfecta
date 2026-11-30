You are working on the Brilliant Directories website www.lawfecta.co (Lawfecta). Do only what is listed here and report back.

1. Create a new page:
   - Page name: Claim your listing
   - Address (URL): claim
   - Who can see it: everyone (no login needed)
   - Not in any menu, and set to noindex (hidden from search engines)
   - Page content: only the widget DELA-Claim, placed with [widget=DELA-Claim]
   (Stacey adds the DELA-Claim widget code herself before this step. If the widget does not exist yet, stop and say so.)

2. On the member profile page template (the page that shows one member's listing), place the widget DELA-ClaimButton near the top of the listing, under the member's name. It shows only on listings on the plans "Claim Listing" (6) and "Attorney Claim Listing" (15). (Stacey adds the DELA-ClaimButton widget code herself first. If it does not exist yet, stop and say so.)
   Then tell me: inside a widget on the member profile page, what is the PHP variable that holds the member being shown, and what are its keys for the member number and the plan number? (For example $user['user_id'] and $user['subscription_id'].)

3. Developer Hub, the API key DELA uses: check its permissions. It must be allowed to read members (user get) and change members (user update), including the fields subscription_id, active and password. Turn on any that are off. Do not create a new key and do not change the key itself.

4. Create three test members, all with "Active" status, and with no welcome email sent:
   - Test Claim Freelancer: plan "Claim Listing" (6), listing type Individual, city Austin, state TX, email: Stacey's own email address with +claimfl added before the @ (Stacey will tell you her address)
   - Test Claim Attorney: plan "Attorney Claim Listing" (15), listing type Individual, company "Test Claim Law", city Dallas, state TX, email: Stacey's own email address with +claimat added before the @ (Stacey will tell you her address)
   - Test Claim Agency: plan "Claim Listing" (6), listing type Company, company "Test Claim Agency", city Houston, state TX, email: Stacey's own email address with +claimag added before the @ (Stacey will tell you her address)
   Give each a short description: "Test listing for the DELA claim page. Not a real person."

Do not touch: any other member, any plan's settings or prices, payment settings, email templates, or any other page.

Report back:
- The page address you created and whether the widget is on it
- Where you placed DELA-ClaimButton, and the PHP variable and keys from step 2
- The API key permissions before and after
- The three test members' member numbers (user IDs), plans and emails
