# RJR: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: reviewed by Zeeshan and applied 2026-12-30. Documentation only; applied at integration. No protected code file changes, and `tests/sql/00_grants.test.sql` needs no line (no new function, same permissions).

## A1: `docs/plans/ROADMAP.md`, "Repeated requests to join the same full home"
| Before | After |
|---|---|
| `- **Repeated requests to join the same full home** (security review of NTF-d` … `adds nothing.` | The same line, ending: ✓ **Done: RJR, live (date)** (PR number, contract `docs/plans/RJR-contract.md`) |

Add below it: `- **Waiting for You keeps people who no longer need it** (found by RJR, 2026-12-30, Low): someone who asked for a full home and then joins it by another link, or gets another home, stays on the list until an admin declines; Approve answers that they already have a home. Its own small change.`

Below that, four more lines (from RJR's reviews, 2026-12-30; all Low, none seen on live; older than RJR or left out on purpose, except that in the last one RJR's own check now gives the old message in the simultaneous case, where today's function leaves a needless request):
- `- **Deleting an account while waiting reopens that person's link**: the request's person is cleared with the account (requested_by is set null on delete), so the link counts as unused again until it expires.`
- `- **A request can wait without a new alert**: if an admin resolves the over-limit notice without deciding, a repeat request gives no new alert, though the request stays on Waiting for You. An old request can also absorb one made after the home changed hands.`
- `- **Accepting an invite at the instant its sender leaves can deadlock once**: one takes the invite, then the home; the other the home, then its invites. It works on retry. From reading the code, not reproduced.`
- `- **After an approval at the same moment the app gives the wrong advice**: it says "You already belong to a home. Leave it first in My Home", which could make someone leave the home they just got. It should read the account again and open Household (home.js, doAccept). App only.`

## A2: `docs/architecture.md`, LAST VERIFIED
A closeout line with what the live apply re-read: number of migrations and files, the `compare_live.sh` result, the SQL suite's check count. Function and job counts don't change. Written after the apply, from its real numbers.

## Also shared with the digest lane, though not on the protected list
`tests/sql/copy/run.sh`, `MIN_CHECKS`: both lanes raise it. The lane that merges second sets it from its own rehearsal on the new `main`.
