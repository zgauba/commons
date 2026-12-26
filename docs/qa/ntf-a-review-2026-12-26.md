# NTF-a review, 2026-12-26

Bookings and Pets notifications, with sections that open and close. Contract: `docs/plans/NTF-a-contract.md`. Database and security: `docs/qa/ntf-a-db-security-review-2026-12-26.md`.

## Code review (code-reviewer, at 5b37ac5)
0 critical, 0 high, 1 medium, 3 low. All fixed in 3a88ea2.

| Severity | Finding | Done |
|---|---|---|
| Medium | The last sign-up step only named events, but Turn On there also covers bookings and pets | It lists the sections that are on, by their own names (`ahs-signup.spec.js`, EN with three on, AR with Events only) |
| Low | A sender running late could still send after 22:00 | The night rule also holds when sending (s80 N78a, N78b) |
| Low | The reminder line didn't cover a booking at exactly 07:00 | "from 23:00 up to and including 07:00", screen and Help |
| Low | A booking cancelled minutes before its start was never announced | Cancellations are queued at once (s80 N02, N07, N07b) |

## Second code review (code-reviewer, at 3a88ea2)
All four resolved, nothing new. A booking already under way still gets no cancellation notice, on purpose.

## Pictures looked at
`docs/qa/ntf-a/`: Notifications before and after, closed and open, EN and AR, 320 and 375 px; Help; the last sign-up step. The Notifications and Help pictures were taken before the reminder line gained "up to and including 07:00"; only those words differ.

## A landing test that failed once on GitHub
"RBR row 5" measured Jubail's card before its section was shown (height 0). The app is unchanged and correct; the test now waits for the card to show.
