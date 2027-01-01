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

## Evaluator
### DIG-b5-sender, round 1 (final), 2027-01-01, HEAD f21bc1db, contract 40867f5a
Repo: /Users/zeegauba/code/commons/.claude/worktrees/dig-sender

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | "Choose What's In It" opens Email Digest: EN/AR, daily/weekly, HTML and text, own community; other links as they were | PASS | `node --test tests/email/digest.test.mjs` → pass 17, fail 0. Row 9 builds all 4 language/frequency mixes, HTML and text, and matches each link against `appHash` in `home.js` (line 18 accepts `digest`; line 283 draws the digest screen). Row 3 compares the exact text. MCO-c covers the community and the other links. The `digest.ts` diff is one line, `#notifications` → `#digest`. Old-code run (`main`'s `run.ts` and `digest.ts`): rows 3 and 9 fail, as the contract says. The one replaced assertion is stricter than before. Limit: this proves the address and the app's handling of it, not a browser tap. The code reviewer reports that a signed-out reader lands on My Home after sign-in (noted in the review as deferred; I did not test it) |
| 2 | No list left and unreadable Broadcasts: the run ends the same morning, and everybody gets the next digest | PASS | `node --test tests/email/failures.test.mjs` → pass 24, fail 0. "b5: no list of ours is left, and the list of Broadcasts can't be read all day…" is in the output. It asserts the run is `done`, no text is left, and 4 mails go out that day and the next. On the old code this test, and only this one in the file, fails |
| 3 | While a list is left, nothing changes | PASS | `stops.test.mjs` → 10/0, including "two faults in one morning, 600 mornings from a fixed seed". `morning.test.mjs` → 18/0 (rows 19 to 21 and b5). `failures.test.mjs` → 24/0. `run.test.mjs` → 14/0. Existing tests are unchanged: `failures.test.mjs` is +21/-0, and the other three are not in the diff. In `run.ts` lines 318-325, drafts are still asked for before `drop(left)`, and `enough()` still guards it |
| 4 | Nothing else changes; reviews 0 critical, 0 high | PASS | `git diff --name-only --no-renames origin/main...HEAD` lists only `jc-email-send/{digest,run}.ts`, 3 files in `tests/email/`, and 3 docs (contract, ROADMAP, review). No migration, no other function, nothing under `commons/`. I checked the saved review against the source: the harness ledger has code-review 0 critical / 0 high at `b94cd418`, and the security reviewer's own transcript ends "critical 0, high 0, medium 0, low 0 open" at the same commit. `b94cd418..HEAD` changes only the contract and the review |
| 5 | Live: read back equal to the branch, 403 without the number, digest off and on hold, no key | HUMAN | This needs the live Supabase project, which I must not reach. The review records version 6, all seven files equal, a 403, 0 communities on, held `by_hand` and key 0. Those are the builder's words, not my evidence. Zeeshan must check or accept: (a) the deployed `jc-email-send` files equal this branch, (b) a call without the single-use number returns 403, (c) the digest is off everywhere and on hold, with no Resend key |

PASS 4 · FAIL 0 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY

Proofs run (each once, one at a time): `node --test` on `digest`, `failures`, `morning`, `stops` and `run` `.test.mjs`. I also ran `digest` and `failures` once against `main`'s `run.ts` and `digest.ts`, in an exported copy in the scratchpad (not a worktree, since deleted). The repo is clean and HEAD has not moved.
CI checks read: none. No pull request or GitHub run exists for this branch yet, and no row names a CI proof.
Contract history: added in `9c3806c2` (hash `9c2371eb`). Only the Pass/Fail cells have changed since.
Intent check on record: PASS for `9c2371eb`, zgauba/commons, 2027-01-01T04:17Z.
Possible flakes: none
Re-agreed rows: none
Disputes: none

Row 5 clears only when Zeeshan accepts it. A rebuild or another evaluator round won't change it.

Not blocking:
- The review says the intent check ran after the first code was written, not before. The contract commit does come before the code commits.
- The contract's Files section lists `architecture.md` "at close-out". This branch doesn't touch it, and no row requires it.

EVALUATOR: NOT READY head=f21bc1db8514ee14fe58f7211749289cce6c9768 contract=40867f5a

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=f21bc1db8514ee14fe58f7211749289cce6c9768 contract=40867f5a
CODE-REVIEW: critical=0 high=0 head=b94cd4186a1ca3c4ff4b801ebd357842cbb6923f
