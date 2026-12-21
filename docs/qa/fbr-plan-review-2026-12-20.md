# FBR plan — review note (2026-12-20)

**What this PR is:** plan only (zgauba/commons#153). No app code; nothing applied to the live database.
Files: `docs/plans/FBR-contract.md`, `docs/plans/FBR-plan.md`, `docs/plans/FBR-s69-test-slice.draft.sql`,
`supabase/commons/migrations/20261221100000_fbr_feedback_requests.sql` (draft).

## Intent check
- `intent-check` agent: **PASS**, contract `acda535f` (first commit on the branch, unchanged).
- Its one non-blocking finding: FBR and EVL disagreed on who builds the "Would you like to organize it?" question and its rules.
- Resolved by a **self re-agreement** under the contract table (coordinator decision while Zeeshan is away, following this lane's
  recommendation): FBR owns the question and adopts EVL's rules — no answer picked at first, Send blocked until one is picked,
  Yes requires a contact way ("Choose how the organizers can reach you."). Rows #1, #2, #3, #5 are **tightened** (cases and
  refusals added), nothing lowered or dropped. The interface section now says EVL builds no question of its own.

## Draft migration
- Rehearsed only, inside a transaction that always rolls back (`tests/sql/build_dryrun.sh --part 1/2` + the migration + the draft
  s69 slice, with `00_grants` +3 names and the s60 E81 trigger list +1 in a scratch copy):
  **ALL_TESTS_PASSED (1609 checks) + (2065 checks)** (baseline 1609 + 2031; +34 from s69).
- Persistence check on live afterwards: no new functions, columns or trigger; `jc_feedback_kind_check` unchanged;
  `jc_feedback_send` body hash unchanged; no test communities or users; 81 migration rows (= before).
- **Not applied.** The `database-reviewer` and `security-reviewer` reviews belong to the build (FBR-a, `/db-rehearse` step 4),
  as do moving the slice to `tests/sql/s69_fbr_feedback.test.sql` and the `00_grants` / E81 lines.

## Disposition
No code to review in this PR. Findings: the EVL/FBR overlap above (fixed by the re-agreement). Open for the build: the reviews
named above; the shared-file overlaps listed in `docs/plans/FBR-plan.md` §6.
