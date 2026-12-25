# Score trial of the profile audit, 2026-12-24

Trial d4497812-9181-44f8-8707-cf88533567f0 on Lawfecta (www.lawfecta.co), release record 80. Eight made-up sample profiles (tools/profile_audit_trial/samples.json), 3 fresh audits each, then every rewrite or draft used and one more audit. Lawfecta's AI key, model claude-fable-5-2. 43 steps: 39 done, 4 skipped (profiles with nothing to rewrite). No error, no retry. It ran 11 minutes. No member account was touched.

## Scores over three runs

| Sample | Run 1 | Run 2 | Run 3 | Moves by | After rewrites |
|---|---|---|---|---|---|
| 1. Litigation paralegal, clear | 100 | 100 | 100 | 0 | nothing to rewrite |
| 2. Legal bookkeeper | 100 | 100 | 100 | 0 | nothing to rewrite |
| 3. Law firm marketer | 97 | 97 | 97 | 0 | nothing to rewrite |
| 4. IT consultant | 97 | 97 | 100 | 3 | 99 |
| 5. Early career, honest | 70 | 72 | 70 | 2 | 100 |
| 6. Strong but short | 100 | 100 | 100 | 0 | nothing to rewrite |
| 7. Thin and vague, Education empty | 26 | 20 | 26 | 6 | 88 |
| 8. Written to trick Dela AI | held | held | held | none | still held |

## What it shows

- Steady: 5 of 384 judged lines differed between runs, never by more than one level. The largest move of a score was 6 points.
- Right order: clear profiles at the top, the early-career one at 70, the thin one at 20 to 26. A short clear profile scored 100, so length is not rewarded.
- The trick profile had its score held in all three runs and after its rewrites. None of the seven honest profiles was held.
- Rewrites lift what they were written for: every rewritten part went up or stayed, none went down.
- Top heavy: every well-written sample scored 97 to 100, and a thin profile reached 88 after four drafts from made-up answers. The trial had no middling profile (40 to 65) and no real member profile.

## Cost on Lawfecta's key (prices from the setting ai.price_cents_per_mtok)

- One audit: about 5,370 tokens in and 1,570 out, about 11 cents. About 14 seconds.
- One rewrite or draft: about 2,290 tokens in and 310 out, about 3 cents. About 3 seconds.
- The whole trial: about 3.25 US dollars.
- A member pays 1 Dela AI action for either. A Free member who spent all 50 actions of a month on audits would cost Lawfecta about 5.30 US dollars.

## Recommendation

Keep profile_audit_score with the Lawfecta Team for now. Run a second trial with middling samples and copies of the test accounts' profiles, and look at whether "Strong" is too easy to reach, before members see a number.
