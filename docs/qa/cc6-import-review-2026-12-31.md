# CC-6 import: database and security review, 2026-12-31
Contract: `docs/plans/CC-6-contract.md`. Reviewed before any live load. **0 critical, 0 high** in both. The reviewers read the code; they didn't run it or see the private files.

## database-reviewer: 1 medium, 5 low
| Finding | Disposition |
|---|---|
| M: `status` read only the shape the Supabase command prints for an AI agent; in a person's terminal `load` and `undo` would stop before sending anything. An error in the closing `status` hid the real one | Fixed: both shapes; the real error is kept. The person's shape isn't tried live |
| L: "nothing was loaded" checks follow a refusal that has already undone everything | Accepted: what counts on live is the one transaction, checked by a unit test |
| L: the undo's test saw most changes through the admin log | Fixed: a sighting, and a change by hand with no log line |
| L: a check could pass if a read function dropped a key | Fixed |
| L: vet visits "optional" in the format page, but the script wants the file; blank spreadsheet rows were reported | Page corrected; blank rows skipped |
| L: Ctrl-C left the data in a temporary folder | Fixed, see below |

Also from its notes: a page saved in Protocols no longer blocks the undo.

## security-reviewer: 2 medium, 5 low
| Finding | Disposition |
|---|---|
| M: Ctrl-C left the data in a temporary folder of this user | Fixed; tried with a stand-in for the Supabase command: nothing left. A forced kill can't be covered |
| M: the "not in the public repo" check knew only its own checkout | Fixed: any folder inside any git repo is refused, also through a link; unit test |
| L: docs said which stations are private and how far the stand-in pins are | Fixed before the first commit |
| L: free text residents see could give a place away in its own words | All read by eye: none does. Kept as a step in the contract |
| L: the Supabase command could pick another project folder | Fixed: `--workdir` |
| L: database errors can quote the data | Details cut off; the contract says not to paste them here |
| L: photo route: metadata and the service key | Contract made stricter |

## Second pass, same day: the fixes, the vet visits' new author name, and "If it breaks off"
Same two reviewers, reading only. **database: 0 critical, 0 high, 0 medium, 3 low. security: 0 critical, 0 high, 0 medium, 3 low.** Both: the mediums are fixed. Database: loading twice isn't possible, also when the first answer is lost.

| Finding | Disposition |
|---|---|
| L, both: a stop signal could be swallowed, so `load` could go on after a Ctrl-C during `before:` | Fixed after this pass: it stops there; unit test |
| L: a failed rehearsal still printed the database's details | Fixed after this pass: cut off; unit test; contract line widened |
| L: the not-loaded step asked for `cats_switch` null | Fixed: as in the `before:` lines |
| L: the Arabic screen shows the author name of imported visits in English | Accepted: it is a stored name, like any other |
| L: this file was older than the change | This section |

## Third pass, same day: the fixes above and the contract's corrections after the intent check
**database: 0 critical, 0 high, 0 medium, 3 low. security: 0 critical, 0 high, 0 medium, 2 low.** Reading, plus the unit tests. The fixes below came after this pass and were not read again; the rehearsals ran on them.

| Finding | Disposition |
|---|---|
| L: the sample took the first three of each list, so the two views could differ and show no private station | Fixed: the same three cats and stations in both, one station private with a stand-in pin |
| L: a stop signal during the clean-up could still be lost | Fixed: it listens until after the clean-up |
| L: row 1's proof didn't show the number of private stations | Fixed: the sample's first line says it |
| L: the contract left out the smoke test on live | Fixed: named |
| L: a killed Supabase command gave "undefined" as its error | Fixed |

## Found while building
The tests' helper gave null when nothing was refused, so a missing refusal could pass. Found by breaking the import on purpose; it now says "no error". Three broken copies (private flag lost, undo that ignores later work, no count check) all fail the tests.

## Evaluator, round 1, HEAD 2e7580a6
It ran the real-file rehearsal, the made-up-file rehearsal, the unit tests, `status`, the private-data search and the pin distances itself. **PASS 12, FAIL 4, NOT READY.** Every proof it ran was green; the four are about the record.

| Row | Verdict | Why | Since then |
|---|---|---|---|
| 2 to 7, 9 to 13, 15 | PASS | Re-run or re-read by the evaluator | |
| 1, 8, 14 | FAIL | The Check text changed after the first commit with no `Re-agreed` line; the proofs pass. Row 14: Cats is on now, so "off straight after the load" was read from the load's recorded output | Lines added to the contract; not judged again |
| Intent check | FAIL | The only PASS is for the contract's second version (22ce93b1), not the first (bc092c8e). The second already had today's Check text for these rows | Can't be put right afterwards: for Zeeshan |

Row 13: 455 values and pieces of text from the private files were searched for in the diff, the history and the pull request: none is there.
Row 15: the sample was shown as a table in the chat, not in Zeeshan's own terminal as the contract's section first asked; the contract says so.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=2e7580a6227c9956095a5924d94e04cb4789e495 contract=e8e2afd0
