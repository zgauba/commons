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

## Found while building
The tests' helper gave null when nothing was refused, so a missing refusal could pass. Found by breaking the import on purpose; it now says "no error". Three broken copies (private flag lost, undo that ignores later work, no count check) all fail the tests.
