# Feature brief: Member Vault in Community

Step: 147 (Community rebuild, Release 3a)   Spec references: docs/briefs/community-hub-plan.md ("One vault page, two possible sources", Release 3), docs/mockups/community/community-interactive-mockups.html (the "Member Vault" page), docs/audits/community-2026-12/AUDIT.md
Status: questions answered (acceleration mode: Claude's answers, below), built, waiting for Stacey's agent check

Stacey's decision (community-hub-plan.md, decision 2): "Member Vault: Baseline.is embeds now, one for attorneys and one for freelancers and agencies. Later Lawfecta's own Brilliant Directories plugin takes Baseline's place and is added by shortcode. Plan for both."

## Who
- Attorneys, on every plan: the attorney vault, in the Attorney workspace.
- Freelancers, agency owners and agency team members, on every plan: the freelancer and agency vault, in the Freelancer workspace.
- A member with both workspaces sees the vault of the workspace they are in. The two vaults never mix.
- The Lawfecta Team: sets up both vaults in the admin area (owner and the support role change them; the reviewer role reads), and can look at both vaults in Community.

## What
- Members get one more link in the row of links in Community, "Member Vault", and a "Member Vault" card on the Overview with "Open vault". The page shows the vault of their workspace inside the Dela AI page.
- While a vault has no source, or is turned off, the page says "Coming soon" in the mockup's design (the bar that says who the vault is for, the headline and the four tiles). There is never an empty or broken frame.
- When a vault is on, its content loads in a frame with a title, the line "Loading your vault...", a notice with "Try again" and "Open in a new tab" when loading takes too long, and a line under the frame with "Reload the vault".
- The Lawfecta Team gets a page "Member Vault" in the admin area with one card for each vault: the source, the Baseline embed code, the Lawfecta website page (for later), and on or off.
- Done for a member: they open "Member Vault" and see their own vault. Done for the Team: paste the embed code once, look at the vault, turn it on.

## Where
- Member: https://www.lawfecta.co/dela?tab=community, the link "Member Vault" (last in the row, after "Events") and the "Member Vault" card on the Overview, right column, under "Upcoming event".
- Team: https://www.lawfecta.co/dela-admin?tab=vault, in the left menu under "SAFETY", the line "Member Vault" under "Discussions".
- Help Center: the article "Member Vault: your member benefits in Community".
- No email and no notification in this release.

## When
- It starts when the Team turns on the switch community_vault (the new Community, community_hub, must be on too).
- A vault shows its content from the moment the Team clicks "Turn on for members" on its card, and goes back to "Coming soon" with "Turn off".
- No deadlines and no reminders.

## Why
- Member benefits are a reason to keep a membership. They belong where members already go to talk to each other.
- Two vaults keep each audience's benefits relevant, and keep attorney offers away from freelancers and the reverse.
- The source is a setting, so the move from Baseline to Lawfecta's own website plugin needs no release.

## How the embed code is accepted safely (the decision)
An embed code is HTML that someone pasted. Dela AI never writes pasted HTML or script into its page. Instead:
1. The admin page sends the pasted text to the server once. The server (supabase/functions/api/app.ts, vaultEmbed) reads out one address: the src of the first iframe in the code, or else the src of the first script. A bare address that starts with https:// is accepted too. From a script tag it also keeps the plain data- values (short names, plain letters and digits), because script embeds usually carry their id there. Everything else in the code is dropped: other tags, styles, event handlers such as onload, inline script.
2. The database decides (dela_admin_vault_save). The address must start with https://, hold no spaces, quotes, port or login, and be at most 600 characters. Its host must be on the list in the setting community.vault_hosts. The list starts with "baseline.is" and "*.baseline.is" (any name under baseline.is). A host that is not on the list is refused and named in the message. javascript:, data: and http: addresses are refused.
3. Only the address, its kind (frame or script) and the data- values are stored (table community_vaults). The embed code itself is not stored and is not written to a log. The audit record holds the address cut at "?" so a key in the address does not land in the audit log.
4. The member's browser gets the address only from GET /community/vault, after the server has worked out the member's workspace. The rules are checked again at that moment: if the host was taken off the list later, the vault goes back to "Coming soon".
5. The member page shows a frame address in an iframe with a sandbox (scripts, forms, pop-ups and downloads allowed; moving the whole Dela AI page to another address is not), a title, and referrerpolicy "strict-origin". A script embed gets a small page that Dela AI builds itself inside a sandboxed frame that has no access to the Dela AI page or the member's login; that page holds only the script's address and the data- values.
6. A vault that is on must always have a source that works. Turning on a vault with no source is refused, and so is removing the source of a vault that is on.

## The source adapter, and the path from Baseline to the website plugin
Each vault has a source type:
- "baseline" (now): the address taken from the Baseline embed code, as above.
- "site_page" (later): a page of the Lawfecta website that holds Stacey's Brilliant Directories plugin by shortcode. Only the path is stored (for example /member-vault-attorneys). The host always comes from the setting site.url, so the frame can show only www.lawfecta.co. This type is behind its own setting, community.vault_site_page, which is off.

Both sources of a vault are kept side by side, so the Team can switch and switch back. The migration path, with no code change:
1. Stacey's plugin is ready. She creates two website pages, one for each vault, each holding the plugin's shortcode for that audience. Each page must be limited to its own audience by the website's member plans, because the member's browser loads the page directly with the member's own login.
2. In the admin area, Settings, turn on "A Member Vault may show a page of the Lawfecta website".
3. On the admin page "Member Vault", type each page's path under "Lawfecta website page" and click "Save page".
4. Under "Source", choose "Lawfecta website page" and click "Use this source". Look at the vault in Community.
5. If something is wrong, choose "Baseline embed" and click "Use this source": the Baseline address is still there.
6. When Baseline is no longer needed, click "Remove address" on each card and take its hosts off community.vault_hosts.
To check before the plugin page exists: the website's pages show the site's own header and menu inside the frame. The plugin page should use a bare page layout (no header, no footer), and the website must allow itself to be framed by its own pages. Both are checked at step 1 of the path, on the real page.

## How it could go wrong
- A freelancer asks for the attorney vault (or the reverse) by calling the API with preview=attorney: the server ignores preview for anyone who is not on the Lawfecta Team and answers with the member's own vault only. Tested both ways.
- A member with both workspaces: the vault follows the workspace of the request. A closed workspace gets "not found".
- A member calls the Team routes (GET /admin/vaults, POST /admin/vaults/save): refused with 403. A reviewer on the Team can read and cannot save.
- An embed code from another host, a javascript: or data: address, an address with a port, a login or a quote, a bare script with no address: refused, nothing saved, the message says why.
- An embed code with onload handlers or inline script around a good address: only the address is kept; the rest never reaches a page.
- The Team removes a host from the list after a vault was saved: the vault shows "Coming soon" and the admin card says "Its host is not on the list".
- The setting community.vault_hosts is damaged (not a list): no host is allowed, every vault shows "Coming soon".
- The vault's host is down or slow: after community.vault_wait_seconds the page offers "Try again" and "Open in a new tab". A browser cannot tell Dela AI that a frame from another website failed, so "Reload the vault" and "Open in a new tab" always show under the frame.
- The source refuses to be shown in a frame (its own security headers): the frame stays empty. "Open in a new tab" still works. This must be checked with the real Baseline codes.
- The Dela AI server does not answer: "The Member Vault could not load just now." with "Try again". No frame is drawn.
- Two Team members save at the same time: the last save wins, both are in the audit record. A save that changes nothing writes no audit line.
- The switch is off: no link, no card, and GET /community/vault answers "off" without any source.
- A website page path with a host in it, with "..", or with a query: refused.
- Sensitive data: members type nothing into Dela AI on this page. The help article tells them to check which website a form inside the vault belongs to.

## Help article
"Member Vault: your member benefits in Community" (docs/help/articles/everyone/community-vault.md): audience everyone, all plans, switch community_vault, screen community, help wave 102 (supabase/migrations/0799_help_community_vault.sql). Its two pictures show the link and the "Coming soon" page, because no vault has a source yet. Take them again with tools/help_shots.mjs when the first vault is on.

## Settings and switches it uses
- Switch community_vault (new, off): "Member Vault in Community: one vault for attorneys, one for freelancers and agencies (step 147). Needs the new Community (community_hub) on." Gate: Stacey's agent check of step 147, then her word.
- Switch community_hub (step 144): must be on too.
- community.vault_hosts (new, proposed): ["baseline.is", "*.baseline.is"], the hosts an embed code may come from.
- community.vault_site_page (new, proposed, off): a Member Vault may show a page of the Lawfecta website.
- community.vault_height_px (new, proposed): 900, the height of the frame on a wide screen. On a small screen the frame is never taller than the screen.
- community.vault_wait_seconds (new, proposed): 12, the wait before "The vault is taking longer than usual to load."
- site.url (existing): the website's address, used for the "site_page" source.
No price, fee or plan limit is involved.

## Questions to make it better (acceleration mode: Claude's answers)
1. Who on the Lawfecta Team may change a vault? Answer: the owner and the support role. The reviewer role can read the page. It follows the other Community admin pages.
2. Where does the admin page go? Answer: a new page "Member Vault" in the admin menu under "SAFETY", right under "Discussions", so the Community pages of the admin area sit together.
3. Is the pasted embed code stored? Answer: no. Only the address inside it (and plain data- values of a script embed). Nothing else of the code can ever reach a member's page, and there is nothing to clean later.
4. Which hosts are allowed at the start? Answer: baseline.is and any name under it. The list is a setting, so the Team can add the exact host when the real codes arrive, with no release.
5. Should a script embed be supported, or only an iframe? Answer: both. Baseline's embed format could not be read from this build (its documentation was not reachable), so the vault takes "an iframe address or a script address on an allowed host". The script runs only inside a sandboxed frame.
6. What do members see before a vault is ready? Answer: the mockup's vault page (bar, headline, four tiles) with "Coming soon", and the line "Coming soon. The Lawfecta Team is setting up this vault. Your member benefits will show here when it is ready."
7. Can the Team look at a vault before members do? Answer: yes. In Community, "Member Vault", the Team gets the buttons "Attorney vault" and "Freelancer vault" and sees a saved source even while the vault is off, with a line saying that members still see "Coming soon".
8. Does each vault have its own on and off, on top of the switch? Answer: yes ("Turn on for members", "Turn off"). The switch opens the feature; each vault opens when its content is ready.
9. May a vault be on without a source? Answer: no. It is refused, so "on" always means members see content.
10. How tall is the frame? Answer: community.vault_height_px (900) on a wide screen, and never taller than the screen on a phone, so the page itself still scrolls.
11. A separate link for each vault in the row? Answer: no, one link "Member Vault", as in the mockups. The server picks the vault.
12. Does the vault page count views or clicks? Answer: not in this release. Nothing is recorded about what a member opens inside the vault.
13. How is the later website page limited to its audience? Answer: Dela AI sends the page's address only to the right workspace, and the website page itself must be limited by the website's member plans. Both are needed; the second is Stacey's when she makes the pages.

## What remains to confirm when the real Baseline codes arrive
- The exact host or hosts in the codes. If one is not under baseline.is, add it to community.vault_hosts (admin area, Settings).
- Whether the code is an iframe or a script, and that the vault shows in the frame on the site (Baseline must allow being framed by www.lawfecta.co).
- That "Open in a new tab" opens the same content, and whether that address should be shared at all (it is the public embed address).
- Whether Baseline's embed needs anything the sandbox does not allow (for example its own sign-in).
- The right height (community.vault_height_px).
- New pictures for the help article with real content.

## Success looks like
- With community_vault off, Community looks exactly as before (browser test).
- An attorney sees "Attorney Member Vault", a freelancer and an agency owner see "Freelancer Member Vault", each with "Coming soon" until its vault is on.
- The owner sees both vaults with the buttons "Attorney vault" and "Freelancer vault".
- On the admin page "Member Vault": an embed code from another host and a javascript: address are refused with a clear message; "Turn on for members" is refused while there is no source.
- After the real codes are saved and turned on: each member sees their own vault's content in the frame and never the other one.
- Every new screen fits a 390 wide screen with no sideways scroll.
The check file is docs/tests/step-147-community-vault-chatgpt-prompt.md (a draft until the switch is on for the Lawfecta Team and the test accounts).
