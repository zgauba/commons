# BKP-c scripts review: the four deferred BKP-b items (2026-12-18)

Scope: `ops/backup/commons-backup.sh`, `setup-mini.sh`, `test-mini.sh`, new `ops/backup/test-local.sh`. Fixes R1 to R4 of
`docs/qa/bkp-b-review-2026-12-18.md`. No app screens, no database change. Reviewer: `code-reviewer` on head
`9ae731962ef972afa3ad290fc11fcd3a691c0fab`. Result: 0 Critical, 0 High. Verdict APPROVE.

## What changed

| Item | Fix |
|---|---|
| R1 lock race | Takeover of a stale lock is serialised by a second mkdir lock (`.backup.lock.takeover`); the winner re-checks the lock under it. A lock with no pid yet is treated as held for 1 minute. An abandoned takeover lock older than 5 minutes is cleared. (`flock` is not on macOS; mkdir is atomic.) |
| R2 folder modes | `mkdir_pub` makes the folders under `umask 022` (setup and test-mini) |
| R3 missing certificate | Setup and test-mini check the file first, print the error, exit 1, before any step runs |
| R4 Resend body in log | `alert()` logs only `alert sent (HTTP nnn)` or `ALERT FAILED (HTTP nnn)` |

## Findings and dispositions

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | R1a was flaky as a regression test (failed on old code in 3 of 5 runs) | **Fixed**: now 6 rounds, fails if any round has other than one winner; old code fails it (4 of 6 rounds had 2 to 3 winners), new code passes every time |
| 2 | Low | An abandoned takeover lock (starter killed inside it, then more than 5 min, then two starters in the same millisecond) can be double-held | **Accepted**: three coincident conditions; one launchd start a day |
| 3 | Low | Microsecond window between a starter's re-check and its delete if a previous run has just ended | **Accepted**: same reason |
| 4 | Low | Trap tests the pid then deletes; `kill` of a reused pid | **Accepted**: unchanged from BKP-b (R5 there), no worse |
| 5 | Low | Unwritable home gives "SKIP lock takeover in progress" and exit 0 | **Accepted**: same outcome as before; healthchecks.io warns the next day |

Reviewer confirmed: the lock cannot wedge permanently (pid-less 1 min, live pid 120 min, mutex 5 min); no `set -e` or
pipefail problem; the trap is unchanged.

## Evidence

`bash ops/backup/test-local.sh` (laptop only, temp dirs, stubbed commands): new code 9 of 9, repeated runs all green.
Against the `origin/main` scripts: R1a, R1c, R2, R3 (x2) and R4 fail; R1b, R1d, R1e pass (they are guards, not
regression proofs). `bash -n` clean on all scripts. shellcheck is not installed on this Mac: not run.

Not proved: the scripts have not been run on the mini. The live job is unchanged until the files are copied there and
setup is re-run.
