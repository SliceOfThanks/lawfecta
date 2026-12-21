# AI review: once per release

Stacey 2026-12-21: the GitHub Anthropic key cost about $110 in December, after about $5 in November. She approved two changes: one review per release, and no duplicate reviews.

## Who
Stacey, who pays for the key. The Claude chats, which start the review.

## What
- The rule in CLAUDE.md now says one AI review for each release to the site, and names the cases that are not a reason for another one.
- The "AI review" workflow reads the earlier review issues first. It skips the review, and spends nothing, when the release was already reviewed: the same two commits again, or the same starting commit with a later commit of the same work (a second look after fixes).
- Each review issue now holds a hidden line with the two full commit ids, so the check does not depend on the issue title.
- The workflow has an "again" box for a second review on Stacey's word.

## Where
CLAUDE.md (Safety kit), .github/workflows/ai-review.yml, tools/ai_review.mjs, tests/ai_review_test.mjs.

## When
In a chat once its branch holds this change: new chats after the pull request into main is merged, open chats after they merge main. The workflow runs from the chat's own branch, so an open chat keeps the old behavior until then.

## Why
What the December reviews were (GitHub issues and runs, read 2026-12-21):
- 111 reviews, about $1 each. The website recorded 51 releases in the same weeks.
- Replaying the last 100 reviews through the new check: 23 would have been skipped as a repeat of a release already reviewed ("second look", "after fixes", "round 7").
- The rest of the gap is reviews of work that was not released yet, and reviews started by several chats for the same day's work.

## How it could go wrong
- A fix made after a review brings a new problem that no review sees. Each fix ships with a test that fails before and passes after, GitHub Tests runs on it, and the next release's review reads the code again. Stacey can ask for a second review.
- A chat that has not merged main keeps reviewing as before. STATUS.md says so; the monthly spend limit in the Anthropic Console is the backstop and only Stacey can set it.
- A review that fails halfway opens no issue, so starting it again is not skipped.
- Two chats release from the same starting commit: their commits are not on the same line of work, so each still gets its own review.
- The check reads the newest 100 issues opened by GitHub Actions. An older review is not found, which costs one review at most.

## Questions, answered by Claude (acceleration mode)
1. Should a second look after fixes review only the fixes? No. It is skipped. The fixes carry tests.
2. Should there be a daily limit in the workflow? No. It could block the one review a release must have. The spend limit belongs in the Anthropic Console.
3. Should the review move to a cheaper model? No. Security and payments keep the stronger model; the saving comes from running it less.
4. One review a day for everything released that day would cost less still, but findings would come after the release. Not built. It needs Stacey's word.
