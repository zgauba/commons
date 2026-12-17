# H26 — security review (2026-12-17)

Reviewer: `security-reviewer` agent, read-only, on the H26 migration, s61 slice and the two probes (contract row 8:
totals only). Verdict: **0 Critical · 0 High · 0 Medium · 3 Low**.

Verified by the reviewer: no resident data, PII, keys or real codes in any file (the repo is public); no DDL, grant,
policy or function change; labels are static literals matching `admin.js` `HALLOWEEN`, inside a dollar-quoted block;
the app renders labels and numbers through `esc()` / `jcOwn`; the probe's account, join code and Events switch are
confined to the rolled-back paste and the switch is restored from `jc_test_modules_before`.

| # | Finding | Disposition |
|---|---|---|
| L1 | The after-probe overwrote the real join code with a fixed literal inside the paste; pasted without the wrapper it would replace the live code with one published in the repo | **Fixed**: random code per run (`'H26-' || md5(random())`), and the probes refuse to run outside a `build_dryrun.sh` paste |
| L2 | Same rollback dependency for the probe account and the Events switch | **Fixed** by the same guard (`PROBE REFUSED` proved) |
| L3 | Migration not meant to re-run once applied (informational) | Accepted: it is idempotent (database review), and fails closed if the event is not archived |

Contract row 8 (totals only): met. H26P05 checks the snapshot key allow-list and that no entry, home, account, admin
log or stats row is written; s61 H05 checks the allow-list on what a member receives.
