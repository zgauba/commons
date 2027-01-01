# DIG-b5, two small sender fixes: review
2027-01-01. Tier 3 (the program that sends). Contract: `docs/plans/DIG-b5-sender-contract.md`, blob `9c2371eb`. The digest is off everywhere, on hold, and there is no key: nothing can be sent.

**What changed**
1. The email's "Choose What's In It" opens Email Digest (`#digest`).
2. While emptying, Commons' own lists at Resend are read first. With none left, a list of Broadcasts that can't be read no longer keeps the run open. Leftover drafts are still always asked for, and a draft is still deleted before its list.

**What it doesn't cover:** if the lists themselves can't be read or deleted all day, the run stays open and the next morning's digest can still be missed, as before.

**Process:** the intent check ran after the first code was written, not before. It passed on the contract as first committed.

## Tests
`tests/email`: 124 of 124 pass. Against `main`'s `run.ts` and `digest.ts` three fail: row 3 (exact text), row 9 (links), and "no list of ours is left". The fourth change, "the lists can't be read: the draft is deleted all the same", fails on the first version of this branch (`135c4ce5`).
The first draft of the "no list" test passed on the old code, because the sender retries a failed call; it was corrected before the fix was written.

## Findings
| Reviewer | Finding | Disposition |
|---|---|---|
| Code, Low | A failed read of the lists also skipped the leftover drafts | Fixed in `a55eb7c2`, with a test |
| Code, Low | A local `old` shadowed the function `old()` | Fixed: `left` |
| Security, Low | A leftover draft wasn't retried once the lists were gone (layout only, no personal text) | Fixed by the same change; confirmed closed |
| Code, older than this change | Signed out, the link leads to My Home after sign-in, not to Email Digest | Deferred: `ROADMAP.md`, DIG-c |

Re-reviews at `b94cd418`: code 0 / 0 / 0 / 0, six planted faults all caught by the tests; security 0 / 0 / 0 / 0.

Also in this pull request: `ROADMAP.md` status lines that were out of date (light mode, the redesign, the Community map, CC-9b, Jubail's places).

## Live
Before, 2027-01-01: 0 communities on, held `by_hand`, 0 readers, 0 contacts, key 0, 0 runs, 0 untold alarms, 20 jobs, 115 migrations, never called. `jc-email-send` version 5.

Deployed 2027-01-01 04:25 UTC from the reviewed code (`supabase/` unchanged since `b94cd418`), on Zeeshan's permission for that command:
- Read before: the live files equal `main`. Read back after: the live files equal this branch, all seven (`diff -r`, no difference).
- Called without the single-use number: `{"error":"forbidden"}` 403.
- `jc-email-send` version 6, active, `verify_jwt` off. `jc-push-send` 10, `jc-email-link` 1, `jc-email-hook` 2, as before.
- After: 0 communities on, held `by_hand`, 0 readers, 0 contacts, key 0, 0 runs, 0 untold alarms, 20 jobs, 115 migrations, never called; 0 failed job runs in ten minutes.
- Going back: deploy `supabase/commons/functions/jc-email-send` from `main` at `20444e77`.
