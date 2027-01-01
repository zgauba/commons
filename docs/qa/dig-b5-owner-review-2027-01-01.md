# DIG-b5 part 2: one real digest to the owner alone, review, 2027-01-01

Contract: `docs/plans/DIG-b5-owner-contract.md`. Tier 3 (database, email).

## Left open by the day of the key, answered since

| Question | Answer |
|---|---|
| Taken off a list, still gets it? With Zeeshan's yes, two addresses of their own | **Pass.** A list of two, a draft, one taken off, then sent (07:55 UTC). Resend's own list shows one email, to the address that stayed. Zeeshan: "i got the test commons email in" the one that stayed, "but nothing in" the one that left. No "Test 2" needed. A list can be deleted while a draft uses it (200). Cleared up: 0 contacts, only Resend's own list, no unsent draft |

## Tests

| What | Result |
|---|---|
| Rehearsal on the copy, 2027-01-01 | PASS, 10242 checks (38 new), 103 test files |
| Undo, then the migration again | PASS, in the same rehearsal |
| Email tests | 137 of 137, 13 new |
| The live sender read back with the command `send` uses | 7 files, all equal to this branch |
