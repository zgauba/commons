# NTF-d: someone asks to join a full home. Review, 2026-12-29

Tier 3 (database). PR zgauba/commons#252, contract `docs/plans/NTF-d-contract.md`.

| Reviewer | Verdict | Read at |
|---|---|---|
| `database-reviewer` | APPROVE: 0 critical, 0 high, 0 medium, 2 low | 9f037267 |
| `security-reviewer` | No material findings: 0 critical, 0 high, 0 medium, 1 low (older than this change) | 9f037267 |
| `code-reviewer` | APPROVE: 0 critical, 0 high, 0 medium, 3 low | 9f037267 |

## Findings
| # | From | Finding | Disposition |
|---|---|---|---|
| 1 | Database, code | Two guards in the still-true check had no test: an old request announced again; an admin told about their own request | **Fixed**: `s84` F19 and F20. Each was rehearsed with its guard taken out and failed |
| 2 | Database | Someone with a waiting request can get a home another way; Approve then says they already have one | **Accepted**: the same rule as the Waiting for You list, as the contract asks; Decline works |
| 3 | Security | One person can ask to join the same full home again and again; each adds a row to the list (phones stay at one every 6 hours) | **Deferred**: older than this change; in ROADMAP as its own small change |
| 4 | Code | "27 earlier notifications": the screen has 26 | **Fixed**: a note under the contract; the 27 count Send Me a Test |
| 5 | Code | The English picture cut off the new row | **Fixed**: retaken on a taller screen |

## Tests
- Rehearsal on the copy: `REHEARSAL PASS`, 4,640 checks, 84 test files, with the data probe.
- Undo on the copy: the same structure as before (2,165 lines), earlier choices kept.
- Sender: 18 of 18. Browser: the changed specs locally, the whole suite on GitHub (`e2e`, `e2e-webkit`).

## Plan conformance
The code reviewer answered FOLLOWED for every row of the contract, the prior art table and the screens to match; row 13 can only be judged after the merge. No duplication found.
