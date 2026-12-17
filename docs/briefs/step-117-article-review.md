# Feature brief: the Lawfecta Team reviews community articles before they go live

Step: 117   Spec references: step 114 (docs/briefs/step-114-article-editor.md), PILOT_CHECKS 114-4, AI review issue 47 (security 1)
Status: website report in (2026-12-11); one question for Stacey (where the rule is set)

## What the website reported (BD connector, 2026-12-11)
- The post type's "Post Approval" rule (My Content > Edit Post Settings > Community Article > General Settings > Additional Settings > "Post Approval": Member Controls Publish Status, Admin Moderates All Posts, Auto-Publish All Posts) is NOT in the API. DELA cannot read it. It needs the Advanced Post Moderation add-on.
- Each membership plan has post_approval_data15 (Finance > Membership Plans > Post Publishing > "Post Moderation"). The API returns it. Today every plan has "default" (use the post type's rule) or no value.
- Posts have only two statuses: 1 (live) and 0 (draft or hidden). A post waiting for approval is a 0, the same as a hidden one. There is no "declined" status.
- A post created through the API most likely takes the post_status DELA sends: the website's approval rule only changes the member's own form.
- The post type's topics are the website's placeholders "Category 1, Category 2, Category 3"; DELA's Topic list shows them today.

## Plan after the report (recommended)
- DELA sends a new or changed article as status 0 when review is on, and shows "Waiting for review". It remembers that it sent it for review, so a 0 means waiting (not hidden) until the Team decides. Status 1 later means approved ("Published"). A post the Team deletes means declined ("Held by the Lawfecta Team").
- Where the rule comes from: a plan's own "Post Moderation" choice when it is not the default (readable); otherwise a DELA setting, articles.review ("Team reviews articles first", on), that mirrors the website's Post Approval rule, because DELA cannot read that one.
- Stacey also sets the website's Post Approval to "Admin Moderates All Posts", so anything posted on the website's own form is held too.
- The Topic list leaves out the website's "Category 1/2/3" placeholders.

## As built (2026-12-11)
Stacey 2026-12-11: "yes, build step 117 with the DELA setting - however load the categories in the backend of BD. I changed the "Category 1/2/3" in the topic list."
- The rule lives in one DELA setting, articles.review ("Lawfecta Team reviews community articles before they go live", on), in the admin area under Settings, section "Community articles". It mirrors the website's Post Approval rule, which the API cannot read.
- The plans' "Post Moderation" choice (post_approval_data15) is not used yet: every plan has "default" and the API's values for the other choices are not known. If Stacey ever sets one, a later step can follow it.
- The topics are the website's own list (BD Post Categories for Community Article), read each time the member opens the editor. No placeholder filter: Stacey replaced "Category 1/2/3" with real topics. A test proves a new BD list shows.
- No switch article_review_fallback: the setting replaces it.
- DELA status "waiting" (migration 0257). A waiting article is a draft (post_status 0) on the website. Status 1 later means approved, and DELA marks it published. A post that is gone means declined or removed: held.
- Help article "Write a community article in DELA" revised (wave 15, migration 0258).

## Who
- Freelancers (and agency owners on their freelancer side) who write community articles in DELA's editor (step 114).
- The Lawfecta Team, who approve or decline articles in the website admin (My Content, Manage Posts, post type "Community Article").

## What
Stacey 2026-12-11: "yes and it should be managed by admin in BD post type setting". (Changed after the BD connector report: the post type setting cannot be read, so a DELA setting mirrors it. See "As built".) When review is on, an article published from DELA goes to the website as waiting for review, not live. DELA shows "Waiting for review" until the Team approves it on the website; then DELA shows "Published". When the setting is off, articles go live at once, as in step 114.

## Where
- DELA: Profile page, "Your articles" card and the article editor (https://www.lawfecta.co/dela?tab=profile).
- Website admin: My Content, Manage Posts, Select Post Type "Community Article" (where the Team approves), and the post type's settings (Edit Post Settings), where the approval rule is set.

## When
- On "Publish" (a new article, or a taken-down article published again) DELA reads the post type setting at that moment.
- On "Publish changes" to a published article: the same rule. With review on, the changed article waits for review again.
- Each time the member opens "Your articles", DELA reads the website: a post the Team approved shows "Published"; one the Team declined or removed shows "Held by the Lawfecta Team" (as in step 114).

## Why
Every article carries Lawfecta's name on www.lawfecta.co. A person checks it before the public sees it. It also closes AI review issue 47, security 1 (DELA published live with the admin key and skipped the website's review).

## How it could go wrong
- The website's setting name is not known yet: DELA must not guess. Until it is known, DELA treats review as on (safer) only if the switch below says so.
- The website reports the setting but its API ignores it when a post is created with the admin key: DELA sends the "waiting" status itself.
- A member edits an article while it waits: the edit replaces the waiting version, still waiting.
- A member takes down or deletes an article while it waits: allowed, as today.
- The Team edits the article while approving: DELA takes in their version (step 114 rule).
- DELA mistakes "waiting" for "the Team hid it": the two must be told apart by the post's status value.
- The website does not answer: the words are kept, the member is told, as in step 114.

## Help article
Revise "Write a community article in DELA" (freelancer, switch article_editor): what "Waiting for review" means, that the Lawfecta Team checks each article first, and what happens on approval or decline. Revise the step 114 change log wording in a new entry.

## Settings and switches it uses
- articles.review (on), new: the Team reviews articles first. Keep it the same as the website's Post Approval rule for Community Article.
- bd.articles_data_id (15), existing.
- Switch article_editor, existing (step 114).

## Questions to make it better (Claude's answers, acceleration mode)
1. Does a change to a published article go back for review? Yes, when the setting is on: the Team sees every public word.
2. Does the member get a message when the Team approves? Not in this step: the label changes to "Published" when they open "Your articles". A notice can follow later.
3. Does a declined article come back as a draft? It shows "Held by the Lawfecta Team" (the website gives no reason); the member can take it down or delete it.
4. Can the member edit while it waits? Yes; the new version replaces the waiting one.

## Success looks like
- With the post type set to need approval: Publish shows "Waiting for review" in DELA, and the post shows as waiting in Manage Posts. After the Team approves it there, DELA shows "Published".
- With the setting off: Publish goes live at once, as today.
- Publish changes on a published article waits again when the setting is on.
- Take down and Delete work while an article waits.
- A post the Team declines shows "Held by the Lawfecta Team".
