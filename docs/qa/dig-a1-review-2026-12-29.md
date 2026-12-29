# DIG-a1: digest settings and confirming the address. Review, 2026-12-29

Tier 3 (database). Contract `docs/plans/DIG-a1-contract.md`. Nothing in this part can send an email.

| Reviewer | Verdict | Read at |
|---|---|---|
| `database-reviewer` | 0 critical, 0 high; round 1: 3 low; round 2: 1 medium (tests), 2 low; round 3: all closed, 2 low (tests) | df0ea8e0, af267006, da5d7bbf |
| `security-reviewer` | 0 critical, 0 high; round 1: 1 medium, 3 low; round 2: all four closed, 1 low | df0ea8e0, af267006 |
| `code-reviewer` | APPROVE: 0 critical, 0 high, 0 medium, 4 low; round 2: APPROVE, 1 low; round 3: APPROVE, 2 low | df0ea8e0, af267006, da5d7bbf |

## Findings
| # | From | Finding | Disposition |
|---|---|---|---|
| 1 | Build | The shared limit counts from the first code, so 5 codes could go out around the 24th hour; row 7 says 3 in 24 hours | **Fixed**: own small table `jc_digest_asks`, any 24 hours. D84, D85 |
| 2 | Security, medium | Deleting the account and signing up again reset the code limit | **Fixed**: the limit also counts per address, with no key to the account. D87, D88 |
| 3 | Security | Links in emails to an old address kept working after a new one was confirmed | **Fixed**: they stop when the address changes. D93, D94 |
| 4 | Security | The code maker didn't say which address its code was for | **Fixed**: it returns both, from one locked read. D89 |
| 5 | Security, code | An address changed away and back was on again without a code | **Fixed**: a trigger on the accounts table ends the confirmation. D92, D97 |
| 6 | Database | A section unticked, then switched off for a while, came back ticked after a save | **Fixed**: D86 |
| 7 | Database | Two code requests at once, or one during Off, could return a dead code | **Fixed**: the settings row is locked first. A second code within a minute: DIG-b's list |
| 8 | Database, code | Losing a row lock would not fail a test | **Fixed as far as one session can**: D91 reads the function bodies. The reviewer ran the real two-session cases by hand, 512 mixed calls without a deadlock |
| 9 | Database, medium | Several "the code is accepted" checks compared with `<>`, which is never true for a missing answer, so they could not fail | **Fixed**: every `<>` in `s85` is now `is distinct from`, and the other comparisons treat a missing value as a failure. Six versions broken on purpose then failed at D39, D41, D90, D93, D96 and D97 |
| 10 | Database | Two parts of the new trigger were untested (a waiting code, the same address written again) | **Fixed**: D96, D97 |
| 11 | Database | The apply could hold the communities table while waiting for the accounts table | **Fixed**: the trigger is made first |
| 12 | Code | A code typed in Arabic digits was refused | **Fixed**: D90 |
| 13 | Code | The contract and the legal list described the old limit | **Fixed** |
| 14 | Own check | The undo could not drop a trigger on `auth.users`, which `postgres` doesn't own | **Fixed**: it goes with its function (cascade) |
| 15 | Security | `name+1@` and `name+2@` count as two addresses but are one mailbox | **Accepted for this part**, which can't send; on DIG-b's list, bounded by the daily stop |
| 16 | Security | A restore from backup doesn't bring back triggers on `auth.users` (true of `jc_users_offboard` today) | **Recorded** in `docs/plans/DIG-plan.md` |
| 17 | Code, database (round 3) | No test showed that old links stop at the moment of the change, or for a reader who never confirmed | **Fixed**: D98, D99. Both versions broken on purpose failed |

The database reviewer also ran the apply itself on the copy: 27 ms; against a long lock on the accounts or communities table it gave up after about 5 seconds and left nothing behind.

## Tests
- Rehearsal on the copy: `REHEARSAL PASS`, 4,797 checks, 85 test files.
- Structure before and after: 1 function changed (`records_retention`), 0 missing, 13 new.
- Undo with a confirmed digest, a waiting code, a used-up limit and a count in place: identical structure (2,165 lines).
- No screens, so no browser tests here; the whole suite runs on GitHub.

## Plan conformance
The code reviewer answered FOLLOWED for every row, except one in the prior art table: the limit is not `jc_rate_take`. The reason is in the contract's decisions, and the reviewer agreed with it. Rows 16 and 18 were left for later. No screens.
