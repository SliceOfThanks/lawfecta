# Check 99, "Learn more" in the "?" tips: ChatGPT reports, 2026-11-29 and 2026-11-30

## Run 1 (site at 63932b1): 6 PASS, 6 FAIL
All six FAILs had one cause: step 96b-3 was released as 63932b1 about ten minutes after the tips (552edd0), from a branch without them, so the site served tips with no "Learn more". Restored by releasing 3222ceb, which holds both.

## Run 2 (site at 3222ceb): 10 PASS, 2 FAIL
- Passed: "Learn more" shows in the freelancer's proposal allowance tip and the attorney's "DELA actions this month" tip; it opens "Write a proposal that wins" and "DELA actions and your usage" (with its picture); "Close" and "×" work; "Open in Help Center" opens the full guide at article=dela-actions-and-usage; an attorney opening a freelancer guide by its address sees "This article is for freelancers."
- Steps 3 and 9 FAILED only on layout: ChatGPT's browser was about 305 px wide, a phone width. The panel is at most 440 px wide and fills a narrower window by design, with "Close" to return. Agent tests do not check phone widths (CLAUDE.md), and the prompt now says what happens on a narrow window.
- Seen at that width: the panel's top row crowds ("Help" overlaps "Open in Help Center", "Close" wraps). Every button worked. Not critical, so it is on the 2027 review list in docs/ROADMAP.md (Stacey 2026-11-29).
- Noted: the "×" on a tip is hidden from screen readers on purpose; Escape, a click elsewhere and the "?" itself also close the tip.
