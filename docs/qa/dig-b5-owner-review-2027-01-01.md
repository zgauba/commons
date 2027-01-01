# DIG-b5 part 2: one real digest to the owner alone, review, 2027-01-01

Contract: `docs/plans/DIG-b5-owner-contract.md`. Tier 3 (database, email).

## Left open by the day of the key, answered since

| Question | Answer |
|---|---|
| Taken off a list, still gets it? With Zeeshan's yes, two addresses of their own | **Pass.** A list of two, a draft, one taken off, then sent (07:55 UTC). Resend's own list shows one email, to the address that stayed. Zeeshan: "i got the test commons email in" the one that stayed, "but nothing in" the one that left. No "Test 2" needed. A list can be deleted while a draft uses it (200). Cleared up: 0 contacts, only Resend's own list, no unsent draft |

## Tests

| What | Result |
|---|---|
| Rehearsal on the copy | PASS, 10247 checks (43 new), 103 test files |
| Undo, then the migration again | PASS, in the same rehearsal |
| Planted faults: no owner check, no hold check, no open-run check, no settings check, switch not undone | 5 of 5 caught |
| The `revoke` line taken out | Not caught, and nothing was open: new functions are closed by default (`20261103120000`, line 31; the same on live). The line is a second lock |
| Email tests | 141 of 141, 17 new |
| The live sender read back with the command `send` uses | 7 files, all equal to this branch. Once more right before the send |

## Live, 2027-01-01

| Check | Before | After |
|---|---|---|
| `compare_live.sh` | 2546 the same, 0 unexplained | 2547 the same, 0 unexplained |
| Digest on in / on hold / readers / contacts / runs / alarms | 0 / by hand / 0 / 0 / 0 / 1 | the same |
| Who may call `digest_owner` | | only `postgres`; not anon, authenticated or service_role |

## Reviews

Database: 0 critical, 0 high, 0 medium, 3 low. Security: 0, 0, 0, 3. Code: 0, 0, 0, 5; again on the fixes: 0, 0, 0, 1.

| Finding (all low) | Disposition |
|---|---|
| A content error's words reach the database log | Fixed: `FAILED` and the code only |
| Daily's "since the last one", its empty weekday and failing content had no check | Fixed: O27, O38, O39 |
| A resumed `send` could clear another run's drafts and lists | Fixed: it asks first whether all is on hold and no run is open; `clean` too |
| The contact guard missed an address with a slash | Fixed: the path as sent, every other contact refused |
| Account and contact ids in a command's arguments on the owner's Mac | Accepted: neither opens anything |
| With `MARKS` off, a contact whose answer got lost can't be found | Fixed: a first `send` refuses |
| The daily count "after" could be an old one | Fixed, apart from a reading while the email is still queued: accepted, the time and kind of call are printed, and it is judged by hand |
| No way out if the contact can't be emptied | Fixed: `DIGEST_OWNER_CLEAN=unfinished` |
| "Nothing sent" after a crash, when it may have gone | Fixed: it names the saved result |
| The key read past `digest_key()` | Fixed |
