# JWC review — Join: wrong-community help — 2026-12-15

Scope: `supabase/commons/migrations/20261215210000_jwc_join_wrong_community.sql` (**not applied live**: the lead applies
it), `tests/sql/s57_join_wrong_community.test.sql` (new), `tests/sql/00_grants.test.sql` (JWC block, `+jc_join_open`),
`commons/assets/api.js` (JWC block: `jcCommunity` in localStorage), `commons/assets/landing.js` (JWC block: Opens Soon),
`commons/assets/home.css` (2 rules), `commons/assets/strings/jwc.js` (new pack, loaded by all 10 pages),
`tests/e2e/specs/{account,landing}.spec.js`, `tests/e2e/specs/stub.js` (JWC block), `docs/plans/JWC-contract.md`,
`docs/plans/JWC-shared-changes.md`.
Tier 3 (data / auth: a signup RPC body change + a new anon RPC). Reviewers: intent-check (FIX → PASS), database-reviewer,
security-reviewer, code-reviewer.

## Test runs

SQL: `/db-rehearse` rolled-back dry run against JubailCommons `qrpxfssdeeuzmsmlbtbu`, migration included
(`tests/sql/build_dryrun.sh --part N <migration>` piped to a file, run with `supabase db query --linked -f`).

| Run | Code head | Part 1 | Part 2 |
|---|---|---|---|
| baseline (main, MK-WA-a, manifest) | — | 1,324 | 1,797 |
| 1 | 1fecaa3 (s57 first version) | `ALL_TESTS_PASSED (1324 checks)` | `ALL_TESTS_PASSED (1815 checks)` |
| 2 (database review: null / empty code, anon closed read) | 1acd1d9 | `ALL_TESTS_PASSED (1324 checks)` | `ALL_TESTS_PASSED (1817 checks)` |

- The slice bites: `01_fixtures + s57 + zz_finish` against the live schema **without** the migration →
  `FAIL J01 another community's join code`.
- Nothing persisted (read-only query after each run): `jc_join_open` 0 functions, `jc_join` 1 overload with the live
  body (md5 `26575f7a…`, no `WRONG_COMMUNITY`), `testville57%` communities 0, `@s57.test` users 0.

Playwright (Chromium iPhone 13 `--project=mobile --workers=2`, then `--project=webkit --workers=2`):
`account.spec.js landing.spec.js home-v2.spec.js strings-parity.spec.js` → mobile **101 passed**; WebKit **96 passed,
5 skipped** (the strings-parity Node checks skip outside Chromium by design). Also once on mobile: `home.spec
events-share a11y button-case desktop` (121 passed, 1 failed: home-v2, finding #0 below, fixed and re-run).
The 5 new JWC client tests were run once against the unfixed client (`git stash -- commons/`): all 5 failed.

Screenshots (scratchpad, not in the repo), looked at:
- Join step, wrong-community vs today's bad-code message: `sweep-jwc/001-…-en.png` / `003-…bad-code…` (EN),
  `002-…-ar.png` / `004-…bad-code…` (AR, RTL): same panel, same red message box, same Continue button.
- Landing card: `sweep-jwc-landing/001-…` (EN) and `002-…` (AR): Jubail "Opens Soon" chip + note next to the E2E card with
  Join, in the same picker; `003-…failed-read` keeps Join. Reference chip: `shot-hub-member-en.png` /
  `shot-hub-member-ar.png` (the hub's "Coming Soon" tiles): same `.chip` look.

## Findings and dispositions

| # | Source | Severity | Finding | Disposition |
|---|---|---|---|---|
| 0 | own run | — | `home-v2.spec.js` "a hub visit makes 3 reads": the first version read `jc_join_open` at boot for members too | Fixed: read only when the picker draws |
| D1 | database | Medium | The wrong-community scan is one bcrypt per community with a join code (1 row today; PK caps one per community) | Accepted; cost note added to the migration header (revisit past ~50 communities) |
| D2 | database | Medium | WRONG_COMMUNITY is an oracle "valid somewhere" | Accepted: the trade-off the ROADMAP names; same 10 / hour limit, admin codes never hinted (J05) |
| D3 | database | Low | Timing: BAD_CODE slightly slower than an early-match WRONG_COMMUNITY | Accepted: the answers already differ by design; names no community |
| D4 | database | Low | No null / empty code test | Fixed: J06c, J06d |
| D5 | database | Low | `jc_join_open` anon probe for an id | Accepted: ids are not secret (links); boolean only |
| D6 | database | Low | Slice gaps: anon false read | Fixed: J15 also reads a closed community as anon |
| S1 | security | Low | Oracle widened by the number of communities; accounts are free | Accepted (as D2). Action for launch (R8): Jubail's join code must be long and random |
| S2 | security | Low | A crafted `?community=` link now pins the browser until the next link (was one tab) | Accepted: membership is server-side; a join still needs that community's code; ids are regex-checked; same trust as before, longer-lived (contract Decided line) |
| S3 | security | Low | Timing (as D3) | Accepted |
| S4 | security | Info | `jc_join_open` is an anon existence probe | Accepted (as D5) |
| C1 | code | Medium | The signed-out picker's first paint ran before the wrapper, so Join showed for ~2 round trips before Opens Soon | Fixed: the block asks `jc_join_open` at once when the picker already drew; Join still shows until the answer (fail-open by design). The L1 fold-in at integration draws it in one pass |
| C2 | code | Low | No test of first-paint timing | Accepted: settled-state tests cover the behaviour; L1 removes the timing at integration |

Critical 0 · High 0 across all three reviewers (code review: `CODE-REVIEW: critical=0 high=0 head=1acd1d9`; the C1 fix
came after that head).

## Integration (lead session, 2026-12-15)
- Rebased onto main after MK-WA-b (#72) merged; branch renamed `feat/jwc-join-help` (the rebased history couldn't be force-pushed over the lane branch).
- Live apply: dry run re-run on the rebased branch (1324 + 1817 ALL_TESTS_PASSED), persistence check clean (jc_join_open 0, new body 0, fixtures 0, users 0), applied in one transaction with its history row; live checks: jc_join 1 overload with the new branch, jc_join_open('jubail') false, ('e2e') true, anon can execute, history 1; live suite 1324 + 1817; security advisors: same 5 categories (jc_join_open in anon 4 / authenticated 171, as planned). Manifest updated (69 migrations).

### Code review at the rebased head (1b88e80)
| Finding | Severity | Disposition |
|---|---|---|
| A mistyped `?community=` is now remembered in localStorage and breaks later visits until a correct link | Medium | **Fixed**: `jcCommunityForget()` (api.js JWC block); the landing picker forgets a remembered, unlinked community whose config couldn't be read (landing.js JWC block). Test "JWC: a remembered community that can't be loaded … is forgotten" fails without the fix (Received "typo") and passes with it. Edge accepted: a tester whose config read fails for a network reason loses the remembered choice and reopens their link |
| Contract row 7 still "pending live apply" | Medium | **Fixed**: row 7's proof and Pass cell filled from the live query |
| `jcCommunity` / `renderPicker` wrappers are temporary | Low | Deferred to the shared changes A1 / L1 (protected files) |

`CODE-REVIEW: critical=0 high=0 head=1b88e8070b45ee26e913a8edbfc4da17e267ed7a`

Re-review at eb9503b: the forget logic holds for render-before-load and link visits. Low (accepted): `configFailed` is one shared flag, so a Jubail config failure while a remembered test community is still loading also forgets it. Cost: that tester reopens their link once; residents (Jubail or nothing remembered) are never touched. Tightening (per-id failure set in `loadConfig`) goes with shared change L1.
`CODE-REVIEW: critical=0 high=0 head=eb9503bd52972575b3be349c5d4b00f616387227`
