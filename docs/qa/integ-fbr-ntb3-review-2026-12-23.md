# INTEG fbr-ntb3 — review (2026-12-23)

**Scope:** Zeeshan-approved shared changes from `docs/plans/FBR-shared-changes.md` and `docs/plans/NTB3-shared-changes.md` (PR #184). Tier 2 (screen logic). No SQL run, no migration, no live database call. B5 not applied (needs a migration).

## Findings and dispositions

| # | Reviewer | Severity | Finding | Disposition |
|---|---|---|---|---|
| CR-M1 | code (9d58576) | Medium | Contract rows 9/10 promised "Integration status" notes in both shared-changes files; the commit lacked them (a blocked `git add -A` had skipped the append) | **Fixed**: both files carry the section |
| CR-L1 | code | Low | "#183 pending number" placeholder in `architecture.md` | **Fixed**: #184 |
| CR-L2 | code | Low | Only `strings-parity` guards the key deletions | **Accepted**: greps over `commons/` and `tests/` show no reader, dynamic builders checked (`fb_kind_` + kind keeps the three kept keys) |

Code review: Critical 0, High 0, Medium 1 (fixed), Low 2. Local run (2026-12-23, `--project=mobile`): ntb-card, ntb2, ahs-foryou, home-v2, strings-parity, ntb-bell, ntb-header, ahs-install, ahs-signup, cns-consent, account, admin-admins, cats, help, hlf-help, hlp-help — 433 passed. Full suite: CI.

## Evaluator
- Round 1 (9d58576, contract 5df705c7): NOT READY. No browser specs run (another lane's run active); rows 9, 10 failed for the missing shared-changes notes (fixed); no intent record for the contract (since recorded).
- Round 2 (6db562c, contract 041b48b5): NOT READY. PASS 9. Mac mini `--project=mobile` run of 14 spec files: 526 passed; CI green on 6db562c incl. e2e + e2e-webkit shards. Row 4 FAIL (ROADMAP diff had the extra line-36 edit asked for by the coordinator), row 9 grep case, intent row.
- Round 3 (10213b0, contract d9bcbb40): NOT READY. PASS 9 · HUMAN 2 (rows 4 and 9: the builder's own re-agreements, judged weaker, wording and ROADMAP line 36) · FAIL 1 (intent row: the contract as first added, 5df705c7, has only an intent FIX; PASS records exist for 041b48b5 and d9bcbb40, the re-agreed versions). Code unchanged since round 2 (docs-only commits).
- Intent check: PASS on d9bcbb40 (B5 moved to its own PR, decided by the coordinator).
- What clears it: Zeeshan accepts rows 4 and 9 as written and lets the later intent PASS stand.

## Zeeshan's acceptance (2026-12-23)

Zeeshan, in session, verbatim: "accept rows 4 and 9 and the later intent PASS; merge zgauba/commons#184".
- Row 4 (ROADMAP line 36 added to the allowed diff) and row 9 (B5 move recorded) accepted as HUMAN rows.
- The intent row: the PASS on the re-agreed contract (041b48b5, d9bcbb40) accepted in place of the original 5df705c7 FIX.
The evaluator's round-3 NOT READY stands as recorded; the merge is on Zeeshan's typed word, not an evaluator READY.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=10213b07ddafc8b2094f7a45c986c8cfbf0b3a52 contract=d9bcbb40
CODE-REVIEW: critical=0 high=0 head=8011819d3c0e44a8e2cd86032280802a96e0b96d
