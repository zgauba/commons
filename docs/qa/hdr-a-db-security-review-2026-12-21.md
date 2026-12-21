# HDR-a — database + security review (2026-12-21)

Migration `supabase/commons/migrations/20261221140000_hdr_a_place.sql` (target JubailCommons `qrpxfssdeeuzmsmlbtbu`),
slice `tests/sql/s7x_hdr_place.test.sql` (HP01–HP20), down `tests/sql/rollback/20261221140000_hdr_a_place.down.sql`.
Contract: `docs/plans/HDR-contract.md` rows 1–2.

## Rehearsal
- Rolled-back dry run, two parts (HTTP 524 split): part 1 1651 checks + part 2 2150 checks = **3801 `ALL_TESTS_PASSED`**
  (3795 with the first slice version; the slice adds 20 checks). Run on a throwaway tree that also held the CMP-a block
  of `00_grants.test.sql` (open PR #155, not in this PR) because CMP-a's functions are already live.
- Persistence after the run: constraint absent, both communities' `brand` still `{}`, no `testville%` community.

## database-reviewer — 0 Critical / 0 High
| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | Whitespace-only names pass | Fixed: `btrim` in both lengths; HP15, HP16 |
| 2 | Medium | Unknown keys inside `place` accepted | Fixed: `place - 'en' - 'ar' = {}`; HP17 |
| 3 | Low | Control characters pass | Accepted: set by migration only; app must render with textContent (HDR-b) |
| 4 | Low | Missing cases: JSON-null en/ar, array, blank | Fixed: HP15–HP20 |
| 5 | Low | HP01/HP02 assume only the two real communities exist | Accepted: matches the contract; a third community needs its own place anyway |
| 6 | Low | Down script not idempotent | Fixed: `drop constraint if exists` |
NULL semantics, merge keeping other keys, constraint-before-update order and lock cost on a 2-row table: sound.

## security-reviewer — 0 Critical / 0 High / 0 Medium
- No function, grant, policy or definer code added. `place` is public by definition (returned by `jc_config_get`), no PII.
- `jc_communities` has RLS on and no table grants to anon/authenticated (foundation); only the owner role writes `brand`.
- Low (accepted, guidance for HDR-b): the constraint limits type and length, not characters; the header must set the text
  with `textContent`, never `innerHTML`. If `place` ever becomes writable through an RPC, add a character rule and re-review.
- Unconfirmed by the reviewer: live table grants on `jc_communities` (checked live below).

## Evaluator and code review (2026-12-21, head a7aab6a)
- code-reviewer: APPROVE, 0 Critical / 0 High / 0 Medium; 2 Low (both already accepted above).
- evaluator: rows 1–2 HUMAN, not PASS. It verified live (read-only) the place on both communities, the constraint
  definition, the history row and the file list, but was told not to run DB transactions, so it could not re-run the
  suite proofs. Those were run by the builder and are recorded above: dry run 1651 + 2150 = 3801 `ALL_TESTS_PASSED`,
  persistence query clean, live re-run after apply 1651 + 2150 `ALL_TESTS_PASSED`. Left for Zeeshan to accept.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=a7aab6a54c60c0746aa23522d948024a0d887c6c contract=2df6fb5f
CODE-REVIEW: critical=0 high=0 head=a7aab6a54c60c0746aa23522d948024a0d887c6c
