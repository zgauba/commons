# DIG-b3 review: the code email, telling the owner, the health check

Contract: `docs/plans/DIG-b3-contract.md`. Tier: data. The database, security and code reviews all read `7b688223` on 2026-12-30; nothing was live. **Together: 0 critical, 0 high.** This file is written from the coordinator's list of their points, not from the three full reports, so a severity is given only where that list had one.

None of the rules changed here was decided by Zeeshan in their own words; all were "Decided (Claude)". What each change does to the agreed rows: "Re-agreed" in the contract.

## Security review
| # | Finding | Severity | Outcome |
|---|---|---|---|
| S1 | One account with dead addresses could make the 3 returned emails in 24 hours, then 6 in 30 days, that stop codes for everyone | Medium | **Fixed.** One account counts once in 30 days, by a fingerprint kept with the returned email for 32 days. `jc_private.digest_codes_resume()` lifts the stop by hand. `s92` J135 to J139, J220 to J224. **Accepted:** deleting the account and registering again counts anew |
| S2 | One person reporting two code emails as spam put the whole digest on hold | Medium | **Fixed.** A reported code pauses that person, stops codes and tells the owner (new alarm `code_report`). It holds nobody and doesn't count with a digest's reports, whose rule is unchanged. The same line lifts it. `s92` J225 to J229, `hook.test.mjs`. **Left over:** one report by one person stops codes for everyone until it is lifted, or for 30 days |
| S3 | `name+1@` and `name+2@` each had their own 3 codes, and a few accounts could use up the day's 70 | Medium | **Fixed.** The address counts without its +tag, and a home gets 5 codes in 24 hours. The email still goes to the address as typed. Fingerprints and times only, gone within 10 minutes after 24 hours. `s92` J63 to J69, J83. An account without a home has no home limit |
| S4 | A 403 that isn't in Resend's form counted as a refusal and held everyone | Low | **Fixed.** It is that one code's failure, with an alarm. `codes.test.mjs` row 10 |
| S5 | A missing-pet or parcel alert for the owner shrank to "Also: 1 update" beside an alarm | Low | **Fixed.** The alarm is a notification of its own. Done in the sender, by splitting that person's items in two before sending; the database's claim is unchanged. Each queued row keeps its own outcome. `push.test.mjs` |

## Database review
| # | Finding | Severity | Outcome |
|---|---|---|---|
| D1 | An owner's notification that ran out unsent blocked new ones | Low | **Fixed** as proposed. `s92` J176, J177 |
| D2 | A count from before midnight UTC could stop codes for the whole new day | Low | **Fixed.** Resend's count and "full" are used only if the code was handed out on the same UTC day. If the person is gone meanwhile, that day isn't known and the count is left out. `s92` J84, J85 |
| D3 | Asking again while a wish waits, or Save, ask, Off in a loop, woke the sender every time | Low | **Fixed.** No call for a wish asked for again; none within 5 seconds of the last. `s92` J27 to J29 |

## Code review
| # | Finding | Severity | Outcome |
|---|---|---|---|
| C1 | If a refusal couldn't be recorded, nobody heard of it | Low | **Fixed.** The code is reported as failed, which writes an alarm; still no further code goes. `codes.test.mjs` row 10 |
| C2 | Row 2's proof didn't cover two hand-outs at once | Low | **Fixed** as far as asked: `s92` J62 reads the lock from the function's source. Two real sessions at once are **not tested**; the contract says so |

## Documents
| # | Finding | Severity | Outcome |
|---|---|---|---|
| G1 | "Going back" said "the one on `main`", which is the new code after the merge | Medium | **Fixed.** Commit `2ac8f902` and the `git show` commands |
| G2 | With only the old sender back, alarms would be marked as told although the phone said nothing useful | Medium | **Fixed.** That step first switches the watch off and closes waiting notifications; it says how to read alarms by hand and how to switch the watch on again |
| P1 | Shared changes: the row for `PARALLEL-lanes.md` is already on `main`; counts; Privacy lines | | **Fixed.** Section dropped, counts and line numbers taken again, P3 and H1 say what is newly kept |
| P2 | For b4: the tag's shape in a real message; the look-up answers 200 for a blocked address. For DIG-c: the word for the morning from the date | | **Written** into `DIG-b-plan.md` |

## Accepted, nothing changed
- The canary's error text is general; `digest_ok` in the answer says which part it is.
- An account holder can see that their own address is blocked. They need to, to correct it.
- Some duplicated lines between the functions. The reply line and the address line of the emails now come from one place; the email's text is the same.

## Proof
- Each fix taken out again, one at a time: 16 in the database and 4 in the functions (S2, S4, C1, S5). The new checks failed every time. With all fixes in, they pass.
- Rehearsal on the copy, on `main` at `2ac8f902`: 8,961 checks, REHEARSAL PASS.
- The undo, with wishes, alarms, requests, returned and reported emails and queued notifications in place: the same structure as before, 2,379 lines, no difference (with the migration in, 81 lines differ). `main`'s own suite passes after it, 8,614 checks.
- `tests/email` 57 and `tests/push` 23 tests pass.

## Pictures
`docs/qa/dig-b3/`: English and Arabic, light and dark, 320 and 390 px, looked at on 2026-12-30. The email didn't change after that. The coordinator has sent them to Zeeshan.

## Still open
Rows 19 and 20 of the contract, the live step: `docs/plans/DIG-b3-go-live.md`.
