DELA claim test report
December 1, 2026

01 FAIL — Redirect worked. The claim card showed a masked email and a blue claim button, and omitted the name and Austin, TX. The name appeared in the profile below, which said “Based in TX.” Screenshot: DELA-step-1.jpg
02 PASS — Services and Reviews tabs, both services, the promotion and code FIRST10 matched. No Example badges on those items.
03 PASS — Agency example guidance, Example badges and 7-day Agency Business trial were present.
04 PASS — The original URL redirected to /profile?m=710 and showed Test Claim Freelancer.
05 PASS — Short attorney card showed “Attorney, Test Claim Law, Dallas, TX.” No claim button.
06 PASS — Member 716 claimed, 7-day Pro trial confirmed and password saved. Email subject unverified.
07 PASS — Member 718 claimed, Attorney Pro trial and Talent wording confirmed, and password saved.
08 PASS — Member 719 claimed, Agency Business trial confirmed and password saved.
09 PASS — /claim?m=716 redirected to /profile?m=716 and showed Final Test Freelancer A without a claim button.
10 PASS — Freelancer Get started wording matched. No fields were changed.
11 PASS — Prepared promotion, article and “I have added these” were visible. The button was left alone.
12 PASS — Grey Trial badge, green box, exact wording and December 8 end date matched. No team-set badge.
13 PASS — Signed out of member 716.
14 PASS — Attorney Get started wording matched. No fields were changed.
15 FAIL — Green trial box and December 8 end date matched, with an extra upgrade sentence. Screenshot: DELA-step-15.jpg
16 PASS — Signed out of member 718.
17 PASS — Agency Get started wording matched. No fields were changed.
18 FAIL — Green trial box and December 8 end date matched, with an extra upgrade sentence. Screenshot: DELA-step-18.jpg
19 PASS — Signed out of member 719.
20 PASS — Claimed listings 716, 717, 718 and 719 each showed “Ends Dec 8, 2026.”
21 FAIL — Member 716 was marked Claimed and had a Preview button. Clicking it did not show the expected heading or profile. Screenshot: DELA-step-21.jpg
22 PASS — Copied https://www.lawfecta.co/profile?m=718 and verified the clipboard.
23 PASS — Signed out of the Stacey owner session.

Failures
01, 15, 18, 21. Step 06's email subject is separately unverified because the supplied screenshot showed the message body.

Green trial boxes
716 — Exact match.
718 — Extra sentence: “To keep Attorney Pro, upgrade before then.”
719 — Extra sentence: “To keep Agency Business, upgrade before then.”
All three displayed Dec 8, 2026.

Step 4
The browser moved from /austin/test-claim-freelancer to /profile?m=710. The Lawfecta card showed “Test Claim Freelancer,” “Legal professional, Austin, TX,” and a note that the profile was incomplete. The old directory layout did not remain.

Confusing messages and behavior
The step 1 instruction said no email address would show. The page showed a masked destination, with no full address or phone number observed. The name and city appeared together only after requesting the code.
The owner Preview action did not display the promised preview or an explanatory error in the inspected page.
During step 9, another Chrome tab briefly opened the profile before the result was verified in the dedicated test tab.

Timing
No site operation was observed to exceed 60 seconds. Pauses for emailed codes, password setup and manual sign-in took the test across several turns. Exact email delivery times were not measured.
