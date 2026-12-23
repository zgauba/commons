# B5 — review (Privacy Policy 1.1 + consent version 2026-12-23), 2026-12-23

PR zgauba/commons#185 · contract `docs/plans/B5-consent-contract.md` · tier: data / auth / PII (consent), full rigor.
Reviewers: intent-check, database-reviewer, security-reviewer (both foreground, before the live apply), code-reviewer,
evaluator.

## Findings and dispositions

| # | From | Severity | Finding | Disposition |
|---|---|---|---|---|
| I1 | intent-check (contract c8805d0b, session b002f1f6) | FIX | The B5 recommendation Zeeshan approved says "each tester sees the agreement prompt once more"; the server asks again only at join / home claim / invite accept, so a tester who already has a home sees nothing. His earlier decision (ROADMAP R8, 2026-12-19) was "skip the catch-up screen". | **Kept as an open question for Zeeshan** (contract "Open question"); not decided by Claude. The `consent_current` change and the Terms decision were ruled fine. |
| D1 | database-reviewer | Medium | Rollback deleted `jc_consents` rows at 2026-12-23: permanent loss of consent evidence. | **Fixed**: rollback keeps every record, restores the old body and sets the 2026-12-23 rows' `published` to 9999-12-31. Re-checked by the reviewer: resolved. |
| D2 / S2 | database + security | Low | `current_date` follows the session TimeZone; the 04:00 Abu Dhabi flip assumes UTC. | **Fixed**: the function pins `set timezone = 'UTC'`; s72 B508f asserts it. |
| D3 | database-reviewer | Low | B508c did not prove the "newer listed" clause on its own; no test of a holder of 18 + 23. | **Fixed**: B508e (23 in the future: 23-only holder current, 18 + 23 holder current, 18 in force). |
| D4 | database-reviewer | Low | Test alias `v` shadowed the plpgsql variable `v`. | **Fixed**: `lv`. |
| D5 | database-reviewer | Low | B501 hard-codes `published = 2026-12-26`; a later deliberate re-date fails s72. | Accepted: that is the point of B501 (the rollout date is part of the contract). |
| S1 | security-reviewer | Medium (process) | "A newer listed version counts" is permanent: a row listed early makes its holders current at once. | **Fixed (documented)**: migration header "never list a version you do not mean to bring into force". Clients cannot list versions. |
| S3 | security-reviewer | Low | Confirm the SQL runner rolls back. | Confirmed: every paste starts `begin;` and ends in `zz_finish.sql`, which always raises; persistence check below. |
| S4 | security-reviewer | — | No bypass: kind confusion blocked (join on kind + version, FK), empty baseline fails closed, version text order = date order (check constraint), privileges unchanged (security definer, pinned search_path, revoke from public/anon/authenticated/service_role). Nothing sensitive committed. | — |

Database-reviewer and security-reviewer: **0 critical / 0 high** (gate for the live apply).

## Tests

### SQL rehearsal (`/db-rehearse`, JubailCommons `qrpxfssdeeuzmsmlbtbu`, linked CLI, rolled back)
- Baseline, live schema, no migration: part 1 `ALL_TESTS_PASSED (1651 checks)`, part 2 `ALL_TESTS_PASSED (2150 checks)` = 3801.
- With the migration (final version): part 1 `ALL_TESTS_PASSED (1785 checks)`, part 2 `ALL_TESTS_PASSED (2035 checks)` = 3820 (+19 = s72).
- Negative, no migration: `FAIL B501 2026-12-23 rows`.
- Negative, rows only with the old `consent_current`: `FAIL B503b new page join before the published date: CONSENT_REQUIRED`
  (the broken window the function change removes).
- Persistence check after the runs: no 2026-12-23 row, versions = the two 2026-12-18 rows, `consent_current` md5
  unchanged (`08e4171c…`), proconfig `search_path=public, pg_temp` only, no `testville*` community, no `*.test` user,
  no s72 consent rows, no history row for `20261223100000`.
- Two rehearsal attempts did not finish and are not counted: (1) the first part 2 run hit `FAIL RT54 pets_purge error:
  <NULL>`: the live `pets_purge` cron ran at 03:50:00 UTC in the middle of it and RT54 reads the newest `pets_purge` row
  by `at` (read committed sees the cron's committed row). Not B5; re-run clean. Follow-up for the suite: RT41 / RT54
  should filter `at = now()` (the transaction's own rows). (2) one pair hit a deadlock / lock timeout on
  `jc_admin_notices` from concurrent activity; re-run sequentially clean.

### e2e (stubbed)
- Local, Chromium mobile, before the stamp fix: `cns-consent.spec.js` + `cgt-gate.spec.js` all passed; `leg-pages.spec.js`
  privacy EN / AR failed on the old "18 December" assertion → the loop now asserts each document's own stamp.
- Full suite, Chromium mobile, Mac mini (`~/ci-trial/commons`): `a1eb962` → **1708 passed** (5.1 m); final head
  `c5fb4d3` → **1708 passed** (5.1 m). Mini left clean on `main` (the suite rewrites `docs/qa/fbr-screens/*.png`;
  restored).
- CI on `c5fb4d3`: `e2e shard 1` pass, `e2e shard 2` pass, `e2e` pass; `design-guard`, `repo-rules`, `review-saved`,
  `secret-scan` pass; WebKit shards: see the PR checks.
- Code review (code-reviewer) on `ba1cbc0`: 0 critical / 0 high / 0 medium, 3 low, all fixed in `c5fb4d3` (api.js
  comment wording, draft / content header notes for 1.1, `VERSION` const placement). Verified that the B5 e2e tests fail
  with the constant left at 2026-12-18 (stub refuses CONSENT_REQUIRED → banner; URL / args assertions fail).

### Live apply (2026-12-23 04:06 UTC)
- One transaction (`begin` + migration + history row + `commit`), linked CLI, ref `qrpxfssdeeuzmsmlbtbu`.
- Live state: `jc_legal_versions` = join / home_location at 2026-12-18 (published 2026-12-18) and 2026-12-23
  (published 2026-12-26); history row `20261223100000 b5_consent_1_1`; `consent_current` proconfig
  `search_path=public, pg_temp`, `TimeZone=UTC`; `authenticated` cannot execute it.
- Existing records (one account, join + home_location at 2026-12-18): `consent_current` = true for both now (the old
  page keeps working until 2026-12-26).
- Live re-run, no migration argument: part 1 `ALL_TESTS_PASSED (1785 checks)`, part 2 `ALL_TESTS_PASSED (2035 checks)`
  (s72 B501–B509 included).
- Security advisors: no lint names `consent_current`; the only consent hits are the pre-existing by-design ones
  (`rls_enabled_no_policy` on `jc_consents` / `jc_legal_versions`, `authenticated_security_definer_function_executable`
  on `jc_consent_record`).

## Rollout order (contract "What the SQL allows today")
Applied before the merge. Proof that both pages work until 2026-12-26 and only 23 after: s72 B503 / B504 (old page holding
18 and new page holding 23 both join and claim with 23 listed in the future), B505–B507 (once 23 is in force, 18-only is
refused at join and claim; recording 23 passes), B508e (newer listed clause alone). The negative rows-only run shows the
old rule would have broken the new page.

## Terms decision
Terms stay **Version 1.0 · Last updated: 18 December 2026**: `git log commons/legal/content-terms.js` shows no change since
CNS (2026-12-18); FBR-b did not touch them. The recorded version `2026-12-23` labels the pair shown at the box (Privacy
Policy of 23 Dec + Terms of 18 Dec); `api.js` comment says so.

## Screens
`docs/qa/b5/b5-privacy-en.png`, `docs/qa/b5/b5-privacy-ar.png` (375 px, /shot harness on the Mac mini), looked at: the
version line reads "Version 1.1 · Last updated: 23 December 2026" / «الإصدار 1.1 · آخر تحديث: 23 ديسمبر 2026», same
element and style as before, AR right to left. No other screen changes.

## Help pages
Checked `commons/help/` EN + AR: Getting Started says "Tick the box to say you have read the Privacy Policy and agree to
the Terms of Use" and names no version or date. No change.

## Plan conformance
Rows 1–3, 7: s72 + rehearsal above. Row 4: `api.js`. Row 5: `cns-consent.spec.js` B5 loop. Row 6: content-privacy.js,
draft header, `leg-pages.spec.js` stamps. Row 8: suite runs below. No protected-file line outside the contract.

## Intent check
- c8805d0b: FIX (existing members not prompted) → turned into the contract's open question.
- 2acde28e: **ASK**: a fork in meaning, Zeeshan's to answer: (A, built) "asked again" = the gated steps refuse an
  outdated record; (B) every existing tester is prompted on their next visit (his approved reco: "each tester sees the
  agreement prompt once more"; needs a read-only consent-status RPC + one shared screen, its own plan). No FIX.
  Contract wording on ROADMAP R8 corrected after it (R8 skipped prompting members with **no** record).

## Evaluator
### Round 1 (final), HEAD b924f07, contract 2acde28e: NOT READY
PASS 5, 6 · FAIL 4 (invite step did not assert the version), 8 (CI WebKit on the previous head was cancelled by a newer
push; new run pending), intent (no PASS record: see above) · HUMAN 1, 2, 3, 7 (the evaluator does not run SQL against
the live database by its rules; the live runs above are the builder's evidence for Zeeshan). Its own runs: Mac mini
`cns-consent` + `leg-pages` + `cgt-gate` 33 passed, full mobile suite 1708 passed, /shot privacy EN + AR looked at.
Fixed after it: row 4: the invite test now asserts both records carry `p_version: "2026-12-23"` (`a7e9105`;
`cns-consent.spec.js` 14 passed on the Mac mini).

### Round 2 (final), HEAD 4cf24c9, contract 871f245a: NOT READY
PASS 4, 5, 6, 8 (CI run 51247411768 on 4cf24c9: e2e shards 1–2 and e2e-webkit shards 1–3 ran and passed; Mac mini full
mobile suite 1708 passed) · HUMAN 1, 2, 3, 7 (live database: the evaluator does not query it; the builder's live runs
and apply are above, for Zeeshan) · FAIL intent (ASK on 2acde28e, his to answer). No flakes, no disputes.

### After merging main (EVL #183, adds slice s70) into the branch, `cc8434f`
Live SQL suite on the merged tree: part 1 `ALL_TESTS_PASSED (1785 checks)`, part 2 `ALL_TESTS_PASSED (2040 checks)`.
Main's changes touch no B5 file (EVL: `commons/legal/{privacy,terms}/index.html` one script line each, s70).

## Zeeshan's acceptance (2026-12-23)

Zeeshan, in session, verbatim: "accept B5 rows 1, 2, 3 and 7 and option A; merge zgauba/commons#185".
- Rows 1, 2, 3 and 7 (HUMAN: live-database proofs the evaluator may not run) accepted on the lane's recorded live runs.
- Option A (the intent ASK on `2acde28e`): ship as built. Members are asked again at join, home claim and invite accept
  only; testers who already have a home see no prompt on their next visit. A re-consent prompt for existing members and
  the in-app change notice the Policy's §12 promises go on the R8 list (before the first policy change after launch).
- The code review predates merging main (EVL #183 files only, none of B5's); merged on Zeeshan's typed word.
The evaluator's round-2 NOT READY stands as recorded.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=4cf24c9624ff7a0c5344a22d7d5c847efa28b2a1 contract=871f245a
CODE-REVIEW: critical=0 high=0 head=4cf24c9624ff7a0c5344a22d7d5c847efa28b2a1
