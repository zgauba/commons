# DIG-a2 review: what the digest says for each reader (2026-12-29)

Tier 3 (database). Contract: `docs/plans/DIG-a2-contract.md`. Read only, nothing calls it, it can't send. No screen changes.

**Rehearsal on the copy:** `REHEARSAL PASS`, 7,690 checks in 86 files, with the data probe. **Undo**, with a filled column and rows in place: structure identical.

## Reviewers
All three read `8a53d12b`.

| Reviewer | Critical | High | Medium | Low |
|---|---|---|---|---|
| `database-reviewer` | 0 | 0 | 0 | 3 |
| `security-reviewer` | 0 | 0 | 0 | 2 |
| `code-reviewer` | 0 | 0 | 1 | 3 |

The security review found no way for a reader to receive something they should not see.

## Findings
| # | From | Finding | Disposition |
|---|---|---|---|
| 1 | Code, medium | Line order untested in Bookings, Marketplace and Borrow: a cancelled booking could fall off the five lines unnoticed | Fixed: E57, E58. Reversing each order fails |
| 2 | Code, low | Which five are kept was proved for pets only | Fixed: E26 covers all five title sections, with ties. Removing each tie-break fails |
| 3 | Code, low | The phone's own rule for "sign-ups open" isn't named | Fixed: a line under "Where it differs from the app" |
| 4 | Code, low | E05 looks for digest jobs, not the total | Accepted: an earlier test file removes a job on the copy, so the total depends on the order. Counted directly instead: 18 without the migration, with it, and after the undo |
| 5 | Security, low | The note for whoever builds the email says only "escape" | Fixed in the migration's header: strip, cut, escape, no links |
| 6 | Security, low | The marker test doesn't seed every private column | Fixed: E56, every title equals exactly one seeded title; pet prompts, personality and good-to-know covered by E12 |
| 7 | Database, low | A cat can be in both the "due" and the "overdue" number | Accepted, and the Decided line now says so |
| 8 | Database, low | A thing to borrow can have two lines | Accepted as in For You: they ask for two different things. Decided line added |
| 9 | Database, low | The Cats role is looked up for every vet row | Fixed: once |
| 10 | Database, for DIG-a3 | An item saved while a build runs could miss the daily; `digest_admins` has no index on `jc_admin_notices` | Written under "Left for later". The margin can repeat an item in two dailies, which is better than losing it |

## Tests that prove themselves
About 150 deliberately broken versions were run on the copy. Those that got through led to new checks, except a few that a second guard or a table constraint already covers.

## Contract
Row 13 re-agreed (self): two earlier test files hold exact lists that the new trigger and functions had to join. Both stay exact.

The code reviewer read the fixes again at `407bd31d`: 0 at every level.

Known gap, not a fault: the check against For You (E41) covers 12 of the 13 readers. The evaluator compared the 13th, the other community's admin, itself: equal. DIG-a3 adds it to the test.

## Evaluator

