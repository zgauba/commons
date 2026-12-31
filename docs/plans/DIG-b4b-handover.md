# DIG-b4b: handover, 2026-12-31

Stopped at a safe point because Zeeshan is wrapping up the session. Branch `feat/dig-b4b-run`, `main` `4bac871e` (#284) merged in. **Not pushed, no pull request, nothing live, no key, no email.** The digest is off and on hold. Delete this file when b4b is merged.

**Since then:** three rounds of reviews are in and their findings corrected; `tests/email/` is 106 now. The state is in `docs/qa/dig-b4b-review-2026-12-31.md`, "The two reviews". Where this file differs, that one counts.

## Built
- **The morning's run:** `supabase/commons/functions/jc-email-send/run.ts` (new); `contacts.ts`, `resend.ts`, `index.ts` changed. No migration, no database function missing.
- **Tests:** `tests/email/morning.test.mjs`, `stops.test.mjs`, with `morning.mjs`; more in `run.test.mjs` and `codes.test.mjs`. By hand: `tests/email/measure.mjs`, `tests/sql/probes/digb4_morning.mjs` (also with `idle`).
- **Papers:** `docs/qa/dig-b4b-review-2026-12-31.md` (the builder's own checks, numbers, planted faults, points for the reviewers), `DIG-b4-go-live.md` (part b4b, the alarm `strangers`, b5's steps), `DIG-b4-shared-changes.md`, `DIG-b-plan.md`.

## Tests now
On the merged tree: `tests/email/` 92 of 92; rehearsal with `20261231130000` and `20261231140000` under test, `REHEARSAL PASS`, 9,669 checks; the morning on the real database, `MORNING PASS`.
Before merging `main`, not repeated since: `tests/push/` 26 of 26, strict type check, `.claude/verify.sh` green, 59 of 59 planted faults caught. **Nothing known to fail.** No browser tests were run.

## By contract row
The contract stays at blob `9bf5b6bc587f5e9de8bdf9e73d19527ebd3d53e1`, which has the intent check's PASS. Its Pass/Fail cells for b4b are still empty.

| Row | State | Left |
|---|---|---|
| 10 (for the run), 14 to 21, 29 | Built, tests pass | Fill in the cells |
| 22 | Measured, both cases; numbers in the review file | Put them into the cell |
| 23 | Passes on the copy; output in the review file | Fill in the cell |
| 24 | The test passes | **Code review and security review, not started;** `email-tests.yml` on GitHub |
| 27 | Steps written | Going live, by the coordinator |
| 26 (b4a) | Open | The coordinator checks the first ordinary notification |

Then: the independent check, the pull request, the b4b lines of `DIG-b4-shared-changes.md`, the merge.

## Decisions of the coordinator's last two messages
1. **Rows 21 and 29, the narrow reading, and only that one:** the full list is read, and the limit of 20 strangers applies, only on a morning with at least one hand-over that was never answered. A morning on which every hand-over was answered finishes, also with 21 or more strangers at Resend; the daily check reports those. The wider reading would need Zeeshan's answer. **Done, with a test for exactly that.**
2. **A switch for the run's number in the last-name field:** if K4 in b5 shows the field doesn't work at the real Resend, passing over is turned off before the first real digest. **Done:** `MARKS` in `run.ts`. Named in b5's steps, with a look at whether Resend's own unsubscribe page shows a contact's name.
3. **Row 22, a second case,** many contacts waiting to be deleted. **Done:** 58 ms on average, the same as without them; the limit is 200 ms.
4. **`DIG-b4-go-live.md` says that the `strangers` alarm during a run also means digests have stopped.** **Done.** The alarm's own words wait until `jc-push-send` changes for another reason.
5. **Re-agreed 17 to 20 are the coordinator's decisions, not Zeeshan's.** **Done,** in the review file.
6. **The closeout for RMV + WFA** is carried on this branch, in a commit of its own, after merging the new `main`. The merge is done, **the closeout is not.** It follows.

## Not done: the closeout for RMV + WFA
The coordinator's message, word for word:

> RMV + WFA is live and merged: zgauba/commons#284, merge 4bac871e6f4ff23640622d49b697740cd90f6cbb. Please carry its closeout on feat/dig-b4b-run at a moment that suits your build, as a shared-file change in a commit of its own, after merging the new main.
> Live numbers, 2026-12-31:
> - Before: COMPARISON PASS, 2464 items the same, 26 known, 0 unexplained. Members without a home 0, one row in jc_platform_owners (04:39:18 UTC).
> - Applied 20261231130000 rmv_remove_member at 04:39:20 UTC and 20261231140000 wfa_home_waiting at 04:39:23 UTC, first try.
> - After: COMPARISON PASS, 2473 the same, 26 known, 0 unexplained. 110 migrations = 110 files; jc_ functions callable signed in 212, anon 5; 20 cron jobs; 0 failed jobs in the hour; jc_health ok; canary run 52902966241 success.
> - Merged 04:39:43 UTC, after the green full run on 51032a67; the 6 changed app files on commons.ae equal main at 04:40 UTC.
>
> To update: architecture.md (LAST VERIFIED closeout; the migrations line; jc_home_waiting; RUNS_COMMONS and its triggers; what Remove deletes now, also in the Offboarding line; SQL suite 9669); ROADMAP.md (the three RMV/WFA lines: live, #284); SMF-contract.md rows 20 to 24 closed with the RMV results; RMV-contract.md rows 8, 8b, 13 and status, WFA-contract.md rows 4, 11 and status; docs/qa/rmv-wfa-app-review-2026-12-31.md, a Live section with these numbers. Results only: no Check or Proof cell changes.
> Keep building b4b first; this doesn't block it.

## To know before going on
- For the reviewers: the four points in the review file, "For the reviewers to look at". The first matters most: a start that breaks off between the last check and Send leaves everyone without an email that morning, and no alarm says so.
- Rehearsals and the probe run under the lock on the Mac mini, one at a time.
- The script for the planted faults was a scratch file, not in the repo; the list is in the review file.
