# BKP-b review — nightly backup on the Mac mini — 2026-12-18

Scope: `ops/backup/commons-backup.sh`, `setup-mini.sh`, `test-mini.sh`, `restore-rehearsal.sh`,
`supabase-prod-ca-2021.crt`; contract `docs/plans/BKP-b-contract.md`; restore record
`docs/qa/bkp-b-restore-rehearsal-2026-12-18.md`; one comment line in `tests/sql/s66_backup_reader.test.sql`.
Tier 3 (the backups hold resident personal data and sign-in password hashes). No app screens, no migration
(the database role shipped in BKP-a, zgauba/commons#111).

Reviewers: `security-reviewer` and `code-reviewer`, both on head `bfbe2a38a493137cd9661dd1e6115a5d2b5c7c91`.
Both: 0 Critical, 0 High.

## Findings and dispositions

| # | Source | Sev | Finding | Disposition |
|---|---|---|---|---|
| 1 | code M1, security M1 | Medium | A lock left by a killed or hung run makes every later run skip silently; killed runs leave `.tmp-*` folders with data | **Fixed**: the lock holds the run's pid; a lock whose run is gone or older than 120 min is taken over (the hung run is stopped); `.tmp-*` swept each run; a stopped run cannot delete the new run's lock. Proved live: planted lock of pid 99999 → `STALE lock taken over`, full run OK, 0 temp folders left |
| 2 | security M3, code L3 | Medium | `sslmode=require` encrypts but does not check the server: an on-path attacker could take the whole dump | **Fixed**: `verify-full` against Supabase's root certificate (Supabase Root 2021 CA, SHA-256 `80:70:25:AD:…:CA:FA`, valid to 2031-04-26), shipped in the repo and pinned by fingerprint in setup and test. Proved live: the macOS system roots fail (`certificate verify failed`), the Supabase root passes; 3 real runs succeeded with it |
| 3 | security M2, code L1 | Medium | A Resend error (revoked key, 4xx) was logged as `alert sent` | **Fixed**: logged as sent only when the response carries an `"id"`, else `ALERT FAILED: …`. JSON built with python `json.dumps` |
| 4 | code M2 | Medium | 08:00 is 04:00 UTC only on Asia/Dubai | **Fixed**: setup refuses unless the Mac's offset is `+0400` (mini: `+0400`) |
| 5 | code M3, security L1 | Medium / Low | Setup deleted a machine-specific `expressvpn` group | **Fixed**: line removed (the group is already gone on the mini) |
| 6 | security M4 | Medium | The restore-test copy sits in the operator's home and can survive in Time Machine | **Fixed**: excluded from Time Machine (`tmutil addexclusion`); the copy was deleted after the rehearsal (checked); FileVault is on |
| 7 | security L2 | Low | The env file (Resend key) was briefly 644 | **Fixed**: `umask 077` at the top of setup and test |
| 8 | security L3 | Low | Resend key and healthchecks URL visible in `ps` | **Fixed**: both passed to curl on stdin (`-K -`) |
| 9 | security L4 | Low | Root installs from a folder `zee` can write; python ran without `-I` | **Fixed** `python3 -I`. **Accepted** the folder: `zee` is the only admin and can already sudo; the root certificate is fingerprint-checked |
| 10 | security L5 | Low | `COMMONS_BACKUP_PGPASSFILE` override | **Accepted**: launchd gives the daemon a clean environment and `sudo -u` resets it; only root can set it |
| 11 | security L6 | Low | `cp "$N"/*` with an empty `$N`; `2026*Z` stops matching in 2027 | **Fixed**: guard + `20*Z` |
| 12 | security L7 | Low | The dump check reads the table of contents only | **Accepted**: pg_dump's exit code is the real guard; the restore rehearsal proved the content (67/67 tables equal live) |
| 13 | security L8 | Low | Rehearsal server runs as superuser with trust auth | **Accepted**: socket-only in a 700 temp folder, deleted on exit; the dump is our own |
| 14 | code L1 | Low | A failed rotation delete was ignored | **Fixed**: `fail "rotation: …"` |
| 15 | code L2 | Low | A setup re-run could start a backup right after printing a new password | **Fixed**: starts a backup only when no new password was made this run |
| 16 | code L4 | Low | `grep -q` after a pipe under pipefail | **Fixed**: `grep -c` |
| 17 | code L2 (rel.) | Low | sysadminctl output hidden | **Fixed**: shown on failure |

Not proved live: the new setup guards (time zone, email check, healthchecks warning, no stray kickstart). The setup
script was not re-run after the fixes; the job script and certificate it installs were installed by `test-mini.sh`
from the same files (checksums matched the repo).

## Plan conformance (code-reviewer)

| Contract row | Verdict | Evidence |
|---|---|---|
| 1 account + permissions | FOLLOWED | setup-mini.sh account block, admin refusal, 700/600 |
| 2 LaunchDaemon 04:00 UTC | FOLLOWED (time zone now enforced, #4) | plist UserName + Hour 8 |
| 3 contents + keep 14 | FOLLOWED | accounts export first, `--schema` + `-t` dumps, rotation |
| 4 restore | FOLLOWED | restore-rehearsal.sh; comparison recorded in the rehearsal file |
| 5 keep-alive | FOLLOWED | `jc_health` with the anon key |
| 6 failure alert | FOLLOWED (rotation gap fixed, #14) | every step reaches `fail()` |
| 7 no email on success, no overlap | FOLLOWED | lock + skip before the trap |
| 8 vault secrets | FOLLOWED | checklist, Zeeshan |
| 9 no photos | FOLLOWED | no BLOB entries |

## Live test runs (status log on the mini)

- 10:37 first real run: 62 tables, 11 accounts, keep-alive 200, OK.
- 10:50 forced failure → Resend id `01a288c6…`; two runs at once → one SKIP; rotation `kept=14`.
- 11:14 (after fixes) forced failure → Resend id `01a288dc…`; SKIP (pid 2170); rotation `kept=14`; stale lock
  pid 99999 taken over → OK; all with `verify-full`.
- Zeeshan confirmed the first round's three emails (Resend failure, healthchecks down, healthchecks up); the second
  round's alert is proved by Resend's message id.

## Re-review of the fixes (code-reviewer, head a20f69d7667bd54a6c588d941ae8f9d002b587ca)

Every fix checked correct (curl `-K -` config parsing, python JSON, fingerprint pipeline on LibreSSL, PWMADE,
set -e interplay, lock + trap pid guard, sweep under the lock). 0 Critical, 0 High.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| R1 | Medium | Two starts in the same microseconds (before the winner writes its pid), or two starts both taking over a stale lock, can both proceed | **Accepted, deferred to BKP-c**: one scheduled run a day; overlap needs a manual run at the same instant; worst case one failed run and a false alert, never a lost or mixed backup (each run has its own stamp folder; the next night repairs it). Fix then: atomic rename of the lock on takeover |
| R2 | Low | `mkdir -p -m 755` under umask 077 leaves a missing `/usr/local` at 700 | **Deferred to BKP-c**: `/usr/local` exists on the mini (runs green); matters only on a fresh Mac |
| R3 | Low | Setup exits silently if the certificate file is missing | **Deferred to BKP-c**: fails safe (nothing wrong installed) |
| R4 | Low | A Resend error body (could contain the alert address) lands in the 644 status log | **Deferred to BKP-c**: no key, no data; the log is on the operator's own Mac |
| R5 | Low | Stale-by-age `kill` could hit a reused pid of the same user | **Accepted**: only `commonsbackup` processes can be hit; none other exist |

Contract check (evaluator) round 1 (interim): NOT READY: FAIL #3 (reworded without a re-agreed line), FAIL #9
(proof named a BKP-c row that does not exist); 7 HUMAN rows (proofs live on the mini). Fixed by `Re-agreed` lines
for #3 (Zeeshan's export-function pick), #6 (who agreed) and #9 (Privacy Policy half moves to BKP-c).

## Evaluator

Round 2 (final), head 37268379be6a2cfdac926853964ab95940e1ecc7, contract 4ee18d73: PASS 0 · FAIL 0 · DEFERRED 0 ·
HUMAN 9 → NOT READY. Every proof runs on the Mac mini or is Zeeshan's own confirmation, which the evaluator does not
run. Re-agreed rows: #3 weaker (Zeeshan's export-function pick), #4 tighter (self), #5 weaker (self: `jc_health` is
the canary's call, not commons.ae's), #6 weaker (alert to his Resend address; healthchecks.io added), #9 weaker (self:
the Privacy Policy half moves to BKP-c). Open after merge: the first scheduled 04:00 UTC run (2026-12-19) — the
"real night" proof for #3, #5, #7 (the live runs so far were started by hand, one through launchd's kickstart).

## Evaluator disputes

None.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=37268379be6a2cfdac926853964ab95940e1ecc7 contract=4ee18d73
CODE-REVIEW: critical=0 high=0 head=a20f69d7667bd54a6c588d941ae8f9d002b587ca
