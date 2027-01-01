# DIG-b5, two small sender fixes before the first real email: contract
Status: written 2027-01-01, before any code. Plan: `DIG-b-plan.md`, b5. Tier: data (the program that sends). **The digest stays off everywhere and on hold, and there is no key: nothing here can send.**

Zeeshan's words, 2027-01-01: asked "Shall I start both: build the two digest sender fixes, and prepare the road-incident pictures for you to choose from? I recommend yes; no email would be sent.", they answered "let's start the next thing that we can run in parallel". The two fixes as told to them: "the email's "Choose What's In It" link opens the digest settings, and one failed call to Resend (the email service) can't cost the next morning's digest."

## Where they come from
1. `ROADMAP.md`, DIG-c: "With the sender's next change: the email's link "Choose What's In It" should open `#digest`; today it opens Notifications, one tap away."
2. `docs/qa/dig-b5-gaps-review-2026-12-31.md`, the one Low of the code review, deferred to b5 part 2, before residents: emptying waits for the list of Broadcasts even when no list of ours is left. If that one call fails for a whole day, the run stays open and the next morning's digest is missed.

## Done when
"Fails today" = the test is run against today's code first, and its failure is noted in the review.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **"Choose What's In It" opens the Email Digest screen,** in English and Arabic, daily and weekly, in the HTML and in the text, for the reader's own community. The app knows that address. Every other link is as it was | `digest.test.mjs`, `expected.mjs` (fails today) | Pass |
| 2 | **With no list of ours left at Resend, a list of Broadcasts that can't be read no longer keeps the run open:** it ends the same morning, and the next morning everybody gets their digest | `failures.test.mjs`, new test (fails today) | Pass |
| 3 | **While a list is left, nothing changes:** its draft is deleted first, then the list; a draft or a list that can't be deleted keeps the run open as before; no text stays at Resend and nobody gets two emails | The existing tests of rows 18 to 21 and b5, unchanged and passing, the 600 mornings with two faults among them | Pass |
| 4 | Nothing else changes: no database change, no other function, nothing under `commons/`. Code and security reviews: 0 critical, 0 high | The diff; `docs/qa/dig-b5-sender-review-2027-01-01.md` | Pass |
| 5 | **Live, and nothing moved.** `jc-email-send` read back file by file, equal to the branch; a call without the single-use number is refused with 403; the digest still off everywhere and on hold, no key | Output in the review | Pass |

## Out of scope
The Resend key, K0 to K6, the first real digest, lifting the hold. Screens: none change. Help: none, the link's name stays the same.

## Files
Changed: `jc-email-send/digest.ts` · `jc-email-send/run.ts` · `tests/email/{digest,failures}.test.mjs`, `tests/email/expected.mjs`. New: the review. `ROADMAP.md` and `architecture.md` at close-out.
Prior art: `emptying()` and `drafts()` in `run.ts`: EXTEND. The `#digest` address (DIG-c1): REUSE.
