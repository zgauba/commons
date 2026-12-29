# DIG-a3 review: taking readers off Resend's list, and stopping (2026-12-29)
Contract: `docs/plans/DIG-a3-contract.md`. Tier 3 (data, personal data, a migration): database, security and code review. Zeeshan approved the plan, including its live database update once the rehearsal and reviews pass, on 2026-12-29.

## What it adds
- A list of the contacts Commons has at Resend, and which must be deleted there. Off, a deleted account, a pause or a community switched off: the contact goes on the list at once, with no link to the person.
- A hold on everyone's digest after 2 spam reports or 3 bounces in 30 days, or when Resend refuses us. Only a person can lift it. Everyone is held from the start.
- Notes of what the owner must be told. Telling comes with DIG-b.
- It sends nothing, calls nothing outside, and adds no job.

## Rehearsals on the copy
| Version | Result |
|---|---|
| `62f5e213` | 8,005 checks passed, `REHEARSAL PASS` |
| `bcdd0366`, after the reviews | 8,021 checks passed, `REHEARSAL PASS`; undo run with rows and holds in place: structure identical, 2,630 lines |

51 faults planted one at a time: all caught, on both versions. 13 more for the review fixes: all caught. One of them, the right to lift a hold granted to the server key, is caught by the check of rights (F11); the call itself is refused either way, because that key can't reach the private schema.

Older test files changed, only in the three places the contract names: `s85` D03 (number of digest functions) and D28 (who may call the new four), `s86` E40/E41 (the 13th reader). `run.sh` also prints a probe's times and has a higher minimum.

## Findings
Round 1 at `62f5e213`: 0 critical, 0 high in all three.
| Review | Finding | Severity | Disposition |
|---|---|---|---|
| Database, code | An address changed while the contact was being saved could leave the old one at Resend, counted as wanted | Medium, low | Fixed: the save takes the time the address was read; four tests |
| Code | Test F15 could never fail (an empty answer isn't false) | Medium | Fixed, and the same trap closed in F24, F56, F85 and the list of row 17; five more made strict |
| Code | What to do when a report wasn't counted was written only in the migration | Medium | Fixed: under "Left for DIG-b" |
| Code | The measured times weren't in the contract | Medium | Fixed |
| Code | Row 6's wording, one column and the start of the 3 days weren't in the contract | Low | Fixed; row 6 re-agreed |
| Code | The plan's bounce rule was the old one | Low | Fixed |
| Database | The 3-day test could wait a day longer over a few milliseconds | Low | Fixed: 30 seconds' margin |
| Database, security, code | A comment promised too much: a timeout undoes the pause too | Low | Fixed; Resend sends the message again |
| Security | The server key can turn a community's digest switch on | Low | Confirmed on live by a read-only query, and older than this part. Accepted here: the key can't lift the hold. DIG-a4 checks the hold at every step |
| Security | A stolen key can empty the list to delete | Low | Handed to DIG-b: the full comparison weekly, and after any change of key |
| Security | No limit on how much the key can store | Low | Accepted: whoever has that key can already write to other tables. DIG-b tells the owner about many alarms in one message |
| Security, database | A contact deleted at Resend while its reader comes back | Low | Handed to DIG-a4: "not found" means make a new one; deletions and hand-overs never together |
| Security, database | A message with a bad id can never be counted | Low | Handed to DIG-b: check the id before calling; one still not counted reaches the owner |
| Security | A wrong id could put an address in the database's log | Low | Fixed: refused as `BAD_ID` before anything is written |

Round 2 at `bcdd0366`: database READY, 0 open. Code: approved, 0 critical, 0 high; 1 low: the sentence under row 6's re-agreement said a little too much about the order. Fixed, together with both reviewers' notes for DIG-a4 and DIG-b.

The security review read `62f5e213`. The later changes to the migration are its own suggestion (`BAD_ID`), the time argument, the margin and a comment; no right or grant changed except the new signature in the same revoke, which the database review checked.

## Plan conformance (code review)
| Plan rows | Built as agreed? |
|---|---|
| 1 to 14, 16, 17 | FOLLOWED |
| 15, the times written down | FOLLOWED (after round 2) |
| 18, 19, the fingerprint, rehearsal and undo | FOLLOWED in the diff; the runs are in the table above |
| 20, reviews saved | FOLLOWED: this file |
| 21, the legal and Help list | FOLLOWED |
| 22, live | After the merge |
| Prior art, 10 rows; Decided lines, 10 | FOLLOWED; no duplicates found |
