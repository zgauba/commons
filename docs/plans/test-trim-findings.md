# Test suite content review: findings (2026-12-22)

Input for planning a trim of the browser test suite. Nothing here has been acted on.

## How this was produced

- All 71 spec files in `tests/e2e/specs/` were read in full on 2026-12-22 (main at `9a98e41`, after #168) by five readers, one per area. No test was run and no file was changed.
- Every finding is a judgment from reading. **Confirm each one before removing a test**: line numbers are from `9a98e41` and will drift.
- Spot-checked afterwards and confirmed: `hubMk`, `pushDisclosure`, `halloween_archive`, `jcHelpOpen` and `paRepOpen` appear in specs but in no file under `commons/`; `help.spec.js` has 5 tests; the two 30-test loops in `hlp-help.spec.js` exist as described; the specs contain 28 `waitForTimeout` calls.
- Rule the readers applied: a test that looks similar but covers a different role, language, state or past bug is not a duplicate. A test whose comment cites a past bug is kept.

## Summary

| Area | Tests (per browser) | Removable with no real loss | Share | Reader confidence |
|---|---|---|---|---|
| Home, Help, landing, header | 389 | ~135 | 35% | 0.7 |
| Account, sign-up, notifications, platform | 347 | 60–70 | ~19% | 0.75 |
| Cats, pets, maps | 313 | 35–45 | ~13% | 0.6 |
| Admin screens | 357 | 35–50 | ~12% | 0.75 |
| Events, courts, marketplace, community | 318 | 25–30 | ~9% | 0.7 |
| **Total** | **1,724** | **~290–330** | **~18%** | |

- The older areas are lean. The padding is concentrated in Help, notifications and sign-up: the PRs of 2026-12-19 to 12-22, which also had the most evaluator rounds. Each round added a proof test per contract row, and these were not folded into sweeps that already existed.
- Trimming ~18% of tests saves an estimated 10–15% of a run (browser install and start-up are fixed). It does not change how many times the suite runs per PR.

## Measured context (GitHub Actions, 2026-12-18 to 12-22)

- 28 PRs, 99 runs that tested, 3,599 runner minutes; one full green run is about 43 runner minutes and 12.5 minutes of waiting.
- One green run: 1,711 tests on Chromium and 1,706 on WebKit; average 1.0 s and 1.8 s per test; 4 tests over 10 s. No slow-test hotspot.
- Why the suite re-ran (grouped from commit messages, approximate): first push 26%; docs or evidence push that restarted testing 17%; evaluator or intent-check round adding proof tests 15%; ordinary iteration 13%; fix for a test that only failed in CI 11%; sync from main only 10%; change asked for mid-PR 5%; code-review fixes 4%.

## Recommended scope for a first trim

The Help and notification cluster only (about 200 of the flagged tests): `help.spec.js`, `hlf-help.spec.js`, `hlp-help.spec.js`, `hlp-links.spec.js`, `ntb-bell.spec.js`, `ntb-card.spec.js`, `ntb-header.spec.js`, `ntb2.spec.js`, `cgt-gate.spec.js`. Leave the older areas alone: about 10% spread over 1,000 tests is not worth the risk of deleting a guard for a past bug.

Not recommended: running "logic-only" tests on Chromium alone. The readers estimated about 65% of tests are engine-independent, but at 0.5 confidence, and WebKit has caught bugs that looked engine-independent.

---

## Findings by area

### 1. Home, Help, landing, header (15 files, ~389 tests, ~135 removable)

| File | Tests | Duplicate | Dead | Low-value | Matrix padding |
|---|---|---|---|---|---|
| home | 37 | 3 | 0 | 1 | 0 |
| home-v2 | 39 | 3 | 0 | 1 | 4 |
| landing | 26 | 3 | 1 | 3 | 0 |
| hds-landing | 18 | 0 | 0 | 1 | 4 |
| hdr-lockup | 25 | 1 | 0 | 2 | 2 |
| shell | 27 | 2 | 0 | 0 | 1 |
| section-names | 22 | 1 | 0 | 0 | 0 |
| help | 5 | 5 | 0 | 0 | 0 |
| hlf-help | 44 | 19 | 2 | 4 | 0 |
| hlp-help | 121 | 1 | 0 | 11 | 52 |
| hlp-links | 1 | 1 | 0 | 0 | 0 |
| desktop | 7 | 0 | 0 | 1 | 2 |
| button-case | 1 | 0 | 0 | 0 | 0 |
| fym | 5 | 1 | 0 | 0 | 0 |
| leg-pages | 11 | 0 | 0 | 3 | 0 |

Not superseded: `home.spec.js` covers `commons/home/` (My Home, claim and pin flow); `home-v2.spec.js` covers the signed-in hub at `commons/index.html`. `landing.spec.js` and `hds-landing.spec.js` cover different features.

Findings:
1. **`help.spec.js`, all 5 tests, superseded.** Lines 9, 20, 31 are each covered by a stronger test in `hlf-help.spec.js` (30, 68, 86, 92). Line 43 is covered by the `oneQ` check at `hlf-help.spec.js:207`. Line 56 (320px bar) is covered by the loop at `hdr-lockup.spec.js:83`.
2. **`hlf-help.spec.js:30-203`, 14 per-screen "? lands on section" tests.** `hlf-help.spec.js:207` checks the same href on about 30 screens in EN and AR; `:107` checks every map target resolves; `:338` checks the new-tab behaviour. Also: `:257` repeats `:74`; `:299`, `:312`, `:324` repeat `:207` / `:276`; `:677` is a subset of `:704`. The reader's caveat: whether these 14 are a deliberate second layer is the biggest swing in this area's figure.
3. **`hlp-help.spec.js:199`**, axe on 15 pages × 2 languages = 30 tests on one shared template. A sample of about 8 would do.
4. **`hlp-help.spec.js:548`**, pinned bar and breadcrumb on 15 pages × 2 languages = 30 tests, each one computed-style check against a single CSS rule. A sample of about 8 would do. The 320/390 variants at `:459` add about 8 more (16 generated).
5. **`hlp-help.spec.js:394`**, 8 CSS-value tests (ink colour, font sizes, margins, a 1px rule, an 18px icon), each in two languages. Other loops in the file: `:127` (13 tests), `:224` (6).
6. `hdr-lockup.spec.js:139` duplicates the loop at `:83`. `hdr-lockup.spec.js:211` reads `nav.js` source for `textContent`.
7. `shell.spec.js:411` duplicates `:118` (same owner, modules, expected bar). `:453` repeats the plain-member half of `:152`. The "key missing" and "{}" cases near `:53` are the same test twice.
8. **Proofs that a removed thing is gone:** `landing.spec.js:115` (Halloween footer link; no `halloween_archive` or `jubail-halloween` left in `commons/`); `hlf-help.spec.js:131` (`jcHelpOpen`, `hlp_more`); `hlf-help.spec.js:659` ("pop-up" wording in Help).
9. **Cross-file duplicates:** `landing.spec.js:319`, `:330` repeat `home-v2.spec.js:22`, `:153`, `:174` (Marketplace tile, `jc_market_for_me`). `home-v2.spec.js:64` repeats `fym.spec.js:27`. `home.spec.js:370` repeats the hdr-lockup 21px brand and place check. `section-names.spec.js:374` is covered by the exact list at `:221`. The hub tile order is asserted in four places: `landing.spec.js:28-33`, `hds-landing.spec.js:112`, `home-v2.spec.js:199`, `:304`.
10. **Screenshot tests that assert almost nothing unless `SHOT_DIR` is set:** `hds-landing.spec.js:122`, `hlf-help.spec.js:561`, `:589`. `fym.spec.js:22` writes PNGs into `docs/qa/fym` on every run.
11. Smaller: `home-v2.spec.js` loops at `:182`, `:330` (about 4 repeated role checks); the 375px copies in `hds-landing.spec.js` duplicate their 320px and 430px siblings (4 tests).
12. **No browser needed, but run on both:** `hdr-lockup.spec.js:23`, `:37`; `section-names.spec.js:18`; `button-case.spec.js`; `hlp-help.spec.js:63`, `:73`, `:243`, `:576`.
13. Other: `home.spec.js:350` and `shell.spec.js:324` use fixed sleeps. The `allPagesExist` helper in `shell.spec.js` rewrites `page: false` to `page: true`, but `nav.js` no longer contains `page: false`, so it does nothing.

Not verified: overlap between `cns-consent.spec.js` and `leg-pages.spec.js:73`; whether the axe or pinned-bar pages differ enough to need more than a sample.

### 2. Account, sign-up, notifications, platform (22 files, ~347 tests, 60–70 removable)

| File | Tests | Duplicate | Dead | Low-value | Matrix padding |
|---|---|---|---|---|---|
| account | 52 | 4 | 1 | 1 | 1 |
| ahs-foryou | 11 | 0 | 0 | 1 | 0 |
| ahs-install | 15 | 0 | 0 | 1 | 0 |
| ahs-signup | 15 | 2 | 0 | 1 | 0 |
| sgn-screens | 2 | 0 | 0 | 2 | 0 |
| sgn-signup | 19 | 0 | 0 | 2 | 0 |
| cns-consent | 10 | 1 | 0 | 1 | 0 |
| cgt-gate | 12 | 3 | 0 | 0 | 4 |
| inb | 17 | 0 | 0 | 1 | 0 |
| ntb-bell | 24 | 0 | 0 | 0 | 10 |
| ntb-card | 14 | 1 | 0 | 0 | 0 |
| ntb-header | 13 | 0 | 0 | 0 | 8 |
| ntb2 | 15 | 3 | 0 | 2 | 3 |
| push | 39 | 1 | 1 | 1 | 0 |
| push-groups | 9 | 2 | 0 | 1 | 0 |
| metrics | 17 | 0 | 0 | 0 | 0 |
| a11y | 29 | 2 | 0 | 2 | 0 |
| app-manifest | 8 | 0 | 0 | 0 | 4 |
| strings-parity | 8 | 0 | 0 | 0 | 0 |
| sw | 13 | 0 | 0 | 0 | 3 |
| test-server | 1 | 0 | 0 | 1 | 0 |
| update | 4 | 0 | 0 | 0 | 0 |

Findings:
1. `cgt-gate.spec.js:65`, `:73`, `:81` repeat the call-order assertions of `cns-consent.spec.js:36`, `:125`, `:152` almost line for line. The only addition is a check that old RPC names are absent, and none remain in `commons/`.
2. `cgt-gate.spec.js:90` runs APP_OUTDATED and CONSENT_REQUIRED through three call sites (6 tests). `assets/update.js:68` handles both codes in one `if`, so 3 add nothing.
3. `ntb-header.spec.js:54` generates 12 tests (3 widths × 2 languages × 2 name lengths) with identical assertions. `ntb-bell.spec.js:175` repeats the same 320px one-row geometry 4 more times across 5 pages.
4. `ntb-bell.spec.js:11` and `ntb2.spec.js:94` each run 4 reasons for bell and card visibility, which does not depend on the reason. `ntb-bell.spec.js:127` repeats the close, Esc and outside-tap cycle 16 times; lines 147–148 are two identical branches.
5. `ntb-card.spec.js:46` is the same 5-item steps array as `ahs-foryou.spec.js:29`. `ntb2.spec.js:62` and `:105` duplicate `ntb-card.spec.js:22`, `ahs-foryou.spec.js:74` and `ntb-bell.spec.js:24`.
6. Sign-up copy is asserted in four places: `account.spec.js:532`, `:546` repeat `sgn-signup.spec.js:185`; `cns-consent.spec.js:67` repeats `sgn-signup.spec.js:185` and `:207`; `ahs-signup.spec.js:136`, `:142` are the same scenarios as `sgn-signup.spec.js:80`.
7. `account.spec.js:344` repeats `hlf-help.spec.js:257`. `account.spec.js:263` asserts `#privacy`, "third parties" and "First-party" are absent; none exist in `commons/`. `push.spec.js:64`, `:79` assert `#pushDisclosure` is absent; it exists nowhere. `push.spec.js:327` duplicates `:191`, adding only a focus check.
8. **No browser needed, but run on both:** `sw.spec.js` (13 tests), `test-server.spec.js` (1). `strings-parity.spec.js` already skips WebKit (`:61`). `app-manifest.spec.js` has 3 `request`-only tests and 5 identical head-tag tests, one per page.
9. `a11y.spec.js:178` (full hub axe) is a superset of the signed-in "hub" axe tests at `:48`, both languages. `push-groups.spec.js:101` repeats `push.spec.js:236`. `push-groups.spec.js:106` tests a fake second module, but `JC_PUSH_MODULES` only has events.
10. **Screenshot side effects:** `sgn-screens.spec.js` does little beyond screenshots and an overflow check and replays the sgn-signup row 1 flow twice. `cgt-gate.spec.js:155`, `inb.spec.js:25` and `push-groups.spec.js:138` write into tracked `docs/qa/` PNGs; both browser projects write the same files on every run.

Not verified: whether the 3 request-only tests in `app-manifest.spec.js` pass unchanged outside a browser; whether the CSP console pattern at `app-manifest.spec.js:73` can ever match in WebKit; whether the "Updated"/news paths in `inb.spec.js` still need a v1 fallback (`landing.js:486` still has one, so counted as live).

### 3. Cats, pets, maps (8 files, ~313 tests, 35–45 removable)

| File | Tests | Duplicate | Dead | Low-value | Matrix padding |
|---|---|---|---|---|---|
| cats | ~117 | 3 | 0 | 9 | 9 |
| cats-reports | ~34 | 3 | 0 | 2 | 1 |
| pets | ~82 | 2 | 0 | 2 | 5 |
| pets-v2 | ~20 | 0 | 0 | 0 | 2 |
| safety-lights | 16 | 1 | 0 | 0 | 0 |
| looks-pins | 29 | 1 | 0 | 2 | 2 |
| map-tiles | 8 | 0 | 0 | 1 | 2 |
| photo-viewer | 7 | 0 | 0 | 0 | 0 |

Not superseded: there is one Pets page (`commons/pets/pets.js`); `pets-v2.spec.js` tests the profile fields added to it.

Findings:
1. `cats.spec.js:1842-1865`: 4 error codes × en/ar = 8 full-boot tests, each asserting one message string. One test per language would do.
2. `cats.spec.js:865-885`: 5 near-identical "D9 no redraw" tests. They cite a real iPhone bug: keep 1–2. They use `waitForTimeout(200)`.
3. `cats.spec.js:736-776` (DS-3a, en/ar) asserts only computed CSS (select height, chevron position, accent colour, radius). `cats.spec.js:1374` asserts a border colour. Not checked whether the admin specs already cover these shared controls.
4. The Help "?" link is covered by a href sweep (`cats.spec.js:2427`) and by six landing tests (`:2362`, `:2374`, `:2381`, `:2407`, `:2417`, plus `:99` / `:1348`). `:2362` and `:2417` are near-copies; the second half of `:2381` repeats the sweep.
5. `cats-reports.spec.js:116` is a large end-to-end report test; place-only send, note trimming and photo upload are re-tested in `:355` and `:409`. `:338` (Arabic report form and tab) repeats `:225` and `:295`. `:637` is a subset of `:622`.
6. `cats-reports.spec.js:650` asserts only `dashed` and `pre-line` CSS. `map-tiles.spec.js:35` includes `not.toContainText("Maxar")`, a proof of a past change.
7. `pets.spec.js` loops that could shrink: `:315` (3 group-link cases), `:1089` (4 admin-scope cases), `:471` (2 refusal codes). `:1080` repeats the "Sorted by" text from `:59` and the help href from `:649`. `:420` repeats copy from `:365`. `:1123` asserts class names and `rowGap` 12px.
8. `looks-pins.spec.js:265` (font ≥14px) and `:300` (ring ≥4px) are CSS-value checks. `:124` and `:240` could be one loop; `:394` and `:400` could merge. `safety-lights.spec.js:87`, `:73` repeat `looks-pins.spec.js:130`, `:95` for another look (the look system is data-driven).
9. `pets-v2.spec.js:521`: 360px/390px × en/ar loop of 4 layout tests; 360px alone would do.

Keep:
- The absence tests for old stray links (`pets.spec.js:95`, `:107`) guard live code: `pets.js` still filters strays the server sends.
- Tests with WebKit-specific comments (`cats.spec.js:1044`, `:1101`).
- Photo canvas and decode tests (`pets.spec.js` 840–1014), pointer, touch and zoom (`photo-viewer`), tile-failure handling (`map-tiles`): engine-dependent.
- The `#caSoon` and `#caAddSight` absence assertions (`cats.spec.js:91`, `:843`) are dead single lines inside otherwise valid tests: remove the lines, not the tests.

### 4. Admin screens (14 files, ~357 tests, 35–50 removable)

| File | Tests | Duplicate | Dead | Low-value | Matrix padding |
|---|---|---|---|---|---|
| admin | 70 | 4 | 0 | 6 | 5 |
| admin-admins | 38 | 2 | 0 | 1 | 0 |
| admin-courtday | 18 | 1 | 0 | 0 | 0 |
| admin-courts | 29 | 2 | 0 | 1 | 0 |
| admin-events-chips | 10 | 0 | 0 | 1 | 0 |
| admin-health | 26 | 2 | 0 | 1 | 3 |
| admin-households | 37 | 2 | 0 | 4 | 0 |
| admin-info | 30 | 1 | 0 | 4 | 0 |
| admin-pet-reports | 3 | 1 | 1 | 0 | 0 |
| admin-pets | 33 | 2 | 1 | 3 | 0 |
| admin-signups | 20 | 0 | 0 | 2 | 0 |
| organizer-acts | 18 | 0 | 1 (likely) | 4 | 0 |
| role-notice | 9 | 0 | 0 | 1 | 0 |
| modules | 16 | 0 | 0 | 3 | 3 |

Findings:
1. `admin-pet-reports.spec.js:36` only asserts the removed strays UI is gone (`#paRepOpen`, `#paNew`, chips, "stray" text). `admin-pets.spec.js:153` repeats the same assertions; only its `?show=` fallback and Manage checks are live protection. Keep `admin-pet-reports.spec.js:18` and `:27` (they guard `TO_CATS` in `admin/core.js:26`).
2. `admin.spec.js:1158` ("new code shows once, gone after leaving") is already asserted at `:167–187`.
3. Role-visibility ("role X sees tabs / doesn't see row Y") appears in about 10 places: `admin.spec.js:30`, `:1083`, `:1103`; `admin-courts.spec.js:58`; `admin-pets.spec.js:112`; `admin-health.spec.js:159`; `admin-households.spec.js:255`; `admin-info.spec.js:403`; `modules.spec.js:47`; `admin-admins.spec.js:386`. One table-driven test could cover most.
4. `admin.spec.js:203` expands to 10 tests (5 × en/ar); the Arabic variants of the logic tests (`:217`, `:227`) re-run identical logic. About 5 are padding.
5. `admin-health.spec.js:236` generates 6 tests that each load the page to assert `.unknown`; three overlap with `:65`, `:104`, `:112`.
6. `modules.spec.js` has five near-identical "switch module X on/off" tests (`:56`, `:73`, `:90`, `:213`, `:229`).
7. Log-wording tests: `modules.spec.js:163`, `:248`; `admin-info.spec.js:388`; `admin-households.spec.js:226`. Only `modules.spec.js:200` (fallback for an odd entry) is logic.
8. CSS-value checks: `admin-households.spec.js:485`, `:500`; `admin-courts.spec.js:468`.
9. Arabic-copy-only tests: `organizer-acts.spec.js:89`, `:97`, `:186`; `role-notice.spec.js:86`; `admin-pets.spec.js:368`; `admin-households.spec.js:462`, `:401`; `admin.spec.js:239`, `:248`; `admin-health.spec.js:168`. A key-parity check on the strings files would catch the same regressions (not confirmed that the existing parity spec covers these keys).
10. Smaller duplicates: `admin.spec.js:321` and `:657` (`jcSafeNext`, covered by `:296`); `:1057` (covered by `:248` and `:1066`); `:1028` (covered by `:108` and `:1042`); `admin-courts.spec.js:355` repeats `:252`; `admin-courtday.spec.js:98` repeats `admin-courts.spec.js:74`; `admin-info.spec.js:493` repeats `admin.spec.js:1253`; `admin-admins.spec.js:366` repeats `:176`, and `:621` repeats `:660`.

Keep: tests citing past bugs and reviews (`admin.spec.js:460`, the "NOT_ADMIN mid-way" tests); race and stale-answer tests in `admin-courtday.spec.js`; the CSV download test (`admin-signups.spec.js:166`); Intl and timezone tests; date-input and caret tests (`admin.spec.js:121`, `:895`, `:920`).

Not verified: `organizer-acts.spec.js:82` ("old server, no new keys") may be dead if no older server exists.

### 5. Events, courts, marketplace, community (12 files, ~318 tests, 25–30 removable)

| File | Tests | Duplicate | Dead | Low-value | Matrix padding |
|---|---|---|---|---|---|
| events | 76 | 2 | 0 | 2 | 2 |
| events-audit | 26 | 1 | 1 | 0 | 1 |
| events-share | 18 | 0 | 0 | 1 | 2 |
| event-day | 22 | 0 | 0 | 1 | 0 |
| courts | 54 | 1 | 0 | 2 | 2 |
| community | 21 | 1 | 0 | 2 | 0 |
| marketplace | 18 | 1 | 0 | 0 | 0 |
| marketplace-borrow | 25 | 0 | 1 | 0 | 0 |
| marketplace-group | 26 | 1 | 0 | 0 | 2 |
| marketplace-moderation | 18 | 0 | 0 | 0 | 3 |
| feedback | 10 | 0 | 0 | 1 | 0 |
| h26 | 4 | 2 | 0 | 0 | 0 |

Findings:
1. `h26.spec.js:82` opens the same archived event as `events.spec.js:208` and asserts the same heading and numbers; only its "no On the Night / Sign-ups sections" check is new. `h26.spec.js:24` re-asserts what `events.spec.js:198` covers; `h26.spec.js:11` re-asserts the Past card text from `events.spec.js:21`. The file is not dead: `events.js` still has the `h26_*` rendering.
2. `marketplace-borrow.spec.js:407` only proves the hub no longer reads `jc_market_for_me` or draws `#hubMk-*`; `hubMk` is nowhere in `commons/`.
3. `events-audit.spec.js:64` ("home_hidden from an old server is ignored") is a proof of a removed feature; `home_hidden` exists only in migrations.
4. `marketplace-moderation.spec.js:41` runs 3 personas with identical assertions and `:53` runs 2 scopes identically; `marketplace-group.spec.js:41` runs 2 scopes identically.
5. Admin-badge role gating is tested in about 11 places: `events.spec.js:70` (×2), `:636`, `:1030`, `:1057` (×4); `events-audit.spec.js`; `events-share.spec.js:43` (×3 roles), which repeats `events.spec.js:1063`.
6. `events-audit.spec.js:97` (two templates) plus `:107` are three near-identical "ticks 3 tools" tests. The scope loop at `courts.spec.js:472` is partly redundant.
7. Duplicate copy: `courts.spec.js:113` and `:256`; `community.spec.js:36` and `:54`; `marketplace.spec.js:66` is mostly a subset of `:52`.
8. Low-value: `community.spec.js:318`, `:67`; `events.spec.js:1020` (CSS height); `events-share.spec.js:160`; `feedback.spec.js:48`.

Not verified: whether `events-audit.spec.js:279` (older server without `ended` keys) is still needed; whether the shared `jcFindMe` tests are redundant across pages (`events.spec.js:354`, `courts.spec.js:363`, `:718`) — treated as separate pages, not counted.

---

## Side findings (not part of the trim)

- **28 fixed sleeps** (`waitForTimeout`) across the specs, mostly in "nothing was sent" assertions. Reported locations: `events.spec.js:313`, `:616`, `:1010`; `event-day.spec.js:41`, `:89`, `:105`, `:222`, `:276`; `courts.spec.js:301`, `:348`, `:456`; `admin-courtday.spec.js:307`, `:375`; `admin-courts.spec.js:513`; `organizer-acts.spec.js:154`, `:167`, `:257`; `cats.spec.js:881`; `pets.spec.js:530`, `:549`, `:586`, `:886`, `:986`; `looks-pins.spec.js:355`; `home.spec.js:350`; `shell.spec.js:324`.
- **Tests write screenshots into tracked `docs/qa/` folders on every run** (`cgt`, `fym`, `inb`, `push-groups`), which leaves the checkout dirty after a local run.
- **About 20 tests need no browser** but run in both browser projects (listed in areas 1 and 2).
