# s5 timing bars, 2026-12-26

Test-only change: `tests/sql/s5_rate_limits.test.sql`, R02c and R06b, wall-clock bars 0.5 s to 1 s. It lowers a bar on an
existing test on purpose (Zeeshan, 2026-12-25: "Ok"). No reviewer agent was run on this pull request; the same edit was
read by the code-reviewer during NAA (`docs/qa/naa-review-2026-12-25.md`), which found that R06b still rules out the
1.5 s delay in `jc_admin_unlock` and that R02c only ever was a loose "not slow" bound.

Run: `tests/sql/build_dryrun.sh --part 2` against the live schema, rolled back: `ALL_TESTS_PASSED (2073 checks)`.

## Proofs that arrived after their pull requests merged

| Contract | Row | Proof |
|---|---|---|
| `docs/plans/NAA-contract.md` | 11b, the real test email arrives and looks right | Zeeshan, 2026-12-26: "Yes the no admin email arrived and looks great" |
| `docs/plans/PRE-contract.md` | 7, a second reset with the copied text link | Zeeshan, 2026-12-26: "And one password reset works as well", answering "One password reset using the copied text link" |
