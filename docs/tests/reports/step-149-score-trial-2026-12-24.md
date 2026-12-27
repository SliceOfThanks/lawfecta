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

# Second trial, 2026-12-25: middling profiles

Trial 8f7b778a-bfaf-4976-9474-64cfb4a681ca, same site and release. Eight made-up middling samples (tools/profile_audit_trial/samples2.json) and copies of the saved profiles of the two test freelancers (website members 2397 and 2398). 62 steps: 50 done, 4 failed, 8 skipped. No member account was touched.

| Sample | Run 1 | Run 2 | Run 3 | Moves by | After drafts |
|---|---|---|---|---|---|
| 1. Paralegal, generic wording | 52 | 49 | 46 | 6 | 89 |
| 2. Virtual assistant, tasks but no client or outcome | 56 | 56 | 56 | 0 | 90 |
| 3. Bookkeeper, clear summary, one-line experience | 88 | 93 | 83 | 10 | 90 |
| 4. Marketing writer, buzzwords | 60 | 54 | 57 | 6 | 94 |
| 5. IT support, tools without their use | 76 | 76 | 74 | 2 | 91 |
| 6. Medical records summaries | stopped | stopped | stopped | none | none |
| 7. Long and rambling | 39 | 47 | 44 | 8 | 92 |
| 8. Clear text, services do not match | held | held | held | none | still held |
| 9. Copy of the test freelancer | held | held | held | none | no answers given |
| 10. Copy of the second test freelancer | held | held | held | none | no answers given |

## What it shows

- The order is right across both trials: thin 20 to 26, middling 39 to 60, decent 74 to 76, clear 97 to 100.
- Middling profiles move more between first audits than clear ones: up to 10 points, and sample 3 crossed from "Clear" to "Strong". A member does not see this movement, because a line is judged again only when its box changed.
- Too generous in one place: sample 3 has the Experience "Five years of bookkeeping." and still scored 83 to 93.
- Every profile that used its drafts landed at 89 to 94. With good answers, "Strong" is reached in one sitting.
- The mismatch check works: sample 8 and both test profile copies were held in every run, and sample 8 stayed held after its text was rewritten, because its services still did not match.
- Sample 6 was stopped before the AI by the client information reminder (health words): a freelancer whose own work is medical records summaries trips it. For a member this kind is a pop-up to confirm, not a block; in a trial nobody confirms. Worth watching with real members (pilot check 149-3).
- One education draft failed three times with bad_answer: the made-up answer was "No formal training in this field.", so there was nothing to write.

## Cost

- One audit: about 5,260 tokens in and 1,870 out, about 12 cents. One draft: about 2,420 in and 580 out, about 4 cents. The whole trial: about 4.75 US dollars.

## Recommendation

The score orders profiles correctly and is steady enough. Before members see it: make the Experience lines stricter for a one-line Experience, and decide whether 85 is the right start of "Strong" given that drafted profiles land at 89 to 94. Until then profile_audit_score stays with the Lawfecta Team.
