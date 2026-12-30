# RJR: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-30. Documentation only; applied at integration. No protected code file changes, and `tests/sql/00_grants.test.sql` needs no line (no new function, same permissions).

## A1: `docs/plans/ROADMAP.md`, "Repeated requests to join the same full home"
| Before | After |
|---|---|
| `- **Repeated requests to join the same full home** (security review of NTF-d` … `adds nothing.` | The same line, ending: ✓ **Done: RJR, live (date)** (PR number, contract `docs/plans/RJR-contract.md`) |

Add below it: `- **Waiting for You keeps people who no longer need it** (found by RJR, 2026-12-30, Low): someone who asked for a full home and then joins it by another link, or gets another home, stays on the list until an admin declines; Approve answers that they already have a home. Its own small change.`

## A2: `docs/architecture.md`, LAST VERIFIED
A closeout line with what the live apply re-read: number of migrations and files, the `compare_live.sh` result, the SQL suite's check count. Function and job counts don't change. Written after the apply, from its real numbers.

## Also shared with the digest lane, though not on the protected list
`tests/sql/copy/run.sh`, `MIN_CHECKS`: both lanes raise it. The lane that merges second sets it from its own rehearsal on the new `main`.
